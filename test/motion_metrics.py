"""Convert test/motion.cjs directories to CSV. Run with Python 3 and NumPy."""
import csv
import json
import sys
from pathlib import Path

import numpy as np


def percentile(values, q=95):
    return round(float(np.percentile(values, q)), 4) or 0 if values.size else None


def measure(samples):
    def vec(name):
        return np.asarray([s[name] for s in samples], dtype=float)

    root = np.stack([vec(k) for k in ("x", "y", "z")], axis=-1)
    speed = np.linalg.norm(np.diff(root[:, [0, 2]], axis=0), axis=1) * 60
    accel = np.diff(speed) * 60
    angular = np.diff(np.unwrap(vec("yaw"))) * 60
    foot = vec("feet")
    # Discard the first 1.25 seconds for steady gait and depth only.
    pos = foot[75:, :, :3][:, :, [0, 2]]
    h = foot[75:, :, 3]
    low = h <= .025
    planted = foot[75:, :, 4] == 1
    depth = foot[75:, :, 9]
    low_speed = np.linalg.norm(np.diff(pos, axis=0), axis=-1)[low[1:] & low[:-1]] * 6000

    def drift(mask):
        distances = []
        for k in (0, 1):
            splits = np.nonzero(np.diff(mask[:, k]))[0] + 1
            for seq in np.split(np.arange(len(mask)), splits):
                if len(seq) >= 4 and mask[seq[0], k]:
                    distances.append(np.linalg.norm(pos[seq[-1], k] - pos[seq[0], k]))
        return np.asarray(distances) * 100

    def jump(vectors):
        # One-frame excursion in cm, including start, stop and mixed states.
        return percentile(np.linalg.norm(np.diff(vectors, axis=0), axis=-1) * 100, 100)

    local = vec("head") - root
    head = np.stack([np.linalg.norm(local[:, [0, 2]], axis=1), local[:, 1]], axis=1)
    du = np.diff(np.unwrap(vec("u") * np.pi * 2)) / (np.pi * 2)
    stride = vec("step")[1:]
    distance = speed / 60
    straight = (np.abs(angular) < .005) & (speed > .05)
    gait = np.array([s.get("mode") == "gait" for s in samples])
    usable = straight & gait[1:] & gait[:-1] & np.isfinite(stride)
    phase_error = np.abs(du * stride - distance)[usable]
    stopped = (speed < .01) & (np.abs(angular) < .01) & (vec("want")[1:] > .5)
    gap = vec("gap").min()
    slip = drift(low)
    lock = drift(planted)
    return dict(
        nearPlant_cm=percentile(slip, 50), nearPlant95_cm=percentile(slip), windows=len(slip),
        lowFoot_cm_s=percentile(low_speed, 50), lockDrift_cm=percentile(lock, 50),
        lockedPct=round(100 * planted.mean(), 1) if gait.any() else None,
        surfacePen99_cm=percentile(-np.minimum(depth, 0) * 100, 99),
        peakPen_cm=percentile(-np.minimum(depth, 0) * 100, 100),
        centerPen99_cm=percentile(-np.minimum(h, 0) * 100, 99),
        clearance95_cm=percentile(depth * 100), lowPct=round(100 * low.mean(), 1),
        peakAccel=percentile(np.maximum(accel, 0), 100), peakBraking=percentile(-np.minimum(accel, 0), 100),
        accel95=percentile(np.abs(accel)), headMax_cm=jump(head),
        kneeMax_cm=jump(foot[:, :, 6:9] - root[:, None, :]),
        footMax_cm=jump(foot[:, :, :3] - root[:, None, :]),
        yawMax=percentile(np.abs(angular), 100), angularAccelMax=percentile(np.abs(np.diff(angular)) * 60, 100),
        lengthRatio=percentile(foot[:, :, 5], 100), gapMin_m=round(gap, 3) if gap < 100 else None,
        intent_m_s=round(vec("want")[76:].mean(), 4), resolved_m_s=round(speed[75:].mean(), 4),
        cycle_m=round(distance[75:].sum() / np.abs(du[75:]).sum(), 4) if np.abs(du[75:]).sum() > .01 else None,
        phaseError95_mm=percentile(phase_error * 1000), stationarySamples=int(stopped.sum()),
        stationaryCycles_s=percentile(60 * np.abs(du[stopped]), 50),
    )


def performance(row):
    passes = row["passes"]
    gpu = sum(v["s"] for v in passes.values()) / passes["world"]["n"] if passes.get("world") else None
    return dict(actors=row["n"], fps=round(1000 / row["mean"], 2), mean_ms=round(row["mean"], 3),
                p95_ms=round(row["p95"], 3), simulation_ms=round(row["sim"], 3),
                animation_ms=round(row["animation"], 3), cpuThroughSubmit_ms=round(row["submit"], 3),
                GPU_passes_ms=round(gpu, 3) if gpu else None, heap_MiB=round(row["heapMB"], 1),
                framesOver33ms=row["over33"])


def write(name, rows):
    if rows:
        with open(name, "w", newline="", encoding="utf8") as stream:
            writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Supply one or more capture directories")
    motion, perf = [], []
    for folder in map(Path, sys.argv[1:]):
        for trace in sorted(folder.glob("*/trace.json")):
            rows = json.loads(trace.read_text())
            if not rows or not isinstance(rows[0], dict) or "feet" not in rows[0]:
                continue
            motion.append(dict(build=folder.name, scene=trace.parent.name, **measure(rows)))
        stats = folder / "perf" / "metrics.jsonl"
        if stats.exists():
            for line in stats.read_text().splitlines():
                perf.append(dict(build=folder.name, **performance(json.loads(line))))
    write("Locomotion-QA.csv", motion)
    write("Locomotion-Performance.csv", perf)

