// PROFILE=1 H=1080 Q=2 LOOK=neon node test/rebirth.cjs build/trail webgpu test test/garden-motion.cjs
// Fresh travel in the live renderer. Keep all plant recipes unswapped and
// include the first entry into the residential, garden and lakeside cells.
const assert=require('node:assert/strict');
module.exports=async (page,save)=>{
  const results=await page.evaluate(async()=>{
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
    const routes=[
      ['approach',264,i=>[0,68+i*.341,Math.PI+.16*Math.sin(i*.049),-.054]],
      ['garden',246,i=>[.32*Math.cos(i*.084),158+i*.192,Math.PI+.714*Math.sin(i*.021),-.128]],
      ['meadow',183,i=>[7.47+2*Math.sin(i*.046),177+i*.119,.11+i*.032,-.239]],
      ['shore',203,i=>[-16-i*.089,221+i*.097,Math.PI+.37*Math.cos(i*.037),-.139]]
    ];
    N.GPU_PROF.acc={};
    for(const [name,count,at] of routes){
      const cpu=[],raf=[],plants=[],draws=[],triangles=[];
      const [x,z,yaw,pitch]=at(0);resetScene([x,z,yaw,pitch]);
      const baseline=performance.now();
      let prev=await frame();const stalls=[];
      for(let i=0;i<count;i++){
        const [x,z,yaw,pitch]=at(i);
        const start=performance.now();
        N.pose({x,z,yaw,pitch});N.step(1/60);
        const step=performance.now()-start,t=R.info.render.triangles,d=R.info.render.calls;
        N.renderOnce();cpu.push(performance.now()-start);
        plants.push(G.meshes.reduce((s,m)=>s+m.count,0));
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
  });
  save('motion',results);
  console.log(results.sites,results.late,results.valid);
  for(const m of results.areas)console.log(m.name,m.fps.toFixed(2),'p95',m.raf.p95.toFixed(1),'slowest',m.raf.max.toFixed(1),'cpu',m.cpu.mean.toFixed(2),m.cpu.max.toFixed(2),'plants',m.plants.max,m.late);
  assert.ok(results.valid && results.roots>5e3 && results.draws===6);
  assert.ok(results.areas.every(a=>a.plants.max>100),'ground cover must render');
}
