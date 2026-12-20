// Run from the game root with the pinned tools/fal_assets dependencies installed. Only indices are stored.
const fs=require('node:fs'), crypto=require('node:crypto');
const {MeshoptSimplifier:S,MeshoptEncoder:E}=require('./fal_assets/node_modules/meshoptimizer');
(async()=>{
 const {MeshoptDecoder:D}=await import('../vendor/addons/libs/meshopt_decoder.module.js');
 await Promise.all([S.ready,E.ready,D.ready]);
 const out={};
 for(const file of fs.readdirSync('models').filter(f=>/^(tree|prop_.*)\.glb$/.test(f))){
  const b=fs.readFileSync('models/'+file),len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len)),bin=b.subarray(28+len);
  const p=j.meshes[0].primitives[0];
  function unpack(id){
   const a=j.accessors[id],v=j.bufferViews[a.bufferView],e=v.extensions.KHR_meshopt_compression;
   const data=new Uint8Array(e.byteStride*e.count);
   D.decodeGltfBuffer(data,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
   if(a.componentType===5126&&e.byteStride===12)return new Float32Array(data.buffer);
   if(a.componentType===5123&&e.byteStride===2)return new Uint32Array(new Uint16Array(data.buffer));
   throw Error(file);
  }
  const pos=unpack(p.attributes.POSITION),idx=unpack(p.indices);
  // Preserve canopy volume instead of simplifying away disconnected leaves.
  const [low,error]=j.asset.generator==='Neon Quiver / Deciduous'
    ?[Uint32Array.from(require('./photoreal/deciduous.cjs').crown().coarse),'hand built']
    :j.asset.generator==='Neon Quiver / Privet'
    ?[Uint32Array.from(require('./photoreal/privet.cjs').privet().coarse),'hand built']
    :S.simplify(idx,pos,3,3*Math.floor(idx.length/15),file==='tree.glb'?.025:/kasuga|yukimi/.test(file)?.016:.035,['Permissive','Prune']);
  console.log(file,idx.length/3,low.length/3,error);
  if(low.length>.8*idx.length)continue;
  const key=crypto.createHash('sha1').update(b).digest('hex').slice(0,10);
  out[key]=[low.length,Buffer.from(E.encodeIndexBuffer(low,low.length,4)).toString('base64')];
 }
 fs.writeFileSync('models/scenery-lod.json',JSON.stringify(out)+'\n');
})();
