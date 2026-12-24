// Q=2 node test/rebirth.cjs ../second-moves webgpu test test/second-moves.cjs
// The second move of three breeds: a Runner's tackle, a Brute's lift and
// throw, a crawler's hands on an ankle, and the pack closing on prey that
// cannot get away. Stepped on the real clock without rendering.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,b=n.BOW,i=n.INPUT,kick=n.CAM_KICK;
    const T=n.TACKLE,H=n.HEAVE,C=n.CLUTCH,F=n.FLOOR,S=n.STRIKES,M=n.MELEE;
    const random=Math.random,keys=i.keys,mouse=i.mouseDown,choice=n.SETTINGS.difficulty;
    const rows=[],bad=[],check=(ok,caseId,name,info)=>{if(!ok)bad.push({caseId,name,info})};
    const stand={x:0,z:30,y:0,pitch:-.09,yaw:0,grounded:true,vmIn:1,hp:100,lastHurt:-99,
      captor:null,dead:false,vy:0,vx:0,vz:0,eyeH:1.62,crouch:0,drawTime:1,kx:0,kz:0,gore:0,
      floorD:0,floorT:0,thrown:null,fling:false,speedMult:1};
    function stage(difficulty='standard'){
      let seed=274279;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      n.SETTINGS.difficulty=difficulty;
      i.keys={};i.dx=i.dy=0;i.mouseDown=false;
      n.play();n.clear();n.DREAD.on=false;
      Object.assign(g,{time:11,playT:8,wave:4,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      Object.assign(b,{recurve:false,impact:null});
      n.pose(stand);n.navUpdate(p.x,p.z);n.OBJ.armed=false;
      n.run(4);n.pose(stand);
    }
    // The turn that picks the move is the whole part of the seed plus the
    // strikes made so far: every second one for a crawler, every third for a Brute.
    function attacker(kind,at,scale){
      const brute=kind==='heave'||kind==='maul',low=kind==='clutch'||kind==='hook';
      const type=brute?'brute':kind==='tackle'?'runner':'walker';
      const z=n.spawnZombie(type,0,at??(low?27:23),5);
      Object.assign(z,{outfit:type,yaw:0,los:true,losT:12,side:-1,lane:0,flank:0,
        scale:scale??(brute?1.55:1),speed:brute?1.72:type==='runner'?6.4:2.47,
        seed:kind==='heave'?2.334:kind==='clutch'?1.334:.334,atkN:0,atkCd:0});
      if(low){z.crawl=true;z.crawlT=2;z.speed=1.1}
      z.hunt.style='';z.hunt.hold=.6;
      return z;
    }
    const apart=z=>Math.hypot(z.x-p.x,z.z-p.z);
    // One committed strike. `act` runs before every step with the seconds since it committed.
    function play(name,kind,hz,opt={}){
      stage(opt.difficulty);
      const z=attacker(kind,opt.at,opt.scale);
      if(opt.draw){p.ammo[0]=9;n.bow('ready',0,0);i.mouseDown=true;n.bowStartDraw()}
      const hits=[],row={name,hz,move:'',hits,heldAt:-1,freeAt:-1,thrownAt:-1,landAt:-1,floorAt:-1,floorEnd:-1,
        downAt:-1,upAt:-1,yMax:0,eyeMin:9,pitchMin:9,far:0,stumble:0,bowAtFloor:'',crawled:0,rooted:0,floorJump:0,
        holdDist:0,landDist:0,cause:''};
      let hp=100,t0=-1,after=0,floor0=null,grab0=null,last=0;
      for(let j=0;j<hz*11;j++){
        if(opt.act)opt.act(z,row,t0<0?-1:(j-t0)/hz);
        n.step(1/hz);
        if(z.moveName&&t0<0){t0=j;row.move=z.moveName;row.commit=apart(z)}
        if(t0<0)continue;
        if(!z.moveName)z.atkCd=99;
        const now=(j-t0)/hz,d=apart(z);
        if(p.hp<hp){hits.push({at:now,lost:hp-p.hp,cause:p.lastHit.cause});hp=p.hp;row.cause=p.lastHit.cause}
        if(p.captor===z){
          if(row.heldAt<0){row.heldAt=now;grab0=[p.x,p.z]}
          row.far=Math.max(row.far,d);
          if(hits.length<2)row.rooted=Math.hypot(p.x-grab0[0],p.z-grab0[1]);
        }else if(row.heldAt>=0&&row.freeAt<0){row.freeAt=now;row.freeY=p.y}
        if(p.thrown&&row.thrownAt<0){row.thrownAt=now;row.holdDist=last}
        if(row.thrownAt>=0&&!p.thrown&&row.landAt<0){row.landAt=now;row.landDist=d}
        if(p.floorD>0&&row.floorAt<0){row.floorAt=now;row.bowAtFloor=b.state}
        // Ground covered in 0.3 s once the fall itself has stopped moving the body.
        if(row.floorAt>=0&&!floor0&&now>=row.floorAt+.3)floor0=[p.x,p.z];
        if(floor0&&now<=row.floorAt+.6)row.crawled=Math.hypot(p.x-floor0[0],p.z-floor0[1]);
        if(row.floorAt>=0&&!p.floorD&&row.floorEnd<0)row.floorEnd=now;
        if(z.down>0&&row.downAt<0)row.downAt=now;
        if(row.downAt>=0&&!(z.down>0)&&row.upAt<0)row.upAt=now;
        if(p.floorD&&(p.floorT<F.fall||n.floorAmount(p)>.5))row.floorJump=Math.max(row.floorJump,p.y);
        row.yMax=Math.max(row.yMax,p.y);row.eyeMin=Math.min(row.eyeMin,p.eyeH);
        row.pitchMin=Math.min(row.pitchMin,p.pitch);row.stumble=Math.max(row.stumble,z.balance||0);
        last=d;
        if(!z.moveName&&!p.floorD&&!(z.down>0)&&!p.thrown&&p.captor!==z&&p.grounded)after++;
        if(after>hz*.6)break;
      }
      row.hp=p.hp;row.hoist=!!z.hoist;row.captor=!!p.captor;row.y=p.y;
      // Leave the fight and let the view come to rest.
      i.keys={};i.mouseDown=false;n.clear();
      n.run(Math.round(hz*1.6),1/hz);
      row.rest=Math.abs(kick.roll)+Math.abs(kick.pitch)+Math.abs(kick.yaw)+Math.abs(kick.vr)+Math.abs(kick.vp)+Math.abs(kick.vy);
      row.eyeRest=p.eyeH;row.floorRest=n.floorAmount(p);
      rows.push(row);
      return row;
    }
    const sum=r=>r.hits.reduce((a,h)=>a+h.lost,0);
    try{
      n.noLoop(true);
      const tick=hz=>1.5/hz+.012;
      for(const hz of [30,60,120]){
        // ---- Runner. Prey that stands still gets the shove it always got.
        const shove=play(hz+'/runner/stand','tackle',hz);
        check(shove.move==='drive'&&shove.hits.length===1&&shove.cause==='Runner charge'&&shove.floorAt<0,
          shove.name,'standing prey is shoved, not tackled',shove);

        // Backing away with the bow drawn: the legs are taken.
        let r=play(hz+'/runner/back','tackle',hz,{draw:true,act:()=>{i.keys.KeyS=true}});
        check(r.move==='tackle'&&r.hits.length===1&&r.cause==='Runner tackle',r.name,'retreating prey is tackled',r);
        check(Math.abs(sum(r)/sum(shove)-S.tackle.power/S.drive.power)<1e-6,r.name,'tackle damage',r);
        check(r.floorAt>=0&&Math.abs(r.floorAt-r.hits[0]?.at)<tick(hz),r.name,'down on contact',r);
        check(Math.abs(r.floorEnd-r.floorAt-T.floor)<tick(hz),r.name,'time on the ground',r);
        check(r.eyeMin<1.62-F.drop+.05&&r.eyeMin>=.5&&r.eyeRest===1.62&&r.floorRest===0,r.name,'eye drops and returns',r);
        check(r.bowAtFloor!=='drawing',r.name,'the draw is lost',r);
        check(r.crawled<.4,r.name,'cannot walk off while down',r);
        check(r.downAt>=0&&r.upAt>r.floorEnd+.2,r.name,'the Runner is down too, and up later',r);
        check(r.rest===0,r.name,'view comes to rest',r);

        // Down is down: no jump until most of the way up.
        r=play(hz+'/runner/down','tackle',hz,{draw:true,act:z=>{i.keys.KeyS=true;i.keys.Space=z.hitDone||p.floorD>0}});
        check(r.floorAt>=0&&r.floorJump===0&&r.crawled<.4,r.name,'no jump from the ground',r);

        // A jump as it dives, or a step aside, and it lands on its face.
        r=play(hz+'/runner/jump','tackle',hz,{draw:true,act:z=>{i.keys.KeyS=true;i.keys.Space=z.moveName==='tackle'&&z.atkT>.3&&z.atkT<.5}});
        check(r.move==='tackle'&&!r.hits.length&&r.floorAt<0&&r.yMax>.9,r.name,'a jump clears the dive',r);
        check(r.downAt>=0&&r.upAt-r.downAt>1.3,r.name,'a missed dive leaves it on the ground',r);
        r=play(hz+'/runner/aside','tackle',hz,{draw:true,act:z=>{
          i.keys=z.moveName||z.down>0?{KeyD:true}:{KeyS:true};
          if(z.moveName&&b.state==='drawing'){i.mouseDown=false;n.bow('ready',0,0)}
        }});
        check(r.move==='tackle'&&!r.hits.length&&r.floorAt<0&&r.downAt>=0,r.name,'a sidestep clears the dive',r);

        // ---- Brute. Its first strike is still the maul.
        const maul=play(hz+'/brute/maul','maul',hz);
        check(maul.move==='maul'&&maul.hits.length===1&&maul.heldAt<0,maul.name,'the maul is unchanged',maul);

        // Caught: lifted, held, thrown, and the ground does the rest.
        r=play(hz+'/brute/throw','heave',hz);
        check(r.move==='heave'&&r.hits.length===2&&r.hits[0].cause==='Brute lift'&&r.hits[1].cause==='Brute throw',r.name,'lift, then throw',r);
        check(Math.abs(sum(r)/sum(maul)-(S.heave.power+H.power)/S.maul.power)<1e-6,r.name,'costs what a maul costs',r);
        check(Math.abs(r.thrownAt-r.heldAt-H.time)<tick(hz),r.name,'held for the hold time',r);
        check(r.freeY>H.lift-.03&&r.freeY<H.lift+.03,r.name,'lifted off the ground',r);
        check(Math.abs(r.holdDist-H.carry*1.55)<.12&&r.far<2.2,r.name,'carried at arm\'s length',r);
        // The smallest and the largest Brute a wave can spawn reach just the same.
        for(const scale of [1.47,1.64]){
          const big=play(hz+'/brute/scale-'+scale,'heave',hz,{scale});
          check(big.hits.length===2&&big.thrownAt>=0&&Math.abs(big.holdDist-H.carry*scale)<.14,big.name,'every size of Brute can lift',big);
        }
        for(const scale of [.89,1]){
          const small=play(hz+'/runner/scale-'+scale,'tackle',hz,{scale,draw:true,act:()=>{i.keys.KeyS=true}});
          check(small.move==='tackle'&&small.hits.length===1&&small.floorAt>=0,small.name,'every size of Runner can tackle',small);
        }
        check(r.landAt-r.thrownAt>.4&&r.landAt-r.thrownAt<.9&&r.landDist-r.holdDist>3&&r.landDist-r.holdDist<6.5,r.name,'thrown clear',r);
        check(Math.abs(r.hits[1].at-r.landAt)<tick(hz)&&Math.abs(r.floorAt-r.landAt)<tick(hz),r.name,'the landing hurts and floors',r);
        check(Math.abs(r.floorEnd-r.floorAt-H.floor)<tick(hz)&&r.eyeRest===1.62&&r.rest===0,r.name,'gets up again',r);
        check(!r.captor&&!r.hoist,r.name,'hands are empty afterwards',r);

        // Nothing the legs do matters once they are off the ground.
        const kicked=play(hz+'/brute/struggle','heave',hz,{act:z=>{if(p.captor===z)i.keys={Space:true,KeyS:true,ShiftLeft:true}}});
        check(kicked.hits.length===2&&Math.abs(kicked.thrownAt-kicked.heldAt-H.time)<tick(hz),kicked.name,'cannot be wriggled out of',kicked);
        check(kicked.floorJump===0&&kicked.crawled<.4,kicked.name,'nor jumped out of on landing',kicked);

        // An arrow in it opens the hands.
        r=play(hz+'/brute/shoot','heave',hz,{act:(z,row)=>{
          if(p.captor===z&&z.hoist.t>.5&&!row.shot){row.shot=true;p.pitch=-.45;p.ammo[0]=9;n.fire(0,.4)}
        }});
        check(r.hits.length===1&&r.thrownAt<0&&r.floorAt<0&&r.freeAt>=0&&r.freeAt-r.heldAt<H.time-.2,r.name,'an arrow breaks the hold',r);
        check(r.y===0&&!r.hoist&&!r.captor,r.name,'dropped on its feet',r);

        // Beside it, a wide arm is only a blow: the hands close in front of the chest.
        r=play(hz+'/brute/beside','heave',hz,{act:z=>{
          if(z.moveName&&!z.hitDone&&z.atkT>.36){const a=z.yaw+Math.PI*.42,d=1.25;p.x=z.x+Math.sin(a)*d;p.z=z.z+Math.cos(a)*d}
        }});
        check(r.move==='heave'&&r.hits.length===1&&r.cause==='Brute lift'&&r.heldAt<0&&r.thrownAt<0&&r.floorAt<0&&r.yMax===0,
          r.name,'no lift from the side',r);

        // Stepping back as the arms open: nothing to lift.
        r=play(hz+'/brute/back','heave',hz,{act:z=>{if(z.moveName)i.keys.KeyS=true}});
        check(r.move==='heave'&&!r.hits.length&&r.heldAt<0&&r.stumble>.3,r.name,'stepping back avoids it',r);

        // ---- Crawler. Every other strike is still the one-handed hook.
        const hook=play(hz+'/crawler/hook','hook',hz);
        check(hook.move==='hook'&&hook.hits.length===1&&hook.cause==='Crawler hook'&&hook.heldAt<0,hook.name,'the hook is unchanged',hook);

        // Hands on the ankle, the eye pulled down to them, one bite at the shin.
        r=play(hz+'/crawler/ankle','clutch',hz);
        const [grab,bite]=r.hits;
        check(r.move==='clutch'&&r.hits.length===2&&grab.cause==='Crawler ankle grab'&&bite.cause==='Crawler bite',r.name,'grab, then bite',r);
        if(r.hits.length===2){
          check(Math.abs(bite.at-grab.at-C.first)<tick(hz),r.name,'bite lands on its beat',r);
          check(Math.abs(bite.lost/grab.lost-C.power/S.clutch.power)<1e-6,r.name,'bite damage',r);
        }
        check(Math.abs(r.freeAt-r.heldAt-C.first-C.out)<tick(hz),r.name,'lets go after the bite',r);
        check(r.pitchMin<C.look+.25&&r.pitchMin>=C.look-1e-9,r.name,'eye is pulled down to the leg',r);
        check(r.floorAt<0&&r.rest===0,r.name,'stays on its feet',r);

        for(const scale of [.95,1.06]){
          const sized=play(hz+'/crawler/scale-'+scale,'clutch',hz,{scale});
          check(sized.move==='clutch'&&sized.hits.length===2&&sized.cause==='Crawler bite',sized.name,'every size of crawler can take an ankle',sized);
        }
        // Rooted: walking away does not work.
        r=play(hz+'/crawler/back','clutch',hz,{act:z=>{if(p.captor===z)i.keys.KeyS=true}});
        check(r.hits.length===2&&r.rooted<.6&&r.far<1.4,r.name,'cannot walk out of it',r);

        // The same jump that breaks a grab kicks the hands off.
        r=play(hz+'/crawler/jump','clutch',hz,{act:z=>{i.keys.Space=p.captor===z&&z.bite?.t>.3}});
        check(r.hits.length===1&&r.cause==='Crawler ankle grab'&&r.freeAt-r.heldAt<.6,r.name,'a jump kicks free before the bite',r);

        r=play(hz+'/crawler/assisted','clutch',hz,{difficulty:'assisted'});
        check(r.hits.length===2&&Math.abs(r.hits[1].at-r.hits[0].at-C.first*1.35)<tick(hz),r.name,'assisted lead',r);
      }

      // ---- The pack. With prey on the ground the second row steps in, then out again.
      stage();
      const ring=[];
      for(let k=0;k<10;k++){
        const a=k/10*Math.PI*2,z=n.spawnZombie('walker',Math.sin(a)*4.6,30+Math.cos(a)*4.6,5);
        Object.assign(z,{outfit:'walker',los:true,losT:12,atkCd:99,speed:1.8,seed:.334+k*.37,flank:0,lane:0});
        z.hunt.style='';z.hunt.hold=.6;ring.push(z);
      }
      const wait=s=>{for(let j=0;j<s*60;j++){for(const z of ring)z.atkCd=99;n.step(1/60)}};
      const outer=()=>{
        const w=ring.filter(z=>!z.tok);
        return {count:w.length,mean:w.reduce((a,z)=>a+apart(z),0)/Math.max(1,w.length),press:M.press};
      };
      wait(7);const before=outer();
      n.floorPlayer(p,3.2);wait(2.6);const during=outer();
      wait(4.4);const after=outer();
      const pack={name:'pack',before,during,after,hp:p.hp};
      rows.push(pack);
      check(before.count>=3&&before.press===0,'pack','a second row is waiting',pack);
      check(during.press===1&&before.mean-during.mean>.2,'pack','it steps in on prey that is down',pack);
      check(after.press===0&&after.mean-during.mean>.15,'pack','and back out when the prey is up',pack);
      check(p.hp===100,'pack','waiting is still not striking',pack);

      // What the death screen says about each.
      const clue=cause=>n.defeatClue(cause);
      const words={name:'clues',tackle:clue('Runner tackle'),lift:clue('Brute lift'),thrown:clue('Brute throw'),ankle:clue('Crawler ankle grab'),grab:clue('Walker grab')};
      rows.push(words);
      check(/jump/i.test(words.tackle)&&/sidestep/i.test(words.tackle),'clues','tackle names its counters',words);
      check(words.lift===words.thrown&&/arrow/i.test(words.thrown),'clues','throw names its counter',words);
      check(/jump/i.test(words.ankle)&&words.ankle!==words.grab,'clues','ankle grab names its counter',words);
      return {rows,bad};
    }finally{
      Math.random=random;n.SETTINGS.difficulty=choice;i.keys=keys;i.mouseDown=mouse;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('second-moves',result);
  assert.deepEqual(result.bad,[]);
  assert.equal(result.rows.length,68);
  console.log('Tackle, throw, ankle grab and the pack',result.rows.length,'cases');
};
