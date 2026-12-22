// A running vault needs a clear continuation on the far side, enough
// lead-in, and a stable uninjured stride. Climb normally if any fail.
function runningVault(z,p,a,gap){
  const s=z.scale,dx=a.dx,dz=a.dz;
  if(z.type!=='runner'||gap>.996*s||gap<.667*s||z.mv<2.15||z.chill||z.stun||z.wade<1||
     z.flinch||z.stumble||z.legDmg||z.moveName||z.escort||z.down||z.crawl||
     z.balance||z.vaultCd>0||z.braceEnd>GAME.playT||z.state!=='walk'||Math.sin(z.yaw)*dx+Math.cos(z.yaw)*dz<.935)return;
  const lip=rayWorld(z.x,z.y+.51,z.z,dx,0,dz,1.18*s,gripLook);
  const b=gripLook.body;
  if(!b||b.x1==null||b.mantle||Math.abs(gap-lip)>.04||!gripClear(b,z.x,s))return;
  const top=b.y1,h=(top-z.y)/s;
  const room=dx?Math.min(z.z-b.z0,b.z1-z.z):Math.min(z.x-b.x0,b.x1-z.x);
  const depth=dx?b.x1-b.x0:b.z1-b.z0;
  if(room<.51*s||h<.66||h>1.22||depth<.41||depth>1.05*s)return;
  const end=lip+depth,travel=end+1.287*s;
  if((p.x-z.x)*dx+(p.z-z.z)*dz<travel+.82)return;
  const x=z.x+dx*travel,w=z.z+dz*travel;
  if(sakuraCrosses(z.x,z.z,x,w))return;
  const landing=groundAt(x,w,top-.22,.34*s);
  if(Math.abs(landing-z.y)>.12||
     !walkLane(z.x,z.z,top,x,w,.46*s)||
     !walkLane(z.x+dx*(end+.39*s),z.z+dz*(end+.39*s),landing,x+dx*.42*s,w+dz*.42*s,.335*s))return;
  for(const side of [-.38,0,.38]){
    if(rayWorld(z.x+dz*s*side,top+.04,z.z-dx*s*side,dx,0,dz,travel)!==null)return;
  }
  // A teammate already in the lane has priority even before landing.
  for(const o of zombieCandidates(x-4,x+4,w-4,w+4)){
    if(o===z||o.dead||Math.abs(o.y-landing)>1.8)continue;
    const along=(o.x-z.x)*dx+(o.z-z.z)*dz,side=(o.x-z.x)*dz-(o.z-z.z)*dx;
    const other=o.vault;
    if(along>0&&side*side+(along-clamp(along,0,travel))**2<(.58*(s+o.scale))**2)return;
    if(other?.fast&&(other.startX+other.dx*other.travel-x)**2+
       (other.startZ+other.dz*other.travel-w)**2<(s+o.scale)**2*.29)return;
  }
  const lead=(z.ftR[0]-z.ftL[0])*dx+(z.ftR[2]-z.ftL[2])*dz;
  const hand=lead>0?-1:1;
  const grip=lip+.206*s;
  z.vault={t:0,fast:true,dx,dz,lip,depth,from:z.y,top,landing,travel,hand,
    x:z.x+dx*grip,z:z.z+dz*grip,startX:z.x,startZ:z.z,startYaw:z.yaw,
    duration:.755+.132*(depth/s-.7)+.087*(h-1)};
  a.active=0;
  z.sp=z.mvx=z.mvz=z.yawV=0;
}

// At push-off the runner can still steer away from an occupied
// landing. Commit once, with no tracking while in the air.
function vaultExit(z,v,p) {
  const s=z.scale,x=v.startX+v.dx*v.travel,w=v.startZ+v.dz*v.travel;
  const lead=Math.min(.3,1.48/Math.max(.001,Math.hypot(p.vx,p.vz)));
  const rx=p.x-x+p.vx*lead,rz=p.z-w+p.vz*lead;
  const near=Math.min(rx*rx+rz*rz,(p.x-x)**2+(p.z-w)**2);
  // The hand also imparts a small sideways impulse. Push farther
  // only when the archer is already moving into the landing.
  const side=rx*v.dz-rz*v.dx;
  const steer=near<1.31**2&&Math.abs(p.y-v.landing)<1.35;
  const away=Math.abs(side)>.022?(side>0?-1:1):-v.hand;
  const offset=s*(steer?1.15*away:-.363*v.hand);
  const tx=x+v.dz*offset,tz=w-v.dx*offset;
  if(Math.abs(groundAt(tx,tz,v.top-.22,.36*s)-v.landing)>.12 ||
     !walkLane(z.x,z.z,v.top,tx,tz,.43*s)||
     !walkLane(x-.82*s*v.dx,w-.82*s*v.dz,v.landing,tx,tz,.34*s)||
     sakuraCrosses(z.x,z.z,tx,tz))return 0;
  for(const o of zombieCandidates(tx-2,tx+2,tz-2,tz+2)){
    if(o!==z&&!o.dead&&(o.x-tx)**2+(o.z-tz)**2<(.56*(s+o.scale))**2)return 0;
  }
  return offset;
}

