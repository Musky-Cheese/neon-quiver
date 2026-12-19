// Cheap personal memory backed by the existing city-wide flow field.
// Local cues never recursively broadcast and never change wave budgets.
function zOrigin(z) {
  const district = districtAt(z.x, z.z).id;
  z.district = district;
  z.focus = 0;
  z.alertCd = 0;
  z.nerve = 0.72 + 0.56 * (z.seed % 1);
  z.mode = 'trail';
  if (z.type === 'walker') {
    if (['yard', 'docks', 'freight', 'refinery'].includes(district)) z.outfit = 'walker_dock';
    else if (district === 'market') z.outfit = 'walker_vendor';
    else if (district === 'suburbs' || district === 'garden') z.outfit = 'walker';
    if (district === 'metro' && z.lane < -0.38) {
      z.crawl = true;
      z.speed *= 0.48;
      z.crawlT = 1;
    }
    if ((district === 'garden' || district === 'freight') && z.lane > 0.22) {
      z.sleep = 5 + 4 * z.holdR;
      z.mode = 'dormant';
    }
  }
  if (district === 'warrens' || z.type === 'runner') z.flank = z.side;
}
function zNoise(x, y, r, source = null, signal=null) {
  const cx = source ? source.x : x,
    cz = source ? source.z : y;
  const extent = r * 1.28;
  for (const z of zombieCandidates(cx - extent, cx + extent, cz - extent, cz + extent)) {
    if (z === source || z.dead || z.type === 'boss' || (cx - z.x) ** 2 + (cz - z.z) ** 2 > (signal?r:r*z.nerve)**2)
      continue;
    if(signal){hearAlarm(z,signal);continue}
    if(z.signal){
      // Firing close to a diverted group gives the archer away. Ordinary
      // impact sounds and secondary calls cannot overwrite the siren.
      if(!source&&x===PLAYER.x&&y===PLAYER.z)dropSignal(z);
      else continue;
    }
    z.sleep = 0;
    if (z.los || (z.mode === 'pursue' && z.focus > 1)) continue;
    z.mx = x;
    z.mz = y;
    z.focus = 2.6 * z.nerve;
    z.mode = 'investigate';
  }
}
function zSense(z, p, dt, dist) {
  z.alertCd -= dt;
  z.focus = Math.max(0, z.focus - dt);
  if(z.signal){
    const rate=followSignal(z,p,dist);
    if(rate!==null)return rate;
  }
  if (z.sleep > 0) {
    z.sleep -= dt;
    if (dist < 6 * z.nerve || z.hp < z.maxHp) z.sleep = 0;
    else {
      z.los = false;
      _rt[0] = z.x;
      _rt[1] = z.z;
      return 0;
    }
  }
  if (z.los) {
    if (z.mode !== 'pursue' && z.alertCd <= 0) {
      z.alertCd = 4;
      if (dist < 16 && !z.moveName && z.type !== 'brute' && z.hunt?.style !== 'watch')
        infectedCall(z, z.crawl || z.type === 'climber' ? 'rattle' : 'inhale', 1);
      zNoise(p.x, p.z, 8, z);
    }
    z.mode = 'pursue';
    z.focus = 3.4 * z.nerve;
    z.mx = p.x;
    z.mz = p.z;
    return null;
  }
  if (z.focus > 0) {
    if (z.mode === 'pursue') z.mode = 'lastSeen';
    const d = Math.hypot(z.mx - z.x, z.mz - z.z);
    if (d < 1.15 && z.mode !== 'search') {
      z.mode = 'search';
      z.focus = 1.65 * z.nerve;
      const a = z.yaw + z.side * 1.29;
      const x = z.mx + Math.sin(a) * 2.65,
        y = z.mz + Math.cos(a) * 2.65;
      if (navOpen(x, y)) {
        z.mx = x;
        z.mz = y;
      }
    }
    if (z.stuckT < 0.45 && rayWorld(z.x, z.y + 0.8, z.z, z.mx - z.x, 0, z.mz - z.z, d) === null) {
      _rt[0] = z.mx;
      _rt[1] = z.mz;
      _rt[3] = d;
      return d < 0.45 ? 0 : z.mode === 'search' ? 0.48 : 0.94;
    }
  } else z.mode = 'trail';
  return null;
}
// Sample only when scheduling the next spawn. Normal play retains the
// authored rate. Sustained pressure buys breathing room, never extra enemies.
const PACE = { rest: 0, lastPeak: -99, shots: 0, stamp: 0, heat: 0 };
function zPace(g, p) {
  const now = g.playT,
    elapsed = Math.max(0.25, now - PACE.stamp);
  let near = 0,
    threat = 0;
  for (const z of ZOMBIES)
    if (!z.dead && (z.x - p.x) ** 2 + (z.z - p.z) ** 2 < 144) {
      near++;
      if (z.moveName || z.state === 'slam') threat++;
    }
  const pace = (g.shots - PACE.shots) / elapsed;
  PACE.shots = g.shots;
  PACE.stamp = now;
  const trapped = Math.hypot(p.vx, p.vz) < 1 && near > 3;
  const short = p.ammo.reduce((a, b) => a + b, 0) < 5;
  const hit = now - p.lastHurt < 3.4;
  PACE.heat =
    near / (5 + Math.min(g.wave, 10) * 0.4) +
    threat * 0.24 +
    (trapped ? 0.22 : 0) +
    (short ? 0.38 : 0) +
    (hit ? 0.52 : 0) +
    (p.hp < p.maxHp * 0.36 ? 0.46 : 0) +
    Math.min(0.22, pace * 0.14);
  if (PACE.heat > 1 && now - PACE.lastPeak > 9) {
    PACE.lastPeak = now;
    PACE.rest = now + 4.8;
  }
  return (now < PACE.rest ? 1.7 : hit || short ? 1.18 : 1) * (p.district?.id === 'garden' ? 1.16 : 1);
}
function zMix(type, w) {
  if (GAME.playT < PACE.rest) return type === 'runner' ? 'walker' : type;
  const id = PLAYER.district?.id;
  if (type === 'walker' && w >= 2 && id === 'market' && Math.random() < 0.22) return 'runner';
  if (type === 'walker' && w >= 3 && (id === 'yard' || id === 'docks') && Math.random() < 0.1) return 'brute';
  return type;
}
