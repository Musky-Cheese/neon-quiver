"""Run beside the lab capture folders. All distances use the resolved root."""
from pathlib import Path
import csv
import json
import sys
import numpy as np


def pct(a, p=95):
    return round(float(np.percentile(a, p)), 3) if a.size else None


def measure(samples):
    root = np.asarray([[s[k] for k in 'xyz'] for s in samples])
    pos = lambda k: np.asarray([s['joints'][k] for s in samples]) - root
    knee = np.stack([pos('knee' + k) for k in 'LR'], axis=1)
    ankle = np.stack([pos('ankle' + k) for k in 'LR'], axis=1)
    hip = np.stack([pos('hip' + k) for k in 'LR'], axis=1)
    thigh, shin = knee - hip, ankle - knee
    length = lambda x: np.linalg.norm(x, axis=-1)
    flex = np.rad2deg(np.arccos(np.clip((thigh * shin).sum(2) / length(thigh) / length(shin), -1, 1)))
    knee_v = np.diff(knee, axis=0) * 100
    # Second difference is a velocity change per simulation tick. It is
    # independent of root translation, but still includes yaw during pivots.
    knee_delta = length(np.diff(knee_v, axis=0))
    q = np.asarray([[s['angles'][k] for k in s['angles']] for s in samples])
    theta = np.rad2deg(2 * np.arccos(np.clip(abs((q[1:] * q[:-1]).sum(2)), 0, 1)))
    pelvis = pos('pelvis')[75:]
    facing = np.unwrap([s['yaw'] for s in samples])[75:]
    def twist(name):
        across = (pos(name + 'R') - pos(name + 'L'))[75:]
        return np.unwrap(np.arctan2(-across[:, 2], across[:, 0])) - facing
    shoulder, hips = twist('shoulder'), twist('hip')
    r = np.corrcoef(shoulder, hips)[0, 1] if min(shoulder.std(), hips.std()) > .002 else None
    hands = np.array([s.get('hands', [[0,0,0,0,None]]*2) for s in samples], dtype=float)
    support = hands[:, :, 3] > .5
    err = hands[:, :, 4][support] * 100
    return dict(kneePeak_cm=pct(length(knee_v), 100), knee95_cm=pct(length(knee_v)),
                kneeDelta95_cm=pct(knee_delta), kneeDeltaMax_cm=pct(knee_delta, 100),
                flex05_deg=pct(flex[75:], 5), flex95_deg=pct(flex[75:]),
                riseRange_cm=pct(np.ptp(pelvis[:, 1]) * 100),
                swayRange_cm=pct(np.ptp(pelvis[:, 0]*np.cos(facing)-pelvis[:, 2]*np.sin(facing)) * 100),
                hipYaw_deg=pct(np.rad2deg(np.ptp(hips))), chestYaw_deg=pct(np.rad2deg(np.ptp(shoulder))),
                hipChestCorr=round(float(r),3) if r is not None else None,
                jointMax_deg=pct(theta, 100), joint99_deg=pct(theta, 99),
                handSamples=len(err), handError95_cm=pct(err), handErrorMax_cm=pct(err, 100))


if __name__ == '__main__':
    results = {}
    for folder in map(Path, sys.argv[1:]):
        for f in sorted(folder.glob('*/trace.json')):
            rows = json.loads(f.read_text())
            if not rows or not isinstance(rows[0], dict) or 'joints' not in rows[0]:
                continue
            results[folder.name, f.parent.name] = measure(rows)
    with open('Biomechanics.csv','w',newline='') as out:
        table = csv.DictWriter(out, fieldnames=['build','scene',*next(iter(results.values()))])
        table.writeheader()
        for (tag, scene), row in results.items():
            table.writerow(dict(build=tag, scene=scene, **row))
    if len(sys.argv) >= 3:
        before, after = (Path(a).name for a in sys.argv[1:3])
        for key in ('walk','run'):
            a, b = results[before,key], results[after,key]
            print(key, a, b)
            assert b['kneePeak_cm'] < a['kneePeak_cm']
            assert b['flex05_deg'] > 3 and b['flex95_deg'] < 145
        for key in ('crawl','groundAttack','climb','car','vault'):
            a = results[after,key]
            print(key, a['handSamples'], a['handError95_cm'])
            assert a['handSamples'] >= 16 and a['handError95_cm'] < 2
