// Q=2 LOOK=noir node test/rebirth.cjs ../light webgpu test test/gantry.cjs
// Fire at the lens, a grazing miss, and the opening escort. Check the
// actor and physical shell can leave the spot while the receiver holds.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,G=n.GAME,P=n.PLAYER,B=n.BOW,S=n.GANTRY,I=n.INPUT,L=n.SETTINGS;
    const quality=L.quality,look=L.look,thunk=n.AUD.thunk,rnd=Math.random,keys=I.keys,mouse=I.mouseDown;
    const flights=[],aims=[],swaps=[],sounds=[];
    function setup(site,recurve=false){
      I.keys={};I.mouseDown=false;
      let seed=4578;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      n.play();resetScene(site);B.recurve=recurve;
      Object.assign(G,{playT:0,time:12});
      n.DREAD.next=999;n.DREAD.on=false;
      if(S.signal||S.trip)throw Error('light survived restart');
    }
    const spots=()=>n.scene.children.filter(o=>o.isSpotLight);
    try{
      n.noLoop(true);
      n.AUD.thunk=(_,kind)=>sounds.push(kind);
      for(const recurve of [false,true])for(const hz of [30,60,144])for(const miss of [false,true]){
        setup([S.x,-3.35,0,.72],recurve);
        const speed=recurve?85.28:104;
        const dx=P.x-S.x-(miss?1.56:0),dz=P.z-S.z,d=Math.hypot(dx,dz);
        const h=S.y-P.y-P.eyeH+P.sink;
        let a=Math.atan2(h,d);
        for(let i=0;i<4;i++){
          const dt=(d-.4*Math.cos(a)-.04*Math.sin(a))/(speed*Math.cos(a));
          a=Math.atan2(h+.04/Math.cos(a)+4.905*dt*dt,d);
        }
        n.pose({yaw:Math.atan2(dx,dz)-P.swayX,pitch:a-P.swayY});
        const ammo=P.ammo[0],before=sounds.length;
        n.bow('drawing',1,0);
        n.fireArrow(n.bowRelease());
        const arrow=n.PROJ.at(-1);
        for(let k=0;k<hz*.53&&!arrow.stuck;k++)n.step(1/hz);
        const row={recurve,hz,miss,hit:!!S.trip,strike:arrow.age,contact:arrow.contact,kind:sounds[before],shots:G.shots,hits:G.hits};
        flights.push(row);
        if(!S.trip||!arrow.drop)continue;
        const fall=arrow.drop;
        row.flight=fall.flight;row.first=[fall.x,fall.y,fall.z];
        for(let k=0;k<hz*.28;k++)n.step(1/hz);
        n.renderOnce();row.off=S.lens.value.w;
        n.pose({x:fall.tx,y:0,z:fall.tz});n.step(1/hz);
        row.early=arrow.tok.done;
        for(let k=0;k<hz*2.48;k++)n.step(1/hz);
        row.picked=arrow.tok.done&&P.ammo[0]===ammo&&!n.PROJ.includes(arrow);
        row.last=[arrow.x,arrow.y,arrow.z];
        G.playT=S.trip.time+13.1;n.renderOnce();row.restored=S.lens.value.w;
      }
      for(const recurve of [false,true]){
        setup([0,14,0,.02],recurve);
        n.navUpdate(0,14);
        G.wave=0;G.startWave();G.spawnT=0;n.step(1/60);
        const {cover}=n.ZOMBIES.find(z=>z.escort).escort;
        G.spawnT=999;
        let seen=-1,acquired=-1,swing=0,last=null,drift=0;
        for(let k=0;k<508;k++){
          if(G.shots<2&&B.state==='ready'){I.mouseDown=true;n.bowStartDraw()}
          const d=Math.hypot(cover.x-P.x,cover.z-P.z);
          if(!cover.dead){
            const [x,y,z]=cover.head,t=d/(recurve?85.28:104);
            const dx=P.x-x-(cover.mvx||0)*t,dz=P.z-z-(cover.mvz||0)*t;
            n.pose({yaw:Math.atan2(dx,dz)-P.swayX,pitch:Math.atan2(y-P.y-P.eyeH+.039+4.88*t*t,Math.hypot(dx,dz))-P.swayY});
            if(B.state==='drawing'&&B.draw===1&&(seen>=0||cover.los&&d<14.8)){
              I.mouseDown=false;n.fireArrow(n.bowRelease());
            }
          }
          n.step(1/60);
          if(!S.signal)continue;
          if(seen<0)seen=k;
          if(k-seen<52||k%11===0)n.renderOnce();
          const q=S.signal,E=S.axis.value,dt=G.playT-q.time;
          if(last)swing=Math.max(swing,Math.hypot(E.x-last.x,E.y-last.y,E.z-last.z));
          last=E.clone();
          const angle=Math.acos(Math.min(1,(E.x*(q.x-S.x)+E.y*(q.y-S.y)+E.z*(q.z-S.z))/Math.hypot(q.x-S.x,q.y-S.y,q.z-S.z)));
          if(acquired<0&&angle<.6*S.angle)acquired=k-seen;
          if(dt>q.turn+.025&&dt<q.hold)drift=Math.max(drift,angle);
          if(dt>=q.hold)break;
        }
        aims.push({recurve,seen,acquired,swing,drift,hits:G.hits,shots:G.shots,dead:cover.dead,hp:cover.hp});
      }
      setup([0,14,0,.02]);
      for(const [key,q,x,hand] of [['noir',1,0,true],['blackout',2,0,true],['noir',2,0,false],['noir',2,72,false],
        ['noir',3,0,true],['photo',3,0,false],['noir',1,0,false],['blackout',1,0,false],['noir',2,0,true]]){
        L.quality=q;
        if(L.look!==key){L.look=key;n.setTheme(key)}
        n.DREAD.on=hand;n.pose({x});
        for(let k=0;k<4;k++)n.renderOnce();
        const lamps=spots(),active=lamps.filter(s=>s.userData.gantry);
        const torch=lamps.some(s=>s.angle===.435&&s.intensity>0);
        swaps.push({key,x,q,hand,torch,count:active.length,peak:S.lens.value.w,shadow:active[0]?.shadow.map?.width,
          focus:lamps.filter(s=>s.shadow.focus!==1).length,ok:!n.GPU.lost&&!n.renderer.backend.gl?.getError()});
      }
      return {flights,aims,swaps};
    }finally{
      I.mouseDown=mouse;I.keys=keys;L.quality=quality;L.look=look;
      n.setTheme(look);n.AUD.thunk=thunk;Math.random=rnd;n.play();resetScene([0,14,0,.02]);n.renderOnce();
    }
  });
  save('gantry',data);
  for(const r of data.flights){
    const note=JSON.stringify(r);
    assert.ok(r.hit!==r.miss&&r.shots===1&&r.hits===0,note);
    if(r.miss)continue;
    assert.ok(r.kind==='metal'&&r.flight>1.8&&r.flight<2.17&&r.first[1]>19,note);
    assert.ok(r.off===0&&r.restored>.99&&!r.early&&r.picked&&r.last[1]<.18,note);
  }
  for(const r of data.aims){
    const note=JSON.stringify(r);
    assert.ok(r.seen>0&&r.acquired>0&&r.acquired<38&&r.drift<.0001&&r.swing<.04,note);
    assert.ok(r.shots===2&&r.hits===2&&r.dead!==r.recurve,note);
  }
  for(const s of data.swaps){
    const note=JSON.stringify(s),lit=s.key==='noir'&&s.x===0;
    assert.ok(s.ok&&s.count===+lit&&s.focus===+lit&&s.torch===s.hand,note);
    assert.ok(lit?s.peak>.99:s.peak===0,note);
    if(lit&&s.q>1)assert.equal(s.shadow,s.q===3?2048:1024,note);
  }
  console.log('Gantry',data.flights.length,'shots, both opening encounters and',data.swaps.length,'light changes');
};
