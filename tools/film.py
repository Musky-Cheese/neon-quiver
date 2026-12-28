"""Relief for one breed. Run by tools/film.cjs, after tools/dermis.mjs.

The scans paint their wrinkles, seams and folds and leave the normal map all
but flat, so lamps slid over a face as over a mask. Read depth back from the
painted detail in four bands, in millimetres, by what the surface is: skin
creases finely, cloth folds broadly, hard gear hardly at all. Blood is dark
without being deep, so it is taken out of the reading first.
"""
import sys
import numpy as np
name = sys.argv[1]
N = 2048
D = 'build/film/' + name
load = lambda k, c: np.fromfile(D + '.' + k, np.uint8).reshape(N, N, c).astype(np.float32) / 255
rgb, bump, tissue = load('colour', 3), load('normal', 3), load('tissue', 4)
geo = 'build/dermis/mz_' + name + '.glb'
pos = np.fromfile(geo + '0', 'f').reshape(-1, 3)
uv = np.fromfile(geo + '2', 'f').reshape(-1, 2)
tri = np.fromfile(geo + '7', 'H').reshape(-1, 3)

# texels any triangle uses, and how many metres one of them covers
inside = np.zeros((N, N), np.float32)
P = uv[tri] * N - .5
e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
for p, a, b, d in zip(P, e1, e2, det):
    if abs(d) < 1e-6:
        continue
    x0, y0 = np.maximum(np.floor(p.min(0)), 0).astype(int)
    x1, y1 = np.minimum(np.ceil(p.max(0)), N - 1).astype(int)
    if x1 < x0 or y1 < y0:
        continue
    y, x = np.mgrid[y0:y1 + 1, x0:x1 + 1]
    dx, dy = x - p[0, 0], y - p[0, 1]
    s, t = (dx * b[1] - dy * b[0]) / d, (dy * a[0] - dx * a[1]) / d
    inside[y0:y1 + 1, x0:x1 + 1][(s >= -.02) & (t >= -.02) & (s + t <= 1.02)] = 1
Q = pos[tri]
area = np.linalg.norm(np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]), axis=1).sum()
texel = float(np.sqrt(area / np.abs(det).sum())) * 1000   # millimetres

f = np.fft.rfftfreq(N)[None, :] ** 2 + np.fft.fftfreq(N)[:, None] ** 2
def blur(a, s):
    k = np.exp(-2 * np.pi ** 2 * s * s * f).astype(np.float32)
    g = lambda v: np.fft.irfft2(np.fft.rfft2(v) * k, s=(N, N)).astype(np.float32)
    return g(a * inside) / np.maximum(g(inside), 1e-3)   # nothing bleeds in from outside the charts

finish = np.clip((tissue[..., 3] - .75) * 4, -1, 1)
skin, cloth = np.clip(finish, 0, 1), np.clip(-finish, 0, 1)
hard = 1 - skin - cloth
R, G, B = rgb.transpose(2, 0, 1)
blood = np.clip((R - np.maximum(G, B) * 1.35 - .02) * 7, 0, 1)
light = .299 * R + .587 * G + .114 * B
light = light + blood * (np.maximum(R * 1.15, light) - light)
tone = np.log(light + .09)
wide = blur(blood, 6)
scale = .8 / texel   # band widths are set for 0.8 mm texels
levels = [tone] + [blur(tone, s * scale) for s in (1.1, 3.2, 9, 24)]
bands = [np.tanh(a - b) for a, b in zip(levels, levels[1:])]
depth = [skin * .20 + cloth * .08 + hard * .06, skin * .80 + cloth * .45 + hard * .25,
         skin * 2.3 + cloth * 2.5 + hard * .6, skin * 3.0 + cloth * 5.0 + hard * .6]
height = sum(d * b * (1 - c * wide) for d, b, c in zip(depth, bands, (.1, .35, .75, .85)))
height = blur(height, .55)
gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * texel)
gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * texel)
edge = np.minimum.reduce([np.roll(inside, d, a) for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))])
gx, gy = gx * edge, gy * edge
# What little the scan's own map holds, brought up. Meshy's green runs down the image, as ours does: the painted
# detail and the map agree on both axes, which is checked here rather than assumed.
z = np.maximum(bump[..., 2] * 2 - 1, .3)
own = 1 if name == 'alpha' else 2.4
bx, by = [blur((bump[..., i] * 2 - 1) / z, .5 if name == 'alpha' else .9) * own for i in (0, 1)]
keep = .35 if name == 'alpha' else 1
m = inside > 0
agree = [float(np.corrcoef(a[m], -b[m])[0, 1]) for a, b in ((bx, gx), (by, gy))]
assert min(agree) > -.02, f'{name}: the scan and its paint disagree {agree}'
sx, sy = np.clip(-gx * keep + bx, -.95, .95), np.clip(-gy * keep + by, -.95, .95)
# colour: a light unsharp mask gives back what the scanner's JPEG softened
soft = np.stack([blur(rgb[..., i], 1.1 * scale) for i in range(3)], -1)
film = np.clip(rgb + (rgb - soft) * .45, 0, 1)

def bleed(a, steps=12):
    a, m = a.copy(), inside > 0
    for _ in range(steps):
        for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            e = np.roll(m, d, ax) & ~m
            a[e] = np.roll(a, d, ax)[e]
            m |= e
    return a
np.round(bleed(film) * 255).astype(np.uint8).tofile(D + '.film')
slope = bleed(np.stack([sx * .5 + .5, sy * .5 + .5, np.ones_like(sx)], -1))
slope[..., 2] = 1
np.round(slope * 255).astype(np.uint8).tofile(D + '.slope')
np.round(np.clip(bleed(height) / 5 + .5, 0, 1) * 255).astype(np.uint8).tofile(D + '.height')   # +-2.5 mm
print(f'{name}: {texel:.2f} mm a texel, slope sd {np.std(sx[m]) * 127:.1f} {np.std(sy[m]) * 127:.1f}, agrees {agree[0]:.2f} {agree[1]:.2f}, height sd {np.std(height[m]):.2f} mm, range {np.percentile(height[m], [1, 99]).round(2)}')
