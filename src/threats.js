// The HRTF cue and the wind-up use the same animation clock. No lead,
// prediction of player input, or retargeting after a commitment.
function attackSource(z){
  const name=z.alpha||(z.crawl?'Crawler':z.type[0].toUpperCase()+z.type.slice(1));
  const move={rake:'swipe',maul:'maul',snare:'grab',hook:'hook',drive:'charge'};
  return name+' '+(move[z.moveName]||'strike');
}
function defeatClue(cause=''){
  if(cause.endsWith('charge'))return 'Wait for the runner to commit, then sidestep and shoot during recovery.';
  if(cause.endsWith('maul'))return 'Step away when the brute lifts both hands. Aim at the legs to slow it down.';
  if(cause.endsWith('grab'))return 'Back away when both arms rise. A jump can break a grab.';
  if(cause.endsWith('hook'))return 'Check the ground for crawlers. Jump over the low sweep.';
  switch(cause){
    case 'Spitter acid':return 'Move sideways as the spitter winds up. The acid lands where you were.';
    case 'Climber pounce':return 'Listen for the shriek above you. Step sideways when the climber jumps.';
    case 'Warden slam':return 'Jump when the ring turns gold or move behind solid cover.';
    case 'Warden blast':return 'Leave space around the Warden before the final shot.';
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
  const p=PLAYER,cyaw=Math.cos(p.yaw),syaw=Math.sin(p.yaw),radius=clamp(.222*H,83,236);
  let saved=false;
  for(const z of ZOMBIES){
    if(z.dead)continue;
    const slam=z.state==='slam'&&!z.hitDone,spit=z.type==='spitter'&&z.state==='attack'&&!z.hitDone;
    const perch=z.climbState==='perch',dive=z.climbState==='pounce'&&!z.pounceHit;
    if(!slam&&!spit&&!perch&&!dive&&(!z.moveName||z.hitDone||z.atkT>.745))continue;
    const dx=z.x-p.x,dz=z.z-p.z;
    const dist=Math.hypot(dx,dz);
    if(!slam&&!spit&&!perch&&!dive&&dist>4.25||dist>21)continue;
    const at=toScreen(z.x,z.y+z.scale*(z.crawl?.29:1.21),z.z,W,H);
    if(at&&at[0]>.024*W&&at[0]<.976*W&&at[1]>H*.032&&at[1]<H*.97)continue;
    const u=dx*cyaw-dz*syaw,v=dx*syaw+dz*cyaw;
    const a=Math.atan2(v,u);
    const k=clamp(perch?z.perchT/.7:dive?1:z.atkT/(slam?.62:spit?.5:.46),0,1);
    const color=slam?'#ff8ee6':spit?'#aff56b':'#ffbe78';
    if(!saved){hx.save();hx.translate(cx,cy);saved=true}
    hx.save();hx.rotate(a);hx.globalAlpha=.47+.53*k;
    const r=radius-12*k;
    hx.lineCap='round';hx.beginPath();
    for(const side of [-1,1]){
      hx.moveTo(r-4,side*(1-k)*7);hx.lineTo(r+2,side*(13+(1-k)*7));
    }
    hx.lineWidth=4.75;hx.strokeStyle='#130d12';hx.stroke();
    hx.lineWidth=2.15;hx.strokeStyle=color;hx.stroke();
    if(slam||perch||dive){
      hx.beginPath();hx.moveTo(r+6,0);hx.lineTo(r+12,-11);hx.moveTo(r+6,0);hx.lineTo(r+12,11);hx.stroke();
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
