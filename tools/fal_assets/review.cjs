// From the repo root, supply a build directory, an output prefix and paired capture directories.
const fs=require('fs'), path=require('path'), assert=require('node:assert/strict'), sharp=require('sharp');
const [work,prefix,...pairs]=process.argv.slice(2);
if (!work || !prefix || pairs.length<2 || pairs.length%2)
  throw Error('Usage: review.cjs <work> <output prefix> <before> <after> [more pairs...]');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const reports=pairs.map(d=>read(path.join(d,'report.json')));
const base=reports[0];
const cameras=r=>r.results.map(v=>[v.name,...v.camera]);
for(const [i,r] of reports.entries()){
  assert.deepEqual(r.errors,[]);
  assert.deepEqual(cameras(r),cameras(base),'Camera or view order changed');
  assert.deepEqual(r.views,base.views);
  assert.equal(r.geometryHash,base.geometryHash,'Collision, navigation or placement changed');
  assert.equal(r.quality,base.quality);
  assert.equal(r.api,base.api);
  if(i%2)assert.equal(r.assets.length,3);
}
function median(a){
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1;
  return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
}
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function stats(i,side){
  const rows=reports.filter((_,n)=>n%2===side).map(r=>r.results[i]);
  const samples=rows.flatMap(r=>r.samples);
  return {ms:median(samples),calls:mean(rows.map(r=>r.calls)),tris:mean(rows.map(r=>r.triangles)),batches:samples.length};
}
const records=base.results.map(({name},i)=>({name,before:stats(i,0),after:stats(i,1)}));
const render=async file=>'data:image/webp;base64,'+(await sharp(file).webp({quality:95,effort:4}).toBuffer()).toString('base64');
const assetNames=Object.keys(require('./assets.json'));
const data={api:base.api,quality:base.quality,stats:records,repeats:pairs.length/2,assets:{},
  before:mean(records.map(r=>r.before.ms)),after:mean(records.map(r=>r.after.ms))};
const csv=['view,before_ms,after_ms,delta_ms,before_draws,after_draws,before_triangles,after_triangles,batches_per_build'];
(async()=>{
  fs.mkdirSync(path.dirname(prefix),{recursive:true});
  for (const row of records) {
    const {name,before:b,after:a}=row;
    csv.push([name,...[b.ms,a.ms,a.ms-b.ms,b.calls,a.calls,b.tris,a.tris].map(n=>n.toFixed(2)),b.batches].join(','));
    row.images=await Promise.all(pairs.slice(-2).map(dir=>render(path.join(dir,name+'.png'))));
  }
  fs.writeFileSync(prefix+'-Performance.csv',csv.join('\n')+'\n');
  for(const name of assetNames){
    const asset=read(path.join(work,name+'-build.json'));
    const game=fs.statSync('models/street_'+name+'.glb');
    assert.equal(game.size,asset.bytes);
    asset.count=reports.at(-1).lods?.find(m=>m.kind==='street-asset-'+name)?.count;
    const file=fs.readFileSync(path.join(work,name+'-trellis.glb'));
    const doc=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
    asset.altTris=doc.accessors[doc.meshes[0].primitives[0].indices].count/3;
    asset.altBytes=file.length;
    asset.images=await Promise.all([name+'-flux.png','preview/'+name+'-trellis-'+(name==='cart'?1:0)+'.png',
      'preview/'+name+'-hunyuan-0.png'].map(item=>render(path.join(work,item))));
    data.assets[name]=asset;
  }
  const html=fs.readFileSync(path.join(__dirname,'review.html'),'utf8');
  fs.writeFileSync(prefix+'-Asset-Review.html',html.replace('__DATA__',()=>JSON.stringify(data).replaceAll('<','\\u003c')));
  console.log(csv.join('\n'),'\nMean of view medians',data.before,data.after);
})();
