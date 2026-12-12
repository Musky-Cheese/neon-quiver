// Run from the repository root. node test/looks.cjs <output> [webgpu|webgl] [quality] [quick|full]
// ORIGINAL may point to a production snapshot of index.html and game.js.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [out, api = 'webgpu', quality = '2', mode = 'full'] = process.argv.slice(2);
if (!out || !['webgpu', 'webgl'].includes(api) || !['1','2','3'].includes(quality) || !['quick','full'].includes(mode)) {
  throw Error('Usage: node test/looks.cjs <output> [webgpu|webgl] [1|2|3] [quick|full]');
}
const views = [
  ['plaza', 0.12, 14.45, -0.576, 0.25],
  ['street', 7, 21, 0.55, -0.15],
  ['market', 96, 6, 1.57, -0.02],
  ['garden', 0, 196, 0, -0.02],
  ['shelter', 3.2, -7, 0.53, 0.04],
  ['dry', 0.12, 14.45, -0.576, 0.25],
  ['approach', 0, 30, 0, -0.06],
  ['docks', 196, -4, 1, 0],
  ['snow', 7, 21, 0.55, -0.15],
];
const shots = views.filter(([name]) => mode === 'full' || ['plaza', 'street'].includes(name));
fs.mkdirSync(out, {recursive: true});
(async()=>{
  const browser = await chromium.launch({ channel:'chrome', args:['--enable-gpu','--ignore-gpu-blocklist'] });
  try {
    const p = await browser.newPage({viewport:{width:1440,height:688}});
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    p.on('console', m=>{if (m.type()==='error') errors.push(m.text().slice(0,220));});
    await p.route('**/*', r=>{
      const u = new URL(r.request().url());
      let file = path.resolve('.'+u.pathname);
      if(u.hostname!=='localhost'||!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))
        return r.fulfill({status:404});
      if(process.env.ORIGINAL && ['/index.html','/game.js'].includes(u.pathname))
        file = path.resolve(process.env.ORIGINAL,'.'+u.pathname);
      return r.fulfill({path:file});
    });
    await p.addInitScript(q=>{
      window.__NQ_CAPTURE = 1; window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({v:2, quality:+q, res:100});
      let s=155;
      Math.random = () => (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
    },quality);
    await p.goto('http://localhost/index.html?gpu='+api+(process.env.ORIGINAL ? '' : '&look=neon'));
    await p.waitForFunction(()=>window.NQ_READY,null,{timeout:480000});
    const meta = await p.evaluate(original=>{
      const N=NQ;
      if (!original) {
        if(document.getElementById('look').value!=='neon'||document.getElementById('look2').value!=='neon') throw Error('Preview selection');
        document.getElementById('sens').dispatchEvent(new Event('input'));
        if(JSON.parse(localStorage.nq_settings).look!=='noir') throw Error('Preview saved over preference');
      }
      N.noLoop(true); N.play(); N.clear();
      Object.assign(N.GAME,{toSpawn:0,intermission:true,interT:1e9});
      N.pose({x:0.12,y:0,z:14.45,yaw:-0.576,pitch:0.25});
      N.run(12,1/60);
      return {api:N.backend(),quality:N.SETTINGS.quality,looks:Object.keys(N.THEMES),ads:N.ADS.slots.filter(s=>s.sign?.m).length};
    },!!process.env.ORIGINAL);
    console.log(meta);
    const expected = ['noir', 'smog', 'amber', 'dawn', 'blackout', 'neon'];
    if (meta.api !== (api === 'webgl' ? 'webgl2' : api) || meta.quality !== +quality)
      throw Error('Unexpected graphics settings');
    if (expected.some(key => !meta.looks.includes(key))) throw Error('Missing Look');
    await p.waitForFunction(() => window.NQ_MZ_READY && NQ.ULTRA.state === 'ready', null, {timeout:120000});
    for(const [name,...camera] of shots){
      for(const look of ['neon',...meta.looks.filter(k=>k!=='neon')]){
        const data = await p.evaluate(async ({camera:[x,z,yaw,pitch],look,name})=>{
          const N=NQ, weather = ['snow','dry'].includes(name) ? name : 'rain';
          N.clear();
          const select = document.getElementById('look2');
          select.value = look;
          select.dispatchEvent(new Event('change'));
          if (document.getElementById('look').value!==look || N.SETTINGS.look!==look ||
              JSON.parse(localStorage.nq_settings).look!==look) throw Error('Look switch failed');
          N.GAME.time=5;
          Object.assign(N.WX, {state:weather, forced:weather, storm:0, flash:0,
            precip:weather==='dry' ? 0 : 0.75, wet:weather==='dry' ? 0 : 1,
            snow:weather==='snow' ? 1 : 0, cover:weather==='snow' ? 0.68 : 0});
          // Match the wet lens in live play. Start each shot with the same film
          // instead of carrying the last scene's rain or snow to a dry street.
          const wet = weather==='dry' ? 0 : weather==='snow' ? 0.19 : 0.54;
          Object.assign(N.LENS, {t:5, chk:0, cover:0, wet, run:weather==='rain' ? 0.54 : 0, frost:weather==='snow' ? 0.48 : 0});
          N.pose({x,y:0,z,yaw,pitch,roll:0,dead:false,vx:0,vz:0,vy:0,fov:78});
          if(name==='approach'){
            for (const [type,dx,d] of [['walker',-2.2,6],['runner',0.1,9],['brute',3.2,11]]){
              const a=N.spawnZombie(type,x+dx,z-d,5); a.yaw=0;
            }
          }
          for(let i=0;i<10;i++){
            N.step(1/60); N.renderOnce();
            await N.renderer.backend.device?.queue.onSubmittedWorkDone();
          }
          N.renderOnce();
          const t=N.THEMES[look];
          if(N.NQU.uNeon.value!==t.neon || N.GRADE_U.uExpo.value!==t.expo ||
             N.GPOST.bloom.threshold.value!==t.thr || (t.streak!==undefined &&
             (N.GRADE_U.uStreak.value!==t.streak || N.GRADE_U.uHal.value!==t.halation ||
              N.GRADE_U.uWhite.value!==t.white || N.GRADE_U.uStreakThr.value!==t.streakThr)))
            throw Error('Stale lighting after switching to '+look);
          return document.getElementById('gl').toDataURL('image/png').split(',')[1];
        },{camera,look,name});
        fs.writeFileSync(path.join(out,look+'-'+name+'.png'),Buffer.from(data,'base64'));
      }
      console.log(name);
    }
    fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify({...meta,views:shots,errors},null,2));
    if(errors.length)throw Error(errors.join('\n'));
  }finally{await browser.close();}
})();
