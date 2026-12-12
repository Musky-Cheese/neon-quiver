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
    distance: 2.48,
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
        pivot = bottom + depth;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) > pivot + 0.075) continue;
        let w = 0;
        for (let j = 0; j < 4; j++) if (id.getComponent(i, j) === joint) w += weight.getComponent(i, j);
        if (w < 0.85) continue;
        const a = 1 - zEase(p.getY(i), pivot - 0.044, pivot + 0.073);
        id.setXYZW(i, joint, ankle, 0, 0);
        weight.setXYZW(i, 1 - a, a, 0, 0);
      }
      shoes[k] = { depth, shin: bind[13] - pivot, toe: clamp(toe, 0.13, 0.29), heel: clamp(heel, 0.045, 0.135) };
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
  };
}
function gaitState(z) {
  return {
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
    lean: 0,
    bank: 0,
    offset: 0,
    travel: 0,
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
  const d = Math.max(ds, odo - (m.odo ?? odo)) / s;
  m.odo = odo;
  const teleported = d > Math.max(1, dt * 13);
  const v = dt && !teleported ? d / dt : 0,
    omega = dt ? dyaw / dt : 0;
  const k = 1 - Math.exp(-dt * 12);
  const prev = m.speed;
  m.speed += k * (v - prev);
  m.lean += k * (clamp((v - prev) * 0.13, -0.11, 0.12) - m.lean);
  m.bank += k * (clamp(-omega * m.speed * 0.021, -0.18, 0.18) - m.bank);
  const limp = clamp((z.legDmg / z.maxHp) * 2.5, 0, 1);
  const drag = Math.max(limp, z.gait === 'walk_b' ? 0.36 : 0);
  m.injury = drag;
  const run = zEase(m.speed, 1.95, 3.65);
  m.run += k * (run - m.run);
  const rate = 1 + 0.061 * Math.sin(z.seed * 4.53);
  const length = lerp(
    lerp(FOOT_CYCLES.walk.distance, FOOT_CYCLES.drag.distance, drag),
    FOOT_CYCLES.sprint.distance,
    m.run,
  );
  // Clamp reach independently from cadence. A shorter stride takes over
  // while braking, on damaged legs and in a pivot.
  const scale = clamp(0.54 + (0.46 * m.speed) / lerp(1.48, 4.7, m.run), 0.47, 1.19);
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
// Start, stop, load transfer and contralateral upper-body keying share the
// very same support clock. No extra time oscillator for locomotion.
function gaitBody(z, r, m, dt, time) {
  const B = r.B,
    u = m.phase * TAU,
    run = m.run,
    w = m.energy;
  const left = Math.cos(u - 0.12),
    swing = Math.cos(u - 0.22);
  const push = Math.sin(u + 0.08),
    limp = m.injury,
    weak = z.lame || z.side;
  const load = Math.max(0, -push * weak) * limp * w;
  const breath = Math.sin(time * 2.1 * z.breath + z.seed);
  const slow = z.type === 'brute' || z.type === 'boss';
  const bend = slow ? 0.22 : 0.325 + 0.052 * Math.sin(z.seed * 2.7);
  const shoulder = lerp(0.29, 0.88, run) * w;
  const yaw = lerp(0.101, 0.205, run) * swing * w;
  const lean = bend + 0.135 * run + 0.09 * load + m.lean + 0.016 * breath;
  const look =
    z.los && !z.moveName ? clamp(wrapA(Math.atan2(PLAYER.x - z.x, PLAYER.z - z.z) - z.yaw), -0.74, 0.74) : 0;
  z.look += (look - z.look) * (1 - Math.exp(-dt * 5));
  const roll = m.bank + 0.05 * Math.cos(z.seed * 3.5) + 0.1 * weak * load;
  const weight = lerp(0.032, 0.019, run) * push * w;
  const hipTwist = left * w * 0.098 + m.offset * 0.52;
  B.pelvis.position.set(-weight, r.restY, 0);
  B.pelvis.quaternion.copy(qEuler(0, hipTwist, 0.038 * left * w));
  B.spine.quaternion.copy(qEuler(lean, -yaw - hipTwist * 0.84 + z.look * 0.22, roll - 0.022 * left * w));
  B.neck.quaternion.copy(
    qEuler(
      -lean * 0.55 + 0.117 - 0.095 * run + 0.029 * Math.sin(2 * u - 0.6) * w,
      z.look * 0.56 + yaw * 0.64,
      -roll * 0.6 + 0.087 * Math.sin(z.seed),
    ),
  );
  B.jaw.quaternion.copy(qEuler(0.18 + z.jaw * 0.32 + 0.045 * breath, 0, 0));
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1;
    const hang = 0.107 * Math.sin(z.seed * 0.72 + side * 1.42);
    const drive = -side * swing * shoulder * (side === z.side ? 1 : 0.78 + 0.22 * run);
    const reach = z.gait === 'walk_c' && side === z.side ? 0.49 * (1 - run) : 0;
    B['shoulder' + k].quaternion.copy(
      qEuler(
        -lean + drive + hang - reach - 0.1 + run * 0.32,
        side * 0.13,
        side * (0.17 + 0.07 * run + 0.035 * Math.cos(u) * w),
      ),
    );
    B['elbow' + k].quaternion.copy(
      qEuler(-0.19 - 0.93 * run - 0.13 * Math.max(0, -drive) + hang, side * 0.64, -side * 0.085),
    );
  }
  // Compression after contact, rising through toe-off. Airborne run apex
  // occurs between supports, not when the foot is loaded.
  const compression = 0.5 + 0.5 * Math.cos(2 * u - lerp(0.33, 1.47, run));
  const drop = 0.027 + w * (0.003 + 0.056 * compression + run * (0.021 + 0.013 * compression)) + 0.066 * load;
  B.pelvis.position.y -= drop + 0.114 * Math.sin((Math.PI * m.landing) / 0.24);
}
