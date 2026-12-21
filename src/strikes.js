// Strike clock drives both the root step and the pose. Contact runs after
// pose sampling, including on simulation steps with no render.
const STRIKES = {
  rake: { length: 0.91, step: 0.38, power: 1 },
  snare: { length: 1.17, step: 0.42, power: 0.65 },
  drive: { length: 0.94, step: 1.75, power: 1.2 },
  maul: { length: 1.46, step: 0.78, power: 1 },
  hook: { length: 0.96, step: 0.23, power: 0.7 },
};
function zEase(t, a, b) {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}
function zClear(z, p, h) {
  const dx = p.x - z.x,
    dz = p.z - z.z,
    d = Math.hypot(dx, dz);
  return rayWorld(z.x, h, z.z, dx, 0, dz, d) === null;
}
function zBreak(z) {
  if (PLAYER.captor === z) PLAYER.captor = null;
  if (!z.moveName) return;
  z.moveName = null;
  z.atkCd = 0.65;
  if (!z.dead) z.state = 'walk';
}
function zStrike(z, dt, p, reach) {
  if (GAME.state !== 'playing') return;
  if (z.braceEnd>GAME.playT || z.wakeBlend > 0 || z.sleep > 0 || zSlowK(z) <= 0 || z.down > 0 || z.stumble > 0.42) {
    zBreak(z);
    return;
  }
  if (
    z.state === 'walk' &&
    z.atkCd <= 0 && z.detour?.active!==DETOUR.OVER &&
    (!MELEE_TYPES[z.type] || z.tok || z.crawl) &&
    (!z.crawl || z.crawlT > 0.82)
  ) {
    const dx = p.x - z.x,
      dz = p.z - z.z,
      d = Math.hypot(dx, dz);
    const charge = z.type === 'runner' && !z.crawl && d > 1.8 && z.mv > 2.2;
    if (
      d > (charge ? 3.35 : reach) ||
      Math.abs(wrapA(Math.atan2(dx, dz) - z.yaw)) > 0.53 ||
      Math.abs(p.y - z.y) > (z.crawl ? 0.45 : 1.05) ||
      !zClear(z, p, z.y + (z.crawl ? 0.28 : 0.87))
    )
      return;
    // Cap overlapping commitments independently of the approach slots.
    let active = 0;
    for (const other of ZOMBIES)
      if (other.moveName && !other.dead && other.atkT < 0.75) {
        if (++active >= 3 || other.atkT < 0.14) return;
      }
    z.moveName = z.crawl
      ? 'hook'
      : z.type === 'brute'
        ? 'maul'
        : charge
          ? 'drive'
          : z.type === 'walker' && (Math.floor(z.seed) + z.atkN) % 3 === 1
            ? 'snare'
            : 'rake';
    z.handSide = (z.atkN++ % 2 ? 1 : -1) * z.side;
    // Sample the endpoint once, before commitment. Collision can shorten
    // the step, but a dodge can never move the endpoint afterwards.
    const cap=STRIKES[z.moveName].step;
    const base=z.moveName==='drive'?1.15:1.01;
    z.stepDistance=clamp(d-base*z.scale,0,cap*(charge?1.28:1.14));
    z.state = 'attack';
    z.atkT = 0;
    z.hitDone = false;
    z.prevHand = null;z.overreach=0;z.obstructed=false;
    z.duration = STRIKES[z.moveName].length * (0.94 + 0.12 * z.holdR) * (z.fury > 0 ? 0.9 : 1);
    z.mvx *= 0.2;
    z.mvz *= 0.2;
    z.sp *= 0.2;
    z.jaw = 1;
    const cue = z.crawl ? 'rattle' : z.moveName === 'maul' ? 'bellow' :
      z.moveName === 'drive' ? 'shriek' : z.moveName === 'snare' ? 'inhale' : 'snarl';
    infectedCall(z, cue, 3);
  }
  if (!z.moveName) return;
  const t=z.atkT;
  z.atkT += (dt * zAtkK(z)) / z.duration;
  if(t<.323&&z.atkT>=.323)AUD.swing(p.at(z.x,z.z,z.y+(z.crawl?.32:1.2)),z.moveName==='maul');
  if(!z.hitDone&&t<=.76&&z.atkT>.76){
    const dx=Math.sin(z.yaw),dz=Math.cos(z.yaw);
    const blocked=rayWorld(z.x,z.y+(z.crawl?.27:.78),z.z,dx,0,dz,.87*z.scale);
    z.obstructed=blocked!==null;
    z.overreach=z.moveName==='drive'?1:z.moveName==='maul'?.86:.54;
    AUD.miss(p.at(z.x+.43*dx,z.z+.43*dz,z.y+.6),z.obstructed);
  }
  if (z.atkT >= 1) {
    const missed=!z.hitDone;
    zBreak(z);
    z.atkCd = rand(0.38, 0.75);
    if(missed){
      // A missed commitment costs balance. Yield the inside lane and
      // brake before turning. The case where a hit lands is unchanged.
      z.balance=z.balanceTime=.22+.25*z.overreach;
      z.atkCd+=z.balance*.8;
      z.tok=false;z.tokCd=Math.max(z.tokCd||0,z.balance+.08);
      z.flank=-z.handSide;
    }
  }
}
function stepFraction(z,t) {
  return zEase(t,z.moveName==='drive'?.225:.29,.61);
}
function zDrive(z, dt) {
  const t = z.atkT,
    u = t + (dt * zAtkK(z)) / z.duration;
  const miss=z.overreach&&!z.obstructed&&!z.crawl?(z.moveName==='drive'?.354:.132)*z.overreach:0;
  const step=z.stepDistance*(stepFraction(z,u)-stepFraction(z,t))+
    miss*(zEase(u,.76,.997)-zEase(t,.76,.997));
  z.x += Math.sin(z.yaw) * step;
  z.z += Math.cos(z.yaw) * step;
}
// Elbow -> fingertip capsule, plus previous fingertip -> fingertip sweep.
// No render dependency. Only the unloaded-rig fallback uses a local arm proxy.
const zPalm = V0(),
  zElbow = V0(),
  zLow = V0(),
  zHigh = V0();
