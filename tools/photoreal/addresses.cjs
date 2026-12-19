// Export the small geometric subset used to position reflection cameras.
// Run through test/rebirth.cjs, then run probe_layout.py on the same folder.
module.exports=async(p,save)=>{
 const layout=await p.evaluate(()=>{
   const N=NQ,W=N.WORLD;
   const {walk,cell,x0,z0,w}=N.NAV;
   return {bounds:N.WORLD_BOUNDS,nav:{walk,cell,x0,z0,w},boxes:W.boxes.map(b=>[b.x0,b.x1,b.y0,b.y1,b.z0,b.z1]),
     poles:W.circles.map(b=>[b.x,b.z,b.r,b.h]),indoors:W.indoor,
     plots:N.ROOM_LIGHT.plots.map(({type,x,z,w,d,h,yaw})=>({type,x,z,w,d,h,yaw}))};
 });
 save('addresses',layout);console.log(layout.plots.length,'shops,',layout.boxes.length,'boxes');
};
