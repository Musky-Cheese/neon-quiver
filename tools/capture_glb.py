"""Standalone review GLB with each take baked onto the shipped walker skeleton."""
import json
import struct
import subprocess
import tempfile
import numpy as np
from pathlib import Path


def quat(x,y=0,z=0):
    (a,b,c),(u,v,w)=np.cos(np.array([x,y,z])/2),np.sin(np.array([x,y,z])/2)
    return [u*b*c+a*v*w,a*v*c-u*b*w,a*b*w+u*v*c,a*b*c-u*v*w]


def pose(row):
    q={'pelvis':quat(0,row[3],row[4]),'spine':quat(row[5],row[6]-row[3],row[7]-row[4]),
       'neck':quat(row[8]*.45-row[5],-row[6]*.5,-row[7]*.6)}
    for side,b in (('.L',9),('.R',19)):
        q['shoulder'+side]=quat(row[b]-row[5],0,row[b+1])
        q['elbow'+side]=quat(-row[b+2],0,row[b+3]*.22)
        q['hip'+side]=quat(row[b+4],-row[3],-row[4])
        q['knee'+side]=quat(row[b+5])
    return q


def shipped_walker():
    """models/mz_walker.glb as an ordinary GLB: the shipped file is packed by tools/compress_glb.cjs."""
    file=Path('models/mz_walker.glb').read_bytes()
    if b'KHR_meshopt_compression' in file[20:20+struct.unpack_from('<I',file,12)[0]]:
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(['node','tools/compress_glb.cjs','models/mz_walker.glb','--plain','--out',tmp],check=True)
            file=(Path(tmp)/'mz_walker.glb').read_bytes()
    return file


def export(baked,out):
    file=shipped_walker()
    end=20+struct.unpack_from('<I',file,12)[0]
    obj=json.loads(file[20:end])
    buffer=bytearray(file[end+8:])
    nodes={n['name']:i for i,n in enumerate(obj['nodes'])}
    obj['animations']=[]
    obj['asset']['copyright']='Game model under repository terms. Motion adapted from 100STYLE, Ian Mason, CC BY 4.0, https://www.ianxmason.com/100style/'
    def accessor(data,typ):
        data=np.asarray(data,dtype='<f4')
        view={'buffer':0,'byteOffset':len(buffer),'byteLength':data.nbytes}
        buffer.extend(data.tobytes())
        a={'bufferView':len(obj['bufferViews']),'componentType':5126,'count':len(data),'type':typ}
        if typ=='SCALAR':
            a.update(min=[float(data.min())],max=[float(data.max())])
        obj['bufferViews'].append(view)
        obj['accessors'].append(a)
        return len(obj['accessors'])-1
    for name,(x,info) in baked.items():
        if info['loop']:
            x=np.vstack((x,x[0]))
        samplers,channels=[],[]
        times=accessor(np.linspace(0,info['duration'],len(x)),'SCALAR')
        def channel(bone,key,data):
            channels.append(dict(sampler=len(samplers),target=dict(node=nodes[bone],path=key)))
            samplers.append(dict(input=times,output=accessor(data,'VEC4' if key=='rotation' else 'VEC3'),interpolation='LINEAR'))
        poses=[pose(row) for row in x]
        for k in poses[0]:
            channel(k,'rotation',[p[k] for p in poses])
        channel('pelvis','translation',x[:,:3]+[0,0.968,0])
        obj['animations'].append(dict(name=name,channels=channels,samplers=samplers,extras=info))
    obj['buffers'][0]['byteLength']=len(buffer)
    header=json.dumps(obj,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(buffer),len(header),b'JSON')
                    +header+struct.pack('<I4s',len(buffer),b'BIN\0')+buffer)
