// Run with LOOK=photo. Captures changing quality, the GPU exposure meter
// and the indoor threshold independently of the locked comparison cameras.
const fs=require('fs'),path=require('path');
module.exports=async(p,save)=>{
 const warnings=[];
 p.on('console',m=>{if(/INVALID_|validation error|too many|[Cc]ontext [Ll]ost/.test(m.text()))warnings.push(m.text().slice(0,240))});
 const world=await p.evaluate(async()=>{
  const N=NQ,W=N.WORLD;
  // _wq marks the last spatial query and varies with time spent on the title screen.
  const hash=async o=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(o,(key,v)=>key==='_wq'?undefined:v)))),x=>x.toString(16).padStart(2,'0')).join('');
  return {boxes:await hash(W.boxes),circles:await hash(W.circles),navBlocks:await hash(W.navBlocks),supplies:await hash(W.supplies),
    nav:await hash(Array.from(N.NAV.walk)),water:await hash(W.ponds),lights:W.lights.length};
 });
 save('world',world);
 if(!await p.evaluate(()=>!!NQ.REFLECT))return;
 await p.evaluate(()=>{resetScene([0,170,Math.PI]);NQ.renderOnce()});
 await p.waitForFunction(()=>NQ.PR.state==='ready'&&NQ.REFLECT.ready);
 const report=await p.evaluate(async()=>{
  const N=NQ,chart=()=>N.PR.meshes.every(m=>m.material===N.PR.mat);
  if(!chart())throw Error('Missing charts');
  let floor=0;
  for(const {geometry:g} of N.PR.meshes){
   const a=g.attributes,p=a.position,ix=g.index.array;
   for(let i=0;i<ix.length;i+=3){
    const v=ix[i];if(Math.abs(p.getY(v)-1.16)>.001||a.normal.getY(v)<.99)continue;
    const ids=[v,ix[i+1],ix[i+2]],xs=ids.map(k=>p.getX(k)),zs=ids.map(k=>p.getZ(k));
    if(Math.min(...zs)<213||Math.max(...zs)>225||Math.abs(Math.max(...xs)-Math.min(...xs)-18)>.001||Math.abs(Math.max(...zs)-Math.min(...zs)-.188)>.001)continue;
    if(ids.some(k=>a.uv1.getX(k)<0))throw Error('Missing UV');
    floor++;
   }
  }
  if(floor!==110)throw Error('Missing floor panels');
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  N.EYE.live=true;N.PR.k=1;
  const ramp=[];
  let sample=[0,1,1];
  for(let i=0;i<256;i++){
    const z=211+Math.min(1,Math.max(0,(i-45)/53))*5.15;
    N.pose({...home,z,y:Math.min(1.16,Math.max(0,z-211.5)*.77),yaw:Math.PI,pitch:-.12});
    N.step(1/60);N.renderOnce();await frame();
    if(i%20===4||i===255)sample=await N.GPOST.meter.sample();
    ramp.push([z,N.GRADE_U.uExpo.value*sample[1],sample[2],N.EYE.samples,N.EYE.inside,...sample]);
  }
  if(N.EYE.samples<2||!ramp.every(row=>row.every(Number.isFinite))||sample[0]<=0||sample[1]===1||ramp.at(-1)[1]<ramp[44][1]*1.12)throw Error('Adaptation '+JSON.stringify(N.EYE));
  let lit=null;
  if(N.GPOST.shaft){
    const rt=N.GPOST.shaft.light.renderTarget;
    const data=await N.renderer.readRenderTargetPixelsAsync(rt,0,0,rt.width,rt.height);
    let peak=0,total=0;
    for(let i=0;i<data.length;i+=4){const f=N.THREE.DataUtils.fromHalfFloat(data[i]);peak=Math.max(peak,f);total+=f}
    lit={width:rt.width,height:rt.height,peak,mean:total*4/data.length};
    if(!peak||!Number.isFinite(total))throw Error('Empty shafts');
  }
  resetScene([-19.7,198.9,-.886,-.03]);
  const outside=[];
  for(let i=0;i<90;i++){
    N.renderOnce();await frame();
    if(i%20===4||i===89)sample=await N.GPOST.meter.sample();
    outside.push([sample[0],sample[2],N.GRADE_U.uExpo.value*sample[1]]);
  }
  N.EYE.live=false;
  if(outside.at(-1)[0]<.012||outside.at(-1)[2]>=ramp.at(-1)[1]*.87)throw Error('Exposure did not recover');
  return {chart:chart(),floor,lit,ramp,outside};
 });save('lighting',report);console.log(report.lit,report.ramp[44],report.ramp.at(-1));
 const seq=[];
 for(const item of (process.env.MODES||'1:noir,3:neon,2:photo').split(',')){
  const [q,k]=item.split(':');
  await p.evaluate(([q,k])=>{NQ.SETTINGS.quality=+q;NQ.SETTINGS.look=k;NQ.setTheme(k);resetScene([0,170,Math.PI,-.04]);NQ.renderOnce()},[q,k]);
  await p.waitForFunction(k=>NQ.REFLECT.key===k&&NQ.REFLECT.ready,k,{timeout:180000});
  const result=await p.evaluate(()=>{
   const N=NQ;N.bow('drawing',.88,2);N.DBG.noVM=false;
   for(let i=0;i<16;i++)N.renderOnce();
   if(N.R3.quality!==N.SETTINGS.quality||N.PR.on!==!!N.THEMES[N.SETTINGS.look].pr||N.PR.meshes.some(m=>(m.material===N.PR.mat)!==N.PR.on))throw Error('Mode mismatch');
   return {jpg:snap(),q:N.R3.quality,look:N.REFLECT.key,taa:!!N.GPOST.taa,ao:!!N.GPOST.ao,volume:!!N.GPOST.shaft,gl:N.renderer.backend.gl?.getError()||0};
  });
  fs.writeFileSync(path.join(process.argv[2],item.replace(':','-')+'.jpg'),Buffer.from(result.jpg,'base64'));delete result.jpg;
  console.log(result);seq.push(result);save('modes',{seq,warnings});
  if(result.volume!==(result.q>=2))throw Error('Shaft pass did not follow the quality switch');
  if(result.gl||warnings.length)throw Error(JSON.stringify(warnings.slice(0,3)));
 }
};
