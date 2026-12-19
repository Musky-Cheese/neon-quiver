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
   return stats;
 });
 save('scenery',report);console.log(report);
};
