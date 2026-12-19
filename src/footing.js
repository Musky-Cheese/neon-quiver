// Animation-space planning with world-space support anchors. All the points
// passed to the solver below are in the root's unscaled local frame.
const ikDown = new THREE.Vector3(0, -1, 0),
  ikAxis = new THREE.Vector3(),
  ikPole = new THREE.Vector3(),
  ikUpper = new THREE.Vector3(),
  ikLower = new THREE.Vector3(),
  ikQ1 = new THREE.Quaternion(),
  ikQ2 = new THREE.Quaternion();
function twoLink(upper, lower, parentQ, origin, goal, reach, bend) {
  const a = lower.position.length(),
    b = reach;
  ikAxis.subVectors(goal, origin);
  const length = ikAxis.length();
  if (length < 0.00001) return;
  ikAxis.multiplyScalar(1 / length);
  // Ease the final four centimetres into extension. A hard cut at the
  // reach sphere makes knee velocity unbounded as the leg straightens.
  const reserve = a + b - length;
  const d = reserve < 0.044
    ? a + b - 0.003 - 0.041 * Math.exp((reserve - 0.044) / 0.041)
    : Math.max(length, Math.abs(a - b) + 0.015);
  // Keep the bend plane stable even when close to full extension.
  ikPole.copy(bend).addScaledVector(ikAxis, -bend.dot(ikAxis)).normalize();
  const x = (a * a + d * d - b * b) / (2 * d),
    y = Math.sqrt(Math.max(0, a * a - x * x));
  ikUpper.copy(ikAxis).multiplyScalar(x).addScaledVector(ikPole, y).normalize();
  ikLower
    .copy(ikAxis)
    .multiplyScalar(d - x)
    .addScaledVector(ikPole, -y)
    .normalize();
  ikQ1.setFromUnitVectors(ikDown, ikUpper);
  ikQ2.setFromUnitVectors(ikDown, ikLower);
  upper.quaternion.copy(parentQ).invert().multiply(ikQ1);
  lower.quaternion.copy(ikQ1).invert().multiply(ikQ2);
  // ikQ2 remains the lower segment orientation in root space.
}
function surfaceAt(z, x, zz) {
  const h = groundAt(x, zz, z.y + 0.15, 0);
  return h < z.y - 0.35 ? z.y - 0.12 : h;
}
function stepTarget(z, m, r, k, dt, detail) {
  const foot = m[k],
    side = k === 'L' ? -1 : 1,
    shoe = r.shoes[k],
    s = z.scale,
    u = (m.phase + (side > 0 ? 0.5 : 0)) % 1;
  const reach = m.duty * m.stride * 0.5;
  const moving = m.travel > 1e-5 && (m.stepDistance > 0.0008 || Math.abs(m.turn) > 0.25);
  const lastX = foot.target.x,
    lastY = foot.target.y,
    lastZ = foot.target.z;
  const { heft, lead: leadSide, stiff } = z.gaitProfile;
  const stance = (z.type === 'brute' ? 0.088 : 0.015) + 0.012 * m.run + 0.023 * heft;
  const lateral = (r.B['hip' + k].position.x + side * stance) * s;
  const width = Math.cos(z.yaw),
    across = -Math.sin(z.yaw);
  const forward = Math.sin(m.angle),
    along = Math.cos(m.angle);
  const speedWeight = clamp(m.speed / 1.05, 0, 1);
  const lead = reach * speedWeight * (1 - 0.06 * m.injury - 0.03 * m.run);
  const centerX = z.x + lateral * width,
    centerZ = z.z + lateral * across;
  const j = side < 0 ? 9 : 19;
  // When starting from rest there was no forward heel placement. Release
  // that first shortened stance before the hip drags the toe out of reach.
  const trail = ((centerX - foot.anchor.x) * forward + (centerZ - foot.anchor.z) * along) / s;
  if (foot.locked && moving && u > 0.10 && u < m.duty && !foot.early) {
    const release = u + (0.322 - trail) / m.stride;
    if (release < m.duty && release < u + 0.126) foot.early = Math.max(u, release);
  }
  const duty = foot.early ? Math.min(foot.early, m.duty) : m.duty;
  const heelStrike = 0.091 * (1 - 0.90 * m.run) * m.energy;
  const toeOff = (0.188 + 0.032 * m.run) * m.energy;
  let contact = u < duty;
  const first = !foot.ready;
  if (first) {
    foot.early = 0;
    foot.yaw = z.yaw;
    foot.ready = true;
    foot.anchor.set(centerX, 0, centerZ);
    foot.anchor.y = detail ? surfaceAt(z, centerX, centerZ) : z.y;
    foot.pitch = foot.roll = foot.progress = 0;
    foot.locked = true;
  }
  // At rest, finish the unloaded foot only. A pinned character does not
  // advance through the next cycle while trying to walk through a wall.
  if (!moving) {
    if (!foot.locked && !foot.stopping) {
      // Once the committed step ends, land under the projected foot.
      // Recomputing from the idle hip would rewind the last half stride.
      foot.restX = lastX;
      foot.restZ = lastZ;
      foot.stopping = true;
    }
    contact = foot.locked || foot.progress >= 0.999;
    if (!contact) foot.progress = Math.min(1, foot.progress + dt * 5);
  } else if (!contact) foot.progress = Math.max(foot.progress, (u - duty) / (1 - duty));
  else if (!foot.locked && u > 0.32 && foot.progress > 0) {
    // The duty envelope can overtake a swing on hard braking.
    contact = foot.progress >= 0.999;
    foot.progress = Math.min(1, foot.progress + dt * 5);
  }

  if (moving) foot.stopping = false;
  if (contact && !foot.locked) {
    // Select the final heel position exactly once. A crossing can occur
    // between two pose samples, so compensate for the fractional overrun.
    const offset = moving ? (lead - u * m.stride) * s : 0;
    foot.anchor.set(foot.stopping ? foot.restX : centerX + forward * offset, 0,
      foot.stopping ? foot.restZ : centerZ + along * offset);
    foot.anchor.y = detail ? surfaceAt(z, foot.anchor.x, foot.anchor.z) : z.y;
    if (dt > 0 && moving) {
      infectedStep(z, side, foot.anchor);
      // The same plant that causes the footfall compresses the loaded
      // leg. A shorter push from a wounded leg weakens the transfer.
      const strength=(z.type==='brute'?.58:.39)+.26*m.run;
      const limp=z.lame===side?.41*m.injury:0;
      m.strikeVelocity=side*strength*(1-limp)*m.energy;
    }
    foot.early = 0;
    foot.yaw = z.yaw + m.offset * 0.5;
    foot.locked = true;
    foot.progress = 0;
  }
  if (contact && foot.locked) {
    foot.target.copy(foot.anchor);
    const roll = zEase(u, duty - 0.12, duty) * toeOff - (1 - zEase(u, 0, 0.095)) * heelStrike;
    foot.pitch = roll;
    const shift = ((roll > 0 ? shoe.toe : -shoe.heel) * (1 - Math.cos(roll)) + shoe.depth * Math.sin(roll)) * s;
    foot.target.x += Math.sin(foot.yaw) * shift;
    foot.target.z += Math.cos(foot.yaw) * shift;
  } else {
    foot.locked = false;
    const p = clamp(foot.progress, 0, 1);
    // Preserve a rolling toe through release. The recorded shoe speed
    // influences the interior of swing only, leaving both anchors exact.
    const arc = Math.sin(p * Math.PI);
    const advance = clamp(m.pose[j + 8] + 0.31 - p * 0.59, -0.16, 0.16);
    const smooth = p * p * (3 - 2 * p);
    const ease = lerp(smooth, p * p * p * (10 + p * (-15 + 6 * p)),
      (0.22 + zEase(p, 0.58, 0.94) * 0.68) * (1 - m.run)) + arc * arc * advance * 0.075;
    const leadDist = moving ? ((1 - u) * m.stride + lead) * s : 0;
    const tx = foot.stopping ? foot.restX : centerX + forward * leadDist,
      tz = foot.stopping ? foot.restZ : centerZ + along * leadDist;
    const h = detail ? surfaceAt(z, tx, tz) : foot.anchor.y;
    // Lower the hips as the free leg reaches across a descending step.
    // The collider can still be on the higher tread at heel strike.
    foot.descent = Math.min(0, (h - z.y) / s) * zEase(p, 0.52, 0.96);
    const drag = (z.lame || z.side) === side ? m.injury : 0;
    const curve = drag > 0.42 ? FOOT_CYCLES.drag : FOOT_CYCLES.walk;
    const clearance = lerp(footCurve(curve, p, 1), footCurve(FOOT_CYCLES.sprint, p, 1), m.run);
    // A stiff leg skims lower and swings a little wide. The arc vanishes
    // at both contacts and fades on steps where clearance takes priority.
    const swing = (side === leadSide ? stiff : 0) * (1 - m.hills) * (1 - 0.65 * m.run) * arc * arc;
    const lift = 0.01 * arc + lerp(clearance, m.pose[j + 7] * (0.71 + 0.62 * m.run), 0.26 * arc) * (1 - 0.32 * swing);
    const pitch = lerp(footCurve(curve, p, 2), footCurve(FOOT_CYCLES.sprint, p, 2), m.run);
    const amount = Math.min(1, m.energy + 0.14);
    foot.target.set(lerp(foot.anchor.x, tx, ease), lerp(foot.anchor.y, h, ease), lerp(foot.anchor.z, tz, ease));
    const out = side * 0.055 * swing * s * amount;
    foot.target.x += width * out;
    foot.target.z += across * out;
    if (foot.stopping) {
      foot.target.x = tx;
      foot.target.z = tz;
    }
    const floor = detail ? surfaceAt(z, foot.target.x, foot.target.z) : foot.anchor.y;
    foot.target.y = Math.max(
      floor,
      foot.target.y + (lift + .028*m.hills*Math.sin(p*Math.PI)) * s * amount + Math.abs(h - foot.anchor.y) * Math.sin(p * Math.PI) * 0.24,
    );
    const release = 1 - zEase(p, 0, 0.25), arrival = zEase(p, 0.78, 1);
    foot.pitch = lerp(lerp(pitch * amount, m.pose[j + 6], arc * 0.37 * m.energy)
      + toeOff * release, -heelStrike, arrival);
    const rollDistance = s * (
      (shoe.toe * (1 - Math.cos(toeOff)) + shoe.depth * Math.sin(toeOff)) * release -
      (shoe.heel * (1 - Math.cos(heelStrike)) + shoe.depth * Math.sin(heelStrike)) * arrival);
    foot.target.x += Math.sin(foot.yaw) * rollDistance;
    foot.target.z += Math.cos(foot.yaw) * rollDistance;
    foot.yaw += wrapA(z.yaw + m.offset * 0.5 - foot.yaw) * Math.min(1, dt * 16);
  }
  // Full quality uses heel and forefoot support, with step discontinuities
  // treated as ledges rather than extremely steep slopes.
  const t = foot.target;
  // Clip the forward swing to an obstacle before the actor runs into it.
  if (detail && !contact) {
    const ahead = (t.x - centerX) * Math.sin(z.yaw) + (t.z - centerZ) * width;
    if (ahead > 0) {
      const reach = ahead + shoe.toe * s;
      const wall = rayWorld(centerX, z.y + 0.48 * s, centerZ, Math.sin(z.yaw), 0, width, reach);
      if (wall !== null) {
        const shift = Math.min(ahead, reach - wall);
        t.x -= Math.sin(z.yaw) * shift;
        t.z -= width * shift;
      }
    }
  }
  const swingAngle = foot.pitch;
  if (detail) {
    const sx = Math.sin(foot.yaw),
      sz = Math.cos(foot.yaw);
    const toe = surfaceAt(z, t.x + sx * shoe.toe * s, t.z + sz * shoe.toe * s);
    const heel = surfaceAt(z, t.x - sx * shoe.heel * s, t.z - sz * shoe.heel * s);
    const grade = (heel - toe) / (s * (shoe.toe + shoe.heel));
    const smooth = WORLD.labGround || Math.abs(grade) < 0.4;
    if (smooth) {
      const slope = Math.atan(clamp(grade, -0.53, 0.53));
      foot.pitch += slope * (foot.locked ? 1 : 1 - zEase(t.y - z.y, 0.04, 0.16));
      t.y = Math.max(t.y, lerp(heel, toe, shoe.heel / (shoe.toe + shoe.heel)));
    } else if (Math.max(toe, heel) - t.y < 0.26) t.y = Math.max(t.y, toe, heel);
    if (foot.locked && Math.abs(grade) > 0.06) {
      const mid = surfaceAt(z, t.x + sx * 0.08 * s, t.z + sz * 0.08 * s);
      t.y = Math.max(t.y, mid + (smooth ? 0.08 * s * grade : 0));
    }
  }
  const a = swingAngle;
  t.y += s * (shoe.depth * Math.cos(a) + Math.max(0, Math.sin(a) * (a > 0 ? shoe.toe : -shoe.heel)));
  // Soft workspace guard for impacts, teleports, and severe pivots.
  const dx = t.x - centerX,
    dz = t.z - centerZ,
    limit = s * (foot.locked ? 0.49 : 0.67),
    len = Math.hypot(dx, dz);
  if (len > limit) {
    t.x = centerX + (dx * limit) / len;
    t.z = centerZ + (dz * limit) / len;
    if (foot.locked) {
      foot.anchor.x = t.x;
      foot.anchor.z = t.z;
    }
  }
  if (!detail) t.y += z.y - foot.anchor.y;
  // Retarget from the last visible position if a wall, interruption or
  // change in direction invalidates the old prediction in one sample.
  if (!first) {
    const d = Math.hypot(t.x - lastX, t.y - lastY, t.z - lastZ);
    const maxStep = dt * s * (6.25 + 9 * m.run);
    if (d > maxStep) {
      const a = maxStep / d;
      t.set(lerp(lastX, t.x, a), lerp(lastY, t.y, a), lerp(lastZ, t.z, a));
    }
  }
}
const ikGoal = new THREE.Vector3(),
  ikHint = new THREE.Vector3();
