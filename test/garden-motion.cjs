// PROFILE=1 H=1080 Q=2 LOOK=neon node test/rebirth.cjs build/trail webgpu test test/garden-motion.cjs
// Fresh travel in the live renderer. Keep all plant recipes unswapped and
// include the first entry into the residential, garden and lakeside cells.
const assert=require('node:assert/strict');
module.exports=async (page,save)=>{
  // CITY=1 follows the two levels of the skybridges and checks the
  // residential and market detail without an intervening restart.
  const city=process.env.CITY==='1';
  const results=await page.evaluate(async city=>{
    const N=NQ,R=N.renderer,G=N.UNDERGROWTH;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const sync=()=>R.backend.device?R.backend.device.queue.onSubmittedWorkDone():R.backend.gl.finish();
    const stats=list=>{
      const a=[...list].sort((a,b)=>a-b);
      const pick=q=>a[Math.floor((a.length-1)*q)];
      return {mean:a.reduce((s,x)=>s+x,0)/a.length,min:a[0],p50:pick(.5),p95:pick(.95),p99:pick(.99),max:a.at(-1)};
    };
    const keys=()=>Object.fromEntries(['vertex','fragment'].map(k=>[k,new Set(R._pipelines.programs[k].keys())]));
    resetScene([0,67,Math.PI,0]); N.DREAD.on=false;N.DREAD.next=1e5;
    for(let i=0;i<22;i++){N.step(1/60);N.renderOnce()}
    await sync();await frame();await frame();
    const before=keys(),newPrograms=new Set(),areas=[];
    const routes=city?[
      ['bridge',179,i=>[-108.814,-6.464+i*.0726,Math.PI+Math.sin(i*.037)*.389,-.382,6.6]],
      ['flat',237,i=>[-120+i*.081,-13.37,-Math.PI/2+.54*Math.sin(i*.039),-.147,3.3]],
      ['arcade',170,i=>[-109.44+i*.086,-7.89,-1.254+.519*Math.cos(.036*i),-.102]],
      ['counters',316,i=>[79.449+i*.13,-10.91,-1.079+.427*Math.sin(i*.053),-.133]],
      ['market',215,i=>[122.9-i*.227,-.27,1.546+.284*Math.sin(i*.074),-.097]]
    ]:[
      ['approach',264,i=>[0,68+i*.341,Math.PI+.16*Math.sin(i*.049),-.054]],
      ['garden',246,i=>[.32*Math.cos(i*.084),158+i*.192,Math.PI+.714*Math.sin(i*.021),-.128]],
      ['meadow',183,i=>[7.47+2*Math.sin(i*.046),177+i*.119,.11+i*.032,-.239]],
      ['shore',203,i=>[-16-i*.089,221+i*.097,Math.PI+.37*Math.cos(i*.037),-.139]]
    ];
    N.GPU_PROF.acc={};
    for(const [name,count,at] of routes){
      const cpu=[],raf=[],plants=[],draws=[],triangles=[];
      resetScene(at(0));
      const baseline=performance.now();
      let prev=await frame();const stalls=[];
      for(let i=0;i<count;i++){
        const [x,z,yaw,pitch,y]=at(i);
        const start=performance.now();
        N.pose(y==null?{x,z,yaw,pitch}:{x,z,yaw,pitch,y});N.step(1/60);
        const step=performance.now()-start,t=R.info.render.triangles,d=R.info.render.calls;
        N.renderOnce();cpu.push(performance.now()-start);
        plants.push(G.meshes.reduce((s,m)=>s+(m.geometry.instanceCount??m.count),0));
        draws.push(R.info.render.calls-d);triangles.push(R.info.render.triangles-t);
        const now=await frame();raf.push(now-prev);
        if(now-prev>26||cpu.at(-1)>16.7)stalls.push({i,x,z,raf:now-prev,cpu:cpu.at(-1),step,chart:N.PR.state,heap:performance.memory?.usedJSHeapSize});
        prev=now;
      }
      await sync();
      const current=keys();
      for(const k in current)for(const s of current[k])if(!before[k].has(s))newPrograms.add(s);
      areas.push({name,stalls,time:performance.now()-baseline,fps:1000/stats(raf).mean,
        cpu:stats(cpu),raf:stats(raf),plants:stats(plants),draw:stats(draws),triangles:stats(triangles),late:newPrograms.size});
    }
    const gpu=Object.fromEntries(Object.entries(N.GPU_PROF.acc).map(([k,v])=>[k,v.s/v.n]));
    return {quality:N.SETTINGS.quality,look:N.SETTINGS.look,sites:G.stats,roots:G.sites,draws:G.meshes.length,
      late:newPrograms.size,gpu,areas,valid:G.meshes.every(m=>m.userData.cells.every(c=>c.matrices.every(Number.isFinite)))};
  },city);
  save('motion',results);
  console.log(results.sites,results.late,results.valid);
  for(const m of results.areas)console.log(m.name,m.fps.toFixed(2),'p95',m.raf.p95.toFixed(1),'slowest',m.raf.max.toFixed(1),'cpu',m.cpu.mean.toFixed(2),m.cpu.max.toFixed(2),'plants',m.plants.max,m.late);
  assert.ok(results.valid && results.roots>5e3 && results.draws===6);
  if(city)assert.ok(results.areas.every(a=>a.triangles.min>5000),'empty city frame');
  else assert.ok(results.areas.every(a=>a.plants.max>100),'ground cover must render');
}
