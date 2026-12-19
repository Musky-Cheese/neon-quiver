// Chromium regression test on the local game. Force GC only for retained
// memory sampling. Never collect while recording performance numbers.
const assert=require('node:assert/strict');
module.exports=async (page,save)=>{
 const cdp=await page.context().newCDPSession(page);
 const log=[];
 const sample=async name=>{
   const resources=await page.evaluate(async()=>{
     const {renderer:r}=NQ;
     if(r.backend.device)await r.backend.device.queue.onSubmittedWorkDone();
     else r.backend.gl.finish();
     return {heap:performance.memory?.usedJSHeapSize,...r.info.memory};
   });
   await cdp.send('HeapProfiler.collectGarbage');
   const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
   const total=usedSize+backingStorageSize;
   log.push({name,...resources,usedSize,backingStorageSize,total});
   save('retained',log);
   console.log(name,'JS, backing, MB retained',...[usedSize,backingStorageSize,total].map(v=>Math.round(v/1e6)),resources.geometries,resources.textures);
 };
 try{
  await sample('entered');
  for(let i=0;i<3;i++){
   await page.evaluate(async()=>{
     const N=NQ;
     for(const pose of [[0,17,0],[-112,130,2],[226,-4,-1.24],[77,1,-1.57],[0,187,Math.PI],[0,26,0]]){
       resetScene(pose);
       if(pose[1]===26)for(let j=0;j<36;j++)N.spawnZombie(['walker','brute','runner','climber','spitter','screamer'][j%6],(j%6-2.5)*1.1,13+Math.floor(j/6)*1.6,6);
       for(let j=0;j<18;j++){
         N.pose({yaw:pose[2]+.34*j});N.step(1/60);N.renderOnce();
         if(j%4===3)await new Promise(r=>requestAnimationFrame(r));
       }
     }
     resetScene([0,26,0]);N.renderOnce();
   });
   await sample('tour '+(i+1));
  }
  assert.ok(log.at(-1).total-log[1].total<48e6,'continued city memory growth');
  assert.ok(log.at(-1).geometries-log[1].geometries<26,'retained duplicate meshes');
 }finally{await cdp.detach();}
};
