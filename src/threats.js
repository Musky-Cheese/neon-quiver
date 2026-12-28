// The HRTF cue and the wind-up use the same animation clock. No lead,
// prediction of player input, or retargeting after a commitment.
function attackSource(z,kind=z.moveName){
  const name=z.alpha||(z.crawl?'Crawler':z.type[0].toUpperCase()+z.type.slice(1));
  const move={rake:'swipe',maul:'maul',snare:'grab',hook:'hook',drive:'charge',bite:'bite',
    tackle:'tackle',heave:'lift',throw:'throw',clutch:'ankle grab'};
  return name+' '+(move[kind]||'strike');
}
function defeatClue(cause=''){
  if(cause.endsWith('charge'))return 'Wait for the runner to commit, then sidestep and shoot during recovery.';
  if(cause.endsWith('maul'))return 'Step away when the brute lifts both hands. Aim at the legs to slow it down.';
  if(cause.endsWith('tackle'))return 'Do not back away from a runner in a straight line. Sidestep the dive, or jump over it.';
  if(cause.endsWith('lift')||cause.endsWith('throw'))return 'Step away when the brute opens both arms low. Once lifted, put an arrow in it before it throws.';
  if(cause.endsWith('ankle grab'))return 'Check the ground for crawlers. A jump kicks the hands off before the bite.';
  if(cause.endsWith('grab'))return 'Back away when both arms rise. A jump can break a grab.';
  if(cause.endsWith('bite'))return 'Jump as soon as its hands close on you, or put an arrow in it before the head comes in.';
  if(cause.endsWith('hook'))return 'Check the ground for crawlers. Jump over the low sweep.';
  switch(cause){
    case 'Spitter acid':return 'Sidestep when the Spitter leans back, or shoot the acid out of the air.';
    case 'Climber pounce':return 'Listen for the shriek above you. Step sideways when the climber jumps.';
    case 'Warden slam':return 'Jump when the ring turns gold or move behind solid cover.';
    case 'Warden blast':return 'Leave the orange ring or take cover before the core bursts.';
    case 'Hard landing':return 'Hold Q to check the drop before committing to a grapple.';
    case 'Fuel tank':return 'Put more distance between yourself and the tank before you detonate it.';
    case 'Volatile infected':return 'During a volatile wave, finish enemies from a distance.';
    case 'Hive rupture':return 'Back away before putting the last arrow into the nest.';
    case 'Blast arrow':return 'Keep blast arrows for targets further down the street.';
    default:return 'Watch the raised shoulder and dodge sideways as the swing starts.';
  }
}
// Restrained edge cues for committed attacks from outside the field of
// view. Red remains reserved for hits. The clean HUD keeps audio only.
function warnOffscreen(hx,cx,cy,W,H){
  const p=PLAYER,cyaw=Math.cos(p.yaw),syaw=Math.sin(p.yaw);
  const radius=Math.min(clamp(.25*H,98,284),cx,W-cx,cy,H-cy)-16;
  let saved=false;
  for(const z of ZOMBIES){
    if(z.dead)continue;
    const slam=z.state==='slam'&&!z.hitDone,spit=z.type==='spitter'&&z.state==='attack'&&!z.hitDone;
    const perch=z.climbState==='perch',dive=z.climbState==='pounce'&&!z.pounceHit;
    const escort=z.warnUntil>GAME.playT&&!z.signal&&z.los&&!z.moveName;
    if(!escort&&!slam&&!spit&&!perch&&!dive&&(!z.moveName||z.hitDone||z.atkT>.745))continue;
    const dx=z.x-p.x,dz=z.z-p.z;
    const dist=Math.hypot(dx,dz);
    if(!escort&&!slam&&!spit&&!perch&&!dive&&dist>4.25||dist>24)continue;
    const at=toScreen(z.x,z.y+z.scale*(z.crawl?.29:1.21),z.z,W,H);
    if(at&&at[0]>.024*W&&at[0]<.976*W&&at[1]>H*.032&&at[1]<H*.97)continue;
    const u=dx*cyaw-dz*syaw,v=dx*syaw+dz*cyaw;
    const a=Math.atan2(v,u);
    const k=clamp(escort?(z.warnUntil-GAME.playT)*.69:perch?z.perchT/.7:dive?1:z.atkT/(slam?.62:spit?.5:.46),0,1);
    const color=escort?'#ffc570':slam?'#ff8ee6':spit?'#aff56b':'#ffbe78';
    if(!saved){hx.save();hx.translate(cx,cy);saved=true}
    // Local +X points toward the attacker. Keep the tip fixed on that
    // bearing while the wings widen through the wind-up.
    hx.save();hx.rotate(a);hx.globalAlpha=.8+.2*k;
    const r=radius,w=9+4*k;
    hx.lineJoin='round';hx.lineCap='round';hx.beginPath();
    hx.moveTo(r+12,0);hx.lineTo(r-7,-w);hx.lineTo(r-3,0);hx.lineTo(r-7,w);hx.closePath();
    hx.lineWidth=4;hx.strokeStyle='#100e19';hx.stroke();
    hx.fillStyle=color;hx.fill();
    if(slam||perch||dive){
      hx.beginPath();hx.moveTo(r-16,-9);hx.lineTo(r-11,0);hx.lineTo(r-16,9);
      hx.lineWidth=6;hx.stroke();hx.lineWidth=2.5;hx.strokeStyle=color;hx.stroke();
    }
    hx.restore();
  }
  if(saved)hx.restore();
}
// Target is chosen at the start of the 992 ms tell. Trace the floor
// once, omitting spokes interrupted by cover or changes in elevation.
function markSlam(z,p){
  const dx=p.x-z.x,dz=p.z-z.z,d=Math.hypot(dx,dz)||1;
  const x=z.x+3.5*dx/d,y=.019,z0=z.z+3.5*dz/d;
  const mark=z.slamMark={x,z:z0,parts:[]};
  for(let i=0;i<44;i++){
    const angle=i*TAU/44,s=Math.sin(angle),c=Math.cos(angle);
    const hit=rayWorld(x,.37,z0,s,0,c,7.52);
    const reach=Math.min(hit===null?7.52:hit-.18,7.49);
    if(reach>1&&groundAt(x+s*reach,z0+c*reach,.49,.18)<.05)
      mark.parts.push({angle,s,c,r:reach,y});
  }
  AUD.loadSlam(PLAYER.at(x,z0,.88));
  return mark;
}
function drawSlamWarning(){
  const b=GAME.boss;
  if(!b||b.dead||b.state!=='slam'||b.hitDone||!b.slamMark)return;
  const target=b.slamMark,t=b.atkT/.62;
  // Gold begins 502 ms before impact, allowing a reaction and the
  // 204 ms needed to clear the shock front with an ordinary jump.
  const cue=zEase(t,.47,.51)*(1-zEase(t,.747,.806));
  const k=smooth(t),radius=7.47-6.93*k,c=[.54,.054+.31*cue,.136],
    e=[1.42+k*2.6+cue*2,.13+.22*k+cue*2.41,.73+k*.17-.768*cue];
  for(const q of target.parts){
    if(q.r>7.42)drawItem(MESH.box,M4.trs(poolM(),target.x+q.s*q.r,q.y,target.z+q.c*q.r,0,q.angle,0,.456,.013,.043),c,e);
    if(q.r>=radius)drawItem(MESH.box,M4.trs(poolM(),target.x+q.s*radius,q.y+.003,target.z+q.c*radius,0,q.angle,0,.091*radius,.014,.067+.046*cue),c,e);
  }
}

