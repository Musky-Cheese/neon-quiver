// Draw the same frame with and without opaque street depth. Hold
// lighting, wind, camera, jitter, exposure and mirror age constant.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(async()=>{
    const n=NQ,R=n.renderer,fills=[];
    n.scene.traverse(o=>{if(/^fill-(near|props)-/.test(o.name))fills.push(o)});
    for(const o of fills){
      const {parent:p,geometry:g}=o,src=p.geometry;
      if(g.index!==src.index||g.attributes.position!==src.attributes.position||
          g.attributes.nqm!==src.attributes.nqm||p.material.positionNode!==o.material.positionNode)
        throw Error('Different geometry or vertex motion '+p.name);
      const local=p.name.startsWith('props-');
      if(local&&p.nqLocalDepth!==o)throw Error('Missing streaming reference '+p.name);
      const count=local?src.index.count:p.userData.coarseCount;
      if(!count||g.drawRange.start||g.drawRange.count!==count||
          o.material.colorWrite||!o.material.depthWrite||o.castShadow||o.renderOrder>=p.renderOrder)
        throw Error('Invalid depth range or state '+p.name);
    }
    const locs=[['shelter',0,19,.043,-.19],['avenue',1,34,2.785,-.02],
      ['market',91.5,-10.57,-1.22,-.157],['docks',238,37,-2.22,-.251]];
    n.noLoop(true);n.play();n.clear();n.DREAD.on=false;
    Object.assign(n.GAME,{time:15,playT:0,intermission:true,interT:1e5,wave:3,bannerT:0,toSpawn:0});
    const views=[],fl=n.THREE.DataUtils.fromHalfFloat;
    let states;
    try{
      for(const [name,x,z,yaw,pitch] of locs){
        n.pose({x,z,yaw,pitch,y:0,eyeH:1.62,vmIn:1,vx:0,vy:0,vz:0,grounded:true,fov:72});
        n.navUpdate(x,z);n.run(6);
        for(let j=0;j<15;j++)n.renderOnce();
        const pass=n.GPOST.world,rt=pass.renderTarget;
        states=fills.map(o=>o.visible);
        let local=0,skipped=0;
        for(const o of fills){
          const p=o.parent;
          if(!p.nqLocalDepth||!p.visible)continue;
          if(o.visible)local++;else skipped++;
        }
        const render=on=>{
          for(const [i,o] of fills.entries())o.visible=on&&states[i];
          pass.updateBefore({renderer:R});
        };
        const read=i=>R.readRenderTargetPixelsAsync(rt,0,0,rt.width,rt.height,i);
        const stats=[];
        render(true);render(false);render(true);
        for(let j=0;j<rt.textures.length;j++){
          render(false);const a=await read(j);
          render(true);const b=await read(j);
          if(!a.length||a.length!==b.length)throw Error('Invalid attachment read');
          let changed=0,large=0;
          for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
            changed++;
            if(a instanceof Uint16Array&&!(Math.abs(fl(a[i])-fl(b[i]))<=.01))large++;
          }
          stats.push({attachment:rt.textures[j].name,changed,large,values:a.length});
        }
        views.push({name,stats,local,skipped});
      }
    }finally{
      if(states)for(const [i,o] of fills.entries())o.visible=states[i];
      n.renderOnce();
    }
    return {meshes:fills.length,views};
  });
  save('street-depth',report);
  assert.ok(report.meshes>0);
  assert.ok(report.views.some(v=>v.local>0&&v.skipped>0));
  for(const view of report.views)for(const target of view.stats){
    if(target.attachment==='output'){
      // Parallel half-float blending can vary in the last bit.
      assert.ok(target.changed<target.values*.001&&target.large<target.values*.0001,view.name);
    }else assert.equal(target.changed,0,view.name+' '+target.attachment);
  }
};
