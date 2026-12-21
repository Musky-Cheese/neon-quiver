// Compare the emitted TSL with a numerical integral on actual GPU pixels.
// Each row changes the offset of the ray, each column the foreground depth.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,T=n.THREE,S=n.TSL,R=n.renderer,A=n.AIR;
    n.noLoop(true);n.play();n.run(5);n.renderOnce();
    const w=128,h=48;
    const rt=new T.RenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false});
    const material=new T.NodeMaterial();
    material.fragmentNode=S.Fn(()=>{
      const d=S.floor(S.screenCoordinate.x).mul(.25).toVar();
      const h=S.floor(S.screenCoordinate.y).mul(.25).toVar();
      const light=n.streetScatter(S.vec3(h,0,0),S.vec3(0,0,1),d);
      return S.vec4(light.x,d,h,1);
    })();
    const mesh=new T.QuadMesh(material),prev=R.getRenderTarget();
    const pos=A.pos[0].clone(),col=A.col[0].clone(),count=A.count.value,fog=A.fog.value;
    const rows=[];
    try{
      A.fog.value=1;A.count.value=1;
      for(const [centre,radius,source] of [[9,6.75,0],[.25,3.5,0],[-2,4.75,0],[21,9.25,0],[9,6.75,.75]]){
        A.pos[0].set(0,0,centre,radius);
        A.col[0].set(1/n.NQN.uAirK.value,0,0,source*source);
        R.setRenderTarget(rt);mesh.render(R);R.setRenderTarget(prev);
        const raw=await R.readRenderTargetPixelsAsync(rt,0,0,w,h);
        const number=raw instanceof Uint16Array?T.DataUtils.fromHalfFloat:x=>x;
        let peak=0,error=0,dark=0,escaped=0,samples=0,backwards=0;
        for(let y=0;y<h;y++){
          let last=0;
          for(let x=0;x<w;x++){
            const i=(y*w+x)*4,t=number(raw[i+1]),offset=number(raw[i+2]);
            const actual=number(raw[i]);
            if(!Number.isFinite(actual)||actual<0||t!==x*.25||offset<0||offset>11.75)
              throw Error('Invalid probe at '+[x,y,actual,t,offset]);
            const steps=512,dt=t/steps;
            let sum=0;
            for(let j=0;j<steps;j++){
              const s=(j+.5)*dt-centre;
              const r2=Math.max(.06,source*source)+offset*offset+s*s;
              sum+=Math.max(0,1-r2/(radius*radius))**2/r2;
            }
            const expected=sum*dt;
            if(expected===0){dark++;if(actual>3e-6)escaped++}
            peak=Math.max(peak,actual);
            error=Math.max(error,Math.abs(expected-actual)/Math.max(.05,expected));
            if(actual<last-.000003)backwards++;
            last=actual;samples++;
          }
        }
        rows.push({centre,radius,source,peak,error,dark,escaped,samples,backwards});
      }
    }finally{
      A.pos[0].copy(pos);A.col[0].copy(col);A.count.value=count;A.fog.value=fog;
      R.setRenderTarget(prev);rt.dispose();material.dispose();n.renderOnce();
    }
    return {api:n.backend(),rows};
  });
  save('air-integral',data);
  assert.ok(data.rows[4].peak<data.rows[0].peak/2,'Broad flames should disperse the peak');
  for(const r of data.rows){
    assert.ok(r.peak>.01&&r.dark>100&&r.samples===6144);
    assert.equal(r.escaped,0,'Light crossed a fully clipped segment');
    assert.ok(r.error<.004,'Numerical integral disagreement '+JSON.stringify(r));
    assert.equal(r.backwards,0,'Longer paths lost scattered light');
  }
};