function carryVault(z,v,dt,p) {
  const s=z.scale,old=v.t;
  const t=old+dt*zSlowK(z)/v.duration;
  v.t=Math.min(1,t);
  const move=v.travel*t,d=(move-v.lip)/s;
  const rise=zEase(d,-.78,-.225),fall=zEase(d-v.depth/s,.219,1.18);
  z.y=lerp(lerp(v.from,v.top,rise),v.landing,fall);
  z.yaw=v.startYaw+wrapA(Math.atan2(v.dx,v.dz)-v.startYaw)*zEase(t,0,.174);
  if(old<.274 && t>=.274)v.exit=vaultExit(z,v,p);
  const offset=(v.exit||0)*zEase(t,.274,.758);
  z.x=v.startX+v.dx*move+v.dz*offset;
  z.z=v.startZ+v.dz*move-v.dx*offset;
  const press=(v.lip-.37*s)/v.travel;
  if(old<press&&t>=press)vaultSlap(z,v);
  // A player can close the gap even after takeoff. Drop the drive
  // instead of pushing the player or landing inside them.
  const dist=Math.hypot(z.x-p.x,z.z-p.z),limit=.4+.3*s;
  if(dist<limit&&Math.abs(p.y-z.y)<1.4){
    z.x=p.x+(dist?(z.x-p.x)/dist:-v.dx)*limit;
    z.z=p.z+(dist?(z.z-p.z)/dist:-v.dz)*limit;
    z.vault=null;z.stuckT=0;z.vaultCd=1;z.losT=0;
    z.atkCd=Math.max(.43,z.atkCd);
    z.floor=groundAt(z.x,z.z,z.y+.14,.16*s);
  }
  pushOutCircle(z,.32*s);
  const step=Math.hypot(z.x-z.lastX,z.z-z.lastZ);
  z.mv=step/Math.max(.001,dt);
  z.odometer=(z.odometer||0)+step;
  z.lastX=z.x;z.lastZ=z.z;
  if(t>=1&&z.vault){
    z.vault=null;z.floor=v.landing;z.losT=0;
    z.stuckT=0;z.vaultCd=1.42;
    z.sp=Math.min(v.travel/v.duration,z.speed)*zSlowK(z);
    z.mvx=v.dx*z.sp;z.mvz=v.dz*z.sp;
    z.atkCd=Math.max(.31,z.atkCd-.385);
    z.touchdown=-v.hand;
    const lateral=z.touchdown*.139*s,heel=.313*s;
    infectedStep(z,z.touchdown,{x:z.x+v.dx*heel+v.dz*lateral,y:v.landing,z:z.z+v.dz*heel-v.dx*lateral});
  }
  return true;
}

