"""Offline GLB processing. No keys or network needed. Run from the repository root."""
import argparse
import copy
import io
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

from PIL import Image
from finish import tangent_frame, markings
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CONFIG = json.loads((HERE / 'assets.json').read_text())


def load(path):
    data = path.read_bytes()
    magic, version, total, n, tag = struct.unpack_from('<4sIII4s', data)
    if (magic, version, total, tag) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError('Expected a binary glTF 2.0 file')
    doc = json.loads(data[20:20+n])
    size, tag = struct.unpack_from('<I4s', data, 20+n)
    if tag != b'BIN\0' or size+28+n != len(data):
        raise ValueError('Invalid binary chunk')
    if len(doc['buffers']) != 1 or any('uri' in x for x in doc['buffers'] + doc.get('images', [])):
        raise ValueError('Only self-contained GLBs accepted')
    return doc, data[28+n:]


def save(path, doc, buf):
    doc['buffers'] = [{'byteLength':len(buf)}]
    desc = json.dumps(doc, separators=(',', ':')).encode()
    desc += b' ' * (-len(desc) % 4)
    buf = bytes(buf) + bytes(-len(buf) % 4)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(desc)+len(buf), len(desc), b'JSON')
                     + desc + struct.pack('<I4s', len(buf), b'BIN\0') + buf)


def texture(doc, binary, slot, limit):
    tex = doc['textures'][slot['index']]
    idx = tex.get('extensions', {}).get('EXT_texture_webp', tex)['source']
    v = doc['bufferViews'][doc['images'][idx]['bufferView']]
    start = v.get('byteOffset', 0)
    with Image.open(io.BytesIO(binary[start:start+v['byteLength']])) as im:
        if max(im.size) > 8192:
            raise ValueError('Source texture too large')
        original = im.size
        rgb = im.convert('RGB')
        rgb.thumbnail((limit,limit), Image.Resampling.LANCZOS)
        return original, rgb


def pack(doc, buf, raw, blob, config):
    """Use one glTF scene per LOD. They share physical material and texture objects."""
    src = raw['materials'][raw['meshes'][0]['primitives'][0].get('material',0)]
    pbr = src['pbrMetallicRoughness']
    mat = {'name':'Street PBR', 'pbrMetallicRoughness':{}}
    out = mat['pbrMetallicRoughness']
    doc['materials'] = [mat]
    doc['textures'], doc['images'] = [], []
    doc['extensionsUsed'] = ['EXT_texture_webp','KHR_mesh_quantization']
    doc['extensionsRequired'] = ['EXT_texture_webp','KHR_mesh_quantization']
    data = bytearray(buf)
    textures = {}
    for i, key in enumerate(('baseColorTexture','metallicRoughnessTexture','normalTexture')):
        source = src if i==2 else pbr
        if key not in source and i == 2:
            continue
        old, image = texture(raw, blob, source[key], config['textures'][i])
        if i==0 and config.get('markings'):
            prim=doc['meshes'][0]['primitives'][0]
            image=markings(config['markings'], image,
                           accessor(doc,buf,prim['attributes']['POSITION']),
                           accessor(doc,buf,prim['attributes']['TEXCOORD_0']),
                           accessor(doc,buf,prim['indices']))
        encoded = io.BytesIO()
        # Roughness and metallic share G/B. Quantize to five bits then use lossless coding to avoid
        # bleeding between unrelated channels. Normals are normalized in shader.
        if i==1:
            image = image.point(lambda v: round(v / 8) * 8)
        image.save(encoded, 'WEBP', quality=[92,90,91][i], method=5, lossless=(i==1))
        payload = encoded.getvalue()
        data.extend(bytes(-len(data)%4))
        idx = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(payload)))
        data.extend(payload)
        doc['images'].append(dict(name=key, mimeType='image/webp', bufferView=idx))
        doc['textures'].append({'extensions':{'EXT_texture_webp':{'source':i}}})
        (mat if i==2 else out)[key] = {'index':i}
        textures[key] = dict(original=old, size=image.size, bytes=len(payload))
    doc['scenes'] = []
    doc['scene'] = 0
    for level in range(3):
        name = 'LOD'+str(level)
        index = next(i for i,node in enumerate(doc['nodes']) if node.get('name')==name)
        doc['scenes'].append(dict(name=name,nodes=[index]))
        mesh = doc['meshes'][doc['nodes'][index]['mesh']]
        if len(mesh['primitives']) != 1:
            raise ValueError('Expected one primitive per LOD')
        mesh['primitives'][0]['material'] = 0
    return data, textures


