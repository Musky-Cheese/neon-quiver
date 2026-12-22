// WebGPU's submitted strips must be the same glowing bodies the CPU
// selected. One GPU slot may represent multiple coincident sources.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,neon=n.NEON_L;
    if(!neon.pool.length)throw Error('WebGPU required');
    const rows=[];
    const key=(p,r,w)=>[p[0],p[1],p[2],r,w||0].join(',');
    for(const [x,z,yaw] of [[0,14,0],[2,33,.32],[-15,-5,1.7],[-72,-3,-1.7],
             [-12,43.7,-1.3],[-63,114,1.8],[14,87,2.7],[176,4,.55],[1,179,1.7]]){
      resetScene([x,z,yaw]);
      for(let k=0;k<3;k++){
        n.renderOnce();
        const wanted=new Map(),actual=new Map();
        function add(map,p,r,src,color,k){
          if(!(k>0))return;
          const id=key(p,r,src);
          if(!map.has(id))map.set(id,[0,0,0]);
          const a=map.get(id);
          for(let j=0;j<3;j++)a[j]+=color[j]*k;
        }
        const lights=neon.near.filter(s=>s.k>0);
        for(const s of lights)add(wanted,s.p,s.r,s.rad,s.c,s.k);
        const used=neon.pool.filter(l=>l.intensity>0);
        for(const l of used){
          const p=l.position.toArray();
          if(!p.every((v,i)=>v===l.matrixWorld.elements[i+12]))throw Error('Position mismatch');
          add(actual,p,l.distance,l.userData.src,l.color.toArray(),l.intensity);
        }
        if(wanted.size!==actual.size)throw Error('Source count '+wanted.size+' '+actual.size);
        let error=0;
        for(const [id,value] of wanted){
          if(!actual.has(id))throw Error('Missing source '+id);
          const q=actual.get(id);
          for(let j=0;j<3;j++)error=Math.max(error,Math.abs(value[j]-q[j]));
        }
        rows.push({x,z,tick:k,sources:lights.length,submitted:used.length,bodies:wanted.size,error});
      }
    }
    return rows;
  });
  save('light-buckets',data);
  const saved=data.reduce((s,d)=>s+d.sources-d.submitted,0);
  const worst=Math.max(...data.map(q=>q.error));
  console.log(data.length,'radiance checks,',saved,'redundant lights, error',worst);
  assert.ok(worst<1e-8&&saved>0);
  assert.ok(data.every(q=>q.bodies<=q.submitted&&q.submitted<=q.sources));
};
