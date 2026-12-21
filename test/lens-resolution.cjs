// Exercise real-size targets under the capture runner. The native lens
// must not silently turn the underlying world, bow or AA into a full-size
// pass. Odd window dimensions catch mismatched depth and colour buffers.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const old=page.viewportSize(),data=[];
  await page.evaluate(()=>{
    const n=NQ;
    window.focusReturn={dpr:window.__NQ_CAPTURE_DPR,capture:window.__NQ_CAPTURE,
      quality:n.SETTINGS.quality,res:n.SETTINGS.res,sharpness:n.SETTINGS.sharpness};
    window.__NQ_CAPTURE=0;
    n.noLoop(true);n.play();resetScene([0,21,0,-.06]);
    n.bow('drawing',.984,0);n.DREAD.on=false;
  });
  for(const [width,height] of [[1365,767],[1920,1080]]){
    await page.setViewportSize({width,height});
    for(const q of (width===1365?[2,1,3]:[3,1,2])){
      const result=await page.evaluate(q=>{
        const n=NQ,b=n.GPOST,r=n.R3,results=[];
        n.SETTINGS.quality=q;
        const size=t=>[t.width,t.height],active=t=>[t.viewport.z,t.viewport.w];
        const input=(id,value,evt='change')=>{
          const el=document.getElementById(id);
          el.value=String(value);el.dispatchEvent(new Event(evt,{bubbles:true}));
        };
        const canvas=document.getElementById('gl');
        for(const [i,[res,scale,level]] of [
          [100],[85],[75],[67],[50],['auto',.92,2],['auto',.84,3],['auto',.76,4],
          ['auto',.68,5],['auto',1,0],[100],
        ].entries()){
          input(i%2?'res':'res2',res);
          if(scale)Object.assign(n.PERF,{scale:scale*scale,level,pressure:level?.5+.077*level:0});
          const sharp=[0,.25,.65,1][i%4];
          input(i%2?'sharpness2':'sharpness',sharp,'input');
          n.pose(home);n.renderOnce();n.renderOnce();
          const w=canvas.clientWidth,h=canvas.clientHeight;
          const f=res==='auto'?scale:+res/100;
          const pixels=res==='auto'&&q===1?Math.min(1,Math.sqrt(921600/(w*h))):q===3&&res!=='auto'?1.5:1;
          const saved=JSON.parse(localStorage.nq_settings);
          results.push({
            q,res,scale,level,sharp,stored:[saved.sharpness,saved.res],menu:['sharpnessValue','sharpness2Value'].map(id=>document.getElementById(id).value),
            w,h,display:size(canvas),world:active(b.world.renderTarget),label:document.getElementById('pixels2').textContent,
            badges:['','2'].map(id=>{
              const el=document.getElementById('renderScale'+id);
              return {scale:el.textContent,reduced:el.hasAttribute('data-reduced'),tip:el.parentElement.title};
            }),
            aspect:[n.camera.aspect,n.vmCamera.aspect,n.FIELD_CAM.aspect],
            optics:n.OPTICS.lens.value.toArray(),camera:n.reticlePosition(w,h),composite:active(b.comb.renderTarget),vm:active(b.vm.renderTarget),
            buffers:[b.world,b.vm,b.comb,b.contact?.raw].filter(Boolean).map(p=>size(p.renderTarget)),
            scene:[r.W,r.H],want:[w*pixels*f,h*pixels*f],applied:n.GRADE_U.uSharp.value,
            ao:b.ao&&size(b.ao._aoRenderTarget),pre:b.pre&&size(b.pre.renderTarget),
            taa:b.taa&&size(b.taa._historyRenderTarget),previous:b.taa&&size(b.taa._previousDepthNode.value),
            contact:b.contact&&active(b.contact.raw.renderTarget),
            textures:n.renderer.info.memory.textures,gl:n.renderer.backend.gl?.getError()||0,lost:n.GPU.lost});
        }
        return results;
      },q);
      data.push(...result);save('lens-resolution',data);
      const centre=result[0].camera;
      for(const r of result){
        assert.ok(!r.lost&&!r.gl);
        const [x,y]=r.scene;
        assert.deepEqual(r.aspect,Array(3).fill(width/height),'scale changed the field of view');
        assert.deepEqual(r.optics,result[0].optics,'scale changed the lens distortion');
        assert.ok(Math.abs(x-r.want[0])<=1.01&&Math.abs(y-r.want[1])<=1.01,JSON.stringify(r));
        if(r.q!==1||r.res!=='auto'||!r.level)assert.deepEqual(r.display,[width,height]);
        for(const key of ['world','composite','vm','pre','ao','taa','previous'])if(r[key])assert.deepEqual(r[key],r.scene,key);
        if(r.contact)assert.deepEqual(r.contact,[Math.floor(x*.5),Math.floor(y*.5)]);
        const capacity=q===2&&r.res==='auto'&&r.scale>=.76?r.display:r.scene;
        r.buffers.forEach((size,i)=>assert.deepEqual(size,
          i===3?capacity.map(x=>Math.floor(x*.5)):capacity,'attachment '+i));
        assert.deepEqual(r.stored,[r.sharp,r.res]);
        assert.deepEqual(r.menu,Array(2).fill(Math.round(r.sharp*100)+'%'));
        assert.equal(r.applied,r.sharp);
        assert.ok(r.label.includes(x+' × '+y));
        const ratio=Math.round(100*Math.min(x/width,y/height));
        assert.deepEqual(r.badges[0],r.badges[1]);
        // Ultra at 67% starts from 1.5×. A factor of 1.005 rounds to
        // 100% on these windows even though the canvas is supersampled.
        const nearNative=r.q===3&&r.res===67;
        if(nearNative)assert.ok(x>width+1&&y>height+1);
        const exact=x===width&&y===height;
        assert.equal(r.badges[0].scale,exact?'Native':nearNative?'>100% scale':ratio+'% scale');
        assert.equal(r.badges[0].reduced,x<width||y<height);
        assert.ok(r.badges[0].tip.includes(width+' × '+height));
        assert.ok(Math.hypot(centre[0]-r.camera[0],centre[1]-r.camera[1])<.25,'aim shifted');
      }
      assert.ok(result.at(-1).textures<=result[0].textures+2,'resizing leaks');
      console.log(width,height,q,result.length,'scene, lens and history checks passed');
    }
  }
  // Repeat with desktop scaling. A 1440p display at 175% has a CSS
  // window only 1,463 px wide. Stored values, HUD and scene refer to
  // different coordinate spaces. Check the real canvas and HDR targets.
  const client=await page.context().newCDPSession(page),scaled=[];
  try{
    for(const [width,height,density,w,h] of [
      [1536,864,1.25,1920,1080],[1463,823,1.75,2560,1440],
      [2560,1440,1.5,3840,2160],[1920,1080,2,3840,2160],
      [1536,864,2.5,3840,2160],[2304,1296,2,3840,2160],
    ]){
      await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:density,mobile:false});
      const capture=await page.evaluate(()=>{
        const n=NQ,cv=document.getElementById('gl'),el=document.getElementById('res2');
        n.SETTINGS.quality=2;
        return [100,85,100].map(res=>{
          el.value=String(res);el.dispatchEvent(new Event('change',{bubbles:true}));
          n.renderOnce();n.renderOnce();
          const hud=document.getElementById('hud2d');
          const t=n.GPOST.world.renderTarget,ratio=document.getElementById('renderScale2');
          return {res,dpr:devicePixelRatio,aspect:[n.camera.aspect,n.vmCamera.aspect,n.FIELD_CAM.aspect],
            css:[cv.clientWidth,cv.clientHeight],buffer:[cv.width,cv.height],
            hud:[hud.width,hud.height],scene:[n.R3.W,n.R3.H],target:[t.width,t.height],badge:ratio.textContent,tip:ratio.parentElement.title,
            saved:JSON.parse(localStorage.nq_settings).res,lost:n.GPU.lost,error:n.renderer.backend.gl?.getError()||0};
        });
      });
      const windowSize=[Math.round(width*density),Math.round(height*density)];
      for(const r of capture){
        assert.ok(!r.lost&&!r.error);
        assert.equal(r.saved,r.res);assert.equal(r.dpr,density);
        assert.deepEqual(r.aspect,Array(3).fill(width/height),'desktop scaling changed field of view');
        assert.deepEqual(r.css,[width,height]);assert.deepEqual(r.buffer,[w,h]);
        assert.deepEqual(r.scene,r.target);assert.deepEqual(r.hud,windowSize);
        assert.ok(r.scene.every((v,i)=>Math.abs(v-r.buffer[i]*r.res/100)<=1));
        const expected=Math.round(100*Math.min(r.scene[0]/windowSize[0],r.scene[1]/windowSize[1]));
        assert.equal(r.badge,expected===100?'Native':expected+'% scale');
        assert.ok(r.tip.includes(windowSize.join(' × ')));
      }
      scaled.push(...capture);save('scaled-windows',scaled);
    }
  }finally{
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.detach();
  }
  await page.setViewportSize(old);
  await page.evaluate(()=>{
    const n=NQ,{dpr,capture,quality,res,sharpness}=window.focusReturn;
    window.__NQ_CAPTURE=capture;window.__NQ_CAPTURE_DPR=dpr;delete window.focusReturn;
    n.SETTINGS.quality=quality;
    for(const [id,v,evt] of [['sharpness',sharpness,'input'],['res',res,'change']]){
      const el=document.getElementById(id);el.value=String(v);el.dispatchEvent(new Event(evt,{bubbles:true}));
    }
    n.play();n.renderOnce();
  });
};
