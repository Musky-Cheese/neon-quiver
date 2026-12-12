// Only sample two poses at a boundary. Decay the local angular offset,
// and carry the outgoing pelvis velocity through the first part of the blend.
const transitionQ=new THREE.Quaternion(), neutralQ=new THREE.Quaternion();
function beginTransition(z,r,driven,dt){
 const key=z.labClip?'raw':z.dead?'dead':z.vault?'vault':z.down>0?'fall':z.climbState!=='ground'?z.climbState:
  z.crawl?'crawl':driven&&z.motion.air?'air':driven?'gait':z.state;
 const b=r.B.pelvis;
 if(key!=='gait'){
   z.motion.L.locked=z.motion.R.locked=z.motion.L.ready=z.motion.R.ready=false;
 }
 if(r.mode&&r.mode!==key&&key!=='raw'&&key!=='dead'){
   const bones=r.mesh.skeleton.bones;
   const fade=r.fade||(r.fade={q:bones.map(()=>new THREE.Quaternion()),start:new THREE.Vector3(),velocity:new THREE.Vector3()});
   for(let i=0;i<bones.length;i++)fade.q[i].copy(bones[i].quaternion);
   fade.start.copy(b.position);
   fade.velocity.subVectors(b.position,r.lastPelvis).multiplyScalar(1/Math.max(.008,r.lastDt)).clampLength(0,1.15);
   fade.duration=key==='crawl'?.42:key==='air'?.09:key==='fall'?.1:key==='vault'?.14:key==='gait'?.18:.13;
   fade.t=0;fade.first=true;
 }
 r.mode=key;r.lastDt=dt;r.lastPelvis.copy(b.position);
}
function decayTransition(r,dt){
 const f=r.fade;if(!f||f.t>=f.duration||r.mode==='dead')return;
 const bones=r.mesh.skeleton.bones;
 if(f.first){f.first=false;
   for(let i=0;i<bones.length;i++) f.q[i].premultiply(transitionQ.copy(bones[i].quaternion).invert());
   f.start.sub(r.B.pelvis.position);
 }
 f.t+=dt;
 const t=Math.min(1,f.t/f.duration),weight=1-t*t*(3-2*t);
 for(let i=0;i<bones.length;i++)bones[i].quaternion.multiply(transitionQ.copy(neutralQ).slerp(f.q[i],weight));
 r.B.pelvis.position.addScaledVector(f.start,weight).addScaledVector(f.velocity,f.t*(1-t)**2);
}
// Fix a palm near the edge in world coordinates, with an outward elbow pole.
const handBase=new THREE.Vector3(),handGoal=new THREE.Vector3(),handHint=new THREE.Vector3(),
      shoulderQ=new THREE.Quaternion(),handRot=new THREE.Quaternion(),foreRot=new THREE.Quaternion();
