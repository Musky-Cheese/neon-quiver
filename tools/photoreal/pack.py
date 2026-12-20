"""Photorealism bake, step 3 of 3 (PHOTOREALISM.md): turn the Blender bake into the files the game streams.

    python tools/photoreal/pack.py [--dir build/photoreal] [--out baked/garden] [--sky 1.0] [--local 1.0] [--png]

Reads section.json, bake.npz and bake.json; writes
    baked/garden/lightmap.webp   2048 x 2048, RGB = sqrt(irradiance / range)
    baked/garden/probes.bin      both probe grids as ambient cubes, RGBA8, same encoding
    baked/garden/manifest.json   ranges, the layout hash the bake belongs to, sizes
and prints the size report. Needs numpy and Pillow.

The bake holds each light's contribution for a plain white source. Here they get the game's own numbers:
    irradiance = pi * ( k_sky * sky  +  sun colour * sunind  +  k_local * local )
k_sky is chosen so that open sky gives an up-facing surface the Look's sky irradiance (THEMES.photo.ambHi); --sky and
--local scale the sky and the manor's lights for look development without baking again.
"""
import json, os, sys
import numpy as np
from PIL import Image

def opt(name, default):
    return type(default)(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default
DIR, OUT = opt('--dir', 'build/photoreal'), opt('--out', 'baked/garden')
K_SKY, K_LOCAL, PNG = opt('--sky', 1.0), opt('--local', 1.0), '--png' in sys.argv

S = json.load(open(os.path.join(DIR, 'section.json'))); meta = json.load(open(os.path.join(DIR, 'bake.json')))
Z = np.load(os.path.join(DIR, 'bake.npz'))
if meta['layout'] != S['layout']['hash']: sys.exit('bake.npz was made for another layout: export and bake again')
ATLAS, GPX = S['layout']['atlas'], S['layout']['groundPx']
PW, PH, PD = S['probeSize']
lum = lambda a: a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11

sun = np.array(S['sun']['colour'], np.float32)
cal = Z['pr_sky'][meta['calibration'][1], meta['calibration'][0]].astype(np.float32)        # open sky on an up-facing quad
if lum(cal) <= 0: sys.exit('the sky calibration texel is black: the sky bake failed')
k_sky = K_SKY * lum(np.array(S['sky']['up'], np.float32)) / (np.pi * lum(cal))
def combine(prefix):
    f = lambda k: Z[prefix + k].astype(np.float32)
    return np.pi * (k_sky * f('sky') + sun * f('sunind') + K_LOCAL * f('local'))

def fill(img, valid, rounds):
    """Push valid texels outward into invalid ones (chart padding, texels inside walls), a ring at a time."""
    img = img.copy(); valid = valid.copy()
    for _ in range(rounds):
        if valid.all(): break
        acc = np.zeros_like(img); cnt = np.zeros(valid.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            v = np.roll(valid, (dy, dx), (0, 1)).astype(np.float32); acc += np.roll(img, (dy, dx), (0, 1)) * v[..., None]; cnt += v
        new = (~valid) & (cnt > 0)
        img[new] = acc[new] / cnt[new][:, None]; valid = valid | new
    return img

# ---- lightmap ----
lm = combine('lm_')
mask = np.zeros((ATLAS, ATLAS), bool)
for x, y, w, h in S['layout']['rects']: mask[y:y + h, x:x + w] = True
ground = np.zeros_like(mask); ground[:GPX, :GPX] = True
sky_seen = lum(Z['lm_sky'].astype(np.float32)) > 0                 # a ground texel inside a wall or under a solid base saw nothing
charts = fill(np.where(mask[..., None], lm, 0), mask, 2)           # each chart's border ring carries its own edge colour
g = fill(np.where((ground & sky_seen)[..., None], lm, 0), ground & sky_seen, 6)
lm = np.where(ground[..., None], g, charts)
lm_range = float(max(0.5, np.percentile(lum(lm[mask | ground]), 99.9) * 1.25))
lm8 = (np.sqrt(np.clip(lm / lm_range, 0, 1)) * 255 + 0.5).astype(np.uint8)
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.startswith('lightmap.') or f in ('probes.bin', 'manifest.json'): os.remove(os.path.join(OUT, f))
lm_file = 'lightmap.png' if PNG else 'lightmap.webp'
if PNG: Image.fromarray(lm8, 'RGB').save(os.path.join(OUT, lm_file))
else: Image.fromarray(lm8, 'RGB').save(os.path.join(OUT, lm_file), quality=92, method=6)

# ---- probes ----
pr = combine('pr_')                                                 # rows: layer * PH + row, columns: face * nx + ix
valid = np.zeros((PH * PD, PW), bool); layout = []
row0 = 0
for key in ('ext', 'int'):
    nx, ny, nz = S['probes'][key]['n']
    cube = np.stack([pr.reshape(PD, PH, PW, 3)[:ny, row0:row0 + nz, f * nx:(f + 1) * nx] for f in range(6)])   # face, y, z, x, rgb
    seen = np.stack([Z['pr_sky'].astype(np.float32).reshape(PD, PH, PW, 3)[:ny, row0:row0 + nz, f * nx:(f + 1) * nx] for f in range(6)])
    ok = lum(seen).sum(0) > 1e-5                                    # a probe inside a wall sees no sky on any face
    for _ in range(4):                                              # fill buried probes from their neighbours
        if ok.all(): break
        acc = np.zeros_like(cube); cnt = np.zeros(ok.shape, np.float32)
        for ax in (0, 1, 2):
            for s in (1, -1):
                v = np.roll(ok, s, ax).astype(np.float32); acc += np.roll(cube, s, ax + 1) * v[None, ..., None]; cnt += v
        new = (~ok) & (cnt > 0)
        cube[:, new] = acc[:, new] / cnt[new][None, :, None]; ok = ok | new
    full = pr.reshape(PD, PH, PW, 3)
    for f in range(6): full[:ny, row0:row0 + nz, f * nx:(f + 1) * nx] = cube[f]
    if ny < PD: full[ny:, row0:row0 + nz, :6 * nx] = full[ny - 1:ny, row0:row0 + nz, :6 * nx]
    layout.append({'grid': key, 'probes': nx * ny * nz, 'buried': int((~(lum(seen).sum(0) > 1e-5)).sum())})
    row0 += nz
pr = pr.reshape(PD, PH, PW, 3)
pr[0, meta['calibration'][1], meta['calibration'][0]] = 0          # the calibration texel is not a probe
pr_range = float(max(0.5, np.percentile(lum(pr), 99.9) * 1.25))
p8 = np.full((PD, PH, PW, 4), 255, np.uint8); p8[..., :3] = (np.sqrt(np.clip(pr / pr_range, 0, 1)) * 255 + 0.5).astype(np.uint8)
open(os.path.join(OUT, 'probes.bin'), 'wb').write(p8.tobytes())

manifest = {'version': 1, 'layout': S['layout']['hash'], 'sun': S['sun'], 'baked': meta,
            'lightmap': {'file': lm_file, 'size': ATLAS, 'range': lm_range},
            'probes': {'file': 'probes.bin', 'size': [PW, PH, PD], 'range': pr_range, 'grids': layout},
            'levels': {'sky': float(k_sky), 'skyScale': K_SKY, 'local': K_LOCAL}}
# The client uses the exact manifest bytes in the lighting cache key.
with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8', newline='\n') as out:
    json.dump(manifest, out, indent=1)
total = 0
for f in (lm_file, 'probes.bin', 'manifest.json'):
    n = os.path.getsize(os.path.join(OUT, f)); total += n; print('%-16s %8.1f KB' % (f, n / 1024))
print('%-16s %8.1f KB   lightmap range %.2f, probe range %.2f, sky level %.3f' % ('total', total / 1024, lm_range, pr_range, k_sky))
