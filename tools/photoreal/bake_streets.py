"""Bake sky visibility, short-range contact and the first bounce of the
daylight sun. Use Python, NumPy, Pillow and embreex after streets.cjs.

The two sample borders overlap at tile seams. Colour channels are linear
data, alpha is the height of the receiving pavement, including kerbs.
"""
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
import argparse
import json
import time

import numpy as np
from PIL import Image, ImageFilter
from embreex import mesh_construction, rtcore_scene


WIDTH, HEIGHT = 836, 1119
SUN = np.array([.83, .342, -.441], dtype='f')
SUN /= np.linalg.norm(SUN)


def trace(scene, surface, points, samples, rng):
    count = len(points)
    # Downward probe follows the first walkable pavement, including inert
    # plates. A high prop never becomes the ground under the vehicle.
    down = np.zeros_like(points)
    down[:, 1] = -1
    Y = .59 - scene.run(points, down, query='DISTANCE')
    y = np.maximum(-.016, np.minimum(.57, Y))
    points[:, 1] = y + .027
    polar = np.arange(samples, dtype='f')[None, :]
    rad = (polar + rng.random((count, samples), dtype='f')) / samples
    theta = (polar * (np.pi*(3-np.sqrt(5))) + rng.random((count, 1), dtype='f') * 2*np.pi).astype('f')
    rays = np.stack((np.cos(theta)*np.sqrt(rad), np.sqrt(1-rad), np.sin(theta)*np.sqrt(rad)), -1).reshape(-1, 3)
    # Sample a small footprint within the texel. Surface height stays fixed.
    origins = np.repeat(points, samples, axis=0)
    origins[:, ::2] += (rng.random((len(origins),2),dtype='f')-.5)*.112
    hit = scene.run(origins, rays, output=1)
    ids, dist = hit['primID'], hit['tfar']
    valid = ids >= 0
    def avg(x):
        return np.mean(x.reshape(count, samples),axis=1)
    contact = 1 - avg(np.exp(-dist*2.44)*.68 + np.exp(-dist*.615)*.32)
    sky = np.where(valid, 0, .69+.463*rays[:, 1])
    reflected = np.zeros_like(dist)
    if valid.any():
        normal = hit['Ng'][valid]
        normal /= np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-9)
        normal *= np.where(np.sum(rays[valid]*normal,axis=1,keepdims=True)>0,-1.,1.).astype('f')
        next_origin = origins[valid] + rays[valid]*dist[valid, None] + normal*.004
        albedo = surface[ids[valid]]
        hemi = rng.standard_normal(normal.shape,dtype='f')
        hemi /= np.maximum(np.linalg.norm(hemi,axis=1,keepdims=True),1e-9)
        hemi += normal
        hemi /= np.maximum(np.linalg.norm(hemi,axis=1,keepdims=True),1e-9)
        open_sky = scene.run(next_origin, hemi, query='DISTANCE') > 145.
        sky[valid] = albedo*open_sky*(.69+.463*hemi[:, 1])
        # Only secondary rays use the fixed afternoon sun. Keep visibility
        # for the direct light, headlights and moving actors fully dynamic.
        cosine = np.sum(SUN*normal,axis=1)
        front = cosine>.002
        if front.any():
            dirs = np.repeat(SUN[None,:],int(np.sum(front)),axis=0)
            sun = scene.run(next_origin[front], dirs, query='DISTANCE') > 155.
            lit = np.zeros_like(cosine)
            lit[front] = sun * cosine[front] * albedo[front]
            reflected[valid] = lit
    return np.stack((contact, np.sqrt(np.clip(avg(sky),0,1)), np.sqrt(np.clip(avg(reflected)*4,0,1)),
                     .482 + y*.823),axis=-1)


def bake(job):
    source, dest, tile, samples, version = job
    start = time.monotonic()
    rng = np.random.default_rng(709309 + 4429*tile)
    x = (np.arange(WIDTH,dtype='f') - 1.5 + (tile%3)*(WIDTH-4))/6 - 152
    z = (np.arange(HEIGHT,dtype='f') - 1.5 + (tile//3)*(HEIGHT-4))/5.8 - 220
    data = np.memmap(source/'city.bin',dtype='<f4',mode='r').reshape(-1,10)
    assert np.isfinite(data).all()
    # Keep the skyline. Far geometry across the opposite end of the city
    # cannot contribute at any material angle to the local bounce.
    cx,cz = data[:, :9:3], data[:,2:9:3]
    use = ((cx.max(axis=1) > x[0]-102) & (cx.min(axis=1) < x[-1]+102) &
           (cz.max(axis=1) > z[0]-102) & (cz.min(axis=1) < z[-1]+102))
    geom = data[use]
    scene = rtcore_scene.EmbreeScene()
    buffers = mesh_construction.TriangleMesh(scene,np.ascontiguousarray(geom[:,:9].reshape(-1,3,3)))
    assert buffers is not None
    pts = np.zeros((HEIGHT,WIDTH,3),dtype='f')
    pts[:,:,0] = x
    pts[:,:,2] = z[:,None]
    pts[:,:,1] = .59
    pts = pts.reshape(-1,3)
    probes = np.empty((len(pts),4),dtype='f')
    block = max(512, 256*1024//samples)
    for i in range(0, len(pts), block):
        probes[i:i+block] = trace(scene, geom[:,9], pts[i:i+block], samples, rng)
    assert np.isfinite(probes).all()
    values = probes.reshape(HEIGHT,WIDTH,4)
    channels = []
    for i,sigma in enumerate([.521,.996,1.698,0]):
        channel = Image.fromarray(np.uint8(np.clip(values[:,:,i]*255+.5,0,255)))
        if sigma:
            channel = channel.filter(ImageFilter.GaussianBlur(sigma))
        channels.append(channel)
    name = dest/(version+'-'+str(tile)+'.webp')
    Image.merge('RGBA',channels).save(name,quality=92,method=5)
    return (tile,len(geom),name.stat().st_size,round(time.monotonic()-start,1))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--samples',type=int,default=144)
    parser.add_argument('--workers',type=int,default=3)
    parser.add_argument('--tiles',default='4,3,1,0,5,2')
    args = parser.parse_args()
    report = json.loads((args.source/'street.json').read_text(encoding='utf-8'))
    assert (args.source/'city.bin').stat().st_size == report['all']*40
    version = report['hash']+'-'+str(args.samples)
    args.output.mkdir(exist_ok=True, parents=True)
    jobs = [(args.source,args.output,int(i),args.samples,version) for i in args.tiles.split(',')]
    with ProcessPoolExecutor(args.workers) as pool:
        for future in as_completed([pool.submit(bake,job) for job in jobs]):
            tile, triangles, size, seconds = future.result()
            print('tile',tile,'triangles',triangles,'bytes',size,'seconds',seconds,flush=True)
