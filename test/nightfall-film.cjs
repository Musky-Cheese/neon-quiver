// Fixed-rate engine capture. Stop the real Web Audio graph at each video
// frame boundary. No microphone, soundtrack, post-dub or system audio.
const fs=require('node:fs'),path=require('node:path');
module.exports=async(p,save)=>{
 const out=process.argv[2],fps=24,frames=480;
 await p.evaluate(({fps,frames})=>{
   const A=NQ.AUD;
   const ctx=window.mix=new OfflineAudioContext(2,48000*frames/fps,48000);
   window.AudioContext=function(){return ctx};
   A.startMusic=()=>{};A.init();
   window.sequence=0;
 },{fps,frames});
 await p.waitForFunction(()=>NQ.AUD.smp.infected?.b.length&&NQ.AUD.smp.flesh?.b.length);
 const trace=[];
 for(let f=0;f<frames;f++){
   const [img,stats]=await p.evaluate(async({f,fps,frames})=>{
     const N=NQ,G=N.GAME,P=N.PLAYER,A=N.AUD,B=N.BOW;
     const chapter=Math.floor(f/120),i=f%120;
     if(i===0){
       const poses=[[-104,93,Math.PI,-.07],[0,30,0,-.03],[0,30,0,-.09],[0,30,0,.22]];
       resetScene(poses[chapter]);
       N.bow('ready',0,0);Object.assign(P,{hp:100,dead:false,captor:null});
       N.DREAD.on=chapter===1||chapter===3;
       N.DREAD.next=G.playT+(chapter===0?1:99);
       Object.assign(N.WX,{forced:chapter===2?'downpour':'rain',storm:chapter===2?.89:0,flashT:2.1});
       const place=(type,x,d)=>{
         const z=N.spawnZombie(type,P.x+x,P.z+(chapter===0?d:-d),4);
         z.yaw=P.yaw;
         if(type==='boss'){z.y=0;z.state='walk';z.atkCd=1.5}
         return z;
       };
       if(chapter===0){place('walker',-.8,9);place('walker',1.7,11)}
       if(chapter===1){const z=place('walker',0,4.8);z.outfit='walker';z.speed=1.07;place('screamer',2,10)}
       if(chapter===2)for(let j=0;j<14;j++)place(j%5===0?'runner':j%3===0?'brute':'walker',(j%5-2)*1.55,9+Math.floor(j/5)*3);
       if(chapter===3){place('boss',0,12);place('climber',-3,10);place('walker',3,10)}
     }
     if((chapter===0&&i===30)||(chapter===1&&i===76)||(chapter===2&&i===14)){
       N.DREAD.on=!N.DREAD.on;A.click();
     }
     const focus=N.ZOMBIES.filter(z=>!z.dead).sort((a,b)=>{
       const score=z=>Math.hypot(z.x-P.x,z.z-P.z)+Math.abs(z.x-P.x)*.45-(z.type==='boss'?20:0);
       return score(a)-score(b);
     })[0];
     N.INPUT.keys.KeyW=chapter===0&&i<22;
     N.INPUT.keys.KeyS=chapter===2&&i>51&&i<84;
     if(focus){
       const dx=P.x-focus.x,dz=P.z-focus.z,dist=Math.hypot(dx,dz);
       const err=Math.atan2(dx,dz)-P.yaw;
       P.yaw+=Math.atan2(Math.sin(err),Math.cos(err))*.24;
       const y=focus.type==='boss'?focus.core[1]:chapter===1?focus.head[1]-.044:focus.b[1];
       P.pitch+=(Math.atan2(y-P.y-P.eyeH+.04+dist*dist*.00066,dist)-P.pitch)*.23;
       if(i>=[55,72,1,8][chapter]&&B.state==='ready'){
         B.type=[0,0,G.shots%2?7:2,2][chapter]; P.ammo[B.type]=12;N.bowStartDraw()
       }
       if(B.state==='drawing'&&B.draw>=.98){const power=N.bowRelease();if(power)N.fireArrow(power)}
     }
     P.hp=P.maxHp;N.run(3,1/72);N.renderOnce();
     const img=snap();
     if(f+1<frames){
       const stop=mix.suspend((f+1)/fps);
       if(f===0)window.done=mix.startRendering();else await mix.resume();
       await stop;
     }else await mix.resume();
     return [img,[f,G.state,G.shots,G.hits,G.kills,mix.currentTime]];
   },{f,fps,frames});
   trace.push(stats);
   fs.writeFileSync(path.join(out,String(f).padStart(4,'0')+'.jpg'),Buffer.from(img,'base64'));
   if(f%60===0)console.log(stats);
 }
 const audio=await p.evaluate(async()=>{
   const b=await done,raw=new Int16Array(2*b.length);
   for(let n=0;n<2;n++){
     const s=b.getChannelData(n);
     for(let j=0;j<s.length;j++)raw[2*j+n]=Math.max(-1,Math.min(1,s[j]))*32767;
   }
   const bytes=new Uint8Array(raw.buffer);let a='';
   for(let j=0;j<bytes.length;j+=16384)a+=String.fromCharCode(...bytes.subarray(j,j+16384));
   return btoa(a);
 });
 save('take',trace);fs.writeFileSync(path.join(out,'mix.pcm'),Buffer.from(audio,'base64'));
};
