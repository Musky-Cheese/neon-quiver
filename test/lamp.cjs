// Q=2 H=900 LOOK=noir node test/rebirth.cjs build/lamp webgpu test test/lamp.cjs
// Control the street pass directly. Lock all movement and exposure before
// interposing a baffle. Sample the paving well away from the glass emitter.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,T=n.THREE,R=n.renderer,L=n.LAMP;
    n.noLoop(true);n.play();resetScene([0,33,0,-.105]);
    const noVM=n.DBG.noVM;
    n.DBG.noVM=true;n.DREAD.on=false;
    try{
      const z=n.spawnZombie('brute',0,23,1);
      Object.assign(z,{speed:0,atkCd:9,los:true,losT:9,yaw:0,scale:1.48,flank:0,lane:0,seed:.441});
      for(let i=0;i<8;i++){n.step(1/60);n.pose(home);n.renderOnce()}
      const unpowered=L.pos.value.w;
      z.lamp=true;
      for(let i=0;i<6;i++)n.renderOnce();
      const origin=L.pos.value.clone(),axis=L.axis.value.clone();
      const world=n.GPOST.world,rt=world.renderTarget,w=rt.width,h=rt.height,gl=R.backend.gl;
      const lut=Float32Array.from({length:65536},(_,i)=>T.DataUtils.fromHalfFloat(i));
      async function read(){
        world.updateBefore({renderer:R});
        const data=await R.readRenderTargetPixelsAsync(rt,0,0,w,h);
        const half=data instanceof Uint16Array,pad=256/data.BYTES_PER_ELEMENT;
        const stride=gl||data.length===w*h*4?w*4:Math.ceil(w*4/pad)*pad;
        let pixels=[];
        for(let y=Math.floor(h*.56);y<h;y+=2){
          const offset=(gl?h-y-1:y)*stride;
          for(let x=Math.floor(w*.16);x<w*.84;x+=2){
            const i=offset+4*x;
            pixels.push(half?lut[data[i]]:data[i]);
          }
        }
        return pixels;
      }
      const on=await read();
      const b=L.bounds[0],lo=b.lo.value.clone(),hi=b.hi.value.clone();
      b.lo.value.set(-1,-1,.083);b.hi.value.set(1,1,.179);
      const shield=await read();
      b.lo.value.copy(lo);b.hi.value.copy(hi);
      L.pos.value.w=0;
      const off=await read();
      L.pos.value.copy(origin);
      const repeat=await read();
      function diff(a){
        let sum=0,count=0,max=0;
        for(let i=0;i<a.length;i++){
          const d=Math.abs(a[i]-off[i]);
          sum+=d;max=Math.max(max,d);
          if(d>.001)count++;
        }
        return {mean:sum/a.length,count,max};
      }
      let position=0,turn=0,bright=0,spent=0,first=0;
      const thrown=new T.Vector3(),forward=new T.Vector3(),base=new T.Vector3(axis.x,axis.y,axis.z);
      n.dmgTest(z,135.2,'head',z.head,[.02,.07,-.997]);
      const shell=n.DEBRIS.find(d=>d.shell?.lamp)?.shell;
      if(!shell)throw Error('No lamp on released shell');
      for(let i=0;i<98;i++){
        n.step(1/60);n.renderOnce();
        const p=L.pos.value;
        if(shell.sounded){
          if(!first)first=i;
          if(p.w===0)spent++;
          continue;
        }
        if(p.w<.999)throw Error('Beam lost before ground contact');
        thrown.set(.054,.007,.116).applyMatrix4(shell.frame);
        position=Math.max(position,Math.hypot(thrown.x-p.x,thrown.y-p.y,thrown.z-p.z));
        forward.set(L.axis.value.x,L.axis.value.y,L.axis.value.z);
        turn=Math.max(turn,base.angleTo(forward));bright++;
      }
      n.play();n.renderOnce();
      return {api:n.backend(),w,h,unpowered,origin:origin.toArray(),axis:axis.toArray(),
        on:diff(on),shield:diff(shield),repeat:diff(repeat),position,turn,bright,first,spent,reset:L.pos.value.w};
    }finally{n.DBG.noVM=noVM}
  });
  save('lamp',data);
  assert.equal(data.unpowered,0);
  assert.equal(data.origin[3],1);
  assert.ok(data.axis[2]>.64&&data.axis[1]<0);
  assert.ok(data.on.count>300&&data.on.max>.012);
  assert.ok(data.shield.mean<data.on.mean*.02);
  assert.ok(Math.abs(data.repeat.mean-data.on.mean)<.01*data.on.mean);
  assert.ok(data.position<.0001&&data.turn>1.45);
  assert.ok(data.first>35&&data.bright===data.first&&data.bright+data.spent===98);
  assert.equal(data.reset,0);
};
