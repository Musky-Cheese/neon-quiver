// node test/rebirth.cjs ../blast webgpu test test/core-blast.cjs
// Simulate close, covered and exposed Warden kills. Waiting for the core
// must never strand the wave or cause an unavoidable post-clear death.
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async (page,save)=>{
  await page.evaluate(()=>{
    const N=NQ,P=N.PLAYER,G=N.GAME;
    window.coreCases=[];
    window.expectCore=(ok,name,stats)=>{
      if(!ok)throw Error(name+' '+JSON.stringify(stats));
      coreCases.push(name);
    };
    window.triggerCore=(d=2.7,cover=false)=>{
      N.INPUT.keys={};N.INPUT.mouseDown=false;N.play();
      const b=N.GLASS_BAYS[0];
      const at=n=>[b.x+b.s*n,b.z+b.c*n,Math.atan2(b.s,b.c),-.3];
      resetScene(cover?at(1.2):[0,24+d,0,-.27]);
      const [x,z]=cover?at(-1.28):[0,24];
      N.HUDVIS.on=true;
      G.wave=4;G.startWave();
      Object.assign(G,{bossPending:0,bossCount:1,intermission:false,clearedShown:false,clearT:0,toSpawn:0,bannerT:0});
      N.OBJ.armed=false;P.hp=P.maxHp;
      const boss=G.boss=N.spawnZombie('boss',x,z,5);
      Object.assign(boss,{state:'walk',yaw:0,y:0,vy:0,speed:0,slamCd:10,summonCd:200});
      N.run(2);
      N.dmgTest(boss,1e6,'core',boss.core,[0,0,-1]);
      const core=G.breach;
      expectCore(core&&boss.dead&&!G.boss&&core.t===0&&G.kills===1,'Immediate kill credit and delayed blast');
      expectCore(P.hp===P.maxHp&&!N.PICKUPS.length,'No damage or pickups during kill');
      expectCore(core.unsafe===(!cover&&d<3.2),'Danger check',[d,cover,core.unsafe,core.x,core.z,P.x,P.z]);
      return core;
    };
    const c=triggerCore();
    N.run(32);
    expectCore(c.unsafe&&c.title==='MOVE OUT'&&c.parts.length>=30,'Amber ring cue',c.parts.length);
    for(let i=0;i<8;i++)N.renderOnce();
    expectCore(document.getElementById('remain').textContent==='CORE UNSTABLE','Countdown while last enemy is down');
  });
  await page.screenshot({path:path.join(process.argv[2],'breach.png')});
  const results=await page.evaluate(()=>{
    const N=NQ,G=N.GAME,P=N.PLAYER;
    const time=G.breach.t;
    G.pause();N.run(210);
    expectCore(G.state==='paused'&&time===G.breach.t&&P.hp===100,'Pause freezes core');
    G.resume();N.run(59);
    expectCore(G.breach?.beat===5&&P.hp===100&&!G.intermission&&!N.PICKUPS.length,'Full fuse and no early intermission');
    N.run(3);
    expectCore(!G.breach&&P.hp===92&&P.lastHit?.cause==='Warden blast','Close hit once',[P.hp,P.lastHit]);
    expectCore(N.PICKUPS.length===6&&!G.intermission,'Loot at detonation');
    N.run(27);
    expectCore(G.intermission&&G.clearedShown&&G.state==='playing','Clear allowed after blast');
    for(const d of [1.1,2.79,3.19]){
      triggerCore(d);N.run(24);N.INPUT.keys.KeyS=true;N.run(57);N.INPUT.keys.KeyS=false;
      expectCore(!G.breach?.unsafe&&P.z-24>3.2,'Back away within warning',[d,P.z]);
      N.run(24);expectCore(P.hp===100,'Unharmed after retreat');
    }
    triggerCore(3.21);N.run(97);expectCore(P.hp===100,'Outside radius');
    triggerCore(2.48,true);N.run(95);
    expectCore(!G.breach&&P.hp===100,'Cover stopped blast');
    triggerCore(6.5);
    const walker=N.spawnZombie('walker',0,26,1);
    walker.speed=0;walker.atkCd=3;
    N.run(96);
    expectCore(walker.dead&&P.hp===100&&G.kills===2,'Nested kill credited normally');
    triggerCore();P.hp=4;N.run(102);
    expectCore(G.state==='over'&&P.dead&&!G.intermission&&!G.breach&&P.lastHit?.cause==='Warden blast','Single death with cause');
    triggerCore();N.run(21);N.play();N.run(115);
    expectCore(!G.breach&&P.hp===100&&G.wave===0&&!N.PICKUPS.length,'Restart clears fuse');
    triggerCore();N.run(25);G.pause();document.getElementById('quitBtn').click();
    expectCore(G.state==='title'&&!G.breach,'Quit clears fuse');
    return coreCases;
  });
  assert.ok(results.length>=40);save('core',results);
  console.log('Warden checks',results.length);
};
