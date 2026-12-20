// Run with test/rebirth.cjs. Set PROFILE=1 on WebGPU only.
module.exports=async(p,save)=>{
  const results={};
  for(const [name,at] of Object.entries({pond:[-18,198,-.88,-.21],river:[-2.3,161.7,1.22,-.25],
    house:[2.85,216.25,2.395,-.29,1.16],horde:[-11,201,0,-.12],lake:[-16,233,-2.76,-.04]})){
    if(name==='lake'&&process.env.ORIGINAL)continue;
    results[name]=await p.evaluate(async({at,name})=>{
      const N=NQ,R=N.renderer,P=N.GPU_PROF,gl=R.backend.gl,dev=R.backend.device;
      const wasAuto=R.info.autoReset; R.info.autoReset=false;
      const timer=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const sync=()=>dev?dev.queue.onSubmittedWorkDone():gl.finish();
      const stats=a=>{if(!a.length)return null;const b=a.slice().sort((a,b)=>a-b);
        return {n:a.length,mean:a.reduce((x,y)=>x+y)/a.length,p50:b[Math.ceil(.5*a.length)-1],p95:b[Math.ceil(.95*a.length)-1]};};
      resetScene(at);
      if(name==='horde')for(let i=0;i<36;i++)N.spawnZombie(i%4?'walker':'runner',-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21,5);
      const startPrograms=R.info.memory.programs;
      for(let i=0;i<18;i++)N.renderOnce();
      await sync();await frame();await frame();
      const cpu=[],raf=[],tris=[],calls=[],gpu=[],fence=[];
      let prev=await frame();
      for(let i=0;i<120;i++){
        const start=performance.now(),a=R.info.render.drawCalls,b=R.info.render.triangles;
        N.pose({yaw:at[2]+.17*Math.sin(i/39)});N.step(1/60);N.renderOnce();
        cpu.push(performance.now()-start);tris.push(R.info.render.triangles-b);calls.push(R.info.render.drawCalls-a);
        const now=await frame();raf.push(now-prev);prev=now;
      }
      // Separate render sample so query resolution and waiting on fences don't pollute cadence.
      const ts=dev&&R.backend.trackTimestamp, tq=N.THREE.TimestampQuery;
      P.busy=true;await sync();await frame();
      for(let i=0;i<40;i++){
        const q=timer?gl.createQuery():null;
        if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        const t=performance.now();N.pose({yaw:at[2]+.11*Math.sin(i/16)});N.renderOnce();
        if(q)gl.endQuery(timer.TIME_ELAPSED_EXT);
        if(gl&&!q){const done=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
          while(gl.clientWaitSync(done,0,0)===gl.TIMEOUT_EXPIRED)await new Promise(r=>setTimeout(r,0));
          gl.deleteSync(done);fence.push(performance.now()-t);}
        if(ts){
          await R.resolveTimestampsAsync(tq.RENDER);let sum=0;
          for(const [uid,v] of R.backend.timestampQueryPool.render.timestamps)if(P.names.delete(uid))sum+=v;
          if(i>1&&sum)gpu.push(sum);
        }
        if(q){while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await frame();
          if(!gl.getParameter(timer.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(q);}
      }
      P.busy=false;
      R.info.autoReset=wasAuto;
      return {cpu:stats(cpu),raf:stats(raf),gpu:stats(gpu),submitToFence:stats(fence),tris:stats(tris),calls:stats(calls),
        heap:performance.memory?.usedJSHeapSize,actors:N.ZOMBIES.length,startPrograms,...R.info.memory};
    },{at,name});
    const r=results[name];console.log(name,...[r.cpu.mean,r.raf.p95,r.gpu?.mean,r.submitToFence?.mean,r.tris.mean,r.programs].map(n=>n?.toFixed(2)));
    save('sakura-perf',results);
  }
};
