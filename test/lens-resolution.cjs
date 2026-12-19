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
        const size=t=>[t.width,t.height];
        const input=(id,value,evt='change')=>{
          const el=document.getElementById(id);
          el.value=String(value);el.dispatchEvent(new Event(evt,{bubbles:true}));
        };
        const canvas=document.getElementById('gl');
        for(const [i,[res,scale,level]] of [
          [100],[85],[75],[67],[50],['auto',.92,2],['auto',.68,5],['auto',1,0],[100],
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
            w,h,display:size(canvas),world:size(b.world.renderTarget),label:document.getElementById('pixels2').textContent,
            camera:n.reticlePosition(w,h),composite:size(b.comb.renderTarget),vm:size(b.vm.renderTarget),
            scene:[r.W,r.H],want:[w*pixels*f,h*pixels*f],applied:n.GRADE_U.uSharp.value,
            ao:b.ao&&size(b.ao._aoRenderTarget),pre:b.pre&&size(b.pre.renderTarget),
            taa:b.taa&&size(b.taa._historyRenderTarget),previous:b.taa&&size(b.taa._previousDepthNode.value),
            contact:b.contact&&size(b.contact.raw.renderTarget),
            textures:n.renderer.info.memory.textures,gl:n.renderer.backend.gl?.getError()||0,lost:n.GPU.lost});
        }
        return results;
      },q);
      data.push(...result);save('lens-resolution',data);
      const centre=result[0].camera;
      for(const r of result){
        assert.ok(!r.lost&&!r.gl);
        const [x,y]=r.scene;
        assert.ok(Math.abs(x-r.want[0])<=1.01&&Math.abs(y-r.want[1])<=1.01,JSON.stringify(r));
        if(r.q!==1||r.res!=='auto'||!r.level)assert.deepEqual(r.display,[width,height]);
        for(const key of ['world','composite','vm','pre','ao','taa','previous'])if(r[key])assert.deepEqual(r[key],r.scene,key);
        if(r.contact)assert.deepEqual(r.contact,[Math.floor(x*.5),Math.floor(y*.5)]);
        assert.deepEqual(r.stored,[r.sharp,r.res]);
        assert.deepEqual(r.menu,Array(2).fill(Math.round(r.sharp*100)+'%'));
        assert.equal(r.applied,r.sharp);
        assert.ok(r.label.includes(x+' × '+y));
        assert.ok(Math.hypot(centre[0]-r.camera[0],centre[1]-r.camera[1])<.25,'aim shifted');
      }
      assert.ok(result.at(-1).textures<=result[0].textures+2,'resizing leaks');
      console.log(width,height,q,result.length,'scene, lens and history checks passed');
    }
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
