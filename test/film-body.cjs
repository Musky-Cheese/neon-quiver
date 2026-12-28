// NAMES=walker,runner Q=3 LOOK=noir H=1080 node test/rebirth.cjs ../film webgpu test test/film-body.cjs
// The dense close body of each breed: sealed, finite, addressed like the scan it came from, and what it looks like at
// a hand's reach, at conversation distance and head to foot. NAMES splits the cast between pages run side by side.
const fs=require('node:fs');
module.exports=async(p,save)=>{
 const out=process.argv[2],all=['walker','runner','walker_vendor','walker_dock','screamer','spitter','climber','brute','alpha','boss'];
 const names=process.env.NAMES?process.env.NAMES.split(','):all,rows={},shots=(process.env.VIEWS||'face,bust,full').split(',');
 for(const name of names){
  const r=await p.evaluate(({id,name,shots})=>{
   const N=NQ,random=Math.random,photo=N.SETTINGS.look==='photo',boss=name==='boss';
   let seed=720;Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   const a=photo?Math.PI:0,z0=photo?170:30,home=[0,z0,a,0];
   resetScene(home);N.DREAD.on=false;if(N.DBG)N.DBG.noVM=true;
   const z=N.spawnZombie(name.startsWith('walker')||name==='alpha'?'walker':name,0,z0-2.4*Math.cos(a),4);
   Object.assign(z,{scale:1,speed:0,mzAlpha:name==='alpha',outfit:name,seed:.4083+id*.377,atkCd:99});
   if(boss)Object.assign(z,{state:'walk',y:0,dead:false});
   const at=[z.x,z.z],images={};
   const settle=(n)=>{for(let i=0;i<n;i++){N.run(1);z.x=at[0];z.z=at[1];z.yaw=a+(id%2?.16:-.16)}};
   settle(6);N.renderOnce();
   const head=z.head[1],tall=boss?1.35:1;
   for(const view of shots){
     const dist={face:.5,bust:1.05,full:2.2}[view]*tall,look={face:0,bust:-.22,full:-.74}[view]*tall;
     N.pose({x:at[0]+.02,z:at[1]+dist*Math.cos(a),y:0,yaw:a,pitch:Math.atan2(head+look-1.62,dist),grounded:true});
     settle(1);
     for(let j=0;j<6;j++)N.renderOnce();
     images[view]=document.querySelector('#gl').toDataURL('image/jpeg',.96).split(',')[1];
   }
   Math.random=random;
   const m=z.rig.mz,stats={level:z.rig.mesh.geometry===m.film?'film':z.rig.mesh.geometry===m.close?'close':'other',
     map:m.map.image.width,scan:m.geo.index.count/3,close:m.close.index.count/3};
   if(m.film){
     const A=m.film.attributes,B=m.close.attributes,idx=m.film.index.array,n=A.position.count,bad=[];
     stats.film=idx.length/3;stats.vertices=n;stats.megabytes=+(Object.values(A).reduce((s,a)=>s+a.array.byteLength,idx.byteLength)/1048576).toFixed(1);
     for(const k in A)if(A[k].count!==n||A[k].array.some(v=>!Number.isFinite(v)))bad.push('attribute '+k);
     if(idx.some(i=>i>=n))bad.push('index range');
     let off=0,moved=0;
     for(let i=0;i<n;i++)if(Math.abs(1-A.skinWeight.getX(i)-A.skinWeight.getY(i)-A.skinWeight.getZ(i)-A.skinWeight.getW(i))>.012)off++;
     for(let i=0;i<B.position.count;i++)moved=Math.max(moved,Math.hypot(A.position.getX(i)-B.position.getX(i),A.position.getY(i)-B.position.getY(i),A.position.getZ(i)-B.position.getZ(i)));
     if(off)bad.push('weights '+off);
     if(moved>.004)bad.push('a wound address moved '+moved);
     // Open edges, by place. Splitting may lengthen the scan's own open borders but never add one: compare their length.
     const open=g=>{
       const P=g.attributes.position,I=g.index.array,C=g.attributes.color,at=new Map(),edges=new Map(),w=new Int32Array(P.count);
       for(let i=0;i<P.count;i++){const k=P.getX(i)+'/'+P.getY(i)+'/'+P.getZ(i);if(!at.has(k))at.set(k,i);w[i]=at.get(k)}
       for(let t=0;t<I.length;t+=3){
         if(C.getW(I[t])>1.5||C.getW(I[t+1])>1.5||C.getW(I[t+2])>1.5)continue;
         for(let e=0;e<3;e++){const a=w[I[t+e]],b=w[I[t+(e+1)%3]];if(a===b)continue;const k=Math.min(a,b)*4194304+Math.max(a,b);edges.set(k,(edges.get(k)||0)+1)}
       }
       let length=0;
       for(const [k,c] of edges)if(c===1){const a=Math.floor(k/4194304),b=k%4194304;length+=Math.hypot(P.getX(a)-P.getX(b),P.getY(a)-P.getY(b),P.getZ(a)-P.getZ(b))}
       return length;
     };
     stats.open=[+open(m.close).toFixed(3),+open(m.film).toFixed(3)];
     if(stats.open[1]>stats.open[0]*1.06+.02)bad.push('cracks '+stats.open);
     stats.bad=bad;
   }else stats.bad=N.SETTINGS.quality>1?['no dense body']:[];
   return {images,stats};
  },{id:all.indexOf(name),name,shots});
  for(const v in r.images)fs.writeFileSync(`${out}/${name}-${v}.jpg`,Buffer.from(r.images[v],'base64'));
  rows[name]=r.stats;console.log(name,JSON.stringify(r.stats));
 }
 save('film-body',rows);
 const bad=Object.entries(rows).filter(([,r])=>r.bad.length);
 if(bad.length)throw Error('film bodies: '+JSON.stringify(bad.map(([n,r])=>[n,r.bad])));
}
