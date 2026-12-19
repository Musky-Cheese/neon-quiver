"""Assign ground-level reflection captures to the actual street plan.

First use tools/photoreal/addresses.cjs in the browser harness to export
the placement and collision data. Run this file with the output folder.
After rebuilding, run reflections.cjs in PROBE_BAKE mode on WebGPU.

Each texel has two capture indices, a blend and a gain. Store those in an
opaque lossless WebP so browsers never premultiply the indices. At run time
the renderer puts them in the same texture array as the lighting charts.
"""
from math import cos, sin, hypot
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image, ImageFilter

# Name, camera centre, axis-aligned projection volume half extents.
# Keep the first six aligned to the hall and its entrance and 58..61 high.
SITES=[
    ('Hall west', -5.52,2.39,219, 2.21,1.21,4.01),
    ('Hall centre', 0,2.48,216.32, 4,1.24,6.63),
    ('Hall east', 5.41,2.45,219, 2.33,1.21,4.01),
    ('Shoji', 0,2.51,214.24, 9.13,1.41,1.19),
    ('Engawa', 0,1.76,209.86, 13.2,2.32,3.33),
    ('Torii', -2.1,1.87,186, 24,7,21.7),
    ('South arcade', 0,2.42,19, 31,22,23),
    ('North arcade', 0,2.57,-19, 31,22,23),
    ('Yard entrance', 0,2.24,-57, 6,9,19),
    ('Yard', 0,2.32,-109, 20,10,36),
    ('Gate stalls', 81,2.29,0, 16,10,8),
    ('Market centre', 113,2.3,0, 24,9,10),
    ('East court', -84,2.24,0, 16,9,6),
    ('West court', -112,2.14,0, 21,9,6),
    ('Metro', -113,2.35,-96, 17,4,28),
    ('Nexus', -104,2.57,100, 19,6,21),
    ('West arcade', -29,2.12,-.8, 17,19,31),
    ('East arcade', 29,2.34,1.11, 17,19,31),
    ('Warrens lane', -57,2.11,0, 16,7,5.8),
    ('Market lane', 58,2.19,0, 16,9,6),
    ('South lane', 0,2.08,55, 6,8,17),
    ('Central station', 0,2.45,-139.2, 25,9,14),
    ('Central car', -.25,1.73,-148.75, 7.51,1.11,1.51),
    ('Flooded car', -99.25,1.79,-102.25, 1.53,1.2,7.51),
    ('Clinic', -116.66,1.91,126.43, 11,3.84,11),
    ('Triage', -104,2.39,85.5, 12,3.35,5.55),
    ('Quay', 211.6,2.22,-.33, 19,8,18),
    ('Gatehouse', 169,2.18,0, 16,8,9),
    ('Oil plant', 172,2.23,116, 33,11,14),
    ('Freight west', 68,2.19,-98, 27,9,9),
    ('Freight east', 149,2.21,-97, 39,13,11),
    ('Petrol island', 15.9,2.26,93.16, 5.8,2.6,6.4),
    ('Residential west', -31.3,2.19,115.3, 22,5,8),
    ('Residential east', 35,2.23,115, 22,5,8),
    ('Cottage', -39.42,1.76,105.91, 4.6,1.74,4.5),
    ('Lake', -6.25,2.27,233.35, 25,8,22),
    ('West garden', -28.53,2.16,196.32, 20,8,22),
    ('East garden', 26.32,2.34,206, 16,9,28),
    ('Lanterns north', 95,2.07,-21.94, 22,7,11),
    ('Lanterns south', 116,2.09,21.45, 22,7,11),
    ('Warrens north', -115.35,2.18,-19.63, 18,7,10),
    ('Warrens south', -90.18,2.09,22.28, 18,7,10),
    ('Hospital link', -72.65,2.4,95.19, 19,6,6),
    ('Clinic wing', -90.57,2.13,119, 13,5,15),
    ('Underpass', -54.48,2.14,-100.63, 22,5,7),
    ('Rail tunnel', -91.26,2.32,-51.9, 6,6,21),
    ('Outskirts', -.13,2.08,87, 13,7,15),
    ('Junction', -.65,2.28,116, 15,8,17),
    ('Power station', 123.63,2.23,116.41, 30,11,12),
    ('Quayside approach', 198,2.04,-56.2, 12,8,33),
    ('Harbour north', 189.36,2.07,-28, 22,8,17),
    ('Harbour south', 199.71,2.14,25, 25,8,17),
    ('Freight gate', 199.88,2.33,57, 12,7,28),
    ('South bridge', 0,2.12,151.96, 14,6,17),
    ('Ink arcade', 31.4,2.27,-31, 12,12,13),
    ('Pawn arcade', -31.77,2.28,-27.1, 12,11,18),
    ('Cafe arcade', 27.67,2.19,30.72, 16,14,12),
    ('Bar arcade', -26.62,2.22,32.45, 17,11,11),
    ('Central upper', 1,29,4, 42.3,48,42.3),
    ('Central roof', -11,69,-7, 44,66,45),
    ('West upper', -89,21,-1, 23,21,28),
    ('East upper', 104,22,1, 31,23,31)
]

