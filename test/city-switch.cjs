// Separate Look-change costs from warmed frame samples. Run with LOOK=photo.
// Canvas readback includes any queued work and JPEG encoding.
const assert=require('node:assert/strict');
module.exports=async (p,save)=>{
  await p.evaluate(()=>{resetScene([2,68,3.14,.14]);NQ.renderOnce()});
  await p.waitForFunction(()=>NQ.PR.state==='ready',null,{timeout:120000});
  save('lighting',await p.evaluate(()=>({note:NQ.PR.note,world:NQ.PR.layout?.hash,bake:NQ.PR.manifest?.layout})));
  const results=[];
  for(const look of ['photo','neon','blackout','dawn','amber','noir','smog','photo','neon','noir']){
    const row=await p.evaluate(look=>{
      const N=NQ,clock=()=>performance.now();
      const a=clock();
      N.SETTINGS.look=look;
      N.setTheme(look);
      N.DREAD.on=false;
      resetScene([2,68,3.14,.14]);
      const b=clock();
      N.renderOnce();
      const c=clock();
      const size=snap().length;
      const d=clock();
      for(let i=0;i<12;i++){N.run(1);N.pose(home);N.renderOnce()}
      const e=clock();
      snap();
      const f=clock();
      for(const key of ['ambLo','ambHi'])if(N.PRU[key].value.toArray().some((v,i)=>Math.abs(v-N.THEMES[look][key][i])>1e-6))throw Error('Lighting persisted from previous Look '+key+' '+look);
      return {look,setup:b-a,render:c-b,readback:d-c,first:d-a,settle:e-d,secondReadback:f-e,size};
    },look);
    results.push(row);save('switch',results);console.log(row.look,Math.round(row.first),Math.round(row.settle));
    assert.ok(row.size>8000,'Blank frame after switching Look');
  }
};
