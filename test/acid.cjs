// node test/rebirth.cjs ../lob webgpu test test/acid.cjs
// Real combat steps. Only the cover fixtures temporarily replace scenery.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const rows=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,i=n.INPUT;
    const old={keys:i.keys,mouse:i.mouseDown,rng:Math.random,ammo:p.ammo[0],recurve:n.BOW.recurve,drawTime:p.drawTime};
    function run(action,hz){
      let seed=17593,shot,aim,when,mouth,error,arrival,travel,dist,arrow,power;
      const roof={x0:-2,x1:2,z0:22,z1:29,y0:action==='tight'?1.467:1.833,y1:3.5};
      const wall={x0:-3,x1:3,z0:25,z1:25.07,y0:0,y1:4};
      n.clear();i.keys={};i.mouseDown=false;i.dx=i.dy=0;
      n.bow('ready',0,0);
      Object.assign(g,{time:12,playT:3,wave:7,intermission:true,bannerT:0,interT:1e5,
        state:'playing',toSpawn:0,breach:null,finishPursuit:false});
      n.pose({x:0,y:0,z:30,eyeH:1.62,yaw:0,pitch:0,captor:null,hp:100,dead:false,
        stam:p.stamMax,winded:false,stamT:0,lastHurt:-99,vx:0,vy:0,vz:0,grounded:true,crouch:0});
      p.ammo[0]=10;n.navUpdate(0,30);
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      const z=n.spawnZombie('spitter',0,20,7);
      Object.assign(z,{yaw:0,los:true,losT:0,sleep:0,spitCd:0});
      const intercept=action==='cut'||action==='near'||action==='recurve';
      n.BOW.recurve=action==='recurve';
      p.drawTime=n.BOW.recurve?.5168:.68;
      if(intercept){i.mouseDown=true;n.bowStartDraw()}
      let fixture=false,heading=0;
      function cover(b){n.WORLD.boxes.push(b);fixture=true;n.buildWorldSpatialIndex()}
      const hits=g.hits;
      try{
        if(action==='roof'||action==='tight')cover(roof);
        for(let j=1;j<=2*hz;j++){
          if(action==='dodge'&&j/hz>.23)i.keys.KeyD=true;
          if(action==='cover'&&!fixture&&j/hz>.64)cover(wall);
          if(shot&&shot.t>=.327&&!arrow&&intercept){
            const a=shot;
            const t=(p.z-.4-a.z)/((n.BOW.recurve?85.28:104)+a.vz);
            const x=a.x+a.vx*t+(action==='near'?.28:0),y=a.y+a.vy*t-p.eyeH+.04,d=p.z-a.z-a.vz*t;
            p.swayX=p.swayY=0;p.yaw=-Math.atan2(x,d);p.pitch=Math.atan2(y,Math.hypot(x,d));
            i.mouseDown=false;power=n.bowRelease();n.fireArrow(power);arrow=n.PROJ.at(-1);
          }
          n.step(1/hz);
          if(j===1)aim=z.spitAim;
          if(z.spitAim&&!z.hitDone)heading=Math.max(heading,Math.abs(z.yaw));
          if(!shot&&n.ZPROJ.length){
            shot=n.ZPROJ[0];when=j/hz-shot.t;
            mouth=n.acidMouth(z);
            const a=shot,t=a.t;
            error=Math.hypot(mouth[0]-a.x+a.vx*t,mouth[1]-a.y+a.vy*t+4.75*t*t,mouth[2]-a.z+a.vz*t);
            const dt=(30-a.z)/a.vz;
            arrival=Math.hypot(a.x+a.vx*dt,a.y+(a.vy-4.75*dt)*dt-1.1);
          }
          if(shot?.hit&&!dist){
            dist=30-shot.z;
            if(arrow)travel=arrow.vz;
          }
        }
        return {action,hz,when,aim,error,arrival,heading,hp:p.hp,impact:shot?.hit,
          x:z.x,z:z.z,dist,travel,power,hits:g.hits-hits,live:n.ZPROJ.length};
      }finally{
        if(fixture){n.WORLD.boxes.pop();n.buildWorldSpatialIndex()}
      }
    }
    try{
      const result=[];
      for(const hz of [30,60,144])for(const action of ['direct','roof','dodge','cover','cut','recurve','near','tight'])
        result.push(run(action,hz));
      return result;
    }finally{
      i.keys=old.keys;i.mouseDown=old.mouse;p.drawTime=old.drawTime;n.BOW.recurve=old.recurve;
      p.ammo[0]=old.ammo;Math.random=old.rng;n.clear();
    }
  });
  save('acid',rows);
  for(const r of rows){
    const note=r.action+' @ '+r.hz;
    if(r.action==='tight'){
      assert.ok(!r.aim&&r.hp===100&&Math.hypot(r.x,20-r.z)>.48,note+' should change firing position');
      continue;
    }
    assert.ok(r.error<.001&&r.arrival<.001,note+' trajectory');
    assert.ok(Math.abs(r.when-.55)<.001,note+' warning time');
    assert.equal(r.live,0,note);
    const direct=['direct','near','roof'].includes(r.action);
    assert.equal(r.hp<100,direct,note);
    if(direct)assert.equal(r.impact,'player',note);
    if(r.action==='cover')assert.ok(r.impact==='wall'&&Math.abs(r.dist-5)<.001,note);
    if(r.action==='dodge')assert.ok(r.heading<.02&&r.aim.x===0,note);
    if(r.action==='roof')assert.ok(r.aim.speed>13,note);
    if(r.action==='cut'||r.action==='recurve'){
      assert.equal(r.power,1,note);
      assert.ok(r.impact==='cut'&&r.travel<(r.action==='cut'?-97:-80)&&r.hits===0,note);
    }
  }
  console.log(rows.length,'acid flights checked');
};