// Release the Warden's core at its actual death location. The red edge
// marks the player's 3.2 m damage radius. Infected still take the wider
// six-metre blast. Keep the loot out of danger until the fuse burns out.
const BREACH_TIME=1.55, BREACH_EDGE=3.2, BREACH_BEATS=[0,.56,1,1.22,1.41];
function exposeCore(b){
  const distance=Math.hypot(PLAYER.x-b.x,PLAYER.z-b.z);
  b.unsafe=distance<BREACH_EDGE&&pressureHit(b.x,b.y+.96,b.z,PLAYER);
  b.title=b.unsafe?'MOVE OUT':'WARDEN DOWN';
  b.color=b.unsafe?'#ff9860':'#ffd23a';
  const left=(Math.ceil(Math.max(.01,BREACH_TIME-b.t)*10)/10).toFixed(1);
  b.sub='CORE BLAST IN '+left+' s  ·  '+(b.unsafe?'LEAVE THE RING':'+'+b.points);
}
function armCore(z,points){
  const y=groundAt(z.x,z.z,z.y,.18);
  const b=GAME.breach={x:z.x,z:z.z,y,points,t:0,parts:[],beat:0};
  for(let i=0;i<48;i++){
    const angle=i*TAU/48,s=Math.sin(angle),c=Math.cos(angle);
    const reach=rayWorld(b.x,y+.96,b.z,s,0,c,BREACH_EDGE+.17);
    const r=reach===null?BREACH_EDGE:Math.min(BREACH_EDGE,reach-.12);
    if(r>.36){
      const floor=groundAt(b.x+s*r,b.z+c*r,y,.09);
      if(Math.abs(floor-y)<.34)b.parts.push({angle,s,c,r,y:floor+.025});
    }
  }
  exposeCore(b);
  shake(.46);
}
function stepCore(dt){
  const b=GAME.breach;
  b.t+=dt;
  if(b.t>=BREACH_TIME){
    GAME.breach=null;
    explode(b.x,b.y+.96,b.z,6,true,'Warden blast');
    if(GAME.state!=='playing')return;
    // Use the same traced spokes to keep the reward on this side of a wall.
    const spokes=b.parts.filter(q=>q.r>1.04);
    const phase=Math.random();
    for(let k=0;k<6;k++){
      const q=spokes[Math.floor((k+phase)*spokes.length/6)];
      const r=q?Math.min(q.r-.3,rand(1.74,2.92)):0;
      dropPickup(b.x+(q?.s||0)*r,b.z+(q?.c||0)*r,k%3===2?'health':'ammo',false,b.y);
    }
    GAME.showBanner('WARDEN DOWN','+'+b.points,'#ffd23a');
    return;
  }
  if(b.t>=BREACH_BEATS[b.beat]){
    const n=b.beat++;
    AUD.corePulse(PLAYER.at(b.x,b.z,b.y+.96),n);
    flashLight(b.x,b.y+.91,b.z,[2.65,.51,.126],6+n*.46,.33);
  }
  exposeCore(b);
}
function drawCoreWarning(){
  const b=GAME.breach;
  if(!b)return;
  const k=clamp(b.t/BREACH_TIME,0,1);
  const hot=[2.75+2.28*k,.38+.65*k,.082],c=[.81,.216,.093];
  const r=.25+(BREACH_EDGE-.25)*k;
  for(const q of b.parts){
    if(q.r>=BREACH_EDGE)
      drawItem(MESH.box,M4.trs(poolM(),b.x+q.s*q.r,q.y,b.z+q.c*q.r,0,q.angle,0,.316,.012,.061),c,hot);
    if(q.r>=r){
      drawItem(MESH.box,M4.trs(poolM(),b.x+q.s*r,b.y+.031,b.z+q.c*r,0,q.angle,0,.089*r,.026,.072),c,hot);
    }
  }
}
