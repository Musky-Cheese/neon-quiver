"""Final material-space operations on the three selected props."""
import os
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import numpy as np


def tangent_frame(pos, normal, uv, indices):
    """Accumulate tangent derivatives on the actual LOD, respecting split UV vertices."""
    faces = indices.reshape(-1, 3)
    a,b,c = faces.T
    e1,e2 = pos[b]-pos[a],pos[c]-pos[a]
    du,dv = uv[b]-uv[a],uv[c]-uv[a]
    det = du[:,0]*dv[:,1]-du[:,1]*dv[:,0]
    weight = np.linalg.norm(np.cross(e1,e2),axis=1)
    scale = np.divide(weight,det,out=np.zeros_like(det),where=np.abs(det)>1e-12)[:,None]
    t = (e1*dv[:,1,None]-e2*du[:,1,None])*scale
    b = (e2*du[:,0,None]-e1*dv[:,0,None])*scale
    T,B = np.zeros_like(pos),np.zeros_like(pos)
    for col in faces.T:
        np.add.at(T,col,t)
        np.add.at(B,col,b)
    T -= normal * np.sum(normal*T,axis=1,keepdims=True)
    bad = np.linalg.norm(T,axis=1)<1e-8
    T[bad] = np.cross(normal[bad], np.eye(3)[np.argmin(abs(normal[bad]),axis=1)])
    T /= np.maximum(1e-12,np.linalg.norm(T,axis=1,keepdims=True))
    sign = np.where(np.sum(np.cross(normal,T)*B,axis=1)<0,-1,1)
    return np.round(np.column_stack((T,sign))*32767).astype('<i2')


@lru_cache(None)
def type_mask(label):
    root=Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'
    font = root/('YuGothB.ttc' if not label.isascii() else 'ariblk.ttf')
    face=ImageFont.truetype(str(font),200)
    box=face.getbbox(label)
    mask=Image.new('L',(box[2]-box[0],box[3]-box[1]))
    ImageDraw.Draw(mask).text((-box[0],-box[1]),label,fill=255,font=face)
    return np.asarray(mask.crop(mask.getbbox()),dtype=np.float32)/255


def stencil(u,v,label,rect):
    x0,y0,x1,y1=rect
    a=type_mask(label)
    rows,cols=a.shape
    return a[np.clip(((v-y0)/(y1-y0)*rows).astype(int),0,rows-1),
             np.clip(((u-x0)/(x1-x0)*cols).astype(int),0,cols-1)] * (
                 (u>=x0)&(u<=x1)&(v>=y0)&(v<=y1))


def markings(asset, image, pos, uv, indices):
    """Project municipal livery and shop lettering onto the final mesh, then bake
    once into its albedo atlas. No run-time decals or extra material slots."""
    if asset not in ('police','vending','cart'):
        return image
    rgb=np.asarray(image).copy()
    h,w=rgb.shape[:2]
    faces=indices.reshape(-1,3)
    points=pos[faces]
    y0,y1={'police':(.59,1.0),'vending':(1.96,2.2),'cart':(1.91,2.5)}[asset]
    selected=faces[(points[:,:,1].min(1)<=y1)&(points[:,:,1].max(1)>=y0)]
    rows=[]
    # Rasterize chart triangles at texel centres. A small gutter avoids coloured seams.
    coords=uv*np.array([w,h])-.5
    for f in selected:
        tri=coords[f]
        low=np.maximum(0,np.ceil(tri.min(0))).astype(int)
        high=np.minimum((w-1,h-1),np.floor(tri.max(0))).astype(int)
        if np.any(low>high):
            continue
        a,b,c=tri
        p,q=b-a,c-a
        area=p[0]*q[1]-p[1]*q[0]
        if abs(area)<1e-8:
            continue
        x,y=np.meshgrid(np.arange(low[0],high[0]+1),np.arange(low[1],high[1]+1))
        r=((x-a[0])*q[1]-(y-a[1])*q[0])/area
        s=((y-a[1])*p[0]-(x-a[0])*p[1])/area
        m=(r>=0)&(s>=0)&(r+s<=1)
        if not m.any():
            continue
        xyz=np.column_stack((1-r[m]-s[m],r[m],s[m])) @ pos[f]
        rows.append((y[m],x[m],xyz))
    if not rows:
        return image
    j,i,points=[np.concatenate(items) for items in zip(*rows)]
    x,y,z=points.T
    if asset=='police':
        # Unify both door numbers and remove the mirrored lettering.
        u=(np.where(x>0,-z-.508,z+.508)/.665)+.5
        v=(.958-y)/.364
        region=(abs(x)>.72)
        ink=np.maximum(stencil(u,v,'POLICE',(.075,.09,.925,.3)),stencil(u,v,'07',(.15,.36,.85,.94)))
        ground,fg=(205,202,183),(17,24,33)
    elif asset=='vending':
        side=abs(x)>.54
        u=np.where(side,np.where(x>0,-z-.078,z+.078)/.63,np.where(z>0,x,-x)/.88)+.5
        v=(2.163-y)/.195
        region=side|(abs(z)>.36)
        ink=stencil(u,v,'KIBA',(.1,.13,.90,.87))
        ground,fg=(222,207,161),(29,20,19)
    else:
        u=(np.where(z>0,x,-x)/1.67)+.5
        v=(2.43-y)/.439
        region=(abs(z)>.19)&(abs(x)<.86)
        ink=np.zeros_like(x)
        for k,ch in enumerate('ラーメン'):
            ink=np.maximum(ink,stencil(u,v,ch,((k+.12)/4,.19,(k+.88)/4,.81)))
        ground,fg=(115,31,27),(248,207,151)
    inside=region&(u>=0)&(v>=0)&(u<1)&(v<1)
    original=rgb[j,i].astype(float)
    old=np.clip((original.mean(1)-100)*.06,-8,6)
    grain=np.random.default_rng(6).normal(0,5,len(u))
    paint=np.array(ground)+(np.array(fg)-ground)*ink[:,None]+(old+grain)[:,None]
    rgb[j[inside],i[inside]]=np.clip(paint[inside],0,255).astype(np.uint8)
    return Image.fromarray(rgb)
