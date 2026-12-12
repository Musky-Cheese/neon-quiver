const fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright');
// From the game root, run node test/compare.cjs capture webgpu 2.
// MOTION=1 records the three animated paths. QUICK=1 limits the static sweep.
const [tag, api = 'webgpu', q = '2'] = process.argv.slice(2),
  out = path.resolve(tag || 'capture');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'metrics.jsonl'), '');
const errors = [];
const note = (e) => {
  errors.push(String(e).slice(0, 800));
  console.error(errors.at(-1));
};
const spots = [
  ['plaza', 0, 26, 0, -0.055],
  ['cars', -16, 15, 2.05, -0.09],
  ['crossing', 7, 21, 0.55, -0.15],
  ['market', 96, 6, 1.57, -0.02],
  ['yard', 4, -83, 0.35, 0.04],
  ['garden', 0, 196, 0, -0.02],
  ['warrens', -107, 3, -1.22, 0.025],
  ['suburbs', 0, 110, 1.57, -0.02],
  ['docks', 196, -4, 1, 0],
  ['freight', 118, -100, 1.57, 0],
  ['metro', -113, -96, 0, 0],
  ['refinery', 168, 116, 1.57, 0],
  ['infected', 0, 30, 0, -0.06],
];
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    p.on('pageerror', note);
    p.on('console', (m) => {
      if (m.type() === 'warning') console.log(m.text().slice(0, 120));
      if (m.type() === 'error') note(m.text());
    });
    await p.route('**/*', (r) => {
      let u = new URL(r.request().url()),
        f = path.resolve('.' + u.pathname);
      if (u.hostname != 'localhost' || !f.startsWith(process.cwd() + path.sep) || !fs.existsSync(f))
        return r.fulfill({ status: 404 });
      if (process.env.ORIGINAL && ['/index.html', '/game.js'].includes(u.pathname))
        f = path.resolve(process.env.ORIGINAL, '.' + u.pathname);
      return r.fulfill({ path: f });
    });
    await p.addInitScript((q) => {
      window.__NQ_CAPTURE = 1;
      window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({ v: 2, quality: +q, res: 100 });
      let s = 155;
      Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    }, q);
    await p.goto('http://localhost/index.html?gpu=' + api + (api === 'webgl' ? '' : '&prof=1'));
    await p.waitForFunction(() => window.NQ_READY, {}, { timeout: 600000 });
    const info = await p.evaluate((q) => {
      const N = NQ;
      N.noLoop(true);
      N.SETTINGS.quality = +q;
      N.play();
      N.clear();
      N.GAME.toSpawn = 0;
      N.GAME.intermission = true;
      N.GAME.interT = 1e9;
      Object.assign(N.WX, {
        state: 'rain',
        forced: 'rain',
        precip: 0.6,
        snow: 0,
        wet: 1,
        cover: 0,
        flash: 0,
      });
      let { gl, device } = N.renderer.backend;
      return [
        N.backend(),
        gl
          ? gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
          : device.adapterInfo.description,
        device?.adapterInfo.vendor,
        N.renderer.backend.trackTimestamp,
        N.SETTINGS.quality,
      ];
    }, q);
    console.log(info);
    if (info[0] !== (api === 'webgl' ? 'webgl2' : 'webgpu')) throw Error('Unexpected backend');
    const layout = await p.evaluate(() => ({
      boxes: NQ.WORLD.boxes,
      circles: NQ.WORLD.circles,
      slots: NQ.ADS.slots.map((s) => [s.id, s.sign?.m || null]),
    }));
    const hash = require('crypto').createHash('sha256').update(JSON.stringify(layout)).digest('hex');
    // World queries mutate _wq, so compare the stable fields separately.
    const geometryHash = require('crypto')
      .createHash('sha256')
      .update(JSON.stringify(layout, (key, value) => (key === '_wq' ? undefined : value)))
      .digest('hex');
    const meta = {
      info,
      hash,
      geometryHash,
      ads: layout.slots.filter((s) => s[1]).length,
      browser: b.version(),
    };
    await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && window.NQ_MZ_READY, {}, { timeout: 90000 });
    const mode=process.argv[5]||'all';
    const cdp=await b.newBrowserCDPSession();
    async function cpu(){
      return (await cdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((s,x)=>s+x.cpuTime,0);
    }
    await p.evaluate(()=>{
      window.resetScene=(n,key)=>{
        const N=NQ; N.clear(); N.GAME.time=5;
        N.pose({x:0,z:30,y:0,yaw:0,pitch:-.13,hp:100,dead:false,vx:0,vz:0,vy:0});
        let s=606;
        Math.random=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
        for(let i=0;i<n;i++){
          const a=i*2.4,r=5+Math.sqrt(i)*1.75;
          const z=N.spawnZombie(i%4?'walker':'runner',Math.sin(a)*r,30-Math.cos(a)*r,4);
          z.yaw=-a;
        }
        if(key==='rush'){
          for(const [type,x,d] of [['walker',-1,5],['runner',1,10],['walker',0,9],['brute',-2,11]]){
            const z=N.spawnZombie(type,x,30-d,5);z.yaw=0;
          }
        }else if(key){
          const z=N.spawnZombie(key==='crawl'?'walker':key,0,30-({runner:11,brute:4.6,crawl:1.92,walker:5}[key]),5);
          z.yaw=0;
          if(key==='crawl') N.dmgTest(z,50,'legs',[0,.4,28.08],[0,0,-1]);
        }
      };
      window.flush=async()=>{const {device,gl}=NQ.renderer.backend;if(device)await device.queue.onSubmittedWorkDone();else gl.finish()};
    });
    if(mode!=='bench' && mode!=='check') for(const key of (mode==='quick'?['rush']:['rush','walker','runner','brute','crawl'])){
      const dir=path.join(out,key);fs.mkdirSync(dir,{recursive:true});
      await p.evaluate(k=>resetScene(0,k),key);
      const trace=[];
      for(let i=0;i<(key==='rush'?144:120);i++){
        const [img,state]=await p.evaluate(([key,i])=>{
          const N=NQ, P=N.PLAYER;
          if(key==='rush'&&i===20)N.shootAt(...N.ZOMBIES[0].b,7,.65);
          if(key==='rush'&&i===69)N.shootAt(...N.ZOMBIES[2].b,3,1);
          const pitch=key==='crawl'?-.69:key==='brute'?.08:-.15;
          N.pose({pitch,x:key==='rush'?Math.min(1.65,Math.max(0,(i-34)*.14)):0});
          N.run(2,1/48);N.renderOnce();
          return [document.getElementById('gl').toDataURL('image/jpeg',.93),[i,P.hp,...N.ZOMBIES.map(z=>[z.type,z.state,z.moveName,z.atkT,z.x,z.z,z.hitDone])]];
        },[key,i]);
        trace.push(state);fs.writeFileSync(path.join(dir,i+'.jpg'),Buffer.from(img.split(',')[1],'base64'));
      }
      fs.writeFileSync(path.join(dir,'trace.json'),JSON.stringify(trace));console.log(key,trace.at(-1)[1]);
    }
    if(['all','bench'].includes(mode))for(const n of [25,50,100,200]){
      await p.evaluate(async n=>{resetScene(n);for(let i=0;i<30;i++){NQ.step(1/60);NQ.renderOnce()}await flush()},n);
      let start=await cpu(),wall=performance.now();
      let data=await p.evaluate(async()=>{
        let times=[],sim=[];
        for(let i=0;i<150;i++){
          let t=performance.now();NQ.step(1/60);sim.push(performance.now()-t);NQ.renderOnce();await flush();times.push(performance.now()-t);
        }
        const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
        return {mean:mean(times),p95:[...times].sort((a,b)=>a-b)[142],over33:times.filter(v=>v>1000/30).length,sim:mean(sim),heapMB:performance.memory.usedJSHeapSize/1048576,times};
      });
      const cpuPct=(await cpu()-start)*1e5/(performance.now()-wall);
      const {times,...metrics}=data;console.log(n,metrics,cpuPct);
      fs.appendFileSync(path.join(out,'metrics.jsonl'),JSON.stringify({meta,n,cpuPct,...data})+'\n');
    }
    if(mode==='check') console.log(await p.evaluate(()=>Object.keys(NQ)));
    if(errors.length)throw Error(errors[0]);
  }finally{await b.close()}
})();

