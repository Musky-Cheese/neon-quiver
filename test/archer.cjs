// Offline walking gear, knee reach, foot planting and launch transitions.
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=k=>fs.readFileSync('src/'+k+'.js','utf8').replaceAll('\r','');
const engine=source('engine');
const run=new Function('assert',[
  engine.slice(0,engine.indexOf('/* ---------------- renderer')),
  engine.slice(engine.indexOf('let GEO_EMIT'),engine.indexOf('  build() {')),
  `build(){return {v:this.v,i:this.i,
    scale(x,y,z){for(let k=0;k<this.v.length;k+=11){this.v[k]*=x;this.v[k+1]*=y;this.v[k+2]*=z}},
    translate(x,y,z){for(let k=0;k<this.v.length;k+=11){this.v[k]+=x;this.v[k+1]+=y;this.v[k+2]+=z}}
  }}}
  const MESH={},PLAYER={},BOW={},SETTINGS={camera:'body'},FIELD_CAM={compression:0};
  function groundAt(x,z){return steps&&z<1?.18:0}
  let steps=false;`,
  source('boots'),source('archer'),
  `const count={};let total=0;
  for(const [key,{v,i}] of Object.entries(MESH)){
    assert.ok(i.length>=90 && v.length%11===0 && i.length%3===0,key);
    assert.ok(v.every(Number.isFinite)&&i.every(k=>Number.isInteger(k)&&k>=0&&k*11<v.length),key);
    for(let k=0;k<v.length;k+=11){
      assert.ok(Math.hypot(...v.slice(k,k+3))<.847,key);
      assert.ok(Math.abs(Math.hypot(...v.slice(k+3,k+6))-1)<.003,'bad normal '+key);
    }
    count[key]=i.length/3;total+=count[key];
  }
  assert.equal(Object.keys(MESH).length,4);
  assert.ok(total<32000, 'walking kit geometry');
  let poses=0,planted=0,stretch=0;
  const length=(a,b)=>Math.hypot(...a.map((v,j)=>b[j]-v));
  for(const hz of [30,60,120])for(const direction of [0,Math.PI*.5,Math.PI,Math.PI*1.75])
  for(const speed of [0,2.61,5.4,8.37])for(const yaw of [0,.831]){
    const dt=1/hz,sprint=speed>6?1:0,crouch=speed===2.61?1:0;
    resetArcher();
    Object.assign(BOW,{walkPhase:0,walkAmt:Math.min(1.3,speed/5.4),sprintAmt:sprint});
    Object.assign(PLAYER,{x:0,y:0,z:4,crouch,vx:-speed*Math.sin(yaw+direction),vz:-speed*Math.cos(yaw+direction),yaw,
      grounded:true,wading:false,sink:0,vy:0});
    steps=direction===0&&yaw===0;
    for(let i=0;i<hz*4;i++){
      const P=PLAYER,t=i/hz;
      P.x+=P.vx*dt;P.z+=P.vz*dt;
      BOW.walkPhase+=dt*speed*TAU/strideDistance(speed);
      const hop=t>2.1&&t<2.74;
      P.y=groundAt(P.x,P.z)+(hop?10*(t-2.1)*(2.74-t):0);
      P.vy=hop?20*(2.42-t):0;P.grounded=!hop;
      const pos=ARCHER.feet.map(f=>f.plant?f.sole.slice():null);
      archerStride(dt);
      for(const [j,f] of ARCHER.feet.entries()){
        poses++;
        const high=length(f.hip,f.knee),low=length(f.ankle,f.knee);
        stretch=Math.max(stretch,Math.abs(high-.438),Math.abs(low-.432));
        assert.ok(f.sole.every(Number.isFinite)&&Number.isFinite(stretch));
        if(!hop&&!steps&&f.plant&&pos[j]){
          assert.ok(length(f.sole,pos[j])<.0001,'shoe slipped '+JSON.stringify({hz,speed,t,pos:pos[j],p:f.sole,tuck:ARCHER.tuck}));
          planted++;
        }
        if(!hop&&!steps)assert.ok(f.sole[1]>=-.001);
      }
    }
  }
  assert.ok(planted>100,'no ground contacts');
  assert.ok(stretch<.001,'leg stretch '+stretch);
  return {count,total,poses,planted,stretch};`
].join('\n'));
console.log(run(assert));
