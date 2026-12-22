// The solid and its far-field radiance must stay on the same face.
// Check all four orientations including the open-backed channel letters.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const rows=await page.evaluate(()=>{
    const signs=NQ.WORLD.signs.filter(s=>s.fascia);
    const m=NQ.scene.getObjectByName('letter-faces');
    if(!m||m.count!==signs.length)throw Error('incomplete sign array');
    const a=m.instanceMatrix.array,b=m.geometry.attributes.channel.array;
    return signs.map(({fascia,m},i)=>{
      const x=a[16*i+12]-m[12],y=a[16*i+13]-m[13],z=a[16*i+14]-m[14];
      const side=x*m[10]-z*m[8],distance=x*m[8]+z*m[10];
      let basis=0;
      for(let k=0;k<12;k++)basis=Math.max(basis,Math.abs(a[16*i+k]-m[k]));
      return {fascia,distance,basis,side,y,layer:b[i*2],flux:b[i*2+1]};
    });
  });
  save('light-boxes',rows);
  assert.equal(rows.length,32);
  for(const [j,r]of rows.entries()){
    assert.equal(r.layer,j);assert.ok(r.flux>0);
    assert.ok(r.distance>.10&&r.distance<.205,r.fascia+' plane offset');
    assert.ok(Math.max(r.basis,Math.abs(r.side),Math.abs(r.y))<.0001,r.fascia+' misregistered');
  }
  console.log(rows.length,'lit faces aligned');
};
