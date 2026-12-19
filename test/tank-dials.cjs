// Inspect both physical gauge faces on every day tank. No direct hazard
// calls for the arming or cooling shots. The normal release starts flight.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const report=await page.evaluate(()=>{
  const n=NQ,g=n.GAME,p=n.PLAYER,tanks=n.WORLD.tanks;
  const errors=[],shots=[],samples=[],hints=[];
  let tests=0;
  const check=(yes,what,...more)=>{tests++;if(!yes)errors.push([what,...more])};
  // Navigation cells reachable from the haul road. In particular, shooting
  // straight along D-210's back axis puts the archer inside a container.
  const lanes=[
    [118.25,107.75,116.75,100.25],[124.25,110.75,125.75,101.75],
    [130.25,107.75,133.25,100.25],[163.25,130.25,169.25,124.25],
    [167.75,139.25,164.75,131.75],[173.75,109.25,173.75,100.25],
    [179.75,109.25,182.75,101.75],[214.25,80.75,221.75,76.25],
    [212.75,106.25,218.75,100.25],[191.75,142.25,190.25,134.75],
  ];
  n.play();n.navUpdate(158,116);const connected=new Set(n.NAV.touched);
  const aim=(t,side,d=0,vertical=0)=>{
    const [x,z]=d?[t.x+t.dialX*d*side,t.z+t.dialZ*d*side]:lanes[t.dial].slice(side===1?0:2);
    const dx=x-t.x-t.dialX*side*1.671,dz=z-t.z-t.dialZ*side*1.671;
    const k=Math.atan2(dx,dz),pitch=Math.atan2(.19+vertical,Math.hypot(dx,dz));
    n.pose({x,z,eyeH:1.62,pitch,yaw:k,swayX:0,swayY:0,sink:0,vmIn:1,y:0,vy:0,grounded:true});
  };
  const reset=(t,side,d=0)=>{
    n.play();aim(t,side,d);resetScene([p.x,p.z,p.yaw,0]);
    Object.assign(g,{wave:2,intermission:false,bannerT:0,toSpawn:1,spawnT:1e4,hits:0,onTarget:0,shots:0});
    n.DREAD.on=false;n.DREAD.next=1e6;n.WX.flash=0;
    aim(t,side,d);
  };
  const fire=(type=0,power=1,ticks=5)=>{
    p.ammo[type]=9;n.bow('drawing',power,type);
    n.fire(type,n.bowRelease());
    const a=n.PROJ.at(-1);n.run(ticks);
    return a;
  };
  function read(){
    const ctx=document.querySelector('#hud2d').getContext('2d');
    const lines=[],orig=ctx.fillText;
    try{
      ctx.fillText=function(txt,...args){lines.push(txt);return orig.call(this,txt,...args)};
      n.renderOnce();
    }finally{ctx.fillText=orig}
    return lines.filter(v=>/9 m|TO CLEAR|CRYO TO STOP|COOLING/.test(v));
  }
  check(tanks.length===10,'expected ten tanks');
  for(const [id,t]of tanks.entries()){
    const c=t.circle;
    check(t.dial===id&&c.dial===id,'stable id',id);
    for(const side of [1,-1]){
      reset(t,side);
      const lane=[p.x,p.z];
      check(connected.has(n.navIdx(...lane)),'firing lane reachable',id,side);
      const arrow=fire();
      check(Math.hypot(p.x-lane[0],p.z-lane[1])<.02,'archer fits',id,side);
      shots.push({id,side,position:[arrow.x,arrow.y,arrow.z],fuse:t.fuse});
      check(arrow.stuck&&arrow.tank===id&&arrow.tok?.proj===arrow,'mounted shaft',id,side,arrow.tank);
      check(t.cook?.life===2.8&&t.fuse>2.67&&t.fuse<2.8,'countdown',id,side,t.fuse);
      check(g.onTarget===1,'trigger credit',id,side,g.onTarget);
      const before=t.fuse;
      aim(t,side);fire();
      check(t.fuse<before&&g.onTarget===1,'cannot extend or farm credit',id,side,t.fuse);
      aim(t,side);fire(4);
      check(t.cooled>4&&t.fuse===0&&t.cook===null,'cryo interrupts',id,side,t.fuse);
      aim(t,side);fire(3);
      check(!t.fuse,'cold latch',id,side);
      reset(t,side);
      const tap=fire(0,.55);
      check(tap.stuck&&tap.tank===id&&!t.fuse,'partial draw',id,side);
      aim(t,side,0,.429);fire();
      check(!t.fuse,'shell miss',id,side);
      aim(t,side);fire(3);
      check(t.fuse>2.66,'piercer',id,side,t.fuse);
    }
  }
  const t=tanks[7],id=t.dial;
  for(const hz of [20,30,60,120]){
    reset(t,1,5.4);
    const top=()=>n.contactSurface(t.x,4.56,t.z,[0,-1,0],.27);
    check(top()?.dial===id,'intact top contacts',hz);
    aim(t,1,5.4,.546);const struck=fire();
    const marks=()=>n.CONTACTS.marks.filter(m=>m.dial===id);
    check(marks().length>=1,'scar on tank',hz,struck.contact?.kind);
    aim(t,1,5.4);const a=fire(0,1,0);
    let time=0;
    n.pose({yaw:t.yaw+Math.PI});
    while(t.alive&&time<3.3){n.step(1/hz);time+=1/hz}
    const hit=n.contactSurface(t.x,1.61,t.z,[0,-1,0],.15);
    samples.push({hz,time,number:t.scrap?.length,hit:hit?.kind,damage:100-p.hp});
    check(Math.abs(time-(2.8+3.33/104))<=1/hz+.001,'detonation time',hz,time);
    check(!t.alive&&p.hp<100&&t.circle.h===1.6,'blast and lower cover',hz,p.hp,t.circle.h);
    check(!n.PROJ.includes(a)&&!n.PROJ.includes(struck)&&!a.tok.proj,'arrows gone',hz);
    check(!top()&&hit?.kind==='wreck'&&marks().length===0,'no floating contacts',hz,top()?.kind,hit?.kind,marks().length);
    check(t.scrap?.length>=2&&t.scrap.every(q=>q.landing>0&&q.landing<2),'metal edges',hz,t.scrap?.length);
    n.run(9);
    t.burnT=0;g.wave=t.deadWave+4;n.HAZ.tick=0;n.pose({x:0,z:24});n.step(1/60);
    check(t.alive&&!t.scrap&&t.circle.h===t.h&&top()?.dial===id,'respawn after leaving',hz);
  }
  n.HUDVIS.on=true;n.DBG.noVM=true;n.SETTINGS.readout='full';
  reset(t,1,6.3);n.bow('drawing',1,0);hints.push(read());
  fire();n.pose({yaw:t.yaw+Math.PI});hints.push(read());
  aim(t,1,6.3);fire(4);n.bow('drawing',1,0);hints.push(read());
  check(hints[0].some(q=>q.includes('TRIP GAUGE')),'aimed hint',hints[0]);
  check(hints[1].some(q=>q.includes('TO CLEAR')),'offscreen danger',hints[1]);
  check(hints[2].some(q=>q.includes('COOLING')),'cooling hint',hints[2]);
  reset(t,1,6.3);fire();
  Object.assign(tanks[8],{fuse:.1,cook:{life:2.8}});
  check(read().some(q=>q.includes('TO CLEAR')),'slower blast in range takes priority');
  n.play();check(tanks.every(t=>t.alive&&!t.scrap&&!t.fuse&&!t.cooled),'retry');
  return {tests,shots,samples,hints,errors};
 });
 save('tank-dials',report);
 console.log(report.tests,'tank checks',report.errors.length,'failures',report.errors.slice(0,8),report.samples);
 assert.equal(report.errors.length,0);
};
