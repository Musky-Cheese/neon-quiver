// One startup per backend. Measure frame pacing before changing the player
// inventory and wave state in the gameplay tests.
module.exports=async(page,save)=>{
  await require('./rebirth-perf.cjs')(page,save);
  await page.evaluate(()=>NQ.play());
  await require('./rebirth-routes.cjs')(page,save);
  await require('./rebirth-play.cjs')(page,save);
  if(!process.env.ORIGINAL)await require('./rebirth-petrochem.cjs')(page,save);
  if(process.env.VIEWS){
    const fs=require('node:fs'),path=require('node:path'),shots=require('./rebirth-cameras.json');
    Object.assign(shots,{docks:[208,0,-1.27,.13],housing:[-67,0,1.57,.09],warrens:[-88,1,1.57,.15]});
    await page.evaluate(()=>NQ.play());
    for(const k of ['ship','davits','deck','docks','warrens','stair','housing','bridge']){
      const img=await page.evaluate(c=>{resetScene(c);for(let i=0;i<12;i++)NQ.renderOnce();return snap()},shots[k]);
      fs.writeFileSync(path.join(process.env.VIEWS,k+'.jpg'),Buffer.from(img,'base64'));
    }
  }
};
