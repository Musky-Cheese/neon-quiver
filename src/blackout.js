// Light state stays out of the simulation RNG. One neighbourhood at a
// time loses mains power. A soft boundary keeps adjacent shops independent.
const DREAD={on:false,next:13,start:-9,dust:0,vent:0,inside:uniform(0),
  beam:uniform(new THREE.Vector4()), outage:uniform(new THREE.Vector4())};
function circuitNode(p) {
  const b=DREAD.outage;
  return smoothstep(5,21,length(p.xz.sub(b.xy))).oneMinus().mul(b.z).oneMinus();
}
function circuitGain(p){
  const b=DREAD.outage.value;
  return 1-b.z*(1-zEase(Math.hypot(p[0]-b.x,p[2]-b.y),5,21));
}
function resetBlackout(){
  DREAD.on=false;DREAD.next=13;DREAD.start=-9;
  GANTRY.signal=null;GANTRY.trip=null;
  DREAD.outage.value.set(0,0,0,0);
}
function blackoutFrame(dt){
  if(GAME.state!=='playing')return;
  const p=PLAYER,t=GAME.playT,b=DREAD.outage.value;
  if(t>DREAD.next){
    const a=Math.sin(t*7.3)*1.5+p.yaw;
    b.set(p.x-10*Math.sin(a),p.z-10*Math.cos(a),0,0);
    DREAD.start=t;DREAD.next=t+27+8*Math.sin(t*.43);
  }
  const u=t-DREAD.start;
  b.z=THEME.pr?0:.86*zEase(u,0,.12)*(1-zEase(u,1.55,2.1))-.19*zEase(u,2,2.14)*(1-zEase(u,2.14,2.61));
  if((DREAD.dust-=dt)<=0){
    DREAD.dust=.09/fxBudget();
    const a=p.yaw+fxRange(-.61,.61),d=fxRange(.75,5.5),active=DREAD.on&&Math.abs(p.yaw-a)<.32;
    if(active||LENS.cover)emit(p.x-d*Math.sin(a),p.y+fxRange(.34,3.1),p.z-d*Math.cos(a),
      .035+WX.flowX*.044,-.042,.03+WX.flowZ*.044,2.2,active?[.94,.83,.65]:[.35,.39,.47],.009,0,.13,0,.42);
  }
  if((DREAD.vent-=dt)<=0){
    DREAD.vent=.42/fxBudget();
    const a=_lampsNear[0];
    if(a&&a.ld<490&&!LENS.cover){
      const [x,,z]=a.p;
      fxSmoke(x+.45,.13,z-.25,WX.flowX*.44,.11,.035+WX.flowZ*.44,3.9,1.08,.63,[.22,.29,.34],.16);
    }
  }
}
function handLight(sp,cam) {
  const m=camera.matrixWorld.elements, s=sp.s;
  sp.lamp=null;
  s.position.set(cam[0]+.19*m[0]-.13*m[4],cam[1]+.19*m[1]-.13*m[5],cam[2]+.19*m[2]-.13*m[6]);
  s.target.position.set(cam[0]-m[8]*8,cam[1]-m[9]*8,cam[2]-m[10]*8);
  s.angle=.435;s.penumbra=.76;s.decay=1.04;s.distance=28;
  s.color.setRGB(1,.913,.775);s.intensity=8.2;
  s.shadow.camera.near=.12;s.shadow.normalBias=.011;s.shadow.bias=-.00028;
  s.shadow.needsUpdate=true;
}
