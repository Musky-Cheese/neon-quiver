// Test the geometry that actually ships. A missing stretch of lip can
// expose a tooth root even though the surface and skin weights are valid.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const rows=await p.evaluate(()=>Object.entries(NQ.MZ).map(([name,m])=>{
    const neck=m.boneNames.findIndex(n=>m.logicalOf[n]==='neck');
    const jaw=m.boneNames.findIndex(n=>m.logicalOf[n]==='jaw');
    const bind=m.inverses[neck].clone().invert().elements;
    const g=m.close,{position:P,color:C,skinWeight:W,skinIndex:I,uv,normal}=g.attributes;
    const [cx,sep,ey,,,my,mz]=m.face;
    const lips=[],margins=[[],[]],crowns=[0,0];
    let bristle=0,long=0;
    for(const j of new Set(g.index.array)){
      const tag=C.getW(j);
      if(tag<1.5)continue;
      const x=P.getX(j)-bind[12]-cx,y=P.getY(j)-bind[13]-my,z=P.getZ(j)-bind[14]-mz;
      const u=uv.getX(j),v=uv.getY(j);
      if(tag===2&&v===-.125)lips.push(Math.atan2(2*y,x));
      if(tag===3&&Math.abs(x)<.045&&Math.abs(y)<.041&&Math.abs(z)<.055){
        const bone=I.getX(j)===neck&&W.getX(j)>.99?0:I.getY(j)===jaw&&W.getY(j)>.99?1:-1;
        if(bone>=0)crowns[bone]++;
      }
      if(tag===5&&Math.abs(v)===1&&Math.abs(Math.abs(x)-sep)<.0034){
        // uv.x is the displacement along animated neck up. Account
        // for the added travel following the surface of the eye.
        const open=y-(ey-my),closed=open+u+.19*Math.abs(u)*normal.getY(j);
        margins[+(v>0)].push([x,open,closed,u]);
      }
      if(tag===6&&v>0){if(v<.09)bristle++;if(v>.93)long++}
    }
    lips.sort((a,b)=>a-b);
    const gap=lips.length?Math.max(...lips.map((d,j)=>j?d-lips[j-1]:d+Math.PI*2-lips.at(-1))):null;
    const lids=margins.map(row=>{
      const byX=(a,b)=>a[0]-b[0];
      const upper=row.filter(v=>v[3]<0).sort(byX),lower=row.filter(v=>v[3]>0).sort(byX);
      if(upper.length!==lower.length||upper.length<3)throw Error('Unpaired lid '+name);
      return {open:Math.min(...upper.map((v,j)=>1000*(v[1]-lower[j][1]))),
        closed:Math.max(...upper.map((v,j)=>1000*(v[2]-lower[j][2])))};
    });
    return {name,margin:lips.length,gap,crowns,lids,bristle,long};
  }));
  save('expression',rows);
  assert.equal(rows.length,10);
  for(const row of rows){
    if(row.name!=='brute'){
      assert.ok(row.margin>24&&row.gap<.63,'open lip seam '+row.name);
      assert.ok(row.crowns.every(n=>n>110),'unseated dental arch '+row.name);
    }
    for(const l of row.lids){
      assert.ok(l.open>1.8&&l.closed<=.24,'lid gap in mm '+row.name+' '+JSON.stringify(l));
    }
    if(['walker','walker_dock'].includes(row.name))assert.ok(row.bristle>8,'stubble weights '+row.name);
    if(['walker_vendor','screamer'].includes(row.name))assert.ok(row.long>8,'hair weights '+row.name);
  }
  console.log('Checked the eyelids on 10 heads and both dental arches on 9 unmasked faces');
};