# Use six of the small cameras for the remaining rail cars. Looking
# down an aisle through seats and partitions cannot be approximated by
# an exterior capture. The last two cover the relocated cottage and the
# underside of the viaduct. The atlas dimensions and slot count stay fixed.
EXTRA_ROOMS=[
    ('Central west car', -15.25,1.73,-148.75, 7.51,1.11,1.51),
    ('Central east car', 14.75,1.73,-148.75, 7.51,1.11,1.51),
    ('Evacuation west car', -15.25,1.73,-163.75, 7.51,1.11,1.51),
    ('Evacuation east car', -.25,1.73,-163.75, 7.51,1.11,1.51),
    ('Flooded north car', -99.25,1.79,-117.25, 1.53,1.2,7.51),
    ('Flooded south car', -99.25,1.79,-87.25, 1.53,1.2,7.51),
    ('East cottage', 28.464,1.76,133.89, 4.06,1.61,4.05),
]
EXTRA_STREETS=[('Viaduct', -.23,2.27,77.18, 7.32,4.16,7.2)]


def unit_vectors(count):
    n=np.arange(count)
    y=(n+.5)*2/count-1
    x=np.sqrt(1-y*y)
    return np.column_stack([x*np.cos(n*2.39996),y,x*np.sin(n*2.39996)]).astype('f')


def survey(layout,folder):
    from embreex import mesh_construction, rtcore_scene
    captures=SITES.copy()
    assert len(captures)==62 and len(layout['plots'])==34
    for i,r in enumerate(layout['plots']):
        yaw,d=r['yaw'],r['d']
        dx,dz=sin(yaw),cos(yaw)
        x,z=r['x']+d*.47*dx,r['z']+d*.47*dz
        w=d if abs(dx)>.5 else r['w']
        l=d if abs(dz)>.5 else r['w']
        h=r['h']
        captures.append((r['type']+' '+str(i),x,min(2.09,h*.5),z,w*.5,h*.5,l*.5))
    captures.extend(EXTRA_ROOMS + EXTRA_STREETS)
    # Look for a free camera inside each volume. The preferred location is
    # the floor-plan centre, unless obstructed by kiosks, seats or railings.
    scene=rtcore_scene.EmbreeScene()
    data=np.memmap(folder/'city.bin',dtype='f',mode='r').reshape(-1,10)
    mesh=mesh_construction.TriangleMesh(scene,np.ascontiguousarray(data[:,:9].reshape(-1,3,3)))
    boxes=np.array(layout['boxes'])
    directions=unit_vectors(86)
    output=[]
    for i,(name,x,y,z,w,h,l) in enumerate(captures):
        du,dv=min(w*.42,6),min(l*.42,6)
        u,v=np.meshgrid(np.linspace(-du,du,19),np.linspace(-dv,dv,19))
        q=np.c_[u.flatten(),v.flatten()]
        candidates=np.float32([[x+a,y,z+b] for a,b in q])
        ct=len(directions)
        origins=candidates.repeat(ct,axis=0)
        rays=np.tile(directions,(len(candidates),1))
        distances=scene.run(origins,rays,query='DISTANCE').reshape(-1,ct)
        # A shadowed skylight or shop is allowed to be enclosed. Disallow
        # embedding the camera inside solid collision volumes.
        px,py,pz=candidates.T
        free=np.ones(len(candidates),bool)
        for a,b,lo,hi,c,d in boxes:
            if hi<=y or lo>=y or a>x+du or b<x-du or c>z+dv or d<z-dv:continue
            free&=~((px>a-.06)&(px<b+.06)&(pz>c-.06)&(pz<d+.06))
        clear=np.percentile(distances,6,axis=1)
        near=np.mean(np.minimum(1.7,distances),axis=1)
        cost=np.hypot(u,v).ravel()*.088+np.sqrt(np.sum((q/[w,l])**2,axis=1))*.37
        score=free*24+np.minimum(1,clear)*2+near*.71-cost
        best=np.argmax(score)
        if not free[best] or clear[best]<.46:
            print('Check',name,'free',free[best],'clear',round(clear[best],2),flush=True)
        xx,yy,zz=candidates[best]
        if cost[best]>.036:print('Adjusted',name,round(xx,2),round(zz,2),flush=True)
        output.append([name]+[round(float(a),3) for a in [xx,yy,zz,w,h,l]])
    return output,navigation_points(layout,scene)


