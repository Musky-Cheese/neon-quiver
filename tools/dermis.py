"""node tools/dermis.mjs then python tools/dermis.py. Requires Pillow and numpy.
Bake in metres on the rig, across UV seams. R cavity, G roughness, B exposed tissue.
Alpha separates skin, smooth gear and textile.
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

def ramp(a, b, v):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3.-2.*t)

def reach_access(pos,tri,neck,joints,weights):
    # The imported hands can lie inside the jacket or trousers.
    # Bake a second pose with both arms clear of the body. Preserve the
    # occlusion between individual digits, between the palm and sleeve,
    # under the jaw and in the folds around each shoulder.
    bind=ambient_access(pos,tri)
    a=pos.copy()
    x,y,_=(pos+neck).T
    open_arm=np.zeros(len(x))
    for side,j in [(-1,5),(1,7)]:
        influence=(weights*((joints==j)|(joints==j+1))).sum(axis=1)
        amount=ramp(1.426,1.185,y)*influence
        open_arm+=amount
        theta=.721*amount
        c,s=np.cos(theta),np.sin(theta)
        shift=x-.183*side
        a[:,0]+=shift*(c-1)+(1.329-y)*s*side
        a[:,1]+=(y-1.329)*(c-1)+shift*s*side
    reach=ambient_access(a,tri)
    # Light returns to the jacket and thigh when the arm clears them.
    returned=np.maximum(bind,reach)
    hip=ramp(.51,.81,y)*ramp(1.35,1.16,y)*ramp(.061,.14,abs(x))
    result=bind+.7*hip*(returned-bind)
    return result+(reach-result)*ramp(.03,.88,open_arm)

# A local frame for each bare hand. Wrist centre, knuckle offset (mm)
# and the measured roll around the forearm (radians). The long bones
# of the two sides are seldom posed as a mirror image.
PALMS={
    'walker':((-166,954,-28,-1,75,32,.177),(198,954,-72,-6,77,0,.020)),
    'walker_dock':((-199,924,-39,-22,83,20,.343),(199,922,-53,-19,85,16,.315)),
    'walker_vendor':((-185,881,-65,-23,93,13,.302),(183,885,-63,-18,95,16,.285)),
    'runner':((-185,889,-43,-13,99,16,-.903),(194,897,-57,-7,89,11,-.903)),
    'spitter':((-198,936,-72,-18,91,20,.238),(196,939,-69,-13,89,15,.173)),
    'screamer':((-159,911,-23,-28,91,-1,-.047),(154,911,-26,-24,89,-3,-.096)),
    'climber':((-164,866,-60,-32,112,-8,.270),(167,869,-64,-33,115,-5,.237)),
}

def hands(name, p, arm, exposed):
    # Project from the bind pose rather than the atlas. Both edges of a
    # cut inherit the same fold. The main palmar creases curve away from
    # the thumb pad. The dorsal tendons fan out towards the four digits.
    effect=np.zeros_like(p)
    if name not in PALMS:
        return effect.T
    X,Y,Z=p.T*1000
    for side,(wx,wy,wz,kx,ky,kz,roll) in zip((-1,1),PALMS[name]):
        m=(X*side>0)&(Y<wy+38)&(arm>.5)&(exposed>.08)
        if not m.any():
            continue
        y=(wy-Y[m])/ky
        t=np.clip(y,0,1)
        x=(X[m]-wx)*side-kx*t
        z=Z[m]-wz-kz*t
        s,c=np.sin(roll),np.cos(roll)
        d=x*c+z*s
        u=(z*c-x*s)/(37+.058*ky)
        v=y*84
        mask=exposed[m]*arm[m]*ramp(1.18,.78,abs(u))*ramp(-12,16,v)*ramp(147,110,v)
        palm=ramp(6,-7,d)
        def strip(distance,width):
            return np.exp(-(distance/width)**2)
        delta=1.14*np.sin(u*9+.06*v)+.7*np.cos(u*13+side*.089*v)
        a=strip(v-67+5*u+u*u*6+delta,2.15)*ramp(.78,.44,u)
        b=strip(v-49-8*u+u*u*4-delta,2.5)*ramp(-.8,-.35,u)
        thumb=strip(39*(u-.012)-.024*(v-27)**2+delta,2.65)*ramp(66,50,v)
        fold=np.maximum.reduce([a,b,thumb])
        hinge=strip(v-80+7*u**2+delta,3.8)+.72*strip(v-113+10*u**2+delta,2.36)
        fan=strip(np.sin((u-.09)*np.pi/(.321+.129*t)+.041*delta),.36)
        fan*=ramp(2,19,v)*ramp(95,73,v)
        detail=(fold+.35*hinge)*palm+(1-palm)*(.27*hinge-.38*fan)
        effect[m,0]=mask*(-.15*detail-.052*hinge)
        effect[m,1]=mask*(.049*palm+.042*detail+.026*fan)
        effect[m,2]=mask*np.clip(.22*hinge+.091*detail+.066*fan,0,.34)
    return effect.T

def surfaces(name, p, arm, rgb):
    """Textile, coated material and skin in the imported rest pose.

    Work in millimetres. Joints separate a hand from adjacent trousers.
    Use the colour of the scan to find irregular openings like the edges
    of rolled sleeves, the hood, the gas mask and the torn body armour.
    """
    x,y,z=p.T*1000
    r,g,b=rgb*255
    l=(r+2*g+b)*.25
    X=abs(x)
    limb=ramp(.18,.78,arm)
    chest=1-limb
    # Collar boundaries rise towards the nape and the outside of each
    # shoulder. The neck joins the wider silhouette of the cranium.
    def neck(base,rx,centre=0):
        width=rx+31*ramp(1540,1630,y)
        recess=(abs(x-centre)/width)**2
        return ramp(base-22,base+25,y-38*recess+z*.118)*ramp(1.42,.84,recess)
    if name=='walker':
        # Shirt and exposed viscera sit on the same jacket mesh.
        hand=ramp(947,928,y)*limb
        head=neck(1518,65,4)
        wound=ramp(9,26,r-g)*ramp(125,73,g)*chest*ramp(52,107,z)*ramp(993,1100,y)
        hair=ramp(1710,1790,y)*ramp(88,45,l)
        footwear=ramp(130,65,y)
        flesh=np.maximum.reduce([hand,head*(1-hair),wound])
        gear=np.maximum(hair,footwear)
    elif name=='walker_dock':
        hand=np.maximum(ramp(908,883,y),ramp(931,897,y)*ramp(55,90,l))*limb
        helmet=ramp(1683,1735,y)*np.maximum(ramp(1679,1756,y),ramp(27,72,r-b))
        head=neck(1501,67,-7)
        pads=ramp(58,93,X)*ramp(650,550,y)*ramp(334,433,y)*ramp(-3,57,z)
        flesh=np.maximum(head*(1-helmet),hand)
        gear=np.maximum.reduce([helmet,pads,ramp(207,147,y)])
    elif name=='walker_vendor':
        arm=limb*np.maximum(ramp(1072,1034,y),ramp(1126,1078,y)*ramp(98,117,r))
        hair=np.maximum(ramp(1705,1809,y)*ramp(85,42,l),ramp(41,-6,z)*ramp(1481,1551,y))
        head=neck(1460,69,-7)*(1-hair)
        flesh=np.maximum(head,arm)
        gear=np.maximum(ramp(186,114,y),hair)
    elif name=='runner':
        shoulder=ramp(126,161,X)*ramp(1527,1457,y)*ramp(1145,1289,y)
        arms=np.maximum(limb,shoulder)*np.maximum(ramp(1338,1174,y),ramp(30,62,l))
        opening=neck(1481,65,-7)*ramp(-8,36,z)*ramp(24,56,l)
        ribs=ramp(1237,1307,y)*ramp(78,47,X)*ramp(28,64,l)*ramp(33,95,z)
        flesh=np.maximum.reduce([opening,arms,ribs])
        gear=ramp(169,102,y)
    elif name=='spitter':
        hand=ramp(945,915,y)*ramp(35,75,b)*limb
        head=neck(1453,126)
        chest=ramp(936,1069,y)*ramp(212,159,X)*ramp(78,121,z)*chest*ramp(47,82,b)
        hair=ramp(1675,1750,y)*ramp(64,32,l)
        flesh=np.maximum.reduce([head*(1-hair),chest,hand])
        gear=np.maximum(ramp(306,217,y),hair)
    elif name=='screamer':
        shoulder=ramp(95,137,X)*ramp(1505,1438,y)*ramp(1145,1281,y)
        arms=np.maximum(limb,shoulder)*np.maximum(ramp(1338,1174,y),ramp(44,78,l))
        line=1376+abs(x+8)*.52
        head=ramp(line-18,line+26,y)*ramp(11,33,z)*ramp(110,66,X)*ramp(29,65,l)
        foot=ramp(127,91,y)
        hair=ramp(1165,1287,y)*ramp(60,31,l)
        flesh=np.maximum.reduce([head,arms,foot])
        gear=hair
    elif name=='climber':
        shorts=ramp(483,564,y)*ramp(1146,1027,y)*chest*np.maximum(ramp(645,706,y)*ramp(1041,948,y),ramp(48,28,l))
        flesh=1-shorts
        gear=np.zeros_like(flesh)
    elif name=='alpha':
        head=neck(1519,91)
        shoulder=ramp(150,199,X)*ramp(1512,1431,y)*ramp(1177,1289,y)
        arm=np.maximum(limb,shoulder)*np.maximum(ramp(1129,1168,y),ramp(808,778,y))
        flesh=np.maximum(head,arm)
        plate=ramp(986,1038,y)*ramp(1541,1474,y)*ramp(61,32,l)*chest
        gear=np.maximum(plate,ramp(230,153,y))
    elif name=='boss':
        # Preserve the purple veins and branching subdermal lights.
        blue=ramp(1,16,b-r)
        dark=ramp(64,36,l)
        belts=ramp(512,603,y)*ramp(1100,994,y)*chest
        pants=ramp(20,93,x)*ramp(770,631,y)*chest
        fabric=np.maximum.reduce([belts*dark,blue*dark*chest,pants])
        flesh=1-fabric
        gear=np.zeros_like(flesh)
    elif name=='brute':
        helmet=ramp(1653,1697,y)
        mask=ramp(128,162,z)*ramp(1452,1503,y)*ramp(1668,1611,y)
        arm=limb*ramp(51,90,l)*ramp(1090,1153,y)
        head=neck(1540,89)*(1-mask)
        knees=ramp(660,729,y)*ramp(902,821,y)*chest*ramp(68,101,l)
        flesh=np.maximum.reduce([arm,head,knees])
        gear=np.maximum.reduce([mask,helmet,ramp(562,498,y),ramp(940,1017,y),limb])
    else:
        raise ValueError(name)
    return flesh,(1-flesh)*(1-gear)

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
    joints=read(4,'B').reshape(-1,4)
    weights=read(5,'B').reshape(-1,4)/255.
    limb=(weights*((joints>=5)&(joints<=8))).sum(axis=1)
    vis=reach_access(pos,tri,neck,joints,weights)
    # Use the existing lesions to locate blood. Recover creases and fine texture
    # at two scales without painting the same facial wound across the cast.
    out=np.zeros((N,N,4),np.float32)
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
    # The replacement shirt and coat sample the material of the
    # original fabric. Keep their shared UV islands with their owners.
    limit=j.get('extras',{}).get('nq',{}).get('chartVertices',len(pos))
    charts=tri[np.max(tri,axis=1)<limit]
    for u,v,i,w in raster(uv*N-.5,charts,N):
        local=interp(pos,i,w)
        world=local+neck
        x,y,z=local.T
        a=np.sin(48*x+seed+np.sin(39*y))+np.cos(64*y+33*z)+np.sin(72*z-57*x)
        b=np.sin(131*x+85*y+np.sin(z*198))+np.cos(209*y-217*z)+np.sin(x*351+239*z)
        arm=(limb[i]*w).sum(1)
        rgb=np.array([R[v,u],G[v,u],B[v,u]])
        exposed,fabric=surfaces(name[3:],world,arm,rgb)
        # Dried blood soaks into fabric. Keep orange workwear and hard gear dry.
        stain=red[v,u]*np.clip((R[v,u]-G[v,u]*1.32)*8,0,1)
        if name=='mz_walker_dock': stain*=(.11+.89*exposed)
        if name=='mz_screamer': stain*=np.where(y>-.055,1,.16)
        shade=(vis[i]*w).sum(1)
        relief=np.clip(.73*fine[v,u]+.36*broad[v,u],-.16,.135)
        out[v,u,0]=.915-.62*(1-shade)+relief
        # Roughness no longer has to stand in for the textile mask.
        rough=.557+.227*fabric+.021*a+.016*b
        # Less oil on the palms and dry skin of the arms than on
        # the face. Soften the edge of the highlight over the tendons.
        rough+=.047*arm*exposed
        # Rough hair, cloth and straps should catch a broad sheen, even in rain.
        rough+=np.clip((.29-luma[v,u])*.47,0,.1)
        out[v,u,1]=rough+np.clip(-fine[v,u]*.48,-.07,.069)-stain*.14
        X,Y,Z=x*1000-cx,y*1000-ey,z*1000-ez
        zone=exposed*np.clip((Z+38)/23,0,1)*np.clip((84-abs(X))/16,0,1)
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
            (.062*exposed+.035)*np.clip(-broad[v,u]*5,-1,1),-.14,.15)
        out[v,u,2]=np.maximum(stain,(.34*capillary+.15*trough+.14*socket)*heat)
        # Leave enough opacity to protect packed RGB data from colour
        # precision loss on browsers that premultiply decoded WebP.
        out[v,u,3]=.75+.25*(exposed-fabric)
        crease,dry,flush=hands(name[3:],world,arm,exposed)
        out[v,u,0]+=crease
        out[v,u,1]+=dry
        out[v,u,2]=np.maximum(out[v,u,2],flush)
        mask[v,u]=True
    # Dilate charts to keep the first mip levels free of black fringes.
    for _ in range(5):
        old=mask.copy()
        for d,axis in [(1,0),(-1,0),(1,1),(-1,1)]:
            edge=np.roll(old,d,axis)&~mask
            out[edge]=np.roll(out,d,axis)[edge]
            mask|=edge
    out[~mask]=[.85,.68,0,.75]
    out[:,:,3]=np.round(out[:,:,3]*16)/16
    Image.fromarray(np.uint8(np.clip(out,0,1)*255)).save('textures/'+name+'.webp',quality=89,method=4)
    print(name)