// Lean over the weight-bearing arm. Pull the outside knee through,
// then extend it for the first step while the second foot is still high.
function vaultFlight(z,r,v) {
  const B=r.B,p=B.pelvis,s=z.scale,hand=v.hand,t=v.t;
  const d=(v.travel*t-v.lip)/s,back=d-v.depth/s,top=(v.top-v.from)/s;
  const land=(v.landing-v.from)/s,root=(z.y-v.from)/s;
  const fold=zEase(d,-1.07,-.16)*(1-zEase(back,-.31,1.25));
  const push=zEase(d,-.85,.407),drop=zEase(back,-.24,1.304);
  const load=zEase(d,-1,-.69)*(1-zEase(d,-.69,-.19));
  const plant=zEase(d,-.904,-.474)*(1-zEase(d,-.063,.412));
  const fly=Math.sin(Math.PI*t);
  const height=lerp(lerp(.886-.116*load,top+.565,push),land+.826,drop);
  // The trailing thigh needs a little extra lift on high lips.
  const lift=(.006+.034*zEase(top,1,1.093))*zEase(d,-.49,-.145)*(1-zEase(d,.036,.349));
  p.position.set(-hand*.123*fold,height-root+lift,.047*fold);
  p.quaternion.copy(qEuler(.118*fold,-hand*.376*fold,-hand*.33*fold));
  B.spine.quaternion.copy(qEuler(.37+.594*fold+.174*load,hand*(.189+.34*fold),-hand*.32*fold));
  B.neck.quaternion.copy(qEuler(-.285-.47*fold,-hand*.132*fold,hand*.32*fold));
  for(const k of LEG_SIDES){
    const side=k==='L'?-1:1,front=side!==hand;
    const arm=B['shoulder'+k],elbow=B['elbow'+k];
    const swing=zEase(d,-.226,.574)*(1-zEase(back,.47,1.36));
    if(front){
      const sweep=1-zEase(d,-.39,.437);
      arm.quaternion.copy(qEuler(.25-.48*fold-.89*drop+.35*sweep,
        side*(.27+.196*sweep),side*(.26+.634*fly+.335*fold*(1-drop)+.288*sweep)));
      elbow.quaternion.copy(qEuler(-.59-.27*fold-.139*(1-sweep),0,0));
    }else{
      arm.quaternion.copy(qEuler(-1.91+1.7*swing+.76*drop,side*.14,side*(.28+.568*swing)));
      elbow.quaternion.copy(qEuler(-.38-.53*drop,0,0));
      if(!B['wrist'+k])braceHand(z,B,k,v.x,v.top+.053*s,v.z,plant,.292,.31);
    }

    const hip=B['hip'+k],knee=B['knee'+k],shoe=r.shoes[k];
    handBase.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
    const gather=front?zEase(d,-.88,.049):zEase(d,-.69,.334);
    const extend=front?zEase(back,.236,1.23):zEase(back,.257,1.298);
    const tuck=gather*(1-extend);
    const roll=front?.36*tuck-.078*extend:.84-.436*tuck;
    const toe=shoe.depth*Math.cos(roll)+(roll>0?shoe.toe:-shoe.heel)*Math.sin(roll);
    const sole=lerp(lerp(front?.18:0,top+(front?.124:.104),gather),land+(front?0:.127),extend);
    const forward=front?lerp(-.23*gather,.31,extend):-.397+.047*tuck+.35*extend;
    const sideways=side*.142-hand*(front?.434:.407)*tuck;
    ikGoal.set(sideways,sole+toe-root,forward);
    ikHint.set(-hand*(front?.89:.536)*fold+side*.18,(front?.063:.592)*fold,1);
    if(!front){
      const lift=zEase(back,.167,.764);
      ikHint.x-=hand*.506*lift*(1-extend);
      ikHint.y-=lift*.29;
    }
    twoLink(hip,knee,p.quaternion,handBase,ikGoal,shoe.shin,ikHint);
    const ankle=B['ankle'+k];
    ankle.quaternion.copy(ikQ2).invert().multiply(qEuler(roll,-hand*.319*tuck,side*.09*tuck));
    const twist=vaultTwist(knee.quaternion)*fold;
    shareRoll(hip,knee,ankle,twist*.318,-twist*.437);
  }
}

