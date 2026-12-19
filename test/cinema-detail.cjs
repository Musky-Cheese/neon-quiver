// Close-range gameplay check. Run with LOOK=photo on either renderer.
const fs=require('node:fs'),path=require('node:path');
module.exports=async(p,save)=>{
 const samples={};
 for(const k of ['photo','neon','noir','blackout','dawn','amber','smog']){
  await p.evaluate(k=>{NQ.SETTINGS.look=k;NQ.setTheme(k);resetScene([0,171,Math.PI,-.075]);NQ.renderOnce()},k);
  await p.waitForFunction(k=>NQ.REFLECT.key===k&&NQ.REFLECT.ready&&(k!=='photo'||NQ.PR.state==='ready'),k,{timeout:180000});
  const result=await p.evaluate(async k=>{
   const N=NQ;N.EYE.live=true;N.PR.k=1;
   resetScene([0,171,Math.PI,-.075]);N.DBG.noVM=false;
   for(let i=0;i<3;i++)N.spawnZombie(i?'walker':'runner',i===0?0:i===1?-1.46:1.46,i===0?176:177,5);
   N.run(10);N.pose(home);N.bow('drawing',.83,2);
   const before=N.EYE.samples;
   for(let i=0;i<67;i++){N.renderOnce();if(i%6===0)await new Promise(r=>setTimeout(r,17))}
   await N.renderer.backend.device?.queue.onSubmittedWorkDone();
   const jpg=snap();
   const [luminance,gain,meter]=await N.GPOST.meter.sample();
   const eye=[luminance,meter,N.EYE.samples-before,N.GRADE_U.uExpo.value*gain];
   N.PLAYER.ammo[2]=12;N.fire(2,.88);N.step(1/60);N.renderOnce();
   const shot=N.PROJ.length;
   if(!shot||N.ZOMBIES.length!==3||!eye.every(Number.isFinite)||!eye[2]||!(luminance>0&&gain>=.736&&gain<1.461))throw Error(k+' live check '+JSON.stringify([shot,N.ZOMBIES.length,eye]));
   N.bow('ready',0,0);N.EYE.live=false;
   return {jpg,eye,shot,actors:N.ZOMBIES.length};
  },k);
  fs.writeFileSync(path.join(process.argv[2],k+'-detail.jpg'),Buffer.from(result.jpg,'base64'));
  delete result.jpg;samples[k]=result;save('detail',samples);console.log(k,result.eye);
 }
};
