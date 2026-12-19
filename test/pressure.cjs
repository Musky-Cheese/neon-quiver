// Staged explosions through real shopfront geometry and fuel storage.
// The initial pressure breaks the route, and a second burst is no longer shielded.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME;
    const failures=[],checks=[],tanks=[];
    function check(ok,label,...data){
      if(!ok)failures.push([label,...data]);
      else checks.push(label);
    }
    function position(b,d){return [b.x+b.s*d,b.z+b.c*d,Math.atan2(b.s,b.c)+(d<0?Math.PI:0),0]}
    function start(at){
      n.play();resetScene(at);n.pose({...home,hp:100});
      Object.assign(g,{wave:2,clearedShown:false,intermission:false,toSpawn:1,spawnT:1e5});
    }
    for(const b of n.GLASS_BAYS)for(const sign of [1,-1]){
      start(position(b,sign*1.17));
      const [x,z]=position(b,-sign*1.34);
      n.explode(x,1.17,z,6,true);
      check(p.hp===100,'First pressure blocked',b.id,sign,p.hp);
      check(b.broken&&b.box.y1===b.base&&b.cells.every(c=>!n.NAV.block[c.k]),'Passable after blast',b.id,sign);
      n.explode(x,1.17,z,6,true);
      check(p.hp===92,'Second pressure reaches player',b.id,sign,p.hp);
      start(position(b,sign*1.27));
      const [tx,tz]=position(b,-sign*1.19);
      const host=n.spawnZombie('walker',tx,tz,1);
      host.speed=0;host.atkCd=4;host.losT=5;host.los=false;
      n.run(1);
      const hp=host.hp;
      n.explode(p.x,1.312,p.z,4);
      check(host.hp===hp&&b.broken,'Infected shielded too',b.id,sign,host.hp);
      n.explode(p.x,1.312,p.z,4);
      check(host.hp<hp,'Infected exposed after shattering',b.id,sign,host.hp);
      start(position(b,-sign*1.48));
      n.explode(x,1.44,z,1.2);
      check(!b.broken,'Outside pressure front',b.id,sign);
      n.PLAYER.ammo[2]=2;
      n.bow('drawing',1,2);n.fire(2,n.bowRelease());n.run(12);
      check(b.broken&&!n.PROJ.length&&n.PLAYER.ammo[2]===1,'Direct blast arrow',b.id,sign);
    }
    start([0,30,0,-.03]);
    n.explode(0,1.29,28,6);
    check(p.hp===92,'Exposed in street',p.hp);
    start([118,94,0,0]);
    const t=n.WORLD.tanks[0];
    n.explode(t.x,1.65,t.z-2.1,2);
    check(t.fuse>0,'Ignition',t);
    n.run(99);
    for(const q of n.WORLD.tanks)tanks.push([q.x,q.z,q.alive,q.fuse]);
    check(!t.alive&&n.WORLD.tanks.filter(a=>!a.alive).length>=2,'Chain reaction',tanks);
    start([0,30,0,-.06]);
    n.MUT.cur='volatile';
    const a=n.spawnZombie('walker',0,27.75,5);
    n.run(1);g.toSpawn=0;n.dmgTest(a,1e6,'body',a.b,[0,0,-1]);n.run(37);
    check(!g.intermission&&n.MUT.pops.length===1,'No wave clear before volatile pop',n.MUT.pops.length);
    n.run(55);check(g.intermission&&!n.MUT.pops.length,'Volatile wave clears');
    return {count:checks.length,failures,tanks};
  });
  save('pressure',report);
  console.log(report.count,'pressure checks',report.failures.slice(0,8),report.tanks);
  assert.equal(report.failures.length,0);
};