function zContact(z, p) {
  if (!z.moveName || z.dead || z.hitDone || z.atkT < 0.32 || z.atkT > 0.76 || GAME.state !== 'playing') return;
  const B = z.rig?.B,
    t = z.atkT;
  zLow[0] = zHigh[0] = p.x;
  zLow[2] = zHigh[2] = p.z;
  zLow[1] = p.y + 0.28;
  zHigh[1] = p.y + p.eyeH - 0.09;
  for (let i = 0; i < 2; i++) {
    const sign = i ? -z.handSide : z.handSide;
    if (i && (z.moveName === 'rake' || z.crawl)) break;
    if (B) {
      const m = (sign < 0 ? B.elbowL : B.elbowR).matrixWorld.elements;
      M4.pt(m, 0, 0, 0, zElbow);
      M4.pt(m, 0, -0.405, 0, zPalm);
    } else {
      const d = z.scale * (0.48 + 0.65 * Math.sin(Math.PI * zEase(t, 0.31, 0.8)));
      zPalm[0] = z.x + Math.sin(z.yaw) * d;
      zPalm[1] = z.y + (z.crawl ? 0.25 : 1);
      zPalm[2] = z.z + Math.cos(z.yaw) * d;
      zElbow[0] = (zPalm[0] + z.x) / 2;
      zElbow[1] = zPalm[1];
      zElbow[2] = (zPalm[2] + z.z) / 2;
    }
    const r2 = (0.32 + 0.145 * z.scale) ** 2;
    const touch =
      segSegDist2(zElbow, zPalm, zLow, zHigh) < r2 ||
      (!i && z.prevHand && segSegDist2(z.prevHand, zPalm, zLow, zHigh) < r2);
    if (!i) {
      z.prevHand = z.sweep;
      for (let j = 0; j < 3; j++) z.sweep[j] = zPalm[j];
    }
    if (
      touch &&
      t >= 0.42 &&
      zClear(z, p, clamp(zPalm[1], zLow[1], zHigh[1])) &&
      zClear(z, p, z.y + (z.crawl ? 0.25 : 0.86))
    ) {
      z.hitDone = true;
      const hp = p.hp;
      p.hurt(z.T.dmg * z.dmgK * STRIKES[z.moveName].power * (z.buffT > 0 ? 1.2 : 1), z.x, z.z,attackSource(z));
      if (z.moveName === 'snare' && hp > p.hp && !p.captor) p.captor = z;
      return;
    }
  }
}
function zGrip(p) {
  const z = p.captor;
  if (!z) return 1;
  if (
    z.dead ||
    !z.moveName ||
    z.atkT > 0.87 ||
    zSlowK(z) <= 0 ||
    p.y > z.y + 0.4 ||
    Math.hypot(z.x - p.x, z.z - p.z) > 1.55 ||
    !zClear(z, p, z.y + 0.9)
  ) {
    p.captor = null;
    return 1;
  }
  return 0.38;
}
// Procedural attack clips layered over the existing lower-body step.
function zStrikePose(z, B) {
  const t = z.atkT,
    name = z.moveName,
    s = z.handSide;
  const w = zEase(t, 0, 0.22) * (1 - zEase(t, 0.69, 1));
  const snap = zEase(t, name === 'snare' ? 0.43 : 0.35, 0.58),
    across = zEase(t, 0.45, 0.73);
  const heavy = name === 'maul',
    low = name === 'hook',
    drive = name === 'drive';
  const twist = name === 'rake' ? s * (0.53 - 1.02 * across) : 0;
  // Unload the driving side before the step. Return the other shoulder
  // only after commitment. The contact clock and sweep stay unchanged.
  const load = zEase(t, 0, 0.24) * (1 - zEase(t, 0.26, 0.45));
  const settle = zEase(t, 0.69, 0.79) * (1 - zEase(t, 0.8, 1));
  if (!low) {
    addRot(B.pelvis, 0, s * (0.147 * load - 0.094 * settle), 0.053 * load * s);
    B.pelvis.position.y -= (heavy ? 0.043 : 0.024) * load + 0.038 * settle;
    B.pelvis.position.z += 0.042 * settle;
    addRot(B.neck, -0.14 * load + 0.12 * settle, -s * 0.15 * load, 0);
  }
  if (!low) {
    blendRot(B.spine, w, lerp(drive ? 0.47 : -0.18, heavy ? 0.88 : 0.56, snap), twist, -twist * 0.32);
    blendRot(B.neck, w, lerp(drive ? -.391 : .12, drive ? -.575 : -.4, snap), -.45*twist, 0);
    B.pelvis.position.z-=.084*w*(1-snap);
    B.pelvis.position.x-=s*.055*w*(1-snap);
    B.pelvis.position.y -= w * (drive ? 0.14 : heavy ? 0.09 : 0.05) * (1 - 0.6 * snap);
    if (drive) {
      // Rise off the braced leg, then absorb the landing through the
      // hips. Leave the axis, distance and time of the attack untouched.
      const flight = zEase(t,.238,.372)*(1-zEase(t,.397,.568));
      const land = zEase(t,.527,.622)*(1-zEase(t,.627,.781));
      B.pelvis.position.y += .083*flight - .044*land;
      addRot(B.spine,.078*load,0,0);
      addRot(B.neck,-.076*load,0,0);
    }
  }
  for (const side of [-1, 1]) {
    const arm = side < 0 ? B.shoulderL : B.shoulderR,
      el = side < 0 ? B.elbowL : B.elbowR;
    if ((name === 'rake' || low) && side !== s) {
      if (!low) blendRot(arm, w, -1 + snap * 1.25, 0, side * 0.55);
      continue;
    }
    const cock = heavy ? -2.88 : drive ? 0.54 : low ? -1.6 : -1.05;
    const end = low ? -2.56 : heavy ? -1.78 : -2.02;
    const yaw = side * (name === 'rake' ? 1.08 - 1.98 * across : lerp(0.44, -0.27, snap));
    if (drive && t < .5) {
      // A tucked guard unfolds into the two-handed shove. Both paths
      // join at half time, before a full length charge reaches contact.
      const front = side === s;
      const hold = 1 - zEase(t,.348,.5);
      const guard = front ? 1.35 + .24*load : .19 - .11*load;
      const pitch = lerp(cock,end,snap) - guard*hold;
      const bend = lerp(-1.02,-.1,snap) - (front ? .624 : .231)*hold;
      blendRot(arm,w,pitch,yaw-side*(front ? .32 : .398)*hold,
        side*(.09+(front ? .516 : .486)*hold));
      blendRot(el,w,bend,front ? -.236*side*hold : 0,0);
      continue;
    }
    blendRot(arm, w, lerp(cock, end, snap), yaw, side * 0.09);
    blendRot(el, w, lerp(-1.02, -0.1, snap), 0, 0);
    if (!low) {
      addRot(arm, (side === s ? 0.24 : -0.11) * load, 0, side * 0.12 * settle);
      addRot(el, -0.39 * settle, 0, 0);
    }
  }
}

// The wrist falls first, then a delayed recovery through hips and
// shoulder. This layer runs after attack sampling, before foot support.
function missPose(z,B){
  if(!z.overreach||(!z.moveName&&!z.balance))return;
  const s=z.handSide,a=z.moveName?zEase(z.atkT,.762,1):zEase(z.balance/z.balanceTime,0,1);
  const w=a*z.overreach;
  if(!w)return;
  const arm=s<0?B.shoulderL:B.shoulderR;
  const elbow=s<0?B.elbowL:B.elbowR;
  const lean=z.obstructed?-.156:.224;
  B.pelvis.position.z+=lean*w*.17;
  B.pelvis.position.y-=.053*w;
  addRot(B.pelvis,.069*w,-.097*s*w,.06*s*w);
  addRot(B.spine,lean*w,-.227*s*w,-.126*s*w);
  addRot(B.neck,-.4*lean*w,.12*s*w,.07*s*w);
  addRot(arm,(z.obstructed?-.35:.3)*w,-.19*s*w,.21*s*w);
  addRot(elbow,-(z.obstructed?.88:.21)*w,0,0);
}
