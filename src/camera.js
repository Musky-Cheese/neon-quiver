// The projection is a single lens shared by the city, first-person pass and HUD.
// Overscan the pinhole image to keep the same angular scale at the aim point.
// In output NDC the lookup has radius r * (1-k + k*r*r), r=1 at a corner.
const FIELD_CAM = {
  k: 0, aspect: 1, angular: new THREE.Vector2(), bank: 0, compression: 0,
  speed: 0, drive: 0, step: 0, left: 0, lift: 0, yaw: 0, pitch: 0,
  roll: 0, held: false
};
const OPTICS = {
  lens:uniform(new THREE.Vector4()), travel:uniform(new THREE.Vector2()),
  sensor:uniform(new THREE.Vector4())
};
function resetCameraRig(){
  Object.assign(FIELD_CAM,{bank:0,compression:0,speed:0,drive:0,step:0,left:0,lift:0,
    yaw:0,pitch:0,roll:0,held:false});
  FIELD_CAM.angular.set(0,0);
}
function cameraMotion(dt,dx,dy){
  const c=FIELD_CAM, p=PLAYER, f=BOW.walkPhase;
  const move=SETTINGS.camera==='body' && GAME.state==='playing';
  if(!move){ if(c.held)resetCameraRig(); return; }
  c.held=true;
  // Aim remains immediate. Only the harness and the weapon carry inertia.
  const t=Math.min(.05,dt), rate=1-Math.exp(-t*17), inv=1/Math.max(dt,.004);
  c.angular.x=lerp(c.angular.x,clamp(dx*inv,-5,5),rate);
  c.angular.y=lerp(c.angular.y,clamp(dy*inv,-4,4),rate);
  const aim=BOW.state==='drawing'?easeOut(BOW.draw):0, free=1-.9*aim;
  const run=clamp(BOW.sprintAmt,0,1), weight=BOW.walkAmt*free*(1-p.crouch*.62);
  const pace=clamp(Math.hypot(p.vx,p.vz)/6,0,1.5);
  c.drive=lerp(c.drive,clamp((pace-c.speed)*inv,-3,3),1-Math.exp(-t*9));
  c.speed=pace;
  c.bank=lerp(c.bank,c.angular.x*.006,1-Math.exp(-t*9));
  // A harness settles after heel strike. The landing spring is time based
  // and advances on simulation steps, including the grapple dismount.
  const spring=Math.exp(-t*14), cs=Math.cos(t*20), sn=Math.sin(t*20);
  const x=c.compression,v=(c.step+14*x)/20;
  c.compression=spring*(x*cs+v*sn);
  c.step=spring*20*(v*cs-x*sn)-14*c.compression;
  const side=Math.sin(f-.36), foot=Math.cos(2*f-.47), heel=Math.pow(Math.max(0,foot),4);
  const bob=weight*(1+run*.42);
  c.left=.024*side*bob;
  c.lift=(-.019*foot-.008*heel+.004*Math.sin(f+.43))*bob-c.compression*free;
  c.yaw=side*.0034*bob;
  c.pitch=(.0047*Math.sin(2*f-.82)-.0024*heel)*bob+
    (-.14*c.compression-.00165*c.drive+.00145*Math.sin(GAME.playT*1.61))*free;
  c.roll=(.0105*side+.0032*Math.sin(3*f+.34))*bob+c.bank*free;
}
function cameraFov(degrees){
  return Math.atan(Math.tan(degrees*Math.PI/360)/(1-FIELD_CAM.k))*360/Math.PI;
}
function setOptics(W,H) {
  const c=FIELD_CAM,active=SETTINGS.camera==='body', steady=SETTINGS.camera==='steady';
  const aim=BOW.state==='drawing'?easeOut(BOW.draw):0;
  c.k=active?.105:steady?.048:0;
  c.aspect=W/H;
  const ax=W*W/(W*W+H*H);
  OPTICS.lens.value.set(c.k,4*ax,4*(1-ax),active?1:steady?.52:0);
  const smear=active&&GAME.state==='playing'?(.00128-.00104*aim):0;
  OPTICS.travel.value.set(c.angular.x*smear/c.aspect,c.angular.y*smear);
}
function lensProject(x,y){
  const k=FIELD_CAM.k;
  if(!k)return 1;
  const a=FIELD_CAM.aspect**2, r2=(x*x*a+y*y)/(1+a);
  if(r2>1)return 1;
  // Monotone cubic, three Newton steps have sub-pixel error even at 4K.
  let s=1;
  for(let i=0;i<3;i++){
    const e=k*r2*s*s;
    s-=(s*(1-k+e)-1)/(1-k+3*e);
  }
  return s;
}
function reticlePosition(W,H){
  // Project the actual launch direction through this frame's pose. Roll and
  // the small body offset no longer separate the reticle from aim sway.
  const p=PLAYER, y=p.yaw+p.swayX, a=p.pitch+p.swayY, l=16*Math.cos(a);
  const pt=toScreen(p.x-l*Math.sin(y),p.y+p.eyeH-(p.sink||0)+16*Math.sin(a),p.z-l*Math.cos(y),W,H);
  return pt||[W/2,H/2];
}
function lensUV(st) {
  const lens=OPTICS.lens,q=st.sub(.5);
  const d=dot(q.mul(q),lens.yz);
  return q.mul(float(1).sub(lens.x).add(d.mul(lens.x))).add(.5);
}
