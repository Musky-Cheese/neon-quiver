// Run from the repository root after build_asset.py, or after tools/compress_glb.cjs has packed the result.
const fs = require('fs'), path = require('path');
const sharp = require('sharp');
const {validateBytes} = require('gltf-validator');
const config = require('./assets.json');
(async()=>{
  for(const [name, spec] of Object.entries(config)){
    const file = path.join(process.argv[2] || 'models','street_'+name+'.glb');
    const b = fs.readFileSync(file);
    const report = await validateBytes(new Uint8Array(b), {uri:file, maxIssues:20});
    const {numErrors,numWarnings,messages} = report.issues;
    const doc = JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    const raw=b.subarray(28+b.readUInt32LE(12));
    if (doc.materials.length!==1 || doc.buffers.filter(b=>!b.extensions?.KHR_meshopt_compression?.fallback).length!==1 || doc.buffers[0].uri) throw Error('Expected embedded PBR');   // a packed file also lists the buffer its streams decode into
    const mat=doc.materials[0], pbr=mat.pbrMetallicRoughness;
    const maps=[pbr.baseColorTexture,pbr.metallicRoughnessTexture,mat.normalTexture];
    if (!maps[2] && !spec.source.endsWith('-hunyuan')) maps.pop();
    for (const [i,slot] of maps.entries()){
      const img=doc.images[doc.textures[slot.index].extensions.EXT_texture_webp.source];
      const v=doc.bufferViews[img.bufferView], start=v.byteOffset||0;
      const bitmap=sharp(raw.subarray(start,start+v.byteLength));
      const {width,height,format}=await bitmap.metadata();
      if (format!=='webp' || Math.max(width,height)>spec.textures[i]) throw Error('Texture policy violation');
      await bitmap.raw().toBuffer();
    }
    const counts=doc.scenes.map((scene,level)=>{
      if(scene.name!=='LOD'+level || scene.nodes.length!==1) throw Error('Invalid LOD binding');
      const mesh = doc.meshes[doc.nodes[scene.nodes[0]].mesh];
      const p = mesh.primitives[0];
      if (mesh.primitives.length!==1 || p.material!==0) throw Error('Batch incompatible');
      if (mat.normalTexture && p.attributes.TANGENT===undefined) throw Error('Normal map requires tangents');
      return doc.accessors[p.indices].count/3;
    });
    console.log(name,b.length,counts,numErrors,'errors',numWarnings,'warnings');
    if (numErrors || numWarnings) console.log(messages.filter(m=>m.severity<2).slice(0,4));
    if(numErrors || numWarnings || counts.length!==3 || counts.some((n,i)=>n>1.08*spec.triangles[i] || !n || (i && n>=counts[i-1])))
      process.exitCode=1;
  }
})();
