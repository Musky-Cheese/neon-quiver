// node test/rebirth.cjs ../shelves webgpu test test/packaging.cjs
// Check what is actually bound to the draw, including material reuse,
// the live frustum and each shop's transition in and out of range.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,S=n.STREET_DETAIL.stock;
    if(!S?.batch)throw Error('The shelf page did not load');
    const b=S.batch,g=b.geometry,T=n.THREE,R=n.renderer;
    const compatible=n.scene.children.find(o=>o.name==='street-asset-cart');
    const {position,normal,uv,tangent}=g.attributes;
    let inverted=0,invalid=0,outside=0,maxError=0,unused=0;
    const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),f=new T.Vector3();
    for(let j=0;j<position.count;j++){
      u.fromBufferAttribute(position,j);
      v.fromBufferAttribute(normal,j);
      w.fromBufferAttribute(tangent,j);
      const err=Math.max(Math.abs(v.lengthSq()-1),Math.abs(w.lengthSq()-1),Math.abs(v.dot(w)));
      if(!Number.isFinite(u.lengthSq()+err)||Math.abs(tangent.getW(j))!==1)invalid++;
      maxError=Math.max(maxError,err);
      if(!(uv.getX(j)>0&&uv.getY(j)>0&&uv.getX(j)<1&&uv.getY(j)<1))outside++;
    }
    const I=g.index.array;
    for(let j=0;j<I.length;j+=3){
      u.fromBufferAttribute(position,I[j]);
      v.fromBufferAttribute(position,I[j+1]).sub(u);
      w.fromBufferAttribute(position,I[j+2]).sub(u);
      f.crossVectors(v,w);
      if(f.lengthSq()<1e-15){unused++;continue}
      for(let k=0;k<3;k++)
        if(f.dot(u.fromBufferAttribute(normal,I[j+k]))<=0){inverted++;break}
    }
    const texture=b.material.map,seen=[],actual=R.backend.draw;
    const programs=R.info.memory.programs;
    const attrs=o=>Object.keys(o.geometry.attributes).sort();
    let drawn=0;
    R.backend.draw=function(ro,info){
      if(ro.object===b&&ro.camera===n.camera)drawn++;
      return actual.call(this,ro,info);
    };
    try{
      for(const o of S.rows){
        const m=o.matrix.elements;
        const pose=d=>n.pose({x:o.x+m[8]*d,y:0,z:o.z+m[10]*d,eyeH:1.62,
          yaw:Math.atan2(m[8],m[10])+Math.PI,pitch:-.115,vmIn:0});
        drawn=0;pose(.2);
        for(let i=0;i<3;i++)n.renderOnce();
        const near=b.getVisibleAt(o.id),hits=drawn;
        pose(-31);n.renderOnce();
        const far=b.getVisibleAt(o.id);
        pose(-26);n.renderOnce();const hold=b.getVisibleAt(o.id);
        pose(-21);n.renderOnce();const close=b.getVisibleAt(o.id);
        pose(-26);n.renderOnce();const stay=b.getVisibleAt(o.id);
        seen.push({type:o.type,x:o.x,z:o.z,near,hits,far,hold,close,stay});
      }
    }finally{R.backend.draw=actual}
    return {stats:S.stats,seen,maxError,inverted,invalid,unused,outside,programs,after:R.info.memory.programs,
      attrs:attrs(b),original:attrs(compatible),vertices:position.count,indices:I.length,
      shared:compatible.material.customProgramCacheKey()===b.material.customProgramCacheKey(),
      page:[texture.image.width,texture.image.height],color:texture.colorSpace===T.SRGBColorSpace,
      mips:texture.generateMipmaps,filter:texture.anisotropy,cast:b.castShadow};
  });
  save('packaging',result);
  const r=result;
  for(const k of ['unused','inverted','invalid','outside'])assert.equal(r[k],0,k);
  assert.ok(r.maxError<1e-5);
  assert.deepEqual(r.page,[1536,1024]);assert.ok(r.color&&r.mips&&r.filter>=4);
  assert.equal(r.vertices,r.stats.vertices);assert.equal(r.indices,r.stats.triangles*3);
  assert.deepEqual(r.attrs,r.original);assert.ok(r.shared&&!r.cast);
  assert.ok(r.stats.pieces>3000);
  assert.equal(r.seen.length,r.stats.shops);
  for(const type of ['hardware','conbini','volt','kiosk'])assert.ok(r.seen.some(o=>o.type===type));
  for(const o of r.seen){
    assert.ok(o.hits&&o.near&&!o.far&&!o.hold&&o.close&&o.stay,JSON.stringify(o));
  }
  console.log(r.stats.pieces,'prints,',r.seen.length,'shops,',r.indices/3,'triangles');
};
