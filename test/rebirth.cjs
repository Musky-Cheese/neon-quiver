// Tests may read vertices the game releases once they are on the card. KEEPGEO=0 runs one the way it ships.
// Run from the game root under Playwright. No network, overlays or camera mods.
const fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright');
const [dest, api='webgpu', task='capture', ...names]=process.argv.slice(2);
const root=path.resolve(process.env.ORIGINAL || '.'), out=path.resolve(dest);
fs.mkdirSync(out,{recursive:true});
const save=(name,data)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data));
const shots={
 plaza:[0,26,0,-.04], fountain:[8,13,.57,.19], entrance:[1,-55,0,.13], gates:[1,-79,0,.01], yard:[-16,-95,-.85,.08],
 hall:[0,-108,0,.09],throat:[-10,-126,0,.02], metro:[-110,-93,-.67,0],freight:[60,-97,-1.57,.02],
 platform:[1,-141,.91,.025,.44],carriage:[2,-148.75,1.57,-.03,.44],
 warrens:[-88,1,1.57,.15],arcade:[-112,0,2.63,.23],housing:[-67,0,1.57,.09],
 market:[80,1,-1.61,0], ramen:[79,-9,-.47,-.12],skewers:[84,-10,-.10,-.19],vendor:[89,-10,.1,-.14],
 food:[99,-6,-.28,-.13],produce:[95,9,-2.49,-.1], fabric:[103,23,.46,.09],
 customs:[150,3,-1.4,0], cargo:[183,-7,.59,.03], docks:[208,0,-1.27,.13], crane:[213,-15,-1.01,.34],
 warehouse:[195,-32,.98,0], suburbs:[-15,116,1.55,0],garden:[0,196,0,-.025],refinery:[168,116,-1.57,.06],
 nexus:[-91,65,Math.PI+.47,.17], emergency:[-78,90,1.65,.04], reception:[-104,93,Math.PI,.06],
 atrium:[-101,102,2.75,.13],ward:[-112,111,1.57,-.1],theatre:[-117,112,Math.PI,0,4.2],
 research:[-104,118,Math.PI,0,8.4], transfer:[-53,116,1.57,0],
 ...require('./rebirth-cameras.json'),...JSON.parse(process.env.SHOTS||'{}')
};
const tours={
 approach:[1,-53,0,0,6],market:[79,1,-Math.PI/2,0,6],alley:[-67,0,Math.PI/2,0,7],port:[148,0,-Math.PI/2,0,7],
 metro:[-90,-44,0,0,5],freight:[58,-98,-Math.PI/2,0,6],plaza:[0,30,0,0,4],
 ...JSON.parse(process.env.TOURS||'{}')
};
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
 try{
 const errors=[],height=+(process.env.H||720),width=Math.round(height*16/9);
 const p=await b.newPage({viewport:{width,height}});
 if(process.env.SHADER_STATS)await p.addInitScript(require('./shader-budget.cjs').install,!!process.env.BASE_LIMITS);
 if(process.env.BOOT_TRACE)await p.addInitScript(require('./overcharge-profile.cjs'));
 if(process.env.DIAG){
   const stages=[];
   p.on('console',m=>{
     const line=m.text().slice(0,240);
     if(line.startsWith('Start')||m.type()==='warning'||m.type()==='error'){
       stages.push([Date.now(),line]);
       if(stages.length>300)stages.shift();
       save('stages',stages);
     }
     console.log(m.type(),line);
   });
 }
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,500))});
 p.on('console',m=>{if(m.type()==='error'||/Using original street|car load failed|tree load failed|prop load failed|shader warm-up/.test(m.text())){errors.push(m.text().slice(0,300));console.error(errors.at(-1))}});
 let bytes=0;
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),fn=path.resolve(root,'.'+u.pathname);
  if(u.hostname!=='localhost'||!fn.startsWith(root+path.sep)||!fs.existsSync(fn)) return r.abort();
  bytes+=fs.statSync(fn).size;
  if(process.env.NORMAL_REFERENCE&&u.pathname==='/game.js')
    return r.fulfill({contentType:'text/javascript',body:require('./normal-packing.cjs').instrument(fs.readFileSync(fn,'utf8'))});
  if(process.env.PROBE_BAKE&&u.pathname==='/game.js')
    return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(fn,'utf8')+'\nwindow.probeTools=()=>({centres:REF_CENTRES,tile:reflectionTile,W:REF_W,H:REF_H,cubeCam,envFace,envHide,pmrem,capRT,PL,AIR});'});
  if(process.env.KEY_TRACE&&u.pathname==='/game.js')
    return r.fulfill({contentType:'text/javascript',body:require('./overcharge-trace.cjs').instrument(fs.readFileSync(fn,'utf8'))});
  if(process.env.SURVEY&&u.pathname==='/game.js')
    return r.fulfill({contentType:'text/javascript',body:require('./overcharge-survey.cjs').instrument(fs.readFileSync(fn,'utf8'))});
  return r.fulfill({path:fn});
 });
 await p.addInitScript(({look,q})=>{
   window.__NQ_CAPTURE=window.__NQ_CAPTURE_DPR=1;
   // Fail fast on boot exceptions. A broken geometry builder can throw
   // before the title's error panel even exists.
   window.addEventListener('error',e=>{if(e.error)window.__NQ_TEST_ERR=e.error.stack||e.message});
   window.addEventListener('unhandledrejection',e=>{window.__NQ_TEST_ERR=e.reason?.stack||String(e.reason)});
   const observe=()=>{const hint=document.getElementById('loading'); const info=JSON.stringify([window.NQ_BOOT,hint?.innerText]);
     if(!window.NQ_READY && window.lastInfo!==info){window.lastInfo=info;console.debug('Start',info)}};
   const poll=setInterval(()=>window.NQ_READY?clearInterval(poll):observe(),1000);
   localStorage.nq_settings=JSON.stringify({v:2,quality:q,res:100,look});
   let s=155;Math.random=()=> (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
 },{look:process.env.LOOK||'neon',q:+(process.env.Q||2)});
 const t0=Date.now();
 await p.goto('http://localhost/index.html?gpu='+api+(process.env.AA?'&aa='+process.env.AA:'')+(process.env.PROFILE?'&prof=1':'')+(task==='test'&&process.env.KEEPGEO!=='0'?'&keepgeo=1':''));
 if(process.env.TEST_TITLE){
   await p.waitForFunction(()=>document.querySelector('#playBtn:disabled')&&document.querySelector('#loading').hidden,null,{timeout:90000});
   await p.click('#openSettings');
   await p.locator('#sens').press('ArrowRight');
   const state=await p.evaluate(()=>({locked:document.querySelector('#playBtn').disabled,label:document.querySelector('#playBtn').textContent,
      sens:NQ.SETTINGS.sens,ready:!!window.NQ_READY}));
   if(state.ready||!state.locked||state.sens!==1.05)throw Error(JSON.stringify(state));
   await p.click('#closeDetails');
   save('interactive',state);
   await p.screenshot({path:path.join(out,'loading.jpg'),type:'jpeg',quality:92});
 }
 await p.waitForFunction(()=>window.__NQ_TEST_ERR||window.NQ_READY||document.querySelector('#sysErr:not([hidden]),#nogl:not([hidden])'),null,{timeout:480000});
 const bootError=await p.evaluate(()=>window.__NQ_TEST_ERR);
 if(bootError)throw Error(bootError);
 if(!await p.evaluate(()=>window.NQ_READY))throw Error(await p.locator('#sysErr:visible,#nogl:visible').first().innerText());
 const ready=Date.now()-t0;
 if(process.env.TEST_TITLE&&await p.locator('#playBtn').isDisabled())throw Error('Play stayed disabled');
 if(process.env.KEY_TRACE)save('ready-keys',await p.evaluate(()=>Object.fromEntries(['vertex','fragment'].map(k=>[k,[...NQ.renderer._pipelines.programs[k].keys()]]))));
 if(process.env.BOOT_TRACE)save('startup',await p.evaluate(()=>bootReport()));
 await p.waitForFunction(()=>NQ.ULTRA.state==='ready'&&window.NQ_MZ_READY,null,{timeout:240000});
 if(task==='launch'){
   await require('./launch.cjs')(p,name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:95}));
   save('launch',{api,ready,bytes,errors});
   if(errors.length)process.exitCode=1;
   return;
 }
 // Capture the real opening behind the loader, before Play clears its actors.
 if(task==='arrival'){
  const data=await p.evaluate(()=>{
   NQ.noLoop(true);
   NQ.run(50);
   for(let i=0;i<12;i++)NQ.renderOnce();
   return document.querySelector('#gl').toDataURL('image/webp',.924);
  });
  if(!data.startsWith('data:image/webp;')||errors.length)throw Error('Arrival capture failed '+errors.join(','));
  fs.writeFileSync(path.join(out,'arrival.webp'),Buffer.from(data.split(',')[1],'base64'));
  return;
 }
 const meta=await p.evaluate(snow=>{
  const N=NQ, {device,gl}=N.renderer.backend;
  N.noLoop(true);N.play();
  window.resetScene=([x,z,yaw,pitch=0,y=0])=>{
   N.clear();Object.assign(N.GAME,{toSpawn:0,intermission:true,interT:1e6,time:7});
   Object.assign(N.WX,snow ? {state:'snow',forced:'snow',precip:.55,snow:1,wet:.35,cover:.8,flash:0}
     : {state:'rain',forced:'rain',precip:.6,snow:0,wet:1,cover:0,flash:0});
   window.home={x,z,yaw,pitch,y,roll:0,vmIn:1,vx:0,vy:0,vz:0,grounded:true};
   N.pose(home);N.run(10);N.pose(home);
  };
  window.snap=()=>document.querySelector('#gl').toDataURL('image/jpeg',.94).split(',')[1];
  return {api:N.backend(),device:device?[device.adapterInfo.vendor,device.adapterInfo.architecture]:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
   warm:N.R3.warm, quality:N.SETTINGS.quality,look:N.SETTINGS.look,boxes:N.WORLD.boxes.length,walk:N.NAV.walk.length,ads:N.ADS.slots.length};
 },process.env.SNOW==='1');
 Object.assign(meta,{browser:b.version(),width,height,ready,bytes,errors});
 console.log(meta);
 if(meta.api!==(api==='webgl'?'webgl2':'webgpu')) throw Error('Backend mismatch');
 save(task+'-meta',meta);
 if(task==='capture'){
  save('map',await p.evaluate(()=>{
   const {boxes,circles,supplies,navBlocks}=NQ.WORLD,{w,h,x0,z0,cell,walk}=NQ.NAV;
   return {boxes,circles,supplies,navBlocks,w,h,x0,z0,cell,walk,districts:NQ.DISTRICTS};
  }));
  for(const name of names.length?names:Object.keys(shots)){
   const img=await p.evaluate(coords=>{resetScene(coords);for(let i=0;i<12;i++)NQ.renderOnce();return snap()},shots[name]);
   fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(img,'base64'));console.log(name);
  }
 }else if(task==='tour'){
  for(const name of names.length?names:Object.keys(tours)){
   const [x,z,yaw,y,secs,keys=[]]=tours[name],dir=path.join(out,name);fs.mkdirSync(dir,{recursive:true});
   await p.evaluate(a=>{resetScene(a);for(let i=0;i<10;i++)NQ.renderOnce()},[x,z,yaw,0,y]);
   await p.keyboard.down('w');
   const trace=[];
   for(let i=0;i<secs*24;i++){
    const [jpg,point]=await p.evaluate(({i,keys,yaw})=>{
      const N=NQ,P=N.PLAYER,t=i/24;
      let a=[0,yaw,0],b;
      for(const k of keys){if(k[0]>t){b=k;break}a=k}
      const f=b?(t-a[0])/(b[0]-a[0]):0,u=f*f*(3-2*f);
      P.yaw=a[1]+u*((b||a)[1]-a[1]);P.pitch=(a[2]||0)+u*(((b||a)[2]||0)-(a[2]||0));
      N.run(3,1/72);N.renderOnce();
      return [snap(),[P.x,P.z,P.y,P.yaw]];
    },{i,keys,yaw});
    trace.push(point);fs.writeFileSync(path.join(dir,String(i).padStart(5,'0')+'.jpg'),Buffer.from(jpg,'base64'));
   }
   await p.keyboard.up('w');save(name,trace);console.log(name,trace.at(-1));
  }
 }else if(task==='test'){
   const run=require(path.resolve(names[0]));await run(p,save);
 }
 save(task+'-meta',meta);
 if(errors.length)process.exitCode=1;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
