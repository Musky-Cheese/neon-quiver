// High uses the same allocation over adjacent Auto steps. Inspect the
// viewport submitted to the GPU so both accidental full-size drawing and
// incorrect offsets on WebGL's inverted y axis fail this test.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const before=page.viewportSize();
  const sets=[];
  try{
    for(const [width,height] of [[1371,773],[1600,900],[987,725]]){
      await page.setViewportSize({width,height});
      sets.push(await page.evaluate(()=>{
        const n=NQ,api=n.renderer.backend,g=n.GPOST,gl=api.gl;
        if(n.SETTINGS.quality!==2)throw Error('Use High');
        const E=!gl&&GPURenderPassEncoder.prototype;
        const old={capture:window.__NQ_CAPTURE,res:n.SETTINGS.res,pressure:n.PERF.pressure,reduced:n.PERF.reduced,
          scale:n.PERF.scale,level:n.PERF.level,begin:api.beginRender,viewport:E&&E.setViewport};
        n.noLoop(true);window.__NQ_CAPTURE=0;
        n.play();resetScene([0,19,0,-.08]);n.DREAD.on=false;n.bow('drawing',.94,0);
        const targets=new Map(),steps=[];
        let recorded=null,previous=null;
        if(E)E.setViewport=function(x,y,w,h,...rest){
          if(recorded)recorded.viewport=[x,y,w,h];
          return old.viewport.call(this,x,y,w,h,...rest);
        };
        api.beginRender=function(c){
          const t=c.renderTarget,rec=targets.get(t);
          if(!rec)return old.begin.call(this,c);
          recorded=rec;
          // A WebGPU encoder starts at the entire attachment.
          rec.viewport=[0,0,t.width,t.height];
          rec.capacity=[t.width,t.height];rec.calls++;
          try{
            const v=old.begin.call(this,c);
            if(gl){
              const [x,y,w,h]=gl.getParameter(gl.VIEWPORT);
              rec.viewport=[x,t.height-h-y,w,h];
            }
            return v;
          }finally{recorded=null}
        };
        try{
          n.renderOnce();
          for(const [auto,k,level] of [[true,1,0],[true,.92,2],[true,.84,3],[true,.76,4],
            [true,.92,2],[false,.85,0],[true,.68,5],[true,.5,7],[true,.84,3],[false,1,0],
            [true,1,1],[true,.76,4],[true,1,0],[false,.5,0],[false,1,0]]){
            n.SETTINGS.res=auto?'auto':Math.round(k*100);
            Object.assign(n.PERF,{scale:auto?k*k:1,level,pressure:level?.5+.077*level:0});
            targets.clear();
            const add=(pass,name,div)=>targets.set(pass.renderTarget,{name,div,calls:0});
            add(g.world,'city',1);add(g.vm,'archer',1);add(g.comb,'composite',1);
            add(g.contact.raw,'contact',2);
            g.streak.forEach((band,i)=>add(band,'streak'+i,2));
            n.pose(home);n.renderOnce();
            if(gl?.getError()||n.GPU.lost)throw Error('Invalid frame '+k);
            const a=g.world.renderTarget,b=g.vm.renderTarget;
            const pair=[a,b].map(t=>gl?api.get(t.texture).textureGPU:api.get(t.texture).texture);
            const retained=!!previous&&pair.every((x,j)=>x&&x===previous[j]);
            const scene=[n.R3.W,n.R3.H],out=[n.R3.outW,n.R3.outH];
            steps.push({auto,k,scene,out,retained,draws:[...targets.values()]});
            previous=pair;
          }
        }finally{
          targets.clear();api.beginRender=old.begin;
          if(E)E.setViewport=old.viewport;
          window.__NQ_CAPTURE=old.capture;n.SETTINGS.res=old.res;
          Object.assign(n.PERF,{scale:old.scale,level:old.level,pressure:old.pressure,reduced:old.reduced});
          n.renderOnce();
        }
        return steps;
      }));
    }
  }finally{await page.setViewportSize(before)}
  save('active-viewport',sets);
  let samples=0;
  for(const steps of sets){
    let resident=false;
    for(const {auto,k,scene,out,retained,draws} of steps){
      const cropped=auto&&k>=.76;
      assert.deepEqual(scene,out.map(x=>Math.floor(x*k)),'scene '+k);
      if(resident&&cropped)assert.ok(retained,'camera textures replaced at '+k);
      resident=cropped;
      for(const {name,calls,viewport,capacity,div} of draws){
        assert.ok(calls>=1,name+' not submitted');
        const half=q=>q.map(v=>Math.floor(v/div));
        assert.deepEqual(viewport,[0,0,...half(scene)],name+' raster '+k);
        assert.deepEqual(capacity,half(cropped?out:scene),name+' storage '+k);
        samples++;
      }
    }
  }
  console.log(samples,'pass viewports,',sets.length,'windows');
};