def accessor(doc, data, idx):
    a = doc['accessors'][idx]
    v = doc['bufferViews'][a['bufferView']]
    dt = np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
    width = {'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    return np.ndarray((a['count'],width),dt,buffer=data,offset=v.get('byteOffset',0)+a.get('byteOffset',0),
                      strides=(v.get('byteStride',dt.itemsize*width),dt.itemsize))


def simplify(doc, buf, cfg, tmp, env, material):
    def primitive(name):
        node = next(n for n in doc['nodes'] if n['name']==name)
        return doc['meshes'][node['mesh']]['primitives'][0]
    source=primitive('Source')
    arrays={k:accessor(doc,buf,source['attributes'][k]) for k in ('POSITION','NORMAL','TEXCOORD_0')}
    path=Path(tmp)
    arrays['POSITION'].tofile(path/'pos')
    np.column_stack((arrays['NORMAL'], arrays['TEXCOORD_0'])).tofile(path/'attr')
    accessor(doc,buf,source['indices']).astype('<u4').tofile(path/'idx')
    subprocess.run(['node',str(HERE/'simplify.cjs'),str(path),str(cfg['triangles'][0])],env=env,check=True)
    out = dict(asset={'version':'2.0','generator':'Neon Quiver / Blender and meshoptimizer'},
               meshes=[],nodes=[],bufferViews=[],accessors=[])
    blob = bytearray()
    def append(a, kind):
        blob.extend(bytes(-len(blob)%4))
        index=len(out['bufferViews'])
        out['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes,
                                       target=34963 if kind=='SCALAR' else 34962))
        blob.extend(a.tobytes())
        entry=dict(bufferView=index, count=len(a), type=kind,
                   componentType=5126 if a.dtype.kind=='f' else 5123 if a.itemsize==2 else 5125)
        if kind=='VEC4':
            entry.update(componentType=5122,normalized=True)
        if kind=='VEC3':
            entry.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        out['accessors'].append(entry)
        return index
    for i in range(3):
        if i == 0:
            order=np.fromfile(path/'order0',dtype='<u4')
            indices=np.fromfile(path/'indices0',dtype='<u4')
            if not len(order):
                raise ValueError('Empty optimized mesh')
        else:
            lod = primitive('LOD'+str(i))
            arrays={k:accessor(doc,buf,lod['attributes'][k]) for k in arrays}
            order=np.arange(len(arrays['POSITION']))
            indices=accessor(doc,buf,lod['indices']).ravel()
        if len(order)<65535:
            indices=indices.astype('<u2')
        attrs={k:append(a[order], 'VEC3' if a.shape[1]==3 else 'VEC2') for k,a in arrays.items()}
        if 'normalTexture' in material:
            tangents=tangent_frame(arrays['POSITION'][order],arrays['NORMAL'][order],arrays['TEXCOORD_0'][order],indices)
            attrs['TANGENT']=append(tangents,'VEC4')
        out['meshes'].append(dict(primitives=[dict(attributes=attrs,indices=append(indices,'SCALAR'))]))
        out['nodes'].append(dict(mesh=i,name='LOD'+str(i)))
    return out,blob


