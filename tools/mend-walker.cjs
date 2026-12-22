// Rebuild the Walker's left sleeve and palm from the original scan.
// From the repo root, with the meshoptimizer dependency from tools/fal_assets
// node tools/mend-walker.cjs ../shoreline/models/mz_walker.glb build/repaired
// Here ../shoreline is a checkout of da3b2d7d.
// Keep the source vertex order and original skin, normals and images.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
// Decode the shipped bitstream with the exact loader used in the browser.
let D;
const {MeshoptEncoder:E,MeshoptSimplifier:S}=require(require.resolve('meshoptimizer',
  {paths:[path.join(__dirname,'fal_assets'),process.cwd()]}));
const [file,out]=process.argv.slice(2);
const ext='KHR_meshopt_compression';
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
const add=(p,q)=>p.map((x,i)=>x+q[i]),sub=(p,q)=>p.map((x,i)=>x-q[i]);
const scale=(p,k)=>p.map(x=>x*k),unit=p=>scale(p,1/Math.hypot(...p));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const sin=Math.sin,cos=Math.cos,tau=Math.PI*2;
const align=n=>(n+3)&~3;

// Triangle runs in the Shoreline scan. One point under the cuff has
// 34 texture coordinates and 56 faces, including tethers to the elbow
// and fingertips. Cut back to the first intact loop of the sleeve.
const cut=[[7627,20],[7651,6],[7664,71],[8859,1],[8861,1],[8863,1],[8866,11],[8890,4],[9242,1],[10983,2],[10990,35],[11583,2],[11587,1],[12717,6],
  [13901,3],[14582,2],[15130,2],[15362,4],[15683,2],[15893,5],[15955,1],[15957,3],[15966,3],[15977,2],[15991,2],[15995,14],[16052,35]];
// Trim the two paper-thin spikes formed by the old tethers near the
// thumb and the outside of the palm. Close each at its base.
const palm=[[2437,3392,2439],[2437,4500,3392],[7210,6470,7205],[7212,6470,7210],[7212,6469,6470],[8140,6469,7212],[4500,6469,8140],[2437,6469,4500],
  [1855,6469,2437],[6469,6473,6464],[1855,6473,6469],[1205,1238,1206],[1194,1201,6441],[7215,6457,6458],[6444,1204,1206]];
const forearm=[[10868,2399,2401],[10868,10846,10845],[2373,2377,2376],[2373,11763,2377],[2391,2387,2390]];
const wrist=[1180,1179,1178,1181,1183,1185,1198,1212,1213,1228,1226,1222,1220];
const coat=[5351,5348,5347,6199,6190,6188,6184,5408,5409,5410,7695,6203,6204,6209,5360,5354].reverse();

