// The infected at the size they were scanned, with relief that light can find.
//
//   node tools/dermis.mjs
//   node tools/film.cjs <folder with the original Meshy GLBs> [name ...]
//
// Reads each breed's 2048 px colour and normal maps, bakes with tools/film.py (NumPy; NQ_PYTHON names the
// interpreter, Blender's own will do) and writes per breed:
//   textures/film_<name>.webp         colour, 2048
//   textures/film_<name>_relief.jpg   surface slope: R across, G down the atlas, B constant. 4:4:4, since the
//                                     slope lives in the chroma that WebP and ordinary JPEG halve
//   textures/film_<name>_height.webp  the same relief as height, 512, which displaces the close mesh
const fs=require('fs'),path=require('path'),{execFile}=require('child_process'),{promisify}=require('util');
const sharp=require(require.resolve('sharp',{paths:[path.join(__dirname,'fal_assets'),process.cwd(),...(process.env.NODE_PATH||'').split(path.delimiter)]}));
const PY=process.env.NQ_PYTHON||'C:/Program Files/Blender Foundation/Blender 5.2/5.2/python/bin/python.exe';
const SOURCES={walker:'1006003628',runner:'1006010412',spitter:'1006010453',screamer:'1006010512',climber:'1006010518',
  brute:'1006010525',walker_vendor:'1006010531',walker_dock:'1006010543',boss:'1006010546',alpha:'biped_Animation_Walking'};
const N=2048,tmp='build/film';
(async()=>{
  const [dir,...pick]=process.argv.slice(2);
  if(!dir)throw Error('name the folder with the original scans');
  fs.mkdirSync(tmp,{recursive:true});
  const files=fs.readdirSync(dir).filter(f=>f.endsWith('.glb'));
  await Promise.all((pick.length?pick:Object.keys(SOURCES)).map(async name=>{
    const f=files.find(f=>f.includes(SOURCES[name]));
    if(!f)throw Error('no scan for '+name);
    const b=fs.readFileSync(path.join(dir,f)),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),m=j.materials[0];
    const image=t=>{const v=j.bufferViews[j.images[j.textures[t.index].source].bufferView],o=28+n+(v.byteOffset||0);
      return sharp(b.subarray(o,o+v.byteLength)).removeAlpha().resize(N,N).raw().toBuffer()};
    const [colour,normal,tissue]=await Promise.all([image(m.pbrMetallicRoughness.baseColorTexture),image(m.normalTexture),
      sharp('textures/mz_'+name+'.webp').resize(N,N).ensureAlpha().raw().toBuffer()]);
    for(const [k,v] of Object.entries({colour,normal,tissue}))fs.writeFileSync(`${tmp}/${name}.${k}`,v);
    const {stdout}=await promisify(execFile)(PY,[path.join(__dirname,'film.py'),name]);
    const raw=(k,channels)=>sharp(fs.readFileSync(`${tmp}/${name}.${k}`),{raw:{width:N,height:N,channels}});
    const out='textures/film_'+name;
    await Promise.all([
      raw('film',3).webp({quality:86,smartSubsample:true,effort:5}).toFile(out+'.webp'),
      raw('slope',3).jpeg({quality:80,chromaSubsampling:'4:4:4',mozjpeg:true}).toFile(out+'_relief.jpg'),
      raw('height',1).resize(512,512).toColourspace('b-w').webp({quality:90,effort:5}).toFile(out+'_height.webp')]);
    console.log(stdout.trim(),['.webp','_relief.jpg','_height.webp'].map(k=>(fs.statSync(out+k).size/1024|0)+' KB').join(', '));
  }));
})().catch(e=>{console.error(e.stderr||e);process.exit(1)});
