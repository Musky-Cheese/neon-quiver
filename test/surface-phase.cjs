// Q=2 H=1080 LOOK=photo node test/rebirth.cjs /tmp/test webgpu test test/surface-phase.cjs
// Move the projection by exact physical pixels. After registration the
// same point should have the same colour on either side of a 2x2 quad.
// Read before the grade so bloom, lens distortion and HUD cannot mask it.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(async()=>{
    const n=NQ,c=n.camera,R=n.renderer;
    n.noLoop(true);n.play();n.clear();n.DREAD.on=false;
    const hidden=n.DBG.noVM;n.DBG.noVM=true;
    Object.assign(n.GAME,{time:15,playT:0,intermission:true,interT:1e5,wave:3,bannerT:0,toSpawn:0});
    const code=new Float32Array(65536);
    for(let i=0;i<code.length;i++){
      const linear=n.THREE.DataUtils.fromHalfFloat(i);
      code[i]=255*Math.pow(Math.min(1,Math.max(0,linear)),1/2.2);
    }
    const views=[['shelter',0,19,.043,-.19],['avenue',1,34,2.785,-.02],
      ['glass',-15,-5,1.7,.423],['kitchen',91.5,-10.57,-1.22,-.157],['garden',-3.8,173,2.85,-.116]];
    const rows=[];
    try{
      for(const [name,x,z,yaw,pitch] of views){
        c.clearViewOffset();
        n.pose({x,z,yaw,pitch,y:0,eyeH:1.62,vmIn:1,vx:0,vy:0,vz:0,grounded:true,fov:72});
        n.navUpdate(x,z);n.run(6);
        for(let i=0;i<20;i++)n.renderOnce();
        const world=n.GPOST.world,target=world.renderTarget,{width:w,height:h}=target;
        const capture=async shift=>{
          c.setViewOffset(w,h,shift,0,w,h);
          // Reuse the same lights and shadow maps for every sample.
          world.updateBefore({renderer:R});
          const buf=await R.readRenderTargetPixelsAsync(target,0,0,w,h);
          if(!(buf instanceof Uint16Array)||buf.length!==w*h*4)throw Error('Expected RGBA16F');
          const luma=new Float32Array(w*h);
          for(let i=0;i<w*h;i++)
            luma[i]=.2126*code[buf[4*i]]+.7152*code[buf[4*i+1]]+.0722*code[buf[4*i+2]];
          return luma;
        };
        const base=await capture(0);
        const samples=[];
        for(const shift of [0,1,4,11]){
          const translated=await capture(shift);
          let sum=0,energy=0,large=0,count=0;
          for(let y=36;y<h-36;y++)for(let x=36,i=y*w+x;x<w-36;x++,i++){
            const err=Math.abs(base[i]-translated[i-shift]);
            sum+=err;energy+=Math.abs(base[i]-base[i-1]);count++;
            if(err>10)large++;
          }
          samples.push({shift,mae:sum/count,edge:energy/count,large,count});
        }
        rows.push({name,w,h,samples});
      }
    }finally{c.clearViewOffset();n.DBG.noVM=hidden;n.renderOnce()}
    return {quality:n.SETTINGS.quality,look:n.SETTINGS.look,rows};
  });
  save('surface-phase',result);
  assert.equal(result.quality,2);assert.equal(result.look,'photo');
  for(const {name,w,h,samples} of result.rows){
    assert.deepEqual([w,h],[1920,1080]);
    for(const {shift,mae,edge,large,count} of samples){
      assert.ok(edge>1,name+' blank or unresolved');
      assert.ok(mae<(shift===0?.08:.46),name+' at '+shift+' px, error '+mae);
      assert.ok(large/count<(name==='garden'?.009:.004),name+' at '+shift+' px, large changes '+large);
    }
  }
};
