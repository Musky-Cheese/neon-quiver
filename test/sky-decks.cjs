// Match the visible disc with the actual directional light and exercise
// concurrent sky decodes. The view is raised above the unobstructed shore.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async(p,save)=>{
  const order={photo:'field',dawn:'high',amber:'high',noir:'front',neon:'field',smog:'front',blackout:'high'};
  const records=[];
  for(const [key,deck] of Object.entries(order)){
    await p.evaluate(key=>{
      const N=NQ,T=N.THEMES[key], [x,y,z]=T.discDir;
      N.SETTINGS.look=key;N.setTheme(key);
      resetScene([0,294,Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z)),162]);
      N.DBG.noVM=true;N.DREAD.on=false;N.DREAD.next=10000;
      Object.assign(N.WX,{state:'dry',forced:'dry',flowX:.39,flowZ:-.27,storm:0,flash:0,snow:0,precip:0});
      N.CLOUDS.x=N.CLOUDS.z=0;N.renderOnce();
    },key);
    await p.waitForFunction(k=>NQ.CLOUDS.state==='ready'&&NQ.REFLECT.ready&&NQ.REFLECT.key===k,key);
    const {image,...row}=await p.evaluate(key=>{
      const N=NQ,C=N.CLOUDS,L=N.scene.children.find(m=>m.isDirectionalLight);
      const t=C.tex.value,T=N.THEMES[key],v=new N.THREE.Vector3(...T.discDir).normalize();
      for(let i=0;i<12;i++)N.renderOnce();
      const delta=v.distanceTo(L.position.clone().sub(L.target.position).normalize());
      const cam=v.distanceTo(N.camera.getWorldDirection(new N.THREE.Vector3()));
      const image=snap();
      const before=C.drift.value.clone();
      for(let i=0;i<6;i++){N.GAME.time+=.1;N.renderOnce()}
      return {image,key,delta,cam,direction:v.toArray(),dx:C.drift.value.x-before.x,dz:C.drift.value.y-before.y,
        id:t.uuid,sky:C.active,size:[t.image.width,t.image.height],gamma:t.colorSpace,gl:N.renderer.backend.gl?.getError()||0};
    },key);
    fs.writeFileSync(path.join(process.argv[2],key+'-disc.jpg'),Buffer.from(image,'base64'));
    records.push(row);save('sky-directions',records);
    assert.equal(row.sky,deck);assert.equal(row.gl,0);assert.deepEqual(row.size,[4096,1024]);
    assert.ok(row.delta<.00001&&row.cam<.025&&row.dx>0&&row.dz<0,JSON.stringify(row));
  }
  // Switch again in the very same frame before any decode can complete.
  const last=await p.evaluate(async()=>{
    const N=NQ,C=N.CLOUDS;
    for(let n=0;n<5;n++)for(const k of ['photo','noir','amber','neon','blackout','smog']){
      N.setTheme(k);N.SETTINGS.look=k;N.renderOnce();
    }
    await C.job;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    N.renderOnce();
    const r={active:C.active,id:C.tex.value.uuid,cached:C.sources.size,gl:N.renderer.backend.gl?.getError()||0,bytes:snap().length};
    N.DBG.noVM=false;
    return r;
  });
  console.log('Light alignment',Math.max(...records.map(r=>r.delta)),last);
  assert.equal(new Set([...records.map(r=>r.id),last.id]).size,1);
  assert.equal(last.active,'front');assert.equal(last.gl,0);assert.equal(last.cached,3);
  assert.ok(last.bytes>11000);save('sky-decodes',last);
};
