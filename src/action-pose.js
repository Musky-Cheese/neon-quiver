// Only sample two poses at a boundary. Decay the local angular offset,
// and carry the outgoing pelvis velocity through the first part of the blend.
const transitionQ = new THREE.Quaternion(),
  neutralQ = new THREE.Quaternion();
function beginTransition(z, r, driven, dt) {
  const key = z.labClip
    ? 'raw'
    : z.dead
      ? 'dead'
      : z.vault
        ? 'vault'
        : z.down > 0
          ? 'fall'
          : z.climbState !== 'ground'
            ? z.climbState
            : z.crawl
              ? 'crawl'
              : driven && z.motion.air
                ? 'air'
                : driven
                  ? 'gait'
                  : z.state;
  const b = r.B.pelvis;
  if (key !== 'gait') {
    z.motion.L.locked = z.motion.R.locked = z.motion.L.ready = z.motion.R.ready = false;
    z.motion.pushSide = 0;
    z.motion.L.driving = z.motion.R.driving = false;
  }
  if (r.mode !== key) r.deathFrom=null;
  // An arrow can break a swing or a hold while the locomotion
  // controller keeps driving the feet. Decay the interrupted pose too.
  const freed=key==='gait'&&r.mode===key&&r.swing&&!z.moveName&&z.atkT<1;
  r.swing=!!z.moveName;
  if (freed || (r.mode && r.mode !== key && key !== 'raw')) {
    const bones = r.mesh.skeleton.bones;
    const fade =
      r.fade ||
      (r.fade = {
        q: bones.map(() => new THREE.Quaternion()),
        start: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
      });
    for (let i = 0; i < bones.length; i++) fade.q[i].copy(bones[i].quaternion);
    fade.start.copy(b.position);
    fade.release=freed&&r.reachingGrip;
    if(fade.release){
      for(const k of LEG_SIDES){
        const arm=r.B['shoulder'+k];
        fade[k]??=new THREE.Vector3();
        fade[k].subVectors(arm.position,arm.socket||arm.position);
      }
    }
    if(key==='dead')r.deathFrom=fade;
    // The collider has already begun to fall. Carry the last supported
    // height into the takeoff blend while the trailing heel clears the lip.
    if (key === 'air' && r.mode === 'gait')
      fade.start.y += clamp(((z.motion.lastHeight ?? z.y) - z.y) / z.scale, 0, 0.12);
    fade.velocity
      .subVectors(b.position, r.lastPelvis)
      .multiplyScalar(1 / Math.max(0.008, r.lastDt))
      .clampLength(0, 1.15);
    fade.duration =
      key === 'crawl'
        ? 0.42
        : key === 'air'
          ? 0.09
          : key === 'fall'
            ? 0.1
            : key === 'vault'
              ? 0.14
              : key === 'gait'
                ? 0.18
                : 0.13;
    // Out of an overhead commitment, the heavy arms have farther to
    // travel than the chest. Let the hit move the torso immediately.
    fade.overhead=freed&&z.type==='brute';
    if(fade.overhead){
      fade.duration=.224+.148*zEase(z.atkT,.054,.168)*(1-zEase(z.atkT,.384,.546));
      fade.arms??=bones.map(b=>LEG_SIDES.some(k=>b===r.B['shoulder'+k]||b===r.B['elbow'+k]));
    }
    fade.prone = key === 'crawl' || r.mode === 'crawl';
    fade.landing = key === 'gait' && (r.mode === 'air' || (r.mode==='vault'&&z.motion.landing>0));
    if (fade.prone) fade.duration = key === 'crawl' ? 0.54 : 0.64;
    fade.t = 0;
    fade.first = true;
  }
  if (key !== 'crawl' && z.motion.prone) z.motion.prone = null;
  r.mode = key;
  r.lastDt = dt;
  r.lastPelvis.copy(b.position);
}
function decayTransition(r, dt) {
  const f = r.fade;
  if (!f || f.t >= f.duration || r.mode === 'dead') return;
  const bones = r.mesh.skeleton.bones;
  if (f.first) {
    f.first = false;
    for (let i = 0; i < bones.length; i++) f.q[i].premultiply(transitionQ.copy(bones[i].quaternion).invert());
    f.start.sub(r.B.pelvis.position);
  }
  f.t += dt;
  const t = Math.min(1, f.t / (f.overhead?.18:f.duration)),
    weight = 1 - t * t * (3 - 2 * t);
  const arm=f.overhead?1-zEase(f.t,0,f.duration):weight;
  for (let i = 0; i < bones.length; i++)
    bones[i].quaternion.multiply(transitionQ.copy(neutralQ).slerp(f.q[i], f.overhead&&f.arms[i]?arm:weight));
  const pelvis = r.B.pelvis;
  pelvis.position.addScaledVector(f.start, weight).addScaledVector(f.velocity, f.t * (1 - t) ** 2);
  if(f.release){
    for(const k of LEG_SIDES)r.B['shoulder'+k].position.addScaledVector(f[k],weight);
    r.reachingGrip=true;
  }
  if (f.prone) {
    // Interpolating the leg angles alone drives the trailing shin below
    // ground. Follow the longer arc over the knee and push off the palms.
    const arc = 4 * weight * (1 - weight);
    addRot(r.B.spine, 0.38 * arc, 0, -0.08 * arc);
    addRot(r.B.neck, -0.27 * arc, 0, 0);
  }
  // The airborne pose can extend a shin through the ground when blended
  // over the newly planted feet. Check the final heel and toe on landing.
  if (f.prone || f.landing) {
    for (const k of LEG_SIDES) {
      const hip = r.B['hip' + k], knee = r.B['knee' + k], ankle = r.B['ankle' + k];
      const shoe = r.shoes[k];
      ikQ1.copy(pelvis.quaternion).multiply(hip.quaternion);
      ikQ2.copy(ikQ1).multiply(knee.quaternion);
      handBase.copy(hip.position).applyQuaternion(pelvis.quaternion)
        .add(ikUpper.copy(knee.position).applyQuaternion(ikQ1))
        .add(ikLower.copy(ankle.position).applyQuaternion(ikQ2));
      ikQ2.multiply(ankle.quaternion);
      for (const zz of [-shoe.heel, shoe.toe]) {
        const bottom = handBase.y + handGoal.set(0, -shoe.depth, zz).applyQuaternion(ikQ2).y;
        pelvis.position.y = Math.max(pelvis.position.y, -bottom);
      }
    }
  }
}
// Fix a palm near the edge in world coordinates, with an outward elbow pole.
const handBase = new THREE.Vector3(),
  handGoal = new THREE.Vector3(),
  handHint = new THREE.Vector3(),
  shoulderQ = new THREE.Quaternion(),
  handRot = new THREE.Quaternion(),
  foreRot = new THREE.Quaternion();
