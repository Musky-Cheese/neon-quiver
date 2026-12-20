// LOOK=photo node test/rebirth.cjs build/atmosphere webgpu test test/street-light.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const old=require('./rebirth-cameras.json');
const places={
  hub:[0,26,0,-.086],street:[-15,116,1.55,.074],seat:[-2,15,.56,-.194],
  tram:[-3.1,41.06,2.72,-.28],alley:[38.1,-40.14,-1.45,.097],gate:[1,68,Math.PI,-.084],
  span:[-25.2,90.7,1.829,-.101],land:[26.74,89.2,-2.22,-.24],underpass:[-20,91.75,1.03,-.14],
  forecourt:[14,87.4,-2.9,.11],shop:[16.25,97.24,3,-.067],cottages:[19,114,0,.036],
  lounge:[-39.426,105.924,-.64,-.127],grass:[8,128,-1.477,-.336],
  market:[80,1,-1.61,-.093],noodles:old.noodles,fish:old.fish,van:old.van,streetlamp:[-7.73,111.22,1.044,-.325],
  docks:[208,0,-1.27,.033],bay:old.bay,refinery:old['pc-rack'],metro:[-111.35,-94,-.69,-.06,.44],
  nexus:old.nexus,station:old.checkIn,subway:old.subway,complex:old.ward,garden:old.torii
};
module.exports=async(p,save)=>{
  const meta=await p.evaluate(()=>{
    const N=NQ,S=N.STREET_LIGHT,R=N.ROOM_LIGHT,v=N.NQU.uOcc.value.image;
    return {volume:N.SKY_VOLUME.state,reflect:N.REFLECT.field,courts:N.COURT_LIGHT.state,courtFaces:N.COURT_LIGHT.count,courtPages:N.COURT_LIGHT.layers,installed:N.STALL_LIGHT.applied,vertices:N.STALL_LIGHT.vertices,market:N.STALL_LIGHT.state,
      layout:N.STALL_LIGHT.layout,atlas:N.STALL_LIGHT.baked,charts:N.STALL_LIGHT.surfaces.length,halls:N.PUBLIC_LIGHT.state,width:v.width,height:v.height,layers:v.depth,street:S.state,rooms:R.state,faces:R.faces,
      exterior:S.baked,interior:R.layout,albedo:N.NQU.uTexA.value.image.depth,
      roots:N.UNDERGROWTH.sites};
  });
  console.log(meta);save('bakes',meta);
  assert.equal(meta.layout,meta.atlas);assert.equal(meta.charts,32);
  assert.equal(meta.installed,meta.vertices);assert.ok(meta.installed>100000);
  assert.equal(meta.volume,'ready');
  assert.equal(meta.layers,19+meta.courtPages);assert.ok(meta.reflect);assert.ok(meta.courtFaces>2000);assert.equal(meta.courts,'ready');
  assert.equal(meta.market,'ready');assert.equal(meta.halls,'ready');assert.equal(meta.street,'ready');assert.equal(meta.rooms,'ready');
  assert.equal(meta.faces,170);assert.equal(meta.albedo,18);
  const names=(process.env.VIEWS||Object.keys(places).join(',')).split(',');
  for(const look of (process.env.LOOKS||'photo,neon').split(',')){
    await p.evaluate(l=>{
      NQ.SETTINGS.look=l; NQ.setTheme(l); resetScene([0,25,0]); NQ.renderOnce();
    },look);
    if(look==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready');
    for(const name of names){
      assert.ok(places[name],name);
      const result=await p.evaluate(({pose,look,ab,shadow})=>{
        const N=NQ;
        N.PR.k=1; N.DREAD.on=false; N.DREAD.next=1e6; N.DBG.noVM=true;
        resetScene(pose);
        if(look==='photo'||look==='dawn')Object.assign(N.WX,{state:'dry',forced:'dry',precip:0,wet:.29,snow:0,cover:0,flash:0});
        for(let i=0;i<13;i++){N.run(1);N.pose(home);N.renderOnce()}
        const frames={};
        for(const gain of shadow?[0,1,2]:ab?[0,1]:[1]){
          if(shadow)N.scene.traverse(m=>{if(m.isMesh&&/^near-\d+$/.test(m.name))m.castShadow=gain===2});
          N.STREET_LIGHT.ready.value=Math.min(gain,1);N.LENS.wet=N.LENS.frost=N.LENS.run=0;
          for(let i=0;i<6;i++)N.renderOnce();
          frames[gain]=snap();
        }
        return frames;
      },{pose:places[name],look,ab:!process.env.SINGLE,shadow:!!process.env.SHADOW_SAMPLES});
      for(const [k,data] of Object.entries(result)){
        assert.ok(data.length>6000,name);
        fs.writeFileSync(path.join(process.argv[2],look+'-'+name+(k==='0'?'-off':k==='2'?'-cast':'')+'.jpg'),Buffer.from(data,'base64'));
      }
    }
    console.log(look,names.length);
  }
};
