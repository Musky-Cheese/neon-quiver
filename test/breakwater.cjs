// Q=2 LOOK=noir node test/rebirth.cjs ../pair webgpu test test/breakwater.cjs
// Seed the opening wave and isolate the two reserved spawns. The timed
// shots run the bow state machine, projectile collision and actual damage.
// Counter tests below inject a wound or kill to separate AI decisions.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,g=n.GAME,p=n.PLAYER,b=n.BOW,i=n.INPUT,s=n.SETTINGS;
    const rnd=Math.random,difficulty=s.difficulty,keys=i.keys,mouse=i.mouseDown;
    const rows=[],responses=[],waves=[];
    const modes=['assisted','standard','veteran'];
    n.noLoop(true);
    function start(hz,choice,wave=1,seed=4578,site=[0,14,0,.02]){
      i.keys={};i.mouseDown=false;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      s.difficulty=choice;
      n.play();resetScene(site);
      Object.assign(g,{wave:wave-1,playT:0,time:12});
      n.navUpdate(p.x,p.z);
      // Include guaranteed alerts and ordinary offers after wave 15.
      if(wave>=18)seed=(wave-18)*80;
      g.startWave();
      const total=g.toSpawn,alert=!!n.MUT.cur,offer=g.offerEscort;
      g.spawnT=0;n.step(1/hz);
      const pair=n.ZOMBIES.find(z=>z.escort)?.escort;
      const count=g.aliveCount()+g.toSpawn;
      // Keep spawning out of the test without changing pursuit or the clock.
      g.spawnT=999;
      return {total,count,offer,alert,pair};
    }
    const range=z=>Math.hypot(z.x-p.x,z.z-p.z);
    function aim(z){
      const [x,y,w]=z.head,d=range(z),flight=d/104;
      const dx=p.x-x-(z.mvx||0)*flight,dz=p.z-w-(z.mvz||0)*flight;
      n.pose({yaw:Math.atan2(dx,dz)-p.swayX,
        pitch:Math.atan2(y-p.y-p.eyeH+.039+4.88*flight*flight,Math.hypot(dx,dz))-p.swayY});
    }
    function fire(z){
      aim(z);i.mouseDown=false;
      n.fireArrow(n.bowRelease());
    }
    try{
      for(const rate of [24,60,144])for(const choice of modes){
        const dt=1/rate,{pair,count,total}=start(rate,choice);
        const row={rate,choice,count,total};rows.push(row);
        if(!pair)continue;
        const {wing,cover}=pair;
        row.lamp=cover.lamp&&!wing.lamp;
        row.entry=[cover.x,cover.z,wing.x,wing.z];
        row.vent=0;row.quiet=0;row.drift=0;
        row.maxBank=0;row.overlap=0;row.observed=false;row.maxJump=0;
        row.lowestClearance=Infinity;row.earliestAttack=Infinity;
        let last=null,arrow=null;
        for(let k=0;k<rate*16;k++){
          if(g.shots<2&&b.state==='ready'){
            i.mouseDown=true;n.bowStartDraw();
          }
          if(b.state==='drawing'&&!cover.dead){
            aim(cover);
            // Initial acquisition range only. Track the stagger through
            // the small rearward displacement from the first hit.
            if(b.draw===1&&(row.hitAt||cover.los&&range(cover)<14.8)){
              if(row.hitAt){
                row.rangeAtRelease=range(cover);
                row.head=cover.head.slice();
                row.visible=cover.los;
              }
              fire(cover);arrow=n.PROJ.at(-1);
            }
          }
          n.step(dt);
          if(cover.helmetGone&&!row.hitAt){
            row.hitAt=g.playT;row.first=cover.maxHp-cover.hp;
            row.window=cover.braceEnd-g.playT;row.launch=range(cover);
            row.parts=n.DEBRIS.filter(a=>a.shell).length;
          }
          if(g.playT<cover.braceEnd&&cover.moveName)row.overlap++;
          if(row.hitAt&&!cover.dead){
            const now=cover.head;
            const t=g.playT-row.hitAt;
            if(t<.48)row.vent=Math.max(row.vent,cover.rig.valve);
            if(t>1&&t<1.29)row.quiet=Math.max(row.quiet,cover.rig.valve);
            const src=cover.rig.vent;
            if(src&&cover.rig.valve>.7)row.drift=Math.max(row.drift,Math.hypot(...now.map((x,j)=>x-src[j])));
            if(last)row.maxJump=Math.max(row.maxJump,Math.hypot(...now.map((x,j)=>x-last[j])));
            last=now.slice();
            if(g.playT-row.hitAt>.19){
              const B=cover.rig.B;
              for(const k of ['L','R']){
                const e=B['elbow'+k].matrixWorld.elements,t=B.spine.matrixWorld.elements;
                row.lowestClearance=Math.min(row.lowestClearance,Math.hypot(e[12]-t[12],e[14]-t[14]));
              }
            }
          }
          if(pair.cried&&!row.observed){row.cue=g.playT;row.observed=true}
          if(wing.moveName)row.earliestAttack=Math.min(row.earliestAttack,g.playT);
          row.maxBank=Math.max(row.maxBank,Math.abs(pair.bank));
          if(g.hits>=2){
            row.follow=g.playT-row.hitAt;row.second=cover.maxHp-cover.hp-row.first;
            row.kill=cover.dead;row.hp=p.hp;
            break;
          }
          if(g.shots===2&&b.state==='ready'){
            row.impact=[arrow?.x,arrow?.y,arrow?.z,arrow?.stuck];
            break;
          }
        }
        row.shots=g.shots;row.hits=g.hits;
        if(!Number.isFinite(row.earliestAttack))row.earliestAttack=null;
        const atEnd=p.hp;
        p.hurt(20,1,0);row.incoming=atEnd-p.hp;
      }
      for(const action of ['wait','wing','legs','late','signal']){
        const van=n.rescueBars[0];
        const {cover,wing}=start(60,'standard',1,4578,
          action==='signal'?[van.x,van.z+12,0,.02]:undefined).pair;
        const pair=cover.escort;
        const a={action};responses.push(a);
        if(action!=='signal')while((!cover.los||!wing.los||range(cover)>14.8)&&g.playT<12)n.step(1/60);
        const hurt=(z,d,part,point)=>n.dmgTest(z,d,part,point,[0,0,-1]);
        if(action==='wing')hurt(wing,wing.maxHp+1,'body',wing.b);
        if(action==='legs')hurt(wing,wing.maxHp*.43,'legs',wing.hipL);
        if(action==='signal'){
          // Draw the escort away with an actual rooftop hit. Breaking
          // the helmet afterwards must not override the active siren.
          n.run(105);
          const d=Math.hypot(van.x-p.x,van.z-p.z);
          n.pose({yaw:Math.atan2(p.x-van.x,p.z-van.z),
            pitch:Math.atan((n.ALARM.y-p.eyeH-p.y+.04+.00048*d*d)/d)});
          p.swayX=p.swayY=0;n.fire(0);n.run(14);
          a.alerted=wing.signal===van&&van.active>6;
        }
        if(action!=='wait')hurt(cover,135.2,'head',cover.head);
        if(action==='late'){
          hurt(wing,100,'body',wing.b);
          n.run(159);
          a.expired=cover.braceEnd<g.playT;
          aim(cover);n.bow('drawing',1,0);fire(cover);
          n.run(21);a.after=cover.maxHp-cover.hp-135.2;
        }else n.run(action==='wait'?435:30);
        Object.assign(a,{dead:wing.dead,crawl:wing.crawl,linked:!!wing.escort,
          call:!!pair.cried,breakAt:pair.breakAt,helmet:!!cover.helmetGone,diverted:wing.signal===van});
      }
      for(const wave of [1,2,3,4,5,6,9,10,12,15,18,21,24,27,30]){
        const seed=wave<18?4578+wave:127*wave;
        const {total,count,offer,pair,alert}=start(60,'standard',wave,seed);
        waves.push({wave,total,count,offer,alert,spawned:!!pair});
      }
    }finally{
      Math.random=rnd;s.difficulty=difficulty;i.keys=keys;i.mouseDown=mouse;
      n.play();resetScene([0,14,0,.02]);
    }
    return {rows,responses,waves};
  });
  save('breakwater',data);
  for(const r of data.rows){
    const note=JSON.stringify(r);
    assert.equal(r.total,15,note);assert.equal(r.count,r.total,note);
    assert.ok(r.lamp&&r.observed&&r.maxBank>.21&&r.shots===2&&r.hits===2&&r.kill,note);
    assert.ok(r.vent>.85&&r.quiet===0&&r.drift>.1&&r.drift<.42,note);
    assert.equal(r.parts,1,note);assert.equal(r.overlap,0,note);
    assert.ok(r.lowestClearance>.3&&r.maxJump<.32,note);
    assert.ok(Math.abs(r.first-135.2)<.01&&Math.abs(r.second/r.first-1.35)<.001,note);
    assert.ok(r.follow>1.55&&r.follow<r.window&&r.hp===100,note);
    assert.equal(r.incoming,{assisted:15,standard:20,veteran:25}[r.choice],note);
  }
  const [wait,wing,legs,late,signal]=data.responses;
  assert.ok(wait.call&&!wait.helmet);
  assert.ok(wing.dead&&!wing.call&&!wing.linked&&wing.helmet);
  assert.ok(legs.crawl&&!legs.call&&!legs.linked&&legs.helmet);
  assert.ok(late.expired&&Math.abs(late.after-182.52)<.01);
  assert.ok(signal.alerted&&signal.diverted&&signal.helmet&&!signal.linked&&!signal.call,JSON.stringify(signal));
  assert.ok(data.waves.some(w=>w.alert&&w.wave%3===0),'Include a sector alert on a formation wave');
  for(const w of data.waves){
    assert.equal(w.total,w.count,JSON.stringify(w));
    assert.equal(w.offer,!w.alert&&w.wave%5!==0&&(w.wave===1||w.wave%3===0),JSON.stringify(w));
    assert.equal(w.spawned,w.offer,JSON.stringify(w));
  }
  console.log('Breakwater',data.rows.length,'shot sequences,',data.responses.length,'counters,',data.waves.length,'waves');
};
