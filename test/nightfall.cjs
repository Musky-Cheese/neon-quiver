// node test/rebirth.cjs build/nightfall webgpu test test/nightfall.cjs
const fs=require('node:fs'), path=require('node:path');
module.exports=async(p,save)=>{
 const out=process.argv[2],checks={};
 const snapScene=async name=>{
   const data=await p.evaluate(()=>{for(let j=0;j<6;j++)NQ.renderOnce();return snap()});
   fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(data,'base64'));
 };
 await p.evaluate(()=>{NQ.play();resetScene([0,30,0,-.14]);NQ.run(3)});
 await p.keyboard.press('f');
 checks.torch=await p.evaluate(()=>NQ.DREAD.on);
 await p.keyboard.press('f');
 checks.off=await p.evaluate(()=>!NQ.DREAD.on);
 const hit=await p.evaluate(()=>{
   const N=NQ,z=N.spawnZombie('walker',0,25,4);
   z.speed=0;z.yaw=0;z.hp=500;N.run(7);N.shootAt(...z.b,0,.7);N.run(6);
   window.body=z;
   return {cuts:z.cuts?.length,stuck:z.stuck.length,damaged:z.hp<500};
 });
 checks.impact=hit.cuts===1&&hit.stuck===1&&hit.damaged;
 await snapScene('wound');
 const death=await p.evaluate(()=>{
   const N=NQ,z=window.body;
   N.killTest(z,'body',[.1,0,-1],z.b,.96,false);N.run(115);
   N.pose({...home,pitch:-.29});
   return {marks:N.decalCount(),pooled:z.pooled,contact:!!z.rag,finite:z.head.every(Number.isFinite),step:z.dieT};
 });
 checks.collapse=death.marks>0&&death.pooled&&death.finite&&death.contact;
 await snapScene('collapse');
 checks.wash=await p.evaluate(()=>{const N=NQ,d=N.DECALS.find(x=>x.grow);N.run(45);return d?.wash>0});
 await p.evaluate(()=>{resetScene([-104,93,Math.PI,-.1])});
 await snapScene('triage');
 await p.keyboard.press('f');
 await snapScene('beam');
 const vans=await p.evaluate(()=>NQ.WORLD.carSpots.filter((a,i)=>a.kind==='van'&&i%2));
 if(vans.length){
   await p.evaluate(s=>{const a=s.ry+.98;resetScene([s.x+6*Math.sin(a),s.z+6*Math.cos(a),a,-.085])},vans[0]);
   await snapScene('rescue');
 }
 await p.evaluate(()=>{resetScene([0,30,0,-.074]);const N=NQ;N.DREAD.next=0;N.WX.forced='downpour';N.WX.storm=.9;N.WX.flashT=.52;N.run(42)});
 checks.outage=await p.evaluate(()=>NQ.DREAD.outage.value.z>.5);
 await snapScene('storm');
 await p.evaluate(()=>NQ.run(200));
 checks.recovery=await p.evaluate(()=>NQ.DREAD.outage.value.z===0);
 save('nightfall',{hit,death,checks});console.log({hit,death,checks});
 if(Object.values(checks).includes(false))throw Error('Nightfall checks failed');
};
