// Q=2 LOOK=noir node test/rebirth.cjs build/cross webgpu test test/shaft-motion.cjs
// Place one real shaft just before a lateral crossing. The start point is
// staged. Use the live skeleton, update order, bow speeds, damage and wounds.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const data=await page.evaluate(()=>{
   const n=NQ,p=n.PLAYER,b=n.BOW,rand=Math.random;
   const before=b.recurve,mouse=n.INPUT.mouseDown,keys=n.INPUT.keys,dtSet=[20,30,60,144],rows=[];
   n.noLoop(true);n.play();n.DREAD.on=false;
   n.INPUT.mouseDown=false;n.INPUT.keys={};
   try{
     for(const hz of dtSet)for(const push of [0,4])for(const side of [1,-1])for(const recurve of [false,true]){
       const dt=1/hz;
       for(const phase of [.12,.45,.81])for(const aim of [-.215,-.17,-.119,-.047,.047,.119,.17,.215]){
         let seed=8271;
         Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
         resetScene([0,30,0,0]);
         const z=n.spawnZombie('runner',-side*.1,22.5,6);
         Object.assign(z,{yaw:side*Math.PI*.5,vx:side*push,mvx:side*4.6,vz:0,mvz:0,sp:4.6,flank:0});
         n.step(1/60);
         Object.assign(z,{vx:side*push,mvx:side*4,vz:0,mvz:0,sp:4});
         const old=z.head.slice(),hp=z.hp;
         p.ammo[0]=20;b.recurve=recurve;
         n.fire(0,1);
         const a=n.PROJ.at(-1);
         const speed=Math.hypot(a.vx,a.vy,a.vz);
         const x=old[0]+aim*z.scale,y=old[1]+.108*z.scale,start=old[2]+speed*phase*dt;
         Object.assign(a,{x,y,z:start,vx:0,vy:0,vz:-speed});
         n.step(dt);
         // Independent dense reference for the ballistic arc relative
         // to the actual two head poses, including vertical motion.
         let near=Infinity,first=-1,end=Infinity;
         for(let j=0;j<=4000;j++){
           const t=dt*j/4000;
           const dx=x-old[0],dy=y-4.75*t*t-old[1],dz=start-speed*t-old[2];
           const r=(a,k)=>a-(z.head[k]-old[k])*j/4000;
           const d=Math.hypot(r(dx,0),r(dy,1),r(dz,2))-.19*z.scale;
           if(first<0&&d<=0)first=t;
           near=Math.min(near,d);
           end=Math.min(end,Math.hypot(x-z.head[0],y-4.75*t*t-z.head[1],start-speed*t-z.head[2])-.19*z.scale);
         }
         const wound=z.cuts?.at(-1);
         rows.push({hz,push,side,recurve,phase,aim,speed,near,end,first,age:a.age,
           shift:z.head[0]-old[0],loss:hp-z.hp,hit:a.hits.includes(z),part:wound?.part});
       }
     }
   }finally{Math.random=rand;b.recurve=before;n.INPUT.mouseDown=mouse;n.INPUT.keys=keys;n.play();resetScene([0,14,0,.02])}
   return {api:n.backend(),rows};
 });
 save('shaft-motion',data);
 const hits=data.rows.filter(s=>s.hit),miss=data.rows.filter(s=>!s.hit);
 const changed=data.rows.filter(s=>s.near*s.end<0).length;
 assert.equal(data.rows.length,768);
 assert.ok(hits.length>300&&miss.length>300&&changed>120);
 for(const s of data.rows){
   const note=JSON.stringify(s);
   assert.ok(Math.abs(s.shift)*s.hz>2&&s.speed>82,note);
   // Leave one millimetre for the difference between a parabolic
   // reference and the engine's <= 1/60 second chords.
   if(Math.abs(s.near)>.001)assert.equal(s.hit,s.near<0,note);
   if(!s.hit){assert.equal(s.loss,0,note);continue}
   assert.equal(s.part,'head',note);
   assert.ok(s.first>=0&&Math.abs(s.age-s.first)<.00011,note);
   assert.ok(Math.abs(s.loss-(s.recurve?110.864:135.2))<.001,note);
 }
 console.log(data.api,hits.length,'head strikes,',miss.length,'misses,',changed,'end-pose disagreements');
};
