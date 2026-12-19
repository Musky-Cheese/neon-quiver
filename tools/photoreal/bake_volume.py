"""Trace diffuse irradiance for moving objects, facades and underpasses.

Use the city.bin export from streets.cjs. The result is one RGBA WebP
containing four horizontal slices. R and G encode the horizontal first
moment of incoming radiance, B the sky, A the first bounce from the sun.
Direct sunlight and its shadows stay dynamic in every lighting mode.
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from embreex import mesh_construction, rtcore_scene

WIDTH, HEIGHT = 418, 559
ALTITUDES = (.48, 1.64, 3.65, 6.68)
SUN = np.array([.83, .342, -.441], dtype='f')
SUN /= np.linalg.norm(SUN)


def angular_moments(scene, colours, points, samples, rng):
    """Stratified full-sphere quadrature. Include one diffuse reflection."""
    n = len(points)
    rings = np.arange(samples, dtype='f')[None, :]
    cosine = 1 - (rings + rng.random((n, samples), dtype='f')) * (2 / samples)
    theta = rings * (np.pi * (3 - np.sqrt(5))) + rng.random((n, 1), dtype='f') * (2*np.pi)
    radius = np.sqrt(np.maximum(0, 1 - cosine*cosine))
    dirs = np.stack([radius*np.cos(theta), cosine, radius*np.sin(theta)], -1).astype('f').reshape(-1, 3)
    origins = np.repeat(points, samples, axis=0)
    # A probe is a small volume of air. Dither away the arbitrary side
    # of an almost coincident pane of glass, doorframe or window mullion.
    origins += (rng.random(origins.shape, dtype='f') - .5) * .153
    hit = scene.run(origins, dirs, output=1)
    mask = hit['primID'] >= 0
    # A ray below the horizon that escapes the edge of the exported
    # ground still sees the land rather than the sky.
    sky = np.where(dirs[:, 1] < 0, .063, .679 + .532*dirs[:, 1])
    sun = np.zeros_like(sky)
    if mask.any():
        normal = hit['Ng'][mask]
        normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
        normal *= np.where(np.sum(dirs[mask]*normal, axis=1, keepdims=True)>0, -1., 1.).astype('f')
        q = origins[mask] + dirs[mask] * hit['tfar'][mask, None] + normal*.007
        c = colours[hit['primID'][mask]]
        hemi = rng.standard_normal(normal.shape, dtype='f')
        hemi /= np.maximum(np.linalg.norm(hemi, axis=1, keepdims=True), 1e-9)
        hemi += normal
        hemi /= np.maximum(np.linalg.norm(hemi, axis=1, keepdims=True), 1e-9)
        free = scene.run(q, hemi, query='DISTANCE') > 149.
        sky[mask] = c * np.where(free, np.maximum(.063, .679 + .532*hemi[:, 1]), .041)
        front = np.sum(normal*SUN, axis=1)
        visible = front > .001
        if visible.any():
            rays = np.repeat(SUN[None, :], int(np.sum(visible)), axis=0)
            free = scene.run(q[visible], rays, query='DISTANCE') > 155.
            light = np.zeros_like(c)
            light[visible] = c[visible] * front[visible] * free
            sun[mask] = light
    def avg(values):
        return np.mean(values.reshape(n, samples), axis=1)
    luminance = sky + sun*.74
    scale = 1 / (avg(luminance) + .058)
    return np.stack((avg(dirs[:, 0]*luminance)*scale,
                     avg(dirs[:, 2]*luminance)*scale, avg(sky)*2, avg(sun)*2), -1)


def encode(pixels):
    # Smooth within a slice, never across a slice boundary. A nonzero
    # alpha floor permits stable unpremultiplication on an 8-bit canvas.
    channels = []
    for i,(scale,offset) in enumerate([(.78,.5),(.78,.5),(.914,0),(.539,.46)]):
        channel = pixels[:,:,i]
        if i >= 2:
            channel = np.sqrt(np.maximum(0,channel*(1 if i == 2 else 3.152)))
        d = np.uint8(np.clip((channel*scale+offset)*255+.5,0,255))
        channels.append(Image.fromarray(d).filter(ImageFilter.GaussianBlur(.695 if i==3 else .432)))
    return Image.merge('RGBA', channels)


def bake(folder, dest, samples):
    start = time.monotonic()
    report = json.loads((folder/'street.json').read_text())
    src = np.memmap(folder/'city.bin', dtype='<f4', mode='r').reshape(-1,10)
    assert report['all'] == len(src) and np.isfinite(src).all()
    scene = rtcore_scene.EmbreeScene()
    mesh = mesh_construction.TriangleMesh(scene, np.ascontiguousarray(src[:,:9].reshape(-1,3,3)))
    assert mesh is not None
    coords = np.empty((HEIGHT,WIDTH,3), dtype='f')
    coords[:,:,0] = -154 + (np.arange(WIDTH, dtype='f') + .5)
    coords[:,:,2] = -230.5 + (np.arange(HEIGHT, dtype='f')[:, None]+.5)*.75
    size = max(128, 196608//samples)
    atlas = Image.new('RGBA',(WIDTH*2,HEIGHT*2+1))
    dest.mkdir(exist_ok=True,parents=True)
    name = 'volume-'+report['hash']+'-'+str(samples)
    for j,y in enumerate(ALTITUDES):
        rng = np.random.default_rng(113866 + 13*j)
        coords[:,:,1] = y
        points = coords.reshape(-1,3)
        pixels = np.empty((len(points),4), dtype='f')
        for k in range(0,len(points),size):
            pixels[k:k+size] = angular_moments(scene,src[:,9],points[k:k+size],samples,rng)
        assert np.isfinite(pixels).all()
        planes = pixels.reshape(HEIGHT,WIDTH,4)
        print('height',y,'seconds',round(time.monotonic()-start,1),'mean',pixels.mean(axis=0),flush=True)
        chart = encode(planes)
        atlas.paste(chart, ((j%2)*WIDTH,(j//2)*HEIGHT))
    atlas.paste(atlas.crop((0,2*HEIGHT-1,2*WIDTH,2*HEIGHT)),(0,2*HEIGHT))
    target = dest/(name+'.webp')
    atlas.save(target,quality=96,method=6)
    with Image.open(target) as im:
        err = np.abs(np.asarray(im,dtype='f') - np.asarray(atlas,dtype='f'))
        print(target, target.stat().st_size, 'mean error',err.mean(axis=(0,1)),flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--samples',type=int,default=512)
    args = parser.parse_args()
    if args.samples < 8:
        parser.error('Use at least eight samples')
    bake(args.source,args.output,args.samples)
