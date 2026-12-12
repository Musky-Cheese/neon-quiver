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
  }
  if (r.mode && r.mode !== key && key !== 'raw' && key !== 'dead') {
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
    fade.prone = key === 'crawl' || r.mode === 'crawl';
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
  const t = Math.min(1, f.t / f.duration),
    weight = 1 - t * t * (3 - 2 * t);
  for (let i = 0; i < bones.length; i++)
    bones[i].quaternion.multiply(transitionQ.copy(neutralQ).slerp(f.q[i], weight));
  const pelvis = r.B.pelvis;
  pelvis.position.addScaledVector(f.start, weight).addScaledVector(f.velocity, f.t * (1 - t) ** 2);
  if (f.prone) {
    // Interpolating the leg angles alone drives the trailing shin below
    // ground. Follow the longer arc over the knee and push off the palms.
    const arc = 4 * weight * (1 - weight);
    addRot(r.B.spine, 0.38 * arc, 0, -0.08 * arc);
    addRot(r.B.neck, -0.27 * arc, 0, 0);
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
  const c = Math.cos(z.yaw),
    s = Math.sin(z.yaw);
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
  handHint.set(0.84 * side, -0.38 - 1.6 * load, -0.66);
  handRot.copy(arm.quaternion);
  foreRot.copy(el.quaternion);
  twoLink(arm, el, shoulderQ, handBase, handGoal, reach, handHint);
  arm.quaternion.slerp(handRot, 1 - w);
  el.quaternion.slerp(foreRot, 1 - w);
}
function climbContacts(z, r) {
  const B = r.B;
  if (z.climbState === 'climb') {
    // Alternate reaches at fixed heights. Only the unweighted hand advances.
    const distance = (z.y - z.climbFrom) / z.scale;
    for (const k of LEG_SIDES) {
      const shift = k === 'L' ? 0 : 0.5,
        u = distance / 0.84 + shift,
        n = Math.floor(u),
        a = u - n;
      const h = z.climbFrom + (1.78 + 0.84 * (n - shift + zEase(a, 0.53, 0.97))) * z.scale;
      braceHand(z, B, k, z.lipX, h, z.lipZ, zEase(z.climbT, 0.1, 0.34));
    }
    return;
  }
  const v = z.vault;
  if (!v) return;
  const t = v.t,
    p = B.pelvis,
    plant = zEase(t, 0.04, 0.21),
    release = zEase(t, 0.52, 0.83);
  const tuck = plant * (1 - zEase(t, 0.58, 0.98));
  const lift = zEase(t, 0.26, 0.64);
  const high = zEase((v.top - v.from) / z.scale, 1.01, 1.33);
  p.position.set(
    0.055 * tuck,
    r.restY - 0.042 - (0.175 + 0.16 * lift - 0.12 * high * (1 - lift)) * tuck,
    0.067 * tuck,
  );
  p.quaternion.copy(qEuler(0, -0.14 * tuck, 0));
  B.spine.quaternion.copy(qEuler(0.34 + (0.61 - 0.31 * high * (1 - lift)) * tuck, 0.12 * tuck, 0.11 * tuck));
  B.neck.quaternion.copy(qEuler(-0.11 - 0.35 * tuck, 0, 0));
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1;
    B['shoulder' + k].quaternion.copy(qEuler(-0.62 - 0.55 * tuck, 0, side * 0.24));
    B['elbow' + k].quaternion.copy(qEuler(-0.32, 0, 0));
    braceHand(
      z,
      B,
      k,
      v.x + v.dx * 0.16 * high,
      v.top + 0.026,
      v.z + v.dz * 0.16 * high,
      plant * (1 - zEase(t, k === 'L' ? 0.35 : 0.42, k === 'L' ? 0.53 : 0.62)),
    );
    const hip = B['hip' + k],
      knee = B['knee' + k],
      lead = k === 'L';
    ikUpper.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
    const rise = lead ? zEase(t, 0.23, 0.73) : zEase(t, 0.47, 0.83);
    // Tuck until the toe clears the top, then let the torso pass over a
    // fixed point on the deck instead of pulling the shoe through the lip.
    const deck = ((v.x - z.x) * v.dx + (v.z - z.z) * v.dz) / z.scale + 0.265;
    const plantW = zEase(t, 0.558, 0.71) * (1 - zEase(t, 0.88, 1));
    const footForward = lead ? lerp(0.26 * zEase(t, 0.51, 0.665) * (1 - release), deck, plantW) : -0.22 * tuck;
    const height = lead
      ? Math.min(ikUpper.y - r.shoes[k].depth - 0.14, 0.353 * Math.sin(Math.PI * rise))
      : 0.094 * tuck + 0.16 * Math.sin(Math.PI * rise);
    ikGoal.set(0.14 * side, r.shoes[k].depth + height, footForward);
    ikHint.set(side * (0.13 + 0.6 * tuck), 0, 1);
    handBase.copy(ikUpper);
    twoLink(hip, knee, p.quaternion, handBase, ikGoal, r.shoes[k].shin, ikHint);
    B['ankle' + k].quaternion
      .copy(ikQ2)
      .invert()
      .multiply(qEuler(lead ? 0 : 0.66 * tuck, 0, 0));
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
  const drop = zEase(t, 0, 0.38),
    rise = zEase(t, 0.62, 1.43),
    w = drop * (1 - rise);
  const support = zEase(t, 0.32, 0.53) * (1 - zEase(t, 0.9, 1.23));
  p.position.set(0.064 * w * z.side, r.restY - 0.045 - 0.465 * w, 0.09 * w);
  p.quaternion.copy(qEuler(0.08 * w, 0.22 * w * z.side, 0));
  B.spine.quaternion.copy(qEuler(0.33 + 0.73 * w + 0.22 * support, -0.19 * z.side * w, 0.19 * z.side * w));
  B.neck.quaternion.copy(qEuler(-0.19 + 0.28 * w - 0.42 * support, 0, -0.14 * w));
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1,
      behind = side === z.side;
    const kneel = zEase(t, behind ? 0.04 : 0.11, 0.39) * (1 - zEase(t, behind ? 0.93 : 0.78, 1.39));
    const roll = behind ? 1.12 * kneel : 0;
    const shoe = r.shoes[k];
    const h = shoe.depth * Math.cos(roll) + shoe.toe * Math.sin(roll);
    const slide = (behind ? -0.33 : 0.34) * kneel;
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
    if (behind)
      braceHand(
        z,
        B,
        k,
        z.x + Math.sin(z.yaw) * 0.67 * z.scale,
        z.y + 0.035,
        z.z + Math.cos(z.yaw) * 0.67 * z.scale,
        support,
      );
  }
}
