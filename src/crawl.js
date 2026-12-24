// Prone gait. The palms stay in world space while the shoulder passes them.
// Travel, including an in-place turn, advances the alternating pulls.
function newPalm() {
  return { anchor: new THREE.Vector3(), goal: new THREE.Vector3(), locked: false, ready: false };
}
function crawlPose(z, r) {
  const B = r.B, m = z.motion, p = B.pelvis, s = z.scale;
  const state = m.prone || (m.prone = { L: newPalm(), R: newPalm(), phase: 0 });
  const injury = clamp(2.4 * z.legDmg / z.maxHp, 0, 1);
  // Keep the same short or long step when a walker goes down. Advance
  // both palms from resolved travel so a blocked crawl cannot keep cycling.
  const profile = z.gaitProfile;
  const stride = (0.68 - 0.09 * injury) * (1 + 0.1 * profile.stride);
  const d = Math.hypot(m.stepDistance, m.turn * r.lastDt * 0.22);
  if (d > 0.55) state.L.ready = state.R.ready = false;
  else state.phase = (state.phase + d / stride) % 1;
  const u = (z.gaitU = state.phase), weight = Math.sin(TAU * u);
  const sy = Math.sin(z.yaw), cy = Math.cos(z.yaw);
  const pull = Math.sin(TAU * (u * 2 - 0.16));
  const chest = surfaceAt(z, z.x + sy * 0.39 * s, z.z + cy * 0.39 * s);
  const grade = clamp((chest - z.y) / s, -0.11, 0.16);
  const effort = z.moveName ? Math.sin(Math.PI * z.atkT) : 0;
  p.position.set(-(0.032 + 0.012 * profile.heft) * weight, 0.235 + 0.024 * pull + grade * 0.48, 0.043 * pull);
  p.quaternion.copy(qEuler(1.397 - grade, -0.13 * weight, 0.1 * weight));
  B.spine.quaternion.copy(qEuler(-0.09 - 0.08 * pull - 0.16 * effort, 0.18 * weight, -0.24 * weight));
  B.neck.quaternion.copy(qEuler(-0.89 + 0.05 * pull - 0.1 * effort, 0.084 * weight, 0.07 * weight));
  B.jaw.quaternion.copy(qEuler(0.31 + 0.12 * pull + 0.37 * effort + .28 * z.jaw, 0, 0));
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1;
    const weak = side === (z.lame || z.side) ? injury : 0;
    const a = (u + (side > 0 ? 0.5 : 0)) % 1, palm = state[k];
    const duty = 0.63 - 0.062 * weak;
    const x = side * (0.277 + 0.038 * weak + 0.019 * profile.heft);
    const lead = 0.748 - 0.047 * weak - (side === profile.lead ? 0.05 * profile.stiff : 0);
    const cx = z.x + cy * x * s, cz = z.z - sy * x * s;
    if (!palm.ready || (!palm.locked && a < duty)) {
      const ahead = (lead - a * stride) * s;
      palm.anchor.set(cx + sy * ahead, 0, cz + cy * ahead);
      palm.anchor.y = surfaceAt(z, palm.anchor.x, palm.anchor.z);
      if (palm.ready && r.lastDt > 0 && d > 0) infectedStep(z, side, palm.anchor);
      palm.ready = true;
    }
    palm.locked = a < duty;
    const b = zEase(a, duty, 1), lift = Math.sin(b * Math.PI);
    const ahead = (lead + (1 - a) * stride) * s;
    const g = palm.goal;
    g.set(lerp(palm.anchor.x, cx + sy * ahead, b), 0, lerp(palm.anchor.z, cz + cy * ahead, b));
    g.y = (palm.locked ? palm.anchor.y : surfaceAt(z, g.x, g.z)) + s * (0.055 + 0.129 * lift);
    const pressing = z.moveName && (side === z.handSide || z.moveName === 'clutch');
    palm.support = palm.locked && !pressing && !(r.fade && r.fade.t < r.fade.duration);
    // Drop the loaded forearm, lift and flare the elbow on recovery.
    const bent = zEase(a, 0.12, 0.37) * (1 - zEase(a, 0.55, 0.78));
    const len = z.type === 'runner' ? 0.406 : 0.36;
    palm.reach = len;
    braceHand(z, B, k, g.x, g.y, g.z, 1, 0, len, bent);
    // Opposite knee gathers into the flank, the damaged leg trails long.
    // Compute the axial component last to preserve femur and shin lengths.
    const hip = B['hip' + k], knee = B['knee' + k], ankle = B['ankle' + k];
    const bend = (1 - weak * 0.78) * (0.5 + 0.5 * Math.cos(TAU * (a - 0.53)));
    handBase.copy(hip.position).applyQuaternion(p.quaternion).add(p.position);
    const kx = side * (0.055 + 0.249 * bend), kz = -0.49 + 0.14 * bend;
    const floor = surfaceAt(z, z.x + (cy * (handBase.x + kx) + sy * kz) * s,
      z.z + (cy * kz - sy * (handBase.x + kx)) * s);
    const ky = clamp((floor - z.y) / s + 0.078 + 0.037 * lift - handBase.y, -0.24, 0.18);
    const dz = -Math.sqrt(Math.max(0.01, knee.position.lengthSq() - kx * kx - ky * ky));
    ikUpper.set(kx, ky, dz).normalize();
    ikQ1.setFromUnitVectors(ikDown, ikUpper);
    hip.quaternion.copy(p.quaternion).invert().multiply(ikQ1);
    const shoe = r.shoes[k], pitch = 1.21 + 0.22 * weak;
    const dx = -side * (0.031 + 0.19 * bend);
    const az = handBase.z + dz - 0.39, ax = handBase.x + kx + dx;
    const tx = z.x + (sy * az + cy * ax) * s, tz = z.z + (cy * az - sy * ax) * s;
    const heel = Math.max(surfaceAt(z, tx, tz), surfaceAt(z, tx + sy * s * 0.16, tz + cy * s * 0.16));
    const h = shoe.depth * Math.cos(pitch) + shoe.toe * Math.sin(pitch);
    const dy = clamp((heel - z.y) / s + h - (ky + handBase.y), -0.21, 0.29);
    ikLower.set(dx, dy, -Math.sqrt(Math.max(0.01, shoe.shin ** 2 - dx * dx - dy * dy))).normalize();
    ikQ2.setFromUnitVectors(ikDown, ikLower);
    knee.quaternion.copy(ikQ1).invert().multiply(ikQ2);
    ankle.quaternion.copy(ikQ2).invert().multiply(qEuler(pitch, 0.22 * side, 0));
  }
}
