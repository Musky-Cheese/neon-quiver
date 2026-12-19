// Use test/rebirth.cjs <output> webgpu test test/rebirth-play.cjs.
// In-engine deterministic simulation checks. Values are world metres and seconds.
module.exports=async (page,save)=>{
 const report={};
 const check=async (name,fn)=>{
  try {
   const result=await page.evaluate(fn);
   console.log(name, result.ok ? 'PASS' : 'FAIL', result.ok ? '' : JSON.stringify(result).slice(0,900));report[name]=result;
   if(!result.ok)process.exitCode=1;
  }catch(error){report[name]={ok:false,error:String(error)};console.error(error);process.exitCode=1}
  save('play',report);
 };
 await check('pursuit',()=>{
  const N=NQ,P=N.PLAYER;
  const routes={
   nexus:[[-126,114,4.2],[-126,98]],
   wards:[[-126,129,8.4],[-126,98]],
   roof:[[-126,140,12.6],[-126,98]],
   warrens:[[-101,-4.64,3.3],[-89,-4.64]],
   bridge:[[-108.84,0,6.6],[-89,-4.64]]
  };
  const stats={};
  for(const [key,[[x,z,y],[a,b]]] of Object.entries(routes)){
   N.play();resetScene([x,z,0,0,y]);N.navUpdate(x,z);
   const field=N.FLOOR_NAV.active,at=field.nearest(a,0,b),connected=field.parent[at]>=0;
   const target=N.spawnZombie('walker',a,b,1);
   const trace=[];let highest=0,min=Infinity,relocations=0,old=[a,b],step=0;
   while(step<2700&&!P.dead){
    N.step(1/60);
    const h=Math.hypot(target.x-P.x,target.z-P.z,target.y-P.y);
    if(Math.hypot(target.x-old[0],target.z-old[1])>2)relocations++;
    old=[target.x,target.z];highest=Math.max(highest,target.y);min=Math.min(h,min);
    if(step%60===0)trace.push([target.x,target.z,target.y,h].map(v=>+v.toFixed(2)));
    step++;
    if(P.hp<P.maxHp)break;
   }
   stats[key]={connected,highest:+highest.toFixed(2),min:+min.toFixed(2),sec:+(step/60).toFixed(2),damage:P.maxHp-P.hp,relocations,trace};
  }
  return {ok:Object.values(stats).every(s=>s.connected&&s.min<2.5&&s.damage>0&&!s.relocations),stats};
 });
 await check('movement',()=>{
   const N=NQ,P=N.PLAYER;
   const pace=sprint=>{N.play();resetScene([-.25,-55,0]);const K=N.INPUT.keys;K.KeyW=true;K.ShiftLeft=sprint;N.run(60);K.KeyW=K.ShiftLeft=false;return -55-P.z};
   const walk=pace(false),sprint=pace(true),K=N.INPUT.keys;N.run(40);K.KeyC=true;N.run(40);const duck=P.crouch;K.KeyC=false;N.run(40);
   const runJump=()=>{const start=[P.x,P.y,P.z];K.Space=true;N.run(1);K.Space=false;let max=P.y;
    for(let i=0;i<68;i++){N.step(1/60);max=Math.max(max,P.y)}
    return {rise:max-start[1],drift:Math.hypot(P.x-start[0],P.z-start[2]),grounded:P.grounded};
   };
   const outside=runJump();resetScene([4.25,-148.75,0,0,.44]);const train=runJump();
   N.play();resetScene([-88,0,Math.PI/2,.21]);let hit=N.hookAim();
   if(!hit){P.yaw=0;hit=N.hookAim()}
   const origin=[P.x,P.z];N.hookFire();const phases=new Set();
   for(let i=0;i<180;i++){phases.add(N.HOOK.state);N.step(1/60)}
   const travelled=Math.hypot(P.x-origin[0],P.z-origin[1]);
   return {ok:sprint>walk+1&&walk>4.5&&duck>.95&&outside.rise>.9&&outside.grounded&&train.drift<.05&&train.grounded&&!!hit&&phases.has('reel')&&N.HOOK.state==='idle'&&travelled>1,walk,sprint,duck,outside,train,anchor:hit?.t,phases:[...phases],travelled};
 });
 await check('supplies',()=>{
   const N=NQ,P=N.PLAYER,G=N.GAME;N.play();
   const failed=[],streetSlots=N.ADS.slots.filter(s=>s.kind!=='ui'),unplaced=streetSlots.filter(s=>!s.sign).map(s=>s.id);
   for(const s of N.WORLD.supplies){
    let good=false;
    for(let j=0;j<8&&!good;j++){
      const a=j*Math.PI/4,x=s.x+Math.sin(a)*1.55,z=s.z+Math.cos(a)*1.55;
      N.clear();G.wave=1;G.toSpawn=0;G.intermission=G.clearedShown=true;G.interT=1e6;
      Object.assign(P,{x,z,y:0,vy:0,vx:0,vz:0,grounded:true,hp:P.maxHp-20,lastHurt:G.playT});
      s.cd=0;P.ammo[0]=0;N.run(2);
      good=(s.kind==='cache'?P.hp===P.maxHp-5&&P.ammo[0]===10&&s.cd>0&&Math.hypot(P.x-s.x,P.z-s.z)<1.9:G.nearTerminal===s);
    }
    if(!good)failed.push([s.kind,s.d,s.x,s.z,P.x,P.y,P.z,P.hp,P.ammo[0],s.cd]);
   }
   const terminals=N.WORLD.supplies.filter(s=>s.kind==='terminal').length;
   return {ok:terminals===11&&N.WORLD.supplies.length===34&&streetSlots.length===16&&!failed.length&&!unplaced.length,sites:N.WORLD.supplies.length,terminals,failed,streetSlots:streetSlots.length,unplaced};
 });
 await check('arrows',()=>{
   const N=NQ,G=N.GAME,P=N.PLAYER,results={};
   for(const [id,type] of Object.entries({standard:0,blast:2,piercer:3,cryo:4,splitter:6,shock:7,tracer:8})){
    N.play();resetScene([0,29,0,-.006]);G.wave=1;G.clearedShown=true;
    if(type){
      G.scrap=1000;G.openShop();N.armoryPick(id);
      const card=document.querySelector('#aqSpon .aq-sponart');
      if(!card?.offsetWidth||!card.childElementCount)throw Error('Missing sponsor display in Armory');
      if(!N.armoryBuy()||!N.LOADOUT.equipped.includes(id)||G.scrap>=1000)throw Error('Purchase: '+id);
      G.closeShop();N.selectSlot(0);N.run(70);
    }
    const before=P.ammo[type];N.run(5);N.bowStartDraw();N.run(67);
    const z=N.spawnZombie('brute',0,20,4);z.speed=0;z.yaw=Math.PI;
    const second=N.spawnZombie('brute',0,18.2,4);second.speed=0;second.yaw=Math.PI;
    N.step(1/60);const power=N.bowRelease();
    if(power)N.fireArrow(power);const fired=N.PROJ[0]?.type;
    let count=0,arc=false;for(let i=0;i<22;i++){N.step(1/60);count=Math.max(count,N.PROJ.length);arc||=N.ARCS.length>0}
    const a=z.maxHp-z.hp,b=second.maxHp-second.hp;
    const effect={standard:a>0,blast:a>0&&b>0,piercer:a>0&&b>0,cryo:z.chill>0,splitter:count>=3,shock:arc&&b>0,tracer:z.markT>0}[id];
    results[id]={ok:fired===type&&P.ammo[type]===before-1&&power===1&&effect,fired,a,b,count,arc,chill:z.chill,mark:z.markT};
   }
   return {ok:Object.values(results).every(r=>r.ok),results};
 });
 await check('objectives',()=>{
   const N=NQ,P=N.PLAYER,G=N.GAME,results={};
   for (const type of ['uplink','drop','bounty','nest']){
    N.play();resetScene([-104,96,0]);N.navUpdate(P.x,P.z);
    G.intermission=false;G.wave=3;G.toSpawn=1;G.spawnT=1e5;
    N.objStart(type);const o=N.OBJ.cur,k=N.navIdx(o.x,o.z),walkable=k>=0&&!N.NAV.block[k],before=G.scrap;
    if(type==='drop'||type==='uplink'){
     Object.assign(P,{x:o.x,z:o.z,y:0});N.INPUT.keys.KeyE=true;
     // Isolate ring presence and rewards. A stationary fixture cannot defend
     // itself from the unscripted pack. Attacks are tested in pursuit.
     if(type==='uplink'){
       for(let i=0;i<21 && N.OBJ.cur;i++){P.hp=P.maxHp;N.run(60)}
     }else N.run(620);
     N.INPUT.keys.KeyE=false;
    }else if(type==='bounty'){
     N.run(3);N.killTest(o.a,'body',[0,0,-1],null,1,false);N.run(10);
    }else{
     const spots=[[0,4],[0,-4],[4,0],[-4,0]],off=spots.find(([a,b])=>!N.NAV.block[N.navIdx(o.x+a,o.z+b)])||spots[0];
     Object.assign(P,{x:o.x+off[0],z:o.z+off[1],y:0});
     for(let j=0;j<16&&N.OBJ.cur;j++){N.shootAt(o.x,1.1,o.z);N.run(5)}
    }
    results[type]={ok:walkable&&N.OBJ.cur===null&&G.scrap>before,walkable,earned:G.scrap-before,district:N.districtAt(o.x,o.z).id,
      position:[o.x,o.z],progress:o.prog,dead:P.dead,player:[P.x,P.y,P.z]};
   }
   return {ok:Object.values(results).every(o=>o.ok),results};
 });
 await check('waves',()=>{
   const N=NQ,G=N.GAME,P=N.PLAYER;
   N.play();resetScene([0,26,0]);N.navUpdate(P.x,P.z);G.startWave();
   const cleared=[],types=new Set();let peak=0,steps=0,landed=false,damage=false;
   while(steps<36000&&!P.dead&&G.wave<6){
     N.run(12);steps+=12;
     if(!Number.isFinite(P.x+P.y+P.z+G.time))throw Error('Nonfinite player');
     const alive=N.ZOMBIES.filter(z=>!z.dead);
     peak=Math.max(peak,alive.length);
     if(G.boss&&G.boss.state!=='drop'&&!landed){landed=true;N.dmgTest(G.boss,30,'body',null,[0,0,-1]);damage=G.boss.hp<G.boss.maxHp}
     for(const z of alive){
       if(!Number.isFinite(z.x+z.y+z.z+z.hp))throw Error('Nonfinite infected');
       types.add(z.type);
       z.testAge=(z.testAge||0)+12;
       if(z.testAge>=360&&z.state!=='drop')N.killTest(z,'body',[0,0,-1],null,1,false);
     }
     if(N.OBJ.cur?.type==='nest'){
       const o=N.OBJ.cur;Object.assign(P,{x:o.x,z:o.z+4,y:0});
       for(let i=0;i<20;i++)N.shootAt(o.x,1.1,o.z,2);
     }
     if(G.intermission&&!cleared.includes(G.wave))cleared.push(G.wave);
     if(steps%600===0)N.renderOnce();
   }
   return {ok:G.wave===6&&cleared.length===5&&landed&&damage&&!P.dead,steps,seconds:steps/60,cleared,types:[...types],landed,damage,kills:G.kills,peak,score:G.score,remainingHP:P.hp};
 });
 await check('minimap',()=>{
   const N=NQ,hud=document.getElementById('hud2d'),ctx=hud.getContext('2d');
   const dpr=hud.width/hud.clientWidth;
   const pixel=(x,y)=>[...ctx.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data].slice(0,3);
   N.play();N.HUDVIS.on=true;
   const old=N.SETTINGS.readout,held=N.INPUT.keys.KeyM,layouts={};
   try{
     // A terminal 15 m north moves to the right when turning west. Check
     // actual pixels in both map sizes and in Minimal's held-map override.
     for(const mode of old?['full','field','minimal']:['full']){
       if(old)N.SETTINGS.readout=mode;
       const compact=mode==='field',missing=[],upper={};let markers=0;
       const size=Math.min(hud.clientHeight,hud.clientWidth);
       const r=compact?Math.min(76,Math.max(43,size*.075)):Math.min(92,Math.max(58,size*.11));
       const cx=24+r,cy=(compact?70:98)+r,offset=compact?22.5:27;
       for(const s of N.WORLD.supplies.filter(s=>s.kind==='terminal')){
         for(const [yaw,dx,dy] of [[0,0,-offset],[Math.PI/2,offset,0]]){
           resetScene([s.x,s.z+15,yaw]);
           N.INPUT.keys.KeyM=mode==='minimal';N.renderOnce();
           const rgb=pixel(cx+dx,cy+dy);
           if(rgb[0]>60||rgb[1]<210||rgb[2]<230)missing.push([s.d,yaw,rgb]);else markers++;
         }
       }
       for(const [d,x,z,y] of [['nexus',-126,129,8.4],['warrens',-108.84,0,6.6]]){
         resetScene([x,z,0,0,y]);N.navUpdate(x,z);
         N.INPUT.keys.KeyM=mode==='minimal';N.renderOnce();
         const data=ctx.getImageData((cx-40)*dpr,(cy-40)*dpr,80*dpr,80*dpr).data;let n=0;
         for(let i=0;i<data.length;i+=4)if(data[i]<80&&data[i+1]>108&&data[i+2]>117&&data[i+2]<200)n++;
         upper[d]=n;
       }
       layouts[mode]={markers,missing,upper};
     }
   }finally{
     if(old)N.SETTINGS.readout=old;
     N.INPUT.keys.KeyM=held;
   }
   const ok=Object.values(layouts).every(t=>!t.missing.length&&t.markers===22&&Object.values(t.upper).every(n=>n>20));
   return {ok,layouts};
 });
};
