// Inspect the same packed data sampled by the body shader. Compare
// first and second hands separately so a clear hand cannot conceal
// its opposite being buried in the trousers during the bake.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const rows=await page.evaluate(()=>{
    const n=NQ,T=n.THREE,rows=[];
    const c=document.createElement('canvas');
    c.width=c.height=1024;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    for(const [name,m] of Object.entries(n.MZ)){
      const g=m.geo;
      const {position:p,uv,skinIndex:id,color}=g.attributes;
      if(!m.dermis||m.dermis.image.width!==1024||m.dermis.flipY)throw Error(name+' material');
      ctx.clearRect(0,0,c.width,c.height);
      ctx.drawImage(m.dermis.image,0,0);
      const data=ctx.getImageData(0,0,c.width,c.height).data;
      for(const hand of m.hands){
        const {k,bone}=hand;
        const origin=new T.Vector3().setFromMatrixPosition(m.inverses[bone].clone().invert()).add(hand.w);
        const values=[],index=g.index.array;
        let hem=0,count=0,coverage=0,dark=0;
        for(let j=0;j<index.length;j+=3){
          const i=index[j];
          if(id.getX(i)!==bone||color.getW(i)>1.5)continue;
          if(color.getW(i)<0)hem++;
          const b=index[j+1],d=index[j+2];
          const y=(p.getY(i)+p.getY(b)+p.getY(d))/3-origin.y;
          if(y>-.053)continue;
          const sample=k=>Math.max(0,Math.min(1023,Math.floor(1024*(k(i)+k(b)+k(d))/3)));
          const x=sample(i=>uv.getX(i)),z=sample(i=>uv.getY(i));
          const o=(z*1024+x)*4;
          const ao=data[o],tag=data[o+3];
          count++;
          if(ao<105)dark++;
          coverage+=Math.max(0,Math.min(1,(tag/255-.75)*4));
          values.push(ao);
        }
        values.sort((a,b)=>a-b);
        rows.push({name,k,count,hem,dark:dark/count,median:values[values.length>>1],
          coverage:coverage/count});
      }
    }
    return rows;
  });
  save('finish',rows);
  assert.equal(rows.length,20);
  for(const {name,k,count,hem,median,dark,coverage} of rows){
    const id=name+' '+k;
    assert.ok(count>=300,id+' lost palm samples');
    assert.equal(hem,0,id+' follows garment motion');
    assert.ok(median>155&&dark<.03,id+' occluded by a different limb');
    if(name==='brute')assert.ok(coverage<.02,id+' glove');
    else if(name==='alpha')assert.ok(coverage>.18&&coverage<.77,id+' wraps');
    else assert.ok(coverage>.96,id+' masked as cloth');
  }
  console.log('Hand material and accessibility',rows.reduce((n,r)=>n+r.count,0),'samples');
};
