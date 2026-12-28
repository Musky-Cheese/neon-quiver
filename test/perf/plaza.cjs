// From the repo root, with Playwright and Google Chrome installed:
//   node test/perf/plaza.cjs local
//   node test/perf/plaza.cjs gh cf
// Use PROF=1 separately for GPU queries. Timing arrays are mean, median,
// p95, p99 and max. Frame intervals come from browser rAF timestamps.
// CPU is wall time in step + renderOnce (including the HUD and submission).
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'), out=path.join(root,'test/out');
const sites={local:'http://localhost/index.html',cf:'https://neon-quiver.pages.dev/',gh:'https://musky-cheese.github.io/neon-quiver/'};

const sum=a=>a.reduce((x,y)=>x+y,0),pct=(a,k)=>a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*k)-1],rd=x=>+x.toFixed(2);
function summary(rows){
 const dt=rows.map(x=>x.dt),keys=['dt','cpu','step','render','draws','tris'];
 const desc={};
 for(const k of keys){let v=rows.map(x=>x[k]);desc[k]=[rd(sum(v)/v.length),...[.5,.95,.99,1].map(n=>rd(pct(v,n)))];}
 return {n:dt.length,fps:rd(dt.length*1000/sum(dt)),over25:dt.filter(t=>t>25).length,over50:dt.filter(t=>t>50).length,
   ...desc,sizes:rows.reduce((o,r)=>(o[r.size]=(o[r.size]||0)+1,o),{}),newPrograms:sum(rows.map(r=>r.newPrograms)),worst:dt.indexOf(Math.max(...dt))};
}
async function measure({mode,frames,warm}){
 const N=NQ,{GAME:G,PLAYER:P,PERF:F,renderer:R,GPU_PROF:gp}=N;
 const next=()=>new Promise(requestAnimationFrame);
 // The regular callback runs trackBudget before checking noLoop. Drive
 // identical simulation steps per rAF while leaving its real clock intact.
 N.noLoop(true);N.freeze(false);let seed=1234;Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 G.time=100;G.playT=0;N.play();N.clear();G.wave=4;G.interT=1e6;G.intermission=true;G.bannerT=0;
 N.pose({x:0,z:26,y:0,yaw:0,pitch:-.04,roll:0});
 Object.assign(N.WX,{state:'rain',forced:'rain',precip:.68,snow:0,wet:1,cover:0,flash:0});
 for(let i=0;i<12;i++)N.spawnZombie(i%6===0?'brute':'walker',((i%6)-2.5)*2.2,4-Math.floor(i/6)*3,4);
 const rows=[],history=[];let last=await next(),events=performance.getEntriesByType('resource').length;
 for(let i=-warm;i<frames;i++){
  const phase=(i<0?i/warm:i/frames)*Math.PI*2;
  N.pose({x:1.8*Math.sin(phase),z:22+4*Math.cos(phase),yaw:.58*Math.sin(phase),pitch:-.04,vy:0,vx:0,vz:0,y:0,hp:P.maxHp});
  if(mode!=='auto'){
   // Pin a controller step without switching Ultra to fixed supersampling.
   Object.assign(F,{level:3,n:0,acc:0,late:0,scale:.84**2,pressure:.731});
  }
  if(i===0){gp.acc={};events=performance.getEntriesByType('resource').length}
  R.info.reset();const pr=R.info.memory.programs;
  const t=performance.now();N.step(1/60);const t1=performance.now();N.renderOnce();const t2=performance.now();
  const entry={i,cpu:t2-t,step:t1-t,render:t2-t1,draws:R.info.render.drawCalls,tris:R.info.render.triangles,newPrograms:R.info.memory.programs-pr,
    size:N.R3.W+'x'+N.R3.H,level:F.level,reduced:F.reduced,life:P.hp};
  const now=await next();entry.dt=+(now-last).toFixed(3);last=now;
  (i<0?history:rows).push(entry);
 }
 const passes={};for(const [k,v] of Object.entries(gp.acc))passes[k]=[+(v.s/v.n).toFixed(3),v.n];
 return {rows,history,passes,requests:performance.getEntriesByType('resource').slice(events).map(e=>e.name),district:P.district.name,active:G.state,alive:N.ZOMBIES.length,weather:N.WX.state};
}

async function run(browser,site){
  if(!Object.hasOwn(sites,site))throw Error('Choose local, cf or gh');
  const page=await browser.newPage({viewport:{width:1920,height:951},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
  page.on('requestfailed',r=>errors.push(r.url()));
  if(site==='local')await page.route('**/*',route=>{
    const u=new URL(route.request().url()), file=path.resolve(root,'.'+u.pathname);
    if(u.hostname!=='localhost'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.addInitScript(()=>{
    localStorage.nq_settings=JSON.stringify({v:2,quality:3,look:'noir',sharpness:.65,res:'auto',camera:'body',readout:'field',music:false});
    let s=155;
    Math.random=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
    performance.setResourceTimingBufferSize(3000);
  });
  await page.goto(sites[site]+'?gpu=webgpu'+(process.env.PROF?'&prof=1':''),{timeout:60000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.NQ_READY&&NQ.ULTRA.state==='ready'&&NQ.REFLECT.ready&&window.NQ_MZ_READY,
    null,{timeout:180000,polling:350});
  await page.waitForLoadState('networkidle',{timeout:60000});
  const info=await page.evaluate(()=>{
    const adapter=NQ.renderer.backend.device?.adapterInfo;
    return {settings:NQ.SETTINGS,backend:NQ.backend(),browser:navigator.userAgent,gpu:[adapter?.vendor,adapter?.architecture],
      version:performance.getEntriesByType('resource').find(x=>x.name.includes('game.js?'))?.name};
  });
  if(info.backend!=='webgpu')throw Error('WebGPU unavailable');
  console.log(site,info);
  for(const mode of ['auto','84']){
    const raw=await page.evaluate(measure,{mode,warm:180,frames:360});
    const stats=summary(raw.rows);
    console.log(site,mode,stats,raw.passes);
    fs.writeFileSync(path.join(out,'plaza-'+site+'-'+mode+'.json'),JSON.stringify({site,mode,info,errors,stats,...raw}));
    if(errors.length||raw.requests.length||raw.active!=='playing'||raw.alive!==12||
        (mode==='84'&&stats.sizes['1612x798']!==360)){
      throw Error('Unmatched gameplay run '+JSON.stringify({errors,requests:raw.requests,state:raw.active,alive:raw.alive}));
    }
  }
  await page.close();
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    for(const site of process.argv.length>2?process.argv.slice(2):['local'])await run(browser,site);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