function braceHand(z, B, k, x, y, zz, w, width = 0.235, reach = 0.342, load = 0) {
  if (w <= 0) return;
  const side = k === 'L' ? -1 : 1,
    arm = B['shoulder' + k],
    el = B['elbow' + k],
    p = B.pelvis;
  const yaw = z.climbState === 'perch' ? z.wallFacing : z.yaw;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  shoulderQ.copy(p.quaternion).multiply(B.spine.quaternion);
  handBase
    .copy(arm.position)
    .applyQuaternion(B.spine.quaternion)
    .add(B.spine.position)
    .applyQuaternion(p.quaternion)
    .add(p.position);
  handGoal.set(
    (c * (x - z.x) - s * (zz - z.z)) / z.scale + side * width,
    (y - z.y) / z.scale,
    (s * (x - z.x) + c * (zz - z.z)) / z.scale,
  );
  if (GAME.state === 'lab' && (z.vault || z.climbState === 'climb' || z.climbState === 'perch')) {
    const record = z.motion[k];
    (record.grip || (record.grip = new THREE.Vector3())).set(x + c * side * width * z.scale, y, zz - s * side * width * z.scale);
    record.gripW = w;
  }
  handHint.set(0.84 * side, -0.38 - 1.6 * load, -0.66);
  handRot.copy(arm.quaternion);
  foreRot.copy(el.quaternion);
  twoLink(arm, el, shoulderQ, handBase, handGoal, reach, handHint);
  arm.quaternion.slerp(handRot, 1 - w);
  el.quaternion.slerp(foreRot, 1 - w);
}
function climbContacts(z, r) {
  if(z.vault?.fast)return vaultFlight(z,r,z.vault);
  const B = r.B, p = B.pelvis, s = z.scale;
  if (!z.vault) {
    // Establish a contact while the root is still, then pull past each
    // grip. At the summit crouch against the wall until the pounce coils.
    const dist = (z.y - z.climbFrom) / s, cap = (z.wallHeight - z.y) / s;
    const perch = z.climbState === 'perch';
    const reach = zEase(z.climbT, 0.14, 0.31);
    const finish = 1 - zEase(cap, 0.38, 1.83);
    const launch = perch ? zEase(z.perchT, 0.47, 0.70) : 0;
    const beat = Math.sin(TAU * dist / 0.83);
    const gap = Math.hypot(z.lipX - z.x, z.lipZ - z.z) / s;
    p.position.set(-0.035 * beat, r.restY - 0.075 - 0.55 * finish + 0.22 * launch, -0.12 * reach);
    p.quaternion.copy(qEuler(0, 0.11 * beat, 0));
    B.spine.quaternion.copy(qEuler(0.22 + 0.32 * finish, -0.2 * beat, 0.076 * beat));
    B.neck.quaternion.copy(qEuler(-0.46, perch ? 0.73 * z.side : 0, 0));
    for (const k of LEG_SIDES) {
      const side = k === 'L' ? -1 : 1, shift = side < 0 ? 0 : 0.5;
      const u = dist / 0.83 + shift, n = Math.floor(u), a = u - n;
      const high = z.climbFrom + (1.695 + 0.83 * (n - shift + zEase(a, 0.52, 1))) * s;
      const handY = Math.min(z.wallHeight + 0.028, high);
      const release = Math.sin(Math.PI * zEase(a, 0.52, 1)) * (1 - finish);
      const yaw = perch ? z.wallFacing : z.yaw;
      braceHand(z, B, k, z.lipX - Math.sin(yaw) * (0.035 + 0.11 * release),
        handY, z.lipZ - Math.cos(yaw) * (0.035 + 0.11 * release), reach * (1 - launch));
      if (GAME.state === 'lab' && release > 0.01) z.motion[k].gripW = 0;
      const hip = B['hip' + k], knee = B['knee' + k], ankle = B['ankle' + k];
      handBase.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
      const footU = dist / 0.83 + 1 - shift;
      const footY = 0.295 + 0.56 * (Math.floor(footU) - footU + zEase(footU % 1, 0.29, 1));
      const press = reach * (1 - launch), pitch = 0.95 * press;
      const shoe = r.shoes[k];
      const floor = shoe.depth * Math.cos(pitch) + shoe.toe * Math.sin(pitch) - dist;
      ikGoal.set(side * (0.17 + 0.12 * finish), Math.max(floor, press * (footY - 0.31 * finish) + 0.1 * (1 - press)),
        press * Math.min(0.22, gap - 0.17));
      ikHint.set(side * (0.53 + 0.66 * press), 0, 1 - 0.69 * press);
      twoLink(hip, knee, p.quaternion, handBase, ikGoal, shoe.shin, ikHint);
      ankle.quaternion.copy(ikQ2).invert().multiply(qEuler(pitch, 0, 0));
    }
    return;
  }
  const v = z.vault, t = v.t;
  const plant = zEase(t, 0.035, 0.19), tuck = plant * (1 - zEase(t, 0.64, 0.98));
  const pull = zEase(t, 0.23, 0.57);
  const high = zEase((v.top - v.from) / s, 1.02, 1.35);
  const progress = (z.x - v.startX) * v.dx + (z.z - v.startZ) * v.dz;
  const deck = (v.landing - progress) / s;
  p.position.set(-0.052 * tuck, r.restY - 0.045 - (0.153 + 0.246 * pull - 0.085 * high * (1 - pull)) * tuck,
    (0.015 + 0.088 * pull) * tuck);
  if(z.type==='brute'){
    const weight=tuck*(1-zEase(t,.354,.62));
    p.position.z+=.153*weight;
    p.position.y-=.083*weight;
  }
  p.quaternion.copy(qEuler(0, 0.17 * tuck, 0.044 * tuck));
  B.spine.quaternion.copy(qEuler(0.28 + (0.56 + 0.47 * pull - 0.33 * high * (1 - pull)) * tuck, -0.19 * tuck, 0.05 * tuck));
  B.neck.quaternion.copy(qEuler(-0.14 - (0.36 + 0.32 * pull) * tuck, 0, 0));
  for (const k of LEG_SIDES) {
    const lead = k === 'L', side = lead ? -1 : 1;
    const release = zEase(t, lead ? 0.413 : 0.457, lead ? 0.55 : 0.597);
    B['shoulder' + k].quaternion.copy(qEuler(-0.46 - 0.88 * tuck, 0, side * 0.32));
    B['elbow' + k].quaternion.copy(qEuler(-0.36, 0, 0));
    if(!B['wrist'+k])braceHand(z, B, k, v.x, v.gripY + 0.025, v.z, plant * (1 - release));
    const hip = B['hip' + k], knee = B['knee' + k], shoe = r.shoes[k];
    handBase.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
    const gather = lead ? zEase(t, 0.21, 0.57) : zEase(t, 0.4, 0.76);
    const plantW = lead ? zEase(t, 0.55, 0.74) : zEase(t, 0.696, 0.926);
    const clearing = 1 - zEase(t, lead ? 0.59 : 0.74, lead ? 0.72 : 0.93);
    const roll = lead ? 0 : 0.82 * tuck * (1 - plantW);
    const co=Math.cos(roll),si=Math.sin(roll);
    let toe=shoe.depth*co+shoe.toe*si;
    if(roll>.05){
      const points=shoe.samples;
      for(let i=0;i<points.length;i+=3)toe=Math.max(toe,si*points[i+2]-co*points[i+1]);
    }
    const surface = (v.top - z.y) / s;
    const h = lead ? Math.min(0.35, surface + 0.115) * gather :
      Math.max(-0.25, (v.from - z.y) / s) * (1 - gather) + 0.13 * gather;
    const forward = lerp(lead ? 0.047 : -0.36 * tuck, deck - (lead ? 0 : 0.12), plantW);
    // Don't fold the ankle onto the hip. That singularity flips the
    // knee pole as the body crosses the lip.
    const maxHeight = handBase.y - 0.158;
    ikGoal.set(0.145 * side, Math.min(maxHeight, toe + h * clearing), forward);
    ikHint.set(side * (0.13 + 0.85 * tuck), 0, 1);
    twoLink(hip, knee, p.quaternion, handBase, ikGoal, shoe.shin, ikHint);
    B['ankle' + k].quaternion.copy(ikQ2).invert().multiply(qEuler(roll, 0, 0));
  }
}
// Bring the feet under the descending body before impact. Reel in from
// the airborne pose while there is still room above the landing surface.
function prepareLanding(z, r) {
  const h = Math.max(0, z.y - groundAt(z.x, z.z, z.y - 0.3, 0.22));
  const tau = (z.dvy + Math.sqrt(z.dvy * z.dvy + 32 * h)) / 16;
  const w = 1 - zEase(tau, 0.015, 0.195);
  if (w <= 0) return;
  const B = r.B,
    p = B.pelvis;
  p.position.lerp(handBase.set(0, r.restY - 0.027, 0), w);
  p.quaternion.slerp(neutralQ, w);
  for (const k of LEG_SIDES) {
    const sign = k === 'L' ? -1 : 1,
      hip = B['hip' + k],
      knee = B['knee' + k],
      shoe = r.shoes[k];
    handBase.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
    ikGoal.set(hip.position.x + sign * 0.015, shoe.depth, 0);
    ikHint.set(sign * 0.08, 0, 1);
    handRot.copy(hip.quaternion);
    foreRot.copy(knee.quaternion);
    twoLink(hip, knee, p.quaternion, handBase, ikGoal, shoe.shin, ikHint);
    hip.quaternion.slerp(handRot, 1 - w);
    knee.quaternion.slerp(foreRot, 1 - w);
    B['ankle' + k].quaternion.slerp(ikQ2.invert(), w);
  }
}
function collapsedPose(z, r) {
  const p = r.B.pelvis,
    B = r.B,
    t = 1.45 - z.down;
  const dir = z.downSide || z.side, back = z.downBack;
  const drop = zEase(t, 0, 0.38),
    rise = zEase(t, 0.62, 1.43),
    w = drop * (1 - rise);
  const support = zEase(t, 0.32, 0.53) * (1 - zEase(t, 0.9, 1.23));
  const catchW = zEase(t, 0.19, 0.35) * (1 - zEase(t, 0.36, 0.61));
  const lift = zEase(t, 0.59, 0.89) * (1 - zEase(t, 0.92, 1.29));
  const dip = (back ? 0.694 : 0.492) * w + 0.044 * catchW;
  p.position.set(0.067 * w * dir, r.restY - 0.045 - dip, (back ? -0.197 : 0.088) * w + 0.086 * lift);
  p.quaternion.copy(qEuler((back ? -0.15 : 0.08) * w, 0.19 * w * dir, 0));
  B.spine.quaternion.copy(qEuler(0.33 + (back ? -0.76 : 0.73) * w + (back ? 0.79 * lift : 0.22 * support),
    -0.19 * dir * w, 0.15 * dir * w));
  B.neck.quaternion.copy(qEuler(-0.19 + (back ? 0.51 : 0.28) * w - 0.38 * support, 0, -0.14 * w));
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1,
      behind = side === dir;
    const kneel = zEase(t, behind ? 0.04 : 0.11, 0.39) * (1 - zEase(t, behind ? 0.93 : 0.78, 1.39));
    const roll = behind && !back ? 1.12 * kneel : 0;
    const shoe = r.shoes[k];
    const h = shoe.depth * Math.cos(roll) + shoe.toe * Math.sin(roll);
    const slide = (back ? (behind ? 0.26 : 0.46) : behind ? -0.33 : 0.34) * kneel;
    handBase
      .copy(B['hip' + k].position)
      .applyQuaternion(p.quaternion)
      .add(p.position);
    ikGoal.set(side * 0.145, h, slide);
    ikHint.set(side * (0.13 + 0.29 * kneel), 0, 1);
    twoLink(B['hip' + k], B['knee' + k], p.quaternion, handBase, ikGoal, shoe.shin, ikHint);
    B['ankle' + k].quaternion
      .copy(ikQ2)
      .invert()
      .multiply(qEuler(roll, 0, 0));
    B['shoulder' + k].quaternion.copy(qEuler(-0.55 - (behind ? 0.65 : 1.22) * w, 0, 0.25 * side));
    B['elbow' + k].quaternion.copy(qEuler(-0.29 - 0.22 * support, 0, 0));
    if (back) addRot(B['shoulder' + k], 1.7 * w - 0.67 * lift, 0, side * 0.24 * w);
    const brace = back ? -0.46 : 0.67;
    if (behind)
      braceHand(
        z,
        B,
        k,
        z.x + Math.sin(z.yaw) * brace * z.scale,
        z.y + 0.035,
        z.z + Math.cos(z.yaw) * brace * z.scale,
        support,
      );
  }
}
