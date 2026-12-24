// Q=2 node test/rebirth.cjs ../infected-look webgpu test test/infected-look.cjs
// One scan, many people: what each body is given from its seed, what reaches
// the shader, where a wound bleeds in the bind pose and how a hurt body
// carries itself. Rendered only where the uniforms are read back.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,V=n.THREE.Vector3;
    const rows=[],bad=[],check=(ok,caseId,name,info)=>{if(!ok)bad.push({caseId,name,info})};
    const random=Math.random;
    const stand={x:0,z:30,y:0,pitch:-.12,yaw:0,grounded:true,vmIn:0,hp:100,lastHurt:-99,captor:null,dead:false,
      vy:0,vx:0,vz:0,eyeH:1.62,crouch:0,kx:0,kz:0,gore:0};
    function stage(){
      let seed=274279;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      n.noLoop(true);n.play();n.clear();n.DREAD.on=false;
      Object.assign(g,{time:11,playT:8,wave:4,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      n.pose(stand);n.navUpdate(p.x,p.z);n.OBJ.armed=false;n.run(4);n.pose(stand);
    }
    const held=[];
    function body(type,outfit,seed,x=0,metres=1.9){
      const z=n.spawnZombie(type,x,30-metres,5);
      Object.assign(z,{outfit,yaw:0,los:true,losT:12,speed:0,seed,atkCd:99,groan:99,lastCallAt:1e9,alertCd:1e9});
      z.home=[x,30-metres];z.hunt.rest=99;z.hunt.time=0;held.push(z);
      return z;
    }
    const tick=(frames=1)=>{for(let i=0;i<frames;i++){n.step(1/60);
      for(const z of held){if(z.state==='dying'||z.dead)continue;z.speed=0;z.atkCd=99;z.x=z.home[0];z.z=z.home[1];z.vx=z.vz=0;z.yaw=0}}};
    const draw=()=>{n.pose(stand);n.renderOnce()};
    const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
    const key=c=>JSON.stringify([c.upper,c.lower,c.light,c.hair,c.flesh]);
    const scans=[['walker','walker'],['walker','walker_dock'],['walker','walker_vendor'],['runner','runner'],
      ['spitter','spitter'],['screamer','screamer'],['climber','climber'],['brute','brute']];

    // 1. What a seed gives each scan, and that the shader receives exactly that.
    for(const [type,outfit] of scans){
      stage();held.length=0;
      const z=body(type,outfit,.4083);tick(3);draw();
      const r=z.rig,T=n.INFECTED_LOOK[outfit],u=r.u,c=z.cast;
      check(r.mz?.name===outfit,outfit,'scan',r.mz?.name);
      check(!!c&&c.name===outfit,outfit,'cast made at the first draw',c);
      check(same(u.uDye.value.toArray(),c.upper)&&same(u.uDye2.value.toArray(),c.lower)&&same(u.uShirt.value.toArray(),c.light)
        &&same(u.uFlesh.value.toArray(),c.flesh)&&same(u.uHair.value.toArray(),c.hair),outfit,'tints reach the shader');
      check(u.uGarb.value.x===c.waist&&Math.abs(u.uGarb.value.y-c.old)<1e-6&&Math.abs(u.uGarb.value.z-c.feeder)<1e-6,outfit,'marks reach the shader',u.uGarb.value.toArray());
      for(let i=0;i<3;i++)check(Math.abs(u.uStainR.value.getComponent(i)-(c.stains[i]?.radius||0))<1e-6
        &&(!c.stains[i]||same(u.uMarks.value[i].toArray(),c.stains[i].at)),outfit,'old blood '+i);
      const box=new n.THREE.Box3().setFromBufferAttribute(r.mesh.geometry.attributes.position).expandByScalar(.05);
      const seen=new Set(),used={upper:new Set(),lower:new Set(),light:new Set(),hair:new Set(),flesh:new Set()};
      let marked=0,fed=0,stains=0,dim=9,stray=0,wide=0,suits=0;
      const people=400;
      for(let i=0;i<people;i++){
        const seed=(i*.61803398875+.0137)%1*100,a=n.infectedLook({seed},r),again=n.infectedLook({seed},r);
        check(key(a)===key(again)&&a.old===again.old&&a.feeder===again.feeder&&a.stains.length===again.stains.length,outfit,'a seed is one person',seed);
        seen.add(key(a));
        for(const k in used)used[k].add(JSON.stringify(a[k]));
        for(const k of ['upper','lower','light','hair','flesh'])for(const v of a[k])if(!(v>=.4&&v<=3.5))wide++;
        dim=Math.min(dim,.299*a.flesh[0]+.587*a.flesh[1]+.114*a.flesh[2]);
        if(a.old>0)marked++;if(a.feeder>0)fed++;stains+=a.stains.length;
        if(a.stains.length>3||a.old>1||a.feeder>1||a.old>0!==a.stains.length>0)stray++;
        for(const s of a.stains)if(!box.containsPoint(new V(...s.at))||!(s.radius>.08&&s.radius<.3))stray++;
        if(same(a.upper,a.lower))suits++;
      }
      const plain=T.marks===0;
      check(!wide,outfit,'multipliers stay in range',wide);
      check(!stray,outfit,'old blood stays on the body',stray);
      // A dark face is a lost target at night: no complexion takes more than half the light.
      check(dim>=.5,outfit,'complexions stay readable',dim);
      for(const k of ['upper','lower','light','hair','complexion']){
        const count=used[k==='complexion'?'flesh':k].size,offered=T[k]?new Set(T[k].map(e=>JSON.stringify(e[1]))).size:1;
        // The lower garment also takes the upper one's cloth when the two match.
        check(k==='lower'?count>=offered:count===offered,outfit,'every '+k+' is worn',[count,offered]);
      }
      if(plain){
        check(seen.size===1&&!marked&&!fed,outfit,'armoured breeds stay as scanned',[seen.size,marked,fed]);
      }else{
        check(marked>people*.65&&marked<people*.9,outfit,'most carry old blood',marked);
        check(Math.abs(fed/people-(T.feeder||0))<.08,outfit,'feeders',[fed/people,T.feeder]);
        if(T.upper)check(seen.size>people*.25,outfit,'a street of different people',seen.size);
      }
      rows.push({outfit,people:seen.size,marked,fed,stains,suits,dimmest:+dim.toFixed(3),waist:c.waist});
    }

    // 2. A crowd of different people is still one program.
    stage();held.length=0;
    body('walker','walker',.137,-1.6,4);tick(3);draw();draw();
    const programs=()=>n.renderer._pipelines?.programs?.fragment?.size??-1,first=programs();
    for(let i=0;i<10;i++)body(i%3?'walker':'runner',i%3===1?'walker_dock':i%3===2?'walker_vendor':'runner',.21+i*.173,-1.5+i*.33,4+i%3);
    tick(3);draw();draw();
    const crowd=new Set(held.map(z=>key(z.cast))).size;
    check(first>0,'crowd','program count readable',first);
    // One more program is the runner's scan appearing for the first time, never one per body.
    check(programs()-first<=1,'crowd','casts do not multiply programs',[first,programs()]);
    check(crowd>=8,'crowd','different people',crowd);
    rows.push({case:'crowd',bodies:held.length,people:crowd,programs:[first,programs()]});

    // 3. A wound in the bind pose: on the skin, running downhill, growing, drying, stopping with the body.
    const fire=(pitch,yaw)=>{n.pose({pitch,yaw});n.bow('drawing',1,0);n.fire(0,n.bowRelease());tick(14)};
    const marks=z=>{draw();return z.rig.u.uMarks.value.slice(12).map(v=>v.toArray())};
    for(const [type,outfit] of [['walker','walker'],['runner','runner'],['walker','walker_vendor']]){
      stage();held.length=0;
      const z=body(type,outfit,.4083);z.hp=z.maxHp=1e5;tick(20);
      fire(-.03,-.02);fire(-.2,.03);
      const P=z.rig.mesh.geometry.attributes.position,v=new V();
      check(z.cuts?.length===2,outfit,'two wounds',z.cuts?.length);
      for(const w of z.cuts||[]){
        const b=w.bind;
        check(!!b,outfit,'bound to the scan',w.part);
        if(!b)continue;
        let near=9;for(let i=0;i<P.count;i++)near=Math.min(near,v.fromBufferAttribute(P,i).distanceTo(new V(...b.at)));
        const run=new V(...b.run),side=new V(...b.side),out=new V().crossVectors(side,run);
        check(near<.06,outfit,'on the skin',near);
        check(Math.abs(run.length()-1)<1e-4&&Math.abs(side.length()-1)<1e-3&&Math.abs(run.dot(side))<1e-4,outfit,'frame',[run.length(),side.length()]);
        // Upright and hit from the front: blood runs down the body, and the entry faces the archer.
        check(run.y<-.5,outfit,'runs downhill',b.run);
        check(out.z>.2,outfit,'entry faces forward',out.toArray());
        check(b.slope>.5&&b.slope<=1.0001,outfit,'slope',b.slope);
      }
      const early=marks(z);tick(330);
      const later=marks(z);tick(1500);
      const dry=marks(z);tick(600);
      const old=marks(z);
      for(let i=0;i<2;i++){
        check(early[i][0]>0&&later[i][0]>early[i][0]*1.5&&later[i][0]<.6,outfit,'the run lengthens',[early[i][0],later[i][0]]);
        check(later[i][1]>early[i][1]&&later[i][1]<.22,outfit,'the soak spreads',[early[i][1],later[i][1]]);
        check(early[i][2]===1&&later[i][2]<1&&later[i][2]>.7&&dry[i][2]===0,outfit,'it dries',[early[i][2],later[i][2],dry[i][2]]);
        check(dry[i][0]>=later[i][0]&&dry[i][0]<later[i][0]*1.3&&dry[i].every((x,j)=>Math.abs(x-old[i][j])<.002),outfit,'and then holds',[later[i],dry[i],old[i]]);
      }
      check(early[2].every(x=>x===0),outfit,'no third wound',early[2]);
      rows.push({case:'wound',outfit,media:z.cuts.map(w=>w.medium),early:early.slice(0,2).map(k=>k.map(x=>+x.toFixed(3))),
        later:later.slice(0,2).map(k=>k.map(x=>+x.toFixed(3)))});
    }
    // Armour chips. It does not bleed.
    stage();held.length=0;
    {
      const z=body('brute','brute',.137,0,3.2);z.hp=z.maxHp=1e5;tick(20);
      n.pose({pitch:.0,yaw:0});fire(-.1,-.03);tick(120);
      const k=marks(z);
      check(z.cuts?.length>0&&z.cuts.every(w=>w.medium==='plate'),'plate','hit the plate',z.cuts?.map(w=>w.medium));
      check(k.every(m=>m[0]===0&&m[1]===0),'plate','no blood from armour',k);
      rows.push({case:'plate',cuts:z.cuts?.length||0});
    }
    // Once the body is down, down is no longer down: the run stops where it was.
    stage();held.length=0;
    {
      const z=body('walker','walker',.6796);z.hp=z.maxHp=1e5;tick(20);
      fire(-.2,.03);tick(20);
      const before=marks(z)[0][0];
      z.hp=1;fire(-.2,-.03);tick(50);
      const fell=z.state==='dying'||z.dead,index=z.cuts.length-2,down=marks(z)[index][0];tick(420);
      const rest=z.rig?marks(z)[index][0]:down;
      check(fell,'fallen','killed',z.state);
      check(down>before&&Math.abs(rest-down)<.02,'fallen','the run stops with the body',[before,down,rest]);
      rows.push({case:'fallen',state:z.state,run:[before,down,rest].map(x=>+x.toFixed(3))});
    }

    // 4. Hurt: nothing for a graze, everything near the end, and it shows in how the body is carried.
    stage();held.length=0;
    {
      const level=lost=>{const z={hp:100*(1-lost),maxHp:100,hurt:0};for(let i=0;i<600;i++)n.infectedHurt(z,1/60);return z.hurt};
      const curve=[0,.2,.4,.6,.8,.95].map(level);
      check(curve[0]===0&&curve[1]===0,'hurt','a graze shows nothing',curve);
      check(curve.every((v,i)=>!i||v>=curve[i-1])&&curve[3]>.3&&curve[3]<.7&&curve[5]>.99,'hurt','rises to the end',curve);
      const slow={hp:5,maxHp:100,hurt:0};n.infectedHurt(slow,.1);
      check(slow.hurt>.1&&slow.hurt<.4,'hurt','settles over a moment',slow.hurt);
      const well=body('walker','walker',.137,-.6,3),weak=body('walker','walker',.137,.6,3);
      for(const z of [well,weak])z.pose={hunch:.25,tilt:.2,drop:.1,twist:.09,armL:0,armR:0,outL:.1,outR:.1,elL:.1,elR:.1,swayF:.5};
      weak.side=well.side;weak.scale=well.scale;weak.gait=well.gait;weak.hurt=1;weak.hp=weak.maxHp*.08;well.hp=well.maxHp;
      tick(40);draw();
      const drop=well.head[1]-weak.head[1],forward=weak.head[2]-well.head[2];
      check(drop>.04&&drop<.4,'hurt','the head hangs',drop);
      check(forward>.03,'hurt','it folds forward',forward);
      check(weak.rig.u.uGarb.value.z>=.99&&well.rig.u.uGarb.value.z===well.cast.feeder,'hurt','blood at the mouth near the end',
        [weak.rig.u.uGarb.value.z,well.rig.u.uGarb.value.z]);
      const masked=body('brute','brute',.137,2.6,4);masked.hurt=1;tick(3);draw();
      check(masked.rig.u.uGarb.value.z===0,'hurt','nothing through a mask',masked.rig.u.uGarb.value.z);
      rows.push({case:'hurt',curve:curve.map(v=>+v.toFixed(3)),drop:+drop.toFixed(3),forward:+forward.toFixed(3)});
    }
    Math.random=random;
    return {rows,bad};
  });
  for(const r of result.rows)console.log(JSON.stringify(r));
  console.log(result.bad.slice(0,16));
  save('infected-look',result);
  assert.equal(result.rows.length,15);
  assert.equal(result.bad.length,0);
};