function stitch(pos,normal,idx,bone,weight){
  const removed=new Set();
  for(const [start,count] of cut)for(let i=0;i<count;i++)removed.add(i+start);
  const indices=Array.from(idx).filter((x,i)=>!removed.has(Math.floor(i/3)));
  const point=i=>Array.from(pos.subarray(i*3,i*3+3));
  const vertices=[];
  const vert=(p,n,tex,origin=-1)=>{
    const i=pos.length/3+vertices.length;
    const a=origin<0?[6,0,0,0]:Array.from(bone.subarray(4*origin,4*origin+4));
    const w=origin<0?[255,0,0,0]:Array.from(weight.subarray(4*origin,4*origin+4));
    vertices.push({p,n:unit(n),tex:tex.map(t=>t/1024),a,w});
    return i;
  };
  // Local UV islands in the existing albedo and normal map. Preserve
  // the area and winding of the fingertip cuts without sampling across
  // unrelated sections of the suit atlas.
  const atlas=new Map([
    [palm[9],[6469,6473,6464]],[palm[10],[6477,6473,6469]],
    [palm[13],[7215,7213,7216]],[palm[14],[8133,8136,4502]],
    [forearm[1],[10868,10846,10845]],[forearm[2],[2373,2377,2376]],
    [forearm[3],[11765,11763,11760]],[forearm[4],[2391,2387,2390]]
  ]);
  for(const [triangles,cx,cy] of [[palm,484,878],[forearm,386,234]]){
    for(const t of triangles){
      if(atlas.has(t)){
        for(const [k,q] of atlas.get(t).entries()){
          if(Math.hypot(...sub(point(q),point(t[k])))>.000001)throw Error('UV join');
          indices.push(q);
        }
        continue;
      }
      // Distinct albedo on the recessed thumb pad, webbing and
      // metacarpals. Keep each patch on the same material as its rim.
      const [x,y]=t===palm[11]?[743,686]:t===palm[12]?[355,980]:[cx,cy];
      const [a,b,c]=t.map(point),u=unit(sub(b,a)),face=unit(cross(u,sub(c,a))),v=cross(face,u);
      const center=scale(add(a,add(b,c)),1/3);
      for(const j of t){
        const p=point(j),d=sub(p,center);
        const tex=[u,v].map((axis,i)=>(i?y:x)+Math.max(-6,Math.min(6,d.reduce((s,x,k)=>s+x*axis[k],0)*247)));
        const n=Array.from(normal.subarray(4*j,4*j+3),a=>a/32767);
        indices.push(vert(p,n,tex,j));
      }
    }
  }
  // Cut a separate turnback, the inner lining and the shirt cuff.
  // All dimensions below are in millimetres. Roll the hem across the
  // underside of the wrist. The outer seam shares the old normals.
  const profile=[
    // x, y, z, transverse and lateral radii, pitch, fold, atlas
    [-169,978,-39,54,51,.238,1.0,0],
    [-169,966,-33,53,50,.292,1.2,0],
    [-169,961,-31,53.7,50.8,.32,1.1,0],
    [-169,959,-30,53.4,50.6,.33,1.1,0],
    [-169,957,-29,51.7,49.3,.33,1.1,0],
    [-169,957,-29,49,47,.33,1.1,1],
    [-169,961,-31,48,45,.33,.8,1],
    [-169,965,-33,46,44,.33,.6,1],
    [-169,965,-33,41,40,.33,.55,2],
    [-169,955,-28,41,40,.35,.55,2],
    [-168,946,-23,41,40.5,.387,.49,2],
    [-168,942,-21,41.7,41.0,.405,.43,2],
    [-168,940,-20,41.4,40.7,.41,.43,2],
    [-168,939,-20,40,39.3,.41,.43,2],
    [-168,939,-20,38.3,37.5,.41,.36,1],
    [-168,943,-22,36,35,.41,.3,1],
    [-171,957,-27,34,33,.41,.2,1]
  ];
  function mould(t,a){
    const [x,y,z,w,d,p,k]=profile[t],c=cos(a),s=sin(a);
    const fold=k*(1.45*sin(3*a+.064*t)+1.08*sin(7*a-.29*t)+.68*cos(5*a+.11*t));
    return [x+(w+fold)*c,y+p*d*s+1.37*sin(a*3+.16*t),z+(d+fold)*s];
  }
  const N=24;
  const ring=(t,slot)=>Array.from({length:N},(_,j)=>{
    const a=tau*j/N;
    const u=sub(mould(t,a+.001),mould(t,a-.001));
    const v=sub(mould(Math.min(profile.length-1,t+1),a),mould(Math.max(0,t-1),a));
    const tex=slot===0?[413+10*cos(a),228+5*sin(a)+t]:
      slot===1?[383+5*cos(a),231+3*sin(a)]:
      [292+(3+.49*(t-8))*cos(a),399+(6+.86*(t-8))*sin(a)];
    return vert(scale(mould(t,a),.001),cross(u,v),tex);
  });
  const rings=profile.map((row,t)=>ring(t,row[7]));
  // Each original cut has a different, irregular number of sides.
  // Allow the two rings to advance independently in angular order.
  function boundary(cycle,x,z,outer){
    const loop=cycle.map(i=>{
      const p=point(i),a=Math.atan2(p[2]-z,p[0]-x);
      const uv=outer?[413+9*cos(a),228+6*sin(a)]:[383+5*cos(a),231+3*sin(a)];
      const n=Array.from(normal.subarray(4*i,4*i+3),t=>t/32767);
      return {i:vert(p,n,uv,i),t:a<0?1+a/tau:a/tau};
    });
    const k=loop.findIndex(q=>q.t===Math.min(...loop.map(r=>r.t)));
    return loop.slice(k).concat(loop.slice(0,k));
  }
  const loops=[boundary(coat,-.168,-.05,true),
    ...rings.map(r=>r.map((i,j)=>({i,t:j/N}))),boundary(wrist,-.182,-.033,false)];
  for(let r=1;r<loops.length;r++){
    const a=loops[r-1];
    // The thin turnbacks meet the lining on split UV seams. Do not
    // interpolate through unrelated regions of the texture atlas.
    const split=r>=2&&r<=profile.length&&profile[r-2][7]!==profile[r-1][7];
    const b=split?ring(r-1,profile[r-2][7]).map((i,j)=>({i,t:j/N})):loops[r];
    const at=(list,i)=>list[i%list.length].i;
    const step=(list,i)=>list[(i+1)%list.length].t+(i+1>=list.length?1:0);
    let i=0,j=0;
    while(i<a.length||j<b.length){
      const x=at(a,i),y=at(b,j);
      if(j>=b.length||i<a.length&&step(a,i)<=step(b,j))indices.push(x,at(a,++i),y);
      else indices.push(x,at(b,++j),y);
    }
  }
  return {indices,vertices};
}

