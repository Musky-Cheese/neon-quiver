// Exercise the actual menu change handler, including recovery of 1024px
// surface detail after starting in or switching through Performance mode.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async(page,save)=>{
 const first=await page.evaluate(()=>NQ.SETTINGS.quality);
 const sequence=(process.env.SWAPS||'1,2,3,2,1,2').split(',').map(Number);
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
     resetScene([-12.8,44.4,3.35,-.24]);N.DBG.noVM=true;
     for(let i=0;i<16;i++)N.renderOnce();
     const maps=[N.TEXN.texA.value,N.TEXN.texN.value].map(t=>[t.image.width,t.image.depth,t.image.data===null,t.uuid]);
     const image=snap();
     N.DBG.noVM=false;
     const error=R.backend.gl?.getError()||0;
     return {maps,saved:JSON.parse(localStorage.nq_settings).quality,q:N.SETTINGS.quality,render:N.R3.quality,
       renderSize:[N.R3.W,N.R3.H],image,error,lost:N.GPU.lost,tex:R.info.memory.textures,programs:R.info.memory.programs};
   });
   report.push({quality,ms,...frame});save('surface-switch',report);
   console.log('Preset',quality,'maps',frame.maps[0][0],frame.maps[1][0],ms,'ms',frame.tex,'textures',frame.programs,'programs');
   fs.writeFileSync(path.join(process.argv[2],'switch-'+report.length+'-'+quality+'.jpg'),Buffer.from(image,'base64'));
   assert.ok(image.length>15000&&!frame.lost&&!frame.error);
   assert.equal(frame.q,quality);assert.equal(frame.render,quality);
   if(switched)assert.equal(frame.saved,quality);
   for(const [w,d,released]of frame.maps){
     assert.equal(w,quality===1?512:1024);assert.equal(d,18);assert.equal(released,true);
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