def navigation_points(layout,scene):
    """Evaluate the clearance of actual reachable ground cells once."""
    nav=layout['nav']
    cell=np.array(nav['walk'])
    x=nav['x0']+(cell%nav['w']+.5)*nav['cell']
    z=nav['z0']+(cell//nav['w']+.5)*nav['cell']
    positions=np.column_stack([x,np.full_like(x,1.973),z]).astype('f')
    directions=unit_vectors(32)
    clear=[]
    for batch in np.array_split(positions,12):
        dist=scene.run(np.repeat(batch,len(directions),axis=0),np.tile(directions,(len(batch),1)),
                       query='DISTANCE').reshape(len(batch),-1)
        clear.append(np.percentile(dist,6,axis=1))
    return (x,z,np.concatenate(clear))


def fill_gaps(top,points,ix,iz,gates,sites):
    """Place smaller capture heads where there are still contiguous gaps.
    Prefer open, well-centred views. Reject coincident and buried cameras.
    """
    x,z,clear=points
    a,b,c=top[:,iz,ix]
    influence=ease(.032,.339,a)*ease(.001,.149,a+b-2*c)
    need=(1-influence)**2
    values=np.zeros_like(gates,dtype='f')
    values[iz,ix]=need
    # Integral image of the remaining uncovered area.
    table=values.cumsum(0).cumsum(1)
    def density(radius):
        x0,x1=ix-radius,ix+radius
        z0,z1=iz-radius,iz+radius
        return table[z1,x1]+table[z0,x0]-table[z1,x0]-table[z0,x1]
    preference=need*(density(22)+density(9)*2.3+1)
    merit=preference*np.clip(clear,.32,1.21)*(clear>.49)
    far=np.ones(len(x),dtype=bool)
    for _,cx,cy,cz,*_ in sites:
        if cy<10:
            far&=(x-cx)**2+(z-cz)**2>13.69
    merit*=far
    p=merit.argmax()
    if merit[p]<=0:raise ValueError('No gap to fill')
    # Projection walls align with the end of the street, rather than with
    # the post directly in front of the camera or a remote district.
    def depth(dx,dz):
        xs=ix[p]+dx*np.arange(1,57)
        zs=iz[p]+dz*np.arange(1,57)
        solid=gates[np.clip(zs,0,len(gates)-1),np.clip(xs,0,gates.shape[1]-1)]
        return (np.argmax(solid)+1)*.5 if solid.any() else 28
    w=max(4,(depth(1,0)+depth(-1,0))*.48)
    d=max(4,(depth(0,1)+depth(0,-1))*.48)
    return ['Street '+str(len(sites)),round(float(x[p]),3),1.973,round(float(z[p]),3),
            round(w,2),round(min(13,max(4,.52*(w+d))),2),round(d,2)]

def ease(a,b,f):
    u=np.clip((f-a)/(b-a),0,1)
    return u*u*(3-2*u)


def field(layout,captures,points):
    # Same grid as the skyline and room atlas. Keep one opaque screen for
    # indices and blend and one for confidence. The runtime combines them.
    width,height=836,1119
    X=(np.arange(width,dtype='f')+.5)*.5+layout['bounds']['x0']-14
    Z=(np.arange(height,dtype='f')+.5)*.5+layout['bounds']['z0']-14
    gates=np.zeros((height,width),bool)
    for a,b,lo,hi,c,d in layout['boxes']:
        if lo>1.55 or hi<2.34 or max(b-a,d-c)<1.37:continue
        j,k=np.searchsorted(Z,[c-.144,d+.144])
        u,v=np.searchsorted(X,[a-.144,b+.144])
        gates[j:k,u:v]=True
    position=np.zeros((3,height,width),dtype='uint8')
    top=np.zeros((3,height,width),dtype='f')
    ix=np.rint((points[0]-X[0])*2).astype(int)
    iz=np.rint((points[1]-Z[0])*2).astype(int)
    for i in range(240):
        if i==len(captures):captures.append(fill_gaps(top,points,ix,iz,gates,captures))
        if 58<=i<62:continue
        name,x,y,z,w,h,d=captures[i]
        interior=i in (0,1,2,22,23,34) or 62<=i<96+len(EXTRA_ROOMS)
        rx,rz=(w+.67,d+.67) if interior else (w*1.88,d*1.88)
        a,b=np.searchsorted(X,[x-rx,x+rx])
        c,e=np.searchsorted(Z,[z-rz,z+rz])
        xx,zz=np.meshgrid(X[a:b],Z[c:e])
        if interior:
            dist=np.maximum(np.abs(xx-x)-w,np.abs(zz-z)-d)
            strength=ease(.64,-.31,dist)
            # Keep the shoji and the train end caps permeable at the seam.
            score=strength*(1.43 if i in (0,1,2) else 6.7)
        else:
            dx,dz=(xx-x)/w,(zz-z)/d
            extent=np.maximum(abs(dx),abs(dz))
            strength=ease(1.83,.98,extent)
            score=strength/(1+.873*(dx*dx+dz*dz))
            if i>=96:
                # Parallax bounds can span a whole street. Restrict the
                # influence of a small camera to its own surroundings so
                # tightly clustered cameras cannot all tie for third place.
                radius=64 if i<184 else 10 if i<192 else 6.5
                span=((xx-x)**2+(zz-z)**2)/(radius*radius)
                score*=(.854 if i<184 else .91)/(1+span)
            # A room on the other side of masonry must not inherit the
            # street. Walk the footprint field along each centre line.
            visible=np.ones_like(xx,dtype=bool)
            n=round(2.3*max(rx,rz))
            for f in np.linspace(0,1,n,endpoint=False):
                u=np.clip(((x+(xx-x)*f-X[0]) * 2 + .5).astype(int),0,width-1)
                v=np.clip(((z+(zz-z)*f-Z[0]) * 2 + .5).astype(int),0,height-1)
                visible&=~gates[v,u]
            softness=Image.fromarray(visible.astype('uint8')*255).filter(ImageFilter.GaussianBlur(2.1))
            score*=.056+.944*np.asarray(softness,dtype='f')/255
        idx=np.full(xx.shape,i,dtype='uint8')
        for k in range(3):
            values=top[k,c:e,a:b]
            ids=position[k,c:e,a:b]
            higher=score>values
            score[higher],values[higher]=values[higher],score[higher]
            ids[higher],idx[higher]=idx[higher],ids[higher]
    # At a three-way junction smoothly hand the part the third camera
    # would contribute back to the district environment. The two local
    # weights go to zero together at a three-way tie.
    a,b,c=top
    total=np.maximum(.0001,a+b-2*c)
    # Store the second of the two sorted weights over all eight bits.
    # Its range is 0..1/2. Plateau at equal weight just before the indices
    # trade places so filtering across a half-metre cell cannot draw a seam.
    fraction=ease(.006,.453,(b-c)/total)
    gain=ease(.032,.339,a)*ease(.001,.149,total)
    ids=np.stack([position[0],position[1],np.rint(fraction*255).astype('uint8')],axis=-1)
    weight=np.repeat(np.rint(gain[...,None]*255).astype('uint8'),3,axis=2)
    # Check that the hardware can always address the probe at its own centre.
    failed=[]
    for i,(name,x,y,z,*_) in enumerate(captures):
        if 58<=i<62:continue
        k,j=np.argmin(abs(Z-z)),np.argmin(abs(X-x))
        if i not in ids[k,j,:2] or gain[k,j]<.52:
            failed.append((i,name,round(gain[k,j],2),ids[k,j,:2].tolist()))
    if failed:print('Unexpected centres',failed)
    print('Local coverage',round(100*np.mean(gain>.15),2),'percent of atlas, including voids')
    print('Reachable',np.sum(gain[iz,ix]>.15), 'of',len(ix))
    return Image.fromarray(np.concatenate([ids,weight],axis=0))


if __name__=='__main__':
    folder=Path(sys.argv[1])
    destination=Path(sys.argv[2]) if len(sys.argv)>2 else Path('baked/reflections')
    destination.mkdir(parents=True,exist_ok=True)
    layout=json.loads((folder/'addresses.json').read_text())
    captures,points=survey(layout,folder)
    pixels=field(layout,captures,points)
    (destination/'sites.json').write_text('[\n'+',\n'.join('  '+json.dumps(c) for c in captures)+'\n]\n',
                                          encoding='utf8',newline='\n')
    pixels.save(destination/'field.webp',lossless=True,method=6)
