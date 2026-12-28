// Drive an actual camera across the angular distance thresholds with one walking model.
// NQ poses the camera, runs combat and chooses the meshes on its normal render path.
const fs=require('node:fs'),path=require('node:path');
module.exports=async (p,save)=>{
 const out=process.argv[2];
 const result=await p.evaluate(()=>{
  const N=NQ,Q=N.SETTINGS.quality;
  resetScene([0,31,0,0]);N.run(1);
  const z=N.spawnZombie('walker',0,25,4);
  Object.assign(z,{outfit:'walker',scale:1,yaw:0,speed:0});
  N.run(4);N.bow('ready',0,0);N.DREAD.on=true;
  const m=z.rig.mz,view=z.rig.mesh;
  const levels=[],images=[];
  for(const d of [2.4,3.28,3.45,3.98,4.4,7,17.2,42,17.2,9.5,3.41,2.9]){
   N.pose({...home,x:z.x,z:z.z+d,pitch:-.075});
   for(let j=0;j<4;j++)N.renderOnce();
   const g=view.geometry;
   levels.push([d,g===m.film?'film':g===m.close?'close':g===m.geo?'full':g===m.far?'far':g===m.remote?'remote':g===m.mid?'mid':'unknown']);
   if(d===3.45||d===3.98||d===2.4||d===17.2)images.push([d,snap()]);
  }
  if(!m.film)throw Error('No dense body');
  const desired=['film','film','film','full','full','full','far','remote','far','full','full','film'];
  if(Q===2&&levels.some((r,j)=>r[1]!==desired[j]))throw Error('Mesh transition '+JSON.stringify(levels));
  const mouth=[],gaze=[];
  for(let i=0;i<56;i++){
   N.pose({...home,x:Math.sin(i*.13)*.7,z:z.z+1.65,pitch:-.054});
   z.jaw=i<24?.02:.81;
   N.step(1/60);N.renderOnce();
   mouth.push(z.rig.open);gaze.push(z.rig.u.uPE.value[3].x);
  }
  const span=a=>Math.max(...a)-Math.min(...a);
  if(!(span(mouth)>.024&&span(gaze)>.03))throw Error('Expression did not follow pose '+span(mouth)+' '+span(gaze));
  return {levels,mouth,gaze,images};
 });
 for(const [key,pic] of result.images)fs.writeFileSync(path.join(out,'at-'+key+'.jpg'),Buffer.from(pic,'base64'));
 delete result.images;save('distance',result);console.log(result.levels);
};
