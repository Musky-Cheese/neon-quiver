// Ensure every close attachment has unit skin weights and normals after
// packing, including scans authored with normalized integer attributes.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const results=await p.evaluate(()=>Object.values(NQ.MZ).map(m=>{
    const {position,normal,skinWeight:w,skinIndex:b,color,part,uv}=m.close.attributes;
    let unit=0,weights=0,invalid=0,details=0,wardrobe=0,off=0,rim=0,seams=0;
    // Two ankles plus a wrist, grip and finger joint per hand.
    // All ten scans must fit the same GPU matrix layout.
    const cap=m.boneNames.length+2+3*m.hands.length;
    if(cap!==21)throw Error(m.name+' unexpected palette');
    for(let i=0;i<2;i++){
      let influenced=0;
      const finger=m.boneNames.length+4+3*i;
      for(let j=0;j<position.count;j++)if(b.getW(j)===finger&&w.getW(j)>.75)influenced++;
      if(influenced<32)throw Error(m.name+' unbound knuckle '+i);
    }
    for(let i=0;i<position.count;i++){
      const tag=color.getW(i);
      if(tag<1.5)continue;
      details++;
      if(tag>7.5)wardrobe++;
      const length=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i));
      if(!Number.isFinite(length)||Math.abs(length-1)>.012)unit++;
      const sum=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i);
      if(!Number.isFinite(sum)||Math.abs(sum-1)>.006)weights++;
      for(let j=0;j<4;j++)if(b.getComponent(i,j)>=cap||w.getComponent(i,j)<0)invalid++;
      if(!(Math.hypot(position.getX(i),position.getY(i),position.getZ(i))<=3)||
         !Number.isFinite(part.getX(i)+uv.getX(i)+uv.getY(i)))off++;
      // The first point of each lip roll (-1/8) duplicates a cut skin
      // vertex. If its weights differ the lining pulls away as the jaw opens.
      if(tag===2&&uv.getY(i)===-.125&&color.getW(i-1)===1){
        rim++;
        for(const attribute of [position,b,w])for(let j=0;j<attribute.itemSize;j++){
          const d=attribute.getComponent(i,j)-attribute.getComponent(i-1,j);
          if(!(Math.abs(d)<1e-6))seams++;
        }
      }
    }
    return {body:m.name,verts:position.count,unit,weights,invalid,details,wardrobe,off,rim,seams,formats:[normal.array.constructor.name,w.array.constructor.name]};
  }));
  save('attributes',results);console.table(results);
  assert.equal(results.length,10);
  for(const r of results){
    assert.ok(r.details>700&&r.verts<65536,r.body+' count');
    if(!['boss','climber'].includes(r.body))assert.ok(r.wardrobe>=40,r.body+' wardrobe');
    assert.equal(r.unit+r.weights+r.invalid+r.off,0,r.body+' attributes');
    if(r.body!=='brute')assert.ok(r.rim>10,r.body+' missing lip contour');
    assert.equal(r.seams,0,r.body+' open lip seam');
  }
};
