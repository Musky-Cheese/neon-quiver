// Run from the repository root with node test/overcharge-vfx.cjs.
// Execute the real emitter, clock, material lookup and render packing without a GPU.
'use strict';
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const src=name=>fs.readFileSync('src/'+name+'.js','utf8');
function before(name,end) {
  const s=src(name), i=s.indexOf(end);
  assert.ok(i>0,'Missing source boundary '+end);
  return s.slice(0,i);
}
const runtime=[
  before('engine','/* ---------------- renderer'),
  before('bow','const BOW ='),
  before('hazards','function hazReset'),
  before('sakura-house','function sakuraHouse'),
  src('fx'),
  `
  Math.random=()=>assert.fail('Presentation used gameplay randomness');
  const PLAYER={x:0,z:0}, PERF={pressure:0}, SETTINGS={quality:3}, WX={wind:.7,gust:.4};
  const WORLD={glass:[],propSpots:[],floods:[],tanks:[],flares:[],fires:[]}, ZOMBIES=[], FIRES=[];
  let raised=0;
  const THEME={rain:.81},GAME={time:1};
  const THREE={Vector4:class{
    constructor(...v){this.set(...v)}
    set(x,y,z,w){Object.assign(this,{x,y,z,w})}
  }},uniform=value=>({value}),placeTread=()=>{},scuffWindfall=()=>{};
  ${src('traces').split('function traceBody')[0].slice(src('traces').indexOf('const stepRings='))}
  const nearbyWorld=k=>WORLD[k], groundAt=x=>x<1?raised:0, shelteredAt=()=>false, inKoiPond=()=>false, upLv=()=>3;
  const heat=[], FX_HEAT={value:{set(...v){heat.splice(0,4,...v)}}};
  let blocked=false;
  const toScreen=()=>[.5,.5,5], rayWorld=()=>blocked?1:null;
  const render=()=>fxCombustion(10,[0,1.6,6],70,16/9);
  const flush=()=>{updateParticles(20);updateLights(20);assert.equal(PART.alive+PART.n+DLIGHTS.length,0)};
  const modes=()=>Array.from({length:PART.n},(_,i)=>PART.data[i*FX_STRIDE+8]);
  const tick=()=>{updateParticles(1/60);assert.equal(PART.alive,PART.n);assert.ok(PART.data.every(Number.isFinite))};
  // Every special leaves a ribbon with a displacement ending at the supplied hit.
  for (const type of Object.values(AT)) {
    const a=Object.freeze({x:0,y:1,z:0,type,age:.08});
    fxTrail(a,1,1.5,-2);tick();
    if (type) {
      assert.equal(modes()[0],FX_BEAM);
      assert.deepEqual(Array.from(PART.data.subarray(9,12)),[1,.5,-2]);
    } else assert.equal(PART.alive,0,'Standard left a floating tracer');
    flush();
  }
  fxFan({x:0,y:1,z:0,split:5},1,0);
  fxPierce(1,1,0,[0,0,1],true);fxDischarge(0,1,0);fxCrystalBurst(0,1,0,19);
  tick();for(const mode of [FX_CHIP,FX_SMOKE,FX_BEAM])assert.ok(modes().includes(mode));
  flush();
  // Verify emitter tiers, heat gating, occlusion and the render-only tail.
  let prev=0;
  for(const quality of [1,2,3]) {
    SETTINGS.quality=quality;
    fxDetonate(0,1,0,5);tick();render();
    assert.ok(PART.n>prev);prev=PART.n;
    for(const mode of [FX_SMOKE,FX_CHIP,FX_BALL,FX_WAVE,FX_BEAM])assert.ok(modes().includes(mode));
    assert.equal(heat[3]>0,quality>1);
    blocked=true;render();assert.equal(heat[3],0);blocked=false;
    PERF.pressure=.85;render();assert.equal(heat[3],0);PERF.pressure=0;
    flush();
  }
  // Glass uses panel-local coordinates, including a quarter turn.
  WORLD.glass.push({m:M4.trs(M4.create(),2,1,0,0,Math.PI/2,0,4,2,.1)});
  assert.equal(fxSurface({},2,1,1.4),'glass');
  assert.equal(fxSurface({},2.5,1,1.4),'concrete');
  assert.equal(fxSurface({r:.5,x:3,z:9},3,1,9),'metal');
  assert.equal(fxSurface({surface:'wood'},3,1,9),'wood');
  WORLD.floods.push({x0:1,x1:10,z0:-10,z1:10});
  assert.equal(fxSurface(null,2,0,0),'water');
  HAZ.ice.push({x:0,z:0,r:5,t:10});
  assert.equal(fxSurface(null,2,0,0),'ice');
  assert.equal(fxSurface(null,-2,0,0),'asphalt');
  assert.equal(render(),1);assert.equal(PART.data[8],FX_ICE);
  assert.ok(Math.abs(PART.data[3]-.2)<1e-6 && PART.data[4]===2);
  for(const s of [...Object.keys(FX_CHIPS),'water'])fxSurfaceHit(1,1,2,[0,-1,0],s);
  tick();flush();
  // Test a near-vertical shot and a wake on a raised walkway. Even
  // three or more steps on the same tick must not steal the impact.
  Object.assign(WX,{wet:1,cover:0});
  fxSurfaceHit(1,.31,2,[0,-1,0],'wet');
  const contact=stepRings[0];
  assert.equal(contact.origin.value.w,.31);
  assert.equal(contact.drive.value.z,0);
  tick();assert(modes().filter(m=>m===FX_SPRAY).length>=18);
  assert(PART.p.every(p=>!p.alive||p.mode!==FX_SPRAY||!p.blood&&p.floor>.3));
  flush();
  for(const i of [2,4,8,12,1])wetStep(-i,.24,1,Math.PI*.5);
  assert.equal(contact.origin.value.x,1);assert(contact.drive.value.w<0);
  assert.deepEqual(stepRings.slice(1).map(r=>r.origin.value.x).sort((a,b)=>a-b),[-4,-2,-1]);
  tick();assert(modes().every(m=>m===FX_SPRAY));
  assert(PART.p.every(p=>!p.alive||p.floor>.23));
  flush();
  GAME.time=2;
  wetStep(-4,0,1,Math.PI);
  assert.equal(stepRings[1].origin.value.z,2);
  flush();
  const z={chill:2,chillK:0,frostStart:1};
  assert.ok(fxFrostAmount(z,1.3)>fxFrostAmount(z,1));
  z.chill=0;assert.equal(fxFrostAmount(z,1.31),0);
  fxVapour(0,.2,2,.04,1.08,0,2.5,.3,.86,[.24,.29,.33],.19);
  tick();assert.ok(modes().includes(FX_SMOKE));
  assert.ok(PART.p.some(p=>p.alive&&p.seed>=96&&p.rise));
  flush();
  // Incoming and outgoing impacts must never draw a billboard over the
  // target. The packed tail follows the velocity at a fixed shutter time.
  for(const q of [1,2,3])for(const hz of [24,60,144]){
    SETTINGS.quality=q;
    DECALS.length=0;raised=2.7;
    const p=impactDrop(.99,raised+.037,0,2,-.8,0,.015,1.5);
    updateParticles(1/hz);
    assert.ok(p.alive,'A drop crossing a ledge sticks in mid-air');
    const tail=Array.from(PART.data.subarray(8,12));
    assert.equal(tail[0],FX_SPRAY);
    assert.ok(Math.abs(tail[1]+.0124*p.vx)<1e-6 && Math.abs(tail[2]+.0124*p.vy)<1e-6);
    for(let k=0;k<24;k++)bloodBurst(0,raised+.35,0,[0,-.11,-.994],60,1.6,1.3);
    assert.ok(PART.alive<=1+24*54);
    const count=PART.alive;
    for(let i=1;i<=hz;i++){
      updateParticles(1/hz);
      if(i!==1)continue;
      assert.ok(PART.n<=count);
      assert.ok(modes().every(m=>m===FX_SPRAY||m===FX_SMOKE));
      for(const item of PART.p)if(item.alive){
        if(item.mode===FX_SPRAY)assert.ok(item.size>0&&item.size<.028&&item.blood);
        else assert.ok(!item.blood&&item.a<.57&&item.seed>197);
      }
    }
    assert.ok(DECALS.length>0&&DECALS.length<=DECAL_CAP);
    for(const d of DECALS)
      assert.ok(Math.abs(d.m[13]-Math.max(.035,groundAt(d.x)+.006))<.0001,'missed raised ground');
    assert.equal(PART.alive,0);flush();
  }
  raised=0;
  // Stress pool reuse. No stale mode, ember, smoke or blood flags may survive.
  for(const p of PART.p) {p.ember=true;p.rise=true;p.blood=true;p.mode=FX_BEAM}
  for(let i=0;i<MAXP+50;i++)emit(i,1,0,0,0,0,1,[1,1,1],.05);
  tick();assert.equal(PART.n,MAXP);
  assert.ok(PART.p.every(p=>!p.ember&&!p.rise&&!p.blood&&!p.mode));
  const prefix=PART.data.slice(0,MAXP*FX_STRIDE);
  for(let i=0;i<FX_RESERVE+1;i++)WORLD.fires.push({x:0,y:1,z:0});
  assert.equal(render(),MAXP+FX_RESERVE);assert.equal(PART.n,MAXP);
  assert.deepEqual(PART.data.subarray(0,prefix.length),prefix);
  assert.ok(PART.data.every(Number.isFinite));flush();
  `
].join('\n');
vm.runInNewContext(runtime,{assert},{filename:'overcharge-vfx'});
console.log('VFX checks passed for six specials, all seven surface types, heat, quality, frost, impact trails, raised ground, overflow and reuse.');
