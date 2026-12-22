// Q=2 LOOK=noir node test/rebirth.cjs build/sight webgpu test test/sight.cjs
// Check actual multisample coverage in the near pass, prior to lens warp.
// The open compound sight must leave a clean disc as it comes onto target.
// On the field bow the fine blade is the sole index at the aim point.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,R=n.renderer,B=n.BOW,P=n.PLAYER,H=n.THREE.DataUtils.fromHalfFloat;
    const noVM=n.DBG.noVM,prev=n.SETTINGS.camera;
    const results=[];
    n.noLoop(true);n.play();n.DREAD.on=false;
    resetScene([0,26,.31,.04]);n.DBG.noVM=false;
    try{
      for(const camera of ['body','classic','steady'])for(const recurve of [false,true]){
        n.SETTINGS.camera=camera;
        for(let i=0;i<=16;i++){
          const draw=i/16;
          n.bow('drawing',draw,0);
          Object.assign(B,{recurve,lagX:Math.sin(i*.57)*.013,lagY:Math.cos(i*.43)*.01,hold:i===16?3.8:0,
            walkPhase:i*.25,walkAmt:.62,sprintAmt:0});
          n.pose({...home,vmIn:1,yaw:-.83+i*.053,pitch:(i-9)*.082,roll:.013,
            fov:78-14*draw*(2-draw),swayX:.003,swayY:-.0025});
          n.renderOnce();
          const rt=n.GPOST.vm.renderTarget,w=rt.width,h=rt.height,span=128;
          const x=Math.floor((w-span)/2),y=Math.floor((h-span)/2);
          const gl=R.backend.gl,pix=await R.readRenderTargetPixelsAsync(rt,x,gl?h-y-span:y,span,span);
          const half=pix instanceof Uint16Array;
          const [cx,cy]=n.reticlePosition(w,h),[tx,ty]=n.toScreen(...B.pinWorld,w,h);
          // Inverse lens warp at the game reticle. Warp is monotonic and
          // almost linear over this small test circle.
          const dx=cx-w/2,dy=cy-h/2,k=n.FIELD_CAM.k;
          const s=1-k+4*k*(dx*dx+dy*dy)/(w*w+h*h);
          const u=w/2+dx*s-x,v=h/2+dy*s-y;
          let filled=0,total=0,clear=1e5,upper=0,lower=0,signal=0;
          for(let j=0;j<span;j++)for(let i=0;i<span;i++){
            const d=Math.hypot(i+.5-u,j+.5-v)*1080/(h*s);
            const a=pix[4*((gl?span-j-1:j)*span+i)+3],cover=half?H(a):a;
            if(cover>.05){
              signal++;
              clear=Math.min(clear,d);
              if(d<14){filled++;if((j+.5-v)*1080/(h*s)<-3.5)upper++;else lower++}
            }
            if(d<14)total++;
          }
          results.push({camera,recurve,draw,error:Math.hypot(tx-cx,ty-cy)*1080/h,
            clear,filled,total,upper,lower,signal,size:[w,h]});
        }
      }
    }finally{n.DBG.noVM=noVM;n.SETTINGS.camera=prev;B.recurve=false}
    return results;
  });
  save('sight',data);
  assert.equal(data.length,102);
  for(const r of data){
    const msg=JSON.stringify(r);
    assert(r.total>50,msg);
    if(r.draw===1){
      assert(r.error<.05&&r.signal>100,msg);
      if(r.recurve)assert(r.filled/r.total<.21&&r.upper===0&&r.filled>0,msg);
    }
    if(!r.recurve)assert(r.filled===0,msg);
  }
  console.log('Sight window',data.length,'frames');
};
