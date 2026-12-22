// Decode bind-space positions for the offline UV baker. Run from project root.
import fs from 'node:fs';
import {MeshoptDecoder} from '../vendor/addons/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
fs.mkdirSync('build/dermis',{recursive:true});
for (const f of fs.readdirSync('models').filter(f=>/^mz_.*glb$/.test(f))) {
  const b=fs.readFileSync('models/'+f), n=b.readUInt32LE(12);
  const j=JSON.parse(b.subarray(20,20+n)), data=b.subarray(28+n);
  for(const k of [0,2,4,5,7]){
    const v=j.bufferViews[j.accessors[k].bufferView], c=v.extensions.KHR_meshopt_compression;
    const bytes=new Uint8Array(v.byteLength);
    MeshoptDecoder.decodeGltfBuffer(bytes,c.count,c.byteStride,data.subarray(c.byteOffset,c.byteOffset+c.byteLength),c.mode,c.filter);
    fs.writeFileSync('build/dermis/'+f+k,bytes);
  }
}
