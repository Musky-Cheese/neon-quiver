// High, Blackout, 1600x900, test/rebirth.cjs. Hold the simulation while
// advancing render frames through multiple shadow and mirror periods.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 await page.waitForFunction(()=>NQ.REFLECT.ready&&NQ.REFLECT.key==='blackout');
 const report=await page.evaluate(()=>{
   const N=NQ,R=N.renderer,backend=R.backend;
   const now=performance.now,rnd=Math.random,draw=backend.draw;
   let clock=1080000,seed=6124;
   try{
     performance.now=()=>clock;
     Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
     resetScene([-67,0,1.57,.09]);
     N.DBG.noVM=true;N.DREAD.next=1e6;N.DREAD.on=true;
     N.particles(20);
     Object.assign(N.WX,{flash:0,wind:.32,gust:0,flowX:.30,flowZ:.11,wet:1,state:'rain',precip:.65,cover:0});
     Object.assign(N.LENS,{t:-1,chk:0,shell:0,powder:0,frost:0,wet:0,run:0});
     const frame=()=>{N.pose(home);N.renderOnce()};
     for(let i=0;i<27;i++){clock+=62.5;frame()}
     const img=document.querySelector('#gl'),c=document.createElement('canvas');
     const x=Math.round(img.width*.621),y=Math.round(img.height*.581);
     const w=c.width=Math.round(img.width*.062),h=c.height=Math.round(img.height*.123);
     const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});
     const spots=N.scene.children.filter(a=>a.isSpotLight&&a.castShadow&&a.shadow.intensity>0&&a.intensity>0);
     const counts=spots.map(()=>new Set()),slot=new Map(spots.map((a,i)=>[a.shadow.camera,i]));
     backend.draw=function(ro,info){
       const i=slot.get(ro.camera);
       if(i!==undefined)counts[i].add(N.R3.tick);
       return draw.call(this,ro,info);
     };
     const capture=()=>{
       ctx.drawImage(img,x,y,w,h,0,0,w,h);
       return ctx.getImageData(0,0,w,h).data;
     };
     const ref=capture();
     let max=0,changed=0,lit=0;
     for(let k=0;k<ref.length;k+=4)if(ref[k]>112&&ref[k+1]>52)lit++;
     for(let i=0;i<18;i++){
       frame();
       const a=capture();
       for(let k=0;k<a.length;k++){
         const delta=Math.abs(a[k]-ref[k]);
         max=Math.max(max,delta);
         if(delta>8)changed++;
       }
     }
     const updates=counts.map(a=>a.size);
     // Moving and switching the beam changes the pool assignment. The
     // newly selected lamp must be ready in that very frame.
     const turns=[];
     for(const [x,z,yaw,on] of [[0,26,0,false],[-12,43.7,3.14,true],[-67,0,1.57,true]]){
       N.DREAD.on=on;
       Object.assign(home,{x,z,yaw});frame();
       const maps=spots.map(s=>s.shadow.map?.width||0);
       turns.push({on,maps,refreshed:counts.filter(c=>c.has(N.R3.tick)).length,beam:spots.some(s=>s.angle===.435)});
     }
     return {api:N.backend(),look:N.SETTINGS.look,size:[img.width,img.height],max,changed,lit,updates,turns,
       lost:N.GPU.lost,error:backend.gl?.getError()||0};
   }finally{
     backend.draw=draw;performance.now=now;Math.random=rnd;N.DBG.noVM=false;
   }
 });
 save('mirror-shadow',report);console.log(report);
 assert.equal(report.look,'blackout');assert.ok(!report.error&&!report.lost);
 assert.ok(report.lit>12,'should see the fire reflection');
 assert.equal(report.changed,0,'a stationary reflection should not pulse on a lamp refresh');
 assert.ok(report.updates.length>=2&&report.updates[0]===18);
 for(const count of report.updates.slice(1))assert.equal(count,6);
 for(const t of report.turns){
   assert.equal(t.beam,t.on);
   assert.ok(t.maps.every(n=>n===1024));
   assert.ok(t.refreshed>=2,'a turn must not leave all the old lamp maps in use');
 }
};
