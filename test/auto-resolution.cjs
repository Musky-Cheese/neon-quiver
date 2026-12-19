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
run(180);assert.ok(!p.probe,'Native resolution was stable for three windows');
assert.equal(p.hold,6,'A new scene gets a fresh chance to recover');
run(20,22);assert.equal(p.level,2);
run(160,18);assert.equal(p.scale,.25);
SETTINGS.res=85;run(160,18);
assert.ok(p.scale===1&&p.pressure===0&&!p.reduced);
SETTINGS.res='auto';run(60,30);assert.equal(p.level,1);
// A little over budget every second shouldn't count as spare time. The
// initial slowdown represents a busy exterior on a vsync-limited display.
const occasional=i=>i%60===35?1/30:1/60;
run(60,45);assert.equal(p.level,2);
run(180,occasional);assert.equal(p.level,2,'Stay put for a brief cluster of misses');
run(60,occasional);assert.equal(p.level,3,'Notice repeated single misses');
run(300);assert.equal(p.level,3,'Require a full clean probe interval');
run(60);assert.equal(p.level,2);
run(120,i=>i%30===6?1/30:1/60);
assert.equal(p.level,3,'Back out of an upgrade when a few frames miss each second');
assert.equal(p.hold,12);
run(420,i=>i===175?1/30:1/60);
assert.equal(p.level,3,'A stray hitch should neither escalate nor accelerate recovery');
run(480);assert.equal(p.level,2,'Return to higher resolution after a clean stretch');
SETTINGS.quality=2;
document.hidden=true;run(360,24);
document.hidden=false;GAME.state='paused';run(180,24);
GAME.state='playing';window.__NQ_CAPTURE=1;run(120,16);
assert.ok(p.level===0&&p.n===0);
window.__NQ_CAPTURE=0;
p.basePixels=1920*1080;
// Averaging 48 FPS by missing every fourth 60 Hz refresh is
// different from an even 48 Hz cap.
run(840,i=>i%4===1?1/30:1/60);
assert.equal(p.level,4,'Persistent small misses on High should not collapse to 540p');
run(120);assert.equal(p.level,3,'Recover detail quickly after sustained pressure');
run(200,20);assert.equal(p.level,7,'Very slow devices can use the final steps');
run(480,110);assert.equal(p.level,0);
// A 30 Hz cap is indistinguishable from missed vblanks until several
// lighter steps fail to buy a single faster frame. Then probe back up.
for(const hz of [23.976,24,25,29.97,30,40,45,48,50]){
  run(180, i=>1/hz+Math.sin(i*2.5)*.00014);
  assert.ok(p.level>=2,'Still respond to genuine initial load');
  run(420,i=>i%75===7?Math.min(.049,2/hz):1/hz);
  assert.equal(p.level,0,'Regain detail at a fixed presentation cadence');
  run(180,hz);assert.equal(p.level,0,'Hold stable '+hz+' Hz');
  run(60,60);assert.ok(!p.locked);
}
run(180,30);run(120,40);
assert.ok(p.level>0,'A change in cadence is a real improvement');
run(420,120);assert.equal(p.level,0);
run(720,i=>i%3===0?1/60:1/30);
assert.ok(p.level>=3&&!p.locked,'A variable load is not a cap');
run(600,120);assert.equal(p.level,0);
run(360,30);assert.ok(p.locked);
run(60,i=>i%8===0?.05:1/30);
assert.ok(!p.locked&&p.floor>0,'Restore a safe step when recovery is too expensive');
const threshold=p.floor;
run(720,30);assert.equal(p.level,threshold,'Keep the last sustainable quality');
run(960,30);assert.equal(p.level,0,'Regain full detail when the cap persists');
run(60,20);assert.ok(!p.locked&&p.level>=4);
console.log('Auto resolution passed',frames,'frame intervals');
