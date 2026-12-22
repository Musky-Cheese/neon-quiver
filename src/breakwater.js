// Breakwater. A runner screens behind the same Brute until the helmet
// comes off or the two lose contact. Neither actor owns the other's route.
// Only ordinary, non-alert waves offer these two slots to the formation.
const ENCOUNTER={
  assisted:{damage:.75,brace:2.91,read:.83},
  standard:{damage:1,brace:2.37,read:.63},
  veteran:{damage:1.25,brace:2.02,read:.46}
};
function encounterRules(){return ENCOUNTER[SETTINGS.difficulty]||ENCOUNTER.standard}
function escortSite(p){
  if(!NAV.ready||!NAV.touched.length)return null;
  const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),eye=p.y+p.eyeH;
  const point=[0,0],prefer=GAME.wave%4<2?1:-1;
  // Never introduce a standing pair in clear view. Check both occupied
  // cells from the current eye, including the top of the taller silhouette.
  function hidden(x,z,height){
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
    if(d<16.7||!navOpen(x,z)||navDistAt(x,z)>37||
        (z>225&&sakuraInside(SAKURA_DEEP,x,z)))return false;
    if((fx*dx+fz*dz)/d<.24)return true;
    const dy=height-eye,L=Math.hypot(dx,dy,dz);
    const t=rayWorld(p.x,eye,p.z,dx,dy,dz,L);
    return t!==null&&t<L-.92;
  }
  let best=null,score=-Infinity;
  for(const k of NAV.touched){
    const walk=NAV.dist[k]*NAV.cell*.1;
    if(walk<18||walk>31||NAV.halls.has(k))continue;
    navCenter(k,point);
    const x=point[0],z=point[1],d=Math.hypot(p.x-x,p.z-z);
    if(d<17.4||d>27.5||walk>d+7.8)continue;
    const dx=(p.x-x)/d,dz=(p.z-z)/d;
    const side=dz*fx-dx*fz>0?1:-1;
    const value=-fx*dx-fz*dz-.057*Math.abs(walk-22)-.036*Math.abs(d-20)+.078*prefer*side;
    if(value<=score||!hidden(x,z,2.73)||!hidden(x,z,1.25))continue;
    if(!navOpen(x-.56,z)||!navOpen(x+.56,z)||!navOpen(x,z+.56)||!navOpen(x,z-.56))continue;
    if(ZOMBIES.some(a=>!a.dead&&(a.x-x)**2+(a.z-z)**2<12))continue;
    for(const flank of [side,-side]){
      const rx=x+dz*1.29*flank-dx*1.24,rz=z-dx*1.29*flank-dz*1.24;
      if(!hidden(rx,rz,1.69)||rayWorld(x,.66,z,rx-x,0,rz-z,1.89)!==null)continue;
      best={x,z,rx,rz,flank};score=value;
      break;
    }
  }
  return best;
}
function openEscort(g){
  g.offerEscort=false;
  if(g.toSpawn<2||g.maxAlive()-g.aliveCount()<2)return false;
  const q=escortSite(PLAYER);
  if(!q)return false; // A tight interior keeps the conventional route.
  if(g.wave===1&&g.bannerT>0&&g.banner?.title==='WAVE 1')
    g.banner.sub='BRUTE & RUNNER  ·  AIM FOR THE HELMET';
  const cover=spawnZombie('brute',q.x,q.z,g.wave);
  const wing=spawnZombie('runner',q.rx,q.rz,g.wave);
  const pair={cover,wing,born:g.playT,side:q.flank,breakAt:null,seen:null,call:false,load:0,bank:0};
  cover.escort=wing.escort=pair;
  cover.lamp=true;
  cover.flank=wing.flank=0;
  cover.lane=0;wing.lane=q.flank*.74;
  for(const z of [cover,wing]){
    z.yaw=Math.atan2(PLAYER.x-z.x,PLAYER.z-z.z);
    mutSpawned(z);
  }
  if(g.front)g.front.n+=2;
  g.toSpawn--; // GAME.update spends the other slot.
  return true;
}
function leaveEscort(pair){
  pair.wing.escort=pair.cover.escort=null;
  pair.wing.warnUntil=pair.cover.warnUntil=0;
  return null;
}
function breakCover(pair){
  if(!pair||pair.breakAt!==null)return;
  if(pair.wing.dead||pair.wing.crawl||pair.wing.signal)return leaveEscort(pair);
  const z=pair.wing;
  pair.breakAt=GAME.playT;
  pair.read=encounterRules().read;
  pair.probe=0;
  // The kiosk or another pursuer may have split the original formation.
  // Dart out from the shoulder actually reached, keeping the sightline
  // clear instead of crossing in front of the exposed head.
  const ax=PLAYER.x-z.x,az=PLAYER.z-z.z;
  const offset=((z.x-pair.cover.x)*az-(z.z-pair.cover.z)*ax)/Math.max(.01,Math.hypot(ax,az));
  if(Math.abs(offset)>.61)pair.side=Math.sign(offset);
  pair.separated=Math.abs(offset)>1.04;
  z.atkCd=Math.max(z.atkCd,pair.read+.34);
  z.hunt.time=0;z.hunt.rest=3.35;
}
function unseatBrute(z){
  zBreak(z);
  const duration=encounterRules().brace;
  z.braceTime=duration;
  gantryChime(z);
  z.braceEnd=GAME.playT+duration;
  z.atkCd=Math.max(z.atkCd,duration+.11);
  z.sp*=.17;z.mvx*=.24;z.mvz*=.24;
  z.hunt.time=0;z.hunt.rest=duration+1.2;
  z.hpBarT=Math.max(z.hpBarT,duration+.23);
  AUD.unseat(PLAYER.at(z.x,z.z,z.head[1]));
  breakCover(z.escort);
}
// The centre ray can clear a terminal while the Brute's shoulder
// still clips it. Look a few paces ahead on each side, commit to the
// open side and feed the correction into normal weighted locomotion.
function leadEscort(z,p,d,pair,dt){
  if(!z.los||d<8.2||pair.breakAt!==null||z.mode!=='pursue'||z.moveName||
     z.down||z.crawl||z.stun||z.signal||z.vault||z.stumble||z.pathMetres!=null||
     z.state!=='walk'||Math.abs(p.y-z.y)>.46)return null;
  const dx=(p.x-z.x)/d,dz=(p.z-z.z)/d;
  if(!(pair.scan>0)){
    pair.scan=.148;
    const span=.51*z.scale,ahead=Math.min(7.34,d-1);
    const clear=side=>{
      const x=z.x+side*dz*span,y=z.z-side*dx*span;
      return rayWorld(x,z.y+.89,y,dx,0,dz,ahead)===null;
    };
    const left=clear(-1),right=clear(1);
    if(left!==right){
      const side=right?1:-1;
      pair.lane=packStep(z,dx,dz,side,true)?side:0;
    }else{
      pair.lane=0;
      if(!left){pair.scan=0;pair.turn=0;return null}
    }
  }
  pair.scan-=dt;
  pair.turn=lerp(pair.turn||0,pair.lane||0,1-Math.exp(-dt*8.7));
  const bias=.476*pair.turn*d;
  _rt[0]=p.x+dz*bias;_rt[1]=p.z-dx*bias;
  return 1-.071*Math.abs(pair.turn);
}
// Control approach speed and lateral position relative to the Brute.
// Think in metres per second so a late wave can still hold formation.
function matchStride(z,cover,p,gap,pair,dt){
  const pace=cover.speed;
  // A shout from the leader updates the runner's memory. Keep pace
  // through that turn instead of sprinting past the leader and doubling
  // back. A distant noise still gets the usual investigation.
  if(z.mode==='investigate'&&Math.hypot(z.mx-p.x,z.mz-p.z)>2.5)return null;
  if(gap>5||Math.abs(cover.y-z.y)>.42||!zClear(z,cover,z.y+.71))
    return Math.min(1,(pace+.72+.64*Math.max(0,gap-3))/z.speed);
  const length=Math.max(.1,Math.hypot(p.x-cover.x,p.z-cover.z));
  const dx=cover.los?(p.x-cover.x)/length:Math.sin(cover.yaw);
  const dz=cover.los?(p.z-cover.z)/length:Math.cos(cover.yaw);
  const rx=z.x-cover.x,rz=z.z-cover.z;
  const along=rx*dx+rz*dz,cross=rx*dz-rz*dx;
  if(cover.los&&(pair.watch=(pair.watch||0)-dt)<=0){
    pair.watch=.219;
    const lane=side=>{
      const x=cover.x+dz*1.48*side,y=cover.z-dx*1.48*side;
      return navOpen(x,y)&&navOpen(x+dx*2.15,y+dz*2.15)&&
        rayWorld(x,z.y+.65,y,dx,0,dz,5.4)===null;
    };
    if(!lane(pair.side)&&lane(-pair.side)&&along<.28)pair.side*=-1;
  }
  // Steer along a moving line with a short look-ahead. No sprints to a
  // point one metre behind us. Wait for the leader instead and settle
  // onto the free side as the corner opens.
  const trail=cover.los?.64:1.31;
  const lead=Math.max(along+.86,.93-trail);
  const target=pair.side*(cover.los?1.48:.76);
  const x=cover.x+dx*lead+dz*target,y=cover.z+dz*lead-dx*target;
  const l=Math.hypot(x-z.x,y-z.z);
  if(navOpen(x,y)&&rayWorld(z.x,z.y+.61,z.z,x-z.x,0,y-z.z,l+.17)===null){
    _rt[0]=x;_rt[1]=y;_rt[3]=l;
  }
  const curve=Math.min(.49,.285*Math.abs(target-cross));
  const speed=pace+curve-(along+trail)*1.48;
  return clamp(speed/z.speed,.045,.68);
}
function escortApproach(z,p,d,dt){
  const pair=z.escort,now=GAME.playT;
  if(z.braceEnd>now)return .92*zEase(now,z.braceEnd-.26,z.braceEnd);
  if(!pair)return null;
  const {wing,cover}=pair;
  if(wing.dead||wing.crawl||wing.signal||cover.signal||now-pair.born>20)return leaveEscort(pair);
  if(!pair.call&&cover.los&&!cover.signal&&!cover.dead&&d<23&&z===cover){
    pair.call=true;
    infectedCall(cover,'bellow',3);
    cover.warnUntil=now+1.62;
  }
  if(z!==wing)return leadEscort(z,p,d,pair,dt);
  const gap=Math.hypot(cover.x-z.x,cover.z-z.z);
  if(pair.breakAt===null){
    if(cover.dead||cover.helmetGone||gap>7.4||d<7.62||
        z.hp<z.maxHp||now-pair.born>14)breakCover(pair);
    else if(z.los&&cover.los){
      pair.seen??=now;
      if(now-pair.seen>6.4)breakCover(pair);
    }
  }
  const since=pair.breakAt===null?0:now-pair.breakAt;
  if(pair.breakAt!==null){
    if(since>pair.read+1.56||z.moveName||z.down||z.vault||z.pathMetres!=null||
       z.stun||z.chill||z.stumble||z.burn>0||z.state!=='walk')return leaveEscort(pair);
    // A cue is a fair warning only with time left to plant the foot.
    // Never reveal a flank retroactively after the runner rounds a wall.
    if(!z.los||z.mode!=='pursue'||_rt[2]||d<3.82){
      if(pair.cried||since>pair.read*.22)return leaveEscort(pair);
      return null;
    }
  }
  if(z.moveName||z.balance||z.down||z.vault||z.wakeBlend||z.chill||z.stun||z.signal||
     z.burn>0||z.stumble||z.state!=='walk'||z.pathMetres!=null||z.mode==='search')return null;
  if(pair.breakAt===null)return matchStride(z,cover,p,gap,pair,dt);
  const phase=since-pair.read;
  if(!pair.cried){
    infectedCall(z,'shriek',3);pair.cried=true;z.warnUntil=now+pair.read+1.05;
  }
  const dx=(p.x-z.x)/d,dz=(p.z-z.z)/d;
  if((pair.probe-=dt)<=0){
    pair.probe=.127;
    let flank=pair.side;
    // Read the actual clear lane. A bank is committed once the outside
    // foot leaves the ground. Brake back into the main route if it closes.
    if(!packStep(z,dx,dz,flank,false)){
      if(phase<-.16&&!pair.separated&&packStep(z,dx,dz,-flank,false))pair.side=flank=-flank;
      else flank=0;
    }
    pair.clear=flank;
  }
  const load=zEase(since,0,pair.read*.63)*(1-zEase(phase,-.07,.28));
  const cut=zEase(phase,-.089,.254)*(1-zEase(phase,.69,1.33));
  pair.load=load;
  pair.bank=lerp(pair.bank,pair.clear*cut,Math.min(1,dt*13));
  if(pair.clear&&Math.abs(pair.bank)>.003){
    const offset=pair.bank*Math.min(.743*d,9.82);
    _rt[0]+=dz*offset;_rt[1]-=dx*offset;
  }
  return 1-.89*load;
}
function breakwaterPose(z,B){
  const now=GAME.playT;
  if(z.braceEnd>now){
    const t=now-z.braceEnd+z.braceTime,s=z.snapSide||1;
    const sit=zEase(t,.056,.374)*(1-zEase(now,z.braceEnd-.514,z.braceEnd));
    const collapse=zEase(t,.094,.264)*(1-zEase(t,.266,.62));
    const arms=zEase(t,.028,.193)*(1-zEase(now,z.braceEnd-.48,z.braceEnd));
    const recoil=zEase(t,.02,.123)*(1-zEase(t,.173,.465));
    const reach=zEase(t,.19,.553)*(1-zEase(t,.57,1.12));
    const inhale=Math.sin((t-.33)*4.41)*sit;
    const tilt=.215*sit+.143*collapse-.078*recoil+.025*inhale;
    // Shock travels through the shoulders, hips take the load, the far
    // arm counterbalances. Do this before both contact solves. Leave the
    // mask clear as the gaze lifts just ahead of the chest.
    B.pelvis.position.y-=.129*sit+.052*collapse+.011*inhale;
    B.pelvis.position.z-=.053*sit;
    B.pelvis.position.x-=s*(.029*sit+.031*collapse);
    addRot(B.spine,tilt,s*(.223*recoil+.12*sit),-s*(.104*sit+.129*collapse));
    addRot(B.neck,-.89*tilt+.105*collapse,-s*(.203*recoil+.08*sit),s*(.082*sit+.074*collapse));
    for(const k of LEG_SIDES){
      const a=k==='L'?-1:1,near=a===s;
      const swing=near?-.514-.693*reach+.18*collapse:-.465+.35*collapse-.11*inhale;
      const spread=near?.318+.49*recoil+.179*collapse:.449+.512*recoil+.157*collapse;
      const bend=near?-.522-.697*reach-.082*inhale:-.297-.205*recoil-.092*collapse;
      blendRot(B['shoulder'+k],.934*arms,swing,near?-a*(.164+.416*reach):a*.061,a*spread);
      blendRot(B['elbow'+k],.91*arms,bend,-a*.179,-a*.071);
    }
  }
  const a=z.escort;
  if(!a||z!==a.wing||!a.cried||!z.los||z.signal||z.stun||z.chill||z.moveName||z.stumble)return;
  const load=a.load,side=a.side;
  B.pelvis.position.y-=.084*load;
  addRot(B.spine,.32*load,.29*side*load,-.23*side*load-.23*a.bank);
  addRot(B.neck,-.175*load,-.23*side*load,.12*side*load+.165*a.bank);
  blendRot(side>0?B.shoulderR:B.shoulderL,.68*load,-1.27,side*.33,side*.45);
}
