// Capture the same in-game views from two builds. ORIGINAL selects the baseline bundle.
const fs = require('fs'), path = require('path');
const { chromium } = require(require.resolve('playwright', {paths:[path.resolve('tools/fal_assets')]}));
const [out, api = 'webgpu', quality = '2'] = process.argv.slice(2);
if (!out || !['webgpu','webgl'].includes(api) || !['1','2','3'].includes(quality))
  throw Error('Usage: node test/assets.cjs <output> [webgpu|webgl] [1|2|3] [baseline-bundle-dir]');
const views = [
  // player x/z, focus x/y/z
  ['police', 10.35, -17.8, 15, .87, -17],
  ['vending', 17.7, -36.05, 19, 1.08, -38.8],
  ['cart', 102.38, 8.19, 104, 1.27, 5],
  ['police-side', 14.55, -21.6, 15, .87, -17],
  ['vending-side', -17.9, 35.85, -16.75, 1.05, 38.8],
  ['cart-side', 89.75, -.88, 88, 1.28, -4],
];
async function setup(browser, out, original){
    fs.mkdirSync(out, {recursive: true});
    const p = await browser.newPage({viewport:{width:1440,height:900}});
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    p.on('console', m=>{if (m.type()==='error'||m.text().includes('Using original street prop')) errors.push(m.text().slice(0,220));});
    await p.route('**/*', r=>{
      const u = new URL(r.request().url());
      let file = path.resolve('.'+u.pathname);
      if(u.hostname!=='localhost'||!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))
        return r.fulfill({status:404});
      if(original && ['/index.html','/game.js'].includes(u.pathname))
        file = path.resolve(original,'.'+u.pathname);
      return r.fulfill({path:file});
    });
    await p.addInitScript(q=>{
      window.__NQ_CAPTURE = 1; window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({v:2, look:'neon', quality:+q, res:100});
      let s=155;
      Math.random = () => (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
    },quality);
    await p.goto('http://localhost/index.html?gpu='+api);
    await p.waitForFunction(()=>window.NQ_READY,null,{timeout:480000});
    await p.waitForFunction(()=>window.NQ_MZ_READY && NQ.ULTRA.state==='ready',null,{timeout:120000});
    const layout = await p.evaluate(()=>{
      const N=NQ;
      N.noLoop(true); N.play(); N.clear(); N.DBG.noVM=true;
      N.renderer.info.autoReset=false;
      Object.assign(N.GAME,{toSpawn:0,intermission:true,interT:1e9});
      Object.assign(N.WX,{state:'rain',forced:'rain',wet:.9,precip:.48,snow:0,cover:0,flash:0});
      const W=N.WORLD;
      return {boxes:W.boxes,circles:W.circles,nav:[...N.NAV.block],ads:N.ADS.slots.map(s=>s.sign?.m),
        cars:W.carSpots,supplies:W.supplies,steam:W.steam};
    });
    const geometryHash=require('crypto').createHash('sha256').update(JSON.stringify(layout,(k,v)=>k==='_wq'?undefined:v)).digest('hex');
    const device=await p.evaluate(async()=>{
      const info=NQ.renderer.backend.device?.adapterInfo;
      return {browser:navigator.userAgent,vendor:info?.vendor,architecture:info?.architecture};
    });
    const report={device,geometryHash,views,quality,api:await p.evaluate(()=>NQ.backend()),errors,results:[]};
    console.log(geometryHash,layout.boxes.length,layout.circles.length,layout.nav.length,report.api);
    if(report.api!==(api==='webgpu'?api:'webgl2'))throw Error('Incorrect backend');

    async function start(shot) {
      await p.evaluate(async ([name,x,z,tx,ty,tz])=>{
        const N=NQ,R=N.renderer;
        const sync=()=> R.backend.device ? R.backend.device.queue.onSubmittedWorkDone() : R.backend.gl.finish();
        const yaw=Math.atan2(x-tx,z-tz),pitch=Math.atan2(ty-N.PLAYER.eyeH,Math.hypot(x-tx,z-tz));
        N.GAME.time=7;
        N.pose({x,y:0,z,yaw,pitch,roll:0,dead:false,vx:0,vz:0,vy:0,fov:65});
        Object.assign(N.LENS,{t:7,wet:0,run:0,frost:0,chk:0});
        N.setTheme('neon');
        for(let i=0;i<18;i++){ N.renderOnce(); await sync(); }
        window.measureBatch=async()=>{
          const calls=R.info.render.drawCalls,tris=R.info.render.triangles,t=performance.now();
          for(let j=0;j<10;j++)N.renderOnce();
          await sync();
          return [(performance.now()-t)/10,(R.info.render.drawCalls-calls)/10,(R.info.render.triangles-tris)/10];
        };
      },shot);
    }
    async function capture(name,rows){
      const {camera,data}=await p.evaluate(()=>{
        NQ.renderOnce();
        return {camera:[...NQ.camera.matrixWorld.elements],data:document.getElementById('gl').toDataURL().split(',')[1]};
      });
      const samples=rows.map(r=>r[0]);
      const avg=k=>rows.reduce((sum,r)=>sum+r[k],0)/rows.length;
      const stats={name,camera,samples,ms:[...samples].sort((a,b)=>a-b)[Math.floor(rows.length/2)],
        calls:avg(1),triangles:avg(2)};
      console.log(name,original?'before':'after',stats.ms.toFixed(2),Math.round(stats.triangles));
      fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data,'base64'));
      report.results.push(stats);
    }
    async function finish(b){
      report.assets=await p.evaluate(()=>NQ.scene.children.filter(m=>m.name.startsWith('street-asset-')).map(m=>m.name));
      report.layoutCounts={boxes:layout.boxes.length,circles:layout.circles.length,nav:layout.nav.length};
      report.lods=await p.evaluate(()=>{
        const N=NQ;
        return N.scene.children.filter(m=>m.name.startsWith('street-asset-')).map(m=>{
          const transform=new N.THREE.Matrix4();
          m.getMatrixAt(0,transform);
          const [x,,z]=transform.elements.slice(12,15);
          const levels=[4,22,80,4].map(offset=>{
            N.pose({x,y:0,z:z+offset,yaw:0,pitch:0,roll:0,dead:false,vx:0,vz:0,vy:0,fov:65});
            N.renderOnce();
            return m.getGeometryIdAt(0);
          });
          return {kind:m.name,count:m.instanceCount,levels};
        });
      });
      console.log(report.lods);
      // Exercise actual animated walkers after all timed samples and captures.
      report.walkers=await p.evaluate(()=>{
        const N=NQ;
        N.clear();
        N.pose({x:10,z:-17.8,y:0,yaw:-Math.PI/2,pitch:0,roll:0});
        const starts=[[16,-14],[18,-19],[15,-21]];
        let seed=191;
        Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        const walkers=starts.map(([x,z])=>N.spawnZombie('walker',x,z,1));
        for(let tick=0;tick<120;tick++){
          N.step(1/60);
          if(tick%4===0)N.renderOnce();
        }
        return walkers.map((z,i)=>({gait:z.gait,displacement:Math.hypot(z.x-starts[i][0],z.z-starts[i][1]),
          head:[...z.head],position:[z.x,z.y,z.z]}));
      });
      if(report.walkers.some(z=>!(z.displacement>.05)||z.head.some(n=>!Number.isFinite(n))))
        errors.push('Walker simulation failed');
      if (b) {
        if (geometryHash!==b.geometryHash) errors.push('Collision, navigation or layout regression');
        if (b.api!==report.api || b.quality!==quality || b.results.length!==views.length ||
            report.results.some((row,i)=>JSON.stringify(row.camera)!==JSON.stringify(b.results[i].camera)))
          errors.push('Camera or renderer mismatch');
      }
      if (!original && (report.lods.length!==3 ||
          report.lods.some(r=>r.levels.join(',')!=='0,1,2,0'))) errors.push('Street asset LOD test failed');
      fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
      if(errors.length)throw Error(errors.join('\n'));
      return report;
    }
    return {start,capture,finish,sample:()=>p.evaluate(()=>window.measureBatch())};
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
  try {
    const pair=process.argv[5];
    const runs=pair ? [await setup(browser,path.join(out,'before'),pair),await setup(browser,path.join(out,'after'))]
                    : [await setup(browser,out,process.env.ORIGINAL)];
    for (const shot of views) {
      const rows=runs.map(()=>[]);
      for(const run of runs)await run.start(shot);
      // Alternate the order for each batch. Only one page renders at a time.
      for(let i=0;i<(pair?15:7);i++){
        for(let j=0;j<runs.length;j++){
          const k=(i+j)%runs.length;
          rows[k].push(await runs[k].sample());
        }
      }
      for(const [k,run] of runs.entries())await run.capture(shot[0],rows[k]);
    }
    let baseline=process.env.BASELINE_REPORT && JSON.parse(fs.readFileSync(process.env.BASELINE_REPORT,'utf8'));
    for (const run of runs)baseline=await run.finish(baseline);
  } finally {await browser.close();}
})();
