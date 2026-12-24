// Two decoded reels. The first holds the nine cue families every breed shares,
// the second what only one breed makes and what any of them sounds like dying.
// A close wind-up can displace a distant moan. Scuffs have a separate budget
// and cannot displace a warning.
const INFECTED_MIX = {
  voices: new Set(), feet: new Set(), last: Object.create(null),
  voiceAt: 0, footAt: 0, murmurAt: 0, rearAt: 0, lastAt: 0, ends: [],
};
// rate: how far the throat shifts every take. idle: the sound it makes between
// attacks, where the breed has one of its own. every: how soon it makes it again.
const BREED_VOICE = {
  walker: { rate: 1 },
  runner: { rate: 1.08, idle: 'pant', every: .62 },
  brute: { rate: .78, idle: 'bellow' },
  spitter: { rate: .86, idle: 'gargle' },
  climber: { rate: 1.12, idle: 'chitter' },
  screamer: { rate: 1.14, idle: 'keen' },
  boss: { rate: 1, idle: 'bellow' },
};
// The second reel decodes on its own. Until it is in, or if it never arrives,
// the nearest family on the first stands in.
const BREED_STANDIN = { pant: 'inhale', gargle: 'rattle', chitter: 'rattle', keen: 'shriek', death: 'choke', expire: 'choke' };
function breedVoice(z) {
  return BREED_VOICE[z.type] || BREED_VOICE.walker;
}
function breedCall(z, plain) {
  return z.crawl ? 'rattle' : breedVoice(z).idle || plain;
}
function infectedQuiet(z) {
  return z.dead || z.sleep > 0 || z.stun > 0 || (z.chill > 0 && z.chillK <= 0);
}
function infectedStop(v, t) {
  v.pool.delete(v);
  v.g.gain.setTargetAtTime(0, t, .009);
  v.src.stop(t + .04);
}
function infectedReset() {
  const m = INFECTED_MIX, t = AUD.now();
  for (const v of m.voices) infectedStop(v, t);
  for (const v of m.feet) infectedStop(v, t);
  m.voiceAt = m.footAt = m.murmurAt = m.rearAt = m.lastAt = 0;
  m.ends.length = 0;
}
function infectedHeight(z) {
  // A falling body takes its mouth down with it. One pinned to a wall stays up.
  const mouth = z.crawl ? .39 : z.dead && !z.wallPin ? lerp(1.47, .3, clamp(z.dieT / .7, 0, 1)) : 1.47;
  return z.y + z.scale * mouth - (z.sink || 0);
}
function infectedTrack() {
  const m = INFECTED_MIX;
  if (m.ends.length) infectedLast();
  if (!m.voices.size && !m.feet.size) return;
  if (GAME.state !== 'playing') return infectedReset();
  const t = AUD.now();
  // Sources are short. Track mouths at 25 Hz, leave impacts at the floor.
  for (const v of m.voices) {
    if (t >= v.end) { m.voices.delete(v); continue; }
    const z = v.z;
    if (!v.last && infectedQuiet(z)) { infectedStop(v, t); continue; }
    if (t < v.next || !v.pn?.positionX) continue;
    v.next = t + .04;
    paramTarget(v.pn.positionX, z.x, t, .025);
    const y=infectedHeight(z);
    paramTarget(v.pn.positionY,y,t,.025);
    updateVoicePath(v,z.x,y,z.z,t);
    paramTarget(v.pn.positionZ, z.z, t, .025);
  }
  for (const v of m.feet) if (t >= v.end) m.feet.delete(v);
}
// last: the breath a body lets out as it dies. The only sound a dead one makes.
function infectedSound(z, kind, level, rate, priority, floor = null, last = false) {
  const c = AUD.ctx, m = INFECTED_MIX, h = z.hunt;
  if (!c || !h || !AUD.vol.sfx || !AUD.vol.master || GAME.state !== 'playing' || (!last && infectedQuiet(z))) return false;
  const t = AUD.now();
  if (floor ? t < m.footAt : last ? t < m.lastAt : priority < 3 && t < m.voiceAt) return false;
  const d2 = (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2;
  if (d2 > (floor ? 144 : 1156)) return false;
  const pool = floor ? m.feet : m.voices, score = priority - Math.sqrt(d2) / 24;
  for (const v of pool) if (v.end <= t) pool.delete(v);
  let cut = null;
  if (!floor) for (const v of pool) if (v.z === z) { cut = v; break; }
  if (cut) {
    // One throat each. A last breath takes it, whatever it was saying.
    if (!last && (priority < cut.priority || (priority === cut.priority && t - cut.start < .34))) return false;
  } else if (pool.size >= 4) {
    for (const v of pool) if (!cut || v.score < cut.score) cut = v;
    if (score <= cut.score) return false;
  }
  if (last) {
    // Two bodies can be heard dying at once. A third has to be nearer than one of them.
    let far = null, ends = 0;
    for (const v of pool) if (v.last && v !== cut) { ends++; if (!far || v.score < far.score) far = v; }
    if (ends >= 2) {
      if (score <= far.score) return false;
      infectedStop(far, t);
    }
    m.lastAt = t + .1;
  }
  if (cut) infectedStop(cut, t);
  if (floor) m.footAt = t + .085;
  else m.voiceAt = t + (priority > 1 ? .13 : .28);
  const pos = floor || PLAYER.at(z.x, z.z, infectedHeight(z));
  const v = { z, start: t, next: t + .04, score, priority, pool, last };
  const out = AUD.at(pos, floor ? 2.9 : 5, AUD.sfx, v);
  // AUD.at filters the first syllable or footfall. Calls keep following
  // the opening and closing path while the sample is playing.
  let reel = AUD.smp.infected, clips = INFECTED_TAKES[kind];
  if (!clips) {
    if (AUD.smp.breed?.b[0]) { reel = AUD.smp.breed; clips = BREED_TAKES[kind]; }
    else clips = INFECTED_TAKES[kind = BREED_STANDIN[kind]];
  }
  const buffer = reel?.b[0];
  if (!buffer) {
    // Keep a positional warning while the reel is downloading or unsupported.
    if (floor) AUD.burst('lowpass', 820, 160, .7, .15, level, out);
    else {
      AUD.burst('bandpass', 960 * rate, 230, 1.4, .39, level * .8, out, t, .047);
      AUD.tone('triangle', 125 * rate, 53 * rate, .35, level * .28, out, t, .03);
    }
    return true;
  }
  const before = m.last[kind];
  let i = Math.floor(((z.seed * 1.31 + (floor ? h.steps++ : h.calls++) * .618034) % 1) * clips.length);
  if (before === i) i = (i + 1) % clips.length;
  m.last[kind] = i;
  const [offset, duration] = clips[i];
  const src = v.src = c.createBufferSource(), g = v.g = c.createGain();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  g.gain.value = level;
  src.connect(g); g.connect(out);
  src.onended = () => { pool.delete(v); g.disconnect(); };
  v.end = t + duration / rate;
  if (!floor) voiceShape(v,buffer,offset,duration,rate);
  pool.add(v);
  src.start(t, offset, duration);
  return true;
}
function infectedCall(z, kind, priority) {
  if (GAME.state !== 'playing' || infectedQuiet(z)) return;
  const h = z.hunt;
  const voice = breedVoice(z), rate = h.voice * (z.crawl ? .85 : voice.rate);
  const level = priority === 3 ? .37 : priority === 2 ? .255 : .166;
  if (infectedSound(z, kind, level, rate * (1 + .044 * Math.sin(4.1 * h.calls + z.seed)), priority)) {
    z.jaw = Math.max(z.jaw, kind === 'inhale' || kind === 'pant' ? .54 : .85);
    z.groan = (3.6 + (z.seed * .91 + h.calls * .67) % 3.7) * (z.crawl ? 1 : voice.every || 1);
    INFECTED_MIX.murmurAt = AUD.now() + .68;
  }
}
// Called once, as a body dies. Whatever it was saying stops and what breath it
// had left comes out: a cry that breaks and falls, or only air after a shot to
// the head. Nothing without a head, and nothing from one frozen through.
function infectedDeath(z, part) {
  const h = z.hunt;
  if (!AUD.ctx || !h || z.headless || (z.chill > 0 && z.chillK <= 0)) return;
  const air = part === 'head' || z.jawGone, boss = z.type === 'boss';
  const rate = h.voice * (boss ? .58 : z.crawl ? .85 : breedVoice(z).rate) * (1 + .05 * Math.sin(2.7 * h.calls + z.seed));
  INFECTED_MIX.ends.push({ z, kind: air ? 'expire' : 'death', level: air ? .21 : boss ? .42 : .3, rate,
    priority: boss ? 3 : 2, at: AUD.now() });
}
// One blast can kill six in a frame. The nearest is heard, then the next a
// tenth of a second on. A breath that has waited a quarter of a second for
// its turn is never let out.
function infectedLast() {
  const m = INFECTED_MIX, q = m.ends, t = AUD.now();
  let n = 0;
  if (GAME.state === 'playing') for (const e of q) if (t - e.at < .25) q[n++] = e;
  q.length = n;
  if (!n || t < m.lastAt) return;
  let best = 0, near = Infinity;
  for (let i = 0; i < n; i++) {
    const d = (q[i].z.x - PLAYER.x) ** 2 + (q[i].z.z - PLAYER.z) ** 2;
    if (d < near) { near = d; best = i; }
  }
  const e = q[best];
  q[best] = q[n - 1];
  q.length = n - 1;
  infectedSound(e.z, e.kind, e.level, e.rate, e.priority, null, true);
}
// Hand on a hard lip. Share the footfall pool, so a whole pack
// crossing together cannot steal an attack cue or play over it.
function vaultSlap(z,v) {
  if(!AUD.ctx||GAME.state!=='playing')return;
  const side=(v.hand||0)*.304*z.scale;
  const pos=PLAYER.at(v.x+v.dz*side,v.gripY??v.top,v.z-v.dx*side);
  const heavy=z.type==='brute';
  if(!infectedSound(z,'tread',heavy?.184:.129,heavy?.81:1.39,.3,pos))return;
  const t=AUD.now(),o=AUD.at(pos,3,AUD.sfx);
  AUD.burst('bandpass',2640,710,.9,.065,heavy?.13:.098,o,t,.001);
  AUD.tone('sine',heavy?105:174,66,.085,heavy?.115:.069,o,t,.002);
}
function infectedStep(z, side, anchor) {
  if(!z.dead&&!z.down&&z.mv>.24)wetStep(anchor.x,anchor.y,anchor.z,z.yaw+Math.PI,z,side);
  if (!AUD.ctx || z.down || z.moveName || z.vault || z.mv < .22 || !z.hunt ||
      (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2 > 144) return;
  const h = z.hunt, t = AUD.now();
  if (t < INFECTED_MIX.footAt || t < h.stepAt) return;
  const heavy = z.type === 'brute' || z.type === 'boss';
  const drag = z.crawl || (side === (z.lame || z.side) && (z.lame || h.style === 'drag' || z.gait === 'walk_b'));
  const fast = z.type === 'runner' || z.type === 'climber';
  const rate = (heavy ? .59 : drag ? .81 : fast ? 1.16 : .94) * h.voice * (1 + side * .07);
  const level = heavy ? .267 : z.crawl ? .161 : fast ? .151 : drag ? .136 : .105;
  if (infectedSound(z, drag || z.wade < 1 ? 'scuff' : 'tread', level, rate, heavy ? .4 : 0, anchor))
    h.stepAt = t + (fast ? .132 : .2);
}

// Quiet gaps between voices keep each threat localisable. Select close bodies
// ahead of distant ones, even when the latter spawned more recently.
function infectedMurmur(dt) {
  if (!AUD.ctx || GAME.state !== 'playing' || !AUD.vol.sfx || !AUD.vol.master) return;
  let best = null, nearest = Infinity, rear = null, behind = 25;
  const t = AUD.now();
  for (const z of ZOMBIES) {
    if (infectedQuiet(z) || !z.hunt || z.state !== 'walk') continue;
    z.groan -= dt;
    if (t < INFECTED_MIX.murmurAt || z.hunt.time || z.vault || z.down || z.climbState !== 'ground') continue;
    const dx = z.x - PLAYER.x, dz = z.z - PLAYER.z, d = dx * dx + dz * dz;
    // One audible breath from a real body behind the player. Never fake
    // a source. Use recent sight data and warn at most once per actor.
    if (t >= INFECTED_MIX.rearAt && !z.hunt.warned && z.los && d < behind && d > 3 &&
        dx * Math.sin(PLAYER.yaw) + dz * Math.cos(PLAYER.yaw) > .4 * Math.sqrt(d)) {
      rear = z; behind = d;
    }
    if (z.groan > 0) continue;
    if (d < 34 * 34 && d < nearest) { best = z; nearest = d; }
  }
  if (rear) {
    rear.hunt.warned = true;
    INFECTED_MIX.rearAt = t + 2.7;
    infectedCall(rear, rear.crawl ? 'rattle' : rear.type === 'climber' ? 'chitter' : 'inhale', 2);
    return;
  }
  if (!best) return;
  INFECTED_MIX.murmurAt = t + .18;
  const z = best;
  infectedCall(z, breedCall(z, (z.hunt.calls + Math.floor(z.seed)) % 3 ? 'rasp' : 'rattle'), 1);
}
