// Baseline and per-phase benchmark for the Photorealism Look (PHOTOREALISM.md): frame time, draw calls and triangles
// in Sakura Gardens during a horde, and inside the manor. Run under test/rebirth.cjs with the profiler on:
//   PROFILE=1 Q=2 LOOK=noir H=1080 node test/rebirth.cjs test/out/photoreal-baseline webgpu test test/photoreal-baseline.cjs
// (webgl for the fallback; LOOK=photo once the Look exists). The mirror and the sun shadow refresh every second frame
// on High, so every figure is taken over an even number of frames and reported as mean, p50, p95, min and max.
// cpu: step + draw submission per frame. gpu: sum of the pass timestamps (WebGPU), or one timer query per frame (WebGL2).
module.exports=async(p,save)=>{
  const scenes={
    'garden-horde':{at:[-11,201,0,-.12],horde:36},          // 36 infected 16-23 m away across the pond, city behind
    'garden-path':{at:[0,170,Math.PI,-.03],horde:0},        // the path to the manor, no infected: the scene's own cost
    'manor-horde':{at:[0,213.92,Math.PI,-.14,1.16],horde:12}, // the hall from the entry, 12 infected inside
  };
  const results={};
  const only=process.env.SCENES?.split(',');   // SCENES=garden-horde to run one
  for(const [name,sc] of Object.entries(scenes)){
    if(only&&!only.includes(name))continue;
    results[name]=await p.evaluate(async({sc,name,frames})=>{
      const N=NQ,R=N.renderer,P=N.GPU_PROF,gl=R.backend.gl,dev=R.backend.device;
      if(R.info.autoReset)throw Error('run with PROFILE=1: draw calls are only counted per frame under ?prof=1');
      const timer=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      const sync=()=>dev?dev.queue.onSubmittedWorkDone():Promise.resolve(gl.finish());
      const stats=a=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y),q=f=>b[Math.max(0,Math.ceil(f*a.length)-1)];
        return {n:a.length,mean:+(a.reduce((x,y)=>x+y)/a.length).toFixed(3),p50:q(.5),p95:q(.95),min:b[0],max:b[b.length-1]};};
      resetScene(sc.at);
      for(let i=0;i<sc.horde;i++){
        if(name==='manor-horde')N.spawnZombie(i%4?'walker':'runner',-4.5+(i%4)*3,217.5+Math.floor(i/4)*1.9,5);
        else N.spawnZombie(i%4?'walker':'runner',-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21,5);
      }
      for(let i=0;i<18;i++)N.renderOnce();
      await sync();await frame();
      const cpu=[],calls=[],tris=[],gpu=[];
      for(let i=0;i<frames;i++){
        R.info.reset();const t=performance.now();
        N.pose({yaw:sc.at[2]+.17*Math.sin(i/39)});N.step(1/60);N.renderOnce();
        cpu.push(performance.now()-t);calls.push(R.info.render.drawCalls);tris.push(R.info.render.triangles);
        if(i%8===7)await frame();
      }
      const ts=dev&&R.backend.trackTimestamp,TQ=N.THREE.TimestampQuery;
      P.busy=true;await sync();await frame();
      for(let i=0;i<Math.min(40,frames);i++){
        const q=timer?gl.createQuery():null;if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        N.pose({yaw:sc.at[2]+.11*Math.sin(i/16)});N.renderOnce();
        if(q)gl.endQuery(timer.TIME_ELAPSED_EXT);
        if(ts){await R.resolveTimestampsAsync(TQ.RENDER);let sum=0;
          for(const [uid,v] of R.backend.timestampQueryPool.render.timestamps)if(P.names.delete(uid))sum+=v;
          if(i>1&&sum)gpu.push(sum);}
        if(q){let spins=0;while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&spins++<600)await frame();
          if(spins<600&&!gl.getParameter(timer.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);}
      }
      P.busy=false;
      return {cpuMs:stats(cpu),gpuMs:stats(gpu),drawCalls:stats(calls),triangles:stats(tris),actors:N.ZOMBIES.length,
        quality:N.SETTINGS.quality,look:N.SETTINGS.look,api:N.backend(),programs:R.info.memory.programs,textures:R.info.memory.textures,geometries:R.info.memory.geometries};
    },{sc,name,frames:+(process.env.FRAMES||120)});
    const r=results[name];
    console.log(name,'cpu',r.cpuMs.mean,'gpu',r.gpuMs?.mean??'n/a','calls',r.drawCalls.mean,'tris',Math.round(r.triangles.mean),'actors',r.actors);
    save('photoreal-baseline',results);
  }
};
