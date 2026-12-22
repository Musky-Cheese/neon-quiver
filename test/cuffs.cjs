// Check topology after fitting the wrist, glove and knuckle bones.
// Every exposed seam on the repaired forearm must have a matching edge
// with the opposite winding, including vertices split for a UV island.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,T=n.THREE,rows=[];
    for(const name of ['walker','alpha']){
      const m=n.MZ[name];
      for(const hand of m.hands){
        const {bone}=hand;
        const wrist=new T.Vector3().setFromMatrixPosition(m.inverses[bone].clone().invert()).add(hand.w);
        if(name==='walker'&&hand.k==='R')continue;
        for(const level of ['close','mid','geo']){
          const g=m[level],{position:p,skinIndex:id,skinWeight:w,color}=g.attributes;
          const idx=g.index.array,adj=new Map(),unique=new Map(),xyz=new T.Vector3(),q=new T.Vector3();
          const cuts=[],v=new Map();
          let palms=0,agreement=1;
          const index=i=>{
            if(v.has(i))return v.get(i);
            const label=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e6)).join('/');
            const j=unique.get(label)??i;
            unique.set(label,j);v.set(i,j);
            if(j!==i)for(let t=0;t<4;t++){
              if(w.getComponent(i,t)===0&&w.getComponent(j,t)===0)continue;
              if(id.getComponent(i,t)!==id.getComponent(j,t)||
                  Math.abs(w.getComponent(i,t)-w.getComponent(j,t))>1e-5)cuts.push([i,j]);
            }
            return j;
          };
          for(let j=0;j<idx.length;j+=3){
            const x=idx[j],y=idx[j+1],z=idx[j+2];
            if(color.getW(x)>1.5||id.getX(x)!==bone&&id.getX(y)!==bone&&id.getX(z)!==bone)continue;
            const a=index(x),b=index(y),c=index(z);
            if(a===b||a===c||b===c)continue;
            // An intact edge count can still hide a razor-thin fold.
            // Across the Walker's palm compare the average smooth
            // normal with each triangle's orientation after fitting.
            if(name==='walker'&&[x,y,z].every(i=>p.getY(i)>.877&&p.getY(i)<.94)){
              const pos=i=>new T.Vector3().fromBufferAttribute(p,i);
              const n=i=>new T.Vector3().fromBufferAttribute(g.attributes.normal,i);
              const face=T.Triangle.getNormal(pos(x),pos(y),pos(z),new T.Vector3());
              agreement=Math.min(agreement,face.dot(n(x).add(n(y)).add(n(z)))/3);
              palms++;
            }
            for(const [u,r] of [[a,b],[b,c],[c,a]]){
              const k=Math.min(u,r)*65536+Math.max(u,r);
              let e=adj.get(k);
              if(!e){e={a:u,b:r,n:0,d:0};adj.set(k,e)}
              e.n++;e.d+=u<r?1:-1;
            }
          }
          let tested=0,open=0,nonmanifold=0,peak=0;
          const gaps=[];
          for(const {a,b,n,d} of adj.values()){
            xyz.fromBufferAttribute(p,a);q.fromBufferAttribute(p,b);
            if(Math.max(xyz.y,q.y)>wrist.y+(name==='walker'?.176:.003))continue;
            tested++;
            if(d!==0){
              open++;
              if(gaps.length<7)gaps.push([a,b,n,d,xyz.distanceTo(q),xyz.y,q.y]);
            }
            if(n!==2)nonmanifold++;
            if(Math.max(xyz.y,q.y)<wrist.y+.024)peak=Math.max(peak,xyz.distanceTo(q));
          }
          rows.push({name,hand:hand.k,level,palms,agreement,open,nonmanifold,tested,peak,cuts:cuts.length,gaps});
        }
      }
    }
    return rows;
  });
  save('cuffs',result);
  assert.equal(result.length,9);
  for(const r of result){
    const id=[r.name,r.hand,r.level].join(' ');
    assert.ok(r.tested>=800,id+' missing surface');
    assert.equal(r.open,0,id+' mismatched winding');
    assert.equal(r.nonmanifold,0,id+' open or crowded edge');
    assert.equal(r.cuts,0,id+' split skin weights');
    if(r.name==='walker'){
      assert.ok(r.peak<.04,id+' stretched knuckle');
      assert.ok(r.palms>=250&&r.agreement>.35,id+' folded palm');
    }
  }
  console.log('Forearm topology',result.length,'surfaces',result.reduce((s,r)=>s+r.tested,0),'edges');
};
