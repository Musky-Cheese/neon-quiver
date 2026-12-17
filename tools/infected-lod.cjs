// Run node tools/dermis.mjs first. Uses the same meshoptimizer as fal_assets.
// Store just a second index buffer. Normals, skin weights, UV seams, material,
// vertex data and bones remain shared with the full mesh.
const fs=require('node:fs'),{MeshoptSimplifier:S,MeshoptEncoder:E}=require('meshoptimizer');
(async()=>{
 await Promise.all([S.ready,E.ready]);
 for(const f of fs.readdirSync('models').filter(f=>/^mz_.*glb$/.test(f))){
   const read=(n,T)=>new T(Uint8Array.from(fs.readFileSync('build/dermis/'+f+n)).buffer);
   const p=read(0,Float32Array),uv=read(2,Float32Array),ix=Uint32Array.from(read(7,Uint16Array));
   const [indices,error]=S.simplifyWithAttributes(ix,p,3,uv,2,[.09,.09],null,
     3*Math.floor(ix.length*.12),.018,[]);
   const buffer=E.encodeIndexBuffer(indices,indices.length,4);
   const header=Buffer.alloc(4);header.writeUInt32LE(indices.length);
   fs.writeFileSync('models/'+f.slice(0,-4)+'.lod',Buffer.concat([header,buffer]));
   console.log(f,ix.length/3,indices.length/3,error);
 }
})();
