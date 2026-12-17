// From the game root, node tools/photoreal/compare.cjs <output folder>.
// Requires sharp for thumbnails. All 364 full frames remain original JPEGs.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const out=path.resolve(process.argv[2]),root='build/';
const looks={
 photo:['Photorealism','Look along the pond bank for reeds and sunlit stones. In the manor, check the warm floor bounce and the shadows under the eaves.'],
 neon:['Full Neon','Follow the lit storefronts across the wet plaza. Watch how the signs change color in the rough pavement and the still water.'],
 noir:['Rain Noir','Cool rain picks up the light of nearby lamps. Look for small broken reflections in the road and amber light around the gate.'],
 blackout:['Blackout','Check the silhouettes along the path and the dark gaps between the lanterns. The hearth is the main pool of light in the hall.'],
 dawn:['Cold Dawn','Blue morning mist settles in the low streets. Check the warmer light on distant roofs and the cooler shaded side of the gate.'],
 amber:['Amber Haze','Low sunlight catches the court trim and the stone banks. Compare the foreground shadows against the layers of warm haze.'],
 smog:['Brutalist Smog','Follow the concrete edges into the industrial haze. Check the seams, drains and ledges at street level against the distant towers.']
};
const scenes={pond:'Pond bank',path:'Lantern path',gate:'Manor gate',court:'Courtyard',facade:'Veranda',hall:'Great hall',hearth:'Hearth',door:'Inside the manor',city:'Plaza',market:'Market street',street:'Station approach',bow:'Drawn bow',combat:'Infected at the pond'};
const json=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'));
const copy=(a,b)=>{const f=path.join(out,b);fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(a,f)};
async function run(){
 copy(path.join(__dirname,'compare.html'),'index.html');
 for(const f of ['chakrapetch-bold.woff','ibmplexmono-medium.woff','OFL-ChakraPetch.txt','OFL-IBMPlexMono.txt'])copy('fonts/'+f,'fonts/'+f);
 const report=fs.existsSync(path.join(out,'..','Performance.html'));
 if(report)copy(path.join(out,'..','Performance.html'),'Performance.html');
 const metrics={};
 for(const build of ['ref','final']){
  const profile=json(build+'-cost/passes'),timing=json(build+'-pacing/pacing');
  if(timing.length!==14||profile.length!==14)throw Error('Incomplete benchmark');
  for(const row of timing){
   const {look,scene}=row,pass=profile.find(t=>t.scene===scene&&t.look===look).mean;
   (metrics[look+'-'+scene]??=[]).push([row.fps.toFixed(2),row.low.toFixed(2),row.worst.toFixed(1),pass.gpu.toFixed(2),Math.round(pass.calls),(pass.tris/1e6).toFixed(2)]);
  }
 }
 fs.writeFileSync(path.join(out,'data.js'),'const data='+JSON.stringify({looks,scenes,metrics,report})+';\n');
 for(const api of ['gpu','gl']){
  const suffix=api==='gl'?'-gl':'';
  fs.mkdirSync(path.join(out,'thumb',api),{recursive:true});
  for(const k in looks)for(const scene in scenes)for(const build of ['ref','final']){
   const name=k+'-'+scene+'.jpg',src=root+build+suffix+'/'+name,target=build==='ref'?'before':'after';
   const img=sharp(src),meta=await img.metadata();
   if(meta.width!==1920||meta.height!==1080)throw Error('Resolution '+src);
   copy(src,'frames/'+api+'/'+target+'/'+name);
   if(build==='final')await img.resize(224,126).jpeg({quality:86}).toFile(path.join(out,'thumb',api,name));
  }
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
