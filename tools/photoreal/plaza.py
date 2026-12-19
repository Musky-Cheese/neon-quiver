"""Trace deposits around the actual Sector 07 street fixtures (metres).

Run from the repository root with Python, Pillow and numpy. The two layers are
surface deposits, then rubber and fluid. Each quadrant overlaps its neighbours
by 16 texels at each edge so trilinear filtering can cross the centre lines.
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image

R = np.random.default_rng(73391)
N, PPM = 2016, 31.0
soil, oil = np.zeros((2, N, N), dtype=np.float32)
axis = (np.arange(N, dtype=np.float32) + .5 - N / 2) / PPM
x, z = axis[None, :], axis[:, None]


def octave(size):
    pixels = R.random((size, size), dtype=np.float32)
    return np.asarray(Image.fromarray(pixels).resize((N, N), Image.Resampling.BICUBIC)) - .5


def ramp(t):
    return np.clip(t, 0, 1)


def coordinates(cx, cz, width, length, angle=0):
    reach = int(math.ceil(max(width, length) * PPM))
    u, v = round(cx * PPM) + N // 2, round(cz * PPM) + N // 2
    i = (slice(max(0, v - reach), v + reach), slice(max(0, u - reach), u + reach))
    a, b = x[:, i[1]] - cx, z[i[0], :] - cz
    c, s = math.cos(angle), math.sin(angle)
    return i, a * c - b * s, a * s + b * c


def stain(layer, cx, cz, w, h, amount, angle=0):
    i, u, v = coordinates(cx, cz, 1.5 * w, 1.5 * h, angle)
    d = np.hypot(u / w, v / h)
    layer[i] += ramp(1.22 - d + drift[i] * .48) ** 1.53 * amount


def deposits(cx, cz, w, h, angle=0, round_base=False):
    i, u, v = coordinates(cx, cz, w + 2.7, h + 2.7, angle)
    if round_base:
        d = np.hypot(u, v) - w
    else:
        d = np.hypot(np.maximum(abs(u) - w, 0), np.maximum(abs(v) - h, 0))
    # Mineral ring at the joint, a looser fringe of swept dirt and a few
    # trickles that run downslope. Avoid a symmetric halo round each item.
    soil[i] += np.exp(-6.3 * abs(d)) * .61
    soil[i] += ramp(1.21 - d * 1.32 + drift[i] * .69) * (.29 + .54 * drift[i])
    for _ in range(R.integers(6, 16)):
        t = R.uniform(-math.pi, math.pi)
        a, b = math.sin(t) * (w + .18), math.cos(t) * (h + .18)
        stain(soil, cx + a, cz + b, R.uniform(.054, .34), R.uniform(.09, .56),
              R.uniform(.27, .62), t + R.uniform(-.62, .62))


# A scale cascade drives runoff and the broken edges of older marks.
fine = octave(1311)
drift = octave(69) * .78 + octave(177) * .49 + octave(401) * .42 + fine * .29
soil += ramp(drift + octave(39) * .63 - .173) * .73
r = np.hypot(x, z)
deposits(0, 0, 4.31, 4.31, round_base=True)
soil += np.exp(-abs(r - 15.695) * 4.1) * (.255 + drift * .52)
for i in range(4):
    a = i * math.pi / 2
    c, s = math.cos(a), math.sin(a)
    for depth in (7.63, 14.85, 21.8):
        lane = (2.18 if i % 2 else -2.22) if depth > 20 else (-.963 if i % 2 else 1.02)
        deposits(c * lane + s * depth, c * depth - s * lane, .419, .419, a, True)
    for sign in (-1, 1):
        for light in range(5):
            side, depth = sign * 1.696, 6.25 + 1.84 * light
            stain(soil, c * side + s * depth, c * depth - s * side, .226, .42, .39, a)
for a, b in [(-6,13), (6,-13), (15,5), (-15,-5), (-21,14), (23,21), (-6,24), (9,-25)]:
    deposits(a, b, .81, .35)
    stain(soil, a + .3, b - .54, .66, 1.73, .41, -.23)
for a, b in [(-3.4,12.5), (3.4,12.5), (-3.4,-12.5), (3.4,-12.5), (-12.5,3.4), (-12.5,-3.4), (12.5,-3.4)]:
    angle = 0 if abs(a) < 4 else math.pi / 2
    deposits(a, b, 1.26, .31, angle)
    if not angle:
        stain(soil, a + R.uniform(-.53, .53), b + math.copysign(1.02, b), 1.88, .32, .38)
for a, b in [(0,-12.7), (5.25,12.7), (-12.7,0), (12.7,-6), (-17,-19), (18,16), (-26,26), (28,-27)]:
    radius = 1.66 if abs(a) >= 17 else .3
    deposits(a, b, radius, radius, round_base=True)
for a, b in [(-9,24), (-5.5,24.6), (11,-26), (27,5), (-28,-9), (-5,-30), (6,30), (30,-12)]:
    deposits(a, b, 1.52, .28, math.pi / 2 if abs(a) > 24 else 0)


# Cars, fluid trails and scuffing from service vehicles turning under the rail.
for a, b, angle in [(15,-17,.55), (-21,12,-1.1), (24,22,2.2)]:
    deposits(a, b, .87, 1.96, angle)
    for _ in range(39):
        stain(oil, a + R.normal(0, .69), b + R.normal(0, .89),
              R.uniform(.053, .63), R.uniform(.111, .83), R.uniform(.35, .97), angle)
    for t in np.arange(.4, 6.15, .17):
        stain(oil, a + math.sin(angle) * t + R.normal(0, .146), b + math.cos(angle) * t,
              R.uniform(.027, .128), .133, R.uniform(.16, .94), angle)


def track(points, strength):
    pts = np.asarray(points, np.float32)
    t = np.linspace(0, 1, 483, dtype=np.float32)[:, None]
    curve = (1-t)**3*pts[0] + 3*(1-t)**2*t*pts[1] + 3*(1-t)*t*t*pts[2] + t**3*pts[3]
    along = 0
    for (a, b), (c, d) in zip(curve, curve[1:]):
        diff = math.hypot(c-a, d-b)
        angle = math.atan2(c-a, d-b)
        power = strength * min(1., along * .36) * (.863 + .156 * math.sin(along * 1.31))
        for side in (-.81, .81):
            cx, cz = a + math.cos(angle) * side, b - math.sin(angle) * side
            if max(abs(cx), abs(cz)) > 31.76:
                continue
            i, u, v = coordinates(cx, cz, .29, .29, angle)
            # Two contact bands each side of a narrow tread groove.
            w = ramp((.127 - abs(u)) * 48) * ramp((.049 + diff - abs(v)) * 23)
            w *= .21 + .79 * ramp((abs(abs(u)-.042) - .002) * 60)
            oil[i] = np.maximum(oil[i], w * power)
        along += diff


track([(2,34), (5,16), (9,26), (24,22)], .639)
track([(-34,4), (-23,5), (-25,12), (-21,12)], .714)
track([(12,-33), (4,-16), (14,-21), (15,-17)], .572)
track([(-9.6,14), (-3,9), (13,19), (7.2,3.15)], .38)
track([(-8.1,-5.78), (-14,-16), (5,-9), (4.92,-15.13)], .24)
# Drips, rubber heel transfers, paint loss and splashes have different scales.
for _ in range(216):
    a, b = R.uniform(-27., 27., 2)
    for j in range(R.integers(2, 16)):
        h = R.uniform(.03, .097)
        stain(oil, a + R.normal(0, .39), b + R.normal(0, .21), h,
              h * R.uniform(.64, 1.64), R.uniform(.16, .82), R.uniform(-3, 3))

edge = ramp((32 - np.maximum(abs(x), abs(z))) * .7)
soil = ramp((soil * (.86 + fine * .618) + drift * .16) * edge)
oil = ramp(oil * (1.07 + .87 * drift + .579 * fine) * edge)
tiles = []
for field in [soil, oil]:
    for side_z in (0, 992):
        for side_x in (0, 992):
            # The runtime flips each tile vertically at upload.
            tiles.append(field[side_z:side_z+1024, side_x:side_x+1024][::-1])
data = (np.concatenate(tiles, axis=0) * 255 + .5).astype(np.uint8)
out = Path('textures/plaza.webp')
Image.fromarray(data).save(out, quality=91, method=6)
print(out, out.stat().st_size)
