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
};
