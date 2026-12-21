// Exercise the lamp and sun refresh schedules over a real, occupied stall.
// Any nested shadow or mirror view must leave the player's instance order
// intact, including each instance's indirect texture and geometry range.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,r=n.renderer,b=r.backend,cs=n.camera;
    n.noLoop(true);n.play();n.DREAD.on=false;
    const objects=n.scene.children.filter(o=>o.isBatchedMesh);
    const main=objects.find(o=>o.name==='containers-and-vendors');
    if(!main)throw Error('Market is missing');
    const original=b.draw,callbacks=objects.map(o=>o.onBeforeRender);
    const front=new Map();
    const reports=[];
    let status;
    function signature(o){
      const a=o._indirectTexture.image.data;
      let key=0;
      for(let i=0;i<o._multiDrawCount;i++){
        key=Math.imul(key^a[i],33);
        key=Math.imul(key^o._multiDrawStarts[i],33);
        key=Math.imul(key^o._multiDrawCounts[i],33);
      }
      return [o._multiDrawCount,key>>>0];
    }
    try{
      objects.forEach((o,j)=>{
        o.onBeforeRender=function(r,scene,camera,...args){
          callbacks[j].call(this,r,scene,camera,...args);
          if(camera===cs)front.set(o,signature(o));
          else if(front.has(o)&&scene)status.nested++;
        };
      });
      b.draw=function(ro,...args){
        const o=ro.object;
        if(o.isBatchedMesh&&ro.camera===cs){
          const want=front.get(o),got=signature(o);
          front.delete(o);
          if(want?.[0]!==got[0]||want[1]!==got[1]){
            status.mismatch.push({frame:status.frames,name:o.name,want,got});
          }
          if(o===main){
            status.merchant++;
            status.peak=Math.max(status.peak,got[0]);
            status.low=Math.min(status.low,got[0]);
          }
          status.draws++;
        }
        return original.call(this,ro,...args);
      };
      for(const [location,view] of [
        ['stalls',[91.5,-10.57,-1.22,-.157]],
        ['port',[207.13,-1.2,-1.23,.015]],
        ['arrival',[0,14,-.28,.012]],
        ['canopy',[-4.37,194.1,2.87,.21]]
      ]){
        status={location,frames:0,draws:0,merchant:0,low:1e7,peak:0,nested:0,mismatch:[]};
        reports.push(status);
        resetScene(view);n.DREAD.on=false;
        for(let k=0;k<36;k++){
          front.clear();
          n.step(1/60);
          n.pose({yaw:view[2]+.12*Math.sin(k*.172),fov:72});
          n.renderOnce();status.frames++;
        }
        if(!status.merchant)status.low=0;
      }
    }finally{
      b.draw=original;
      objects.forEach((o,j)=>{o.onBeforeRender=callbacks[j]});
      n.play();resetScene([0,14,0,.02]);
    }
    return {api:n.backend(),quality:n.SETTINGS.quality,reports};
  });
  save('batch-views',data);
  for(const r of data.reports){
    assert.ok(r.draws>0,r.location);
    assert.deepEqual(r.mismatch,[],r.location+' changed between culling and draw');
  }
  const m=data.reports[0];
  assert.ok(m.low>65&&m.merchant>=m.frames,JSON.stringify(m));
  console.log('Batch views',data.api,data.quality,m.low,m.peak,'stalls,',
    data.reports.reduce((s,r)=>s+r.draws,0),'draws');
};
