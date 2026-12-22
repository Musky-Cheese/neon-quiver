"""Run after motion_metrics.py old current review. Uses only the Python standard library."""
from pathlib import Path
import csv
import sys

tag = sys.argv[1] if len(sys.argv) > 1 else "review"
with open("Locomotion-QA.csv", newline="") as stream:
    rows = {(r["build"], r["scene"]): r for r in csv.DictReader(stream)}
checks = []


def check(label, value, lo, hi):
    ok = lo <= float(value) <= hi
    print(f"{'PASS' if ok else 'REVIEW'}  {label}: {value}  [{lo}, {hi}]")
    checks.append(ok)


for key, intent, clearance in [("walk", 1.5, (4, 12)), ("run", 4.8, (14, 36))]:
    row = rows[tag, key]
    check(f"{key} median near-floor displacement, cm", row["nearPlant_cm"], 0, 2)
    check(f"{key} tracked plant displacement, cm", row["lockDrift_cm"], 0, 2)
    check(f"{key} low windows", row["windows"], 4, 60)
    check(f"{key} within 2% of request, m/s", row["resolved_m_s"], intent * .98, intent * 1.02)
    check(f"{key} p95 clearance, cm", row["clearance95_cm"], *clearance)
    check(f"{key} p95 phase distance residual, mm", row["phaseError95_mm"], 0, 1)
    check(f"{key} largest head excursion, cm", row["headMax_cm"], 0, 3)

for key in ("walk", "run", "start", "turn", "injured", "rough", "stairs", "slope", "recover", "car", "vault", "climb"):
    row = rows[tag, key]
    tolerance = 3 if key in ("car", "vault", "climb") else 2 if key in ("stairs", "rough", "slope") else 1
    check(key + " p99 sole penetration, cm", row["surfacePen99_cm"], 0, tolerance)
    check(key + " peak segment ratio", row["lengthRatio"], .995, 1.005)

# A single clipped heel at takeoff disappears from the percentile above.
for key in ("car", "vault"):
    check(key + " peak sole penetration, cm", rows[tag, key]["peakPen_cm"], 0, 3)

# Cross a step at an angle, sprint uphill and accelerate out of a charge.
# The per-vertex minimum catches an outside toe over the next riser.
for key in ("diagonal", "uphill", "stairRush"):
    row = rows[tag, key]
    check(key + " peak sole penetration, cm", row["peakPen_cm"], 0, 1)
    check(key + " peak knee excursion, cm", row["kneeMax_cm"], 0, 21)
    check(key + " peak segment ratio", row["lengthRatio"], .995, 1.005)

check("stationary wall phase, cycles/s", rows[tag, "block"]["stationaryCycles_s"], 0, .02)
check("turn peak angular acceleration, rad/s^2", rows[tag, "turn"]["angularAccelMax"], 0, 30)
check("start/stop peak braking, m/s^2", rows[tag, "start"]["peakBraking"], 0, 6)
check("pack minimum body gap, m", rows[tag, "crowd"]["gapMin_m"], -.02, 1)
for key in ("start", "recover", "attack"):
    check(key + " peak root-relative foot excursion, cm", rows[tag, key]["footMax_cm"], 0, 12)

if Path("Locomotion-Performance.csv").exists():
    with open("Locomotion-Performance.csv", newline="") as stream:
        perf = {(r["build"], int(r["actors"])): r for r in csv.DictReader(stream)}
    if (tag, 200) in perf and ("current", 200) in perf:
        for n in (25, 50, 100, 200):
            prev, now = perf["current", n], perf[tag, n]
            check(f"{n} p95, ms", now["p95_ms"], 0, 33.33)
            check(f"{n} added mean frame cost, ms", round(float(now["mean_ms"]) - float(prev["mean_ms"]), 3), -100, 1)
        check("200 animation batch, ms", perf[tag, 200]["animation_ms"], 0, 1.5)

print(f"{sum(checks)}/{len(checks)} checks passed")
raise SystemExit(0 if all(checks) else 1)
