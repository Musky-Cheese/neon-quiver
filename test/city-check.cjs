// Run this test on both bundles with test/rebirth.cjs. Use ORIGINAL for the
// untouched tree, then set CHECK_AGAINST to the folder containing its report.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
module.exports=async(p,save)=>{
  const state=await p.evaluate(async()=>{
    const N=NQ,W=N.WORLD,P=N.PLAYER,K=N.INPUT.keys;
    const signature=async values=>{
      const data=new TextEncoder().encode(JSON.stringify(values,(key,v)=>key==='_wq'?undefined:v));
      const digest=await crypto.subtle.digest('SHA-256',data);
      return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    };
    const layout={};
    for(const k of ['boxes','circles','navBlocks','floods','indoor'])layout[k]=await signature(W[k]);
    window.auditLayout={boxes:W.boxes.map(b=>[b.x0,b.x1,b.y0,b.y1,b.z0,b.z1]),walk:Array.from(N.NAV.walk)};
    layout.supplies=await signature(W.supplies.map(({x,z,kind,d})=>[x,z,kind,d]));
    layout.navigation=await signature(Array.from(N.NAV.block));
    const previousRandom=Math.random;
    const seeded=seed=>()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const start=c=>{
      Math.random=seeded(155);
      N.play();resetScene(c);N.DREAD.on=false;N.navUpdate(P.x,P.z)};
    const hooks={},pursuit={},walks={},shots={};
    for(const [key,c] of Object.entries({
      pier:[2,76,-Math.PI/2,.276],tunnel:[-48,-100,0,.202],freight:[172,-99,Math.PI,.19],gate:[-92,-41,Math.PI/2,.14]
    })){
      start(c);
      const aim=N.hookAim(),phases=new Set();
      N.hookFire();
      for(let t=0;t<170;t++){phases.add(N.HOOK.state);N.step(1/60)}
      hooks[key]={anchor:aim?.t,phases:[...phases],moved:Math.hypot(P.x-c[0],P.z-c[1]),grounded:P.grounded};
    }
    for(const [key,[x,z,yaw,d]] of Object.entries({
      checkpoint:[0,70,Math.PI,16],yardTunnel:[-55,-100,-Math.PI/2,19],
      siding:[117,-97.4,-Math.PI/2,15],gates:[-91.36,-38,0,17],suburbs:[12,142,-Math.PI/2,16],
      yardCrawler:[-55,-100,-Math.PI/2,19]
    })){
      const at=()=>start([x,z,yaw]);
      const enemy=dist=>N.spawnZombie('walker',x-Math.sin(yaw)*dist,z-Math.cos(yaw)*dist,2);
      at();
      // Reproduce the slow Metro variant independently of the Look's random draws.
      if(key==='yardCrawler')Math.random=seeded(1980);
      const target=enemy(d);
      // Test a direct chase independent of the randomly assigned flank role.
      target.flank=0;
      let jumps=0,closest=d;
      // Crawlers average 0.72 of their reduced spawn speed between pulls.
      // Keep the 36 s progress check, then allow for the remaining distance and attack.
      const speed=target.speed;
      const limit=target.crawl ? Math.min(3900,Math.max(2160,Math.ceil(60*(d/(.65*speed)+2)))) : 2160;
      let ticks=0,progress36=null;
      for(;ticks<limit&&P.hp===P.maxHp;ticks++){
        const {x:ox,z:oz}=target;N.step(1/60);
        if(Math.hypot(target.x-ox,target.z-oz)>2)jumps++;
        closest=Math.min(closest,Math.hypot(target.x-P.x,target.z-P.z));
        if(ticks===2159)progress36=d-closest;
      }
      pursuit[key]={closest,jumps,ticks,speed,progress36,crawler:!!target.crawl,damage:P.maxHp-P.hp,end:[target.x,target.z],player:[P.x,P.z]};
      if(key==='yardCrawler')continue;
      at();const victim=N.spawnZombie('brute',x-Math.sin(yaw)*8,z-Math.cos(yaw)*8,2);victim.speed=0;N.run(3);
      const hp=victim.hp;N.shootAt(victim.x,1.21,victim.z);N.run(22);
      shots[key]={hit:victim.hp<hp||victim.dead===true,damage:hp-victim.hp};
    }
    // A straight walk through the central opening and a negative control at
    // the adjacent barrier. Additional checks cover the walk-in storefronts.
    for(const [key,c] of Object.entries({
      open:[0,74,Math.PI],blocked:[4.4,74,Math.PI],hotel:[-39,30.875,Math.PI/2],
      karaoke:[-52.45,-40.9,0],diner:[32.76,-40,0],cyberdoc:[14.76,-40,0],
      hardware:[-5.5,95,Math.PI/2],tattoo:[40,-13.83,-Math.PI/2]
    })){
      start(c);K.KeyW=true;N.run(115);K.KeyW=false;
      walks[key]=Math.hypot(P.x-c[0],P.z-c[1]);
    }
    Math.random=previousRandom;
    return {layout,hooks,pursuit,shots,walks,boxes:W.boxes.length,walk:N.NAV.walk.length,
      signs:W.signs.length,prints:W.signs.filter(x=>x.print).length,lights:W.lights.length};
  });
  const geometry=await p.evaluate(()=>{const data=window.auditLayout;delete window.auditLayout;return data});
  save('city-check',state);save('layout',geometry);
  console.log(JSON.stringify(state));
  if(process.env.CHECK_AGAINST){
    const baseline=JSON.parse(fs.readFileSync(path.join(process.env.CHECK_AGAINST,'city-check.json')));
    for(const key of ['circles','supplies','navBlocks','floods','navigation'])
      assert.equal(state.layout[key],baseline.layout[key],key);
    const original=JSON.parse(fs.readFileSync(path.join(process.env.CHECK_AGAINST,'layout.json')));
    const walk=new Set(geometry.walk);
    const lost=original.walk.filter(cell=>!walk.has(cell));
    const minus=(a,b)=>{const old=new Set(b.map(v=>JSON.stringify(v.map(x=>+x.toFixed(5)))));return a.filter(v=>!old.has(JSON.stringify(v.map(x=>+x.toFixed(5)))))};
    const removed=minus(original.boxes,geometry.boxes),added=minus(geometry.boxes,original.boxes);
    save('delta',{lost,removed,added});
    assert.equal(lost.length,0,'All existing ground routes preserved');
    for(const [x0,x1,y0,y1,z0,z1] of [...removed,...added])
      assert.ok((x0>=42.5&&x1<=74&&Math.abs((z0+z1)/2)>25)||
        (x0>=138&&x1<=164&&Math.abs((z0+z1)/2)>18),'Only corner returns may change');
    assert.deepEqual(state.walks,baseline.walks,'Door and barrier stops');
    assert.deepEqual(state.hooks,baseline.hooks,'Grapple stops');
    assert.ok(state.prints>0);
  }
  for(const [k,h] of Object.entries(state.hooks))
    assert.ok(h.anchor&&h.phases.includes('reel')&&h.phases.at(-1)==='idle'&&h.moved>1&&h.grounded,k);
  assert.ok(state.pursuit.yardCrawler.crawler,'Seeded Metro crawler');
  for(const [k,r] of Object.entries(state.pursuit)){
    if(r.crawler&&r.progress36!==null)assert.ok(r.progress36>=.55*r.speed*36,k+' crawler progress');
    assert.ok(!r.jumps&&r.damage>0&&r.closest<2.5,k);
  }
  for(const [k,r] of Object.entries(state.shots))assert.ok(r.hit,k);
  assert.ok(state.walks.open>9.5&&state.walks.blocked<6.1);
  if(process.env.SUITE){
    if(process.env.CHECK_AGAINST)process.env.PATHS=JSON.stringify({
      orbitLane:[[42,40.45],[47.23,40.45],[47.23,46.65]],
      memoryLane:[[42,-40.5],[50.91,-40.5],[50.91,-44.44]],
      ramenLane:[[136,30.38],[146.75,30.38],[146.75,35.3]],
      inkLane:[[136,-31.25],[148.55,-31.25],[148.55,-34.4]]
    });
    await require('./rebirth-routes.cjs')(p,save);
    await require('./rebirth-play.cjs')(p,save);
    await require('./forecourt.cjs')(p,save);
  }
};
