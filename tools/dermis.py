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

def ambient_access(pos,tri,views=40):
    """Cosine-weighted accessibility in the bind pose, welded across UV splits."""
    unique,inv=np.unique(pos,axis=0,return_inverse=True)
    inv=inv.reshape(-1)
    a,b,c=pos[tri].transpose(1,0,2)
    face=np.cross(b-a,c-a)
    n=np.zeros_like(unique)
    for ix in tri.T:
        np.add.at(n,inv[ix],face)
    n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1.e-10)
    mid=(pos.max(0)+pos.min(0))*.5
    size=768
    scale=(size/2-2)/np.linalg.norm(unique-mid,axis=1).max()
    access=np.zeros(len(unique))
    weight=access.copy()
    for i in range(views):
        up=(i+.5)*2/views-1
        phi=i*2.39996323
        r=np.sqrt(1-up*up)
        axis=np.array([r*np.cos(phi),up,r*np.sin(phi)])
        right=np.array([-np.sin(phi),0,np.cos(phi)])
        pts=(unique-mid)@np.array([right,np.cross(axis,right),axis]).T
        xy=pts[:,:2]*scale+size/2
        z=pts[:,2]
        buf=np.full((size,size),-10.)
        for x,y,ids,w in raster(xy[inv],tri,size):
            np.maximum.at(buf,(y,x),(z[inv[ids]]*w).sum(1))
        u,v=np.rint(xy).astype(int).T
        cos=np.maximum(n@axis,0.)
        # A grazing slope needs a larger depth bias than a plane facing the sample.
        penumbra=np.clip((buf[v,u]-z)*np.maximum(.22,cos)*scale-.9,0,1)
        weight+=cos
        access+=cos*(1-penumbra)
    vis=access/np.maximum(weight,1.e-6)
    vis[weight==0]=1
    edges=inv[tri].ravel()
    adjacent=inv[np.roll(tri,1,axis=1)].ravel()
    avg=np.bincount(edges,weights=vis[adjacent],minlength=len(vis))/np.maximum(1,np.bincount(edges,minlength=len(vis)))
    return (.66*vis+.34*avg)[inv]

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
    vis=ambient_access(pos,tri)
    # Use the existing lesions to locate blood. Recover creases and fine texture
    # at two scales without painting the same facial wound across the cast.
    out=np.zeros((N,N,3),np.float32)
    mask=np.zeros((N,N),bool)
    gray=tex.convert('L').resize((N,N))
    luma=np.asarray(gray,float)/255
    fine=luma-np.asarray(gray.filter(ImageFilter.GaussianBlur(1.25)),float)/255
    broad=luma-np.asarray(gray.filter(ImageFilter.GaussianBlur(4.8)),float)/255
    R,G,B=np.asarray(tex.resize((N,N)),float).transpose(2,0,1)/255
    red=np.clip((R-np.maximum(G,B)-.047)*6.,0.,1.)
    red*=np.clip((.58-G)*5,0,1)*np.clip((.75-R)*6,0,1)
    seed=sum(map(ord,name))
    # Flatten the oily T zone only over flesh. Centre lines and eye heights
    # follow the individual bind poses, including the boss' forward neck.
    cx,ey,ez,half={
        'walker':(-28,203,99,31),'runner':(-19,215,116,33),'walker_dock':(-13,203,140,33),
        'walker_vendor':(-19,209,87,33),'brute':(-8,225,138,37),'climber':(-24,211,92,29),
        'spitter':(-16,217,135,29),'screamer':(-15,223,106,30),'boss':(-15,135,367,27),
        'alpha':(-4,212,140,39)
    }[name[3:]]
    for u,v,i,w in raster(uv*N-.5,tri,N):
        x,y,z=interp(pos,i,w).T
        a=np.sin(48*x+seed+np.sin(39*y))+np.cos(64*y+33*z)+np.sin(72*z-57*x)
        b=np.sin(131*x+85*y+np.sin(z*198))+np.cos(209*y-217*z)+np.sin(x*351+239*z)
        skin=(y>-.022)|((abs(x)>.205)&(y<-.51)&(y>-.94))|(name=='mz_climber')|(name=='mz_boss')
        if name=='mz_walker_dock': skin&=y<.228
        if name=='mz_brute': skin&=(y>.176)|(z<.131)
        if name=='mz_runner' or name=='mz_screamer': skin&=(abs(x+.017)<.081)&(z>.019)
        # Dried blood soaks into fabric. Keep orange workwear and hard gear dry.
        stain=red[v,u]*np.clip((R[v,u]-G[v,u]*1.32)*8,0,1)
        if name=='mz_walker_dock': stain*=np.where(skin,1,.11)
        if name=='mz_screamer': stain*=np.where(y>-.055,1,.16)
        shade=(vis[i]*w).sum(1)
        relief=np.clip(.73*fine[v,u]+.36*broad[v,u],-.16,.135)
        out[v,u,0]=.915-.62*(1-shade)+relief
        rough=np.where(skin,.564+.021*a,.798+.022*a)+.016*b
        # Rough hair, cloth and straps should catch a broad sheen, even in rain.
        rough+=np.clip((.29-luma[v,u])*.47,0,.1)
        out[v,u,1]=rough+np.clip(-fine[v,u]*.48,-.07,.069)-stain*.14
        X,Y,Z=x*1000-cx,y*1000-ey,z*1000-ez
        zone=skin*np.clip((Z+38)/23,0,1)*np.clip((84-abs(X))/16,0,1)
        socket=np.exp(-((abs(X)-half)/19)**2-((Y+3)/11)**2)*zone
        trough=np.exp(-((abs(X)-half-9)/16)**2-((Y+26)/14)**2)*zone
        oil=(np.exp(-(X/13)**2-((Y+13)/32)**2)+
             .6*np.exp(-(X/49)**2-((Y-34)/22)**2))*zone
        # Mottled flaky edges around lesions contrast with smooth wet centres.
        scab=np.clip(1-abs(stain-.38)*3,0,1)*np.clip(.52+.19*b,0,1)
        capillary=np.clip(.66-abs(a+.18*b)*3.,0,1)*np.clip(.38*b+.18,0,1)
        heat=np.clip((.47-luma[v,u])*3,0,1)*zone
        out[v,u,0]-=.27*socket+.092*trough+.078*scab
        out[v,u,1]+=np.clip(.114*scab-.095*oil-.064*socket+.042*trough+
            (.062*skin+.035)*np.clip(-broad[v,u]*5,-1,1),-.14,.15)
        out[v,u,2]=np.maximum(stain,(.34*capillary+.15*trough+.14*socket)*heat)
        mask[v,u]=True
    # Dilate charts to keep the first mip levels free of black fringes.
    for _ in range(5):
        old=mask.copy()
        for d,axis in [(1,0),(-1,0),(1,1),(-1,1)]:
            edge=np.roll(old,d,axis)&~mask
            out[edge]=np.roll(out,d,axis)[edge]
            mask|=edge
    out[~mask]=[.85,.68,0]
    Image.fromarray(np.uint8(np.clip(out,0,1)*255)).save('textures/'+name+'.webp',quality=89,method=4)
    print(name)
