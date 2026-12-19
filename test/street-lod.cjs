// Exercise the actual world streamer, including blocks made entirely of small details.
// Run with each Q from 1 through 3 and both backends using test/rebirth.cjs.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(()=>{
    const n=NQ,q=n.SETTINGS.quality;
    const blocks=n.scene.children.filter(m=>m.userData.coarseCount!==undefined);
    const fine=blocks.filter(m=>m.userData.coarseCount===0&&m.geometry.index.count);
    let checks=0,emptyCalls=0,fullCalls=0;
    const submitted=[],unexpected=[],visits=[];
    const original=n.renderer.backend.draw;
    n.renderer.backend.draw=function(ro,info){
      const m=ro.object;
      if(m?.userData.coarseCount!==undefined){
        const count=m.geometry.drawRange.count;
        if(count>0)fullCalls++;
        else if(emptyCalls++<4)submitted.push(m.name);
      }
      return original.call(this,ro,info);
    };
    function sample(x,z,look){
      resetScene([x,z,look]);
      n.renderOnce();
      for(const m of blocks){
        const expected=m.userData.coarse?m.userData.coarseCount:m.geometry.index.count;
        if(m.geometry.drawRange.count!==expected||!expected&&m.visible){
          if(unexpected.length<20)unexpected.push([m.name,x,z,expected,m.geometry.drawRange.count,m.visible]);
        }
        checks++;
      }
    }
    try{
      for(let i=0;i<16;i++)sample(0,17.895,i*Math.PI/8);
      for(const m of fine){
        const b=m.geometry.boundingBox,x=(b.min.x+b.max.x)/2,z=(b.min.z+b.max.z)/2;
        const away=x>0?b.min.x-165:b.max.x+165;
        const states=[];
        for(const u of [away,x,away,x]){
          sample(u,z,x>0?-Math.PI/2:Math.PI/2);
          states.push([m.userData.coarse,m.visible,m.geometry.drawRange.count]);
        }
        visits.push({name:m.name,full:m.geometry.index.count,states});
      }
    }finally{n.renderer.backend.draw=original}
    return {q,blocks:blocks.length,visits,checks,emptyCalls,fullCalls,submitted,unexpected,
      lost:n.GPU.lost,error:n.renderer.backend.gl?.getError()||0};
  });
  save('street-lod',report);
  console.log(report.q,report.blocks,'blocks',report.checks,'checks',report.visits.length,
    'detail-only blocks',report.emptyCalls,'empty draws',report.fullCalls,'nonempty draws');
  assert.ok(report.visits.length>0&&report.fullCalls>0);
  assert.ok(!report.lost&&!report.error);
  assert.equal(report.emptyCalls,0);
  assert.deepEqual(report.unexpected,[]);
  for(const {states,full} of report.visits){
    for(const [i,state] of states.entries()){
      if(i%2)assert.deepEqual(state,[false,true,full]);
      else if(report.q===3)assert.ok(!state[0]&&state[2]===full);
      else assert.deepEqual(state,[true,false,0]);
    }
  }
};
