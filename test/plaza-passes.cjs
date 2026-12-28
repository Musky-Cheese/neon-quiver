// Q=3 LOOK=noir node test/rebirth.cjs test/out webgpu test test/plaza-passes.cjs
// Compare the same visible instances and LODs with the default depth sort.
// Inspect the sorted ranges after culling, before WebGPU coalesces them.
const assert = require('node:assert/strict');
module.exports = async (page,save) => {
  const result = await page.evaluate(() => {
    const n=NQ, batch=n.scene.getObjectByName('containers-and-vendors');
    const custom=batch.customSort, before=batch.onBeforeRender;
    const views=[];
    n.play(); n.noLoop(true);
    try {
      for (const view of [[-1.8,22,-.58,-.04],[91.5,-10.57,-1.22,-.157],[207,-1,-1.23,0]]) {
        resetScene(view);
        n.pose(home);
        for(let j=0;j<8;j++) n.renderOnce();
        const record={view};
        batch.onBeforeRender=function(renderer,scene,camera,...args){
          const run=sort=>{
            this.setCustomSort(sort);
            before.call(this,renderer,scene,camera,...args);
            const ids=this._indirectTexture.image.data;
            const ranges=[];
            let draws=0;
            for(let i=0;i<this._multiDrawCount;i++){
              const s=this._multiDrawStarts,c=this._multiDrawCounts;
              ranges.push([ids[i],s[i],c[i]]);
              if(!i||s[i]!==s[i-1]||c[i]!==c[i-1]) draws++;
            }
            return {draws,ranges:ranges.sort((a,b)=>a[0]-b[0])};
          };
          const reference=run(null),grouped=run(custom);
          if(JSON.stringify(reference.ranges)!==JSON.stringify(grouped.ranges))
            throw Error('Culled instances or geometry changed at '+view);
          const name=camera===n.camera?'world':n.GPU_PROF.tag==='reflection'?'mirror':null;
          if(name) record[name]={instances:grouped.ranges.length,before:reference.draws,after:grouped.draws};
        };
        n.renderOnce();
        batch.onBeforeRender=before;
        views.push(record);
      }
    } finally {
      batch.onBeforeRender=before;
      batch.setCustomSort(custom);
    }
    return {api:n.backend(),views};
  });
  save('plaza-passes', result);
  for(const k of ['world','mirror']){
    const v=result.views[0][k];
    assert.ok(v.instances>100,k);
    if(result.api==='webgpu') assert.ok(v.after<v.before/2,k);
    else assert.equal(v.after,v.before);
  }
  console.log('Plaza ranges',result.views[0]);
};
