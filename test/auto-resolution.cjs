// Run the production controller against fixed frame schedules, including
// a sustained GPU limit, a one-off hitch, and a vsync-limited recovery.
const fs=require('node:fs'),assert=require('node:assert/strict');
const game=fs.readFileSync('src/game.js','utf8');
const a=game.indexOf('const AUTO_RATIOS'),b=game.indexOf('const FRAME_ERR',a);
assert.ok(a>0&&b>a);
const document={},window={},GAME={state:'playing'},SETTINGS={quality:3,res:'auto'};
const {trackBudget,PERF:p}=new Function('window','document','GAME','SETTINGS',
  game.slice(a,b)+'return {trackBudget,PERF}')(window,document,GAME,SETTINGS);
let frames=0;
const run=(count,hz=60)=>{
  for(let i=0;i<count;i++){
    trackBudget(typeof hz==='function'?hz(i):1/hz);
    assert.ok(p.scale>=.25&&p.scale<=1&&p.pressure>=0&&p.pressure<=1);
  }
  frames+=count;
};
run(600,i=>i%120===30?.33:1/60);
assert.equal(p.level,0);
run(60,i=>i%3===2?1/30:1/60);
assert.ok(p.pressure>.55&&p.scale===1,'Drop secondary cost before resolution');
run(60,48);assert.ok(p.scale<1);assert.equal(p.level,2);
run(360);assert.equal(p.level,1);
run(60,45);assert.equal(p.level,2);
assert.equal(p.hold,12,'Limit repeated probes');
run(600);assert.equal(p.level,2);
run(120,120);assert.equal(p.level,0);
run(20,22);assert.equal(p.level,2);
run(160,18);assert.equal(p.scale,.25);
SETTINGS.res=85;run(160,18);
assert.ok(p.scale===1&&p.pressure===0&&!p.reduced);
SETTINGS.res='auto';run(60,30);assert.equal(p.level,1);
SETTINGS.quality=2;
document.hidden=true;run(360,24);
document.hidden=false;GAME.state='paused';run(180,24);
GAME.state='playing';window.__NQ_CAPTURE=1;run(120,16);
assert.ok(p.level===0&&p.n===0);
console.log('Auto resolution passed',frames,'frame intervals');
