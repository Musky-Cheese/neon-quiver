// node test/rebirth.cjs build/illumination webgl test test/street-spill.cjs
// Verify the actual WebGL2 texture in use for all camera passes. Compare
// stable viewpoints with test/lighting-parity.cjs on the other backend.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const rows=await page.evaluate(()=>{
    const n=NQ,rows=[],g=n.GL_BINS;
    const views=[['plaza',0,14,0],['outlet',-12.9,95,-1.53],['torii',-3.8,173,2.85],
      ['front',91.5,-10.57,-1.22],['road',0,69,Math.PI],['yard',156,113,1.23]];
    n.noLoop(true);
    for(const [name,x,z,yaw] of views){
      resetScene([x,z,yaw]);
      for(let j=0;j<16;j++)n.renderOnce();
      const lights=n.NEON_L,src=lights.near;
      const row={name,api:n.backend(),quality:n.SETTINGS.quality,count:src.length,
        pool:lights.pool.length,neon:src.filter(s=>s.rad).length};
      if(g){
        const paving=Math.floor(x/6)-g.x/6+32*(Math.floor(z/6)-g.z/6);
        const center=paving+1024;
        Object.assign(row,{active:g.active,over:g.overflow,width:g.tex.image.width,
          peak:Math.max(...g.counts),central:g.counts[center],road:g.counts[paving],packed:g.packed,
          dfg:g.dfg,eligible:g.origin.value.z});
      }
      rows.push(row);
    }
    return rows;
  });
  save('street-spill',rows);
  for(const r of rows){
    assert.ok(r.count>0&&r.count<=640,r.name+' out of range');
    if(r.api==='webgpu'){
      assert.equal(r.pool,640);assert.equal(r.packed,undefined);
    }else{
      assert.equal(r.pool,0,'the forward path should not submit 640 scene lights');
      assert.equal(r.width,1024);assert.equal(r.dfg,true);
      assert.equal(r.eligible,r.quality===3?0:1);
      assert.equal(r.over,0,r.name+' fell back to scanning every light');
      assert.ok(r.road>=0&&r.road<=r.active&&r.central>=0&&r.central<=r.active);
      assert.ok(r.packed>8192&&r.packed<=32768);
      assert.ok(r.active<=r.count+16&&r.peak<=r.active&&r.peak>0);
    }
  }
  const spawn=rows[0];
  assert.ok(spawn.neon>64);
  if(spawn.api==='webgl2')assert.ok(spawn.active>100&&spawn.active<spawn.count);
  console.log(spawn.api,spawn.quality,'light sources',rows.map(r=>r.count),'peak',rows.map(r=>r.peak));
};
