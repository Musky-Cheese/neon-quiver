// Vertical hits cannot use only the entry root of an infinite cylinder.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const log=await page.evaluate(()=>{
    const n=NQ,results=[],fails=[],bodies=n.WORLD.circles.filter(c=>c.stool||c.x===0&&c.z===0&&c.r===.8);
    const test=(c,offset,tag)=>{
      n.play();resetScene([c.x,c.z,0,0,c.h+.41]);
      n.pose({...home,z:c.z+offset,eyeH:1.58,sink:0,pitch:-Math.atan2(1.99,offset),swayX:0,swayY:0});
      n.fire(0,1);
      const a=n.PROJ.at(-1);n.run(3);
      const reported=a.y+a.dir[1]*.05,error=reported-c.h;
      const entry={tag,x:c.x,z:c.z,h:c.h,offset,error,stuck:a.stuck,contact:a.contact?.y};
      results.push(entry);
      if(!a.stuck||Math.abs(error)>.001)fails.push(entry);
    };
    for(const c of bodies){
      test(c,0,c.stool?'stool':'projector');
      test(c,.21,c.stool?'stool':'projector');
    }
    for(const t of n.WORLD.tanks)test(t.circle,0,'tank');
    const t=n.WORLD.tanks[0];
    n.play();resetScene([t.x,t.z+2.91,Math.PI]);
    n.pose({...home,hp:100});
    n.explode(t.x,t.h+.06,t.z,2,true);
    const lit=t.fuse>0;
    n.run(35);
    return {results,fails,lit,damage:100-n.PLAYER.hp};
  });
  save('round-tops',log);
  console.log('Top hits',log.results.length,'failed',log.fails.length,'top blast',log.lit,'damage',log.damage,log.fails.slice(0,2));
  assert.ok(log.results.length>=50&&log.lit&&log.damage>0);
  assert.equal(log.fails.length,0);
};
