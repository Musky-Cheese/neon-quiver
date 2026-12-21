// Exercise the actual menu change handler, including recovery of 1024px
// surface detail after starting in or switching through Performance mode.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async(page,save)=>{
 const first=await page.evaluate(()=>NQ.SETTINGS.quality);
 const sequence=(process.env.SWAPS||'1,2,3,2,1,2').split(',').map(Number);
 // Check the expensive graph variants by identity. Wall time includes
 // driver compilation and refresh cadence and is unsuitable as an assertion.
 const primed=await page.evaluate(()=>{
   const r=NQ.renderer;
   if(!NQ.R3.primedMotion)return false;
   if(r._callDepth!==-1||r.getRenderObjectFunction()!=null)throw Error('Dry render left a camera hook behind');
   window.preparedSurfaces=new Set(r._pipelines.programs.fragment.keys());
   return true;
 });
 let q=first;const report=[];
 for(const quality of [first,...sequence]){
   const switched=q!==quality,start=Date.now();
   if(switched){
     await page.evaluate(v=>{
       const control=document.getElementById('quality2');
       control.value=String(v);control.dispatchEvent(new Event('change',{bubbles:true}));
       if(!document.getElementById('graphicsChange').open)throw Error('Quality change did not start');
     },quality);
     await page.waitForFunction(()=>!document.getElementById('graphicsChange').open,null,{timeout:300000});
   }
   const ms=Date.now()-start;
   const {image,...frame}=await page.evaluate(()=>{
     const N=NQ,R=N.renderer;
     const cold=window.preparedSurfaces?[...R._pipelines.programs.fragment.keys()]
       .filter(s=>s.length>160000&&!window.preparedSurfaces.has(s)).map(s=>s.length):[];
     resetScene([-12.8,44.4,3.35,-.24]);N.DBG.noVM=true;
     for(let i=0;i<16;i++)N.renderOnce();
     const maps=[N.TEXN.texA.value,N.TEXN.texN.value].map(t=>[t.image.width,t.image.depth,t.image.data===null,t.uuid]);
     // Read back the actual attachment sizes. Merely changing mapSize
     // leaves the old allocation alive when shadow rendering is paused.
     const shadows=N.scene.children.filter(o=>o.isSpotLight&&o.castShadow).map(o=>{
       const s=o.shadow;
       return {strength:s.intensity,requested:s.mapSize.x,actual:s.map?.width,depth:s.map?.depthTexture?.image?.width};
     });
     const budget=R.backend.device ? (R.backend.device.limits.maxSampledTexturesPerShaderStage<17 ? 5 : 6) : 4;
     const image=snap();
     N.DBG.noVM=false;
     const error=R.backend.gl?.getError()||0;
     return {maps,shadows,budget,cold,primed:!!N.R3.primedMotion,saved:JSON.parse(localStorage.nq_settings).quality,q:N.SETTINGS.quality,render:N.R3.quality,
       renderSize:[N.R3.W,N.R3.H],image,error,lost:N.GPU.lost,tex:R.info.memory.textures,programs:R.info.memory.programs};
   });
   report.push({quality,ms,...frame});save('surface-switch',report);
   console.log('Preset',quality,'maps',frame.maps[0][0],frame.maps[1][0],ms,'ms',frame.tex,'textures',frame.programs,'programs');
   fs.writeFileSync(path.join(process.argv[2],'switch-'+report.length+'-'+quality+'.jpg'),Buffer.from(image,'base64'));
   assert.ok(image.length>15000&&!frame.lost&&!frame.error);
   assert.equal(frame.q,quality);assert.equal(frame.render,quality);
   if(switched)assert.equal(frame.saved,quality);
   if(primed&&quality===3)assert.deepEqual(frame.cold,[],'Ultra rebuilt a prepared city surface');
   const expected=report.some(r=>r.q>1)?frame.budget:1;
   const casting=quality===3?frame.budget:quality===2?4:1;
   assert.equal(frame.shadows.length,expected,'cached local shadow count');
   assert.equal(frame.shadows.filter(s=>s.strength>0).length,casting,'visible shadows');
   for(const s of frame.shadows){
     const size=s.strength===0?4:quality===3?2048:quality===2?1024:512;
     assert.equal(s.requested,size);
     assert.equal(s.actual,size,'allocated spot target');
     assert.equal(s.depth,size,'allocated spot depth');
   }
   for(const [index,[w,d,released]] of frame.maps.entries()){
     // Only the normal array carries the extra pair of wear gradients.
     assert.equal(w,quality===1?512:1024);assert.equal(d,index===0?18:19);assert.equal(released,true);
   }
   if(switched && q!==1 && quality!==1)assert.equal(report.at(-2).maps[0][3],frame.maps[0][3],'redundant full resolution reload');
   // An unowned threshold texture used to leak two full resolution
   // attachments on each switch. Compare identical repeated round trips.
   const a=report.length;
   if(a>=6&&[1,2,3,4].every(i=>report[a-i].q===report[a-i-2].q)){
     assert.ok(frame.tex<=report[a-3].tex+1,'post textures leaked on a repeated round trip');
   }
   q=quality;
 }
};
