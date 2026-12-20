// LOOK=noir Q=2 H=1080 node test/rebirth.cjs ../turn webgpu test test/material-turns.cjs
// A material can trigger a synchronous node build even if it ultimately
// reuses a program. Track creation at the actual renderer boundary.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(async()=>{
    const N=NQ,R=N.renderer,debug=R.debug,previous=debug.onNodeBuilderCreated;
    const builds=[],draws=new Set(),areas=[],hooks=new Map(),pipeline=[];
    const backend=R.backend,create=backend.createRenderPipeline;
    backend.createRenderPipeline=function(ro,...args){
      const start=performance.now(),v=create.call(this,ro,...args);
      pipeline.push({area,i,name:ro.object?.name,material:ro.material?.name,ms:performance.now()-start});
      return v;
    };
    let area='plaza',i=0;
    for(const m of N.PR.meshes){
      const before=m.onBeforeRender;
      hooks.set(m,before);
      m.onBeforeRender=function(...args){
        if(args[2]===N.camera)draws.add(this.name);
        return before.apply(this,args);
      };
    }
    debug.onNodeBuilderCreated=(b,o)=>{
      if(previous)previous(b,o);
      const obj=o.object;
      builds.push({area,i,name:obj.name,material:o.material.name,camera:o.camera.id,owner:obj.material?.id,index:obj.geometry?.index?.array?.constructor.name,
        main:o.camera===N.camera,world:o.material===obj.material,
        chart:hooks.has(obj),attributes:Object.keys(obj.geometry?.attributes||{})});
    };
    const points=[
      ['plaza',0,17.895],['forecourt',0,68],['residential',-7,111],['garden',0,187],
      ['shore',-16,231],['manor',0,219],['ward',-126,129,8.4],['bridge',-108.84,0,6.6],
      ['market',109,-9],['docks',118,-98],['yard',-55,-100],['station',0,-115]
    ];
    try{
      for(const [name,x,z,y=0] of points){
        area=name;
        resetScene([x,z,0,0,y]);
        const costs=[],n=name==='plaza'?36:12;
        for(i=0;i<n;i++){
          N.pose({...home,yaw:-i*Math.PI*2/n});
          const t=performance.now();
          N.renderOnce();
          costs.push(performance.now()-t);
          await new Promise(r=>requestAnimationFrame(r));
        }
        areas.push({name,ms:costs.map(v=>+v.toFixed(2))});
      }
    }finally{
      debug.onNodeBuilderCreated=previous;
      backend.createRenderPipeline=create;
      for(const [m,f] of hooks)m.onBeforeRender=f;
    }
    return {draws:[...draws],areas,builds,pipeline,lost:N.GPU.lost,error:R.backend.gl?.getError()||0};
  });
  save('turns',report);
  console.log('Charted meshes',report.draws.length,'new graphs',report.builds.length,'new pipelines',report.pipeline.length);
  assert.ok(report.draws.some(k=>k.startsWith('garden-')),'No lightmapped garden geometry was drawn');
  assert.deepEqual(report.builds.filter(e=>e.chart&&e.world&&e.main),[],'Garden material built during movement');
  assert.deepEqual(report.pipeline.filter(p=>/^garden-\d+$/.test(p.name)&&p.material==='ShadowMaterial'),[],'Garden shadow pipeline created during movement');
  assert.equal(report.lost,false);
  assert.equal(report.error,0);
};
