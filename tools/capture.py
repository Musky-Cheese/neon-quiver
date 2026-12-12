"""Build the compact gait bank. Run from the repository root with Python and NumPy."""
from pathlib import Path
import argparse, base64, hashlib, json
import numpy as np


def bvh(path):
    header, data = path.read_text().split('MOTION', 1)
    frame, step, *lines = data.strip().splitlines()
    values = np.loadtxt(lines)
    assert len(values) == int(frame.split(':')[1])
    fps = round(1 / float(step.split(':')[1]), 2)
    stack, points, world = [], {}, {}
    n, channel = len(values), 0
    for line in header.splitlines():
        tokens = line.split()
        if not tokens:
            continue
        op = tokens[0]
        if op in ('ROOT', 'JOINT', 'End'):
            joint = tokens[1]
        elif op == '{':
            stack.append(joint)
        elif op == '}':
            stack.pop()
        elif op == 'OFFSET':
            offset = np.array(tokens[1:], float)
        elif op == 'CHANNELS':
            parent = stack[-2] if len(stack) > 1 else None
            orientation = world[parent].copy() if parent else np.tile(np.eye(3), (n,1,1))
            local = np.tile(offset, (n, 1))
            for ch in tokens[2:]:
                axis = 'XYZ'.index(ch[0])
                v = values[:,channel]
                channel += 1
                if ch.endswith('position'):
                    local[:,axis] += v
                else:
                    s, c = np.sin(np.radians(v)), np.cos(np.radians(v))
                    a, b = (axis+1)%3, (axis+2)%3
                    rot = np.tile(np.eye(3), (n,1,1))
                    rot[:,a,a] = rot[:,b,b] = c
                    rot[:,a,b], rot[:,b,a] = -s, s
                    orientation = orientation @ rot
            world[joint] = orientation
            points[joint] = (points[parent] + np.einsum('nij,nj->ni',world[parent],local)
                             if parent else local)
    assert values.shape[1] == channel
    return points, fps


def norm(v):
    return np.linalg.norm(v,axis=-1)


def unit(v):
    return v / np.maximum(norm(v)[...,None],1e-8)


def blur(x, width=2, loop=False):
    # Short symmetric binomial, no time lag.
    for _ in range(width):
        y = (np.roll(x,1,0) + 2*x + np.roll(x,-1,0)) / 4
        if not loop:
            y[[0,-1]] = x[[0,-1]]
        x = y
    return x


SIDES = ('Left','Right')
LANDMARKS = ['Head', 'Neck'] + [s + k for s in SIDES for k in
    ('Shoulder','Elbow','Wrist','Hip','Knee','Ankle','Toe')]


def source(path, mapping=None):
    if path.suffix.lower() == '.bvh':
        raw, hz = bvh(path)
    else:
        raw = np.load(path, allow_pickle=False)
        hz = float(raw['fps'])
    pts = {name:raw[(mapping or {}).get(name,name)] for name in LANDMARKS}
    if not all(np.isfinite(p).all() for p in pts.values()):
        raise ValueError(f'{path} contains missing samples')
    leg = np.median(norm(pts['LeftHip']-pts['LeftKnee'])+norm(pts['LeftKnee']-pts['LeftAnkle']))
    pts = {k:blur(v * (.83 / leg)) for k,v in pts.items()}
    pts['center'] = (pts['RightHip']+pts['LeftHip'])/2
    return pts,hz


def contacts(p, hz, side):
    ankle = p[side+'Ankle']
    toe = p[side+'Toe']
    toeSpeed = norm(np.gradient(toe,axis=0))*hz
    heelSpeed = norm(np.gradient(ankle,axis=0))*hz
    floor = np.percentile(toe[:,1], 4)
    still = (toeSpeed < 0.76) & (toe[:,1] < floor+.075)
    # Include the initial heel strike before the toe plants.
    still |= (heelSpeed < .65) & (ankle[:,1] < floor+.134)
    return blur(still.astype(float),3) > .5


def survey(p,hz):
    c = p['center']
    feet = [contacts(p,hz,s) for s in SIDES]
    strikes = [np.flatnonzero(np.diff(c.astype(int))==1)+1 for c in feet]
    for i,j in zip(strikes[0],strikes[0][1:]):
        right = strikes[1][(strikes[1]>i) & (strikes[1]<j)]
        if len(right)!=1 or not hz*.39<=j-i<=hz*2.6:
            continue
        delta = (c[j]-c[i])[[0,2]]
        axis = unit(delta)
        v = norm(delta)*hz/(j-i)
        if v<.34:
            continue
        vel = np.diff(c[i:j,::2],axis=0)*hz
        lat = np.array([axis[1],-axis[0]])
        drift = np.std(vel @ lat)
        diff = np.mean([norm((p[k][j]-c[j])-(p[k][i]-c[i])) for k in LANDMARKS])
        duty = np.mean([f[i:j].mean() for f in feet])
        alt = (right[0]-i)/(j-i)
        score=diff+.055*drift+.03*np.std(vel @ axis)+.16*abs(alt-.5)
        yield (round(score,4),int(i),int(j),round(v,2),round(duty,2),round(alt,2))

# Channel order is also used by src/captured.js. Angles are in radians.
FIELDS = 'sway rise surge pelvisYaw pelvisRoll lean chestYaw chestRoll headPitch'.split()
LIMB = 'arm spread flex inward thigh knee pitch lift advance contact'.split()
FIELDS += [k+s for s in 'LR' for k in LIMB]
FRAMES = 40
Q = 8192