function dropLegs(r) {
  const B = r.B;
  for (const k of LEG_SIDES) {
    const lead = k === 'L',
      angle = lead ? -0.68 : -0.2;
    B['hip' + k].quaternion.copy(qEuler(angle, 0, lead ? -0.08 : 0.08));
    // Gather both knees in flight, then meet the floor with a level
    // front foot and the rear toe just below its heel.
    B['knee' + k].quaternion.copy(qEuler(lead ? 0.86 : 1.02, 0, 0));
    B['ankle' + k].quaternion.copy(qEuler(lead ? -0.2 : -0.63, 0, 0));
  }
}
function solveSupport(z, r, m, dt) {
  const B = r.B,
    p = B.pelvis,
    cy = Math.cos(z.yaw),
    sy = Math.sin(z.yaw),
    s = z.scale;
  const distance = (PLAYER.x - z.x) ** 2 + (PLAYER.z - z.z) ** 2;
  const detail = distance < 18 ** 2 || GAME.state === 'lab';
  for (const k of LEG_SIDES) stepTarget(z,m,r,k,dt,detail);
  // Drive weight transfer from actual supporting feet, even when a
  // step ends early at a wall. Evaluate before measuring both reaches
  // so the hips and the foot anchors see the same centre of mass.
  const load=((m.R.locked?1:0)-(m.L.locked?1:0))*m.energy;
  const rate=z.type==='brute'?13:18;
  const spring=m.strikeVelocity+rate*m.strike,k=Math.exp(-dt*rate);
  m.strike=(m.strike+dt*spring)*k;
  m.strikeVelocity=(m.strikeVelocity-rate*dt*spring)*k;
  m.support+=(load-m.support)*(1-k);
  const weight=m.support*(.016-.007*m.run)+m.strike*.63;
  p.position.x+=weight;
  p.position.y-=Math.abs(m.strike)*.81;
  addRot(B.spine,.88*Math.abs(m.strike),-.49*weight,weight*.74);
  addRot(B.neck,-.62*Math.abs(m.strike),0,-weight*.88);
  const arm=m.strike<0?B.shoulderL:B.shoulderR;
  if(!z.moveName)addRot(arm,-1.42*Math.abs(m.strike),0,m.strike*1.8);
  let limit = 0.21,
    standing = -Infinity;
  for (const k of LEG_SIDES) {
    const f = m[k],
      t = f.target;
    const hip = f.hip
      .copy(B['hip' + k].position)
      .applyQuaternion(p.quaternion)
      .add(p.position);
    const x = ((t.x - z.x) * cy - (t.z - z.z) * sy) / s;
    const zz = ((t.x - z.x) * sy + (t.z - z.z) * cy) / s;
    const y = (t.y - z.y) / s;
    const reach = B['knee' + k].position.length() + r.shoes[k].shin - 0.003;
    const drop = Math.sqrt(Math.max(0.04, reach * reach - (x - hip.x) ** 2 - (zz - hip.z) ** 2));
    if (f.locked) limit = Math.min(limit, y + drop - hip.y);
    else if (f.descent < 0) limit = Math.min(limit, f.descent * 0.84);
    if (f.locked) standing = Math.max(standing, y - r.shoes[k].depth);
  }
  // Don't follow the swing foot up. The loaded side caps pelvis height.
  const desired = clamp(Math.min(limit, Number.isFinite(standing) ? standing : 0), -0.32, 0.22);
  m.pelvis += ((m.lastHeight ?? z.y) - z.y) / s;
  m.lastHeight = z.y;
  const before = m.pelvis;
  m.pelvis = lerp(m.pelvis, desired, 1 - Math.exp(-dt * 14));
  // Prioritize a continuous COM over snapping down to a changed sample.
  // The IK solver holds the limb length while the root catches up.
  m.pelvis = Math.max(-0.32, before - dt * 2.05, Math.min(limit, m.pelvis));
  p.position.y += m.pelvis;
  for (const k of LEG_SIDES) {
    const leg = m[k],
      t = leg.target;
    leg.hip.y += m.pelvis;
    ikGoal.set(
      ((t.x - z.x) * cy - (t.z - z.z) * sy) / s,
      (t.y - z.y) / s,
      ((t.x - z.x) * sy + (t.z - z.z) * cy) / s,
    );
    const ang = m.offset * 0.66 + (k === 'L' ? -0.08 : 0.08);
    ikHint.set(Math.sin(ang), 0, Math.cos(ang));
    twoLink(B['hip' + k], B['knee' + k], p.quaternion, leg.hip, ikGoal, r.shoes[k].shin, ikHint);
    B['ankle' + k].quaternion
      .copy(ikQ2)
      .invert()
      .multiply(qEuler(leg.pitch, wrapA(leg.yaw - z.yaw), leg.roll));
  }
}
