// Supplement the uninterrupted walking routes with a counter inspection and
// a staged encounter using the existing game systems. No camera cuts.
const fs=require('node:fs'),path=require('node:path');
module.exports=async(page,save)=>{
 if(!process.env.RECORD)throw Error('Set RECORD to a frame directory outside the game');
 for(const [name,seconds] of [['businesses',15],['encounter',12]]){
   const dir=path.join(process.env.RECORD,name);
   fs.mkdirSync(dir,{recursive:true});
   await page.evaluate(name=>{
    const N=NQ;
    N.play();
    const fight=name==='encounter';
    resetScene(fight?[-.25,-110,0,-.004]:[79.9,-10.19,0,-.177]);
    const G=N.GAME,P=N.PLAYER;
    G.wave=1;G.clearedShown=true;
    N.navUpdate(P.x,P.z);
    if(fight)for(const [x,z] of [[-.3,-119],[-1.6,-122],[1.2,-125],[-.2,-128],[2,-131]])N.spawnZombie('walker',x,z,1);
    for(let i=0;i<10;i++)N.renderOnce();
   },name);
   for(let sec=0;sec<seconds;sec++){
     const [images,trace]=await page.evaluate(({sec,name})=>{
       const N=NQ,P=N.PLAYER,K=N.INPUT.keys,images=[];
       for(let k=0;k<72;k++){
         const t=sec*72+k;
         if(name==='businesses'){
           const goal=[80,84.3,88.6,97.2,101.5,105.8,114.4,118.7][Math.min(7,Math.floor((t+45)/140))];
           K.KeyD=P.x<goal-.41;
           P.pitch=-.171+.049*Math.sin(t/38);
         }else{
           const z=N.ZOMBIES.filter(q=>q.hp>0&&!q.dead).sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z))[0];
           K.KeyS=!!z&&Math.hypot(z.x-P.x,z.z-P.z)<5;
           if(z){
             const d=Math.hypot(z.x-P.x,z.z-P.z);
             P.yaw+=Math.max(-.036,Math.min(.036,Math.atan2(P.x-z.x,P.z-z.z)-P.yaw));
             P.pitch+=.1*(Math.atan2((z.y||0)+1.46-P.eyeH-P.y,d)-P.pitch);
             if(N.BOW.state==='ready')N.bowStartDraw();
             else if(N.BOW.draw>=.997){const v=N.bowRelease();if(v)N.fireArrow(v)}
           }
         }
         N.step(1/72);
         if(k%3===2){N.renderOnce();images.push(snap())}
       }
       return [images,{x:P.x,z:P.z,hp:P.hp,dead:P.dead,kills:N.GAME.kills,alive:N.ZOMBIES.filter(q=>q.hp>0&&!q.dead).length}];
     },{sec,name});
     images.forEach((d,i)=>fs.writeFileSync(path.join(dir,String(24*sec+i).padStart(5,'0')+'.jpg'),Buffer.from(d,'base64')));
     if(sec===seconds-1){console.log(name,trace);save(name,trace)}
   }
   await page.evaluate(()=>{NQ.INPUT.keys.KeyD=NQ.INPUT.keys.KeyS=false});
 }
 process.env.ONLY='metroCar,garden,metro';
 await require('./rebirth-routes.cjs')(page,save);
};
