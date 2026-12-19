"""Bake the local market prototypes exported with stalls.cjs.

The shell's four charts encode visibility, bounce and fixture response as in
bake_shops. The remaining rows store three samples per pixel in RGB order for
contact on the small, irregular merchandise. The run-time reads those bytes
once when uploading the BatchedMesh. Keep the image lossless.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import json

from embreex import mesh_construction, rtcore_scene
import numpy as np
from PIL import Image
from bake_shops import normalized, trace_surface


def geometry(src, name):
    vertices = np.fromfile(src/(name+'.v'), dtype='<f4').reshape(-1, 10)
    faces = np.fromfile(src/(name+'.i'), dtype='<u4').reshape(-1, 3)
    assert np.isfinite(vertices).all()
    return vertices, np.column_stack([vertices[faces, :3].reshape(-1, 9), vertices[faces[:, 0], 6:]])


def visibility(scene, vertices, samples, rng):
    values = []
    for start in range(0, len(vertices), 2048):
        verts = vertices[start:start+2048]
        n = normalized(verts[:, 3:6])
        orig = np.repeat(verts[:, :3]+n*.00112, samples, axis=0)
        ray = normalized(normalized(rng.standard_normal(orig.shape, dtype='f'))+np.repeat(n, samples, axis=0))
        distance = scene.run(orig, ray, query="DISTANCE").reshape(len(verts), samples)
        # Small-scale contact, avoiding double darkening in deep stalls.
        occ = 1-(np.exp(-distance*22)*.65 + np.exp(-distance*8)*.35).mean(axis=1)
        values.append(np.clip(occ*255+.5, 0, 255).astype(np.uint8))
    return np.concatenate(values)


def trace(args):
    folder, keys, charts, samples, seed = args
    rng = np.random.default_rng(91784 + seed*415)
    meshes = {key: geometry(folder, key) for key in keys}
    plates, values = [], {}
    shell = keys[0].startswith('counter')
    if shell:
        # The large flat faces receive per-texel shadows, so leave vertices
        # neutral. Both shifts share a counter, but each gets its own wares.
        values[keys[0]] = np.full(len(meshes[keys[0]][0]), 220, np.uint8)
    for key in keys[1:] if shell else keys:
        verts, pieces = meshes[key]
        records = np.concatenate((meshes[keys[0]][1], pieces)) if shell else pieces
        scene = rtcore_scene.EmbreeScene()
        mesh = mesh_construction.TriangleMesh(scene, np.ascontiguousarray(records[:, :9].reshape(-1, 3, 3)))
        assert mesh is not None
        values[key] = visibility(scene, verts, max(48, samples//2), rng)
        if shell:
            color = np.array([.729, 1.12, 1.34] if seed in [4, 7] else [1.32, .725, .343])
            lamps = [dict(p=[x, 2.06, 1.36], c=color*.55, r=3.36) for x in [-.77, .77]]
            lamps += [dict(p=[x, 2.32, -.343], c=color*.47, r=2.9) for x in [-.56, .56]]
            if seed == 1:
                lamps.append(dict(p=[-.361, 1.389, .982], c=[.759, .094, .008], r=1.7))
            plates.append([trace_surface(scene, records, rect, lamps, samples, rng) for rect in charts])
    # Keep the common contact patch. Where a single jar has moved, favour
    # the clearer exposure so the other shift doesn't inherit its silhouette.
    panels = []
    for variations in zip(*plates):
        mean = np.mean(variations, axis=0)
        mean[:, :, :3] = mean[:, :, :3]*.42 + np.max(variations, axis=0)[:, :, :3]*.58
        panels.append(np.uint8(mean+.5))
    return charts, panels, values


def main():
    p = argparse.ArgumentParser()
    p.add_argument('folder', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--samples', type=int, default=320)
    a = p.parse_args()
    m = json.loads((a.folder/'stalls.json').read_text())
    w, h, row = m['width'], m['height'], m['firstRow']
    atlas = np.zeros((h, w, 4), np.uint8)
    stream = np.zeros((h-row)*w*3, np.uint8)
    stock = {i['key']: i for i in m['stock']}
    groups = []
    for i in range(8):
        keys = [f'counter{i}'] + [k for k in stock if k.startswith(f'wares{i}')]
        charts = [surface for surface in m['surfaces'] if surface['type'] == i]
        assert len(charts) == 4 and len(keys) > 1
        groups.append((a.folder, keys, charts, a.samples, i))
    for i, key in enumerate(k for k in stock if k.startswith(('supper', 'barrow'))):
        groups.append((a.folder, [key], [], a.samples, i+8))
    seen = set()
    assert m['vertices'] <= len(stream)
    with ProcessPoolExecutor(max_workers=5) as pool:
        for charts, panels, values in pool.map(trace, groups):
            for q, panel in zip(charts, panels):
                x, y = q['a'], q['b']
                assert y+q['height']+2 <= row and x+q['width']+2 <= w
                slot = atlas[y-2:y+q['height']+2, x-2:x+q['width']+2]
                assert not slot.any()
                slot[:] = np.pad(panel, ((2, 2), (2, 2), (0, 0)), mode='edge')
            for key, value in values.items():
                assert len(value) == stock[key]['count']
                start = stock[key]['offset']
                stream[start:start+len(value)] = value
                seen.add(key)
    assert seen == set(stock)
    atlas[row:, :, :3] = stream.reshape(-1, w, 3)
    atlas[row:, :, 3] = 255
    a.output.mkdir(parents=True, exist_ok=True)
    path = a.output/(m['layout']+'-0.webp')
    Image.fromarray(atlas).save(path, lossless=True, method=5, exact=True)
    assert np.array_equal(np.asarray(Image.open(path)), atlas)
    print(path, path.stat().st_size, 'bytes')


if __name__ == "__main__":
    main()
