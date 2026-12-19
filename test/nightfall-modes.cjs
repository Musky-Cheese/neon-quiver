// All renderer / quality / Look permutations, cold lighting and warm reloads.
// Use LOOK=photo H=1080. The standard rebirth driver also rejects backend fallback.
const fs=require('node:fs'),path=require('node:path');
module.exports=async(p,save)=>{
 const modes=[],out=process.argv[2];
 const assets=await p.evaluate(()=>Object.entries(NQ.MZ).map(([name,m])=>({
   name,source:m.geo.index.count/3,lod:m.far?.index.count/3,texture:m.dermis?.image.width,face:!!m.face,
   indexMax:m.far?m.far.index.array.reduce((a,b)=>Math.max(a,b),0):-1,count:m.geo.attributes.position.count
 })));
 save('model-check',assets);
 if(assets.length!==10||assets.some(m=>!m.lod||m.indexMax>=m.count||m.texture!==1024||!m.face))throw Error('Model stream');
 for(const q of [2,1,3])for(const look of ['photo','neon','blackout','dawn','amber','smog','noir']){
   await p.evaluate(({q,look})=>{
     const N=NQ;
     N.SETTINGS.quality=q;N.SETTINGS.look=look;N.setTheme(look);
     resetScene(look==='photo'?[0,170,Math.PI,-.07]:[0,30,0,-.08]);N.renderOnce()
   },{q,look});
   await p.waitForFunction(l=>NQ.CLOUDS.state==='ready'&&NQ.REFLECT.ready&&NQ.REFLECT.key===l&&(l!=='photo'||NQ.PR.state==='ready'),look,{timeout:120000});
   const rec=await p.evaluate(({q,look})=>{
     const N=NQ, P=N.PLAYER, R=N.renderer;
     const photo=look==='photo';
     let seed=315;
     Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
     let i=0;
     for(const type of ['walker','spitter','brute','screamer','climber','runner','walker','walker']){
       const z=N.spawnZombie(type,(i%4-1.5)*1.4,photo?175+4*(i>>2):25-4*(i>>2),4);
       z.yaw=photo?Math.PI:0;if(i===6)z.crawl=true;i++;
     }
     const weather=photo?'dry':q===1?'snow':q===2?'rain':'downpour';
     Object.assign(N.WX,{state:weather,forced:weather,snow:q===1?1:0,storm:q===3?.84:0});
     N.DREAD.on=true;N.PR.k=1;
     for(let j=0;j<12;j++){N.run(2);N.renderOnce()}
     const image=snap(),err=R.backend.gl?.getError()||0;
     const valid=N.ZOMBIES.every(z=>z.head.every(Number.isFinite)&&z.rig?.mesh.visible);
     if(!valid||err||N.R3.quality!==q||N.PR.on!==photo||N.SETTINGS.look!==look)throw Error([valid,q,look,err,N.R3.quality,N.SETTINGS.look]);
     return {image,look,q,weather,err,heap:performance.memory?.usedJSHeapSize,programs:R.info.memory.programs,textures:R.info.memory.textures,geometries:R.info.memory.geometries};
   },{q,look});
   fs.writeFileSync(path.join(out,q+'-'+look+'.jpg'),Buffer.from(rec.image,'base64'));delete rec.image;
   modes.push(rec);save('matrix',modes);console.log(q,look,rec.err,rec.heap,rec.textures);
 }
};
