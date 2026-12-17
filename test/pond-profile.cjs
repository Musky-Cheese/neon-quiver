// PROFILE=1 LOOK=neon H=1080 node test/rebirth.cjs build/profile webgpu test test/pond-profile.cjs
module.exports=async(p,save)=>{
 const rows=await p.evaluate(async()=>{
  const N=NQ,R=N.renderer,P=N.GPU_PROF,dev=R.backend.device,rows=[];
  resetScene([-11,201,0,-.12]);
  for(let i=0;i<36;i++)N.spawnZombie(i%4?'walker':'runner',-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21,5);
  const counts={},draw=R.backend.draw.bind(R.backend);
  let capture=false;
  R.backend.draw=(ro,info)=>{
    if(!capture||ro.camera!==N.camera)return draw(ro,info);
    const key=ro.object.name.replace(/-\d+$/,'')||ro.object.type;
    const prev=R.info.render.triangles;
    const ret=draw(ro,info);
    const rec=counts[key]||=( {calls:0,tris:0} );
    rec.calls++; rec.tris+=R.info.render.triangles-prev;
    return ret;
  };
  for(let i=0;i<220;i++){
   capture=i===219;
   P.busy=true;R.info.reset();
   const start=performance.now();
   N.pose({...home,yaw:.18*Math.sin(i/39)});
   if(i%24===0){const type=[2,3,4,6][(i/24)%4];N.PLAYER.ammo[type]=9;N.fire(type)}
   N.step(1/60);const t=performance.now();N.renderOnce();const end=performance.now();
   await dev.queue.onSubmittedWorkDone();
   const row={step:t-start,render:end-t,wait:performance.now()-end,calls:R.info.render.drawCalls,tris:R.info.render.triangles};
   if(R.backend.trackTimestamp){
    await R.resolveTimestampsAsync(N.THREE.TimestampQuery.RENDER);
    for(const [uid,v] of R.backend.timestampQueryPool.render.timestamps){
     const name=P.names.get(uid);if(!name)continue;P.names.delete(uid);row[name]=(row[name]||0)+v;
    }
   }
   if(i>=100)rows.push(row);
  }
  rows[119].objects=counts; return rows;
 });
 save('objects',rows[119].objects);delete rows[119].objects;save('passes',rows);
 for(const k of new Set(rows.flatMap(Object.keys)))console.log(k,(rows.reduce((s,r)=>s+(r[k]||0),0)/rows.length).toFixed(3),rows.filter(r=>r[k]).length);
};
