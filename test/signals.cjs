// Inspect the data actually sent to the additive lamp draw. Check amenity
// markers at every district, including covered stations and the refinery.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,w=n.WORLD,g=n.scene.getObjectByName('case-lamps').geometry;
    const st=g.attributes.supplySite,gl=g.attributes.supplyGlow;
    const old=n.SETTINGS.readout,oldClock=n.GAME.intermission;
    const rows=[],cd=w.supplies.map(s=>s.cd);
    function inspect(x,z){
      n.renderOnce();
      for(let i=0;i<g.instanceCount;i++){
        if(Math.abs(st.getX(i)-x)+Math.abs(st.getZ(i)-z)>.01)continue;
        return [st.getY(i),st.getW(i),gl.getX(i),gl.getY(i),gl.getZ(i),gl.getW(i)];
      }
      return null;
    }
    try{
      n.SETTINGS.readout='minimal';
      for(const s of w.supplies){
        const {kind,d}=s,terminal=kind==='terminal';
        const x=terminal?s.x:s.x+.555,z=terminal?s.z:s.z-.31;
        const y=terminal?2.447:1.802,limit=terminal?20.4:9.1;
        let roof=Infinity;
        for(const obj of [...w.roofs,...w.boxes]){
          if(x<=obj.x0||x>=obj.x1||z<=obj.z0||z>=obj.z1)continue;
          const h=obj.y0??obj.y1;
          if(h>y)roof=Math.min(roof,h);
        }
        s.cd=0;
        resetScene([s.x,s.z+14,0,.1]);
        const on=inspect(x,z);
        if(terminal)n.GAME.intermission=false;else s.cd=66;
        const off=inspect(x,z);
        n.GAME.intermission=true;s.cd=0;
        n.pose({z:s.z+2});const near=inspect(x,z);
        n.pose({z:s.z+91});const far=inspect(x,z);
        rows.push({d,kind,x,y,z,limit,roof:Number.isFinite(roof)?roof:null,on,off,near,far});
      }
      // Short-lived drops cannot starve a nearby fixed terminal.
      const anchor=w.supplies.find(s=>s.kind==='terminal');
      resetScene([anchor.x,anchor.z+14,0,.1]);
      n.SETTINGS.readout='full';
      for(let i=0;i<106;i++)n.PICKUPS.push({kind:'health',beacon:1,t:2,
        x:anchor.x+i*.031,z:anchor.z+4,heading:0,floor:0,sourceY:.2});
      const full=inspect(anchor.x,anchor.z);
      return {rows,full,count:g.instanceCount,capacity:st.count,lost:n.GPU.lost,error:n.renderer.backend.gl?.getError()||0};
    }finally{
      n.PICKUPS.length=0;n.SETTINGS.readout=old;n.GAME.intermission=oldClock;
      w.supplies.forEach((s,i)=>s.cd=cd[i]);
    }
  });
  save('signals',result);
  assert.ok(result.rows.length>=30&&!result.error&&!result.lost);
  assert.equal(result.capacity,96+result.rows.length);
  assert.ok(result.full&&result.count>=97,'supply signal lost under load');
  let limited=0;
  for(const row of result.rows){
    const {y,on,off,near,far,kind,limit,roof}=row;
    const detail=JSON.stringify(row);
    assert.ok(!off&&!near&&!far,detail);
    const height=roof===null?limit:Math.min(limit,roof-y);
    if(height<limit)limited++;
    if(height<.25){assert.ok(!on,detail);continue}
    assert.ok(on&&on.every(Number.isFinite)&&Math.abs(on[0]-y)<.001,detail);
    assert.ok(Math.abs(on[1]-height)<.001&&on[5]>0,detail);
    assert.ok(kind==='terminal'?on[4]>on[2]:on[2]>on[4],detail);
    if(roof!==null)assert.ok(y+.915*on[1]<roof,detail);
  }
  console.log(result.rows.length,'stations,',limited,'under cover,',result.count,'signals during full pickup test');
  assert.ok(limited>0);
};