def validate(path, cfg):
    doc, data = load(path)
    if len(doc['scenes']) != 3 or len(doc['materials'])!=1 or len(doc['textures'])<2:
        raise ValueError('Expected three scenes and one shared PBR material')
    counts = []
    for scene, limit in zip(doc['scenes'],cfg['triangles']):
        node = doc['nodes'][scene['nodes'][0]]
        if any(k in node for k in ('matrix','rotation','scale','translation')):
            raise ValueError('Unexpected local transform')
        prim = doc['meshes'][node['mesh']]['primitives'][0]
        p, n, uv = (accessor(doc,data,prim['attributes'][key]) for key in ('POSITION','NORMAL','TEXCOORD_0'))
        idx = accessor(doc,data,prim['indices'])
        if not all(np.isfinite(x).all() for x in (p,n,uv)) or len(p)!=len(n) or len(p)!=len(uv):
            raise ValueError('Invalid attributes')
        if idx.max()>=len(p) or idx.size%3 or np.ptp(uv,axis=0).min()<.1:
            raise ValueError('Invalid triangles or chart extent')
        if not np.allclose(np.ptp(p,axis=0),cfg['meters'],rtol=.055) or abs(p[:,1].min())>.045:
            raise ValueError('Unexpected size or pivot')
        count=idx.size//3
        if not 0 < count <= limit*1.08 or (counts and count>=counts[-1]):
            raise ValueError(f'LOD triangle budget missed {count} / {limit}')
        counts.append(count)
    return counts


def build(name, cfg, work, dest, blender):
    path = work / (cfg['source']+'.glb')
    raw, blob = load(path)
    if cfg['source'].endswith('-hunyuan') and 'normalTexture' not in raw['materials'][0]:
        raise ValueError('Hunyuan PBR output missing normal map')
    if len(raw['meshes'])!=1 or len(raw['materials'])!=1 or len(raw['meshes'][0]['primitives'])!=1 or raw.get('skins'):
        raise ValueError('Expected a single static PBR mesh')
    tris = raw['accessors'][raw['meshes'][0]['primitives'][0]['indices']]['count']//3
    # Blender gets only geometry. Preserve the exact source UV atlas and channel
    # packing instead of asking the exporter to recover a shader node graph.
    geo = copy.deepcopy(raw)
    for k in ('images','materials','textures','samplers','extensionsUsed','extensionsRequired','extensions'):
        geo.pop(k,None)
    geo['meshes'][0]['primitives'][0].pop('material',None)
    dest.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=work) as tmp:
        source, mesh, candidate = [Path(tmp)/filename for filename in ('in.glb','geometry.glb','candidate.glb')]
        save(source,geo,blob)
        env = {k:v for k,v in os.environ.items() if k.upper()!='FAL_KEY'}
        subprocess.run([blender,'--background','--factory-startup','--disable-autoexec','--python-exit-code','1',
                        '--python',str(HERE/'blender_lods.py'),'--',str(source),str(mesh),json.dumps(cfg)],
                       env=env, check=True)
        doc, buf = load(mesh)
        doc, buf = simplify(doc,buf,cfg,tmp,env,raw['materials'][0])
        data, maps = pack(doc, buf, raw, blob, cfg)
        save(candidate,doc,data)
        counts=validate(candidate,cfg)
        target=dest/('street_'+name+'.glb')
        shutil.copyfile(candidate,target)
        return dict(source=path.name, source_bytes=path.stat().st_size, original_triangles=tris,
                    triangles=counts, textures=maps, bytes=target.stat().st_size)


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('names', nargs='*', default=list(CONFIG))
    cli.add_argument('--blender', default=shutil.which('blender') or r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe')
    cli.add_argument('--work', type=Path, default=ROOT/'build'/'fal')
    cli.add_argument('--dest', type=Path, default=ROOT/'models')
    args=cli.parse_args()
    for name in args.names:
        result=build(name, CONFIG[name], args.work.resolve(), args.dest, args.blender)
        (args.work/(name+'-build.json')).write_text(json.dumps(result,indent=2))
        print(name, result, flush=True)
