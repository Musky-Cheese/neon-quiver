const assert=require('node:assert/strict'),old=require('./rebirth-cameras.json');
const stops={
  ...Object.fromEntries(['railcar','subway','nexus','ward','checkIn','atrium','gates','control','bay','ticket','tunnel','stairs'].filter(k=>old[k]).map(k=>[k,old[k]])),
  car:[-99.25,-105.37,Math.PI,-.198,.44],cab:[-99.8,-98.4,1.008,-.17,.44],
  door:[-98.65,-106.34,1.53,-.19,.44],seat:[-99.91,-102.24,-1.78,-.48,.44],
  empty:[-99.21,-89.9,.41,-.12,.44],west:[-111.35,-94,-.69,-.064,.44],
  platform:[-119.11,-97.19,-.154,-.114,.44],metro:[-107.7,-106.94,-1.25,-.155,.44],
  rails:[5.13,-152.2,.025,-.024,.44],coach:[-.84,-148.33,1.78,-.276,.44],priority:[.57,-149.27,-3.13,-.51,.44],
  concourse:[0,-139,0,.101],terminal:[5,-159,1.92,-.17,.44],
  gurney:[-119,123,-.45,-.17],clinic:[-104,93,Math.PI,-.09],waiting:[-110,96,-2.57,-.108],
  lobby:[-103,106,.56,-.097],laboratory:[-104,115,2.503,-.079,4.2],
  flight:[-123.94,104.4,2.88,.056],second:[-103,108,.04,-.1,4.2],
  driveway:[-112,84,-2.534,-.129],counter:[-101,94,2.82,-.181],
  icu:[-103,120,-1.514,-.15,8.4],petrol:[220.11,132,.258,-.129],
};
module.exports=async(p,save)=>{
  const report=await p.evaluate(()=>{
    const {state,layout,baked,count,pages,layers,stats,ms}=NQ.PUBLIC_LIGHT;
    return {state,layout,baked,count,pages,layers,stats,ms};
  });
  save('public',report);console.log(report);
  if(report.baked){
    assert.equal(report.layout,report.baked);assert.equal(report.pages,report.layers);
    assert.equal(report.state,'ready');
  }
  process.env.EXTRA=JSON.stringify(stops);
  process.env.VIEWS||=Object.keys(stops).join(',');
  await require('./realism-views.cjs')(p,save);
};
