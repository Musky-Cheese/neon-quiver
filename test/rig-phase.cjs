// Q=2 H=1080 LOOK=noir. Move a fixed lens over the same wet poses
// by whole pixels, then compare registered pre-grade light.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
 const result=await p.evaluate(async()=>{
  const n=NQ,c=n.camera,R=n.renderer;
  n.noLoop(true);n.DBG.noVM=true;
  const code=new Float32Array(65536);
  for(let i=0;i<code.length;i++){
    const linear=n.THREE.DataUtils.fromHalfFloat(i);
    code[i]=255*Math.pow(Math.min(1,Math.max(0,linear)),1/2.2);
  }
  const views=[['brute',0,25,.226,0,2.52],['runner',0,30,.098,0,2.04],['walker',0,21,.015,0,2.86],['brute',0,19,.211,Math.PI,3.2]];
  const rows=[];
  for(const [name,x,z,pitch,yaw,d] of views){
    n.play();n.clear();n.DREAD.on=false;c.clearViewOffset();
    Object.assign(n.GAME,{time:15,playT:0,intermission:true,interT:1e5,wave:3,bannerT:0,toSpawn:0});
    Object.assign(n.WX,{state:'rain',forced:'rain',precip:.81,snow:0,wet:1,cover:0,flash:0});
    n.pose({x,z,yaw,pitch,y:0,eyeH:1.62,vmIn:1,vx:0,vy:0,vz:0,grounded:true,fov:46});
    const enemy=n.spawnZombie(name,0,z-d*Math.cos(yaw),3);
    Object.assign(enemy,{yaw,speed:0,idleClip:"idle",phase:1.1,breath:1,twT:5,atkCd:88,scale:name==='brute'?1.48:1,seed:.441,flank:0,lane:0,los:true,losT:100});
    n.navUpdate(x,z);n.run(24);n.PLAYER.fov=46;
    for(let i=0;i<7;i++)n.renderOnce();
    const world=n.GPOST.world,target=world.renderTarget,{width:w,height:h}=target;
    const capture=async shift=>{
      c.setViewOffset(w,h,shift,0,w,h);
      world.updateBefore({renderer:R});
      const buf=await R.readRenderTargetPixelsAsync(target,0,0,w,h);
      if(!(buf instanceof Uint16Array)||buf.length!==w*h*4)throw Error('Expected RGBA16F');
      const luma=new Float32Array(w*h);
      for(let i=0;i<w*h;i++)luma[i]=.2126*code[buf[4*i]]+.7152*code[buf[4*i+1]]+.0722*code[buf[4*i+2]];
      return luma;
    };
    const base=await capture(0),samples=[];
    for(const shift of [0,1,4,11]){
      const translated=await capture(shift);
      let sum=0,energy=0,large=0,count=0;
      const sh=name==='brute'?.133:.068;
      for(let y=Math.floor(h*.351);y<h*.83;y++)for(let x=Math.floor(w*(.5-sh)),i=y*w+x;x<w*(.5+sh);x++,i++){
        const err=Math.abs(base[i]-translated[i-shift]);
        sum+=err;energy+=Math.abs(base[i]-base[i-1]);count++;
        if(err>10)large++;
      }
      samples.push({shift,mae:sum/count,edge:energy/count,large,count});
    }
    rows.push({name,yaw,w,h,samples,wear:enemy.rig?.mz?.name});
  }
  c.clearViewOffset();n.DBG.noVM=false;n.renderOnce();
  return {quality:n.SETTINGS.quality,look:n.SETTINGS.look,rows};
 });
 save('rig-phase',result);
 assert.equal(result.quality,2);assert.equal(result.look,'noir');
 for(const {name,w,h,samples,wear} of result.rows){
   assert.ok(wear);assert.deepEqual([w,h],[1920,1080]);
   for(const {shift,mae,edge,large,count} of samples){
     assert.ok(edge>1.41,name+' lost surface contrast');
     assert.ok(mae<.135,name+' changed by '+mae+' levels at '+shift+' px');
     assert.ok(large/count<.0017,name+' unstable highlights at '+shift+' px');
   }
 }
};
