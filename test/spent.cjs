// node test/rebirth.cjs ../spent webgpu test test/spent.cjs
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
 const report=await p.evaluate(()=>{
  const n=NQ,G=n.GAME,P=n.PLAYER;
  const checks=[],failed=[];
  const check=(v,name,...detail)=>(v?checks:failed).push(v?name:[name,...detail]);
  const prep=()=>{
    n.play();resetScene([0,29,0,-.015]);
    n.pose({...home,eyeH:1.63,swayX:0,swayY:0});
  };
  const kill=()=>{
    const a=n.spawnZombie('runner',0,22,1);
    a.stun=1;n.run(2);
    const point=a.head;
    n.pose({yaw:Math.atan2(-point[0],29-point[2]),
      pitch:Math.atan2(point[1]+.066-P.eyeH,29-point[2]),swayX:0,swayY:0});
    n.bow('drawing',1,0);n.fireArrow(n.bowRelease());
    const tok=n.RECQ.at(-1);n.run(12);
    check(a.dead&&a.quiver===1&&a.toks?.[0]===tok&&tok.z===a&&!tok.proj&&!tok.done,'Carried token',a.hp,a.quiver);
    n.PICKUPS.length=0;
    return [a,tok];
  };
  prep();
  let [a,t]=kill();
  n.run(870);
  const shot=t.proj;
  check(shot?.drop?.spent&&!a.quiver&&t.z===null&&shot.tok===t&&!t.done,'Transferred on retirement',a.dieT);
  check(shot&&shot.y>.01&&shot.y<.13&&Math.abs(Math.hypot(...shot.dir)-1)<.0001,'Surface contact',shot?.y);
  const seen=a.rig?.poseN;
  n.run(210);
  check(n.ZOMBIES.includes(a)&&a.y===a.floor&&a.rig.poseN===seen,'Dry ground and sleeping skeleton',a.y,a.floor);
  n.pose({...home,yaw:Math.PI});n.run(2);
  check(!n.ZOMBIES.includes(a)&&!a.rig,'Retired out of sight');
  n.run(438);
  check(!n.ZOMBIES.includes(a)&&n.PROJ.includes(shot)&&P.ammo[0]===19,'Survives corpse expiry');
  n.pose({x:shot.x,z:shot.z});n.run(3);
  check(t.done&&P.ammo[0]===20&&!n.PROJ.includes(shot),'Single transfer');
  P.ammo[0]=14;n.run(680);check(P.ammo[0]===14,'No duplicates');
  prep();[a,t]=kill();
  n.pose({x:a.x,y:3.3,z:a.z,grounded:false});n.run(1);
  check(!t.done&&P.ammo[0]===19,'Different elevation');
  n.pose({...home});n.run(12);
  n.pose({x:a.x,z:a.z});n.run(1);
  check(t.done&&P.ammo[0]===20,'Ordinary in-place recovery');
  prep();[a,t]=kill();
  n.run(170);
  for(let j=0;j<26;j++){
    const actor=n.spawnZombie('walker',2,28,1);actor.dead=true;actor.state='dying';actor.dieT=.63;
  }
  n.run(1);
  check(!n.ZOMBIES.includes(a)&&!t.done&&!!t.proj?.drop?.spent,'Early retirement',a.dieT);
  prep();
  G.scrap=10000;G.openShop();n.armoryPick('recovery');
  for(let i=0;i<4;i++)n.armoryBuy();
  G.closeShop();
  [a,t]=kill();
  n.run(627);
  check(t.done&&!a.quiver&&P.ammo[0]===20,'Highest recovery tier',a.quiver,P.ammo[0]);
  n.run(305);
  check(!n.PROJ.length&&t.done&&!a.quiver,'No arrow left behind');
  for(const b of n.GLASS_BAYS){
    n.play();resetScene([b.x+b.s*1.62,b.z+b.c*1.62,Math.atan2(b.s,b.c),0]);
    n.pose({...home,recoverR:4,eyeH:1.63,swayX:0,swayY:0});
    n.bow('drawing',.35,0);n.fireArrow(n.bowRelease());
    const t=n.RECQ.at(-1);
    n.run(8);
    check(t.proj?.drop?.bay===b,'Hit weakly',b.id);
    n.pose({x:b.x-b.s*1.08,z:b.z-b.c*1.08});
    n.run(78);
    check(!t.done&&P.ammo[0]===19,'No magnet through unbroken glass',b.id);
    n.pose({...home});n.run(5);
    check(t.done&&P.ammo[0]===20,'Recovered on near side',b.id);
  }
  prep();
  const tail=n.spawnZombie('walker',0,49,1);
  tail.speed=1.18;G.intermission=false;G.wave=1;G.toSpawn=0;G.lastKillAt=G.playT-7;
  n.run(61);
  const fast=tail.sp;
  check(G.finishPursuit&&fast>2,'Last to arrive',fast,tail.mode);
  n.pose({x:tail.x,z:tail.z-11});n.run(60);
  check(tail.sp<1.66,'Normal speed at 11 m',tail.sp);
  return {api:n.backend(),checks,failed,fast};
 });
 save('spent',report);
 console.log(report.api,report.checks.length,'retrieval / pursuit checks',report.failed.slice(0,6));
 assert.deepEqual(report.failed,[]);
};
