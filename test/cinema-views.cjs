// Run with rebirth.cjs. All poses use exactly the same time, seed and weather per take.
const fs=require('node:fs'),path=require('node:path');
const views={path:[0,170,Math.PI,-.03],pond:[-19.7,198.9,-.886,-.279],gate:[0,202.5,Math.PI,.05],
 combat:[-11,201,0,-.12],facade:[5.5,210.6,2.6,.08],hall:[0,213.92,Math.PI,-.14,1.16],
 hearth:[2.85,216.25,2.395,-.29,1.16],door:[-3.18,221.36,-.96,-.23,1.16],bow:[0,170,Math.PI,-.03],
 city:[0,26,0,-.04],market:[80,1,-1.61,0],street:[1,-55,0,.13],court:[-2.6,210.15,-2.5,-.08]};
module.exports=async(p,save)=>{
 const report={};
 for(const look of (process.env.LOOKS||'photo,neon,noir,blackout,dawn,amber,smog').split(',')){
  await p.evaluate(k=>{NQ.SETTINGS.look=k;NQ.setTheme(k);resetScene([0,170,Math.PI]);NQ.renderOnce()},look);
  if(look==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready');
  await p.waitForFunction(()=>!NQ.REFLECT||NQ.REFLECT.ready);
  report[look]={};
  for(const name of (process.env.VIEWS||Object.keys(views).join(',')).split(',')){
   const item=await p.evaluate(({name,at,look})=>{
    const N=NQ;let seed=155;
    Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    if(N.PR.on!==(look==='photo')||N.PR.note||N.NQU.uTexA.value.image.depth!==16)throw Error('Lighting or texture failure '+N.PR.note);
    N.PR.k=1;N.bow('ready',0,0);resetScene(at);
    if(name==='combat')for(let i=0;i<36;i++)N.spawnZombie(i%4?'walker':'runner',-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21,5);
    N.run(4);N.pose(home);
    N.DBG.noVM=!['bow','combat'].includes(name);
    if(name==='bow')N.bow('drawing',.92,2);
    Object.assign(N.LENS,{wet:0,run:0,frost:0,t:N.GAME.time,chk:0});
    for(let i=0;i<12;i++){N.renderer.info.reset();N.renderOnce()}
    const r=N.renderer.info.render;
    return {jpg:snap(),dressing:N.R3.dressing,draws:r.drawCalls,triangles:r.triangles,ev:N.GRADE_U.uExpo.value,actors:N.ZOMBIES.length};
   },{name,at:views[name],look});
   fs.writeFileSync(path.join(process.argv[2],look+'-'+name+'.jpg'),Buffer.from(item.jpg,'base64'));
   delete item.jpg;report[look][name]=item;
  }
  save('shots',report);console.log(look,Object.keys(report[look]).length);
 }
};
