// Body-space impulse and one-sided leg damage. Keep the ordinary head,
// spine and knee springs as the first response, then release into a fall.
function zImpulse(z, part, hit, dir, power, blast) {
  const s = Math.sin(z.yaw),
    c = Math.cos(z.yaw);
  const side = hit ? Math.sign((hit[0] - z.x) * c - (hit[2] - z.z) * s) : 0;
  if (part === 'legs') z.lame = side || z.side;
  if (!dir || z.type === 'boss') return;
  const lateral = dir[0] * c - dir[2] * s,
    along = dir[0] * s + dir[2] * c;
  z.R.rv -= clamp(6 * lateral + side * 2, -8, 8) * power;
  if (along > 0) z.R.tv += along * power * 9;
  if (z.hp > 0 && z.hp < z.maxHp * 0.52) z.fury = 2.2;
  if (
    !z.crawl &&
    (z.type === 'walker' || z.type === 'runner') &&
    (blast || (part === 'legs' && power > 0.78 && z.mv > 2.5))
  ) {
    zBreak(z);
    z.down = 1.45;
    z.sp = z.mvx = z.mvz = 0;
  }
}
// Mantle onto waist-high solids. Rise first, advance only above the lip,
// leave collision resolution active during the entire step.
function zMantle(z, p, dt, d) {
  if (
    !z.vault &&
    d < 13 &&
    d > 2 &&
    z.stuckT > 0.26 &&
    !z.crawl &&
    !z.down &&
    !z.moveName &&
    zSlowK(z) > 0 &&
    (z.type === 'runner' || z.type === 'walker') &&
    z.vaultCd <= 0
  ) {
    z.vaultCd = 0.45;
    const dx = (p.x - z.x) / d,
      dz = (p.z - z.z) / d;
    const x = z.x + dx * 0.83,
      y = z.z + dz * 0.83;
    const top = groundAt(x, y, z.y + 1.15, 0.09);
    if (
      top - z.y > 0.45 &&
      top - z.y <= 1.46 &&
      rayWorld(z.x, top + 0.16, z.z, dx, 0, dz, 1.2) === null &&
      rayWorld(x, top + 0.05, y, 0, 1, 0, 1.95) === null &&
      rayWorld(z.x, z.y + 1.4, z.z, 0, 1, 0, top - z.y + 0.45) === null
    ) {
      const lip = rayWorld(z.x, top - 0.04, z.z, dx, 0, dz, 1.2);
      if (lip === null || lip > 0.7 * z.scale) return false;
      z.vault = { t: 0, dx, dz, from: z.y, top, x: z.x + dx * (lip + 0.06), z: z.z + dz * (lip + 0.06) };
      z.sp = z.mvx = z.mvz = 0;
    }
  }
  const v = z.vault;
  if (!v) return false;
  if (z.down || z.crawl || zSlowK(z) <= 0 || z.flinch > 0.35) {
    z.vault = null;
    z.vaultCd = 1;
    return false;
  }
  const old = v.t;
  v.t += (dt * zSlowK(z)) / (z.type === 'runner' ? 0.68 : 1.04);
  z.y = lerp(v.from, v.top, zEase(v.t, 0.24, 0.69));
  const move = (zEase(v.t, 0.48, 0.96) - zEase(old, 0.48, 0.96)) * 0.99;
  z.yaw += clamp(wrapA(Math.atan2(v.dx, v.dz) - z.yaw), -dt * 5, dt * 5);
  z.x += v.dx * move;
  z.z += v.dz * move;
  pushOutCircle(z, 0.32 * z.scale);
  z.mv = Math.hypot(z.x - z.lastX, z.z - z.lastZ) / Math.max(0.001, dt);
  z.lastX = z.x;
  z.lastZ = z.z;
  if (v.t >= 1) {
    z.vault = null;
    z.stuckT = 0;
    z.vaultCd = 1.4;
  }
  return true;
}
function zStride(z, B, dt, time) {
  if (z.type === 'boss' || z.dead) return;
  const u = z.gaitU * TAU || 0,
    beat = Math.sin(u),
    tilt = Math.sin(u - 0.42);
  const moving = clamp((z.mv || 0) / Math.max(0.5, z.speed), 0, 1) * (1 - (z.atkW || 0));
  const r = z.R;
  addRot(B.spine, 0, 0, r.roll);
  addRot(B.neck, 0, 0, -r.roll * 0.62);
  addRot(r.roll > 0 ? B.shoulderL : B.shoulderR, -Math.abs(r.roll) * 0.7, 0, r.roll);
  if (z.stun || z.spark > 0) {
    const j = Math.sin(49 * time + z.seed);
    addRot(B.neck, j * 0.14, 0.08 * j, 0);
    addRot(B.elbowL, -0.5 + 0.21 * j, 0, 0);
    addRot(B.elbowR, -0.6 - 0.17 * j, 0, 0);
  } else if (z.burn > 0) {
    addRot(B.spine, 0.18, 0.21 * Math.sin(13 * time + z.seed), 0);
    addRot(B.shoulderL, -0.72, 0, -0.38);
    addRot(B.shoulderR, -0.8, 0, 0.5);
  }
  if (z.sleep > 0 || z.wakeBlend > 0) {
    z.wakeBlend = z.sleep > 0 ? 1 : Math.max(0, z.wakeBlend - dt * 2.6);
    const w = z.wakeBlend;
    B.pelvis.position.y -= w * 0.38;
    blendRot(B.spine, w, 1.01, 0, 0.14 * z.side);
    blendRot(B.neck, w, 0.37, 0, 0);
    blendRot(B.hipR, w, -1.39, 0, 0.18);
    blendRot(B.hipL, w, -0.65, 0, -0.16);
    blendRot(B.kneeR, w, 1.73, 0, 0);
    blendRot(B.kneeL, w, 1.92, 0, 0);
  }
  if (z.climbState !== 'ground') {
    const climb = z.climbState === 'climb',
      leap = z.climbState === 'pounce';
    const swing = climb ? Math.sin(z.climbT * 11) * 0.62 : 0;
    blendRot(B.spine, 0.85, leap ? 0.81 : 0.35, 0, 0.16 * swing);
    for (const side of [-1, 1]) {
      const l = side < 0;
      blendRot(l ? B.shoulderL : B.shoulderR, 0.9, (leap ? -2.32 : -2.58) + side * swing, 0, side * 0.28);
      blendRot(l ? B.hipL : B.hipR, 0.9, (leap ? 0.18 : -1.1) - side * swing, 0, side * 0.14);
      blendRot(l ? B.kneeL : B.kneeR, 0.9, leap ? 0.68 : 1.4, 0, 0);
    }
    return;
  }
  if (z.crawl) {
    addRot(B.spine, 0, tilt * 0.15 * z.side * moving, 0.1 * beat * moving);
    return;
  }
}
