// Contact length and energy transfer for both bow frames.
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
  part('game','function arrowDamage','function blastAt'),
  part('game','function applyUpgrades','/* ---------------- quiver'),
  `const PLAYER={x:2,y:.25,z:-4,eyeH:1.61,yaw:.4,pitch:.2,ammo:Array(9).fill(500),
      swayX:.2,swayY:.03,dmgMult:1,at:()=>null}, GAME={state:'playing',shots:0},HOOK={};
    const B=BOW,P=PLAYER;
    const events=[],AUD=new Proxy({},{get:(_,k)=>(...args)=>events.push([k,...args])});
    const arrowAvailable=()=>true, recToken=()=>({}), noop=()=>{}, outOfArrows=noop, shake=noop,
      updateQuiverHUD=noop,fxFan=noop,firstLoaded=()=>0;
    let noise=0,casts=0,maxLengthError=0,maxBendStep=0;
    function zNoise(x,z,level){noise=level}
    for(const sign of [-1,1]){
      const length=recurveSpan(sign,BRACE,0);
      const contacts=new Set();
      let prev;
      for(let i=-21;i<=527;i++){
        const nock=BRACE+i/500*DRAWLEN;
        const path=recurvePose(sign,nock);
        const j=path.contact;
        contacts.add(j);
        let total=Math.hypot(.014,path[j][1]-.02,path[j][2]+.006-nock);
        for(let n=1;n<path.length;n++){
          const d=Math.hypot(path[n][1]-path[n-1][1],path[n][2]-path[n-1][2]);
          assert(Math.abs(d-REC_LENGTH)<1e-10);
          if(n>j)total+=d;
          if(n<j){
            const z=nock+((path[n][1]-.02)/(path[j][1]-.02))*(path[j][2]+.006-nock);
            assert(z>=path[n][2]+.006-1e-8,'String cut through recurved tip');
          }
        }
        maxLengthError=Math.max(maxLengthError,Math.abs(total-length));
        if(prev)maxBendStep=Math.max(maxBendStep,Math.hypot(prev[1]-path.at(-1)[1],prev[2]-path.at(-1)[2]));
        prev=path.at(-1);
      }
      assert.deepEqual([...contacts],[8,9,10]);
    }
    assert(maxLengthError<.00002&&maxBendStep<.002,'Limb popped or string stretched');
    for(const recurve of [false,true])for(let tune=0;tune<=4;tune++)for(const type of Object.values(AT)){
      B.recurve=recurve;
      Object.assign(LOADOUT.levels,{drawspeed:tune,power:tune,quick:2});
      applyUpgrades();
      assert.equal(P.drawTime,UPG.draw[tune]*(recurve?.76:1));
      assert.equal(P.reloadTime,recurve?.54:.62);
      for(const pull of [.12,.2,.41,.7,1]){
        PROJ.length=events.length=0;
        Object.assign(B,{state:'ready',hold:0,draw:0,t:0,type,nextType:-1});
        assert(bowStartDraw());
        assert.equal(events[0][2],recurve);
        updateBow(P.drawTime*pull+1e-9,{});
        const power=bowRelease(),before=P.ammo[type];
        if(pull<.2){
          assert.equal(power,null);
          assert.equal(B.state,'letdown');
          assert(!PROJ.length);continue;
        }
        fireArrow(power);casts++;
        const a=PROJ[0],A=ARROWS[type];
        assert.equal(events.at(-1)[0],'release');
        assert.equal(events.at(-1)[3],recurve);
        assert.equal(noise,recurve?7:11);
        assert.equal(P.ammo[type],before-1);
        const v=Math.hypot(a.vx,a.vy,a.vz);
        assert(Math.abs(v-(40+power*64)*A.speed*(recurve?.82:1))<1e-9);
        if(power===1)assert(Math.abs(a.dir[1]-Math.sin(P.pitch+P.swayY))<1e-8&&a.quick.tier===2);
        assert.equal(!!a.tok,type===0);
        if(type===AT.SCATTER){splitArrow(a);assert(PROJ.length===a.split+1)}
        B.recurve=!recurve;
        const damage=52*(.3+power*.7)*A.dmg*(1+(UPG.power[tune]-1)*power)*(recurve?.82:1);
        for(const shot of PROJ){
          assert.equal(shot.flight,a.flight);
          assert(Math.abs(arrowDamage(shot,A)-damage)<1e-8,'Frame changed a shot in flight');
        }
        B.recurve=recurve;
      }
    }
    return {poses:1098,maxLengthError,maxBendStep,casts};
  `].join('\n'))(assert);
console.log(results);
