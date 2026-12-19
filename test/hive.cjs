// node test/rebirth.cjs ../hive webgpu test test/hive.cjs
// Real swept arrows inside and outside the pulse, all five ports, every
// ammunition type, blast and Cryo interaction, routing and spawn limits.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
 const r=await p.evaluate(()=>{
  const n=NQ,G=n.GAME,P=n.PLAYER;
  const checks=[],failed=[],hits=[],sites=[];
  const check=(ok,k,...extra)=>(ok?checks:failed).push(ok?k:[k,...extra]);
  const ports=[[0,1.244],[1.17,1.145],[2.48,1.387],[3.68,1.135],[5.03,1.327]];
  function start(i=0,spawnT=2,d=6){
    n.play();const [a,h]=ports[i],x=d*Math.sin(a),z=25+d*Math.cos(a);
    resetScene([x,z,a,Math.atan2(h-1.63+.055,d-1.047)]);
    n.navUpdate(P.x,P.z);G.intermission=false;G.wave=4;G.toSpawn=1;G.spawnT=1e5;
    n.objStart('nest');const o=n.OBJ.cur;
    Object.assign(o,{x:0,z:25,y:1.1,base:0,spawnT,t:4.35,flare:spawnT<2.19?1:0});
    n.pose({...home,eyeH:1.63,swayX:0,swayY:0});
    return o;
  }
  function fire(type=0,power=1){
    if(type)P.ammo[type]=8;
    n.bow('drawing',power,type);n.fireArrow(n.bowRelease());n.run(12);
  }
  for(let i=0;i<5;i++){
    for(const [clock,power,crit] of [[1.22,1,true],[1.22,.98,false],[4.5,1,false]]){
      const o=start(i,clock);fire(0,power);
      const delta=o.maxHp-o.hp;
      hits.push([i,power,clock,delta,o.prevented]);
      check(G.shots===1&&G.onTarget===1&&G.hits===1,'One direct hit',hits.at(-1));
      check(Math.abs(delta-52*(.3+.7*power)*(crit?3:1))<.0001,'Charge and pulse agree',hits.at(-1));
      check(o.prevented===(crit?1:0),'Correct cycle',hits.at(-1));
      n.run(76);
      check(n.ZOMBIES.length===(clock>2||crit?0:2),'Pair suppressed only by the timed hit',i,o.spawnT,n.ZOMBIES.length);
    }
  }
  for(const type of [2,3,4,6,7,8]){
    const o=start(0,1.42,7);fire(type);
    check(G.shots===1&&G.onTarget===1&&o.prevented===1,'One cancel per '+type,G.hits,o.prevented);
    check(o.hp<o.maxHp,'Special reaches the nest '+type);
  }
  let o=start(0,5.2);fire(4);
  check(o.chill>2&&o.prevented===0&&o.flare>.4,'Cryo opens early',o.chill,o.flare);
  const before=o.spawnT;
  n.run(66);check(o.spawnT===before,'Clock stopped');
  n.pose({...home,eyeH:1.63,swayX:0,swayY:0});fire();
  check(!o.chill&&o.prevented===1&&o.spawnT>6,'Cryo follow-up',o.chill,o.spawnT);
  o=start(0,1.42);o.hp=110;fire();
  check(n.OBJ.cur===null&&G.scrap===74&&n.PICKUPS.length===3,'Single reward',G.scrap,n.PICKUPS.length);
  o=start(0,.01);
  for(let i=0;i<G.maxAlive()-1;i++)n.spawnZombie('walker',1,35+i,1);
  n.step(1/60);
  check(G.aliveCount()===G.maxAlive(),'Population limit',G.aliveCount());
  o=start(0,6.8,4);
  n.INPUT.keys.KeyW=true;n.run(61);n.INPUT.keys.KeyW=false;
  check(Math.hypot(P.x-o.x,P.z-o.z)>=1.636,'Cannot walk into root',P.x,P.z);
  o=start(0,80,6);
  const pursuer=n.spawnZombie('runner',0,20,2);let nearest=88;
  for(let j=0;j<520&&P.hp===P.maxHp;j++){
    n.step(1/60);nearest=Math.min(nearest,Math.hypot(pursuer.x-o.x,pursuer.z-o.z));
  }
  check(nearest>1.48&&P.hp<P.maxHp,'Routes around nest',nearest,pursuer.x,pursuer.z,P.hp);
  for(const [x,z] of [[0,14],[1,70],[-103,103],[0,199],[83,-11],[132,-68],[-61,-131],[218,21]]){
    for(let j=0;j<4;j++){
      n.play();resetScene([x,z,0]);n.navUpdate(x,z);G.intermission=false;G.wave=4;
      const start=performance.now();n.objStart('nest');o=n.OBJ.cur;
      const ms=performance.now()-start,k=n.navIdx(o.x,o.z);
      sites.push([x,z,o.x,o.z,o.base,ms]);
      check(k>=0&&!n.NAV.block[k]&&n.NAV.dist[k]<65535,'Site reachable',sites.at(-1));
      o.spawnT=.01;G.toSpawn=0;n.run(1);
      check(n.ZOMBIES.length===2&&n.ZOMBIES.every(z=>!n.NAV.block[n.navIdx(z.x,z.z)]),'Two legal emergence positions',sites.at(-1),n.ZOMBIES.length);
    }
  }
  return {api:n.backend(),checks,failed,hits,sites};
 });
 save('hive',r);
 console.log(r.api,r.checks.length,'hive checks',Math.max(...r.sites.map(a=>a.at(-1))).toFixed(2),'ms site selection peak',r.failed.slice(0,8));
 assert.deepEqual(r.failed,[]);
};
