// Render each fully enclosed shop twice at a fixed clock, alternating
// the real culling path. Run with Q=2 LOOK=noir via test/rebirth.cjs.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const data=await page.evaluate(()=>{
   const n=NQ,S=n.SHOP_VIEW,c=document.getElementById('gl'),diffs=[],errors=[];
   const wall=document.createElement('canvas'),w=wall.width=c.width,h=wall.height=c.height;
   const ctx=wall.getContext('2d',{willReadFrequently:true});
   const image=()=>{
     ctx.drawImage(c,0,0);return ctx.getImageData(0,0,w,h).data;
   };
   const compare=(a,b)=>{
     let d=0,max=0,above=0,signal=0;
     for(let i=0;i<a.length;i+=4){
       const k=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
       d+=k;max=Math.max(k,max);if(k>3)above++;signal+=a[i+1];
     }
     return {mean:d/(w*h),max,above,signal:signal/(w*h)};
   };
   const prior=performance.now,random=Math.random;
   const render=(use,count)=>{
     S.enabled=use;
     for(let i=0;i<count;i++)n.renderOnce();
   };
   let t=1e6,seed=799;
   performance.now=()=>t;Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   try{
     n.EYE.live=false;n.DBG.noVM=true;
     for(const [i,room]of S.rooms.entries()){
       const {p}=room,cx=p.x+Math.sin(p.yaw)*1.94,cz=p.z+Math.cos(p.yaw)*1.94;
       const inward=p.yaw+Math.PI;
       const fail=(ok,label,x)=>{if(!ok)errors.push({i,type:p.type,label,x})};
       resetScene([cx,cz,inward,-.16,.061]);
       n.particles(20);n.PR.k=1;n.DREAD.next=1e6;n.DREAD.on=false;
       Object.assign(n.WX,{state:'rain',forced:'rain',precip:.65,wind:.35,wet:1,snow:0,flash:0,cover:0});
       Object.assign(n.LENS,{t:-1,chk:0,wet:0,run:0,shell:0,powder:0,frost:0});
       const initial=room.outside.map(m=>m.layers.mask);
       for(let j=0;j<16;j++){t+=66;n.pose(home);render(false,1)}
       const before=image();render(true,3);const after=image();const count=S.count;
       const culled=S.active===room;
       fail(culled&&count>5&&n.NQU.uReflOn.value===0,'look in',count);
       const diff=compare(before,after);
       render(false,3);
       const repeat=compare(before,image());
       diffs.push({i,type:p.type,culled,count,diff,repeat});
       fail(diff.signal>1&&diff.mean<repeat.mean+.02&&diff.above<repeat.above+w*h*.00017,'parity',diff);
       // Doorway, a grazing angle with a visible sliver of the front,
       // and the camera just outside looking in. A wet street can be visible.
       for(const [yaw,depth] of [[p.yaw,1.94],[p.yaw+1.41,1.94],[inward,-.17]]){
         n.pose({...home,yaw,x:p.x+Math.sin(p.yaw)*depth,z:p.z+Math.cos(p.yaw)*depth});
         render(true,2);
         fail(!S.active&&n.NQU.uReflOn.value===1,'open view',[yaw,depth]);
       }
       fail(!S.masked.length&&initial.every((v,k)=>v===room.outside[k].layers.mask),'mask leak');
     }
   }finally{performance.now=prior;Math.random=random;n.DBG.noVM=false;S.enabled=true}
   return {diffs,errors,w,h,gl:n.renderer.backend.gl?.getError()||0};
 });
 save('shop-visibility',data);
 const {errors,diffs}=data;
 console.log('Inspected',diffs.length,'shops. Largest mean delta',Math.max(...diffs.map(r=>r.diff.mean)),'errors',errors.length,errors.slice(0,4));
 assert.equal(diffs.length,34);assert.equal(errors.length,0);assert.equal(data.gl,0);
};
