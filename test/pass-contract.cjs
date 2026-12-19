// Verify that the first real luminance sample uses an already-prepared
// pipeline, without ever inheriting the loading image. Run this test first
// in a fresh capture session at Rain Noir, High.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,r=n.renderer,b=n.GPOST,T=n.THREE,Tsl=T.TSL;
    const live=n.EYE.live,clock=performance.now,report={api:n.backend(),maps:[]};
    let now=2e6;
    const programs=()=>r.info.memory.programs;
    try{
      performance.now=()=>now;
      n.EYE.live=false;resetScene([0,21,0,.012]);
      n.DREAD.on=false;n.DREAD.next=1e7;n.WX.flash=0;
      for(let i=0;i<6;i++){n.renderOnce();now+=77}
      report.before=await b.meter.sample();
      report.samples=n.EYE.samples;
      report.start=programs();
      n.EYE.live=true;
      for(let j=0;j<12;j++){n.renderOnce();now+=77}
      report.end=programs();
      report.live=await b.meter.sample();
      report.count=n.EYE.samples-report.samples;
      b.meter.reset();
      report.reset=await b.meter.sample();
      const mapKeys=['occ','indoor','texA','texN'];
      for(const [key,source] of [...mapKeys.map(k=>[k,n.TEXN[k]]),['lm',n.PRT.lm],['local',n.REFLECT.tex]]){
        const node=source.sample(Tsl.vec2(.5)).level(0),texture=node.value;
        if(texture.matrixAutoUpdate)texture.updateMatrix();
        report.maps.push({key,fixed:node.updateMatrix===false&&node._flipYUniform===null,
          transform:!texture.matrix.equals(new T.Matrix3()),bitmap:!!(texture.image instanceof ImageBitmap&&texture.flipY),
          target:!!(texture.isRenderTargetTexture||texture.isFramebufferTexture||texture.isDepthTexture),
          inherited:node.getBase()===source.getBase()&&texture===source.value});
      }
      report.mirrorDynamic=n.TEXN.refl.constructor!==n.TEXN.occ.constructor;
      const pooled=n.scene.children.filter(v=>v.isPointLight&&v.userData.nqPool);
      report.pool=pooled.length;
      report.unit=pooled.every(v=>v.decay===1&&v.distance>0&&v.castShadow===false&&v.layers.mask===-1);
      if(n.backend()==='webgl2'){
        const other=new T.PointLight(),spot=new T.SpotLight(),ambient=new T.AmbientLight(),shadow=new T.PointLight();
        shadow.userData.nqPool=true;shadow.castShadow=true;
        const node=r.lighting.createNode([other,pooled[1],shadow,pooled[4],ambient,spot]);
        report.forward=node.pooled&&node.getBuiltinLights().length===4&&[other,shadow,ambient,spot].every(l=>node.getBuiltinLights().includes(l));
        node.setLights([ambient]);report.empty=!node.pooled&&node.getBuiltinLights().length===1;
        node.setLights(pooled);report.restored=node.pooled&&!node.getBuiltinLights().length;
      }
      report.lost=n.GPU.lost;report.gl=r.backend.gl?.getError()||0;
    }finally{n.EYE.live=live;performance.now=clock;b.meter.reset()}
    return report;
  });
  save('pass-contract',data);
  assert.deepEqual(data.before,[0,1,1]);assert.deepEqual(data.reset,[0,1,1]);
  assert.equal(data.samples,0);assert.equal(data.count,12);assert.ok(data.live[0]>0&&data.live.every(Number.isFinite));
  assert.equal(data.end,data.start,'first exposure sample created a shader');
  for(const t of data.maps)assert.ok(t.fixed&&t.inherited&&!t.transform&&!t.bitmap&&!t.target,JSON.stringify(t));
  assert.ok(data.mirrorDynamic&&data.unit&&!data.lost&&!data.gl);assert.equal(data.pool,16);
  if(data.api==='webgl2')assert.ok(data.forward&&data.empty&&data.restored);
  console.log(data.maps.length,'fixed maps,',data.count,'live exposure samples,',data.end-data.start,'new programs');
};
