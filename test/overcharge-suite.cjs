// Run the production routing, simulation, sky and interface checks together.
module.exports=async(p,save)=>{
 // Exercise real mouse input before the synthetic gameplay tests. Their
 // repeated closeShop calls request pointer lock six times in a single
 // task. Chrome can suppress subsequent mouse events in that document.
 await require('./overcharge-interface.cjs')(p,save);
 await p.evaluate(()=>NQ.play());
 await require('./rebirth-routes.cjs')(p,save);
 await require('./rebirth-play.cjs')(p,save);
 await require('./rebirth-petrochem.cjs')(p,save);
 await p.evaluate(()=>NQ.play());
 await require('./rebirth-aurora.cjs')(p,save);
};
