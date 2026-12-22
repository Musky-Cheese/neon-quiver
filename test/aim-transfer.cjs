// Measure both endpoints on either side of string separation using the
// real draw lists. The collision tests in shaft-clock use the browser.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=k=>fs.readFileSync('src/'+k+'.js','utf8').replaceAll('\r','');
function part(k,a,b){
  const s=read(k),i=s.indexOf(a),j=s.indexOf(b,i+a.length);
  assert(i>=0&&j>i);return s.slice(i,j);
}
const lab=new Function([
  part('engine',"'use strict';",'/* ---------------- renderer'),
  part('game','const MPOOL','/* ---------------- settings'),read('bow'),read('fingers'),
  part('game','const GRAV','// A fan of bolts'),part('game','// The near lens','/* ---------------- game state'),
  `const camM=M4.create(),PROJ=[],GAME={shots:0},MODEL={g_forearm:'arm'},
      MESH=new Proxy({},{get:(_,k)=>k}),SETTINGS={camera:'body'},FIELD_CAM={angular:{x:0,y:0},roll:0,bank:0,drive:0,compression:0};
    const PLAYER={vmIn:1,sink:0,reloadTime:.62,eyeH:1.63,ammo:new Array(9).fill(5000)};
    const noop=()=>{},AUD={release:noop},upLv=()=>0,recToken=noop,shake=noop,zNoise=noop,updateQuiverHUD=noop;
    const UPG={pierce:[1],split:[3]};
    const world=p=>{const q=[];vmToWorld(camM,p,q);return q};
    return {P:PLAYER,B:BOW,M:M4,C:camM,S:SETTINGS,R:FIELD_CAM,A:ARROWS,projectiles:PROJ,world,shaftGravity,
      release(){fireArrow(bowRelease());return PROJ[0]},
      pose(){
        mpi=WORLD_ITEMS.n=VM_ITEMS.n=0;
        drawBowViewmodel(camM,14.75,PLAYER);drawProjectiles();
        const a=WORLD_ITEMS.n&&WORLD_ITEMS.a[0];
        return a&&a.mesh==='nqShaft'?a.m:null;
      }}`
].join('\n'))();
const {M,C,S,R,B,P,A,pose,world,release,shaftGravity,projectiles}=lab;
// Fixed spread samples for part draws.
let seed=11123;
Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const pt=(m,y)=>M.pt(m,0,y,0,[]);
function screen(v){
  const [x,y,z]=v.map((q,i)=>q-C[12+i]),k=i=>x*C[i]+y*C[i+1]+z*C[i+2];
  const f=-540/(k(8)*Math.tan(P.fov*Math.PI/360));
  return [f*k(0),f*k(4)];
}
const px=(a,b)=>Math.hypot(...screen(a).map((q,i)=>q-screen(b)[i]));
const error=(a,b)=>Math.hypot(...a.map((q,i)=>q-b[i]));
const peak={pin:0,nock:0,tip:0,join:0};
let shots=0,direct=0;
for(const recurve of [false,true])for(const camera of ['body','classic','steady']){
  for(const type of [0,2,3,4,6,7,8])for(const power of [.2,.47,.8,1])for(const pitch of [-.79,-.025,.42]){
    S.camera=camera;
    const yaw=Math.sin(shots*.31)*2.6;
    Object.assign(P,{pitch,yaw,x:42,z:123,y:1,swayX:.004,swayY:-.002,fov:78-14*power*(2-power)});
    Object.assign(B,{recurve,type,state:'drawing',draw:power,hold:power===1?2.4:0,transfer:null,
      carryOld:false,t:0,lagX:.009,lagY:-.006,walkAmt:.45,walkPhase:shots*.51,kick:0});
    B.impact=shots%2?{x:Math.sin(shots),y:.91}:null;
    R.angular.x=Math.sin(shots*.162)*3.7;R.angular.y=Math.cos(shots*.243)*2;
    M.trs(C,P.x+.003,P.y+P.eyeH-.006,P.z-.002,pitch+.001,yaw-.0008,.017,1,1,1);
    projectiles.length=0;
    assert.equal(pose(),null);
    const a=release(),v=[a.vx,a.vy,a.vz],base=[a.x,a.y,a.z],speed=Math.hypot(...v),g=shaftGravity(type);
    shots++;
    if(power===1){
      const target=[P.x,P.y+P.eyeH,P.z].map((q,i)=>q+16*v[i]/speed);
      peak.pin=Math.max(peak.pin,px(B.pinWorld,target));
    }
    const instant=dt=>{
      const t=B.t=a.age=a.depart+dt;
      a.x=base[0]+v[0]*t;a.y=base[1]+(v[1]-.5*g*t)*t;a.z=base[2]+v[2]*t;
      a.vy=v[1]-g*t;
      const l=Math.hypot(a.vx,a.vy,a.vz);
      a.dir=[a.vx/l,a.vy/l,a.vz/l];
      const m=pose();
      assert.equal(a.y,base[1]+(v[1]-.5*g*t)*t);
      assert.equal(a.vy,v[1]-g*t);
      return m;
    };
    assert.equal(instant(-1e-10),null);
    assert(B.hasVisibleArrow);
    const before=world(B.restPoint),front=B.tipWorld.slice();
    const m=instant(0);
    assert(!B.hasVisibleArrow&&m);
    peak.nock=Math.max(peak.nock,px(pt(m,-.5),before));
    peak.tip=Math.max(peak.tip,px(pt(m,.5),front));
    let last=pt(m,.5);
    // The camera is free to move after separation.
    C[12]+=.02;C[14]-=.05;
    for(const d of [.11,.4,.88,1.27,1.59,1.95,2.1]){
      const flight=instant(d/speed),p=pt(flight,.5);
      assert(p.reduce((s,x,i)=>s+(x-last[i])*v[i],0)>0,'backwards through the rest');
      if(d>=1.95)peak.join=Math.max(peak.join,error(p,[a.x,a.y,a.z]));
      last=p;
    }
    // A point-blank obstruction can be hit before the end of the stroke.
    a.stuck=true;a.stuckT=1;a.embed=.072;
    assert(instant(-.0001));
    assert(!B.hasVisibleArrow);direct++;
  }
}
assert.equal(shots,direct);
console.log({shots,direct,peak});
assert(peak.pin<.002&&peak.nock<.026&&peak.tip<.026&&peak.join<.000013);
