// First person leg rig. This reads the existing movement and step clock.
// Positions are render data only: none feed back into aiming or collisions.
const ARCHER={
  active:false,valid:false,shadow:null,tuck:0,loss:0,
  feet:[-1,1].map(side=>({side,plant:false,hip:[0,0,0],knee:[0,0,0],ankle:[0,0,0],sole:[0,0,0]}))
};
function resetArcher(){
  ARCHER.valid=false;
  ARCHER.tuck=ARCHER.loss=0;
  for(const f of ARCHER.feet)f.plant=false;
}
// Fold the joint in its local forward plane. Guard the pole projection when
// the limb lines up with it, and never ask the foot to stretch a long bone.
function kneeBetween(a,b,k,x,z){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const dist=Math.max(.001,Math.hypot(dx,dy,dz));
  const ax=dx/dist,ay=dy/dist,az=dz/dist,cos=ax*x+az*z;
  const h=(dist*dist+.438**2-.432**2)/(2*dist);
  const bend=Math.sqrt(Math.max(0,.438**2-h*h));
  const t=bend/(Math.hypot(x-cos*ax,cos*ay,z-cos*az)||1);
  k[0]=a[0]+h*ax+t*(x-cos*ax);
  k[1]=a[1]+h*ay-t*cos*ay;
  k[2]=a[2]+h*az+t*(z-cos*az);
}
// A half stride covers about a metre in a crouch, 1.54 m at 5.4 m/s
// and 2.10 m in a sprint. Tie phase to distance instead of frame rate.
function strideDistance(speed){return 2*(.51+.19*Math.min(speed,10))}
function archerStride(dt){
  const A=ARCHER,P=PLAYER,c=Math.cos(P.yaw),s=Math.sin(P.yaw);
  const fresh=!A.valid||Math.hypot(A.x-P.x,A.y-P.y,A.z-P.z)>.84;
  A.x=P.x;A.y=P.y;A.z=P.z;A.valid=true;
  const walk=Math.min(1,BOW.walkAmt),speed=Math.hypot(P.vx,P.vz);
  const right=(c*P.vx-s*P.vz)/Math.max(.3,speed),forward=(-s*P.vx-c*P.vz)/Math.max(.3,speed);
  const turn=1-Math.exp(-dt*15);
  A.side=fresh?right:lerp(A.side,right,turn);
  A.fwd=fresh?forward:lerp(A.fwd,forward,turn);
  const run=BOW.sprintAmt,crouch=P.crouch,cam=SETTINGS.camera==='body'?FIELD_CAM.compression:0;
  const airborne=P.grounded?0:clamp(.49+P.vy*.105,0,1);
  A.tuck=P.grounded||fresh?airborne:lerp(A.tuck,airborne,1-Math.exp(-dt*21));
  // The harness lens sits forward of the hips. Keep the body behind the
  // aiming origin when the archer leans over the bow.
  const hipBack=.249+crouch*.084-.031*walk;
  const height=.958-.428*crouch-.044*walk-.014*Math.cos(BOW.walkPhase*2)*walk-.61*cam;
  A.hipX=P.x+s*hipBack; A.hipZ=P.z+c*hipBack;
  const stride=strideDistance(speed);
  const step=.312*walk*(1-.24*crouch+.06*run)*(1-.64*Math.abs(A.side));
  const stance=step*2/stride;
  const ground=P.y-(P.sink||0);
  let drop=0;
  for(const f of A.feet){
    const sign=f.side,phase=(BOW.walkPhase/TAU+(sign>0?.5:0))%1;
    const lift=clamp((phase-stance)/(1-stance),0,1),t=lift*lift*(3-2*lift);
    // Heel strike is at phase zero, exactly when updatePlayer plays a step.
    const travel=phase<=stance?step-phase*stride:step*(2*t-1-2.45*lift*(1-lift)*(1-2*lift));
    const swing=Math.sin(Math.PI*lift),rise=swing*swing*(.206+.061*run)*walk;
    const out=sign*(.161+.037*crouch+.019*swing*walk)+A.side*travel;
    const back=.116-A.fwd*travel+sign*.074*(1-walk)+sign*.142*A.tuck;
    const x=P.x+c*out+s*back,z=P.z-s*out+c*back;
    const angle=P.yaw-sign*(.205+.157*crouch-.072*walk);
    const plant=P.grounded&&phase<=stance&&speed>1.15;
    const slip=Math.hypot(x-f.sole[0],z-f.sole[2]);
    if(fresh||!plant||!f.plant||slip>.142){
      f.sole[0]=x; f.sole[2]=z; f.yaw=angle;
    }
    f.plant=plant;
    const floor=P.grounded&&!P.wading?groundAt(f.sole[0],f.sole[2],P.y+.01,.074):P.y;
    // On a ledge let the unsupported boot hang over it, not reach the floor below.
    f.surface=floor;
    const level=clamp(floor-P.y,-.085,.29);
    f.grade=fresh?level:level>f.grade?level:lerp(f.grade,level,turn);
    f.roll=walk*(.11*Math.cos(lift*Math.PI*2)-.46*swing)*Math.min(1,lift*9,(1-lift)*11)-.32*A.tuck;
    f.sole[1]=ground+f.grade+.009+rise+A.tuck*(sign<0?.211:.086)+Math.max(0,-f.roll)*.19;
    f.ankle[0]=f.sole[0]+.087*Math.sin(f.yaw)*Math.sin(f.roll);
    f.ankle[1]=f.sole[1]+.087*Math.cos(f.roll);
    f.ankle[2]=f.sole[2]+.087*Math.cos(f.yaw)*Math.sin(f.roll);
    f.hip[0]=A.hipX+sign*.103*c; f.hip[2]=A.hipZ-sign*.103*s;
    const reach2=.868**2-(f.hip[0]-f.ankle[0])**2-(f.hip[2]-f.ankle[2])**2;
    drop=Math.max(drop,height+ground-f.ankle[1]-Math.sqrt(Math.max(0,reach2)));
  }
  A.loss=fresh?drop:Math.max(drop,lerp(A.loss,drop,turn));
  A.hipY=ground+height-A.loss;
  for(const f of A.feet){
    f.hip[1]=A.hipY;
    const a=f.yaw-f.side*(.085+crouch*.19);
    kneeBetween(f.hip,f.ankle,f.knee,-Math.sin(a),-Math.cos(a));
  }
}

