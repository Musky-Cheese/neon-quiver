"""Bake 16 interior-mapped window bays using Embree.

The orthographic window fills the tile at z=0. A pinhole one room depth
outside the wall sees the back wall on the central quarter of the tile.
At runtime we intersect the view ray with that box and reproject the hit.
R and G store independent sky and artificial illumination, B the surface
warmth. Material layers 4, 5, 6 carry these in their free alpha channels.

Run with Python 3, numpy, Pillow and embreex. No external scene assets.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from math import cos, sin, pi
from pathlib import Path
from random import Random

import numpy as np
from embreex import mesh_construction, rtcore_scene
from PIL import Image

N = 256
W, H, D = 3.6, 3.3, 4.2
# Diffuse reflectance and temperature, from cold metal to varnished oak.
CHARCOAL = (.041, .37)
BLACK = (.014, .35)
STEEL = (.268, .38)
OAK = (.315, .82)
PINE = (.477, .738)
PLAIN = (.727, .51)
GLASS = (.087, .23)
BRASS = (.346, .814)
GREEN = (.116, .24)


def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-8)


class Room:
    def __init__(self, variant):
        self.variant = variant
        self.random = Random(749 + variant*151)
        self.mesh = []
        self.mat = []
        self.sources = []
        self.office = variant < 8
        self.shell()

    def tri(self, a, b, c, mat, lamp=0):
        self.mesh.append((a,b,c))
        self.mat.append((*mat,lamp))

    def quad(self, a, b, c, d, mat, lamp=0):
        self.tri(a,b,c,mat,lamp)
        self.tri(a,c,d,mat,lamp)

    def box(self, x, y, z, w, h, d, mat, turn=0, lamp=0):
        c,s=cos(turn),sin(turn)
        p=[(x+i*w*c+k*d*s,y+j*h,z+k*d*c-i*w*s)
           for k in (-.5,.5) for j in (-.5,.5) for i in (-.5,.5)]
        for ids in ((0,1,3,2),(4,5,7,6),(0,2,6,4),(1,3,7,5),(0,1,5,4),(2,3,7,6)):
            self.quad(*(p[i] for i in ids),mat,lamp)

    def pipe(self, x, y, z, r, h, mat, top=1, lamp=0, segments=12):
        a=(x+r,y-h/2,z)
        b=(x+r*top,y+h/2,z)
        for j in range(segments):
            u=(j+1)*2*pi/segments
            c=(x+r*cos(u),y-h/2,z+r*sin(u))
            d=(x+r*top*cos(u),y+h/2,z+r*top*sin(u))
            self.quad(a,b,d,c,mat,lamp)
            self.tri(a,c,(x,y-h/2,z),mat,lamp)
            self.tri(b,d,(x,y+h/2,z),mat,lamp)
            a,b=c,d

    def fixture(self,x,y,z,w,d,power,shade=False):
        self.sources.append(((x,y-.042,z), power, w*.81, d*.81))
        if shade:
            self.pipe(x,(H+y)/2,z,.016,H-y,CHARCOAL)
            self.pipe(x,y+.152,z,w/2,.301,BRASS,.46)
            self.pipe(x,y,z,w*.479,.014,PLAIN,1,2.2)
        else:
            self.box(x,y+.037,z,w+.089,.08,d+.065,STEEL)
            self.box(x,y,z,w,.028,d,PLAIN,lamp=2.1)
            if w>1.2:
                self.box(x,y-.012,z,w+.026,.031,.021,STEEL)

    def shell(self):
        b=self.box
        accent=self.random.choice([(.261,.61),(.374,.44),(.164,.257),(.51,.728)])
        b(0,-.058,D/2,W+.2,.117,D,STEEL if self.office else OAK)
        b(0,H+.045,D/2,W+.12,.09,D,PLAIN)
        b(0,H/2,D+.067,W,H,.134,accent if self.variant%4 else PLAIN)
        b(0,.097,D-.026,W,.183,.052,CHARCOAL)
        b(0,H-.123,D-.105,W,.246,.19,STEEL)
        for i in (-1,1):
            b(i*(W*.5+.05),H/2,D/2,.1,H,D,PLAIN if i==1 else accent)
            b(i*(W*.5-.058),.074,D/2,.116,.148,D,STEEL)
            b(i*(W*.5-.153),H-.099,D/2,.306,.191,D,PLAIN)
            b(i*(W*.5-.192),H-.204,D/2,.067,.044,D,STEEL)
        if self.office:
            for j in range(1,7):
                b(0,H-.015,j*.6,W,.032,.029,STEEL)
            for j in range(-2,3):
                b(j*.6,H-.014,D/2,.031,.031,D,STEEL)
            for x,z in ((.8,3),(-.76,1.2)):
                b(x,H-.034,z,.48,.073,.395,CHARCOAL)
                for j in range(-4,5):
                    b(x,H-.076,z+j*.043,.45,.023,.023,STEEL)
            if self.variant in (0,1,4,7):
                for z in (1.526,3.3):
                    self.fixture(0,H-.123,z,1.732,.374,.61)
            else:
                for x in (-.735,.735):
                    self.fixture(x,H-.203,1.973,.238,2.83,.678)
                    for z in (.82,3.18):
                        b(x,H-.081,z,.031,.162,.028,BLACK)
        elif self.variant%3:
            self.fixture(self.random.uniform(-.68,.68),self.random.uniform(2.08,2.68),
                         self.random.uniform(1.18,2.62),self.random.uniform(.512,.894),.58,1.08,True)
        else:
            self.fixture(.054,3.167,1.985,1.26,.45,1.08)
            for x in (-1.12,1.12):
                self.pipe(x,3.186,1.988,.071,.163,STEEL)
                self.pipe(x,3.088,1.988,.057,.038,PLAIN,lamp=1.6)
        # Plaster cornice, sprinkler and head rail near the top of the opening.
        b(0,H-.101,.29,W,.156,.23,PLAIN)
        b(0,H-.206,.309,W,.058,.118,CHARCOAL)
        self.pipe(-.528,H-.056,.967,.096,.118,STEEL)
        self.pipe(-.528,H-.126,.967,.057,.033,CHARCOAL)

    def bookcase(self,x,y,z,w,h,rows=5):
        b=self.box
        b(x,y+h/2,z+.136,w,h,.067,CHARCOAL)
        for i in (-1,1):
            b(x+i*w*.5,y+h/2,z,.058,h,.44,OAK)
        for j in range(rows+1):
            b(x,y+h*j/rows,z,w,.052,.386,PINE)
        for j in range(rows):
            u=x-w*.485
            while u<x+w*.38:
                height=h/rows*self.random.uniform(.41,.881)
                width=self.random.uniform(.043,.143)
                colour=(self.random.uniform(.035,.512),self.random.uniform(.22,.87))
                b(u+width/2,y+j*h/rows+.013+height/2,z,width,height,.288,colour)
                b(u+width/2,y+j*h/rows+.116,z-.149,width*.683,.032,.014,PLAIN)
                u+=width+self.random.choice([.016,.017,.008,.146,.466])

    def poster(self,x,y,w,h,tint):
        b=self.box
        b(x,y,D-.052,w,h,.061,CHARCOAL)
        b(x,y,D-.093,w-.13,h-.13,.025,PLAIN)
        b(x,y,D-.117,w-.235,h-.259,.026,tint)
        for i in range(4):
            b(x,y+(i*.152-.253)*h,D-.139,w*(.231+i*.067),h*.035,.019,PLAIN)

    def door(self,x):
        b=self.box
        b(x,1.185,D-.064,1.061,2.344,.128,CHARCOAL)
        b(x,1.139,D-.131,.977,2.261,.028,OAK if not self.office else STEEL)
        b(x+.272,1.567,D-.15,.243,.788,.081,BLACK)
        b(x+.272,1.567,D-.195,.186,.733,.021,GLASS,lamp=.182)
        b(x-.283,1.11,D-.202,.194,.059,.124,STEEL)
        b(x,2.556,D-.173,.629,.225,.11,CHARCOAL)
        b(x,2.556,D-.236,.559,.174,.022,GREEN,lamp=.431)

    def plant(self,x,z,h):
        self.pipe(x,.265,z,.203,.527,CHARCOAL,1.27)
        self.pipe(x,h*.493,z,.037,h*.854,OAK)
        for i in range(24):
            a=self.random.random()*2*pi
            y=h*(.48+.508*i/24)
            length=self.random.uniform(.16,.594)*(1.1-.49*i/24)
            tip=(x+length*cos(a),y+length*self.random.uniform(-.782,.51),z+length*sin(a))
            base=(x,y,z)
            mid=((x+tip[0])*.5,y+.15,(z+tip[2])*.5)
            for j in (-1,1):
                edge=(mid[0]-.098*j*sin(a),mid[1]-.073,mid[2]+.098*j*cos(a))
                self.tri(base,mid,edge,GREEN)
                self.tri(mid,tip,edge,(.055,.46))

    def seat(self,x,z,arm=False):
        b=self.box
        self.pipe(x,.25,z,.061,.5,STEEL)
        for j in range(3):
            b(x,.103,z,.618,.062,.062,BLACK,j*pi/3)
        b(x,.544,z,.584,.105,.611,CHARCOAL)
        b(x,.839,z-.29,.501,.641,.075,BLACK)
        b(x,.852,z-.34,.422,.522,.033,CHARCOAL)
        if arm:
            for d in [-1,1]:
                b(x+.293*d,.721,z,.04,.352,.044,STEEL)
                b(x+.293*d,.888,z,.077,.056,.427,BLACK)

    def desk(self,x,z,double=False):
        b=self.box
        w=2.069 if double else 1.49
        b(x,.854,z,w,.086,.79,PINE if self.variant%2 else PLAIN)
        for i in (-1,1):
            b(x+i*(w/2-.121),.401,z,.074,.802,.651,STEEL)
        b(x+w*.28,.424,z,.479,.807,.582,CHARCOAL)
        for j in range(4):
            b(x+w*.28,.16+j*.18,z-.314,.453,.162,.052,STEEL)
            b(x+w*.28,.18+j*.18,z-.365,.192,.037,.052,CHARCOAL)
        for dx in ((-.476,.476) if double else (0,)):
            b(x+dx,1.144,z-.1,.071,.483,.061,BLACK)
            b(x+dx,1.355,z-.128,.872,.487,.118,CHARCOAL)
            b(x+dx,1.33,z-.191,.697,.336,.046,BLACK)
            b(x+dx,1.34,z-.219,.581,.148,.022,GLASS)
        self.pipe(x+w*.42,1.01,z-.23,.061,.247,PLAIN)
        self.seat(x-.054,z-.696,True)

    def furnish(self):
        b=self.box
        i=self.variant
        if i<3:
            self.door(-1.043)
            self.bookcase(.587,.032,3.926,1.737,2.55,6)
            self.desk((-.654,.42,-.308)[i],(1.739,2.366,1.147)[i],i!=1)
            self.plant(1.272,1.43 if i!=1 else 3.226,2.024)
            if i==2:
                for x in [-1.623,-.7,.206,1.093]:
                    b(x,1.97,3.37,.078,2.662,.102,CHARCOAL)
                b(0,2.542,3.37,W,.082,.101,STEEL)
        elif i==3:
            self.poster(0,1.709,2.412,1.347,GLASS)
            b(0,.865,2.16,1.454,.061,2.728,OAK)
            for d in [-1,1]:
                b(0,.418,2.16+d*.824,.932,.841,.123,BLACK)
                for j in range(3):
                    self.seat(d*1.191,1.22+.851*j)
                self.pipe(.41*d,.999,1.754,.073,.219,STEEL)
        elif i in (4,5):
            self.door(-.879)
            self.poster(.682,1.715,1.034,1.285,BRASS)
            for j in range(3):
                b(-1.573,1.339,1.018+j, .462,2.672,.899,STEEL)
                b(-1.343,1.381,1.018+j,.041,2.47,.749,CHARCOAL)
                b(-1.323,1.44,1.311+j,.083,.235,.036,PLAIN)
            if i==4:
                # A transaction desk on a recessed plinth.
                b(.981,.562,2.382,1.288,1.124,3.34,STEEL)
                b(.932,.115,2.382,1.421,.197,3.391,BLACK)
                b(.857,1.11,2.382,1.576,.123,3.414,BLACK)
                b(.857,1.189,2.382,1.606,.045,3.48,PINE)
                for k in range(3):
                    b(.429,1.34,1.143+1.15*k,.355,.296,.152,BLACK)
                    b(.429,1.344,1.056+1.15*k,.278,.178,.029,GLASS,lamp=.28)
                self.plant(-.92,1.159,1.712)
            else:
                self.desk(.468,1.294)
                b(.79,1.723,2.763,2.22,.384,.14,STEEL)
                for x in (-.177,1.554):
                    b(x,2.576,2.763,.039,1.429,.039,BLACK)
                self.plant(-1.02,2.731,1.692)
        elif i<8:
            for j in (-1,1):
                self.bookcase(.816*j,.021,3.87,1.554,2.928,6)
            for j in range(3):
                b(0,3.006,1+j*.998,W,.319,.104,STEEL)
            if i==6:
                for a in range(4):
                    x=self.random.uniform(-1.26,1.279)
                    z=self.random.uniform(.773,3.226)
                    for t in range(a+1):
                        b(x,.23+t*.463,z,.812,.46,.575,OAK)
                        b(x,.298+t*.463,z-.291,.161,.059,.024,PLAIN)
            else:
                self.desk(.13,2.04,True)
                self.seat(-1.041,.865)
        elif i in (8,9,10):
            self.poster(-.386,1.394+i*.037,1.438,.835,GLASS if i==8 else BRASS)
            b(-.311,.517,3.951,1.774,1.121,.208,OAK)
            b(-.311,.357,2.798,1.752,.431,2.316,CHARCOAL)
            b(-.311,.622,2.798,1.724,.278,2.317,PLAIN)
            for d in (-1,1):
                b(-.311+d*.438,.836,3.415,.727,.163,.468,PLAIN,d*.093)
            b(-.306,.827,2.383,1.751,.144,1.473,STEEL)
            b(-.306,.895,1.921,1.759,.067,.432,GLASS)
            b(1.074,.327,3.514,.769,.629,.681,OAK)
            self.pipe(1.074,.92,3.528,.059,.582,BLACK)
            self.pipe(1.074,1.232,3.528,.225,.391,PINE,.718,.46)
            if i==9:self.plant(-1.391,.631,2.132)
            if i==10:
                for j in range(11):
                    b(1.507,.343+.082*j,1.862,.372,.042,1.102,STEEL)
        elif i<13:
            for j in range(5):
                x=-1.42+j*.713
                b(x,.469,3.797,.699,.921,.701,STEEL)
                b(x,.761,3.394,.344,.032,.13,BLACK)
                b(x,2.212,3.89,.697,1.096,.569,PINE)
                b(x+.213,2.05,3.573,.055,.49,.063,CHARCOAL)
                b(x,1.635,3.657,.637,.065,.096,PLAIN,lamp=.491)
                self.pipe(x,1.126,3.7,.141,.286,BRASS)
            b(0,.94,3.77,W,.114,.884,CHARCOAL)
            b(.4,1.014,1.813,2.21,.107,1.142,PINE)
            b(.4,.501,1.934,1.891,.95,.754,OAK)
            for j in range(3):
                self.seat(-.373+.786*j,.948)
                self.pipe(-.421+.679*j,1.176,1.83,.071,.219,PLAIN)
        elif i==13:
            self.door(.786)
            self.bookcase(-.839,.02,3.891,1.476,2.649)
            self.desk(-.526,2.081)
            self.plant(1.185,1.247,2.052)
        else:
            self.poster(0,1.911,1.951,1.233,BRASS)
            b(.181,.621,3.601,2.65,1.169,.626,GREEN)
            b(.181,.343,3.292,2.65,.653,1.175,CHARCOAL)
            for j in range(3):
                b(-.675+j*.854,.709,3.146,.833,.225,.837,STEEL)
            b(-.086,.502,1.646,1.769,.086,.843,PINE)
            for j in (-1,1):
                b(-.086+.689*j,.251,1.646,.062,.502,.686,STEEL)
                b(-1.722,1.532,1.68+j*.63,.124,.793,.899,CHARCOAL)
            self.plant(-1.392,3.024,1.937)
            if i==14:self.plant(1.301,.95,1.012)
        if i in (1,5,9,11,14):
            # Air conditioning cassette, drain and three vent blades.
            b(-.378,2.742,D-.287,1.567,.489,.427,PLAIN)
            b(-.378,2.599,D-.519,1.414,.134,.071,BLACK)
            for j in range(3):b(-.378,2.556+.042*j,D-.567,1.383,.017,.054,STEEL)
        if i in (2,8,11,13,15):
            b(0,H-.225,.74,W,.319,.217,STEEL)
            for j in (-1,1):
                b(j*1.415,H-.35,.944,.119,.67,.549,CHARCOAL)
        if i in (7,10,15):
            self.fixture(1.182,H-.581,2.398,.301,.28,.45,True)
        if i in (0,6,10,12,14):
            # The top rim of the opening is close enough to see from below.
            for j in (-1,1):
                self.pipe(j*1.25,2.961,.631,.111,.276,CHARCOAL)
                self.pipe(j*1.25,2.81,.631,.092,.022,PLAIN,lamp=1.64)


def bake(job):
    index,samples,aa=job
    room=Room(index)
    room.furnish()
    scene=rtcore_scene.EmbreeScene()
    geom=mesh_construction.TriangleMesh(scene,np.asarray(room.mesh,dtype='f'))
    material=np.asarray(room.mat,dtype='f')
    rng=np.random.default_rng(22914+index)
    tile=np.zeros((N*N,3),'f')
    xy=np.indices((N,N),dtype='f')[::-1].reshape(2,-1).T.copy()
    eye=np.tile(np.float32([0,H/2,-D]),(N*N,1))
    for sample in range(aa):
        jitter=rng.random(xy.shape,dtype='f')
        uv=np.clip((xy+jitter-6)/(N-12),.0001,.9999)
        ray=np.column_stack([(uv[:,0]-.5)*W,(uv[:,1]-.5)*-H,np.full(len(xy),D,'f')])
        hit=scene.run(eye,ray,output=1)
        if np.any(hit['primID']<0):raise ValueError('Gap in shell')
        albedo,tone,lit=material[hit['primID']].T
        normal=norm(hit['Ng'])
        normal*=np.where(np.sum(normal*ray,axis=1,keepdims=True)>0,-1,1).astype('f')
        pos=eye+ray*hit['tfar'][:,None]+normal*.001
        ambient=np.zeros(len(xy),'f')
        lamp=np.zeros_like(ambient)
        for _ in range(samples):
            # Select a uniformly distributed patch of the open wall.
            pt=(rng.random(pos.shape,dtype='f')-.5)*np.float32([W,H,0])+np.float32([0,H/2,0])
            d=pt-pos
            dist=np.maximum(.0001,np.sum(d*d,axis=1))
            cos0=np.maximum(0,np.sum(d*normal,axis=1))
            unobstructed=scene.run(pos,d,query='DISTANCE')>.998
            ambient+=np.minimum(2.2,cos0*pos[:,2]*W*H/(pi*dist*dist))*unobstructed
            for centre,power,w,z in room.sources:
                sun=np.float32(centre)+(rng.random(pos.shape,dtype='f')-.5)*np.float32([w,0,z])
                d=sun-pos
                dist=np.maximum(.0001,np.sum(d*d,axis=1))
                dot=np.maximum(0,np.sum(d*normal,axis=1))/np.sqrt(dist)
                unobstructed=scene.run(pos,d,query='DISTANCE')>.998
                lamp+=power*unobstructed*dot/(.422+dist)
            # Diffuse bounce and contact occlusion. Unpowered equipment
            # keeps its occlusion even when its own bulbs are dark.
            direction=norm(norm(rng.standard_normal(pos.shape,dtype='f'))+normal)
            bounce=scene.run(pos,direction,output=1)
            dist=bounce['tfar']
            open_wall=bounce['primID']<0
            colour=material[bounce['primID'],0]
            spread=np.minimum(1,dist*1.62)
            illuminance=np.where(open_wall,.138,colour*.256)
            ambient+=illuminance*spread+.018
            lamp+=(.152+colour*.246)*spread
        v=tile[:,0]
        v+=np.minimum(1,albedo*(ambient/samples)*2.62)
        tile[:,1]+=np.minimum(1,(albedo*(lamp/samples)+lit)*.895)
        tile[:,2]+=tone
    tile=tile.reshape(N,N,3)/aa
    tile[:,:,:2]=np.sqrt(tile[:,:,:2])
    return index,np.rint(255*tile).astype('uint8')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path,nargs='?',default=Path('textures/window-bays.webp'))
    p.add_argument('--samples',type=int,default=32)
    p.add_argument('--aa',type=int,default=4)
    p.add_argument('--workers',type=int,default=3)
    opts=p.parse_args()
    image=Image.new('RGB',(N*4,N*4))
    with ProcessPoolExecutor(opts.workers) as pool:
        for index,tile in pool.map(bake,[(i,opts.samples,opts.aa) for i in range(16)]):
            image.paste(Image.fromarray(tile),(index%4*N,index//4*N))
            print('Window',index+1,flush=True)
    image.save(opts.output,lossless=True,method=6)