// Append to each original vertex stream before re-encoding it. No
// second quantization of the old normals, texture coordinates or weights.
function pack(b,J){
  // The new UVs reuse existing chart space. Exclude them during
  // material rasterization so their coordinates keep the same finish.
  J.extras.nq.chartVertices=J.accessors[0].count;
  const source=b.subarray(28+b.readUInt32LE(12));
  const views=J.bufferViews;
  const stream=i=>views[i].extensions[ext];
  const decode=(i,raw=false)=>{
    const c=stream(i),v=new Uint8Array(c.count*c.byteStride);
    D.decodeGltfBuffer(v,c.count,c.byteStride,source.subarray(c.byteOffset,c.byteOffset+c.byteLength),
      c.mode,raw?'NONE':c.filter);
    return v;
  };
  const P=new Float32Array(decode(0).buffer);
  const original=new Uint16Array(decode(7).buffer);
  const {indices,vertices}=stitch(P,new Int16Array(decode(1).buffer),original,decode(4),decode(5));
  function grid(src,bits){
    return bytes(Uint32Array.from(src,v=>((-bits&255)<<24)|(Math.round(v*2**bits)&0xffffff)));
  }
  const count=vertices.length;
  const normals=Float32Array.from(vertices.flatMap(v=>v.n.concat(1)));
  const extras=[
    grid(vertices.flatMap(v=>v.p),13),E.encodeFilterOct(normals,count,8,12),
    grid(vertices.flatMap(v=>v.tex),14),bytes(Float32Array.from(vertices.flatMap(()=>[1,1,1,0]))),
    Uint8Array.from(vertices.flatMap(v=>v.a)),Uint8Array.from(vertices.flatMap(v=>v.w)),
    bytes(new Float32Array(count).fill(2))
  ];
  const parts=[],check=[];
  let offset=0,next=0;
  for(const [i,v] of views.entries()){
    let data;
    if(i>=8){
      data=source.subarray(v.byteOffset,v.byteOffset+v.byteLength);
      v.byteOffset=offset;
    }else{
      const c=stream(i);
      const prior=i===7?null:decode(i);
      if(i===7){
        c.count=indices.length;
        data=E.encodeIndexBuffer(bytes(Uint16Array.from(indices)),c.count,2);
      }else{
        const src=decode(i,true);
        const tmp=new Uint8Array(src.length+extras[i].length);
        tmp.set(src);tmp.set(extras[i],src.length);
        c.count+=count;
        data=E.encodeVertexBufferLevel(tmp,c.count,c.byteStride,3,1);
      }
      v.byteOffset=next;v.byteLength=c.count*c.byteStride;next+=v.byteLength;
      J.accessors[i].count=c.count;
      c.byteOffset=offset;c.byteLength=data.length;
      const back=new Uint8Array(v.byteLength);
      D.decodeGltfBuffer(back,c.count,c.byteStride,data,c.mode,c.filter);
      if(prior&&!prior.every((b,j)=>b===back[j]))throw Error('Attribute changed '+i);
      if(i===6&&!new Float32Array(back.buffer).every(t=>Number.isInteger(t)&&t>=0&&t<=5))
        throw Error('Invalid part assignment');
      check.push(back);
    }
    parts.push(data,Buffer.alloc(align(data.length)-data.length));
    offset+=align(data.length);
  }
  const id=new Uint16Array(check[7].buffer);
  for(let i=0;i<indices.length;i+=3){
    const shift=id[i]===indices[i]?0:id[i]===indices[i+1]?1:2;
    for(let k=0;k<3;k++)if(id[i+k]!==indices[i+(shift+k)%3])throw Error('Winding changed');
  }
  J.buffers[0].byteLength=offset;J.buffers[1].byteLength=next;
  const json=Buffer.from(JSON.stringify(J));
  const head=Buffer.alloc(28+align(json.length),32);
  head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(head.length+offset,8);
  head.writeUInt32LE(head.length-28,12);head.write('JSON',16);json.copy(head,20);
  head.writeUInt32LE(offset,head.length-8);head.writeUInt32LE(0x004e4942,head.length-4);
  // Same shared-vertex reduction as tools/infected-lod.cjs.
  const [lod,err]=S.simplifyWithAttributes(Uint32Array.from(id),new Float32Array(check[0].buffer),3,
    new Float32Array(check[2].buffer),2,[.09,.09],null,3*Math.floor(id.length*.12),.018,[]);
  if(err>.018||lod.length>=indices.length)throw Error('LOD error');
  const hdr=Buffer.alloc(4);hdr.writeUInt32LE(lod.length);
  return {glb:Buffer.concat([head,...parts]),lod:Buffer.concat([hdr,E.encodeIndexBuffer(lod,lod.length,4)]),
    full:indices.length/3,far:lod.length/3,count,err};
}

(async()=>{
  if(!file||!out)throw Error('Supply the original Walker GLB and output folder');
  const b=fs.readFileSync(file);
  if(crypto.createHash('sha256').update(b).digest('hex')!=='69fbf025b3dd8b5172a654cc925cdf72630d05efe9402a4fb9e4f32e8804e962')
    throw Error('Expected the original Shoreline Walker');
  const {pathToFileURL}=require('node:url');
  const loader=pathToFileURL(path.resolve('vendor/addons/libs/meshopt_decoder.module.js'));
  D=(await import(loader.href)).MeshoptDecoder;
  await Promise.all([D.ready,E.ready,S.ready]);
  const {glb,lod,...stats}=pack(b,JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))));
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'mz_walker.glb'),glb);
  fs.writeFileSync(path.join(out,'mz_walker.lod'),lod);
  console.log({...stats,bytes:glb.length+lod.length});
})().catch(e=>{console.error(e);process.exitCode=1});
