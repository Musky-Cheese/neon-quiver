"""Prepare local visibility and diffuse bounce for the shop shell charts.

After shops.cjs, run python tools/photoreal/bake_shops.py build/shops baked/shops
with NumPy, Pillow, embreex. RGB stores short-range visibility, skylight through
the storefront including one diffuse bounce, and fixture irradiance. Alpha
holds the lamp temperature. No directional sun or frame exposure is baked.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import json
import time

from embreex import mesh_construction, rtcore_scene
import numpy as np
from PIL import Image, ImageFilter


def normalized(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def bounce(scene, records, orig, ray, rng):
    """Cosine sampling of the next diffuse event, suppressing the sun disc."""
    first = scene.run(orig, ray, output=1)
    dist, ix = first["tfar"], first["primID"]
    valid = ix >= 0
    ng = normalized(first["Ng"][valid])
    direction = ray[valid]
    ng *= np.where(np.sum(direction*ng, axis=1, keepdims=True) > 0, -1., 1.).astype('f')
    origin = orig[valid] + direction * dist[valid, None] + ng * .0018
    # Adding a random unit vector to the normal samples a cosine hemisphere.
    hemi = normalized(normalized(rng.standard_normal(ng.shape, dtype='f')) + ng)
    open_sky = scene.run(origin, hemi, query="DISTANCE") > 100
    ids = ix[valid]
    albedo = np.mean(records[ids, 9:12], axis=1)
    sky = (ix < 0) * (.56 + .44*np.clip(ray[:, 1]*2, -1, 1))
    sky[valid] = open_sky * albedo * (.69+.31*hemi[:, 1])
    # A directly visible light-emitting primitive integrates according to its
    # solid angle. Intensity can still fall with the in-game power grid.
    lamp = np.zeros_like(dist)
    lamp[valid] = albedo*records[ids, 12]
    return dist, sky, lamp


def trace_surface(scene, records, rectangle, lamps, samples, rng):
    w, h = rectangle["width"], rectangle["height"]
    origin, u, v, normal = [np.asarray(rectangle[k], dtype='f') for k in ("o", "u", "v", "n")]
    nx, ny = normalized(u), normalized(v)
    ix, iy = np.meshgrid(np.linspace(0, 1, w, dtype='f'), np.linspace(0, 1, h, dtype='f'))
    positions = (origin+u*ix[..., None]+v*iy[..., None]+normal*.006).reshape(-1, 3)
    probes = []
    base = np.arange(samples, dtype='f')[None, :]
    step = 2*np.pi*.61803398875
    for begin in range(0, len(positions), 2048):
        pts = positions[begin:begin+2048]
        m = len(pts)
        # Stratified polar sampling, independently rotated at each texel.
        r = (base+rng.random((m, samples), dtype='f')) / samples
        angle = (base*step + rng.random((m, 1), dtype='f')*np.pi*2).astype('f')
        rays = ((np.cos(angle)*np.sqrt(r))[..., None]*nx +
                (np.sin(angle)*np.sqrt(r))[..., None]*ny +
                np.sqrt(1-r)[..., None]*normal).reshape(-1, 3)
        orig = np.repeat(pts, samples, axis=0)
        dist, sky, emissive = bounce(scene, records, orig, rays, rng)
        # Keep the detail at feet but let broader penumbrae establish the room.
        occ = np.mean(1-(np.exp(-dist*2.16)*.72+np.exp(-dist*.79)*.28).reshape(m, samples), axis=1)
        glow = np.mean(emissive.reshape(m, samples), axis=1)
        sky = np.mean(sky.reshape(m, samples), axis=1)
        rgb = np.zeros((m, 3), dtype='f')
        # Sample small luminous areas at actual fixture locations. Macro
        # geometry hides a fixture. The last 16 cm belong to its own housing.
        lamp_n = max(5, samples//10)
        roots = np.repeat(pts, lamp_n, axis=0)
        for lamp in lamps:
            offset = np.asarray(lamp["p"], dtype='f')-pts
            cone = np.maximum(0, np.sum(offset*normal, axis=1))
            if not cone.any():
                continue
            dv = np.repeat(offset, lamp_n, axis=0)
            dv += rng.standard_normal(dv.shape, dtype='f')*.106
            lengths = np.maximum(.02, np.linalg.norm(dv, axis=1))
            hits = scene.run(roots, dv, query="DISTANCE")
            vis = (hits > 1-.16/lengths).reshape(m, lamp_n).mean(axis=1)
            dist2 = np.sum(offset*offset, axis=1)
            soft = np.minimum(1., np.maximum(0, 1-dist2/lamp["r"]**2))**2
            strength = soft*vis*cone/(.43+dist2)**1.5
            rgb += strength[:, None] * np.asarray(lamp["c"], dtype='f')
        luminance = np.sum(rgb*np.array([.3, .55, .15], 'f'), axis=1)
        temperature = np.clip(.5+.46*(rgb[:, 0]-rgb[:, 2])/(luminance+.032), 0., 1.)
        value = 1-np.exp(-luminance*1.24-glow*1.63)
        probes.append(np.stack((occ, np.sqrt(sky), np.sqrt(value), .28+temperature*.72), axis=-1))
    data = np.concatenate(probes, axis=0).reshape(h, w, 4)
    # Filter channels separately. RGBA here is numerical data, not opacity.
    return np.stack([np.asarray(Image.fromarray(np.uint8(np.clip(data[..., i]*255+.5, 0, 255)))
                     .filter(ImageFilter.GaussianBlur(radius))) for i, radius in enumerate((.54, 1.33, 1.03, 1.52))], axis=-1)


def bake(job):
    directory, idx, plot, samples = job
    records = np.fromfile(directory/(str(idx)+'.bin'), dtype='<f4').reshape(-1, 13)
    assert len(records) == plot["triangles"] and np.isfinite(records).all()
    scene = rtcore_scene.EmbreeScene()
    geometry = mesh_construction.TriangleMesh(scene, np.ascontiguousarray(records[:, :9].reshape(-1, 3, 3)))
    assert geometry is not None
    rng = np.random.default_rng(72182 + idx*426)
    results = []
    for a in plot["surfaces"]:
        data = trace_surface(scene, records, a, plot["lights"], samples, rng)
        results.append((a['layer'], a['a'], a['b'], np.pad(data, ((2, 2), (2, 2), (0, 0)), mode='edge')))
    return idx, plot['type'], results


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--samples', type=int, default=128)
    parser.add_argument('--workers', type=int, default=3)
    opt = parser.parse_args()
    start = time.monotonic()
    manifest = json.loads((opt.input/'shops.json').read_text(encoding='utf-8'))
    maps = np.zeros((manifest['layers'], manifest['height'], manifest['width'], 4), dtype='uint8')
    opt.output.mkdir(exist_ok=True, parents=True)
    jobs = [(opt.input, i, room, opt.samples) for i, room in enumerate(manifest["plots"])]
    with ProcessPoolExecutor(opt.workers) as pool:
        for i, name, charts in pool.map(bake, jobs):
            for layer, x, y, pixels in charts:
                patch = maps[layer, y-2:y-2+pixels.shape[0], x-2:x-2+pixels.shape[1]]
                assert not patch.any() and pixels[..., 3].min() > 50
                patch[:] = pixels
            print(i, name, '%.2fs' % (time.monotonic()-start), flush=True)
    for i, data in enumerate(maps):
        file = opt.output/(manifest['hash']+'-'+str(i)+'.webp')
        # Near-lossless RGB to retain disagreement between adjacent channels.
        Image.fromarray(data).save(file, quality=96, method=5, exact=True)
        print(file, file.stat().st_size)
