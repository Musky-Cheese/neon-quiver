// Sound and combat use the same obstacles, including the current state
// of a breakable shopfront. This scratch pair never interrupts the
// projectile or movement query that caused the sound.
const SOUND_RAY={batches:[[],[]],body:null};
const SOUND_PATH={
  open:{level:1,hz:20000},edge:{level:.83,hz:5140},
  glass:{level:.71,hz:3070},wall:{level:.54,hz:1110}
};
function soundPath(L,x,y,z,d){
  if(!WORLD_INDEX.ready||d<.42||d>65)return SOUND_PATH.open;
  const dx=x-L.x,dy=y-L.y,dz=z-L.z,r=SOUND_RAY;
  // Stop a little short. A knock on this side of a solid wall and a
  // call from behind it should have different high-frequency content.
  const hit=rayWorld(L.x,L.y,L.z,dx,dy,dz,d-.116,r);
  if(hit===null)return SOUND_PATH.open;
  const b=r.body;
  if(b.surface==='glass')return SOUND_PATH.glass;
  if(b.r!=null){
    // The initial report of a shell bursting comes from its centre.
    if((x-b.x)**2+(z-b.z)**2<=b.r*b.r&&y<b.h)return SOUND_PATH.open;
    if(b.r<.39)return SOUND_PATH.edge;
  }
  // Two short lateral probes allow partial sound around corners. A thin
  // post should not hide a warning, even with the player right up to it.
  const k=.295/d,ox=dz*k,oz=-dx*k;
  for(let i=-1;i<=1;i+=2){
    const v=rayWorld(L.x+ox*i,L.y,L.z+oz*i,dx,dy,dz,d-.116,r);
    if(v===null)return SOUND_PATH.edge;
  }
  return SOUND_PATH.wall;
}
function soundCutoff(d,path){
  return Math.min(path.hz,clamp(20000/(1+d/10),1500,20000));
}
function updateVoicePath(v,x,y,z,t){
  if(!v.filter||!v.shade||t<v.nextPath)return;
  const p=AUD.lis,d=Math.hypot(x-p.x,y-p.y,z-p.z),path=soundPath(p,x,y,z,d);
  v.nextPath=t+.094;
  // Limit automation events. Position already follows each syllable.
  const target=Math.round(soundCutoff(d,path)/20)*20;
  paramTarget(v.filter.frequency,target,t,.034);
  paramTarget(v.shade.gain,path.level,t,.028);
}

// Three short, fixed returns. Changing their weights instead of sweeping
// delay time keeps warning cues in tune as the archer turns and strafes.
// These share one bus after the player's effects volume, well before the
// compressor. No new audio nodes are needed per reflection or per voice.
function buildReturns(c,source,output,send){
  const filtered=c.createBiquadFilter();
  filtered.type='lowpass';filtered.frequency.value=4740;filtered.Q.value=.48;
  source.connect(filtered);
  const taps=[.014,.036,.081].map(time=>{
    const d=c.createDelay(.12),g=c.createGain();
    d.delayTime.value=time;g.gain.value=0;
    filtered.connect(d);d.connect(g);g.connect(output);
    return g.gain;
  });
  return {taps,send:send.gain,next:0,weights:[0,0,0]};
}
function localReturns(aud){
  const R=aud.returns;
  if(!R||!WORLD_INDEX.ready)return;
  const time=aud.now();
  if(time<R.next)return;
  R.next=time+.105;
  const p=aud.lis,play=GAME.state==='playing'&&aud.vol.sfx>0&&aud.vol.master>0;
  const w=R.weights;
  w[0]=w[1]=w[2]=0;
  // Axis pairs sample stable, world-aligned distances, independent of
  // where the crosshair is pointing. A missing wall contributes nothing.
  if(play)for(let i=0;i<5;i++){
    const top=i===4;
    const d=rayWorld(p.x,p.y,p.z,i===0?1:i===1?-1:0,top?1:0,i===2?1:i===3?-1:0,22,SOUND_RAY);
    if(d===null||d<.06)continue;
    const path=SOUND_RAY.body;
    const reflect=path.r!=null?.31:path.surface==='glass'?.77:1;
    const amount=(top?.054:.039)*reflect/(1+d*.067);
    // Round trip at 343 m/s. Crossfade the two closest delay taps.
    const dt=2*d/343;
    const near=clamp((.036-dt)/.022,0,1),far=clamp((dt-.036)/.045,0,1);
    w[0]+=amount*near;w[1]+=amount*(1-near-far);w[2]+=amount*far;
  }
  for(let i=0;i<3;i++)paramTarget(R.taps[i],Math.round(w[i]*1000)*.001,time,.06);
  const tail=play?clamp(.153+w[1]*1.25+w[2]*1.55+w[0]*.38,.153,.29):.22;
  paramTarget(R.send,Math.round(tail*1000)*.001,time,.117);
}
