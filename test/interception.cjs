// node test/rebirth.cjs ../crossing webgpu test test/interception.cjs
// Hold a drawn bow and strafe on the plaza. Change the input after
// commitment to distinguish an interception from an attack that tracks.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,g=n.GAME,p=n.PLAYER,b=n.BOW,i=n.INPUT;
    const old={keys:i.keys,mouse:i.mouseDown,rng:Math.random,d:n.SETTINGS.difficulty};
    const rows=[];
    function chase(hz,side,action,difficulty='standard'){
      const x=-3*side,w=27;
      let seed=1523;
      n.clear();
      n.SETTINGS.difficulty=difficulty;
      i.keys={};i.mouseDown=false;i.dx=i.dy=0;
      Object.assign(g,{time:12,playT:3,wave:3,intermission:true,bannerT:0,interT:1e5,
        state:'playing',toSpawn:0,breach:null,finishPursuit:false});
      n.bow('ready',0,0);
      n.pose({x,y:0,z:w,eyeH:1.62,yaw:0,pitch:0,captor:null,hp:100,dead:false,
        stam:p.stamMax,winded:false,stamT:0,lastHurt:-99,vx:0,vy:0,vz:0,
        grounded:true,sprint:false,crouch:0,slide:0});
      n.navUpdate(x,w);
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      const z=n.spawnZombie('runner',x,w-9.4,3);
      Object.assign(z,{yaw:0,los:true,losT:0,side,sleep:0});
      if(action==='coil')z.hunt.style='coil';
      i.mouseDown=true;
      if(!n.bowStartDraw())throw Error('could not pull');
      let at=0,locked,step,hit=0,lean=0,read=0,release=0,blind=0,peak=0,early=0,angle=0;
      let drift=0,slide=0,attack,first=0,follow=0,confidence=0,flee=0;
      for(let j=1;j<=hz*4;j++){
        const s=at?(j-at)/hz:-1;
        const key=action==='wait'&&!at?0:action==='reverse'&&s>=.05?-side:side;
        i.keys.KeyD=key>0;i.keys.KeyA=key<0;
        if(action==='cover'&&confidence>.9){
          // Move both to opposite sides of a permanent shop wall.
          n.pose({x:-12.9,z:95,vx:0,vz:0});
          Object.assign(z,{x:-3.58,z:95,losT:0});
          n.navUpdate(p.x,p.z);
          n.step(1/hz);
          blind=!z.los&&!z.intercept?1:-1;
          break;
        }
        const a=z.x,c=z.z;
        n.step(1/hz);
        peak=Math.max(peak,Math.hypot(z.x-a,z.z-c)*hz);
        confidence=z.intercept?.confidence||0;
        const bank=side*(z.hunt.cross||0);
        if(Math.abs(bank)>.02&&!first)first=j/hz;
        lean=Math.max(lean,bank);
        read=Math.max(read,confidence);
        if(z.moveName&&!at){
          at=j;attack=z.moveName;locked=z.yaw;step=z.stepDistance;
          flee=(p.vx*(p.x-z.x)+p.vz*(p.z-z.z))/Math.hypot(p.x-z.x,p.z-z.z);
          angle=side*(locked-Math.atan2(p.x-z.x,p.z-z.z));
        }
        if(at&&z.moveName){
          drift=Math.max(drift,Math.abs(z.yaw-locked),Math.abs(step-z.stepDistance));
          if(j>at)slide=Math.max(slide,Math.abs((z.x-a)*Math.cos(locked)-(z.z-c)*Math.sin(locked))*hz);
          if(z.atkT>.32)follow=Math.max(follow,Math.abs(bank));
        }
        if(p.hp<100&&!hit){hit=j;early=z.atkT}
        if(at&&!z.moveName){release=z.balance;break}
      }
      rows.push({hz,side,action,difficulty,attack,at,hit,step,angle,first,lean,read,blind,peak,flee,
        drift,slide,early,release,follow,style:z.hunt.style});
    }
    try{
      for(const hz of [30,60,120])for(const side of [-1,1]){
        for(const a of ['steady','reverse','wait','cover','coil'])chase(hz,side,a);
        chase(hz,side,'steady','assisted');
        chase(hz,side,'reverse','veteran');
      }
      return rows;
    }finally{
      n.SETTINGS.difficulty=old.d;i.keys=old.keys;i.mouseDown=old.mouse;
      Math.random=old.rng;n.bow('ready',0,0);n.clear();
    }
  });
  save('interception',data);
  for(const r of data){
    const msg=JSON.stringify(r);
    if(r.action==='cover'){assert.equal(r.blind,1,msg);continue}
    // A Runner that is not led across the strafe ends up behind it, where the
    // player is simply leaving: that is a dive at the legs, not the shove,
    // which used to fall short there. It is held to its line the same way.
    const dive=r.attack==='tackle';
    if(dive)assert.ok(r.action==='coil'&&r.flee>2.2,msg);
    else assert.equal(r.attack,'drive',msg);
    // An existing sideways velocity decays for a few ticks after launch.
    // Limit it in m/s and check the actual heading and distance separately.
    assert.ok(r.drift<1e-7&&r.slide<.27&&r.peak<(dive?12:10.8)&&r.follow<.13,msg);
    if(r.action==='wait'||r.action==='coil'||r.difficulty==='assisted'){
      assert.equal(r.lean,0,msg);
      if(r.action==='wait')assert.equal(r.hit,0,msg);
    }else{
      assert.ok(r.angle>.22&&r.read>.95&&r.lean>.64&&r.at/r.hz-r.first>.46,msg);
      if(r.action==='steady')assert.ok(r.hit&&r.early>=.42&&r.early<.76,msg);
      if(r.action==='reverse')assert.ok(!r.hit&&r.release>.3,msg);
    }
  }
  console.log(data.length,'plaza crossings and counters');
};
