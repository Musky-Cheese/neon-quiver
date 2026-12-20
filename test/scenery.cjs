// Run via test/rebirth.cjs. Verify both ends of each batch survive a camera move.
module.exports=async (p,save)=>{
 await require('./phase2-looks.cjs')(p,save);
 const report=await p.evaluate(()=>{
   const N=NQ, batches=N.scene.children.filter(m=>m.nqSource);
   if(!batches.some(m=>m.name==='meshy-trees')||batches.length<6)throw Error('Missing scenery');
   const read=()=>batches.map(m=>Array.from({length:m.instanceCount},(_,i)=>m.getGeometryIdAt(i)));
   const pose=at=>{resetScene(at);N.renderOnce();return read()};
   const garden=pose([-11,201,0,-.12]), city=pose([0,26,0,0]);
   const yard=pose([-7.36,111,1.566,.038]);
   const trees=batches.findIndex(m=>m.name==='meshy-trees');
   if(!yard[trees].some((v,i)=>!v&&city[trees][i]))throw Error('Missing near avenue tree');
   if(!yard[trees].some(Boolean))throw Error('Distant tree did not simplify');
   const stats=batches.map((m,j)=>{
     const original=m.nqSource.index.count;
     if(m.getGeometryRangeAt(0).indexCount!==original || m.getGeometryRangeAt(1).indexCount>=original)throw Error(m.name);
     return {name:m.name,total:m.instanceCount,coarse:garden[j].filter(Boolean).length,nearYard:yard[j].filter(i=>!i).length,changes:city[j].filter((v,i)=>v!==garden[j][i]).length};
   });
   if(!stats.some(s=>s.changes) || !stats.some(s=>s.coarse&&s.coarse<s.total)) throw Error('No distance transitions');
   const row=batches.find(m=>m.name==='meshy-hedge');
   const sites=N.WORLD.propSpots.filter(s=>s.kind==='hedge');
   const idx=sites.findIndex(s=>s.z>160&&s.x<-15&&s.x>-31);
   if(!row||idx<0||row.instanceCount!==sites.length)throw Error('Missing garden hedge');
   const site=sites[idx],range=[0,13,20,34][N.SETTINGS.quality];
   const walk=d=>{
     N.pose({x:site.x,z:site.z+d,yaw:0});
     N.renderOnce();
     return row.getGeometryIdAt(idx);
   };
   resetScene([site.x,site.z+range+9,0,0]);
   if(walk(range+9)!==1)throw Error('Detailed hedge at long range');
   let changes=0,nearAt=0,farAt=0,last=1;
   for(let d=range+8;d>=3;d--){
     const level=walk(d);
     if(level!==last){nearAt=d;changes++;last=level;}
   }
   if(changes!==1||last!==0||nearAt<range-6||nearAt>range-1)throw Error('Hedge did not fill in on approach');
   for(let d=3;d<=range+9;d++){
     const level=walk(d);
     if(level!==last){farAt=d;changes++;last=level;}
   }
   if(changes!==2||last!==1||farAt<range+1||farAt>range+6)throw Error('Unstable hedge transition');
   // Re-entering the switch band holds the distant state until the camera
   // crosses its near boundary.
   for(let i=0;i<8;i++)if(!walk(range+(i%2?.31:-.31)))throw Error('Flickering hedge');
   Object.assign(stats.find(s=>s.name===row.name),{nearAt,farAt});
   return stats;
 });
 save('scenery',report);console.log(report);
 // Verify emitted geometry too. A misplaced UV can leave a visible gap
 // even if the generated spray and twig have identical positions.
 const blossom=await p.evaluate(()=>{
   const N=NQ, source=N.WORLD.blossoms, cards=source.length/12;
   const batches=N.scene.children.filter(m=>m.name==='blossoms');
   if(!cards||!batches.length)throw Error('No blossom cards');
   const tex=batches[0].material.map, canvas=tex.image;
   if(canvas.width!==768||canvas.height!==768||!tex.flipY)throw Error('Blossom atlas');
   const pixels=canvas.getContext('2d').getImageData(0,0,768,768).data;
   const cells=new Map(), leaves=new Set();
   for(let i=0;i<source.length;i+=12){
     const cell=Math.floor(source[i]/64)+','+Math.floor(source[i+2]/64);
     if(!cells.has(cell))cells.set(cell,[]);
     cells.get(cell).push(i);
   }
   const grouped=[...cells.values()];
   if(batches.length!==grouped.length)throw Error('Blossom culling cells');
   let seen=0,maxGap=0;
   for(let i=0;i<batches.length;i++){
     const g=batches[i].geometry, ids=grouped[i];
     const {position:v,nqm:q,uv:u,normal:n}=g.attributes;
     if(ids.length*4!==v.count||ids.length*6!==g.index.count)throw Error('Card count');
     for(let j=0;j<ids.length;j++){
       const a=j*4, k=ids[j];
       const x=(v.getX(a)+v.getX(a+1))*.5, y=(v.getY(a)+v.getY(a+1))*.5, z=(v.getZ(a)+v.getZ(a+1))*.5;
       const gap=Math.hypot(x-source[k],y-source[k+1],z-source[k+2]);
       if(!(gap<.00005))throw Error('Detached blossom base');
       maxGap=Math.max(maxGap,gap);
       const sx=Math.round((u.getX(a)+u.getX(a+1))*384),sy=Math.round((1-u.getY(a))*768);
       if(sx%256!==128||sy%256!==246||pixels[(sy*768+sx)*4+3]<192)throw Error('Transparent stem');
       leaves.add(sy*768+sx);
       for(let r=0;r<4;r++){
         const id=a+r;
         if(q.getY(id)!==(r<2?0:-1))throw Error('Branch attachment in wind');
         if(!(Math.abs(Math.hypot(n.getX(id),n.getY(id),n.getZ(id))-1)<.00001))throw Error('Card normal');
       }
       seen++;
     }
   }
   if(seen!==cards||leaves.size!==9)throw Error('Missing flower variation');
   return {cards,groups:batches.length,variants:leaves.size,maxGap};
 });
 save('blossoms',blossom);console.log(blossom);
};
