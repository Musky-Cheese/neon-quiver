// Normal first wave with a held draw/release, then controlled high-load cases.
// Run with KEY_TRACE=1. Verify the cache at the boundary, not just net growth.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
 await p.keyboard.press('n');
 const stats=await p.evaluate(()=>{
  const N=NQ,R=N.renderer;
  const samples=[], keys=Object.fromEntries(['vertex','fragment'].map(k=>[k,new Set(R._pipelines.programs[k].keys())]));
  const late=new Set(), before=R.info.memory.programs;
  function sample(){
   N.renderOnce();samples.push(R.info.memory.programs);
   for(const k of Object.keys(keys))for(const s of R._pipelines.programs[k].keys())if(!keys[k].has(s))late.add(s);
  }
  for(let f=0;f<100;f++){
   if(f%24===0)N.bowStartDraw();
   if(f%24===14){const power=N.bowRelease();if(power)N.fireArrow(power)}
   N.run(4);sample();
  }
  const play={shots:N.GAME.shots,wave:N.GAME.wave,zombies:N.ZOMBIES.length};
  resetScene([0,30,0,-.04]);
  for(let i=0;i<36;i++)N.spawnZombie(i%4?'walker':'runner',(i%9-4)*1.62,7+Math.floor(i/9)*2.21,5);
  for(let f=0;f<25;f++){if(f%5===0)N.explode(f*.25-3,1,16,6);N.run(2);sample()}
  return {before,peak:Math.max(...samples),last:samples.at(-1),late:late.size,frames:samples.length,play};
 });
 save('check',stats);console.log('first wave',stats);
 await require('./overcharge-trace.cjs').run(p,save);
 if(process.env.FRAMES)await require('./overcharge-views.cjs')(p,save);
 assert.equal(stats.before,stats.peak);assert.equal(stats.late,0);
 assert(stats.play.wave===1&&stats.play.zombies>0&&stats.play.shots>0);
};
