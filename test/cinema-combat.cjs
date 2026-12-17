// Pacing and serialized GPU timing must run separately. PROFILE=1 enables the latter.
module.exports=async (p,save)=>{
 const crowds=!!process.env.CROWDS;
 const rows=[],profile=!!process.env.PROFILE,frames=+(process.env.FRAMES||(profile?120:300));
 await p.evaluate(()=>{resetScene([0,170,Math.PI]);NQ.renderOnce()});
 if(await p.evaluate(()=>NQ.SETTINGS.look==='photo'))await p.waitForFunction(()=>NQ.PR.state==='ready');
 for(const look of (process.env.LOOKS||(crowds?'neon':'photo,neon,noir,blackout,dawn,amber,smog')).split(','))
 for(const scene of (process.env.SCENES||(crowds?'10,25,36,48':'pond,hall')).split(',')){
  const result=await p.evaluate(async({look,scene,frames,profile})=>{
   const N=NQ,R=N.renderer,P=N.GPU_PROF,dev=R.backend.device,hall=scene==='hall',count=Number(scene)||(hall?12:36);
   if(profile&&(!dev||!R.backend.trackTimestamp))throw Error('Missing WebGPU timestamps');
   if(N.EYE)N.EYE.live=true;
   const frame=()=>new Promise(r=>requestAnimationFrame(()=>r()));
   const setup=()=>{
    let seed=352;Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    N.PR.k=1;N.bow('ready',0,0);
    resetScene(hall?[0,213.92,Math.PI,-.14,1.16]:[-11,201,0,-.12]);
    for(let i=0;i<count;i++)N.spawnZombie(i%4?'walker':'runner',hall?-4.5+(i%4)*3:-11+(i%9-4)*1.62,hall?217.5+Math.floor(i/4)*1.9:178+Math.floor(i/9)*2.21,5);
   };
   if(N.DREAD)N.DREAD.on=!!window.lamp;
   N.SETTINGS.look=look;N.setTheme(look);N.renderOnce();
   if(N.PR.on!==(look==='photo'))throw Error('stale GI');
   const rows=[];
   for(const n of [100,frames]){
    setup();let last=performance.now();
    for(let i=0;i<n;i++){
     if(profile)P.busy=true;
     R.info.reset();
     const start=performance.now();
     N.PLAYER.hp=N.PLAYER.maxHp;N.pose({...home,yaw:home.yaw+.18*Math.sin(i/39)});
     if(i%24===0){const type=[2,3,4,6][(i/24)%4]; N.PLAYER.ammo[type]=9;N.fire(type)}
     N.step(1/60);const sim=performance.now();N.renderOnce();const end=performance.now();
     const rec={step:sim-start,cpu:end-start,calls:R.info.render.drawCalls,tris:R.info.render.triangles,
       programs:R._pipelines.programs.fragment.size+R._pipelines.programs.vertex.size,alive:N.ZOMBIES.length};
     if(profile){
      await dev.queue.onSubmittedWorkDone();await R.resolveTimestampsAsync(N.THREE.TimestampQuery.RENDER);
      rec.gpu=0;
      for(const [uid,v] of R.backend.timestampQueryPool.render.timestamps){
       const name=P.names.get(uid);if(!name)continue;P.names.delete(uid);rec[name]=(rec[name]||0)+v;rec.gpu+=v;
      }
     }else await frame();
     const now=performance.now();rec.ms=now-last;last=now;
     rows.push(rec);
    }
   }
   return {look,scene,count,frames,rows:rows.slice(-frames)};
  },{look,scene,frames,profile});
  const r=result.rows,mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const sorted=r.map(x=>x.ms).sort((a,b)=>b-a);
  result.mean=Object.fromEntries(Array.from(new Set(r.flatMap(Object.keys)),k=>[k,mean(r.map(x=>x[k]||0))]));
  Object.assign(result,{fps:1000/result.mean.ms,low:1000/mean(sorted.slice(0,Math.ceil(frames*.01))),worst:sorted[0],spikes:sorted.filter(x=>x>25).length});
  rows.push(result);save(profile?'passes':'pacing',rows);
  console.log(look,scene,...[result.fps,result.low,result.worst,result.mean.cpu,result.mean.gpu||0,result.mean.calls,result.mean.tris].map(x=>x.toFixed(2)));
 }
};
