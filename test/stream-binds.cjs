// Compare world-space draw bindings with a separately updated per-object
// group. Exercise the mirror and both camera lenses while turning.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,r=n.renderer,b=r.backend,draw=b.draw,state=r._nodes;
    const same=new n.THREE.Matrix4(),keyed=new WeakMap(),calls=new WeakMap();
    const report={api:n.backend(),q:n.SETTINGS.quality,main:0,bow:0,other:0,shared:0,values:0,maps:0,draws:0};
    n.noLoop(true);n.play();n.DREAD.on=false;
    b.draw=function(ro,...args){
      const link=ro.nqView;
      if(link){
        const mesh=ro.object,id=mesh.name||ro.material.nqKind;
        if(mesh.nqView!==ro.material||!mesh.receiveShadow||!mesh.matrixWorld.equals(same)||mesh.isBatchedMesh)
          throw Error('Unexpected shared uniforms on '+id);
        const pass=state.nodeFrame.renderId;
        if(calls.get(link)===pass)report.shared++;
        calls.set(link,pass);
        if(ro.camera===n.camera)report.main++;
        else if(ro.camera===n.vmCamera)report.bow++;
        else report.other++;
        const live=ro.getBindings();
        let other=keyed.get(ro);
        if(!other){
          other=ro.getNodeBuilderState().createBindings();keyed.set(ro,other);
        }
        state.updateForRender(ro);
        for(let j=0;j<other.length;j++){
          if(live[j]===other[j])continue;
          for(let k=0;k<other[j].bindings.length;k++){
            const a=live[j].bindings[k],t=other[j].bindings[k];
            if(t.isUniformBuffer){
              const exp=t.buffer; t.update();
              const cur=a.buffer;
              if(cur.length!==exp.length)throw Error('Uniform length '+id);
              for(let i=0;i<cur.length;i++){
                if(cur[i]!==exp[i])throw Error('Uniform '+i+' on '+id+' '+cur[i]+' vs '+exp[i]);
              }
              t.clearUpdateRanges();report.values+=cur.length;
            }else if(t.isSampledTexture||t.isSampler){
              t.update();if(a.texture!==t.texture)throw Error('Different texture on '+id);
              report.maps++;
            }else if(t.isStorageBuffer&&a.attribute!==t.attribute)throw Error('Different storage on '+id);
          }
        }
        report.draws++;
      }
      return draw.call(this,ro,...args);
    };
    try{
      for(const view of [[0,22,.15,-.09],[91.5,-10.57,-1.22,-.157],[207.1,-1.2,-1.3,.018],[-3.5,199,-2.8,-.04],[3,39,2.8,.1]]){
        resetScene(view);
        for(let i=0;i<9;i++){
          n.step(1/60);n.pose({yaw:view[2]+.5*Math.sin(i*.52),fov:i<4?60:77});
          n.renderOnce();
        }
      }
    }finally{
      b.draw=draw;
      n.play();resetScene([0,14,0,.02]);
    }
    return report;
  });
  save('stream-binds',data);
  console.log('Verified draw uniforms',data);
  assert.ok(data.draws>1000&&data.shared>800&&data.main>500&&data.bow>99);
  assert.ok(data.values>48000&&data.maps>2000);
};
