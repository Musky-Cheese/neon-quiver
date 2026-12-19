// Run the capture harness with PROFILE=1 to include WebGPU pass timestamps.
// FPS here is animation callback cadence in an automated Chrome window.
module.exports=async(p,save)=>{
 const points={freeway:[2,71,3.14,.09],tunnel:[-54,-101,-1.51,.04],street:[-15,116,1.55,.04],cut:[165,-96,-1.39,.115],plaza:[0,26,0],yard:[-.25,-91,0],market:[80,1,-1.61],warrens:[-88,1,1.57],
  docks:[213,0,-.94],freight:[68,-96,-2],metro:[-106,-94,-.876,-.23,.44],
  suburbs:[-40,115,0],refinery:[168,116,-1.57],garden:[0,189,0],
  train:[-99.25,-105.37,Math.PI,-.168,.44],clinic:[-116.82,126.55,.61,-.121],concourse:[0,-139,0,.101],
  station:[-4,-141,-.81,.02,.44],nexus:[-104,94,3.14,.08],horde:[0,30,0],
  transition:[64,1,-Math.PI/2],forecourt:[14,87.4,-2.9,.11],
  meadow:[6.94,187.21,.11,-.238],lake:[-6.25,233.35,-2.857,-.19],
  verge:[-7.73,111.22,1.044,-.316],ramen:[-12,43.7,3.14,-.06],
  cottage:[-39.426,105.924,-.64,-.127],combat:[0,30,0],breach:[0,30,0],combustion:[0,30,0]};
 const report={};
 for(const name of process.env.ONLY?.split(',')||Object.keys(points)){
   if(process.env.ORIGINAL&&!process.env.KEY_TRACE&&['station','nexus'].includes(name))continue;
   const result=await p.evaluate(async({name,point})=>{
     const N=NQ,R=N.renderer,dt=1/60;
     const sync=()=>R.backend.device?R.backend.device.queue.onSubmittedWorkDone():R.backend.gl.finish();
     const frame=()=>new Promise(r=>requestAnimationFrame(r));
     resetScene(point);
     if(name==='horde')for(let i=0;i<36;i++)N.spawnZombie(i%4?'walker':'runner',(i%9-4)*1.62,7+Math.floor(i/9)*2.21,5);
     if(name==='breach'){
       const breeds=['walker','walker','runner','brute','walker','spitter','screamer','walker','climber'];
       for(let i=0;i<36;i++){
         const rank=Math.floor(i/6),side=i%6-2.5;
         N.spawnZombie(breeds[(i*5)%breeds.length],side*(1.05+.17*rank),26.13-2.45*rank,5);
       }
       N.PLAYER.hp=1e4;
     }
     const prep=performance.now();
     for(let i=0;i<20;i++)N.renderOnce();
     await sync();
     // Chromium may return from gl.finish before the first present. Measure
     // this first-view delay separately from the 120 warmed frame intervals.
     await frame();await frame();await frame();
     const prepareMs=performance.now()-prep;
     const cpu=[],raf=[],step=[],draw=[],triangles=[];
     N.GPU_PROF.acc={};let prev=await frame();
     for(let i=0;i<120;i++){
       const start=performance.now();
       if(name==='combustion' && i%24===0)N.explode((i/24-2)*2,1,19+i%7,6);
       if(name==='combat' && i%12===0){
         const type=[2,3,4,6,7,8][(i/12)%6];
         N.spawnZombie('walker',0,21,6);
         N.PLAYER.ammo[type]=9; N.fire(type);
       }
       if(name==='transition')N.pose({x:point[0]+i*.165,z:1,yaw:point[2]});
       else N.pose({yaw:point[2]+.118*Math.sin(i/39)});
       N.step(dt);step.push(performance.now()-start);
       const a=R.info.render.calls,b=R.info.render.triangles;
       N.renderOnce();draw.push(R.info.render.calls-a);triangles.push(R.info.render.triangles-b);
       cpu.push(performance.now()-start);
       const now=await frame();raf.push(now-prev);prev=now;
     }
     await sync();
     const stats=a=>{const v=a.slice().sort((x,y)=>x-y);return {mean:v.reduce((s,n)=>s+n,0)/v.length,p50:v[59],p95:v[113],p99:v[118],max:v[119]}};
     const gpu=Object.fromEntries(Object.entries(N.GPU_PROF.acc).map(([k,v])=>[k,v.s/v.n]));
     return {prepareMs,fps:1000/stats(raf).mean,raf:stats(raf),cpu:stats(cpu),step:stats(step),draw:stats(draw).mean,
       tris:stats(triangles).mean,gpu,heap:performance.memory?.usedJSHeapSize,
       geo:R.info.memory.geometries,textures:R.info.memory.textures,actors:N.ZOMBIES.length};
   },{name,point:points[name] || [0,30,0]});
   report[name]=result;console.log(name,result.fps.toFixed(1),result.raf.p95.toFixed(1),result.cpu.mean.toFixed(2),Math.round(result.tris));
   save('perf',report);
 }
};
