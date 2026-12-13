// Scripted normal first wave and separate, explicitly staged effects reel.
// The browser runner records every presented frame at a fixed simulation cadence.
const fs=require('node:fs'),path=require('node:path'),out=path.resolve(process.argv[2]);
const {poses,setup}=require('./overcharge-views.cjs');
module.exports=async(p,save)=>{
 const name=(dir,i)=>path.join(out,dir,String(i).padStart(5,'0')+'.jpg');
 for(const dir of ['wave','scenes'])fs.mkdirSync(path.join(out,dir),{recursive:true});
 if(!process.env.REEL_ONLY){
  await p.evaluate(()=>{
    let s=7312;Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
    NQ.play();NQ.run(2);NQ.renderOnce();
  });
  await p.keyboard.press('n');
  const log=[];
  for(let f=0;f<288;f++){
   if(f===0)await p.keyboard.down('w');
   if(f===32)await p.keyboard.up('w');
   if(f===73)await p.keyboard.down('d');
   if(f===94)await p.keyboard.up('d');
   if(f===184)await p.keyboard.down('a');
   if(f===216)await p.keyboard.up('a');
   const state=await p.evaluate(f=>{
    const N=NQ,P=N.PLAYER,G=N.GAME,B=N.BOW;
    const dist=z=>Math.hypot(P.x-z.x,P.z-z.z);
    if(!window.target||target.dead||!N.ZOMBIES.includes(target)||f%46===0)
      window.target=N.ZOMBIES.filter(z=>!z.dead).sort((a,b)=>dist(a)-dist(b))[0];
    const z=window.target;
    if(z){
      const r=dist(z),yaw=Math.atan2(P.x-z.x,P.z-z.z),err=yaw-P.yaw;
      const pitch=Math.atan2((z.y||0)-P.y-.28+.00067*r*r,r);
      const clamp=(x,h)=>Math.max(-h,Math.min(h,x));
      P.yaw+=clamp(Math.atan2(Math.sin(err),Math.cos(err))*.39,.136);
      P.pitch+=clamp((pitch-P.pitch)*.36,.046);
      if(B.state==='ready')N.bowStartDraw();
      if(B.state==='drawing' && B.draw>=.97 && Math.abs(Math.sin(err))<.03){
        const power=N.bowRelease();if(power)N.fireArrow(power);
      }
    }
    N.run(3,1/72);N.renderOnce();
    return [f,G.state,G.wave,Math.round(P.x*10)/10,Math.round(P.z*10)/10,G.shots,G.hits,G.kills,N.ZOMBIES.length];
   },f);
   log.push(state);
   if(f%72===0)console.log('wave',state);
   await p.screenshot({type:'jpeg',quality:93,path:name('wave',f)});
  }
  console.log('last frame',log.at(-1));save('wave',log);
 }
 if(process.env.WAVE_ONLY)return;
 await setup(p);let n=0;
 const chapters=[];
 async function scene(id,frames,init,args,slow=1){
  chapters.push([id,n,frames]);await p.evaluate(init,args);
  for(let i=0;i<frames;i++){
   const d=await p.evaluate(({i,slow,id})=>{
     const N=NQ;
     if(!id.startsWith('fx-'))N.pose(home);
     N.run(3,1/(72*slow));
     if(id==='bow')N.bow('drawing',Math.min(1,(i+1)/32),7);
     N.renderOnce();return snap();
   },{i,slow,id});
   fs.writeFileSync(name('scenes',n++),Buffer.from(d,'base64'));
  }
 }
 for(const id of ['pawn','pawn-in','conbini','conbini-in','ramen','ramen-in','bar-in','cafe-in','tree-west','tree-east','storm','fire','cache','terminal','bow']){
  await scene(id,id==='fire'||id==='storm'?64:38,({a,id})=>{
    const N=NQ;N.play();N.particles(20);prep(a);Object.assign(N.GAME,{toSpawn:1,spawnT:99});
    if(id==='storm'){Object.assign(N.WX,{state:'downpour',forced:'downpour',precip:1,storm:1,wind:.9});Object.assign(N.LENS,{wet:.96,run:.86,t:7})}
    if(id==='fire')N.run(100);
  },{a:poses[id],id});
 }
 console.log('districts',n);
 const types=['standard',null,'blast','piercer','cryo',null,'splitter','shock','tracer'];
 for(const [i,id] of [[-1,'health'],...types.entries()]){
   if(!id)continue;
   await scene('pickup-'+id,26,i=>{NQ.play();prep([0,30,0,-.39]);NQ.PICKUPS.push({kind:i<0?'health':'ammo',at:Math.max(i,0),x:0,z:28.12,t:.5})},i);
 }
 console.log('pickups',n);
 for(const [i,id] of types.entries())if(i&&id){
   await scene('fx-'+id,54,({i,id})=>stageShot(i,id),{i,id},i===6||i===3?5:2.5);
 }
 save('chapters',chapters);console.log('scenes complete',n);
};
