// A Spitter can see through a shutter gap that its lob can't clear.
// Choose the arc before the wind-up. If neither path works, move to
// another firing position. The target stays fixed from the first cue.
const ZPROJ=[];
function lobClear(x,y,z,target,speed){
  const dx=target.x-x,dz=target.z-z,dy=target.y+1.1-y;
  const duration=Math.hypot(dx,dz)/speed;
  // Keep the gap between each chord and the ballistic curve under 8 mm.
  const n=Math.ceil(duration*13);
  let ox=x,oy=y,oz=z;
  for(let i=1;i<=n;i++){
    const f=i/n;
    const px=x+dx*f,py=y+dy*f+4.75*duration*duration*f*(1-f),pz=z+dz*f;
    const u=px-ox,v=py-oy,w=pz-oz;
    if(rayWorld(ox,oy,oz,u,v,w,Math.hypot(u,v,w))!==null)return false;
    ox=px;oy=py;oz=pz;
  }
  return true;
}
function lobSpeed(z,p,x=z.x,w=z.z){
  const d=Math.hypot(x-p.x,w-p.z);
  const h=z.y+1.47*z.scale;
  if(lobClear(x,h,w,p,13))return 13;
  const low=Math.min(18,d/.46);
  return low>13.1&&lobClear(x,h,w,p,low)?low:0;
}
function spitLane(z,p,retreat){
  const dx=p.x-z.x,dz=p.z-z.z,d=Math.hypot(dx,dz)||.001;
  for(const side of [z.side,-z.side]){
    const x=z.x+(side*dz-(retreat?.32:0)*dx)*1.95/d;
    const w=z.z+(-side*dx-(retreat?.32:0)*dz)*1.95/d;
    if(!walkLane(z.x,z.z,z.y,x,w,.318))continue;
    if(retreat||lobSpeed(z,p,x,w))return {x,z:w,t:1.32};
  }
  return null;
}
function updateSpitter(z,dt,p){
  const dx=p.x-z.x,dz=p.z-z.z,dist=Math.hypot(dx,dz)||.001;
  const inRange=dist>=6&&dist<=18;
  const aim=z.state==='attack'&&z.spitAim;
  z.spitCd-=dt;
  if(dist<=18&&(z.losT-=dt)<=0){
    z.losT=.21;z.los=hasLineOfSight(z,p);
    if(!aim&&dist<7.7&&z.los&&!z.firingLane&&
        !walkLane(z.x,z.z,z.y,z.x-dx*1.36/dist,z.z-dz*1.36/dist,.318)){
      z.firingLane=spitLane(z,p,true);
    }
  }
  let spdK=1;
  if(z.firingLane&&((z.firingLane.t-=dt)<=0||Math.hypot(z.firingLane.x-z.x,z.firingLane.z-z.z)<.35))
    z.firingLane=null;
  if(aim){
    spdK=0;_rt[0]=aim.x;_rt[1]=aim.z;
  }else if(z.firingLane){
    _rt[0]=z.firingLane.x;_rt[1]=z.firingLane.z;
  }else if(dist>18||!z.los||z.closeLane>0){
    z.closeLane=Math.max(0,(z.closeLane||0)-dt);
    spdK=zRoute(z,dt,p,dist,1.6,false);
  }else if(dist<8){
    _rt[0]=z.x-dx;_rt[1]=z.z-dz;
  }else if(dist<=16){
    spdK=.12;_rt[0]=p.x;_rt[1]=p.z;
  }else spdK=zRoute(z,dt,p,dist,1.6,false);
  const spd=z.speed*zSlowK(z)*(z.wade||1)*(1-z.flinch*.6)*spdK;
  zLocomote(z,dt,_rt[0],_rt[1],spd,aim||(dist<=18&&z.los?p:null),2.2);
  z.phase+=dt*5.2*(z.mv>.1?1:.2);
  if(z.state==='walk'&&inRange&&z.spitCd<=0&&z.los&&zAtkK(z)>0&&
      GAME.state==='playing'&&Math.abs(wrapA(Math.atan2(dx,dz)-z.yaw))<.57&&hasLineOfSight(z,p)){
    const speed=lobSpeed(z,p);
    if(!speed){
      z.firingLane=spitLane(z,p,false);
      if(!z.firingLane)z.closeLane=.67;
      z.spitCd=.45;
      return;
    }
    z.firingLane=null;z.closeLane=0;
    infectedCall(z,'gargle',3);
    z.spitAim={x:p.x,y:p.y,z:p.z,speed};
    z.state='attack';z.atkT=0;z.hitDone=false;
  }
  if(z.state!=='attack')return;
  const k=zAtkK(z)/1.1;
  z.atkT+=dt*k;
  if(!z.hitDone&&z.atkT>=.5){
    z.hitDone=true;
    z.spitDelay=k>0?clamp(dt-(z.atkT-.5)/k,0,dt):dt;
    z.spitCd=rand(2.6,4.2);
  }
  if(z.atkT>=1){z.state='walk';z.spitAim=null}
}
function acidMouth(z){
  const r=z.rig,f=r?.mz?.face;
  if(f)return M4.pt(r.B.neck.matrixWorld.elements,f[0],f[5]-.011,f[6]+.012,[0,0,0]);
  const d=.21*z.scale;
  return [z.x+Math.sin(z.yaw)*d,z.y+1.48*z.scale,z.z+Math.cos(z.yaw)*d];
}
// Incline the jaw towards the initial tangent of the selected arc.
// Work in the neck parent's frame so a leaned torso and individual
// shoulder rolls don't redirect the launch. Use the finished head pose
// for damage, the valve and the actual mouth position.
function aimLob(z,r){
  const p=z.spitAim,t=z.atkT;
  const phase=zEase(t,.21,.467)*(1-zEase(t,.56,.914));
  if(!p||phase<=0)return;
  const b=r.B.neck,[x,y,w]=acidMouth(z);
  const dx=p.x-x,dz=p.z-w,dt=Math.hypot(dx,dz)/p.speed;
  const U=r.mouthFrame??={
    normal:new THREE.Vector3(),tangent:new THREE.Vector3(),basis:new THREE.Matrix4(),
    turn:new THREE.Quaternion(),offset:new THREE.Quaternion()
  };
  const local=U.basis.copy(b.parent.matrixWorld).invert();
  U.normal.set(0,0,1).applyQuaternion(b.quaternion);
  U.tangent.set(dx,p.y+1.1-y+4.75*dt*dt,dz).transformDirection(local);
  U.turn.setFromUnitVectors(U.normal,U.tangent);
  const off=U.offset.identity(),angle=off.angleTo(U.turn);
  const weight=phase*(1-z.flinch*.78)*Math.min(1,.817/Math.max(.001,angle));
  b.quaternion.premultiply(off.slerp(U.turn,weight));
  b.updateMatrix();b.updateMatrixWorld(true);
}
// Release after the current tick's pose, even if this body is behind
// the camera. Never steer the projectile once it leaves the mouth.
function releaseSpit(z){
  const p=z.spitAim,delay=z.spitDelay;
  z.spitDelay=null;
  if(!p||z.dead||z.state!=='attack'||zAtkK(z)<=0)return;
  const [x,y,w]=acidMouth(z);
  const dx=p.x-x,dz=p.z-w,t=Math.max(.08,Math.hypot(dx,dz)/p.speed);
  const vx=dx/t,vz=dz/t,vy=(p.y+1.1-y)/t+4.75*t;
  ZPROJ.push({x,y,z:w,vx,vy,vz,t:0,delay,dmg:9*(1+Math.max(0,GAME.wave-1)*.02)});
  AUD.spit(PLAYER.at(x,w,y));
  for(let i=0;i<4;i++)
    fxVapour(x,y,w,vx*.18,vy*.1+.52,vz*.18,.32,.051,.39,ACID_MIST,.49);
}
// First contact along a chord. Use relative velocity when both bodies
// move. Intersecting two paths at different times is still a miss.
function acidEntry(x,y,z,u,v,w,r){
  const c=x*x+y*y+z*z-r*r;
  if(c<=0)return 0;
  const b=x*u+y*v+z*w;
  if(b>=0)return Infinity;
  const a=u*u+v*v+w*w,d=b*b-a*c;
  return d>=0?c/(-b+Math.sqrt(d)):Infinity;
}
// Use this chord's share of the player's movement, including both cap
// heights during a crouch. A near miss on a long frame should also be
// a near miss when the same dodge is played back at a higher tick rate.
function acidPlayer(x,y,z,u,v,w,lo,hi,dl,dh){
  const t=acidEntry(x,0,z,u,0,w,.44);
  if(t<=1&&y+(v-dl)*t>=lo&&y+(v-dh)*t<=hi)return t;
  return Math.min(acidEntry(x,y-lo,z,u,v-dl,w,.44),acidEntry(x,y-hi,z,u,v-dh,w,.44));
}
// Find the first solid or player along each flight before tracing any
// arrows. This bounds the shared interval even on a long render frame.
function prepareAcid(dt,X=PLAYER.x,Y=PLAYER.y,Z=PLAYER.z,H=PLAYER.eyeH){
  const f=dt>0?1/dt:0;
  const vx=(PLAYER.x-X)*f,vy=(PLAYER.y-Y)*f,vz=(PLAYER.z-Z)*f;
  const high=(PLAYER.eyeH-H)*f+vy;
  for(const a of ZPROJ){
    a.stop=Math.max(0,Math.min(dt-a.delay,3-a.t));
    a.hit=a.t+a.stop>=3?'spent':null;
    let x=a.x,y=a.y,z=a.z;
    for(let l=0;l<a.stop;){
      const end=Math.min(l+1/90,a.stop),s=end-l;
      const u=a.vx*s,v=(a.vy-4.75*(end+l))*s,w=a.vz*s;
      const d=Math.hypot(u,v,w);
      const wall=rayWorld(x,y,z,u,v,w,d);
      let first=wall===null?Infinity:wall/d;
      if(y<=.02)first=0;
      else if(y+v<=.02)first=Math.min(first,(.02-y)/v);
      if(GAME.state==='playing'&&!PLAYER.dead){
        const age=a.delay+l;
        const qx=X+age*vx,qz=Z+age*vz,lo=Y+.29+vy*age,hi=Y+H-.11+high*age;
        const t=acidPlayer(x-qx,y,z-qz,u-vx*s,v,w-vz*s,lo,hi,vy*s,high*s);
        if(t<first&&t<=1){
          const px=x+t*u,py=y+t*v,pz=z+t*w;
          const dx=qx+vx*t*s-px,dz=qz+vz*t*s-pz;
          const dy=clamp(py,lo+vy*t*s,hi+high*t*s)-py;
          if(rayWorld(px,py,pz,dx,dy,dz,Math.hypot(dx,dy,dz))===null){
            a.stop=l+s*t;a.hit='player';break;
          }
        }
      }
      if(first<=1){a.stop=l+s*first;a.hit='wall';break}
      x+=u;y+=v;z+=w;l=end;
    }
  }
}
// A cut does not count as a kill, deflect the arrow, consume its
// through-shot or prematurely set off an explosive arrow.
function cutAcid(shaft,offset,elapsed,g){
  for(const a of ZPROJ){
    const lo=Math.max(a.delay,offset),hi=Math.min(a.delay+a.stop,offset+elapsed);
    if(hi<=lo)continue;
    const t=lo-a.delay,s=lo-offset,d=hi-lo;
    const ox=a.x+a.vx*t,oy=a.y+(a.vy-4.75*t)*t,oz=a.z+a.vz*t;
    const x=shaft.x+shaft.vx*s-ox,y=shaft.y+(shaft.vy-.5*g*s)*s-oy,z=shaft.z+shaft.vz*s-oz;
    const u=shaft.vx-a.vx,v=shaft.vy-g*(s+.5*d)-a.vy+9.5*(t+.5*d),w=shaft.vz-a.vz;
    // Moving surface radius including folds and the cutting edges.
    const tau=acidEntry(x,y,z,u,v,w,.105);
    if(tau>d)continue;
    const dx=x+tau*u,dy=y+tau*v,dz=z+tau*w;
    if(rayWorld(ox+a.vx*tau,oy+(a.vy-9.5*t-4.75*tau)*tau,oz+a.vz*tau,
        dx,dy,dz,Math.hypot(dx,dy,dz))!==null)continue;
    a.stop=t+tau;a.hit='cut';
  }
}
function updateZProj(){
  for(let i=ZPROJ.length-1;i>=0;i--){
    const a=ZPROJ[i],t=a.stop;
    a.x+=a.vx*t;a.y+=(a.vy-4.75*t)*t;a.z+=a.vz*t;
    a.vy-=9.5*t;a.delay=0;
    const last=a.t;
    a.t+=t;
    if(a.hit){
      if(a.hit==='player')PLAYER.hurt(a.dmg,a.x,a.z,'Spitter acid');
      if(a.hit!=='spent')acidSplash(a);
      ZPROJ.splice(i,1);continue;
    }
    if(Math.floor(last*42)!==Math.floor(a.t*42)){
      acidDrop(a.x,a.y,a.z,a.vx*.28+fxRange(-.6,.6),a.vy*.28+fxRange(-.62,.52),
        a.vz*.28+fxRange(-.6,.6),fxRange(.009,.023),.24);
    }
  }
}
const ACID_DROPS=[.36,.74,.093],ACID_MIST=[.344,.512,.109];
function acidDrop(x,y,z,vx,vy,vz,size,life){
  const p=emit(x,y,z,vx,vy,vz,life,ACID_DROPS,size,9.81,.69,0,.87);
  const shade=fxRange(.56,1.39);
  p.r*=shade;p.g*=shade;p.b*=shade;
  p.mode=FX_SPRAY;p.floor=groundAt(x,z,y-.29,.006)+.01;
}
function acidSplash(a){
  const {x,y,z,vx,vy,vz}=a,cut=a.hit==='cut';
  const r=1/Math.hypot(vx,vy,vz),dir=[vx*r,vy*r,vz*r];
  let normal=dir.map(v=>-v),spot=null;
  if(a.hit==='wall'){
    spot=contactSurface(x,y,z,dir,.22);
    if(spot){
      const {nx,ny,nz}=spot;
      normal=[nx,ny,nz];
      const w=.546+fxRand()*.073;
      if(Math.abs(ny)<.81){
        // Local up points against projected gravity, even on slopes.
        const down=new THREE.Vector3(nx*ny,ny*ny-1,nz*ny).normalize();
        const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(nx,ny,nz));
        const delta=.343*w;
        const mark={...spot,x:spot.x+delta*down.x,y:spot.y+delta*down.y,z:spot.z+delta*down.z};
        down.applyQuaternion(q.invert());
        imprint(mark,w,w*1.72,Math.atan2(down.x,-down.y),13,1,1,.86,6.7);
      }else imprint(spot,w,w,fxRand()*TAU,12,1,1,.86,6.7);
    }
  }
  const [nx,ny,nz]=normal;
  const spread=cut?.9:1;
  const ox=spot?.x??x,oy=spot?.y??y,oz=spot?.z??z;
  for(let i=0;i<18;i++){
    const u=fxRange(-2.84,2.84),v=fxRange(-2.12,3.56),w=fxRange(-2.84,2.84);
    const b=cut?0:Math.max(0,-u*nx-v*ny-w*nz)+fxRange(.24,1.72);
    acidDrop(ox,oy,oz,u+nx*b,v+ny*b,w+nz*b,fxRange(.014,.038)*spread,fxRange(.19,.44));
  }
  for(let i=0;i<6;i++){
    const k=fxRand();
    fxVapour(ox+.041*nx,oy+.041*ny,oz+.041*nz,
      .36*nx+fxRange(-.48,.48),.27+.68*k+.38*ny,.36*nz+fxRange(-.48,.48),
      .38+.31*k,.086+.12*k,.74,ACID_MIST,cut?.47:.34);
  }
  flashLight(ox+.08*nx,oy+.08*ny,oz+.08*nz,[.44,.96,.166],cut?3.7:2.36,.18);
  AUD.sizzle(PLAYER.at(ox,oz,oy),cut);
}
// One pinched, irregular surface, with a rounded front and a thinning
// ligament at the rear. A shared ring at every section keeps the normals
// continuous across the folds. Material 60 uses transmitted light.
function acidMesh(){
  const g=new Geo(),sides=24,profile=[
    [.638,0],[.62,.142],[.546,.282],[.438,.37],[.293,.432],
    [.139,.47],[-.012,.486],[-.17,.437],[-.289,.416],
    [-.438,.321],[-.52,.247],[-.659,.192],[-.796,.119],
    [-.889,.058],[-1.051,.053],[-1.127,.089],[-1.214,.066],[-1.27,0]
  ];
  let last=0;
  for(let j=0;j<profile.length;j++){
    const [z,r]=profile[j],tail=Math.max(0,-z),row=g.n;
    const cx=tail*(.056*Math.cos(8*z)+.078),cy=.046*Math.sin(z*5)+.015*Math.cos(z*13);
    for(let i=0;i<(r?sides:1);i++){
      const a=i*TAU/sides;
      const fold=Math.sin(a*3+z*4)*.094+Math.cos(a*5-z*3)*.068+Math.sin(a*7+z*8)*.042;
      const radius=r*(1+fold);
      const crest=.5+.5*Math.cos(a*3+z*4);
      g._vert(null,cx+radius*Math.cos(a),cy+radius*Math.sin(a),
        z+r*.08*Math.cos(a*4+z*3),0,0,1,[.68+.21*crest,.78+.28*crest,.49],.56+.39*crest,60);
    }
    if(j)for(let i=0;i<sides;i++){
      const k=(i+1)%sides;
      if(j===1)g.i.push(last,row+i,row+k);
      else if(!r)g.i.push(last+i,row,last+k);
      else g.i.push(last+i,row+i,last+k,last+k,row+i,row+k);
    }
    last=row;
  }
  const shape=g.build();
  shape.computeVertexNormals();
  return shape;
}
MESH.acid=acidMesh();
function drawZProj(){
  for(const a of ZPROJ){
    const {vx,vy,vz,t}=a;
    const yaw=Math.atan2(vx,vz),speed=Math.hypot(vx,vz);
    // Constrict at the lips and spread on leaving the mouth. Detached
    // droplets lose horizontal speed and fall behind the larger mass.
    for(let i=0;i<7;i++){
      const k=i===0?0:.0089+i*.00597;
      if(k>t)break;
      const wave=Math.sin(19*t+i*2.72);
      const size=(i===0?.156:.056-i*.0059)*(.46+.54*zEase(t,.001,.04));
      const side=i?(i%2?-1:1)*(.058+.024*wave+i*.011):0;
      const h=i?.077*Math.sin(i*4+t*.47)-i*.007:0;
      const roll=i*3.82+t*6.41;
      const m=M4.trs(poolM(),a.x-vx*k+Math.cos(yaw)*side,a.y-(vy+4.75*k)*k+h,a.z-vz*k-Math.sin(yaw)*side,
        -Math.atan2(vy+9.5*k,speed),yaw,roll,
        size*(1+.092*wave),size*(1-.092*wave),size*(i?.69:1.03-.085*wave));
      drawItem(MESH.acid,m,[.245,.408,.018],[.429,.974,.057]);
    }
  }
}
