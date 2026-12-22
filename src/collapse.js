// Preserve the velocity of the last real step. When the feet catch, the
// incoming stride and direction of impact decide which way the hips rotate.
// An arrow can knock someone off balance. Blasts can also lift the root.
function startFall(z,part,dir,power,blast){
  const s=Math.sin(z.yaw),c=Math.cos(z.yaw),mass=z.type==='brute'?.54:1;
  const boss=z.type==='boss',leg=part==='legs',v=z.mvx||0,w=z.mvz||0;
  const dx=dir?.[0]??-s,dz=dir?.[2]??-c;
  const drive=clamp(s*v+c*w,-7.5,7.5),lateral=clamp(c*v-s*w,-5,5);
  const hit=dx*s+dz*c,side=dx*c-dz*s;
  // Derive variation from the actor. Changing the particle budget or
  // the number of simulated frames must not change a landing.
  const push=(blast?5.3+Math.sin(z.seed*37.82):.31+power*(leg?.35:.86))*mass;
  const step=blast?.37:.74;
  z.dv=boss?[0,0,0]:[step*v+dx*push,blast?(3.12+.72*Math.sin(z.seed*12.14))*Math.sqrt(mass):0,step*w+dz*push];
  const off=blast?push:mass*(.91+power*.88);
  const ahead=drive*(leg?.922:.66)+hit*off;
  const across=lateral*.69+side*off;
  const momentum=Math.hypot(ahead,across);
  z.crumpleMode=!z.crawl&&!blast&&!boss&&(leg||z.burn>0||(!dir||power<.51)&&momentum<1.91);
  const sign=leg&&drive>.94?1:Math.abs(ahead)>.16?Math.sign(ahead):hit<0?-1:1;
  z.pitchSign=sign;z.fallBack=sign<0;
  z.pitchV=sign*(blast?2.3+.286*push:boss?1.33:clamp(.82+.203*momentum+.188*power,.79,2.54));
  z.rollV=clamp(.6*Math.sin(z.seed*5.16)-across*.448,-1.72,1.72);
  z.turnFall=boss?0:clamp(Math.atan2(across*sign,Math.max(.38,ahead*sign)),-1.26,1.26);
  z.fold=leg?.85:blast?.089:clamp(.43+.031*Math.abs(drive),.41,.67);
  z.settled=false;z.landed=false;z.contactAt=0;
  if(!blast&&!z.vault&&z.climbState==='ground')fallSupport(z);
  if(z.climbState!=='ground'||z.vault){
    z.floor=groundAt(z.x,z.z,z.y-.316,.17);
    z.climbState='ground';z.vault=null;
  }
}
function fallContact(z,speed,floor){
  const x=z.x+Math.sin(z.yaw)*z.pitchSign*z.scale;
  const p=z.z+Math.cos(z.yaw)*z.pitchSign*z.scale;
  const close=(x-PLAYER.x)**2+(p-PLAYER.z)**2;
  if(close<30*30){
    const force=clamp(.11*speed*z.scale,.28,1.25);
    AUD.fallThump(PLAYER.at(x,p,floor+.172),force,waterAt(x,p)>0,z.type==='brute');
    if(close<8*8)shakeNear(z,.052*force);
  }
}
// Reserve space for the falling torso as its horizontal extent grows. A
// wall should stop the leading shoulder and let the feet slide away from
// the point of contact. Keep the component of momentum along the wall.
const fallBarrier={body:null};
function slideFall(z,dt){
  const a=Math.abs(z.pitch);
  if(a<.075||z.type==='boss'||z.settled)return;
  const dx=Math.sin(z.yaw)*z.pitchSign,dz=Math.cos(z.yaw)*z.pitchSign;
  const length=(.16+1.754*Math.sin(a))*z.scale;
  const t=rayWorld(z.x,(z.floor||0)+.438*z.scale,z.z,dx,0,dz,length,fallBarrier);
  if(t===null||t<.001||t>length-.0001)return;
  const b=fallBarrier.body,x=z.x+t*dx,p=z.z+t*dz;
  let nx=0,nz=0;
  if(b.r){
    nx=(x-b.x)/b.r;nz=(p-b.z)/b.r;
  }else{
    const u=Math.min(Math.abs(x-b.x0),Math.abs(x-b.x1));
    const v=Math.min(Math.abs(p-b.z0),Math.abs(p-b.z1));
    if(u<v)nx=-Math.sign(dx);else nz=-Math.sign(dz);
  }
  const offset=Math.min(dt*13,(length-t)*Math.max(0,-dx*nx-dz*nz));
  z.x+=nx*offset;z.z+=nz*offset;
  const v=z.dv,into=v[0]*nx+v[2]*nz;
  if(into<0){
    v[0]-=1.116*into*nx;v[2]-=1.116*into*nz;
    if(!z.landed&&into<-.88){
      z.pitchV*=.64;
      z.rollV+=clamp((nx*dz-nz*dx)*into*.33,-.6,.6);
    }
  }
}

