"""Check matched lighting captures produced by test/looks.cjs. Requires Pillow and numpy."""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
from PIL import Image


def measure(path):
    with Image.open(path) as image:
        pixels = np.asarray(image.convert("RGB"))
    # Display-referred luma, not linear radiance or a physical exposure reading.
    y = pixels @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    p05, p50, p95, p99 = np.percentile(y, (5, 50, 95, 99))
    return {"width": y.shape[1], "height": y.shape[0],
            "p05": round(p05, 2), "median": round(p50, 2),
            "p95": round(p95, 2), "p99": round(p99, 2),
            "bright_pct": round((y > 230).mean() * 100, 4),
            "white_pct": round((pixels.min(axis=2) > 230).mean() * 100, 4)}


def audit(folders):
    reference = None
    results = []
    for folder in folders:
        meta = json.loads((folder / "capture.json").read_text())
        if meta["errors"]:
            raise ValueError(f"{folder} has browser errors: {meta['errors']}")
        if reference and meta != reference:
            raise ValueError(f"{folder} has a different capture setup")
        reference = meta
        for view, *_ in meta["views"]:
            for look in meta["looks"]:
                shot = folder / f"{look}-{view}.png"
                m = measure(shot)
                if m["p95"] - m["p05"] < 15:
                    raise ValueError(f"Low contrast or missing scene in {shot}")
                results.append(dict(build=folder.name, scene=view, look=look, **m))
    if len({(m["width"], m["height"]) for m in results}) != 1:
        raise ValueError("Inconsistent image sizes")
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path, nargs="+", help="Matched folders, latest last")
    parser.add_argument("--csv", type=Path)
    args = parser.parse_args()
    rows = audit(args.captures)
    if args.csv:
        with args.csv.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
    for row in rows:
        if row["scene"] == "plaza":
            print("{build:12} {look:9} median {median:6.2f} bright {bright_pct:.3f}% white {white_pct:.3f}%".format(**row))
    # Broad guardrails for this specific view. Avoid passing by darkening the whole image.
    neon = next(m for m in rows[::-1] if m["scene"] == "plaza" and m["look"] == "neon")
    if neon["bright_pct"] > 1.5 or neon["white_pct"] > 0.5 or neon["median"] < 35 or neon["p95"] < 140:
        raise SystemExit("Review Full Neon glare or lost contrast in the plaza")
    print(f"Checked {len(rows)} frames")


if __name__ == "__main__":
    main()