function drawArcher(){
  const A=ARCHER,P=PLAYER;
  A.active=(GAME.state==='playing'||GAME.state==='paused')&&!DBG.noVM&&SETTINGS.camera!=='classic';
  if(!A.active&&!R3.warming&&!R3.primeBatches){
    if(A.shadow)A.shadow.visible=false;
    return;
  }
  if(!A.valid||Math.abs(P.x-A.x)+Math.abs(P.z-A.z)>.9)archerStride(0);
  // Legs use the world camera, light field, reflections, shadows and depth.
  // Suppress their high-frequency geometry outside the camera's lower cone.
  const visible=A.active&&P.pitch<-.285+P.crouch*.137;
  if(visible||R3.warming||R3.primeBatches)for(const f of A.feet){
    const ref=[Math.sin(f.yaw),0,Math.cos(f.yaw)];
    drawItem(MESH.nqBoot,M4.trs(poolM(),...f.sole,f.roll,f.yaw,0,1,1,1),UNPAINTED,null);
    drawItem(MESH.nqShin,M4.align(poolM(),...f.ankle,...f.knee,1,1,...ref),UNPAINTED,null);
    drawItem(MESH.nqThigh,M4.align(poolM(),...f.knee,...f.hip,1,1,...ref),UNPAINTED,null);
  }
  if(visible||R3.warming||R3.primeBatches){
    const height=clamp((P.eyeH+P.y-(P.sink||0)-A.hipY-.112)/.55,.54,1.12);
    drawItem(MESH.nqHarness,M4.trs(poolM(),A.hipX,A.hipY,A.hipZ,0,P.yaw,0,1,height,1),UNPAINTED,null);
  }
  castArcher(A,!visible);
}

