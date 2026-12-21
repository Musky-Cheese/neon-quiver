// Q=2 LOOK=noir node test/rebirth.cjs build/steam webgpu test test/steam.cjs
// Freeze a real arrow after impact, then A/B the raw light target in one
// simulation tick. This excludes splashes, tonemapping and every HUD layer.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  await page.waitForFunction(()=>['ready','fallback'].includes(NQ.STEAM.state));
  const data=await page.evaluate(async()=>{
    const n=NQ,S=n.STEAM,gl=n.renderer.backend.gl;
    const site=n.WORLD.steam.find(s=>s[0]===-6&&s[2]===13);
    if(S.state!=='ready'||!site)throw Error('Missing steam or grate');
    const light=n.GPOST.shaft.light;
    async function read(){
      n.renderOnce();
      const rt=light.renderTarget,{width,height}=rt;
      const data=await n.renderer.readRenderTargetPixelsAsync(rt,0,0,width,height);
      const half=data instanceof Uint16Array;
      const decode=half?n.THREE.DataUtils.fromHalfFloat:x=>x;
      const row=width*4,pad=256/data.BYTES_PER_ELEMENT;
      const stride=gl||data.length===row*height?row:Math.ceil(row/pad)*pad;
      const px=new Float32Array(width*height*2);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=stride*y+4*x,j=2*(y*width+x);
        const e=decode(data[i])+decode(data[i+1])+decode(data[i+2]);
        const z=decode(data[i+3]);
        if(!Number.isFinite(e)||e<0||!(z>0&&z<=100))throw Error('Invalid scattering');
        px[j]=e;px[j+1]=z;
      }
      return px;
    }
    function compare(a,b){
      let peak=0,count=0,near=0,nearChanged=0,unstable=0;
      for(let i=0;i<a.length;i+=2){
        if(a[i+1]!==b[i+1]){unstable++;continue}
        const d=Math.abs(a[i]-b[i]);
        peak=Math.max(peak,d);
        if(d>.001)count++;
        if(a[i+1]<3.73){
          near++;
          if(d>.001)nearChanged++;
        }
      }
      return {count,fraction:2*count/a.length,peak,near,nearChanged,unstable};
    }
    n.play();resetScene([-6.1,16.2,-.078,-.397]);
    n.GAME.time=12;n.DREAD.on=false;
    for(let i=0;i<34;i++){n.step(1/60);n.pose(home);n.renderOnce()}
    n.pose({swayX:0,swayY:0});n.bow('drawing',1,0);n.fire(0,n.bowRelease());
    const a=n.PROJ.at(-1);
    for(let i=0;i<8;i++){n.step(1/60);n.renderOnce()}
    const w=S.cuts.get(site);
    if(!w||!a.stuck)throw Error('No shaft at test grate');
    const error=Math.hypot(w.x+w.dx-a.x-.05*a.dir[0],w.y+w.dy-a.y-.05*a.dir[1],w.z+w.dz-a.z-.05*a.dir[2]);
    const on=await read(),slot=S.active.indexOf(site);
    const shot={phase:S.site[slot].w,wind:S.gust.value.toArray(),at:S.points[slot].toArray(),
      axis:S.axes[slot].toArray(),radiance:S.light[slot].toArray()};
    S.cuts.delete(site);
    const off=await read();
    S.cuts.set(site,w);
    const again=await read();
    n.run(33);n.renderOnce();
    const index=S.active.indexOf(site);
    const expired=index>=0&&S.points[index].w===-1;
    // The Brute stands in front of the column. Light behind its body
    // must be cut off by the scene's depth, even around the silhouette.
    n.play();resetScene([-6,20,0,-.15]);
    const z=n.spawnZombie('brute',-6,17,1);
    Object.assign(z,{speed:0,yaw:0,scale:1.5,losT:5,atkCd:9});
    n.run(5);n.pose(home);
    for(let i=0;i<8;i++)n.renderOnce();
    const plume=await read();
    let occluded;
    try{
      S.state='fallback';
      occluded=compare(plume,await read());
    }finally{S.state='ready'}
    n.play();resetScene([-6,15.93,-.021,-.496]);
    n.INPUT.keys.KeyW=true;
    let peak=0;
    for(let i=0;i<68;i++){n.step(1/60);peak=Math.max(peak,S.flow.get(site)?.length()||0)}
    n.INPUT.keys.KeyW=false;
    n.run(110);
    const rest=S.flow.get(site)?.length()||0;
    n.play();resetScene([-6,20,0,-.15]);
    const runner=n.spawnZombie('runner',-6,13,1);
    Object.assign(runner,{mvz:2,speed:4,losT:4,flank:0,lane:0,atkCd:9});
    n.run(4);
    const enemy=S.flow.get(site)?.length()||0;
    n.play();
    const clean=!S.cuts.has(site)&&!S.flow.has(site);
    return {api:n.backend(),q:n.R3.quality,shot,error,expired,wake:compare(on,off),repeat:compare(on,again),
      occluded,peak,rest,enemy,clean,lost:n.GPU.lost,gl:gl?.getError()||0};
  });
  save('steam',data);
  assert.ok(data.error<1e-6&&data.expired,'wake extends beyond a hit in space or time');
  assert.ok(data.wake.peak>.003&&data.wake.count>12&&data.repeat.count===0,'no local arrow displacement');
  assert.ok(data.wake.fraction>.001&&data.wake.fraction<.011,'arrow cut has implausible size');
  assert.ok(data.occluded.count>80&&data.occluded.near>250&&!data.occluded.nearChanged,'light through infected');
  assert.ok(data.peak>.09&&data.peak<=.60001&&data.enemy>.01&&data.rest<.002&&data.clean,'body wake');
  assert.ok(!data.lost&&!data.gl);
};
