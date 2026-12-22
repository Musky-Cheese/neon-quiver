// Q=2 H=900 LOOK=noir node test/rebirth.cjs build/drops webgl test test/rain.cjs
// Find a ripple with the fragment shader. Isolate the matching drop in
// the vertex shader, then track it all the way to the street and back up.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,T=n.THREE,R=n.renderer,S=n.rainLines,U=n.RAIN_U;
    n.noLoop(true);n.play();resetScene([0,19,0,-.33]);
    n.DREAD.on=false;
    for(let i=0;i<15;i++)n.renderOnce();
    const cam=n.camera,world=n.GPOST.world,rt=world.renderTarget;
    const w=rt.width,h=rt.height,gl=R.backend.gl;
    const lut=Float32Array.from({length:65536},(_,i)=>T.DataUtils.fromHalfFloat(i));
    async function read(){
      world.updateBefore({renderer:R});
      return R.readRenderTargetPixelsAsync(rt,0,0,w,h);
    }
    const project=p=>{
      const v=p.clone().project(cam);
      return [w*(1+v.x)*.5,h*(1+(gl?1:-1)*v.y)*.5];
    };
    const {float,uniform}=n.TSL,cell=uniform(new T.Vector2(1,31));
    const material=new T.NodeMaterial();
    material.fragmentNode=n.rainClock(cell,float(0));
    const quad=new T.QuadMesh(material);
    const buffer=new T.RenderTarget(32,1,{type:T.HalfFloatType,depthBuffer:false});
    const target=R.getRenderTarget(),g=S.geometry,wattr=g.attributes.weather;
    const backup=wattr.array.slice(0,4),count=g.instanceCount;
    const rows=[];
    try{
      R.setRenderTarget(buffer);quad.render(R);R.setRenderTarget(target);
      const px=await R.readRenderTargetPixelsAsync(buffer,0,0,32,1);
      const [dx,dz,rate,phase]=Array.from(px.slice(0,4),v=>lut[v]);
      const origin=new T.Vector3((1.5+dx)/1.93,.025,(31.5+dz)/1.93);
      const impact=(11-phase)/rate,contact=project(origin);
      const eye=new T.Vector3().setFromMatrixPosition(cam.matrixWorld);
      const cx=Math.floor(eye.x*1.93),cz=Math.floor(eye.z*1.93);
      wattr.setXYZW(0,1-cx,31-cz,0,2);wattr.needsUpdate=true;
      g.instanceCount=1;
      const evaluate=async(dt,density=1.6,turn=0,wind=0)=>{
        n.GAME.time=impact+dt;n.renderOnce();
        U.uWind.value.set(wind,0);U.speed.value.set(0,0,0);U.rate.value.set(turn,0);
        n.NQU.uTime.value=impact+dt;
        U.uDens.value=density;
        const mask=S.layers.mask;S.layers.mask=0;const clear=await read();
        S.layers.mask=mask;const wet=await read();
        const align=256/wet.BYTES_PER_ELEMENT;
        const stride=gl||wet.length===4*w*h?4*w:Math.ceil(4*w/align)*align;
        let energy=0,peak=0,visible=0,u=0,v=0;
        let x0=w,y0=h,x1=0,y1=0;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const k=y*stride+4*x;
          if(wet[k+1]===clear[k+1])continue;
          const d=lut[wet[k+1]]-lut[clear[k+1]];
          if(d<.003)continue;
          if(!Number.isFinite(d))throw Error('non-finite streak');
          x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
          energy+=d;u+=d*(x+.5);v+=d*(y+.5);peak=Math.max(peak,d);visible++;
        }
        let x=null,y=null;
        if(energy){x=u/energy-contact[0];y=(v/energy-contact[1])*(gl?1:-1)}
        return {dt,x,y,turn,wind,energy,peak,visible,span:visible?x1-x0+1:0,height:visible?y1-y0+1:0};
      };
      for(const t of [-.131,-.069,-.022,.004,.064,.276])rows.push(await evaluate(t));
      const dark=await evaluate(-.069,0);
      const pan=await evaluate(-.069,1.6,2.27),wind=await evaluate(-.069,1.6,0,.71);
      // Freeze a wide-field drop at eye height in front of the route
      // map. The roof, not the map, is between this point and the sky.
      const under=async z=>{
        const side=38.6;
        wattr.setXYZW(0,.5+4.38/side,.5+z/side,.5+1.31/side,.73);
        wattr.needsUpdate=true;
        return evaluate(-impact);
      };
      const roof=await under(13.13),outside=await under(14.69);
      return {api:n.backend(),roof,outside,camera:eye.toArray(),cx,cz,w,h,origin:origin.toArray(),rate,phase,impact,contact,rows,dark,pan,wind,
        fault:n.GPU.lost||gl?.getError()||0};
    }finally{
      g.instanceCount=count;wattr.array.set(backup,0);wattr.needsUpdate=true;
      R.setRenderTarget(target);buffer.dispose();material.dispose();
      n.renderOnce();
    }
  });
  save('rain',data);
  const {rows:[high,mid,low,hit,arc,clear],dark,pan,wind,h}=data;
  assert.equal(data.fault,0);
  assert.equal(data.roof.visible,0,'precipitation under the shelter');
  assert.ok(data.outside.visible,'no rain outside shelter');
  assert.ok(high.visible&&mid.visible&&low.visible&&high.y>mid.y&&mid.y>low.y&&low.y>0,'fall');
  assert.ok(hit.visible&&Math.hypot(hit.x,hit.y)<h*.005,'landing must coincide with ripple centre');
  assert.ok(arc.visible&&arc.y>hit.y&&clear.visible===0&&dark.visible===0,'crown, drain and dry weather');
  assert.ok(pan.span>mid.span&&wind.x<mid.x-h*.005,'projection did not follow camera or wind');
};
