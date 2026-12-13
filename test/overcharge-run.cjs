module.exports=async(p,save)=>{
 await require('./overcharge-trace.cjs').run(p,save);
 await p.evaluate(()=>{NQ.play();NQ.run(90);NQ.particles(20)});
 await require('./rebirth-perf.cjs')(p,save);
};
