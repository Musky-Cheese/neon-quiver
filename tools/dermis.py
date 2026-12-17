"""node tools/dermis.mjs then python tools/dermis.py. Requires Pillow and numpy.
Bake in metres on the rig, across UV seams. R cavity, G roughness, B exposed tissue.
"""
import glob,struct,json,io,sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from pathlib import Path

def raster(xy, tri, size):
    a,b,c=xy[tri].transpose(1,0,2)
    lo=np.maximum(np.ceil(np.minimum(np.minimum(a,b),c)),0).astype(int)
    hi=np.minimum(np.floor(np.maximum(np.maximum(a,b),c)),size-1).astype(int)
    width,height=np.maximum(hi-lo+1,0).T
    k=width*height
    u,v=b-a,c-a
    det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
    k[abs(det)<1e-6]=0
    for start in range(0,len(k),400):
        ids=np.arange(start,min(start+400,len(k)))
        i=np.repeat(ids,k[ids])
        j=np.arange(len(i))-np.repeat(np.cumsum(k[ids])-k[ids],k[ids])
        x,y=j%width[i]+lo[i,0], j//width[i]+lo[i,1]
        dx,dy=x-a[i,0],y-a[i,1]
        s=(dx*v[i,1]-dy*v[i,0])/det[i]
        t=(dy*u[i,0]-dx*u[i,1])/det[i]
        keep=(s>=0)&(t>=0)&(s+t<=1)
        yield x[keep],y[keep],tri[i[keep]],np.array([1-s-t,s,t]).T[keep]

def interp(a,i,w):
    return (a[i]*w[:,:,None]).sum(axis=1)

preview='--inspect' in sys.argv
for path in sorted(glob.glob('models/mz_*.glb')):
    b=Path(path).read_bytes()
    n=struct.unpack_from('<I',b,12)[0]
    j=json.loads(b[20:20+n])
    name=Path(path).stem
    def read(i,d): return np.fromfile('build/dermis/'+name+'.glb'+str(i),d)
    neck=np.sum([a['translation'] for a in j['nodes'][1:5]],axis=0)
    pos=read(0,'f').reshape(-1,3)-neck
    uv=read(2,'f').reshape(-1,2)
    tri=read(7,'H').reshape(-1,3)
    v=j['bufferViews'][j['images'][0]['bufferView']]
    tex=Image.open(io.BytesIO(b[28+n+v['byteOffset']:])).convert('RGB')
    if preview:
        dim=420
        zbuf=np.full((dim,dim),-1.)
        col=np.zeros((dim,dim,3),np.uint8)
        for x,y,i,w in raster(pos[:,:2]*[1000,-1000]+[210,410],tri,dim):
            z=interp(pos,i,w)[:,2]
            u,v=(interp(uv,i,w)*tex.width).astype(int).T%tex.width
            np.maximum.at(zbuf,(y,x),z)
            m=z>=zbuf[y,x]
            col[y[m],x[m]]=np.asarray(tex)[v[m],u[m]]
        np.save('build/dermis/'+name,zbuf)
        im=Image.fromarray(col)
        d=ImageDraw.Draw(im)
        for a in range(10,420,20):
            for k in range(10,420,20):d.point((a,k),'cyan')
        im.save('build/dermis/'+name+'.png')
        continue
    N=1024
    # Parametric scarring, torn cotton and trails of blood in anatomical coordinates.
    out=np.zeros((N,N,3),np.float32)
    mask=np.zeros((N,N),bool)
    luma=np.asarray(tex.convert('L').resize((N,N)),float)/255
    blur=np.asarray(tex.convert('L').resize((N,N)).filter(ImageFilter.GaussianBlur(6)),float)/255
    cavity=np.clip(.93+(luma-blur)*.93, .28,1)
    seed=sum(map(ord,name))
    for u,v,i,w in raster(uv*N-.5,tri,N):
        x,y,z=interp(pos,i,w).T
        x+=.016
        a=np.sin(53*x+seed+np.sin(31*y))+np.cos(45*y+39*z)+np.sin(72*z-67*x)
        b=np.sin(119*x+85*y+np.sin(z*198))+np.cos(219*y-217*z)+np.sin(x*351+239*z)
        skin=(y>-.024)|((abs(x)>.214)&(y>-.96))|(name=='mz_climber')
        r=np.hypot((x+.048)*1.5,(y-.156)*.83)
        sore=np.minimum(r,np.hypot((x-.057)*1.8,y-.098))
        tear=np.minimum(np.hypot((x-.076)*.72,(y+.22+x*.59)*2.2),np.hypot((x+.097)*1.2,(y+.13-x*.3)*1.52))
        cut=np.minimum(sore-.022,tear-.088)+.008*a+.003*b
        stain=np.clip(.44-cut*27,0,1)
        drip=np.maximum(0,np.sin(265*x+3*np.sin(76*x)+.34*np.sin(31*y)+seed))**6
        stain=np.maximum(stain,drip*np.clip(1-abs(x+.04)*12,0,1)*np.clip(1-(.16-y)*1.9,0,1)*(y<.16))
        stain*=np.clip(z*25,0,1)
        weave=np.sin(1600*x+48*z)*np.sin(1470*y+79*x)
        rough=np.where(skin,.525+.047*a,.795+.075*weave+.03*a)+.028*b
        out[v,u,0]=cavity[v,u]-.29*stain
        out[v,u,1]=rough*(1-stain)+(.23+.03*b)*stain
        out[v,u,2]=stain
        mask[v,u]=True
    # Dilate charts to keep the first mip levels free of black fringes.
    for _ in range(5):
        old=mask.copy()
        for d,axis in [(1,0),(-1,0),(1,1),(-1,1)]:
            edge=np.roll(old,d,axis)&~mask
            out[edge]=np.roll(out,d,axis)[edge]
            mask|=edge
    out[~mask]=[.85,.68,0]
    Image.fromarray(np.uint8(np.clip(out,0,1)*255)).save('textures/'+name+'.webp',quality=86,method=4)
    print(name)
