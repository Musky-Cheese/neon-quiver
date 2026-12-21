// Independently ray cast the submitted hands and bow. Compare their
// visibility in both light directions to the actual change in HDR light.
// Q=2 H=900, daylight and rain, WebGPU and WebGL2.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(async()=>{
    const n=NQ,R=n.renderer,a=n.ARCHER_LIGHT,T=n.THREE;
    n.noLoop(true);n.play();n.clear();n.DREAD.on=false;
    Object.assign(n.GAME,{time:25,playT:0,intermission:true,interT:1e5,wave:3,bannerT:0,toSpawn:0});
    const ray=new T.Raycaster(),uv=new T.Vector2(),sun=new T.Vector3(),hit=new T.Vector3();
    const rows=[],code=new Float32Array(65536);
    for(let i=0;i<code.length;i++)
      code[i]=255*Math.min(1,Math.max(0,T.DataUtils.fromHalfFloat(i)))**(1/2.2);
    for(const [recurve,yaw,pitch,ticks] of [[false,0,-.067,42],[true,.38,.03,46],[false,-.68,-.18,18],[true,2.32,.13,27]]){
      n.pose({x:0,z:14,yaw,pitch,y:0,eyeH:1.62,vmIn:1,vx:0,vy:0,vz:0,grounded:true});
      n.navUpdate(0,14);n.INPUT.mouseDown=false;n.bow('ready',0,0);n.BOW.recurve=recurve;n.run(8);
      n.INPUT.mouseDown=true;n.bowStartDraw();n.run(ticks);
      const before=a.casts;
      for(let i=0;i<4;i++)n.renderOnce();
      if(a.casts!==before+8||n.BOW.draw<=0)throw Error('Inactive rig');
      const vm=n.GPOST.vm,rt=vm.renderTarget,{width:w,height:h}=rt;
      const read=()=>{vm.updateBefore({renderer:R});return R.readRenderTargetPixelsAsync(rt,0,0,w,h)};
      const src=new Map();
      n.scene.traverse(o=>{if(o.visible&&o.material?.nqKind==='vm')src.set(o.geometry,o)});
      const meshes=[];
      for(const c of a.world.children)if(c.visible){
        const g=c.geometry,colors=src.get(g);
        if(!colors||!g.instanceCount||colors.material.positionNode!==c.material.positionNode)throw Error('stream mismatch');
        if(!g.boundingBox)g.computeBoundingBox();
        for(let i=0;i<g.instanceCount;i++){
          const o=new T.Mesh(g,colors.material);
          o.matrixWorld.fromArray(g.attributes.iX.data.array,i*16);
          if(!o.matrixWorld.determinant())continue;
          meshes.push(o);
        }
        src.delete(g);
      }
      if(src.size)throw Error('missing casts');
      // Translate a projection out of bounds to disable its contribution
      // without changing the lighting or advancing the simulation.
      const mc=a.solar.value,ml=a.local.value,sky=mc.clone(),local=ml.clone();
      mc.elements[12]+=3;ml.elements[12]+=3;
      const off=await read(),k=off instanceof Uint16Array?T.DataUtils.fromHalfFloat:v=>v;
      if(!(off instanceof Uint16Array)||off.length!==4*w*h)throw Error('Expected RGBA16F');
      const stats=[];
      for(const isSun of [true,false]){
        mc.copy(sky);ml.copy(local);
        (isSun?ml:mc).elements[12]+=3;
        const on=await read();
        sun.copy((isSun?a.sky:a.axis).value);
        const s={samples:0,visible:0,blocked:0,shadow:0,pass:0,miss:0,leak:0,back:0,ratioOccluded:0,ratioClear:0};
        let rays=0;
        const step=Math.max(3,Math.round(h/54));
        for(let y=step;y<h-step;y+=step)for(let x=step;x<w-step;x+=step){
          const idx=4*(x+w*y);
          if(k(off[idx+3])<.9999)continue;
          const l=v=>k(v[idx])*.299+k(v[idx+1])*.587+k(v[idx+2])*.114;
          const brightness=l(off);
          if(brightness<.001)continue;
          uv.set(2*(x+.5)/w-1,(1-2*(y+.5)/h)*(n.backend()==='webgpu'?1:-1));
          ray.setFromCamera(uv,n.vmCamera);ray.near=.02;ray.far=2.1;
          const [p]=ray.intersectObjects(meshes,false);
          rays++;if(!p)continue;
          const g=p.object.geometry;
          const normal=(p.normal||p.face.normal).clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(p.object.matrixWorld));
          if(normal.dot(sun)<.24){s.back++;continue}
          const d=1-l(on)/brightness;
          hit.copy(p.point).addScaledVector(normal,.0021);
          ray.set(hit,sun);ray.near=.00072;
          const blocked=ray.intersectObjects(meshes,false).length>0;
          s.samples++;
          if(blocked){s.blocked++;s.ratioOccluded+=d;if(d>.014)s.shadow++;else s.miss++}
          else{s.visible++;s.ratioClear+=d;if(d>.014)s.leak++;else s.pass++}
        }
        s.ratioClear=+(s.ratioClear/Math.max(1,s.visible)).toFixed(4);
        s.ratioOccluded=+(s.ratioOccluded/Math.max(1,s.blocked)).toFixed(4);
        s.rays=rays;stats.push(s);
      }
      mc.copy(sky);ml.copy(local);
      // Change fragment quad alignment by one physical pixel, re-register,
      // and exclude fractional coverage on the silhouettes.
      const base=await read();
      let samples=0,error=0,large=0,contrast=0;
      try{
        n.vmCamera.setViewOffset(w,h,1,0,w,h);
        const moved=await read();
        const L=(v,i)=>.2126*code[v[i]]+.7152*code[v[i+1]]+.0722*code[v[i+2]];
        for(let y=4;y<h-4;y++)for(let x=4,i=4*(w*y+x);x<w-4;x++,i+=4){
          if(k(base[i+3])<1||k(base[i-1])<1||k(moved[i-1])<1)continue;
          const l=L(base,i),d=Math.abs(l-L(moved,i-4));
          contrast+=Math.abs(l-L(base,i-4));error+=d;samples++;
          if(d>10)large++;
        }
      }finally{n.vmCamera.clearViewOffset()}
      rows.push({recurve,ticks,draw:n.BOW.draw,meshes:meshes.length,stats,
        phase:{samples,mae:error/samples,large,contrast:contrast/samples}});
    }
    n.INPUT.mouseDown=false;
    n.DBG.noVM=true;
    const before=a.casts;
    try{
      n.renderOnce();
      if(a.casts!==before||a.gain.value.x)throw Error('Shadow pass with hidden rig');
    }finally{n.DBG.noVM=false;n.renderOnce()}
    return rows;
  });
  save('archer-light',report);
  for(const {phase:p} of report){
    assert.ok(p.samples>15000&&p.contrast>1.5);
    assert.ok(p.mae<.28&&p.large/p.samples<.002,JSON.stringify(p));
  }
  for(let i=0;i<2;i++){
    const sum=(key,w)=>report.reduce((total,{stats:s})=>total+s[i][key]*(w?s[i][w]:1),0);
    const blocked=sum('blocked'),visible=sum('visible');
    const shade=sum('ratioOccluded','blocked')/blocked,lit=sum('ratioClear','visible')/visible;
    assert.ok(sum('samples')+sum('back')>.95*sum('rays'),'View rays missed');
    assert.ok(blocked>=20&&visible>=120,'Missing samples');
    assert.ok(shade>.05&&lit<.02&&shade>lit*5&&sum('shadow')/blocked>.75,'Cast registration '+i);
  }
};
