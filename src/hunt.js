// Give each body a recognisable approach. Its spawn seed also sets the
// voice, the distance of the first break in pace and the length of the hold.
// These choices never consume random numbers from the wave generator.
function initHunt(z) {
  const k = (z.seed * 3.37) % 1;
  const style = z.type === 'walker'
    ? (k < .29 ? 'watch' : k < .55 ? 'drag' : k < .81 ? 'veer' : 'press')
    : z.type === 'runner' ? (k < .56 ? 'cut' : 'coil')
    : z.type === 'brute' ? 'heave' : '';
  z.hunt = {
    style, time: 0, rest: 0, load: 0, push: 0, bank: 0, probe: 0, clear: false,
    range: (z.type === 'runner' ? 8.6 : 5.65) + (z.seed * 2.07 % 1) * 3.3,
    hold: (style === 'coil' ? .43 : style === 'heave' ? .68 : .84) + z.holdR * .49,
    voice: .88 + .23 * (z.seed * 1.73 % 1), calls: 0, steps: 0, stepAt: 0, warned: false,
  };
}

// One short diversion, checked on the same side throughout. Test the next
// couple of metres, not an imaginary path all the way across the player.
function huntBend(z, p, d, amount, dt) {
  const h = z.hunt, dx = (p.x - z.x) / d, dz = (p.z - z.z) / d;
  const x = dx + dz * amount, y = dz - dx * amount;
  if ((h.probe -= dt) <= 0) {
    h.probe = .135;
    const reach = z.type === 'runner' ? 2.8 : 1.85;
    const l = reach / Math.hypot(x, y);
    const tx = z.x + x * l, tz = z.z + y * l;
    h.clear = navOpen(tx, tz) && Math.abs(groundAt(tx, tz, z.y + .23, .22) - z.y) < .33 &&
      rayWorld(z.x, z.y + .55, z.z, x, 0, y, reach + .28) === null;
  }
  if (h.clear) {
    _rt[0] += dz * amount * d;
    _rt[1] -= dx * amount * d;
  }
  return h.clear ? amount : 0;
}

function huntApproach(z, p, d, reach, dt) {
  const h = z.hunt;
  if (!h.style) return 1;
  h.rest = Math.max(0, h.rest - dt);
  const ok = z.los && z.mode === 'pursue' && z.state === 'walk' && d < 19 &&
    d > reach + (z.type === 'runner' ? 2.28 : .91) && !_rt[2] && !z.down && !z.crawl &&
    !(z.sleep > 0) && !z.wakeBlend && !z.stumble && !z.stun && !z.chill && !z.flinch &&
    // Getting back up to speed from a stop also trips the stall timer.
    // Allow for acceleration here. Collision and mantle tests still run.
    !(z.burn > 0) && (z.stuckT < .24 || (h.time && h.released && h.time < h.hold + .65)) &&
    z.pathMetres == null && z.y - z.floor < .2 &&
    !(z.z > 201 && sakuraCrosses(z.x, z.z, p.x, p.z));
  let load = 0, push = 0, bank = 0, speed = 1;
  if (!ok) {
    h.time = 0;
  } else if (h.style === 'drag') {
    // The weak leg catches, the other one has to haul it through.
    const a = Math.sin(z.phase * .66 + z.seed);
    load = zEase(a, -.3, .94);
    speed = 1.28 - .76 * load;
  } else if (h.style !== 'press') {
    const side = z.side;
    const runner = z.type === 'runner';
    const bend = h.style === 'veer' || h.style === 'cut';
    if (!h.time && !h.rest && d <= h.range && d > (runner ? 7.25 : reach + 2.45)) {
      h.time = dt;
      h.rest = 5.4 + 4 * z.holdR;
      h.probe = 0;
      h.released = false;
      h.watched = false;
      if (!bend) infectedCall(z, h.style === 'heave' ? 'bellow' : 'inhale', 2);
    } else if (h.time) h.time += dt;
    if (h.time) {
      if (bend) {
        const t = h.time / (runner ? .83 : 1.52);
        // The shoulder moves first, followed by a single angled step.
        const lean = zEase(t, 0, .23) * (1 - zEase(t, .48, .88));
        const cut = zEase(t, .05, .32) * (1 - zEase(t, .52, .95));
        bank = huntBend(z, p, d, side * cut * (runner ? .86 : .73), dt);
        load = h.clear ? lean : 0;
        speed = 1 - .19 * load + .14 * zEase(t, .64, .9);
        if (t >= 1) h.time = 0;
      } else {
        // A watcher holds eye contact. Turning away releases it early,
        // but even a player who stands perfectly still can never pin it.
        if (h.style === 'watch' && h.time < h.hold) {
          const dot = ((p.x - z.x) * Math.sin(p.yaw) + (p.z - z.z) * Math.cos(p.yaw)) / d;
          if (dot > .84) h.watched = true;
          if (h.watched && dot < .45 && h.time > .55) h.time = h.hold;
        }
        const t = h.time - h.hold;
        load = zEase(h.time, 0, .28) * (1 - zEase(t, -.065, .23));
        push = zEase(t, -.04, .22) * (1 - zEase(t, runner ? .44 : 1.02, runner ? .7 : 1.38));
        if (!h.released && t >= 0) {
          h.released = true;
          if (h.style !== 'heave') infectedCall(z, runner ? 'shriek' : 'snarl', 2);
        }
        speed = 1 - load * (runner ? .78 : .99) + push * (runner ? .14 : h.style === 'heave' ? .39 : .64);
        if (t > (runner ? .7 : 1.38)) h.time = 0;
      }
    }
  }
  // Soften interruptions without carrying momentum into an attack.
  const a = Math.min(1, dt * 14);
  h.load += (load - h.load) * a;
  h.push += (push - h.push) * a;
  h.bank += (bank - h.bank) * a;
  return speed;
}

