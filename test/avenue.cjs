// Check the client decoder and the far index buffer against the same tree.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {Vector3}=require('../vendor/three.core.js');
(async()=>{
  const {MeshoptDecoder:D}=await import('../vendor/addons/libs/meshopt_decoder.module.js');
  await D.ready;
  const file=fs.readFileSync('models/tree.glb');
  const len=file.readUInt32LE(12),doc=JSON.parse(file.subarray(20,20+len)),data=file.subarray(len+28);
  const p=doc.meshes[0].primitives[0];
  const decode=(key,ArrayType)=>{
    const a=doc.accessors[key],e=doc.bufferViews[a.bufferView].extensions.KHR_meshopt_compression;
    const bytes=new Uint8Array(e.byteStride*e.count);
    D.decodeGltfBuffer(bytes,e.count,e.byteStride,data.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
    return new ArrayType(bytes.buffer);
  };
  const positions=decode(p.attributes.POSITION,Float32Array);
  const normal=decode(p.attributes.NORMAL,Int8Array);
  const weights=decode(p.attributes.COLOR_0,Uint8Array);
  const count=positions.length/3;
  const pos=i=>new Vector3().fromArray(positions,i*3);
  let roots=0,tips=0;
  for(let j=0;j<weights.length;j+=4){
    assert.ok(Math.abs(Math.hypot(normal[j],normal[j+1],normal[j+2])/127-1)<.01);
    if(!weights[j])continue;
    if(weights[j+2]<5)roots++;
    if(weights[j+2]>250)tips++;
  }
  assert.ok(roots>2000&&roots===tips);
  const near=decode(p.indices,Uint16Array);
  const id=crypto.createHash('sha1').update(file).digest('hex').slice(0,10);
  const [n,packed]=require('../models/scenery-lod.json')[id];
  const far=new Uint32Array(n);
  D.decodeIndexBuffer(new Uint8Array(far.buffer),n,4,Buffer.from(packed,'base64'));
  for(const list of [near,far]){
    for(let j=0;j<list.length;j+=3){
      const a=list[j],b=list[j+1],c=list[j+2];
      assert.ok(a<count&&b<count&&c<count);
      const v=pos(a);
      assert.ok(pos(b).sub(v).cross(pos(c).sub(v)).lengthSq()>1e-15,'degenerate face');
    }
  }
  assert.ok(n<near.length*.2);
  console.log({id,vertices:count,leaves:roots,near:near.length/3,far:n/3});
})().catch(e=>{console.error(e);process.exitCode=1});