// An articulated shadow caster is only visible to the light cameras. This
// keeps the head out of the lens and avoids duplicating the high-detail bow
// in up to seven depth passes. Its targets come from the active viewmodel.
function castArcher(A,simpleLegs){
  if(!A.shadow){
    const proxy=A.shadow=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,10,7),
      new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide}),40);
    proxy.name='archer-shadow';
    proxy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    proxy.matrixAutoUpdate=false; proxy.frustumCulled=false;
    proxy.layers.set(STREET_CAST.layer); proxy.castShadow=true;
    scene.add(proxy);
  }
  const mesh=A.shadow,P=PLAYER;
  const c=Math.cos(P.yaw),s=Math.sin(P.yaw),y=P.y+P.eyeH-(P.sink||0);
  let n=0;
  function segment(a,b,w,d=w,over=.04){
    const m=M4.align(poolM(),...a,...b,w,d,s,0,c);
    const k=1+over/Math.max(.004,Math.hypot(m[4],m[5],m[6]));
    m[4]*=k; m[5]*=k; m[6]*=k;
    mesh.instanceMatrix.array.set(m,16*n++);
  }
  const pt=(u,h,r)=>[P.x+c*u+s*r,y+h,P.z-s*u+c*r];
  if(simpleLegs)for(const f of A.feet){
    segment(f.hip,f.knee,.181,.195,.099);
    segment(f.knee,f.ankle,.139,.157,.099);
    segment(f.ankle,[f.sole[0]-.176*Math.sin(f.yaw),f.sole[1]+.049,f.sole[2]-.176*Math.cos(f.yaw)],.138,.122,.174);
  }
  const hip=[A.hipX,A.hipY,A.hipZ],neck=pt(0,-.148,.075);
  segment(hip,neck,.423,.339,.196);
  segment(pt(-.182,-.195,.094),pt(.182,-.195,.094),.25,.236,.147);
  segment(pt(0,-.213,.063),pt(0,.112,.048),.206,.241,.069);
  segment(pt(.016,-.47,.243),pt(.016,-.215,.22),.373,.233,.211);
  segment(pt(0,-.421,.116),hip,.346,.277,.197);
  // Quiver tube and a fan of shafts above the shoulder.
  segment(pt(-.115,-.495,.265),pt(.165,-.134,.286),.136,.134,.128);
  if(P.ammo?.[0])for(const j of [-1,0,1])segment(pt(.118,-.23,.286),pt(.28+j*.076,.084-j*.03,.31),.021,.021);
  const hand=M4.pt(_bm,0,-.035,.014,[]);
  for(const sign of [-1,1]){
    const palm=sign===-1?hand:BOW.handWorld;
    const shoulder=pt(.187*sign,-.191,.069);
    const elbow=pt(sign*(sign>0?.32:.21),-.39+.141*BOW.draw,-.193+.34*(sign===1?BOW.draw:0));
    const rest=pt(.11*sign,-.137,sign===1?-.457:-.62);
    for(let j=0;j<3;j++)elbow[j]+=.52*(palm[j]-rest[j]);
    segment(shoulder,elbow,.13,.14,.098);
    segment(elbow,palm,.107,.116,.074);
    segment(palm,[palm[0],palm[1]+.08,palm[2]],.113,.109,.057);
    let prev=hand;
    const path=BOW.recurve&&BOW.limbs?.[sign===1?0:1];
    if(path){
      for(const k of [0,2,4,6,8,10]){
        const p=M4.pt(_bm,...path[k],[]);
        segment(prev,p,k===0?.039:.034-.0018*k,k===0?.057:.015,.024);
        prev=p;
      }
    }else for(const [h,d] of [[.241,.023],[.449,.064],[.597,.21]]){
      const p=M4.pt(_bm,0,h*sign,d+.039*BOW.draw,[]);
      segment(prev,p,.042,.057,.063);
      prev=p;
    }
    if(BOW.contacts){
      const tip=M4.pt(_bm,...BOW.contacts[sign===1?0:1],[]);
      segment(tip,M4.pt(_bm,...BOW.restPoint,[]),.007,.007,.012);
    }
  }
  if(BOW.hasVisibleArrow)segment(BOW.handWorld,BOW.tipWorld,.017,.015);
  mesh.count=n;mesh.visible=true;
  upRange(mesh.instanceMatrix,16*n);
}