function braceHand(z,B,k,x,y,zz,w){
 if(w<=0)return;
 const side=k==='L'?-1:1,arm=B['shoulder'+k],el=B['elbow'+k],p=B.pelvis;
 const c=Math.cos(z.yaw),s=Math.sin(z.yaw);
 shoulderQ.copy(p.quaternion).multiply(B.spine.quaternion);
 handBase.copy(arm.position).applyQuaternion(B.spine.quaternion).add(B.spine.position)
  .applyQuaternion(p.quaternion).add(p.position);
 handGoal.set((c*(x-z.x)-s*(zz-z.z))/z.scale+side*.235,(y-z.y)/z.scale,
  (s*(x-z.x)+c*(zz-z.z))/z.scale);
 handHint.set(.84*side,-.38,-.66);
 handRot.copy(arm.quaternion);foreRot.copy(el.quaternion);
 twoLink(arm,el,shoulderQ,handBase,handGoal,.342,handHint);
 arm.quaternion.slerp(handRot,1-w);el.quaternion.slerp(foreRot,1-w);
}
function climbContacts(z,r){
 const B=r.B;
 if(z.climbState==='climb'){
   // Alternate reaches at fixed heights. Only the unweighted hand advances.
   const distance=(z.y-z.climbFrom)/z.scale;
   for(const k of LEG_SIDES){
     const shift=k==='L'?0:.5,u=distance/.84+shift,n=Math.floor(u),a=u-n;
     const h=z.climbFrom+(1.78+.84*(n-shift+zEase(a,.53,.97)))*z.scale;
     braceHand(z,B,k,z.lipX,h,z.lipZ,zEase(z.climbT,.1,.34));
   }
   return;
 }
 const v=z.vault;if(!v)return;
 const t=v.t,p=B.pelvis,plant=zEase(t,.04,.21),release=zEase(t,.52,.83);
 const tuck=plant*(1-zEase(t,.58,.98));
 const lift=zEase(t,.26,.64);
 const high=zEase((v.top-v.from)/z.scale,1.01,1.33);
 p.position.set(.055*tuck,r.restY-.042-(.175+.16*lift-.12*high*(1-lift))*tuck,.067*tuck);
 p.quaternion.copy(qEuler(0,-.14*tuck,0));
 B.spine.quaternion.copy(qEuler(.34+(.61-.31*high*(1-lift))*tuck,.12*tuck,.11*tuck));
 B.neck.quaternion.copy(qEuler(-.11-.35*tuck,0,0));
 for(const k of LEG_SIDES){
   const side=k==='L'?-1:1;
   B['shoulder'+k].quaternion.copy(qEuler(-.62-.55*tuck,0,side*.24));
   B['elbow'+k].quaternion.copy(qEuler(-.32,0,0));
   braceHand(z,B,k,v.x+v.dx*.16*high,v.top+.026,v.z+v.dz*.16*high,plant*(1-zEase(t,k==='L'?.35:.42,k==='L'?.53:.62)));
   const hip=B['hip'+k],knee=B['knee'+k],lead=k==='L';
   ikUpper.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
   const rise=lead?zEase(t,.19,.57):zEase(t,.47,.83);
   const footForward=lead?.26*zEase(t,.38,.64)*(1-release):-.22*tuck;
   const height=lead?.55*Math.sin(Math.PI*rise):.094*tuck+.16*Math.sin(Math.PI*rise);
   ikGoal.set(.14*side,r.shoes[k].depth+height,footForward);
   ikHint.set(side*(.13+.6*tuck),0,1);
   handBase.copy(ikUpper);
   twoLink(hip,knee,p.quaternion,handBase,ikGoal,r.shoes[k].shin,ikHint);
   B['ankle'+k].quaternion.copy(ikQ2).invert().multiply(qEuler(lead?0:.66*tuck,0,0));
 }
}
function collapsedPose(z,r){
 const p=r.B.pelvis,B=r.B,t=1.45-z.down;
 const drop=zEase(t,0,.38),rise=zEase(t,.62,1.43),w=drop*(1-rise);
 const support=zEase(t,.32,.53)*(1-zEase(t,.9,1.23));
 p.position.set(.064*w*z.side,r.restY-.045-.465*w,.09*w);
 p.quaternion.copy(qEuler(.08*w,.22*w*z.side,0));
 B.spine.quaternion.copy(qEuler(.33+.73*w+.22*support,-.19*z.side*w,.19*z.side*w));
 B.neck.quaternion.copy(qEuler(-.19+.28*w-.42*support,0,-.14*w));
 for(const k of LEG_SIDES){
   const side=k==='L'?-1:1,behind=side===z.side;
   const kneel=zEase(t,behind?.04:.11,.39)*(1-zEase(t,behind?.93:.78,1.39));
   const roll=behind?1.12*kneel:0;
   const shoe=r.shoes[k];
   const h=shoe.depth*Math.cos(roll)+shoe.toe*Math.sin(roll);
   const slide=(behind?-.33:.34)*kneel;
   handBase.copy(B['hip'+k].position).applyQuaternion(p.quaternion).add(p.position);
   ikGoal.set(side*.145,h,slide);
   ikHint.set(side*(.13+.29*kneel),0,1);
   twoLink(B['hip'+k],B['knee'+k],p.quaternion,handBase,ikGoal,shoe.shin,ikHint);
   B['ankle'+k].quaternion.copy(ikQ2).invert().multiply(qEuler(roll,0,0));
   B['shoulder'+k].quaternion.copy(qEuler(-.55-(behind?.65:1.22)*w,0,.25*side));
   B['elbow'+k].quaternion.copy(qEuler(-.29-.22*support,0,0));
   if(behind)braceHand(z,B,k,z.x+Math.sin(z.yaw)*.67*z.scale,z.y+.035,z.z+Math.cos(z.yaw)*.67*z.scale,support);
 }
}