def extract(p,hz,i,j,loop=True):
    # Position-space retargeting removes FBX joint pre-rotations and changes in
    # rest axes. Resolve mirrored coordinate systems by anatomical left/right.
    center = p['center'][i:j+1]
    delta = center[-1] - center[0]
    delta[1] = 0
    forward = unit(delta)
    across = (p['RightHip']-p['LeftHip'])[i:j+1].mean(0)
    across[1] = 0
    if norm(delta)<.18:
        toes = sum((p[s+'Toe']-p[s+'Ankle'])[i:j+1].mean(0) for s in SIDES)
        toes[1]=0
        forward=unit(toes)
    right = unit(across - np.dot(across,forward)*forward)
    basis = np.column_stack((right,[0,1,0],forward))
    if abs(np.linalg.det(basis))<.98:
        raise ValueError('Choose a forward interval or supply anatomical foot landmarks')
    a = {k:(v[i:j+1]-center)@basis for k,v in p.items()}
    root = (center-center[0]-np.linspace(0,1,len(center))[:,None]*delta)@basis
    root -= root.mean(0)
    def axial(v):
        return np.arctan2(-v[:,2],v[:,0]), np.arcsin(unit(v)[:,1])
    def angle(v):
        return np.arctan2(-v[:,2], -v[:,1])
    def bend(a,b):
        return np.arccos(np.clip((unit(a)*unit(b)).sum(1),-1,1))
    hips=axial(a['RightHip']-a['LeftHip'])
    chest=axial(a['RightShoulder']-a['LeftShoulder'])
    head=a['Head']-a['Neck']
    tracks=[*root.T,*hips,angle(-a['Neck']),*chest,angle(-head)]
    for side in SIDES:
        arm = a[side+'Elbow']-a[side+'Shoulder']
        fore = a[side+'Wrist']-a[side+'Elbow']
        thigh = a[side+'Knee']-a[side+'Hip']
        shin = a[side+'Ankle']-a[side+'Knee']
        toe = unit(a[side+'Toe']-a[side+'Ankle'])
        pitch = np.arcsin(-toe[:,1])
        foot = p[side+'Ankle'][i:j+1,1]
        flag = contacts(p,hz,side)[i:j+1]
        flat = flag & (foot < np.percentile(foot,35))
        pitch -= np.median(pitch[flat] if flat.any() else pitch)
        tracks.extend([angle(arm),np.arcsin(unit(arm)[:,0]),bend(arm,fore),unit(fore)[:,0],
                       angle(thigh),bend(thigh,shin),pitch,foot-np.percentile(foot,4),
                       a[side+'Ankle'][:,2],flag.astype(float)])
    x = np.column_stack(tracks)
    if not np.isfinite(x).all() or j-i<12:
        raise ValueError('Invalid motion window')
    # Spread the seam error over both ends, then low pass across the join.
    contact=x[:,[18,28]].copy()
    if loop:
        t=np.linspace(0,1,len(x))
        seam=.5*(np.exp(-((1-t)/.16)**2)-np.exp(-(t/.16)**2))
        x-=seam[:,None]*(x[-1]-x[0])
    y=np.linspace(0,j-i,FRAMES,endpoint=not loop)
    out=np.stack([np.interp(y,np.arange(len(x)),col) for col in x.T],axis=1)
    out=blur(out,3,loop)
    out[:,[18,28]]=contact[np.round(y).astype(int)]
    out[:,[11,14,21,24]]=np.maximum(out[:,[11,14,21,24]],0)
    assert abs(out).max()<3.999
    return out,dict(duration=round((j-i)/hz,6),distance=round(float(norm(delta)),5),
                    root=[round(float(v),5) for v in delta],loop=loop)


def build(manifest,folder,outfile,review):
    import csv
    entries=json.loads(manifest.read_text())
    bank={}
    baked={}
    for name,s in entries.items():
        f=folder/s['file']
        checksum=hashlib.sha256(f.read_bytes()).hexdigest()
        if s.get('sha256',checksum)!=checksum:
            raise ValueError('Checksum mismatch for '+str(f))
        p,hz=source(f,s.get('mapping'))
        i,j=s['frames']
        if not 0 <= i < j < len(p['center']):
            raise ValueError(f'Invalid frame range for {name}')
        x,info=extract(p,hz,i,j,s.get('loop',True))
        bits=np.rint(x*Q).astype('<i2')
        bank[name]={**info,'samples':base64.b64encode(bits.tobytes()).decode()}
        baked[name]=(x,info)
        print(name,info['duration'],info['distance'],'contact',x[:,[18,28]].mean(0))
    outfile.write_text(json.dumps(dict(frames=FRAMES,fields=FIELDS,quant=Q,clips=bank),
                                  separators=(',',':'))+'\n',encoding='utf8',newline='\n')
    if review:
        from capture_glb import export
        export(baked,review)
        with review.with_suffix('.csv').open('w',newline='') as fp:
            w=csv.writer(fp)
            w.writerow(['clip','phase']+FIELDS)
            for name,(x,info) in baked.items():
                for i,row in enumerate(x):
                    w.writerow([name,i/(FRAMES if info['loop'] else FRAMES-1),*np.round(row,6)])


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder',type=Path)
    cli.add_argument('--manifest',type=Path,default=Path('tools/captures.json'))
    cli.add_argument('--out',type=Path,default=Path('models/gaits.json'))
    cli.add_argument('--glb',type=Path)
    cli.add_argument('--survey',action='store_true')
    args=cli.parse_args()
    if args.survey:
        for f in sorted(args.folder.glob('*.bvh')):
            for row in sorted(survey(*source(f))):
                print(f.name,*(float(q) for q in row))
    else:
        build(args.manifest,args.folder,args.out,args.glb)
