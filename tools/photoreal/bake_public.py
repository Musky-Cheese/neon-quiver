"""Precompute local shadows, diffuse sky and luminaire response.

Use after public.cjs with the same Python dependencies as bake_shops.py.
Separate the chart layout fingerprint from the sample budget so the same
game build can be reviewed using a short bake before the final run.
"""
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
from time import monotonic
import argparse
import json

from embreex import mesh_construction, rtcore_scene
from PIL import Image
import numpy as np
from bake_shops import trace_surface


def initialize(directory):
    global records, scene, world, lamps, lights, reach, charts
    m = json.loads((directory/'public.json').read_text(encoding='utf-8'))
    records = np.memmap(directory/'structure.bin', dtype='<f4', mode='r').reshape(-1, 13)
    assert len(records) == m['triangles'] and np.isfinite(records).all()
    scene = rtcore_scene.EmbreeScene()
    world = mesh_construction.TriangleMesh(scene, np.ascontiguousarray(records[:, :9].reshape(-1, 3, 3)))
    lamps = m['lights']
    lights = np.array([l['p'] for l in lamps], dtype='f')
    reach = np.array([l['r'] for l in lamps], dtype='f')
    charts = m['charts']


def solve(idx, samples):
    q = charts[idx]
    rng = np.random.default_rng(9217+idx*337)
    n, o, u, v = [np.asarray(q[k], dtype='f') for k in ('n', 'o', 'u', 'v')]
    w, h = q['width'], q['height']
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    # Cull fixtures against small sections of the wall. Leave six extra
    # samples for the filters on either side of every internal boundary.
    dx, dy = u/(w-1), v/(h-1)
    tw = max(24, min(182, int(8./np.linalg.norm(dx))))
    th = max(24, min(182, int(8./np.linalg.norm(dy))))
    for j in range(0, h, th):
        for i in range(0, w, tw):
            a, b = max(0, i-6), max(0, j-6)
            c, d = min(w, i+tw+6), min(h, j+th+6)
            org = o+dx*a+dy*b
            U, V = dx*(c-a-1), dy*(d-b-1)
            offset = lights-org
            cone = np.sum(offset*n, axis=1)
            for axis in (U, V):
                t = np.sum(offset*axis, axis=1) / np.dot(axis, axis)
                offset -= np.clip(t, 0, 1)[:, None] * axis
            dist = np.linalg.norm(offset, axis=1)
            local = [lamps[k] for k in np.flatnonzero((cone > 0) & (reach > dist))]
            tile = dict(o=org, u=U, v=V, n=n, width=c-a, height=d-b)
            img = trace_surface(scene, records, tile, local, samples, rng)
            rgba[j:j+th, i:i+tw] = img[j-b:j-b+th, i-a:i-a+tw]
    return idx, np.pad(rgba, ((2, 2), (2, 2), (0, 0)), mode='edge')


def run(args):
    clock = monotonic()
    m = json.loads((args.input/'public.json').read_text(encoding='utf-8'))
    maps = np.zeros((m['layers'], m['height'], m['width'], 4), dtype='uint8')
    args.output.mkdir(exist_ok=True, parents=True)
    size = 0
    with ProcessPoolExecutor(args.workers, initializer=initialize, initargs=(args.input,)) as pool:
        work = [pool.submit(solve, i, args.samples) for i in range(m['faces'])]
        for k, job in enumerate(as_completed(work)):
            idx, img = job.result()
            q = m['charts'][idx]
            x, y = q['a']-2, q['b']-2
            patch = maps[q['layer'], y:y+img.shape[0], x:x+img.shape[1]]
            assert img.shape == patch.shape and not patch.any() and img[..., 3].min() > 50
            patch[:] = img
            size += q['width']*q['height']
            if (k+1) % 250 == 0:
                print(k+1, m['faces'], size, '%.1fs' % (monotonic()-clock), flush=True)
    assert size == sum(v['pixels'] for v in m['stats'].values())
    for i, data in enumerate(maps):
        file = args.output/(m['hash']+'-'+str(i)+'.webp')
        Image.fromarray(data).save(file, quality=96, method=5, exact=True)
        print(file, file.stat().st_size)
    print(size, 'pixels  %.1fs' % (monotonic()-clock))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--samples', type=int, default=144)
    parser.add_argument('--workers', type=int, default=3)
    run(parser.parse_args())