// Integrate the fall at most 1/120 s at a time, including ground crossings.
// The old angle guard could miss the floor if a blast pitched the torso
// beyond horizontal while the feet were still airborne.
function stepFall(z,dt){
  const fl=z.floor||0;
  if(z.settled&&Math.abs(z.y-fl)<.001)return;
  const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
  const v=z.dv,sign=z.pitchSign;
  for(let j=0;j<steps;j++){
    const age=z.dieT-(steps-j-1)*h;
    const air=z.y>fl+.001||v[1]>0;
    if(air){z.y+=v[1]*h-4.905*h*h;v[1]-=9.81*h}
    if(z.y<=fl+.001&&v[1]<=0){z.y=fl;v[1]=0}
    const drag=air?.41:z.landed?11.4:5.36;
    const decay=Math.exp(-drag*h),travel=(1-decay)/drag;
    z.x+=v[0]*travel;z.z+=v[2]*travel;
    v[0]*=decay;v[2]*=decay;
    const turn=z.turnFall*(1-Math.exp(-7.24*h));
    z.yaw+=turn;z.turnFall-=turn;
    const lift=z.crumpleMode?zEase(age,.084,.345):1;
    if(z.crumpleMode)z.crumple=zEase(age,.021,.304);
    const th=Math.abs(z.pitch);
    if(air&&!z.landed){
      z.pitchV*=Math.exp(-1.36*h);
    }else{
      const g=(z.landed?8.51:2.82+8.74*Math.sin(th))/Math.max(.8,z.scale);
      z.pitchV+=g*h*sign*lift;
    }
    z.pitch+=h*z.pitchV*lift;
    if(sign*z.pitch>=1.5){
      z.pitch=sign*1.5;
      if(air)z.pitchV=0;
      else if(!z.landed){
        z.landed=true;z.contactAt=age;
        fallContact(z,Math.max(3.6,Math.abs(z.pitchV)),fl);
        z.pitchV=-sign*Math.min(.667,Math.abs(z.pitchV)*.121);
      }else z.pitchV=0;
    }
    z.roll=clamp(z.roll+z.rollV*h,-.53,.53);
    z.rollV*=Math.exp((z.landed?-15:-4.7)*h);
  }
  if(v[0]**2+v[2]**2<.00036)v[0]=v[2]=0;
  slideFall(z,dt);
  if(!(z._pq&&z.x===z._px&&z.y===z._py&&z.z===z._pz)){
    const x0=z.x,z0=z.z;
    pushOutCircle(z,.28*z.scale);
    z._px=z.x;z._py=z.y;z._pz=z.z;z._pq=z.x===x0&&z.z===z0;
  }
  z.settled=z.landed&&z.pitchV===0&&v[0]===0&&v[1]===0&&v[2]===0&&Math.abs(z.turnFall)<.002;
}

