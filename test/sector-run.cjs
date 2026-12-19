// node test/rebirth.cjs ../sector-run webgpu test test/sector-run.cjs
// Exercise a new run using player controls, collisions, earned scrap and
// the actual Armory. Fixed steps with a closed-loop aiming driver. The
// driver can see targets and uses the same mouse deltas as the player.
// No synthetic kills, arrows, position resets, health or ammo grants.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const results=[];
 for(const seed of (process.env.SEEDS||'1,512,158').split(',').map(Number)){
 const report=await page.evaluate(({seed,style,frame})=>{
  const N=NQ,P=N.PLAYER,G=N.GAME,B=N.BOW,I=N.INPUT,V=N.NAV;
  const rand=Math.random;
  let s=seed;
  Math.random=()=> (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
  N.noLoop(true);
  I.keys={};I.mouseDown=false;I.dx=I.dy=0;
  // The driver starts at a fixed simulation epoch regardless of boot time.
  G.time=0;
  N.play();
  const round=n=>+n.toFixed(2);
  const startTime=G.playT,clock=()=>round(G.playT-startTime);
  const dist=z=>Math.hypot(z.x-P.x,z.z-P.z);
  const key=(code,down)=>{if(!!I.keys[code]!==down)dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{bubbles:true,code}))};
  const press=c=>{key(c,true);key(c,false)};
  const steer=(dx,dz,run=false)=>{
    const c=Math.cos(P.yaw),s=Math.sin(P.yaw),r=c*dx-s*dz,f=-s*dx-c*dz,L=Math.hypot(dx,dz);
    key('KeyW',f>.39*L);key('KeyA',r<-.39*L);key('KeyS',f<-.39*L);key('KeyD',r>.39*L);key('ShiftLeft',run);
  };
  const aim=(x,y,z)=>{
    const a=Math.atan2(P.x-x,P.z-z)-P.yaw-P.swayX;
    const error=Math.atan2(Math.sin(a),Math.cos(a)),tilt=Math.atan2(y-P.y-P.eyeH,Math.hypot(P.x-x,P.z-z))-P.pitch-P.swayY;
    const sens=.0022*N.SETTINGS.sens*(B.state==='drawing'&&B.draw>=1?.7:1);
    const pixels=a=>Math.round(Math.max(-.134,Math.min(.134,-a))/sens);
    I.dx=pixels(error);I.dy=pixels(tilt);
    return Math.hypot(error,tilt);
  };
  const navTo=(goal,run=false)=>{
    let cell=V.free[N.navIdx(goal.x,goal.z)],n=0;
    // Follow the walk field back to the player to get the next step.
    const center=k=>[V.x0+(k%V.w+.5)*V.cell,V.z0+(Math.floor(k/V.w)+.5)*V.cell];
    while(V.dist[cell]>20&&n++<160){
      let best=cell;
      for(const i of [-1,1,V.w,-V.w,-1-V.w,1-V.w,-1+V.w,1+V.w])
        if(!V.block[cell+i]&&V.dist[cell+i]<V.dist[best])best=cell+i;
      if(best===cell)break;
      cell=best;
    }
    const [x,z]=dist(goal)<3.5?[goal.x,goal.z]:center(cell);
    steer(x-P.x,z-P.z,run);
  };
  const act=label=>{
    const item=document.querySelector('[data-act="'+label+'"]');
    if(!item||item.disabled)throw Error('Unavailable: '+label);
    item.click();
  };
  const basket=['recovery','quiver','power','quick','piercer','drawspeed','quiver','power','recovery','drawspeed','quick'];
  let next=0;
  const core=[],loners=[],purchases=[],waves=[],shots=[],injuries=[],route=[],boss=[],recoveries=[],scores=[];
  function spend(){
    let receipt=[];
    while(next<basket.length){
      const id=basket[next];
      const item=N.ARMORY.find(v=>v.id===id),level=N.upLv(id),cost=item.costs[level];
      if(cost==null||cost>G.scrap)break;
      next++;
      act('tab:'+item.cat);act('item:'+id);
      const old=G.scrap;
      act('buy');
      if(G.scrap!==old-cost||N.upLv(id)!==level+1)throw Error('Bad receipt for '+id);
      receipt.push([id,level+1,cost]);
    }
    if(frame==='recurve'&&!B.recurve){
      act('tab:frames');act('item:recurve');act('frame');
    }
    purchases.push({wave:G.wave,receipt,left:G.scrap,recurve:B.recurve});
    press('Escape');
  }
  const home={x:0,z:14},shop=N.WORLD.supplies.find(a=>a.d==='hub'&&a.kind==='terminal');
  let current=null,target=null,returning=false,active=0,interTime=0,previous=0;
  let lastHp=P.hp,ammo=P.ammo[0],lastShot=-9,lastBoss='none',lastKills=0;
  for(let i=0;i<60*560&&!P.dead&&G.wave<6;i++){
    N.step(1/60);
    if(P.hp<lastHp)injuries.push([G.wave,clock(),round(P.hp),P.lastHit?.cause]);
    if(G.wave===previous&&ammo<P.ammo[0])recoveries.push([G.wave,clock(),P.ammo[0]-ammo]);
    if(G.kills!==lastKills){lastKills=G.kills;scores.push([clock(),G.wave,G.kills,G.score,G.scrap])}
    lastHp=P.hp;ammo=P.ammo[0];
    if(i%120===0)route.push([clock(),G.wave,round(P.x),round(P.z),G.aliveCount(),P.ammo[0],G.kills,G.state,N.OBJ.cur?.type,round(G.interT)]);
    if(G.intermission){
      if(!G.wave){press('KeyN');continue}
      if(!interTime){
        interTime=G.playT;
        Object.assign(current,{end:clock(),duration:round(G.playT-active),hp:round(P.hp),scrap:G.scrap,kills:G.kills,arrows:P.ammo[0],shots:G.shots,headshots:G.headshots,onTarget:G.onTarget});
        if(G.wave>=5)break;
        if(I.mouseDown){I.mouseDown=false;dispatchEvent(new MouseEvent('mouseup'))}
        returning=false;target=null;
      }
      if(returning&&dist(home)<.75){steer(0,0);press('KeyN');continue}
      if(!returning&&G.nearTerminal){
        steer(0,0);press('KeyE');
        if(G.state!=='shop')throw Error('E did not open the terminal');
        N.run(180);spend();returning=true;continue;
      }
      const goal=returning?home:shop;
      aim(goal.x,1.45,goal.z);navTo(goal,true);continue;
    }
    if(previous!==G.wave){
      current={wave:G.wave,front:G.front?.name,start:clock(),expected:G.toSpawn,peak:0,prevented:0};
      waves.push(current);previous=G.wave;active=G.playT;interTime=0;
      if(G.wave===5&&N.LOADOUT.equipped.includes('piercer'))press('Digit'+(1+N.LOADOUT.equipped.indexOf('piercer')));
    }
    if(G.boss&&(lastBoss!==G.boss.state||i%60===0)){
      lastBoss=G.boss.state;boss.push([clock(),lastBoss,round(G.boss.hp),round(dist(G.boss))]);
    }
    key('Space',!!(G.boss&&G.boss.state==='slam'&&G.boss.atkT>.37&&G.boss.atkT<.49));
    const nest=N.OBJ.cur?.type==='nest'?N.OBJ.cur:null;
    if(N.OBJ.cur)current.objective=N.OBJ.cur.type;
    const live=N.ZOMBIES.filter(z=>!z.dead&&z.state!=='drop'&&z.hp>0);
    current.peak=Math.max(current.peak,live.length);
    if(i%60===0&&!G.toSpawn&&live.length<=4)
      loners.push([G.wave,clock(),...live.map(z=>[z.type,round(z.x),round(z.z),round(z.mvx),round(z.mvz),round(dist(z)),round(z.progT||0),round(z.stuckT||0),round(z.pathMetres??0),z.los])]);
    const rank=z=>dist(z)+(z.los?0:8)-(z.type==='boss'?3:z.type==='runner'?2:0);
    live.sort((a,b)=>rank(a)-rank(b));
    const nearest=live[0],far=!nearest||rank(nearest)>12;
    if(!live.includes(target)||!target.los||nearest&&rank(nearest)<rank(target)-2.5)target=nearest;
    if(nest){
      current.prevented=nest.prevented;
      if(far||dist(nest)<18&&(!nearest||rank(nearest)>6))target=nest;
    }
    const nearby=live.filter(z=>dist(z)<(z.type==='boss'?9:3.8)&&z.los);
    if(G.breach&&(i%6===0||!core.length))core.push([clock(),round(dist(G.breach)),G.breach.unsafe]);
    if(G.breach?.unsafe)nearby.push(G.breach);
    if(nearby.length){
      // Move away from a pack. Avoid backing straight into a wall.
      let dx=0,dz=0;
      for(const z of nearby){
        const k=(z===G.breach?6:z.type==='boss'?2:1)/Math.max(.2,dist(z))**2;
        dx+=(P.x-z.x)*k;dz+=(P.z-z.z)*k;
      }
      // Sidestep a closing group rather than running down a dead end.
      // Prefer the side with arrows. A boss gets a wider orbit.
      const back=Math.atan2(dx,dz);
      const supplies=[...N.ZOMBIES.filter(z=>z.dead&&z.quiver),...N.PICKUPS.filter(p=>p.kind==='ammo'&&!p.at)];
      let best=-Infinity;
      for(let n=0;n<16;n++){
        const a=back+n*Math.PI/8,x=Math.sin(a),z=Math.cos(a);
        if(![1.2,2.4,3.6].every(k=>V.block[N.navIdx(P.x+x*k,P.z+z*k)]===0))continue;
        const u=P.x+x*4,v=P.z+z*4;
        const danger=live.reduce((c,b)=>c+(b.type==='boss'?24:b.type==='brute'?9:5)/
          Math.max(.4,(b.x-u)**2+(b.z-v)**2),0);
        let score=Math.cos(a-back)*.79-danger-.076*Math.hypot(u-home.x,v-home.z);
        if(G.breach&&Math.hypot(G.breach.x-u,G.breach.z-v)<3.45)score-=3;
        if(P.ammo[0]<10)for(const b of supplies)score+=2.4/(2+(b.x-u)**2+(b.z-v)**2);
        if(score>best){best=score;dx=x;dz=z}
      }
      steer(dx,dz);
    }else if(P.ammo[0]<8||P.ammo[0]<12&&far){
      const finds=[...N.ZOMBIES.filter(z=>z.dead&&z.quiver),...N.PROJ.filter(a=>a.stuck&&a.tok),...N.PICKUPS.filter(p=>p.kind==='ammo'&&!p.at)];
      finds.sort((a,b)=>dist(a)-dist(b));
      if(finds[0])navTo(finds[0]);else if(dist(home)>4)navTo(home);else steer(0,0);
    }else if(nest&&far){if(dist(nest)>7)navTo(nest);else steer(0,0)}
    else if(far&&dist(home)>2.5)navTo(home);
    else steer(0,0);
    if(!target)continue;
    const d=dist(target),isBoss=target.type==='boss',isNest=target.type==='nest';
    if(B.state==='ready'&&P.ammo[B.type]&&d<22){I.mouseDown=true;N.bowStartDraw()}
    if(d>44)continue;
    let [x,y,z]=isNest?[target.x,target.y,target.z]:isBoss?target.core:target.head;
    if(isNest){
      const [a,h]=[[0,1.244],[1.17,1.145],[2.48,1.387],[3.68,1.135],[5.03,1.327]].sort(
        ([a],[b])=>(Math.sin(b)-Math.sin(a))*(P.x-x)+(Math.cos(b)-Math.cos(a))*(P.z-z))[0];
      x+=1.047*Math.sin(a);z+=1.047*Math.cos(a);y=target.base+h;
    }
    const flight=Math.max(0,d-.43)/((40+64*B.draw)*(B.type===3?1.45:1)*(B.recurve?.82:1)),t=Math.min(.24,flight);
    const err=aim(x+(target.mvx||0)*t,y+.04+5*flight*flight,z+(target.mvz||0)*t);
    const minimum=isBoss||isNest||target.type==='brute'||style==='full'||d>12?1:
      Math.min(1,Math.max(.38,(target.hp/(52*2.6*(B.recurve?.82:1))-.3)/.7+.095));
    if(isNest&&target.spawnT>2.18&&target.spawnT<3.35)continue;
    if(B.state==='drawing'&&B.draw>=minimum&&d<(isNest?17:16.5)&&
      (isNest||target.los||d<6)&&err<(isBoss?.25:isNest?.35:.12)/Math.max(1.5,d)&&G.playT>lastShot+.4){
      const power=B.draw,type=B.type,prev=G.shots;
      dispatchEvent(new MouseEvent('mouseup'));
      if(G.shots!==prev+1)throw Error('Release failed');
      shots.push([G.wave,clock(),type,round(power),target.type,round(d),P.ammo[0],round(P.hp)]);
      lastShot=G.playT;target=null;
    }
  }
  Math.random=rand;
  return {seed,core,loners,waves,purchases,shots,injuries,route,boss,scores,recoveries,health:P.hp,state:G.state,
    alive:N.ZOMBIES.filter(z=>!z.dead).map(z=>[z.type,round(z.hp),round(z.x),round(z.z),z.state,z.los]),
    levels:N.LOADOUT.levels,defeated:G.bossCount>0&&!G.boss,clear:G.wave===5&&G.intermission};
 },{seed,style:process.env.STYLE,frame:process.env.FRAME});
 save('sector-'+seed,report);
 console.log('Run',seed,report.waves.map(z=>[z.wave,z.duration,z.kills,z.shots,z.hp]),report.purchases.length,'stops',report.shots.length,'shots',report.injuries.length,'hits',report.recoveries.length,'retrievals',report.defeated?'Warden down':'',report.clear?'clear':report.route.at(-1));
 results.push(report);
 }
 for(const r of results) {
  assert.ok(r.waves[0].kills>=15,'Wave one');
  assert.ok(r.purchases.length>=1,'Missing Armory stop');
  assert.ok(r.purchases.every(p=>p.recurve===(process.env.FRAME==='recurve')),'Bow changed');
  if(r.health<=0){
    assert.ok(r.state==='over'&&r.injuries.length>0&&!r.clear,'Unexplained loss');
    continue;
  }
  assert.ok(r.purchases.length>=4,'Missing Armory stop');
  assert.ok(r.purchases.some(p=>p.receipt.some(([id])=>id==='quick')),'Missing timed reload');
  assert.ok(r.recoveries.length>0,'Did not collect arrows');
  assert.ok(r.core.length>0,'Missing core countdown');
  assert.ok(r.defeated&&r.clear,'Run stalled before the Warden or wave five clear');
 }
 assert.ok(results.some(r=>r.defeated&&r.clear),'No completed runs');
};
