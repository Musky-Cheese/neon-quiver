// Run the capture harness with PROFILE=1 to include WebGPU pass timestamps.
// FPS here is animation callback cadence in an automated Chrome window.
// SHORELINE=1 Q=3 H=1080 LOOK=neon node test/rebirth.cjs build/shore webgpu test test/rebirth-perf.cjs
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
 const shoreline=process.env.SHORELINE==='1';
 if(shoreline)Object.assign(points,{
   cloud:[-11,201,0,-.12],shore:[-18,198,-.88,-.21],lilies:[-19.31,196.1,-1.46,-.33],
   slabs:[0,165,Math.PI,-.36],river:[-2.3,161.7,1.22,-.25],
   trim:[-29.49,165.61,.495,-.39],approach:[-25.82,202.82,-.026,-.064],
   branches:[-7.86,166.84,.912,.18]
 });
 const report={};
 const weather=process.env.WX||(process.env.SNOW==='1'?'snow':'rain');
 if(!['dry','drizzle','rain','downpour','snow'].includes(weather))throw Error('Unknown weather '+weather);
 await p.waitForFunction(()=>NQ.REFLECT.ready && NQ.REFLECT.key===NQ.SETTINGS.look &&
   (NQ.SETTINGS.look!=='photo'||NQ.PR.state==='ready'),null,{timeout:120000});
 const views=shoreline?['cloud','shore','lilies','slabs','river','trim','approach','branches']:Object.keys(points);
 for(const name of process.env.ONLY?.split(',')||views){
   if(process.env.ORIGINAL&&!process.env.KEY_TRACE&&['station','nexus'].includes(name))continue;
   const result=await p.evaluate(async({name,point,weather,shoreline})=>{
     const N=NQ,R=N.renderer,dt=1/60;
     const sync=()=>R.backend.device?R.backend.device.queue.onSubmittedWorkDone():R.backend.gl.finish();
     const frame=()=>new Promise(r=>requestAnimationFrame(r));
     const random=Math.random,autoReset=R.info.autoReset;
     const frames=shoreline?240:120;
     if(shoreline){
       R.info.autoReset=false;
       let seed=817537;
       Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
     }
     resetScene(point);
     if(name==='cloud')for(let i=0;i<36;i++){
       N.spawnZombie(i%4?'walker':'runner',-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21,5);
     }
     // Use the actual weather the Look permits. Pin both the target and
     // the current conditions so the previous scene cannot fade into it.
     const fixed=N.SETTINGS.look==='photo'?'dry':weather;
     const [precip,wind,wet]=({dry:[0,.15,.29],drizzle:[.32,.2,.59],rain:[.68,.4,1],snow:[.62,.3,.35],downpour:[1,.9,1]})[fixed];
     Object.assign(N.WX,{state:fixed,forced:fixed,precip,wind,wet:N.SETTINGS.look==='photo'?.45:wet,
       snow:fixed==='snow'?1:0,cover:fixed==='snow'?.83:0,storm:fixed==='downpour'?1:0,flash:0,flashT:1.25,echo:0});
     N.DREAD.on=false;N.DREAD.next=1e6;
     if(N.SETTINGS.look==='photo')N.PR.k=1;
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
     // this first-view delay separately from the warmed frame intervals.
     await frame();await frame();await frame();
     const prepareMs=performance.now()-prep;
     const cpu=[],raf=[],step=[],draw=[],submissions=[],triangles=[];
     N.GPU_PROF.acc={};let prev=await frame();
     for(let i=0;i<frames;i++){
       const start=performance.now();
       if(name==='combustion' && i%24===0)N.explode((i/24-2)*2,1,19+i%7,6);
       if(name==='combat' && i%12===0){
         const type=[2,3,4,6,7,8][(i/12)%6];
         N.spawnZombie('walker',0,21,6);
         N.PLAYER.ammo[type]=9; N.fire(type);
       }
       if(name==='transition')N.pose({x:point[0]+i*.165,z:1,yaw:point[2]});
       else if(shoreline&&name==='approach')N.pose({x:point[0]+.513*Math.sin(.038*i),z:point[1]-.141*i,yaw:point[2]});
       else if(shoreline&&name==='branches')N.pose({x:point[0]-.0113*i,z:point[1]-.725*Math.sin(.017*i),yaw:.912-.00567*i,pitch:.18+.15*Math.sin(.013*i)});
       else if(shoreline&&name==='slabs')N.pose({yaw:point[2]+.1*Math.sin(i/49),z:point[1]+i*.07,x:point[0]+.55*Math.sin(.031*i)});
       else if(shoreline&&name==='lilies')N.pose({x:-11+8.75*Math.cos(2.65+i*.0034),z:192+8.13*Math.sin(2.65+i*.0034),yaw:-1.118-i*.0034});
       else N.pose({yaw:point[2]+(shoreline?.17:.118)*Math.sin(i/39)});
       N.step(dt);step.push(performance.now()-start);
       // r186 increments calls once per render pass, and drawCalls on
       // geometry submission. The profiler disables per-pass resets.
       const a=R.info.render.calls,b=R.info.render.triangles,c=R.info.render.drawCalls;
       N.renderOnce();draw.push(R.info.render.calls-a);submissions.push(R.info.render.drawCalls-c);triangles.push(R.info.render.triangles-b);
       cpu.push(performance.now()-start);
       const now=await frame();raf.push(now-prev);prev=now;
     }
     await sync();
     Math.random=random;R.info.autoReset=autoReset;
     const stats=a=>{
       const v=a.slice().sort((x,y)=>x-y),q=p=>v[Math.ceil(p*v.length)-1];
       return {mean:v.reduce((s,n)=>s+n,0)/v.length,p50:q(.50),p95:q(.95),p99:q(.99),max:v.at(-1)};
     };
     if(shoreline&&(N.GPU.lost||R.backend.gl?.getError()||Math.min(...submissions)<=0||Math.min(...triangles)<=0))
       throw Error('Invalid rendering or counters in '+name);
     const gpu=Object.fromEntries(Object.entries(N.GPU_PROF.acc).map(([k,v])=>[k,v.s/v.n]));
     return {frames,miss:raf.filter(t=>t>25).length,prepareMs,weather:fixed,quality:N.SETTINGS.quality,resolution:N.SETTINGS.res,
       camera:N.SETTINGS.camera,renderSize:[N.R3.W,N.R3.H],fps:1000/stats(raf).mean,raf:stats(raf),cpu:stats(cpu),step:stats(step),draw:stats(draw).mean,drawCalls:stats(submissions).mean,
       tris:stats(triangles).mean,gpu,heap:performance.memory?.usedJSHeapSize,
       geo:R.info.memory.geometries,textures:R.info.memory.textures,actors:N.ZOMBIES.length};
   },{name,point:points[name] || [0,30,0],weather,shoreline});
   report[name]=result;console.log(name,result.fps.toFixed(1),result.raf.p95.toFixed(1),result.cpu.mean.toFixed(2),Math.round(result.tris));
   save('perf',report);
 }
};