// Layer over the captured upper body before the terrain and foot solve.
// No root translations here. Hit boxes follow the same skeleton as the mesh.
function huntPose(z, B, m) {
  const h = z.hunt;
  if (!h?.style || z.moveName || z.burn > 0 || z.stun || z.chill || z.flinch || GAME.state !== 'playing') return;
  const s = z.side, a = h.load, b = h.push, w = m.energy;
  const arm = s > 0 ? B.shoulderR : B.shoulderL, elbow = s > 0 ? B.elbowR : B.elbowL;
  if (h.style === 'press') {
    const reach = w * (.65 + .18 * Math.cos(TAU * m.phase - .25));
    blendRot(arm, reach, -1.45, s * .14, s * .19);
    addRot(B.neck, -.1 * w, .09 * s * w, -.16 * s * w);
    return;
  }
  if (a + b + Math.abs(h.bank) < .005) return;
  if (h.style === 'drag') {
    B.pelvis.position.y -= .047 * a;
    addRot(B.spine, .21 * a, -.13 * s * a, .17 * s * a);
    addRot(B.neck, -.13 * a, .11 * s * a, .18 * s * a);
    blendRot(arm, .78 * a, -.38, s * .12, .2 * s);
    blendRot(elbow, .7 * a, -.12, 0, 0);
  } else if (h.style === 'veer' || h.style === 'cut') {
    addRot(B.spine, .115 * a, s * .2 * a, -.16 * h.bank);
    addRot(B.neck, -.12 * a, -s * .19 * a, -.16 * s * a);
    addRot(arm, .36 * a, 0, .23 * s * a);
    addRot(elbow, -.41 * a, 0, 0);
  } else {
    const watch = h.style === 'watch';
    const coil = watch ? -.18 : .23;
    const snap = watch ? zEase(h.time, .19, .31) * (1 - zEase(h.time, .34, .56)) : 0;
    B.pelvis.position.y -= (watch ? .016 : .085) * a;
    addRot(B.spine, coil * a + .23 * b, .16 * s * a, -.11 * s * a);
    addRot(B.neck, -coil * a - .17 * b - .19 * snap, s * (-.15 * a + .23 * snap), s * (.44 * a - .16 * b));
    addRot(B.jaw, .12 * a + .19 * b, 0, 0);
    blendRot(arm, .78 * a, watch ? -.1 : .43, .12 * s, .2 * s);
    blendRot(elbow, .7 * a, watch ? -.12 : -1.25, 0, 0);
    addRot(arm, -.54 * b, 0, .19 * s * b);
  }
}
