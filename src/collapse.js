// A small angular spring follows the simulated fall, independent of draw
// rate. Keep the existing collision, root momentum and lifetime authoritative.
function collapseFollow(z, r, P, dt, w) {
  if (z.crawl || z.wallPin || z.type === 'boss') return 0;
  const B = r.B, back = z.fallBack, angle = Math.abs(z.pitch);
  const reach = zEase(angle, 0.07, 0.85) * w, land = zEase(angle, 0.83, 1.49) * w;
  const near = GAME.state === 'lab' || (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2 < 18 ** 2;
  let lag = 0;
  if (near && z.dieT < 1.7) {
    const a = z.follow || (z.follow = { x: 0, v: 0, struck: false });
    if (!a.struck && angle > 1.44) {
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
    const rest = back ? 0.052 : 0.057;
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