// Project the palm into the actual shoulder frame, including the
// character's non-uniform build and the wrist's offset from the ulna.
const vaultOrigin=new THREE.Vector3(),vaultLocal=new THREE.Quaternion(),vaultRoll=new THREE.Quaternion();
const vaultUp=new THREE.Vector3(0,1,0),vaultAxis=new THREE.Vector3();
// Roll around the bone line only. Carry some of the hand's rotation
// through the forearm, and share a folded knee's twist with both long
// bones. No change to the endpoint or the loaded palm's orientation.
function vaultTwist(q) {
  const a=wrapA(2*Math.atan2(q.y,q.w));
  return a*(1-zEase(Math.abs(a),2.66,Math.PI));
}
function shareRoll(upper,lower,tip,a,b){
  vaultRoll.setFromAxisAngle(ikGoal.copy(lower.position).normalize(),-a);
  upper.quaternion.multiply(vaultRoll);
  lower.quaternion.premultiply(vaultRoll.invert());
  vaultRoll.setFromAxisAngle(ikGoal.copy(tip.position).normalize(),-b);
  lower.quaternion.multiply(vaultRoll);
  tip.quaternion.premultiply(vaultRoll.invert());
}
function pressPalm(z,r,v,profile,plant,width,travel,lift) {
  const k=profile.k,side=k==='R'?1:-1;
  const B=r.B,wrist=B['wrist'+k],arm=B['shoulder'+k],el=B['elbow'+k],p=B.pelvis;
  const s=z.scale;
  const dx=v.x-z.x+s*(v.dx*travel+v.dz*side*width);
  const dz=v.z-z.z+s*(v.dz*travel-v.dx*side*width);
  const ax=Math.sin(z.yaw),az=Math.cos(z.yaw);
  shoulderQ.copy(p.quaternion).multiply(B.spine.quaternion);
  vaultLocal.copy(shoulderQ).invert();
  vaultAxis.copy(vaultUp).applyQuaternion(vaultLocal).multiply(B.spine.scale).applyQuaternion(shoulderQ);
  const pad=profile.pad*vaultAxis.length();
  const y=(v.gripY??v.top)+(pad+lift)*s;
  handGoal.set((az*dx-ax*dz)/s,(y-z.y)/s,(ax*dx+az*dz)/s);
  if(GAME.state==='lab'){
    const point=z.motion[k];
    (point.grip||(point.grip=new THREE.Vector3())).set(z.x+dx,y,z.z+dz);
    point.gripW=plant>.999&&lift<.01?1:0;
  }
  vaultOrigin.copy(B.spine.position).applyQuaternion(p.quaternion).add(p.position);
  handGoal.sub(vaultOrigin).applyQuaternion(vaultLocal).divide(B.spine.scale)
    .applyQuaternion(shoulderQ).add(vaultOrigin);
  handBase.copy(arm.position).applyQuaternion(shoulderQ).add(vaultOrigin);
  // Blend reach in space. Two independent rotation blends can flip
  // the forearm as the palm crosses the upper edge.
  handRot.copy(shoulderQ).multiply(arm.quaternion);
  foreRot.copy(handRot).multiply(el.quaternion);
  handHint.copy(el.position).applyQuaternion(handRot);
  ikGoal.copy(wrist.position).applyQuaternion(foreRot).add(handHint).add(handBase);
  handGoal.lerp(ikGoal,1-plant);
  handHint.normalize().lerp(ikHint.set(.92*side,.326,-.77),plant);
  foreRot.multiply(wrist.quaternion);
  // Protract the shoulder blade as the arm approaches full extension.
  // The support point stays fixed without elongating either arm bone.
  const reach=wrist.position.length();
  vaultOrigin.subVectors(handGoal,handBase);
  const span=vaultOrigin.length();
  const excess=span-(el.position.length()+reach-.043);
  if(excess>-.012){
    const slide=Math.min(.062,excess<.012?(excess+.012)**2/.048:excess)*plant;
    vaultOrigin.multiplyScalar(slide/span);
    handBase.add(vaultOrigin);
    arm.socket??=arm.position.clone();
    arm.position.add(vaultOrigin.applyQuaternion(vaultLocal));
    r.reachingGrip=true;
  }
  twoLink(arm,el,shoulderQ,handBase,handGoal,reach,handHint);
  el.quaternion.multiply(vaultRoll.setFromUnitVectors(ikGoal.copy(wrist.position).normalize(),ikDown));
  shoulderQ.multiply(arm.quaternion).multiply(el.quaternion);
  handRot.setFromUnitVectors(vaultUp,vaultAxis.normalize())
    .multiply(qEuler(0,side*.216,side*1.571)).multiply(qEuler(-1.56,0,0)).multiply(qEuler(0,0,profile.pitch*side))
    .multiply(qEuler(0,profile.roll*side,0));
  wrist.quaternion.copy(shoulderQ).invert().multiply(foreRot.slerp(handRot,plant));
  vaultRoll.copy(qEuler(0,-profile.roll*side,0)).multiply(qEuler(0,0,profile.flex*side))
    .multiply(qEuler(0,profile.roll*side,0));
  B['grip'+k].quaternion.slerp(vaultRoll,plant);
  if(!profile.arc)B['finger'+k].quaternion.slerp(vaultRoll.identity(),plant);
  else {
    vaultRoll.copy(qEuler(0,-profile.roll*side,0)).multiply(qEuler(0,0,-profile.arc*side))
      .multiply(qEuler(0,profile.roll*side,0));
    B['finger'+k].quaternion.slerp(vaultRoll,plant);
  }
  const u=vaultTwist(el.quaternion),a=.71*vaultTwist(wrist.quaternion)-.146*u;
  shareRoll(arm,el,wrist,clamp((u+a)*.62,-.8,.8)*plant,a*plant);
}

function vaultPalm(z,r,v) {
  const t=v.t;
  for(const profile of r.mz.hands){
    if(v.fast){
      if((profile.k==='R'?1:-1)!==v.hand)continue;
      const d=(v.travel*t-v.lip)/z.scale;
      const plant=zEase(d,-.995,-.526)*(1-zEase(d,.05,.489));
      const high=1-zEase(d,-.726,-.372),release=zEase(d,-.003,.324);
      if(plant)pressPalm(z,r,v,profile,plant,.304,-.472*high-.18*release,.166*high+.231*release);
    }else{
      const release=zEase(t,profile.k==='L'?.455:.496,.69);
      const high=1-zEase(t,.124,.226);
      const plant=zEase(t,0,.186)*(1-zEase(t,.557,.775));
      if(plant)pressPalm(z,r,v,profile,plant,.235,-.392*high+.11*release,.21*high+.235*release);
    }
  }
}
