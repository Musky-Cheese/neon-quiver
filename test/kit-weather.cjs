// The bow and clothes stay damp longer than the glass. Check these transitions
// at several refresh rates using the game's weather and shelter code.
const fs=require('node:fs'),assert=require('node:assert/strict');
const r=fs.readFileSync('src/r3.js','utf8');
const a=r.indexOf('const LENS = '),b=r.indexOf('/* ---- the frame:',a);
assert.ok(a>0&&b>a);
const traces=fs.readFileSync('src/traces.js','utf8');
const run=new Function('hz','assert',`
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),T={sunDir:[1,1,0],rain:1};
  const camera={matrixWorld:{elements:Array(16).fill(0)}},PLAYER={pitch:.3,yaw:0};
  const BOW={kick:0,sprintAmt:0,walkAmt:0};
  const WORLD={boxes:[]},WORLD_INDEX={cell:16,ready:false},WX={gust:0,wind:.55,flowX:.55,flowZ:0};
  ${traces.slice(traces.indexOf('function shelteredAt('),traces.indexOf('function mark('))}
  const weatherRoofs=()=>[],set=()=>KIT_BIAS.value;
  const KIT_WEATHER={value:{set}},KIT_BIAS={value:{set,normalize:set,multiplyScalar:set}};
  const GRADE_U=new Proxy({},{get:()=>({})});
  let time=0,rain=0,snow=0;
  const wxRainK=()=>rain,wxSnowK=()=>snow;
  ${r.slice(a,b)}
  const play=seconds=>{for(let i=0;i<seconds*hz;i++)updateLens(T,time+=1/hz)};
  updateLens(T,0);
  rain=.9;play(11);
  assert.ok(LENS.shell>.86&&LENS.wet>.48);
  const soaked=LENS.shell;
  WORLD.boxes.push({x0:-1,x1:1,y0:2,z0:-1,z1:1});
  play(7);assert.equal(LENS.cover,1);assert.ok(LENS.wet<.19&&LENS.shell>.51);
  WORLD.boxes.length=0;rain=0;snow=1;
  play(22);assert.ok(LENS.powder>.82);
  const frost=LENS.powder,wet=LENS.shell;
  WORLD.boxes.push({x0:-1,x1:1,y0:2,z0:-1,z1:1});
  play(6);assert.ok(LENS.powder<frost*.46&&LENS.shell>wet);
  const thaw=LENS.shell;
  const still=LENS.powder;
  BOW.kick=.5;play(.2);assert.ok(LENS.powder<still*.78);
  T.pr=1;play(1);assert.equal(LENS.shell,0);assert.equal(LENS.powder,0);
  return [soaked,frost,thaw];`);
const ref=run(60,assert);
for(const hz of [24,30,48,75,90,120,165]){
  run(hz,assert).forEach((v,i)=>assert.ok(Math.abs(ref[i]-v)<.018));
}
console.log('Rain, shelter, snow and melt passed from 24 to 165 Hz');
