// Exercise the actual input state machine, ballistic launch and hand solver.
// No browser, wall clock or GPU required. Run in the repo root.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('src/'+f+'.js','utf8').replaceAll('\r','');
const part=(f,a,b)=>{
  const t=read(f),i=t.indexOf(a),j=t.indexOf(b,i+1);
  assert(i>=0&&j>i);
  return t.slice(i,j);
};
const results=new Function('assert',[
  part('engine',"'use strict';",'/* ---------------- renderer'),read('bow'),read('fingers'),
  part('armory','const UPG','// ---- screen'),
  part('game','const PROJ =','// level-aware special'),
  `const D=1/240,PLAYER={x:0,y:0,z:10,eyeH:1.61,yaw:0,pitch:0,ammo:Array(9).fill(500),
      swayX:0,swayY:0,drawTime:1,reloadTime:.62}, GAME={state:'playing',shots:0},HOOK={};
    const INPUT={mouseDown:false}, B=BOW, hits=[];
    const AUD=new Proxy({},{get:(_,k)=>(...args)=>hits.push([k,...args])});
    const arrowAvailable=()=>true, recToken=()=>({}), noop=()=>{},outOfArrows=noop,shake=noop,updateQuiverHUD=noop,
      zNoise=noop,fxFan=noop,firstLoaded=()=>0;
    PLAYER.at=()=>null;
    function press(){INPUT.mouseDown=true;return bowStartDraw()}
    function release(){INPUT.mouseDown=false;const p=bowRelease();if(p)fireArrow(p);return p}
    function ticks(n){for(let i=0;i<n;i++)updateBow(D,INPUT)}
    function wait(state){for(let i=0;i<540;i++)if(B.state===state)return i*D;else ticks(1);throw Error(B.state+' never reached '+state)}
    function reset(type=0,lv=0){
      PROJ.length=hits.length=0;
      Object.assign(B,{state:'ready',hold:0,draw:0,t:0,redrawing:false,kick:0,type,carryOld:false,nextType:-1,quick:null});
      LOADOUT.levels.quick=lv;INPUT.mouseDown=false;
    }
    let shots=0,bones=0,maxError=0,near=1e3,far=0;
    // Ring and middle contacts trail the index. Follow the real moving
    // serving and ensure that neither tension nor speed can stretch a bone.
    function contact(slope,i,g){
      const p=hookFinger(B,g,i,slope);
      for(let j=0;j<3;j++){
        const e=Math.abs(Math.hypot(...p[j+1].map((x,k)=>x-p[j][k]))-DIGITS[i][j]);
        maxError=Math.max(e,maxError);assert(e<1e-7);bones++;
      }
      return p;
    }
    for(let power=0;power<=100;power++){
      Object.assign(B,{state:'drawing',draw:power/100});
      const g=drawGrip(B);
      for(let i=0;i<4;i++){
        const load=bowPull(B.draw),sign=i?-1:1;
        let ty=.211,tz=.011;
        for(let j=0;j<LIMB_L.length;j++){
          const a=LIMB_REST[j]+LIMB_BEND[j]*load;
          ty+=LIMB_L[j]*Math.cos(a);tz+=LIMB_L[j]*Math.sin(a);
        }
        const nz=BRACE+load*DRAWLEN,angle=Math.atan2(nz-tz,Math.abs(sign*ty-.02));
        const height=Math.abs(sign*(ty+.037*Math.sin(angle))-.02);
        const slope=(tz+.037*Math.cos(angle)-nz)/height;
        const pts=contact(slope,i,g);
        if(i===3)continue;
        // Minimum distance to the V in a cross section through this hook.
        let nearest=Infinity;
        for(let j=1;j<3;j++)for(let k=0;k<=100;k++){
          const [x,y,z]=pts[j].map((v,axis)=>lerp(v,pts[j+1][axis],k/100));
          const d=Math.abs(y),sx=-.014/height;
          const y2=(x*sx+d+slope*z)/(1+sx*sx+slope*slope);
          nearest=Math.min(nearest,Math.hypot(x-y2*sx,z-slope*y2,d-y2));
        }
        near=Math.min(near,nearest);far=Math.max(far,nearest);
        assert(nearest<12.6&&nearest>8.6,'lost or crushed serving '+i+' '+nearest);
      }
    }
    for(const type of Object.values(AT)){
      for(const power of [0,.1,.198,.22,.41,.78,.99,1,1.25,1.83]){
        reset(type);const ammo=PLAYER.ammo[type];assert(press());ticks(Math.round(power*240));
        const d=B.draw,fired=release();
        if(d<.2){assert.equal(fired,null);assert.equal(PROJ.length,0);assert.equal(PLAYER.ammo[type],ammo);wait('ready');continue}
        assert.equal(d,fired);assert.equal(PROJ.length,1);assert.equal(PLAYER.ammo[type],ammo-1);
        assert.equal(PROJ[0].type,type);assert.equal(PROJ[0].power,d);shots++;
        assert.equal(release(),null); // no double-fire
        for(let i=0;i<125;i++){
          ticks(1);
          const g=drawGrip(B);
          for(let j=0;j<4;j++)contact(-.52,j,g);
        }
        assert.equal(B.state,'reload');assert(!press());wait('drawing');
        const cues=hits.map(h=>h[0]);
        assert.equal(cues.filter(x=>x==='anchor').length,d===1?1:0);
        assert(cues.indexOf('slide')>cues.indexOf('release')&&cues.indexOf('nock')>cues.indexOf('slide'));
        assert(B.draw<.02 && PROJ.length===1);
      }
    }
    reset();press();ticks(167);bowCancel();ticks(96);assert.equal(B.state,'ready');assert(!PROJ.length);
    press();ticks(42);assert.equal(release(),null);ticks(2);assert(!press());wait('drawing');ticks(132);assert(release()>.5);
    reset();press();ticks(188);const load=handLoad(B);bowSwap(2);
    assert.equal(handLoad(B),load);ticks(20);assert(handLoad(B)<load);bowSwap(7);ticks(61);
    assert.equal(B.type,7);bowSwap(4);wait('drawing');assert.equal(B.type,4);assert(!PROJ.length);
    const timings=[];
    for(const type of [0,3,6])for(const lvl of [0,1,2,3])for(const hold of [0,.18,.32]){
      reset(type,lvl);press();ticks(241+Math.round(hold*240));assert.equal(release(),1);
      const a=PROJ[0],qualifies=!!lvl&&hold<.25;
      if(type===6){splitArrow(a);assert(PROJ.length>=4);assert(PROJ.slice(1).every(f=>f.quick===a.quick))}
      for(const p of PROJ){quickHit(p);quickHit(p)}
      assert.equal(hits.filter(h=>h[0]==='ratchet').length,qualifies?1:0);
      wait('reload');const secs=wait('ready');
      assert(Math.abs(secs-.62*(qualifies?1-UPG.quick[lvl]:1))<=D+.00001);
      timings.push(secs);
      press();ticks(44);quickHit(a);assert(!B.quick); // no bonus from a previous arrow
    }
    reset(0,3);press();ticks(241);release();wait('reload');ticks(81);const start=B.t;quickHit(PROJ[0]);
    assert(Math.abs(wait('ready')-.62*(1-start)*.7)<D);
    reset(0,3);press();ticks(241);release();wait('reload');const missed=wait('ready');quickHit(PROJ[0]);
    assert(!B.quick&&missed>=.62);assert(!hits.some(h=>h[0]==='ratchet'));
    assert.notDeepEqual(hookFinger(B,{press:1,lock:1},0,-.6),hookFinger(B,{press:.21,lock:1},0,-.6));
    return {shots,bones,maxError,serving:[near,far],quickCases:timings.length,reloadRange:[Math.min(...timings),Math.max(...timings)]};`
].join('\n'))(assert);
console.log(results);