// Transfer the last heel and toe contacts from locomotion to the fall.
// As the torso tips, unload the trailing shoe first. The hinge solver uses
// the mesh's current root rotation, including any offset from a nearby wall.
function fallSupport(z){
  if(!z.rig||z.type==='boss'||z.crawl||(z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2>26**2)return;
  const feet=z.plants={};
  for(const k of LEG_SIDES){
    const [x,y,p]=z['ft'+k];
    if(Math.abs(x-z.x)+Math.abs(p-z.z)>1.53*z.scale||y<z.y-.34)continue;
    const floor=groundAt(x,p,z.y,.046);
    if(Math.abs(floor-z.y)>.23)continue;
    feet[k]={x,z:p,y:floor,start:clamp(y-floor,0,.31),tx:z.x,tz:z.z};
  }
}
const fallRoot=new THREE.Quaternion(),fallHip=new THREE.Vector3();
const fallUpper=new THREE.Quaternion(),fallLower=new THREE.Quaternion(),fallAnkle=new THREE.Quaternion();
function fallingLegs(z,r){
  const a=Math.abs(z.pitch),feet=z.plants;
  if(!feet||a>1.394||z.dieT>1.52)return;
  const mesh=r.mesh,b=r.B,hip=b.pelvis;
  const scale=z.scale,s=Math.sin(z.yaw),c=Math.cos(z.yaw);
  fallRoot.copy(mesh.quaternion).invert();
  for(const k of LEG_SIDES){
    const f=feet[k];if(!f)continue;
    const side=k==='L'?-1:1;
    const slip=zEase(a,.26,1.18);
    const load=zEase(z.dieT,.003,.082)*(1-zEase(a,side===z.side?.69:.86,1.39));
    if(!load)continue;
    const top=b['hip'+k],low=b['knee'+k],shoe=r.shoes[k],ankle=b['ankle'+k];
    fallHip.copy(top.position).applyQuaternion(hip.quaternion).add(hip.position);
    const pitch=clamp(z.pitch*(side===z.side?.93:.65),-.42,1.12);
    const end=pitch>0?shoe.toe:-shoe.heel;
    const sole=shoe.depth*Math.cos(pitch)+end*Math.sin(pitch);
    const roll=end*(1-Math.cos(pitch))+shoe.depth*Math.sin(pitch);
    const drag=.318+.682*slip;
    const x=f.x+(z.x-f.tx)*drag+s*scale*roll;
    const p=f.z+(z.z-f.tz)*drag+c*scale*roll;
    const step=side===z.side?0:z.fold*zEase(z.dieT,.042,.24)*(1-zEase(a,.74,1.23));
    const y=f.y+scale*(sole+step*.172)+f.start*(1-zEase(z.dieT,.004,.159));
    ikGoal.set(x-z.x,y-mesh.position.y,p-z.z).multiplyScalar(1/scale).applyQuaternion(fallRoot);
    ikHint.set(side*(.14+step*.36),.08,1);
    fallUpper.copy(top.quaternion);fallLower.copy(low.quaternion);fallAnkle.copy(ankle.quaternion);
    twoLink(top,low,hip.quaternion,fallHip,ikGoal,shoe.shin,ikHint);
    ankle.quaternion.copy(ikQ2).invert().multiply(fallRoot).multiply(qEuler(pitch,z.yaw+.055*side,0));
    top.quaternion.slerp(fallUpper,1-load);
    low.quaternion.slerp(fallLower,1-load);
    ankle.quaternion.slerp(fallAnkle,1-load);
  }
}

// Move a contact point along an arc around its closest joint. In the
// parent's space, the second row of the world transform is the plane
// normal. That keeps the solve valid for non-uniform shoulder scales.
const fallInverse=new THREE.Matrix4(),fallNormal=new THREE.Vector3();
const fallArm=new THREE.Vector3(),fallAxis=new THREE.Vector3();
function moveContact(joint,x,y,p,floor,limit,weight=0){
  if(y>=floor){
    if(!weight)return;
    floor=lerp(y,floor,weight);
  }
  if(Math.abs(floor-y)<.0005)return;
  const parent=joint.parent.matrixWorld,e=parent.elements;
  fallNormal.set(e[1],e[5],e[9]);
  fallInverse.copy(parent).invert();
  fallArm.set(x,y,p).applyMatrix4(fallInverse).sub(joint.position);
  const length=fallArm.length()*fallNormal.length();
  if(length<.001)return;
  const py=joint.matrixWorld.elements[13];
  const arc=Math.asin(clamp((floor-py)/length,-1,1))-Math.asin(clamp((y-py)/length,-1,1));
  fallAxis.crossVectors(fallArm,fallNormal);
  if(fallAxis.lengthSq()<1e-9)return;
  joint.quaternion.premultiply(fallUpper.setFromAxisAngle(fallAxis.normalize(),clamp(arc,-limit,limit)));
  joint.updateMatrix();joint.updateMatrixWorld(true);
}
// Rotate the foot or bend the knee about the local X hinge, staying on
// the same side of the arc as the incoming pose.
function catchSole(joint,e,shoe,y,lo,hi){
  const t=e[9]<0?shoe.toe:-shoe.heel,d=shoe.depth;
  const h=e[13]-e[5]*d+e[9]*t;
  if(h>=y)return;
  const m=joint.matrixWorld,a=m.elements;
  fallInverse.copy(m).invert();
  fallArm.set(e[12]-e[4]*d+e[8]*t,h,e[14]-e[6]*d+e[10]*t).applyMatrix4(fallInverse);
  const r=fallArm.y*a[5]+fallArm.z*a[9],s=fallArm.y*a[9]-fallArm.z*a[5];
  if(s<0&&lo===0)return;
  const phase=Math.atan2(s,r);
  const arc=phase-Math.sign(phase)*Math.acos(clamp((y-h+r)/Math.max(.001,Math.hypot(r,s)),-1,1));
  addRot(joint,clamp(arc,lo,hi),0,0);
  joint.updateMatrix();joint.updateMatrixWorld(true);
}
function fallLimits(z,r){
  if(z.wallPin||z.crawl||z.type==='boss'||(z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2>26**2)return;
  const B=r.B,s=z.scale,y=Math.min(z.floor||0,z.y)-(z.sink||0),tip=Math.abs(z.pitch);
  // At the bottom of its arc the direction of a joint correction
  // reverses. The pelvis has to ride over the planted foot or knee
  // here or the whole leg will kick sideways as the hip passes it.
  if(tip<1.44){
    let dy=0;
    for(const k of LEG_SIDES){
      const h=B['hip'+k].matrixWorld.elements,q=B['knee'+k].matrixWorld.elements;
      const reach=Math.hypot(h[12]-q[12],h[14]-q[14])/s;
      if(!z.fallBack)dy=Math.max(dy,(y+.056*s-q[13])*(1-zEase(reach,.096,.23)));
      if(tip<.78){
        const a=B['ankle'+k].matrixWorld.elements;
        const stance=Math.hypot(h[12]-a[12],h[14]-a[14])/s;
        dy=Math.max(dy,(y+r.shoes[k].depth*s-a[13])*(1-zEase(stance,.082,.24))*(1-zEase(tip,.56,.78)));
      }
    }
    if(dy>0){
      r.mesh.position.y+=Math.min(.093*s,dy);
      r.mesh.updateMatrix();r.mesh.updateMatrixWorld(true);
    }
  }
  // Let unsupported hands, boots and elbows settle separately after the
  // torso. The upper arm reaches the floor before the forearm rolls over.
  const rest=z.landed?zEase(z.dieT-z.contactAt,.027,.267):0;
  const clear=rest*(1-zEase(Math.abs(z.rag?.pitch||0),.04,.31));
  for(const k of LEG_SIDES){
    const ankle=B['ankle'+k],shoe=r.shoes[k],e=ankle.matrixWorld.elements;
    const d=shoe.depth;
    if(clear||e[13]-d*e[5]+Math.min(e[9]*shoe.toe,-e[9]*shoe.heel)<y-.001){
      if(tip<.75&&e[13]<y+d*s){
        moveContact(B['hip'+k],e[12],e[13],e[14],y+d*s,.209);
      }
      if(tip<1.17){
        const level=Math.atan2(e[9],e[5]);
        const turn=Math.min(Math.abs(level),.76)*(1-zEase(tip,.51,1.17));
        catchSole(ankle,e,shoe,y,-turn,turn);
      }
      if(tip>.61&&!z.fallBack)catchSole(B['knee'+k],e,shoe,y,0,.41*zEase(tip,.61,.87));
      const t=e[9]<0?shoe.toe:-shoe.heel;
      const h=e[13]-e[5]*d+e[9]*t;
      if(h<y-.001||clear)moveContact(B['hip'+k],e[12]-d*e[4]+e[8]*t,h,e[14]-d*e[6]+e[10]*t,y,.29,clear);
    }
    const kn=B['knee'+k].matrixWorld.elements;
    if(kn[13]<y+.055*s)moveContact(B['hip'+k],kn[12],kn[13],kn[14],y+.055*s,.256);
    if(tip<1.27&&e[13]-e[5]*d+Math.min(e[9]*shoe.toe,-e[9]*shoe.heel)<y-.003){
      // The knee may have cleared a floor higher than the plant. Bring
      // the trailing shoe back over the same plane.
      catchSole(B['knee'+k],e,shoe,y,0,.39);
    }
    const g=B['grip'+k]?.matrixWorld.elements;
    if(!g)continue;
    const a=B['shoulder'+k],b=B['elbow'+k].matrixWorld.elements;
    const l=g[5]>0?.076:0;
    moveContact(a,g[12]-l*g[4],g[13]-l*g[5],g[14]-l*g[6],y+.024*s,.74,clear*.75);
    moveContact(a,b[12],b[13],b[14],y+.052*s,.54,clear);
    if(clear){
      const j=g[5]>0?.076:0;
      moveContact(B['elbow'+k],g[12]-j*g[4],g[13]-j*g[5],g[14]-j*g[6],y+.032*s,.79,clear*clear);
    }
  }
}

// A small angular spring follows the simulated fall, independent of draw
// rate. Keep the existing collision, root momentum and lifetime authoritative.
function collapseFollow(z, r, P, dt, w) {
  if (z.crawl || z.wallPin || z.type === 'boss') return 0;
  const B = r.B, back = z.fallBack, angle = Math.abs(z.pitch);
  const ground=1-zEase(z.y-(z.floor||0),.027,.284);
  const reach=zEase(angle,.07,.85)*w,land=zEase(angle,.83,1.49)*w*ground;
  const near = GAME.state === 'lab' || (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2 < 18 ** 2;
  let lag = 0;
  if (near && z.dieT < 1.7) {
    const a = z.follow || (z.follow = { x: 0, v: 0, struck: false });
    if (!a.struck && angle > 1.44 && ground>.84) {
      a.struck = true;
      a.v = 3.3 * z.pitchSign;
    }
    const target = a.struck ? 0 : clamp(-z.pitchV * 0.068, -0.35, 0.35);
    const n = Math.min(8, Math.ceil(dt * 90));
    for (let i = 0; i < n; i++) {
      const h = Math.min(1 / 60, dt / n);
      a.v += ((target - a.x) * 182 - a.v * 16) * h;
      a.x = clamp(a.x + h * a.v, -0.38, 0.38);
    }
    lag = a.x;
  }
  const guard = reach * (1 - land);
  blendRot(B.spine, reach, (back ? -0.136 : 0.137) * land + 0.12 * guard + 0.38 * lag, 0.15 * z.side, 0);
  blendRot(B.neck, reach, (back ? -0.048 : 0.036) + lag, z.side * (0.21 + 0.81 * land), 0.1 * z.side);
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1, leading = side === z.side;
    const protect = back ? -0.54 : -1.57;
    const rest = back ? .201+side*z.side*.08 : .057;
    blendRot(B['shoulder' + k], reach, lerp(protect, rest, land) + lag * 0.5,
      0, side * (leading ? 0.63 : 1.12));
    blendRot(B['elbow' + k], reach, -0.12 - 0.84 * guard - (leading ? 0.08 : 0), -side * 0.16, 0);
    blendRot(B['hip' + k], land, back ? -0.34 : 0.014, 0, side * (leading ? 0.17 : 0.06));
    blendRot(B['knee' + k], land, (back ? 0.35 : 0.133) + (leading ? 0.16 : 0), 0, 0);
  }
  // A prone root rotated around the soles otherwise buries the chest.
  // Ease out the secondary roll at impact. No offsets on game colliders.
  P.rootRz *= 1 - 0.81 * land;
  if(near&&land>0)ragContacts(z,r,P,dt,land);
  return land * 0.091 * z.scale;
}

// Damped hinge constraints are integrated after the death pose. The falling
// torso sweeps ahead of the feet. Static collision uses the game's broad phase,
// including car hulls, low steps and the terrain supplied by the motion lab.
function ragContacts(z,r,P,dt,land){
  const B=r.B,sgn=z.pitchSign;
  const state=z.rag||(z.rag={pitch:0,roll:0,L:{a:0,v:0,k:0,u:0},R:{a:0,v:0,k:0,u:0}});
  const scale=z.scale,dx=Math.sin(z.yaw)*sgn,dz=Math.cos(z.yaw)*sgn;
  const y=z.floor||0,step=Math.min(dt,.05);
  if(z.dieT<1.84){
    const t=rayWorld(z.x,y+.39*scale,z.z,dx,0,dz,1.76*scale);
    const top=groundAt(z.x+dx*scale*1.23,z.z+dz*scale*1.23,y+.14,.11);
    const slope=clamp((top-y)/(scale*1.28),-.23,.32);
    const stop=t===null?0:clamp(1-t/(scale*1.76),0,1);
    const target=stop>0?Math.max(slope,Math.acos(1-stop)*.79):slope;
    state.pitch=lerp(state.pitch,target,1-Math.exp(-step*17));
    state.roll=lerp(state.roll,stop*z.side*.52,1-Math.exp(-step*12));
    for(const side of LEG_SIDES){
      const h=state[side],s=side==='L'?-1:1;
      const ax=z.x+(dx*1.19-dz*.53*s)*scale,az=z.z+(dz*1.19+dx*.53*s)*scale;
      const elbow=groundAt(ax,az,y+.18,.095);
      const knee=groundAt(z.x+dx*.51-dz*s*.14,z.z+dz*.51+dx*s*.14,y,.057);
      const armTarget=clamp((elbow-y)*1.95+stop*.66+.085*Math.abs(z.pitchV),0,1.08);
      const kneeTarget=clamp((knee-y)*2.6+stop*.36+.058*Math.abs(z.pitchV),0,.91);
      const n=Math.ceil(step*90);
      for(let j=0;j<n;j++){
        const d=step/n;
        h.v+=((armTarget-h.a)*177-13*h.v)*d;
        h.u+=((kneeTarget-h.k)*129-10*h.u)*d;
        h.a=clamp(h.a+h.v*d,0,1.23);h.k=clamp(h.k+h.u*d,0,1.04);
      }
    }
  }
  P.rootRx-=sgn*state.pitch*land;P.rootRz+=state.roll*land;
  for(const side of LEG_SIDES){
    const h=state[side];
    addRot(B['elbow'+side],-h.a*land,0,0);
    addRot(B['knee'+side],h.k*land,0,0);
    addRot(B['hip'+side],-.53*h.k*land,0,0);
  }
  addRot(B.spine,-.32*sgn*state.pitch*land,0,0);
}
