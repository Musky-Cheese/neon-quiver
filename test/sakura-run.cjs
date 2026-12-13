// Capture and exercise the same warmed page on each backend.
module.exports=async(p,save)=>{
  await require('./sakura-views.cjs')(p,save);
  await require('./sakura-walk.cjs')(p,save);
  await require('./sakura-checks.cjs')(p,save);
};
