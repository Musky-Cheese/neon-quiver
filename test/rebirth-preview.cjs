// Against a running tools/review.py, with normal game boot and the live HUD.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,160));console.log(m.text().slice(0,360))}});
  p.on('response',r=>{if(r.status()>=400)errors.push(new URL(r.url()).pathname)});
  await p.goto('http://127.0.0.1:59827/?look=neon');
  await p.waitForFunction(()=>window.NQ_READY,null,{timeout:480000});
  await p.click('#openSettings');
  const modes=[];
  for(const [quality,res] of [['1','75'],['3','100'],['2','auto'],['1','85'],['2','auto']]){
    await p.selectOption('#quality',quality);await p.selectOption('#res',res);
    await p.waitForFunction(([q,r])=>NQ.SETTINGS.quality===+q&&String(NQ.SETTINGS.res)===r,[quality,res]);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    modes.push(await p.evaluate(()=>[NQ.SETTINGS.quality,NQ.SETTINGS.res,document.querySelector('#gl').width]));
  }
  console.log('ready',modes);
  await p.click('#closeDetails');
  await p.click('#playBtn');
  await p.waitForFunction(()=>NQ.GAME.state==='playing');
  const start=await p.evaluate(()=>[NQ.PLAYER.x,NQ.PLAYER.z]);
  await p.keyboard.down('w');
  const progress=await p.waitForFunction(([x,z])=>Math.hypot(NQ.PLAYER.x-x,NQ.PLAYER.z-z)>3||NQ.GAME.noLoop||NQ.GAME.state!=='playing',start,{timeout:12000}).then(()=>true,()=>false);
  const check=await p.evaluate(()=>({x:NQ.PLAYER.x,z:NQ.PLAYER.z,yaw:NQ.PLAYER.yaw,key:NQ.INPUT.keys.KeyW,loop:!NQ.GAME.noLoop,t:NQ.GAME.playT,state:NQ.GAME.state,visible:!document.hidden,locked:NQ.INPUT.locked}));
  console.log({progress,check});
  await p.keyboard.up('w');
  if(Math.hypot(check.x-start[0],check.z-start[1])<3)process.exitCode=1;
  await p.screenshot({path:path.join(out,'plaza-hud.jpg'),quality:94});
  const live=await p.evaluate(()=>({backend:NQ.backend(),look:document.getElementById('look').value,state:NQ.GAME.state,z:NQ.PLAYER.z,locked:!!document.pointerLockElement,scale:NQ.PERF.scale}));
  console.log({modes,live,errors});
  fs.writeFileSync(path.join(out,'preview.json'),JSON.stringify({modes,live,errors}));
  if(errors.length||live.state!=='playing')process.exitCode=1;
 } finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
