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
    z.hp>0 && !z.crawl &&
    (z.type === 'walker' || z.type === 'runner') &&
    (blast || (part === 'legs' && power > 0.78 && z.mv > 2.5))
  ) {
    zBreak(z);
    z.down = 1.45;
    z.downBack = along < -0.25;
    z.downSide = Math.abs(lateral) > 0.24 ? Math.sign(lateral) : side || z.side;
    z.sp = z.mvx = z.mvz = 0;
  }
}
// Mantle onto waist-high solids. Rise first, advance only above the lip,
// leave collision resolution active during the entire step.
function zMantle(z, p, dt, d) {
  const a=z.detour?.active===DETOUR.OVER?z.detour:null;
  const approach=a&&(a.x-z.x)*a.dx+(a.z-z.z)*a.dz;
  if(a&&!z.vault)runningVault(z,p,a,approach);
  const ready=a&&approach<.613*z.scale&&Math.sin(z.yaw)*a.dx+Math.cos(z.yaw)*a.dz>.84;
  if (
    !z.vault && !z.balance && !(z.braceEnd>GAME.playT) &&
    d < 13 &&
    d > 2 &&
    (a ? ready : z.stuckT > 0.26) &&
    !z.crawl &&
    !z.down &&
    !z.moveName &&
    zSlowK(z) > 0 &&
    (z.type === 'runner' || z.type === 'walker' || (ready && z.type === 'brute')) &&
    z.vaultCd <= 0
  ) {
    z.vaultCd = 0.45;
    const dx = ready?a.dx:(p.x - z.x) / d,
      dz = ready?a.dz:(p.z - z.z) / d;
    const probe=ready?Math.max(.79,approach+.19):.83;
    const x = z.x + dx * probe,
      y = z.z + dz * probe;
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
      // Require a continuous, two-hand-wide support surface. Rounded
      // wreck proxies and unmarked high obstacles have no reliable grip.
      const gx = z.x + dx * (lip + 0.025), gz = z.z + dz * (lip + 0.025);
      const [boxes] = worldCandidates(gx, gx, gz, gz);
      const box = boxes.find(b => b.y1 === top && gx >= b.x0 && gx <= b.x1 && gz >= b.z0 && gz <= b.z1);
      if (!box || !gripClear(box,gx,z.scale) || (!box.mantle && top - z.y > Math.max(1.1, 1.1 * z.scale))) return false;
      const data = box.mantle;
      if (data && (Math.abs(dx) > 0.12 || Math.abs(gx - (box.x0 + box.x1) / 2) > data.halfWidth)) return false;
      const grip = lip + (data?.inset ?? 0.09), landing = lip + (data?.landing ?? 0.275);
      for (const side of [-0.25, 0.25]) {
        for (const l of [grip, landing]) {
          const sx = z.x + dx * l + dz * side * z.scale;
          const sz = z.z + dz * l - dx * side * z.scale;
          if (sx < box.x0 || sx > box.x1 || sz < box.z0 || sz > box.z1 ||
              rayWorld(sx, top + 0.04, sz, 0, 1, 0, 1.95) !== null) return false;
        }
      }
      if(a)a.active=0;
      z.vault = {
        t: 0, dx, dz, from: z.y, top, gripY: top - (data?.drop ?? 0),
        x: z.x + dx * grip, z: z.z + dz * grip, startX: z.x, startZ: z.z,
        landing, lip, travel: landing + (data ? 0.17 : 0.055),
      };
      z.sp = z.mvx = z.mvz = 0;
    }
  }
  const v = z.vault;
  if (!v) return false;
  if (z.down || z.crawl || z.balance || z.braceEnd>GAME.playT || zSlowK(z) <= 0 || z.flinch > 0.35) {
    z.vault = null;
    z.vaultCd = 1;
    return false;
  }
  if(v.fast)return carryVault(z,v,dt,p);
  const old = v.t;
  v.t += (dt * zSlowK(z)) / (z.type === 'runner' ? 0.68 : 1.04);
  if(old<.226&&v.t>=.226)vaultSlap(z,v);
  z.y = lerp(v.from, v.top, zEase(v.t, 0.22, 0.695));
  const move = (zEase(v.t, 0.535, 0.975) - zEase(old, 0.535, 0.975)) * v.travel;
  z.yaw += clamp(wrapA(Math.atan2(v.dx, v.dz) - z.yaw), -dt * 5, dt * 5);
  z.x += v.dx * move;
  z.z += v.dz * move;
  pushOutCircle(z, 0.32 * z.scale);
  z.mv = Math.hypot(z.x - z.lastX, z.z - z.lastZ) / Math.max(0.001, dt);
  z.lastX = z.x;
  z.lastZ = z.z;
  if (v.t >= 1) {
    z.floor = groundAt(z.x, z.z, z.y, 0.17 * z.scale);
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
