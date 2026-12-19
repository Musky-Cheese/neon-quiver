// Run from the repository with test/rebirth.cjs <out> webgpu test test/counterplay.cjs
// Synthetic setups, production navigation, shot collisions, animations and input.
const fs=require('node:fs'),path=require('node:path');
module.exports=async(page,save)=>{
  const frame=async(name)=>{
    if(!process.env.COUNTER_FRAMES)return;
    await page.evaluate(()=>{for(let i=0;i<8;i++)NQ.renderOnce()});
    await page.screenshot({path:path.join(process.argv[2],name+'.jpg'),quality:96});
  };
  await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME;
    window.results={checks:[],cases:[]};
    window.check=(pass,label,value='')=>{
      if(!pass)throw Error(label+' '+JSON.stringify(value));
      results.checks.push(label);
    };
    window.setup=()=>{
      n.INPUT.keys={};n.INPUT.mouseDown=false;n.play();
      resetScene([0,30,0,-.08]);n.navUpdate(p.x,p.z);
      Object.assign(g,{wave:5,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      n.OBJ.armed=false;
    };
    window.rush=(behind=false)=>{
      setup();
      if(behind)p.yaw=Math.PI;
      const z=n.spawnZombie('runner',0,23,6);
      Object.assign(z,{yaw:0,flank:0,lane:0,speed:5,los:true,losT:2});
      z.hunt.style='';z.hunt.hold=.5;
      for(let i=0;i<200&&!z.moveName;i++)n.run(1);
      check(z.moveName==='drive','runner commits',z.moveName);
      return z;
    };
    window.warden=()=>{
      setup();
      const z=g.boss=n.spawnZombie('boss',0,24,5);
      Object.assign(z,{state:'walk',y:0,vy:0,yaw:0,slamCd:0,summonCd:200,los:true,losT:2});
      n.run(1);
      check(z.slamMark&&z.slamMark.parts.length>18&&z.state==='slam','visible slam tell',z.state);
      return z;
    };
    for(const dodge of [false,true]){
      const z=rush();
      const start=[z.x,z.z,z.yaw];
      if(dodge)p.x+=2.5;
      for(let i=0;i<90&&z.moveName;i++){
        n.run(1);
        if(z.moveName&&Math.abs(z.yaw-start[2])>.0005)throw Error('charge retargeted');
      }
      results.cases.push({dodge,balance:z.balance,step:z.stepDistance,travel:Math.hypot(z.x-start[0],z.z-start[1]),hp:p.hp,cause:p.lastHit?.cause});
      if(dodge){
        check(p.hp===100&&z.balance>.39&&!z.tok&&z.tokCd>z.balance,'recovery after dodge',results.cases);
        check(z.overreach===1&&results.cases.at(-1).travel>z.stepDistance+.19,'extra braking step',results.cases);
        n.run(36);
        check(!z.balance&&z.state==='walk','regain balance',z.balance);
      }else check(!z.balance&&p.hp<100&&p.lastHit?.cause==='Runner charge','landed charge',results.cases);
    }
    setup();
    const slow=n.spawnZombie('walker',0,19,3),runner=n.spawnZombie('runner',0,17.3,4);
    for(const a of [slow,runner])Object.assign(a,{yaw:0,flank:0,lane:0,los:true,losT:2});
    slow.speed=.92;runner.speed=5.1;runner.hunt.scan=0;runner.hunt.style='';
    let banked=0,lateral=0;
    for(let i=0;i<50;i++){n.run(1);banked=Math.max(banked,Math.abs(runner.hunt.bankStep));lateral=Math.max(lateral,Math.abs(runner.x))}
    check(banked>.18&&lateral>.24,'slower teammate passed',{banked,lateral});
    rush(true);n.run(15);
  });
  await frame('offscreen');
  await page.evaluate(()=>{
    const n=NQ,g=n.GAME,p=n.PLAYER;
    for(const jump of [true,false]){
      const b=warden(),mark=[b.slamMark.x,b.slamMark.z];
      n.run(38);if(jump){n.INPUT.keys.Space=true;n.run(1);n.INPUT.keys.Space=false}else n.run(1);
      n.run(19);
      check(p.hp===100&&!b.hitDone,'no early slam');
      n.run(1);
      check(b.hitDone&&(jump?p.hp===100&&p.y>.9:p.hp<100&&p.lastHit.cause==='Warden slam'),jump?'space dodges shockwave':'slam hurts once',[p.y,p.hp,b.atkT]);
      const hp=p.hp;n.run(34);check(p.hp===hp,'no repeat damage');
    }
    const b=warden(),x=b.slamMark.x,z=b.slamMark.z;p.x=1.52;n.run(33);
    check(b.slamMark.x===x&&b.slamMark.z===z,'locked slam target');
    p.x=0;
  });
  await frame('slam');
  await page.evaluate(()=>NQ.run(19));await frame('slam-end');
  await page.evaluate(()=>{
    const n=NQ,g=n.GAME,p=n.PLAYER,nav=n.NAV;
    setup();g.wave=0;g.startWave();
    check(!g.front&&g.toSpawn===15,'first wave unchanged');
    g.startWave();const first=g.front.type;g.startWave();
    check(g.front.type!==first,'avoid consecutive formations');
    g.wave=4;g.startWave();check(!g.front,'boss schedule preserved');
    const groups=[];
    for(const [x,z] of [[0,30],[0,14],[80,1],[208,0],[-91,65],[0,196],[-16,233.3],[168,116]]){
      setup();resetScene([x,z,0]);n.navUpdate(x,z);g.wave=2;
      for(const type of [0,1,2]){
        g.front={type,n:0,side:1,angle:0};
        n.clear();const cells=new Set();let rearNear=0,maxD=0,minD=1e4;
        for(let i=0;i<16;i++){
          g.spawnOne();const a=n.ZOMBIES.at(-1);
          const k=n.navIdx(a.x,a.z),d=nav.dist[k]*nav.cell/10,range=Math.hypot(a.x-p.x,a.z-p.z);
          if(k<0||nav.block[k]||!Number.isFinite(d)||d>47||range<19)
            throw Error('bad approach '+JSON.stringify({x,z,type,k,d,range,point:[a.x,a.z]}));
          if((a.z-p.z)/range>.69&&range<27)rearNear++;
          cells.add(k);maxD=Math.max(d,maxD);minD=Math.min(d,minD);
        }
        if(rearNear||cells.size<11)throw Error('repeated or unfair approach '+JSON.stringify({x,z,rearNear,size:cells.size}));
        groups.push({x,z,type,entrances:cells.size,maxD,minD});
      }
    }
    results.formations=groups;
    setup();g.wave=14;g.toSpawn=100;
    for(let i=0;i<g.maxAlive()-1;i++)n.spawnZombie('walker',0,15,14);
    const random=Math.random;n.MUT.cur='frenzy';
    try{Math.random=()=>.01;g.spawnOne()}finally{Math.random=random;n.MUT.cur=null}
    check(g.aliveCount()===g.maxAlive(),'runner pack respects population cap',g.aliveCount());
    setup();
    n.LOADOUT.levels={piercer:3,quick:3};n.LOADOUT.equipped=['piercer'];
    n.bow('ready',0,3);p.ammo[3]=8;
    for(const z of [18,20,22])Object.assign(n.spawnZombie('brute',0,z,5),{yaw:0,stun:8});
    n.INPUT.mouseDown=true;n.bowStartDraw();n.run(62);p.pitch=-.042;p.swayX=p.swayY=0;
    dispatchEvent(new MouseEvent('mouseup',{button:0}));n.run(15);
    results.through={shots:g.shots,hits:g.hits,onTarget:g.onTarget,rate:n.BOW.quick?.rate};
    check(g.shots===1&&g.onTarget===1&&g.hits>=2,'one release through multiple targets',results.through);
    check(Math.abs(n.BOW.quick.rate-1/.7)<1e-6,'one Quick Nock proc',results.through);
    p.hp=5;p.hurt(24,0,10,'Warden slam');n.run(100);
  });
  await page.waitForSelector('#goCause:not([hidden])',{state:'visible',timeout:8000});
  await frame('overrun');
  const report=await page.evaluate(()=>{
    check(document.querySelector('#goSource').textContent.includes('WARDEN SLAM'),'cause of death');
    check(document.querySelector('#goCounter').textContent.includes('Jump'),'counterplay hint');
    check(document.querySelector('#goStats').textContent.includes('100%'),'per-shot accuracy');
    return results;
  });
  save('counterplay',report);
  console.log(report.checks.length+' checks, '+report.formations.length+' routes x16 infected',report.cases,report.through);
};
