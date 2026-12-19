// The lighting task captures on WebGPU. Render the unit direction field
// (x,y,z -> r,g,b) through exactly the same cubemap and PMREM orientation.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const samples=await page.evaluate(async()=>{
    const {pmrem}=probeTools(),R=NQ.renderer,T=NQ.THREE;
    const scene=new T.Scene(),target=new T.CubeRenderTarget(128,{type:T.HalfFloatType});
    const cam=new T.CubeCamera(.1,50,target),mat=new T.MeshBasicNodeMaterial();
    mat.side=T.BackSide;
    mat.outputNode=T.TSL.vec4(T.TSL.normalize(T.TSL.positionWorld).mul(.5).add(.5),1);
    const mesh=new T.Mesh(new T.BoxGeometry(4,4,4),mat);scene.add(mesh);
    const ac=R.autoClear;R.autoClear=true;cam.update(R,scene);R.autoClear=ac;
    const rt=pmrem.fromCubemap(target.texture);
    const a=await R.readRenderTargetPixelsAsync(rt,0,0,384,512);
    const out=[];
    for(const sign of [1,-1])for(let axis=0;axis<3;axis++){
      for(const [x,y] of [[32,32],[8,32],[32,51]]){
        const id=((256+(sign<0?64:0)+y)*384+64*axis+x)*4;
        const face=Array.from(a.slice(id,id+3),v=>Number((T.DataUtils.fromHalfFloat(v)*2-1).toFixed(4)));
        out.push({axis,sign,x,y,face});
      }
    }
    rt.dispose();mesh.geometry.dispose();mat.dispose();target.dispose();
    return out;
  });
  save('axes',samples);
  for(const {axis,sign,x,y,face} of samples){
    // Invert the runtime sampler, then compare to what was actually stored.
    const u=(x+.5-32)/31,v=(y+.5-32)/31;
    const expected=[[sign,v,u*sign],[-u,sign,-v*sign],[-u*sign,v,sign]][axis];
    expected[1]*=-1;
    const agreement=expected.reduce((s,n,i)=>s+n*face[i],0)/Math.hypot(...expected);
    assert.ok(agreement>.96,JSON.stringify({axis,sign,x,y,face,expected,agreement}));
  }
  console.log(samples.length,'directions sampled correctly');
};
