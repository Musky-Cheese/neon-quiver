// Contact-space gait library. A cycle starts on left heel strike. Distances
// are metres on a unit actor, duty is the supporting fraction of one cycle.
// Each swing key is [progress, lift in m, shoe pitch in radians].
const FOOT_CYCLES = {
  drag: {
    distance: 1.06,
    duty: 0.63,
    keys: [
      [0, 0, 0],
      [0.23, 0.036, 0.22],
      [0.5, 0.056, 0.18],
      [0.8, 0.037, -0.065],
      [1, 0, 0],
    ],
  },
  walk: {
    distance: 1.36,
    duty: 0.57,
    keys: [
      [0, 0, 0],
      [0.22, 0.04, 0.36],
      [0.45, 0.066, 0.17],
      [0.7, 0.048, -0.04],
      [0.86, 0.035, -0.1],
      [1, 0, 0],
    ],
  },
  sprint: {
    distance: 2.84,
    duty: 0.27,
    keys: [
      [0, 0, 0],
      [0.18, 0.115, 0.84],
      [0.38, 0.276, 0.91],
      [0.57, 0.214, 0.36],
      [0.76, 0.145, -0.02],
      [0.91, 0.07, -0.11],
      [1, 0, 0],
    ],
  },
};
const LEG_SIDES = ['L', 'R'];
const shoeCache = new WeakMap();
// The dense body carries the scan's knees. Give it the ankles its scan was given, by the same rule.
function weighAnkles(geo, shoes) {
  if (geo.userData.ankles) return;
  geo.userData.ankles = true;
  const { skinIndex: id, skinWeight: weight, position: p } = geo.attributes;
  for (const k of LEG_SIDES) {
    const { joint, ankle, pivot } = shoes[k];
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > pivot + 0.075) continue;
      let w = 0;
      for (let j = 0; j < 4; j++) if (id.getComponent(i, j) === joint) w += weight.getComponent(i, j);
      if (w < 0.85) continue;
      const a = 1 - zEase(p.getY(i), pivot - 0.044, pivot + 0.073);
      id.setXYZW(i, joint, ankle, 0, 0);
      weight.setXYZW(i, 1 - a, a, 0, 0);
    }
  }
}
// All stock rigs use identity local bind axes. Split the end of each shin
// once per geometry, preserving the bind transform and the original indices.
function addAnkles(geo, bones, inverses, B) {
  let shoes = shoeCache.get(geo);
  if (!shoes) {
    const { skinIndex: id, skinWeight: weight, position: p } = geo.attributes;
    shoes = {};
    for (const k of LEG_SIDES) {
      const joint = bones.indexOf(B['knee' + k]),
        ankle = bones.length + (k === 'L' ? 0 : 1);
      const bind = inverses[joint].clone().invert().elements;
      let bottom = Infinity,
        toe = 0,
        heel = 0;
      for (let i = 0; i < p.count; i++) {
        if (id.getX(i) !== joint || weight.getX(i) < 0.75) continue;
        bottom = Math.min(bottom, p.getY(i));
        if (p.getY(i) < 0.055) {
          toe = Math.max(toe, p.getZ(i) - bind[14]);
          heel = Math.max(heel, bind[14] - p.getZ(i));
        }
      }
      // Some sculpts store the knee in a later weight slot.
      if (!Number.isFinite(bottom)) bottom = 0;
      const depth = 0.097,
        pivot = bottom + depth, samples = [];
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) > pivot + 0.075) continue;
        let w = 0;
        for (let j = 0; j < 4; j++) if (id.getComponent(i, j) === joint) w += weight.getComponent(i, j);
        if (w < 0.85) continue;
        const a = 1 - zEase(p.getY(i), pivot - 0.044, pivot + 0.073);
        if (p.getY(i) < bottom+.041) samples.push(p.getX(i)-bind[12],p.getY(i)-pivot,p.getZ(i)-bind[14]);
        id.setXYZW(i, joint, ankle, 0, 0);
        weight.setXYZW(i, 1 - a, a, 0, 0);
      }
      shoes[k] = { joint, ankle, pivot, samples:new Float32Array(samples), depth, shin: bind[13] - pivot, toe: clamp(toe, 0.13, 0.29), heel: clamp(heel, 0.045, 0.135) };
    }
    id.needsUpdate = weight.needsUpdate = true;
    shoeCache.set(geo, shoes);
  }
  for (const k of LEG_SIDES) {
    const knee = B['knee' + k],
      a = new THREE.Bone(),
      h = shoes[k].shin;
    a.name = 'ankle' + k;
    a.position.y = -h;
    knee.add(a);
    B[a.name] = a;
    inverses.push(new THREE.Matrix4().makeTranslation(0, h, 0).multiply(inverses[bones.indexOf(knee)]));
    bones.push(a);
  }
  return shoes;
}
function newStep() {
  return {
    anchor: new THREE.Vector3(),
    target: new THREE.Vector3(),
    hip: new THREE.Vector3(),
    locked: false,
    ready: false,
    yaw: 0,
    pitch: 0,
    roll: 0,
    floor: 0,
    progress: 0,
    driving: false,
  };
}
// Draw once from a private stream. A long step needn't imply a fast
// pursuer, and a change of flanking side shouldn't swap the stiff arm.
function gaitProfile(z) {
  const random = mulberry(z.seed * 0x1000000);
  return {
    stride: 2 * random() - 1,
    heft: 2 * random() - 1,
    reach: z.gait === 'walk_c' ? 0.55 + 0.45 * random() : random(),
    stiff: random(),
    lead: z.side,
  };
}
function gaitState(z) {
  return {
    pose: new Float32Array(CAPTURE_DATA.fields.length),
    L: newStep(),
    R: newStep(),
    x: z.x,
    z: z.z,
    yaw: z.yaw,
    angle: z.yaw,
    turn: 0,
    speed: 0,
    phase: (z.phase / TAU) % 1,
    distance: 0,
    stride: 1.22,
    duty: 0.58,
    run: 0,
    energy: 0,
    pelvis: 0,
    strike:0, strikeVelocity:0, support:0,
    lean: 0,
    bank: 0,
    offset: 0,
    travel: 0,
    attention: 0,
    reaching: 0,
    pushSide: 0,
    dragging: 0,
  };
}
function footCurve(track, u, j) {
  // Nonuniform cubic Hermite interpolation. Flat tangents on contact.
  const a = track.keys;
  let i = 1;
  while (i < a.length - 1 && a[i][0] < u) i++;
  const l = a[i - 1],
    r = a[i],
    b = a[i - 2],
    e = a[i + 1],
    span = r[0] - l[0],
    t = clamp((u - l[0]) / span, 0, 1);
  return (
    lerp(l[j], r[j], t * t * (3 - 2 * t)) +
    span *
      t *
      (1 - t) *
      ((1 - t) * (b ? (r[j] - b[j]) / (r[0] - b[0]) : 0) - t * (e ? (e[j] - l[j]) / (e[0] - l[0]) : 0))
  );
}
function gatherStride(z, m, dt) {
  const dx = z.x - m.x,
    dz = z.z - m.z,
    ds = Math.hypot(dx, dz),
    s = z.scale;
  const dyaw = wrapA(z.yaw - m.yaw);
  const odo = z.odometer || 0;
  let d = Math.max(ds, odo - (m.odo ?? odo)) / s;
  m.odo = odo;
  // A frozen body slides with its locked limbs. A crawler can only
  // pull at arm speed. Lateral shoves do not wind the stroke clock.
  const frozen=z.chill>0&&z.chillK<=0&&!z.dead;
  if(frozen||z.crawl&&GAME.state==='playing'){
    const travel=frozen?0:Math.max(.94,1.42*z.speed/s)*dt;
    if(d>travel&&d<.55) {
      const k=1-travel/d;
      for(const side of LEG_SIDES){
        const f=m[side],hand=m.prone?.[side];
        if(hand?.ready){hand.anchor.x+=k*dx;hand.anchor.z+=k*dz}
        if(frozen&&f.ready){
          f.anchor.x+=dx;f.anchor.z+=dz;
          f.target.x+=dx;f.target.z+=dz;
        }
      }
      d=travel;
    }
  }
  const teleported = d > Math.max(1, dt * 13);
  const v = dt && !teleported ? d / dt : 0,
    omega = dt ? dyaw / dt : 0;
  const k = 1 - Math.exp(-dt * (z.type === 'brute' ? 7.5 : 12));
  const prev = m.speed;
  m.speed += k * (v - prev);
  m.lean += k * (clamp((v - prev) * 0.13, -0.11, 0.12) - m.lean);
  m.bank += k * (clamp(-omega * m.speed * 0.021, -0.18, 0.18) - m.bank);
  const limp = clamp((z.legDmg / z.maxHp) * 2.5, 0, 1);
  // A body that has lost most of its blood walks like one: the hurt cycle, at the pace it already had.
  const drag = Math.max(limp, (z.hurt || 0) * .6, z.hunt?.style === 'drag' ? .58 : z.gait === 'walk_b' ? .36 : 0);
  m.injury = lerp(m.injury ?? drag, drag, k);
  const run = zEase(m.speed, 1.95, 3.65);
  m.run += k * (run - m.run);
  // Change metres per cycle, never playback time. Keep the spread tighter
  // at a sprint so the free leg has time to catch up with its landing.
  const rate = (z.type === 'brute' ? 1.09 : 1) + lerp(0.14, 0.085, m.run) * z.gaitProfile.stride;
  const length = lerp(
    lerp(FOOT_CYCLES.walk.distance, FOOT_CYCLES.drag.distance, drag),
    FOOT_CYCLES.sprint.distance,
    m.run,
  );
  // Clamp reach independently from cadence. A shorter stride takes over
  // while braking, on damaged legs and in a pivot.
  // Spend extra sprint distance in flight. The duty cap below still
  // limits how far the hip can travel over a planted shoe.
  const scale = clamp(0.54 + (0.46 * m.speed) / lerp(1.48, 4.7, m.run), 0.47, 1.19 + 0.25 * m.run);
  const near = (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2 < 324 || GAME.state === 'lab';
  if (near && m.speed > 0.15) {
    const ahead = surfaceAt(z, z.x + Math.sin(z.yaw) * 0.64, z.z + Math.cos(z.yaw) * 0.64);
    m.hills = lerp(m.hills || 0, zEase(Math.abs(ahead - z.y), 0.035, 0.13), k);
  } else m.hills = 0;
  const corner = clamp(Math.abs(omega) * 0.075, 0, 0.31);
  m.stride += (length * scale * rate * (1 - 0.23 * m.hills) * (1 - corner) - m.stride) * k;
  m.duty = lerp(0.57 + 0.055 * drag, 0.27, m.run);
  m.duty = Math.min(m.duty, lerp(0.754, 0.658, m.run) / m.stride);
  const pivot = Math.abs(dyaw) * 0.34;
  m.energy += k * (zEase(Math.max(m.speed, Math.abs(omega) * 0.22), 0.02, 0.56) - m.energy);
  const step = teleported ? 0 : Math.min(0.31, Math.hypot(d, pivot) / m.stride);
  m.phase = (m.phase + step) % 1;
  m.distance += d;
  m.travel = step;
  m.stepDistance = d;
  if (teleported) m.L.ready = m.R.ready = false;
  const heading = ds > 0.0001 ? Math.atan2(dx, dz) : z.yaw;
  const rel = wrapA(heading - z.yaw);
  m.back = Math.abs(rel) > 2.12;
  const orient = wrapA(rel + (m.back ? Math.PI : 0));
  m.offset += k * (clamp(orient, -0.74, 0.74) - m.offset);
  m.angle = z.yaw + rel;
  m.turn = omega;
  m.x = z.x;
  m.z = z.z;
  m.yaw = z.yaw;
  z.gaitU = m.phase;
}

// Keep the backswing outside the leg even through a cut. Work in pelvis
// space after foot placement. The arm can be twisted around the humeral
// head, never stretched, and gives up this constraint before contact.
const swingTip = new THREE.Vector3(), swingHand = new THREE.Vector3(), swingWrist = new THREE.Vector3(),
  swingLeg = new THREE.Vector3(), swingLever = new THREE.Vector3(),
  swingOut = new THREE.Vector3(), swingAxis = new THREE.Vector3(),
  swingTurn = new THREE.Quaternion();
function swingPoint(v,elbow,shoulder,spine) {
  v.multiply(elbow.scale).applyQuaternion(elbow.quaternion).add(elbow.position)
    .multiply(shoulder.scale).applyQuaternion(shoulder.quaternion);
  swingLever.copy(v);
  return v.add(shoulder.position).multiply(spine.scale).applyQuaternion(spine.quaternion).add(spine.position);
}
function swingGap(v,hip,side,d2) {
  // The sagittal projection avoids swapping sides when the wrist
  // passes behind the thigh. Taper the clearance towards the knee.
  const y = v.y-hip.y, z = v.z-hip.z;
  const t = clamp((swingLeg.y*y+swingLeg.z*z)/d2, 0, 1);
  const dy=y-t*swingLeg.y, dz=z-t*swingLeg.z;
  const radius=.16-.034*t;
  return radius - (dy*dy+dz*dz)/(.36-.067*t) - side*(v.x-hip.x-t*swingLeg.x);
}
function clearSwing(z,r) {
  const free = z.moveName ? 1-zEase(z.atkT,0,.19)*(1-zEase(z.atkT,.81,1)) : 1;
  if (!free || z.motion.air) return;
  const B=r.B,spine=B.spine;
  for (const {k} of r.mz.hands) {
    const side=k==='R'?1:-1;
    const upper=B['shoulder'+k], el=B['elbow'+k], wrist=B['wrist'+k];
    const hip=B['hip'+k], grip=B['grip'+k];
    swingPoint(swingWrist.copy(wrist.position),el,upper,spine);
    swingTip.set(0,-.083,0).applyQuaternion(grip.quaternion).add(grip.position)
      .applyQuaternion(wrist.quaternion).add(wrist.position);
    swingPoint(swingTip,el,upper,spine);
    swingHand.copy(grip.position).applyQuaternion(wrist.quaternion).add(wrist.position);
    swingPoint(swingHand,el,upper,spine);
    swingLeg.copy(B['knee'+k].position).applyQuaternion(hip.quaternion);
    const d2 = Math.max(.0001,swingLeg.y*swingLeg.y+swingLeg.z*swingLeg.z);
    const clearance = Math.max(1.17*swingGap(swingWrist,hip.position,side,d2),
      swingGap(swingHand,hip.position,side,d2),.92*swingGap(swingTip,hip.position,side,d2));
    // Keep the high arm beside the face on the recovery stroke.
    const gap = Math.max(clearance,.091-side*swingHand.x-.81*Math.max(0,.326-swingHand.y));
    if (gap < -.021) continue;
    // Round the onset so the hand doesn't change speed on grazing contact.
    const slide = gap < .021 ? (gap+.021)**2/.084 : gap;
    swingOut.set(side,0,0).applyQuaternion(swingTurn.copy(spine.quaternion).invert()).multiply(spine.scale);
    swingAxis.crossVectors(swingLever,swingOut);
    const angle = Math.min(.51, slide/Math.max(.22,swingAxis.length()))*free;
    upper.quaternion.premultiply(swingTurn.setFromAxisAngle(swingAxis.normalize(),angle));
  }
}
// A shared support clock drives both the recorded performance and the IK.
// Remove absolute camera-facing offsets before applying actor yaw and aim.
function gaitBody(z, r, m, dt, time) {
  const B = r.B, c = sampleStride(z, m), u = m.phase * TAU;
  const { heft, reach, stiff, lead } = z.gaitProfile;
  const w = m.energy, run = m.run, weak = z.lame || z.side;
  const load = Math.max(0, -Math.sin(u) * weak) * m.injury * w;
  const mass = z.type === 'brute' || z.type === 'boss' ? 1 : .45;
  const fast = z.type === 'runner' || z.type === 'climber';
  const cycle = time * (fast ? 4.6 : 2.1) * z.breath + z.seed;
  const breath = Math.sin(cycle + .35*Math.sin(cycle*.37));
  // Load after heel strike and recover on the opposite leg. Capture and
  // IK retain the same distance clock, even during a stagger.
  const settle = w * mass * (1 + 0.52 * heft) * (.5+.5*Math.cos(2*u-.78))**3;
  const transfer = w * Math.sin(u-.5) * (.012+.014*mass+.019*m.injury + .009*heft);
  // Carry more weight over the planted hip. The shoulder on the stiff
  // side hangs low, then catches up as the opposite leg takes the load.
  const sway = w * Math.sin(u - 0.26) * (1 - 0.66 * run);
  const droop = w * lead * stiff * (0.075 + 0.045 * lead * Math.sin(u - 0.7));
  const shiver = Math.max(0,Math.cos(time*1.81+z.seed*7))**24*Math.sin(time*19+z.seed);
  // Keep the head on the last believable target, even on a crossing
  // step. A discarded line of sight never supplies a new player bearing.
  const rush = z.type === 'runner', heavy = z.type === 'brute';
  const focus = z.signal || PLAYER;
  const visible = z.titleYaw === undefined && (z.los || z.signal) && !z.moveName;
  const clue = !visible && !z.moveName && z.focus > 0 && !z.los;
  const dx = (clue ? z.mx : focus.x) - z.x, dz = (clue ? z.mz : focus.z) - z.z;
  const az = visible || clue ? wrapA(Math.atan2(dx, dz) - z.yaw) : 0;
  const d = visible ? Math.hypot(dx, dz) : Infinity;
  const watch = Math.abs(az) < 1.91 && d < 24;
  const sight = z.signal ? ALARM.y : PLAYER.y + PLAYER.eyeH;
  const eye = z.y + (r.restY + .625 - .094 * run) * z.scale;
  const level = watch ? clamp(Math.atan2(eye - sight, Math.max(d, .6)), -.58, .56) : 0;
  const follow = 1 - Math.exp(-dt * (rush ? 11 : heavy ? 5.3 : 7.7));
  const look = Math.abs(az) < 1.91 ? clamp(az, -.83, .83) : 0;
  z.look = lerp(z.look, look, follow);
  z.lookP = lerp(z.lookP, level, follow);
  m.attention = lerp(m.attention, watch ? 1 : 0, follow);
  const pressing = watch && !z.signal && MELEE_TYPES[z.type] && !z.stun && !z.balance &&
    !z.burn && !z.flinch && !z.stumble && !m.air && !(z.braceEnd > GAME.playT);
  const urge = pressing ? (1 - zEase(d, rush ? 4.2 : heavy ? 2.8 : 2.1,
    rush ? 8.35 : heavy ? 5.6 : 5.1)) * (1 - zEase(Math.abs(az), .64, 1.32)) : 0;
  m.reaching = lerp(m.reaching, urge, follow);
  // The strike owns the shoulders and chest at commitment. In particular
  // there is no tracking correction in the swept contact interval.
  const close = m.reaching * (z.moveName ? 1 - zEase(z.atkT, 0, .22) : 1);
  const sprint = rush ? zEase(m.speed, .63, 3.29) * (1 - .39*m.injury) : 0;
  const intent = Math.cos(u - 0.22);
  const hipTwist = (c[3] * (0.88 - 0.48 * run) + intent * (0.063 + 0.09 * run)) * w + m.offset * 0.52;
  const tilt = c[4] * w + transfer;
  const lean = lerp(0.24, c[5] * 0.78 + 0.16 - 0.09 * run, w)
    + 0.08 * load + m.lean + (fast?.022:.014) * breath + .032*settle + 0.043 * Math.sin(z.seed * 2.7)
    + w * (0.08 * heft + 0.1 * (reach - 0.5));
  const yaw = w * (0.75 * c[6] - 0.045 * intent) + 0.22 * z.look - lead * .143 * close;
  const roll = m.bank + 0.82 * c[7] * w + 0.095 * weak * load - transfer*.55 - droop + .045 * heft * sway;
  const bob = c[1] * (1.04 - 0.15 * run) - 0.011 * Math.cos(2 * u - 0.52);
  const drop = 0.034 + .013*settle + w * (0.035 + 0.027 * run - bob) + 0.045 * load;
  B.pelvis.position.set(
    w * (0.92 * c[0] - 0.01 * Math.sin(u)) + transfer*.35 - .017 * heft * sway,
    r.restY - drop - 0.114 * Math.sin((Math.PI * m.landing) / 0.24),
    w * c[2] * 0.44,
  );
  B.pelvis.quaternion.copy(qEuler(0, hipTwist, tilt));
  // Asymmetric head cant, hunched spine, and uneven shoulder drop break up symmetrical silhouettes
  const asymTilt = Math.sin(z.seed * 13.7) * (heavy ? .11 : .21);
  const asymTwist = Math.cos(z.seed * 9.3) * (heavy ? .05 : .11);
  const asymDrop = Math.sin(z.seed * 7.1) * (heavy ? .04 : .085);
  const pitch = lean + (rush ? .09 : .165) * close + Math.abs(asymDrop) * .55;
  B.spine.quaternion.copy(qEuler(pitch, yaw - hipTwist + asymTwist, roll - tilt + asymDrop));
  B.neck.quaternion.copy(qEuler(
    0.185 + w * (0.43 * (c[8] - 0.51) - 0.16 * run) - pitch * .86 - .161 * m.attention + .84 * z.lookP,
    z.look * .88 - yaw * .79 - asymTwist * .45 + .024*shiver, -roll * .66 + asymTilt,
  ));
  B.jaw.quaternion.copy(qEuler(0.24 + z.jaw * 0.34 + 0.055 * breath + .08 * close, 0, 0));
  const counter=z.detour;
  let prepare=0;
  if(counter&&counter.active===DETOUR.OVER&&!z.moveName&&z.vaultCd<=0){
    const dist=((counter.x-z.x)*counter.dx+(counter.z-z.z)*counter.dz)/z.scale;
    const aligned=counter.dx*Math.sin(z.yaw)+counter.dz*Math.cos(z.yaw);
    prepare=(1-zEase(dist,.686,rush?1.48:1.21))*zEase(aligned,.68,.94);
  }
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1, j = side < 0 ? 9 : 19;
    const hang = 0.11 * Math.sin(z.seed * 0.72 + side * 1.42);
    const leading = side === lead;
    // A braced arm stays forward through more of the stride. Its opposite
    // number swings freely to counter the hips, even at a full run.
    const brace = leading ? stiff : 0;
    const bias = leading ? -0.06 - 0.5 * reach : 0.1 + 0.19 * reach;
    const pump = -side * Math.cos(u + 0.11 - 0.42 * brace) * (0.235 + 0.31 * run);
    const drive = (0.91 * c[j] + pump) * (1 - 0.48 * brace) + bias * (1 - 0.64 * run) + 0.095 - 0.34 * run;
    const flex = clamp(c[j + 2] * 0.54 + 0.15 + run * 0.56 - pump * 0.21 + brace * (0.46 - 0.58 * reach), 0.105, 1.74);
    const spread = clamp(0.105 + 0.53 * side * c[j + 1], 0.15, 0.47);
    // Pump opposite the striking foot. Shorten the lever on recovery
    // before the elbow drives through, then open on the backswing.
    const beat = side * Math.cos(u + .31 - .22*brace);
    const pull = .113 + .55*bias + .31*(c[j]-.53) - (.738-.054*brace)*beat;
    const bend = clamp(1.279 + .21*c[j+2] + .22*beat - .096*side*Math.sin(u) + .13*(brace - stiff*.61), 1.013, 1.824);
    const active = leading ? .91-.11*stiff : rush ? .072 : .28-.16*stiff;
    const take = close * active;
    const poised = (rush ? .27 : .12) * (1-w) * (leading ? 1 : -.71);
    const stride = lerp(-.19, lerp(drive, pull, sprint), w) - lean - poised + hang + .04*side*breath + .026*shiver;
    const angle = heavy ? -.92 : rush ? -1.176 : -1.43;
    const extend = angle - pitch + .117*breath + .24*z.lookP - .111*beat*w;
    const arc = lerp(lerp(.19, spread - .015*run, w), .238-.091*beat, sprint);
    const reachSide = (heavy ? .296 : .169) + .082*reach;
    const shoulder = B['shoulder'+k], elbow = B['elbow'+k];
    shoulder.quaternion.copy(qEuler(
      lerp(stride, extend, take), side * (.02 + .115*sprint) + (.478*z.look + side*.044)*take,
      side * lerp(arc, reachSide, take),
    ));
    const curl = lerp(.29 + (leading ? .22 : 0), lerp(flex, bend, sprint), w);
    const grip = (rush ? .51 : heavy ? .726 : .32) + .19*stiff + .081*beat;
    elbow.quaternion.copy(qEuler(
      -lerp(curl, grip, take), -side * (.17 + .11*run - .216*sprint - .046*take), -.053*side + c[j+3]*.24*w*(1-take),
    ));
    // Roll about the forearm after flexion, never in shoulder space.
    const rollIn = lerp((.77 + .46*zEase(flex, .59, 1.34))*run, .528 + .218*beat, sprint);
    const pronate = lerp(rollIn, 1.24, take);
    if (pronate > .001) addRot(elbow, 0, -side*pronate, 0);
    // Tuck both elbows on approach before the fingers cross the rim.
    if(prepare>0){
      blendRot(shoulder,prepare,-.15-.069*side-.046*beat,.103*side,.33*side);
      blendRot(elbow,prepare,-1.233+.079*side,-.367*side,0);
    }
  }
}
