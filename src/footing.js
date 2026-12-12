// Animation-space planning with world-space support anchors. All the points
// passed to the solver below are in the root's unscaled local frame.
const ikDown=new THREE.Vector3(0,-1,0),ikAxis=new THREE.Vector3(),ikPole=new THREE.Vector3(),
 ikUpper=new THREE.Vector3(),ikLower=new THREE.Vector3(),ikQ1=new THREE.Quaternion(),ikQ2=new THREE.Quaternion();
function twoLink(upper,lower,parentQ,origin,goal,reach,bend){
 const a=lower.position.length(),b=reach;
 ikAxis.subVectors(goal,origin);
 const length=ikAxis.length();
 if(length<.00001)return;
 ikAxis.multiplyScalar(1/length);
 const d=clamp(length,Math.abs(a-b)+.015,a+b-.0016);
 // Keep the bend plane stable even when close to full extension.
 ikPole.copy(bend).addScaledVector(ikAxis,-bend.dot(ikAxis)).normalize();
 const x=(a*a+d*d-b*b)/(2*d),y=Math.sqrt(Math.max(0,a*a-x*x));
 ikUpper.copy(ikAxis).multiplyScalar(x).addScaledVector(ikPole,y).normalize();
 ikLower.copy(ikAxis).multiplyScalar(d-x).addScaledVector(ikPole,-y).normalize();
 ikQ1.setFromUnitVectors(ikDown,ikUpper);
 ikQ2.setFromUnitVectors(ikDown,ikLower);
 upper.quaternion.copy(parentQ).invert().multiply(ikQ1);
 lower.quaternion.copy(ikQ1).invert().multiply(ikQ2);
 // ikQ2 remains the lower segment orientation in root space.
}
function surfaceAt(z,x,zz){
 const h=groundAt(x,zz,z.y+.15,0);
 return h<z.y-.35?z.y-.12:h;
}
function stepTarget(z,m,r,k,dt,detail){
 const foot=m[k],side=k==='L'?-1:1,shoe=r.shoes[k],s=z.scale,
  u=(m.phase+(side>0?.5:0))%1;
 const reach=m.duty*m.stride*.5;
 const moving=m.travel>1e-5;
 const lateral=(r.B['hip'+k].position.x+side*(.015+.012*m.run))*s;
 const width=Math.cos(z.yaw),across=-Math.sin(z.yaw);
 const forward=Math.sin(m.angle),along=Math.cos(m.angle);
 const speedWeight=clamp(m.speed/1.05,0,1);
 const lead=reach*speedWeight*(1-.06*m.injury-.03*m.run);
 const centerX=z.x+lateral*width,centerZ=z.z+lateral*across;
 const duty=m.duty;
 let contact=u<duty;
 const first=!foot.ready;
 if(first){
   foot.yaw=z.yaw;foot.ready=true;
   foot.anchor.set(centerX,0,centerZ);
   foot.anchor.y=detail?surfaceAt(z,centerX,centerZ):z.y;
   foot.pitch=foot.roll=foot.progress=0;
   foot.locked=true;
 }
 // At rest, finish the unloaded foot only. A pinned character does not
 // advance through the next cycle while trying to walk through a wall.
 if(!moving){
   contact=foot.locked||foot.progress>=.999;
   if(!contact)foot.progress=Math.min(1,foot.progress+dt*5);
 }else if(!contact)foot.progress=(u-duty)/(1-duty);

 if(contact&&!foot.locked){
   // Select the final heel position exactly once. A crossing can occur
   // between two pose samples, so compensate for the fractional overrun.
   const offset=moving?(lead-u*m.stride)*s:0;
   foot.anchor.set(centerX+forward*offset,0,centerZ+along*offset);
   foot.anchor.y=detail?surfaceAt(z,foot.anchor.x,foot.anchor.z):z.y;
   foot.yaw=z.yaw+m.offset*.5;
   foot.locked=true;foot.progress=0;
 }
 if(contact&&foot.locked){
   foot.target.copy(foot.anchor);foot.pitch=0;
   // A trailing heel rotates around the toe instead of the whole sole
   // sliding forward. The ankle takes over the roll through toe-off.
   const roll=zEase(u,duty-.092,duty)*m.energy*(1-m.run)*.32;
   foot.pitch=roll;
   if(roll>.01){
    const shift=(shoe.toe*(1-Math.cos(roll))+shoe.depth*Math.sin(roll))*s;
    foot.target.x+=Math.sin(foot.yaw)*shift;foot.target.z+=Math.cos(foot.yaw)*shift;
   }
 }else{
   foot.locked=false;
   const p=clamp(foot.progress,0,1);
   const ease=lerp(p*p*(3-2*p),p*p*p*(10+p*(-15+6*p)),lerp(.9,.21,m.run));
   const leadDist=moving?((1-u)*m.stride+lead)*s:0;
   const tx=centerX+forward*leadDist,tz=centerZ+along*leadDist;
   const h=detail?surfaceAt(z,tx,tz):z.y;
   const drag=(z.lame||z.side)===side?m.injury:0;
   const curve=drag>.42?FOOT_CYCLES.drag:FOOT_CYCLES.walk;
   const lift=lerp(footCurve(curve,p,1),footCurve(FOOT_CYCLES.sprint,p,1),m.run);
   const pitch=lerp(footCurve(curve,p,2),footCurve(FOOT_CYCLES.sprint,p,2),m.run);
   const amount=Math.min(1,m.energy+.14);
   foot.target.set(lerp(foot.anchor.x,tx,ease),lerp(foot.anchor.y,h,ease),lerp(foot.anchor.z,tz,ease));
   const floor=detail?surfaceAt(z,foot.target.x,foot.target.z):z.y;
   foot.target.y=Math.max(floor,foot.target.y+lift*s*amount+Math.abs(h-foot.anchor.y)*Math.sin(p*Math.PI)*.24);
   foot.pitch=pitch*amount+.32*(1-m.run)*(1-zEase(p,0,.22))*m.energy;
   const rollDistance=.04*(1-zEase(p,0,.20))*(1-m.run)*m.energy*s;
   foot.target.x+=Math.sin(foot.yaw)*rollDistance;foot.target.z+=Math.cos(foot.yaw)*rollDistance;
   foot.yaw+=wrapA(z.yaw+m.offset*.5-foot.yaw)*Math.min(1,dt*16);
 }
 // Full quality uses heel and forefoot support, with step discontinuities
 // treated as ledges rather than extremely steep slopes.
 const t=foot.target;
 const swingAngle=foot.pitch;
 if(detail){
  const sx=Math.sin(foot.yaw),sz=Math.cos(foot.yaw);
  const toe=surfaceAt(z,t.x+sx*shoe.toe*s,t.z+sz*shoe.toe*s);
  const heel=surfaceAt(z,t.x-sx*shoe.heel*s,t.z-sz*shoe.heel*s);
  const grade=(heel-toe)/(s*(shoe.toe+shoe.heel));
  if(Math.abs(grade)<.4){
    foot.pitch+=Math.atan(grade);
    t.y=Math.max(t.y,lerp(heel,toe,shoe.heel/(shoe.toe+shoe.heel)));
  }else if(Math.max(toe,heel)-t.y<.26)t.y=Math.max(t.y,toe,heel);
  if(foot.locked&&Math.abs(grade)>.06)t.y=Math.max(t.y,surfaceAt(z,t.x+sx*.08*s,t.z+sz*.08*s));
 }
 const a=swingAngle;
 t.y+=s*(shoe.depth*Math.cos(a)+Math.max(0,Math.sin(a)*(a>0?shoe.toe:-shoe.heel)));
 // Soft workspace guard for impacts, teleports, and severe pivots.
 const dx=t.x-centerX,dz=t.z-centerZ,limit=s*(foot.locked?.49:.67),len=Math.hypot(dx,dz);
 if(len>limit){
    t.x=centerX+dx*limit/len;t.z=centerZ+dz*limit/len;
    if(foot.locked){foot.anchor.x=t.x;foot.anchor.z=t.z}
 }
 if(!detail) t.y+=z.y-foot.anchor.y;
}
const ikGoal=new THREE.Vector3(),ikHint=new THREE.Vector3();
function dropLegs(z,r,m){
 const B=r.B;
 for(const k of LEG_SIDES){
   const lead=k==='L',angle=lead?-.57:-.16;
   B['hip'+k].quaternion.copy(qEuler(angle,0,lead?-.08:.08));
   B['knee'+k].quaternion.copy(qEuler(lead?.62:.81,0,0));
   B['ankle'+k].quaternion.copy(qEuler(lead?-.06:-.3,0,0));
 }
}
function solveSupport(z,r,m,dt){
 const B=r.B,p=B.pelvis,cy=Math.cos(z.yaw),sy=Math.sin(z.yaw),s=z.scale;
 const distance=(PLAYER.x-z.x)**2+(PLAYER.z-z.z)**2;
 const detail=distance<18**2||GAME.state==='lab';
 let limit=.21,standing=-Infinity;
 for(const k of LEG_SIDES){
   stepTarget(z,m,r,k,dt,detail);
   const f=m[k],t=f.target;
   const hip=f.hip.copy(B['hip'+k].position).applyQuaternion(p.quaternion).add(p.position);
   const x=((t.x-z.x)*cy-(t.z-z.z)*sy)/s;
   const zz=((t.x-z.x)*sy+(t.z-z.z)*cy)/s;
   const y=(t.y-z.y)/s;
   const reach=B['knee'+k].position.length()+r.shoes[k].shin-.003;
   const drop=Math.sqrt(Math.max(.04,reach*reach-(x-hip.x)**2-(zz-hip.z)**2));
   if(f.locked)limit=Math.min(limit,y+drop-hip.y);
   if(f.locked)standing=Math.max(standing,y-r.shoes[k].depth);
 }
 // Don't follow the swing foot up. The loaded side caps pelvis height.
 const desired=clamp(Math.min(limit,Number.isFinite(standing)?standing:0),-.32,.22);
 m.pelvis+=((m.lastHeight??z.y)-z.y)/s;
 m.lastHeight=z.y;
 m.pelvis=lerp(m.pelvis,desired,1-Math.exp(-dt*14));
 m.pelvis=Math.max(-.32,Math.min(limit,m.pelvis));
 p.position.y+=m.pelvis;
 for(const k of LEG_SIDES){
   const leg=m[k],t=leg.target;
   leg.hip.y+=m.pelvis;
   ikGoal.set(((t.x-z.x)*cy-(t.z-z.z)*sy)/s,(t.y-z.y)/s,((t.x-z.x)*sy+(t.z-z.z)*cy)/s);
   const ang=m.offset*.66+(k==='L'?-.08:.08);
   ikHint.set(Math.sin(ang),0,Math.cos(ang));
   twoLink(B['hip'+k],B['knee'+k],p.quaternion,leg.hip,ikGoal,r.shoes[k].shin,ikHint);
   B['ankle'+k].quaternion.copy(ikQ2).invert().multiply(qEuler(leg.pitch,wrapA(leg.yaw-z.yaw),leg.roll));
 }
}
