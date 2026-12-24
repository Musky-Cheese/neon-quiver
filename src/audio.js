/* ============================================================
   Sound effects, ambience, music and recorded takes
   ============================================================ */
// Game drops, spawns and effects must be independent of the audio device,
// codec, download order and number of mixers playing at any instant.
let soundSeed=0x6fe24371;
function soundRandom(){
  soundSeed=(Math.imul(soundSeed,1664525)+1013904223)>>>0;
  return soundSeed/4294967296;
}
function soundRange(lo,hi){return lo+(hi-lo)*soundRandom()}
// an ambient level is re-aimed every frame; an exponential approach restarted at its own current value toward the same
// target is the same curve, so a target the param already has is not re-sent (each event is an insertion on the audio thread)
function paramTarget(p, v, t, tc) { if (p._nqv === v) return; p._nqv = v; p.setTargetAtTime(v, t, tc); }
function fillPink(d,rng=soundRandom) {   // Paul Kellet's pink noise filter
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < d.length; i++) {
    const w = rng() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
  }
}
const CONTACT_AUDIO={
  wood:['wood',.361,1], metal:['steel',.292,1], glass:['glass',.254,1],
  asphalt:['stone',.269,.83], concrete:['stone',.336,1.087], ice:['glass',.231,.651],
  wet:['wet',.321,1], basin:['basin',.342,1], water:['water',.293,1]
};
const AUD = {
  ctx: null, master: null, sfx: null, ui: null, music: null, amb: null, musicOn: true, musicScreen: true, noise: null, pink: null, drawNode: null, started: false,
  vol: { master: 1, sfx: 1, music: 1, amb: 1 },   // player volume sliders, 0..1
  lis: { x: 0, y: 1.6, z: 0 },                       // last listener position, for the distance filter
  _pv: 1, _vv: 1,                                    // per-sound pitch / volume variation (see the wrapper at the bottom)
  // Device open, convolver impulse, rain and noise are expensive on
  // the first Play click. Stay suspended and entirely disconnected
  // until a gesture. A blocked or closed device can be retried on Play.
  standby(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC||this.ctx||this.pending)return;
    let c;
    try{
      c=new AC();
      if(c.state!=='suspended')c.suspend().catch(()=>{});
      // Preparing sounds must not advance a seeded run.
      const rng=mulberry(Math.floor(performance.now()*65536));
      const ir=this.makeIR(1.8,3,c,rng);
      this.pending={AC,c,ir,...this.makeNoise(c,rng),rain:this.makeRain(c,rng)};
    }catch{c?.close?.().catch(()=>{})}
  },
  makeNoise(c,rng){
    const len=c.sampleRate*2;
    const noise=c.createBuffer(1,len,c.sampleRate),d=noise.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=rng()*2-1;
    const pink=c.createBuffer(1,len,c.sampleRate);
    fillPink(pink.getChannelData(0),rng);
    return {noise,pink};
  },
  init() {
    if(this.ctx){
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
      return;
    }
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    const first=this.pending;
    this.pending=null;
    const ready=first&&first.AC===AC&&first.c.state!=='closed'?first:null;
    if(first&&!ready&&first.c.state!=='closed')first.c.close?.().catch(()=>{});
    let c;
    try{
      c=ready?ready.c:new AC();
      if(ready)c.resume().catch(()=>{});
    }catch{return}
    this.ctx=c;
    // bus compressor glues the mix; a soft clipper after it rounds off the peaks when a wave piles sounds on top of each
    // other (linear below 0.8, so normal levels pass untouched, then a tanh knee that never exceeds 1). A second
    // compressor on the SFX bus alone was tried and dropped: rendered offline it took 3-7 dB off a single arrow hit at
    // any threshold from -12 to -4 dB, and the hits' punch matters more than a steadier music level (ducking covers that).
    const lim = c.createWaveShaper(), cv = new Float32Array(2049);
    for (let i = 0; i < cv.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)); }
    lim.curve = cv; lim.oversample = '2x'; lim.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.006; comp.release.value = 0.2; comp.connect(lim);
    this.master = c.createGain(); this.master.connect(comp);
    // world: everything heard in the game world passes one lowpass, which closes in as the player nears death (danger).
    // The UI bus (blips, the heartbeat) and the music skip it, so they stay clear while the world goes muffled.
    this.world = c.createBiquadFilter(); this.world.type = 'lowpass'; this.world.frequency.value = 20000; this.world.Q.value = 0.5; this.world.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.world);
    this.ui = c.createGain(); this.ui.connect(this.master);   // menu / pickup blips: dry, no reverb
    // music and ambience each pass a duck gain, dipped for a moment under explosions, slams, roars and hits (duck)
    this.duckM = c.createGain(); this.duckM.connect(this.master); this.duckA = c.createGain(); this.duckA.connect(this.world);
    this.music = c.createGain(); this.music.gain.value = 0.0; this.music.connect(this.duckM);
    this.amb = c.createGain(); this.amb.connect(this.duckA);
    // reverb: one convolver fed by sends from the world SFX and ambience buses (post-volume, so the sliders scale it too)
    this.verb = c.createConvolver(); this.verb.buffer = ready?.ir || this.makeIR(1.8, 3); this.verb.connect(this.world);
    const ss = c.createGain(); ss.gain.value = 0.22; this.sfx.connect(ss); ss.connect(this.verb);
    this.returns=buildReturns(c,this.sfx,this.world,ss);
    const as = c.createGain(); as.gain.value = 0.3; this.amb.connect(as); as.connect(this.verb);
    this.applyVol(true);
    // delay send for music
    this.delay = c.createDelay(1); this.delay.delayTime.value = 0.375; const fb = c.createGain(); fb.gain.value = 0.35;
    const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2200;
    this.delay.connect(dl); dl.connect(fb); fb.connect(this.delay); dl.connect(this.music);
    const beds=ready||this.makeNoise(c,soundRandom);
    this.noise=beds.noise;
    this.pink=beds.pink;
    this.startAmbient(ready?.rain); this.startMusic(); this.loadSamples();
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  noiseSrc(pink) { const s = this.ctx.createBufferSource(); s.buffer = pink ? this.pink : this.noise; s.loop = true; s.loopStart = soundRandom(); return s; },
  // a room-ish impulse response: a few early reflections, then a decaying noise tail that loses its top end as it dies
  makeIR(dur, decay, c=this.ctx, rng=soundRandom) {
    const sr = c.sampleRate, n = Math.floor(sr * dur), b = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) { const k = i / n, a = 0.9 - 0.75 * k; lp += (rng() * 2 - 1 - lp) * a; d[i] = i < sr * 0.012 ? 0 : lp * Math.pow(1 - k, decay); }
      for (const [ms, g] of [[11, 0.5], [19, 0.35], [27, 0.3], [41, 0.22], [53, 0.16]]) d[Math.floor(sr * (ms + ch * 3.5) / 1000)] += g * (rng() < 0.5 ? -1 : 1);
    }
    return b;
  },
  applyVol(now) {   // now: jump straight to the levels (at startup) instead of a short glide
    if (!this.ctx) return; const t = this.now(), v = this.vol;
    const set = (g, x) => { if (now) g.gain.value = x; else g.gain.setTargetAtTime(x, t, 0.03); };
    set(this.master, 0.75 * v.master); set(this.sfx, 0.9 * v.sfx); set(this.ui, 0.9 * v.sfx); set(this.amb, 0.35 * v.amb);
    this.applyMusic();
  },
  setVolume(k, x) { this.vol[k] = clamp(+x, 0, 1); this.applyVol(); },
  // the player's ears: called every frame with the eye position and view yaw (forward is -z rotated by yaw, as for the camera)
  listen(x, y, z, yaw) {
    if (!this.ctx) return; const L = this.ctx.listener, l = this.lis;
    if (l.x === x && l.y === y && l.z === z && l.yaw === yaw) return;   // standing still: nothing to tell the audio thread
    l.x = x; l.y = y; l.z = z; l.yaw = yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (L.positionX) { L.positionX.value = x; L.positionY.value = y; L.positionZ.value = z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(x, y, z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  },
  // dip the music and ambience by `db` for a moment (drop in ~40 ms, hold, recover over ~`rel` s) so a big hit owns the
  // mix. A shallower duck landing on a deeper one still in progress leaves it alone.
  duck(db, rel = 0.8, hold = 0.12) {
    if (!this.ctx || db <= 0) return; const t = this.now(), g = Math.pow(10, -db / 20);
    for (const p of [this.duckM.gain, this.duckA.gain]) {
      const v = p.value; if (g >= v) continue;
      p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.setTargetAtTime(g, t, 0.012); p.setTargetAtTime(1, t + hold, rel / 3);
    }
  },
  // k 0..1: how near death the player is. The world (SFX, ambience, reverb) loses its top end down to ~1.1 kHz, as if
  // heard through the blood in your ears; the heartbeat and UI stay clear
  danger(k) { if (!this.ctx) return; paramTarget(this.world.frequency, Math.round(20000 * Math.pow(1100 / 20000, clamp(k, 0, 1))), this.now(), 0.25); },
  // the crowd bed under a horde: one loop of ten zombies on two playheads half a loop apart (so the repeat can't be
  // picked out), panned a little apart for width. Per frame: k 0..1 how much horde there is around the player,
  // near 0..1 how close the closest of it is (far crowds come in muffled), pan -1..1 which side it leans to.
  hordeN: null,
  horde(k, near, pan) {
    if (!this.ctx) return; const S = this.smp.horde;
    if (!this.hordeN) {
      if (!S || !S.b.length) return;
      const c = this.ctx, b = S.b[0], f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = 800; g.gain.value = 0;
      f.connect(g); g.connect(this.sfx);
      const P = [];
      for (const off of [0, b.duration / 2]) { const s = c.createBufferSource(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; s.connect(p); p.connect(f); s.start(0, off); P.push(p); }
      this.hordeN = { f, g, P };
    }
    const H = this.hordeN, t = this.now();
    paramTarget(H.g.gain, 0.25 * k * k, t, 0.6);   // a full horde at your back sits around -30 dB RMS, a good 10 dB under the hits
    paramTarget(H.f.frequency, Math.round(700 * Math.pow(7000 / 700, near)), t, 0.5);
    const p = Math.round(clamp(pan, -1, 1) * 0.7 * 100) / 100;
    paramTarget(H.P[0].pan, clamp(p - 0.3, -1, 1), t, 0.4); paramTarget(H.P[1].pan, clamp(p + 0.3, -1, 1), t, 0.4);
  },
  // a 3D source at world point p {x, y, z}: HRTF panning (front / back / above), gentle distance falloff, and
  // air absorption so far-off sounds come in muffled
  // ref: the distance (m) the falloff starts at; big sounds (blasts, the Warden) pass a larger one so they carry
  at(p, ref = 6, bus = this.sfx, follow = null) {
    const c = this.ctx; if (!c.createPanner) return bus;
    const pn = c.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.rolloffFactor = 0.5; pn.maxDistance = 300;
    if (pn.positionX) { pn.positionX.value = p.x; pn.positionY.value = p.y; pn.positionZ.value = p.z; } else pn.setPosition(p.x, p.y, p.z);
    const L = this.lis, d = Math.hypot(p.x - L.x, p.y - L.y, p.z - L.z);
    const path=soundPath(L,p.x,p.y,p.z,d);
    const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=soundCutoff(d,path);lp.Q.value=.5;
    lp.connect(pn);
    if(follow||path.level!==1){
      const shade=c.createGain();shade.gain.value=path.level;
      pn.connect(shade);shade.connect(bus);
      if(follow){
        follow.pn=pn;follow.filter=lp;follow.shade=shade;
        follow.nextPath=this.now()+.094;
      }
    }else pn.connect(bus);
    return lp;
  },
  env(g, t, a, peak, dcy, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + dcy); },
  out(pan, ref) {   // pan: undefined (centred), a number -1..1 (stereo), or a world position {x, y, z} (3D)
    if (pan && typeof pan === 'object') return this.at(pan, ref);
    if (pan === undefined || !this.ctx.createStereoPanner) return this.sfx;
    const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(this.sfx); return p;
  },
  tone(type, f0, f1, dur, vol, dest, t = this.now(), a = 0.005) {
    const c = this.ctx; f0 *= this._pv; f1 *= this._pv; vol *= this._vv; const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    const g = c.createGain(); this.env(g, t, a, vol, dur); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + a + dur + 0.05); return o;
  },
  burst(fType, f0, f1, q, dur, vol, dest, t = this.now(), a = 0.004) {
    const c = this.ctx; f0 *= this._pv; f1 *= this._pv; vol *= this._vv;
    // low, filtered noise uses the pink buffer (warmer, less fizzy); the gain keeps it level with what white noise gave
    const pink = fType === 'lowpass' || (fType === 'bandpass' && f0 < 1200);
    if (pink) vol *= fType === 'lowpass' ? Math.pow(f0 / 1300, 0.4) : Math.pow(f0 / 210, 0.47);
    const s = this.noiseSrc(pink); const f = c.createBiquadFilter(); f.type = fType; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    const g = c.createGain(); this.env(g, t, a, vol, dur); s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t, soundRandom()); s.stop(t + a + dur + 0.05);
  },
  // ---------------- recorded samples ----------------
  // sounds/<set>_<n>.ogg|.mp3, all CC0 (sources in sounds/CREDITS.md), already trimmed and level-matched by
  // tools/make_sounds.py. Each set decodes in the background after the first click; until its takes are in (or if a
  // file is missing or won't decode) the sound plays its synth version, so the game never goes quiet.
  smp: {},     // set -> { b: [AudioBuffer], last: index of the last take played, live: voices still sounding }
  loadSamples() {
    const ext = new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
    for (const k in SND_SETS) {
      const S = this.smp[k] = { b: [], last: -1, live: 0 };
      for (let i = 1; i <= SND_SETS[k]; i++)
        fetch(`sounds/${k}_${i}.${ext}?v=${SND_VER}`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
          .then(a => this.ctx.decodeAudioData(a)).then(b => { S.b.push(b); }).catch(() => {});
    }
  },
  // Sample gains in the sounds below were set by rendering each one offline against its synth version (loudest 50 ms,
  // pre-master): the bow and flesh hits sit where the synth did, while the wall thunk, footsteps and zombie voices,
  // which the synth left barely audible (-35 to -45 dB), now land around -26 to -38 dB.
  // one take from a set: never the same take twice running, pitch and level varied like the synth sounds (the
  // wrapper's _pv / _vv). Returns false when the set isn't loaded so the caller falls back to synth. Past `max`
  // voices of one set the new one is dropped but still reported as played, so a crowd doesn't turn into a buzz.
  sample(k, vol, dest, rate = 1, t = this.now(), max = 6) {
    const S = this.smp[k]; if (!S || !S.b.length) return false; if (S.live >= max) return true;
    let i = Math.floor(soundRandom() * S.b.length); if (S.b.length > 1 && i === S.last) i = (i + 1) % S.b.length; S.last = i;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = S.b[i]; s.playbackRate.value = rate * this._pv; g.gain.value = vol * this._vv;
    s.connect(g); g.connect(dest || this.sfx); S.live++; s.onended = () => { S.live--; g.disconnect(); };
    s.start(t); return true;
  },
  // One decoded reel for hand sounds, releases and contacts. The offset
  // stops are explicit in context time so even rapid bows and slow-motion
  // pitch changes stay inside their own cue. A surface can't monopolise
  // the voices for the buckle, incoming warning or next release.
  foley(key,level,dest,rate=1,t=this.now()){
    const reel=this.smp.foley,b=reel?.b[0];
    if(!b)return null;
    const takes=FOLEY_TAKES[key];
    if(!takes)return null;
    const pool=(reel.voices??=Object.create(null));
    const set=(pool[key]??={last:-1,live:0});
    if(set.live>=6)return true;
    let i=Math.floor(soundRandom()*takes.length);
    if(i===set.last)i=(i+1)%takes.length;
    set.last=i;
    const [at,duration]=takes[i],c=this.ctx,s=c.createBufferSource(),g=c.createGain();
    s.buffer=b;
    s.playbackRate.value=rate*this._pv;
    g.gain.value=level*this._vv;
    s.connect(g);g.connect(dest||this.sfx);
    const end=t+duration/s.playbackRate.value;
    set.live++;
    s.onended=()=>{set.live--;g.disconnect()};
    s.start(t,at);s.stop(end);
    return {s,g,end};
  },
  // ---------------- SFX ----------------
  drawStart(time,recurve=false) {
    if (!this.ctx) return; this.drawStop();
    const c = this.ctx, t = this.now();
    const clip=this.foley(recurve?'short':'long',recurve?.091:.102,this.out(.11),(recurve?.76:1)/Math.max(.12,time),t);
    if(clip){
      if(clip.s)this.drawNode={clip};
      return;
    }
    const s = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(recurve?464:700, t); f.frequency.linearRampToValueAtTime(recurve?1230:1900, t + time);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.08); g.gain.linearRampToValueAtTime(0.08, t + time);
    const o = c.createOscillator(); o.type = recurve?'triangle':'sawtooth'; o.frequency.setValueAtTime(recurve?114:70,t); o.frequency.linearRampToValueAtTime(recurve?194:140,t+time);
    const og = c.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.03, t + time); const lf = c.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 500;
    s.connect(f); f.connect(g); g.connect(this.sfx); o.connect(lf); lf.connect(og); og.connect(this.sfx);
    s.start(t); o.start(t);
    this.burst('bandpass',1180,620,2.8,.089,.102,this.sfx,t,.002);
    // The tension layer is gated by drawStop, including a cancelled draw or pause.
    f.frequency.linearRampToValueAtTime(1410,t+time+.15);
    g.gain.linearRampToValueAtTime(.125,t+time+.022);
    g.gain.exponentialRampToValueAtTime(.039,t+time+.48);
    this.drawNode = { s, o, g, og };
  },
  drawStop() {
    if(this.flight)this.followShaft(true);
    if (!this.drawNode) return; const t = this.now(); const n = this.drawNode; this.drawNode = null;
    if(n.clip){
      const {s,g,end}=n.clip;
      if(end>t){
        g.gain.setTargetAtTime(0,t,.005);
        s.stop(Math.min(end,t+.026));
      }
      return;
    }
    n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.og.gain.cancelScheduledValues(t); n.og.gain.setValueAtTime(n.og.gain.value || 0.0001, t); n.og.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.s.stop(t + 0.1); n.o.stop(t + 0.1);
  },
  anchor(type,recurve=false) {
    // The stop lands against the cable. One event per completed stroke.
    if(!this.ctx)return;
    const t=this.now(),o=this.out(-.18);
    if(this.foley('anchor',recurve?.089:.16,o,recurve?.719:type?1.043:.984,t))return;
    if(recurve){
      this.burst('bandpass',1570,692,1.94,.067,.114,o,t,.003);
      this.tone('sine',515,342,.097,.09,o,t+.004,.003);
      return;
    }
    this.burst('bandpass',2630,770,1.43,.041,.154,o,t,.001);
    this.tone('triangle',380,163,.074,.085,o,t+.003,.002);
    this.tone('sine',type?1750:1340,941,.076,.043,o,t+.008,.002);
  },
  letDown(draw){
    this.drawStop();
    if(!this.ctx||draw<.055)return;
    const t=this.now(),o=this.out(.21);
    if(this.foley('down',.023+.079*draw,o,1/Math.max(.261,draw),t))return;
    this.burst('bandpass',1100+810*draw,485,5,.036+draw*.236,.105,o,t,.007);
    this.tone('sine',172+draw*137,92,.027+.14*draw,.022+draw*.028,o,t);
  },
  corePulse(place,n){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,8),f=382+n*117;
    this.burst('bandpass',231+n*34,931,1.94,.134,.15,o,t,.002);
    this.tone('sine',f,f*1.23,.114,.168,o,t,.004);
    this.tone('sine',f*2.01,f*2.42,.124,.046,o,t+.012,.002);
  },
  loadSlam(place){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,7);
    this.burst('bandpass',143,423,2.2,.31,.29,o,t,.57);
    this.tone('sine',48,113,.32,.28,o,t,.6);
  },
  slamCue(place){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,7);
    this.burst('bandpass',1183,841,4.3,.114,.112,o,t,.004);
    this.tone('sine',339,426,.14,.103,o,t);
    this.tone('sine',701,849,.106,.035,o,t+.018);
  },
  fallThump(place,weight,wet,big){
    if(!this.ctx)return;
    const t=this.now();
    // Swarming packs often hit the ground in the same frame.
    if(t-(this.lastFall??-1)<.051)return;
    this.lastFall=t;
    const o=this.out(place,3.4),k=weight*(big?1.24:1);
    this.burst('lowpass',740,157,.78,.141,.19*k,o,t,.008);
    this.tone('sine',big?71:111,42,.128,.127*k,o,t+.003);
    this.burst('bandpass',wet?2360:1046,wet?478:396,1.05,wet?.273:.143,.083*k,o,t+.024,.026);
  },
  swing(place,big){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,3);
    this.burst('bandpass',big?302:543,1667,1.9,.174,big?.258:.178,o,t,.032);
    this.burst('highpass',2680,1202,1,.101,.037,o,t+.024);
  },
  miss(place,blocked){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,2.8);
    this.burst('bandpass',blocked?1318:752,256,2,.224,blocked?.155:.104,o,t,.004);
    this.burst('highpass',3616,963,2,.17,.043,o,t+.018);
    if(blocked)this.tone('sine',143,50,.113,.124,o,t+.006);
  },
  siren(place,low,remaining){
    if(!this.ctx)return;
    const o=this.out(place,8.7),t=this.now(),d=Math.max(.037,Math.min(.515,remaining));
    const f=low?476:636,end=low?572:452;
    this.tone('triangle',f,end,d,.22,o,t,.058);
    this.tone('sine',f*1.996,end*1.996,d,.105,o,t+.026,.038);
    this.burst('bandpass',865,530,6,.128,.093,o,t,.029);
  },
  sirenOff(place){
    if(!this.ctx)return;
    const o=this.out(place,8.7);
    this.tone('sine',477,99,.413,.158,o);
    this.burst('bandpass',943,369,1.7,.126,.106,o);
  },
  nestPulse(place,kind){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,9.5);
    if(kind==='open'){
      this.burst('bandpass',510,1610,1.16,.532,.216,o,t,.061);
      for(const d of [0,.245])this.tone('triangle',107,52,.269,.145,o,t+d,.014);
    }else if(kind==='break'){
      this.burst('bandpass',2760,480,1.93,.273,.258,o);
      this.tone('sine',236,44,.277,.291,o,t+.014,.026);
      this.burst('highpass',3830,986,.94,.313,.166,o,t+.026,.012);
    }else{
      this.burst('lowpass',1600,308,.74,.358,.341,o);
      this.tone('sine',95,36,.755,.252,o);
    }
  },
  breakPane(place){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,5.47);
    if(this.foley('shatter',.434,o,soundRange(.944,1.043),t))return;
    this.burst('highpass',4625,1029,1.46,.397,.298,o,t,.001);
    this.burst('bandpass',1236,507,2.43,.274,.219,o,t+.016,.004);
    for(let i=0;i<6;i++){
      const f=1383+i*527+241*Math.cos(t+i);
      this.tone('sine',f,f*.936,.142+.109*(i%3),.041,o,t+i*.008,.001);
    }
    // Falling pieces strike the sill and pavement after the initial crack.
    for(let j=0;j<5;j++){
      const at=t+.231+j*.108+.047*Math.sin(t+2.91*j);
      this.burst('bandpass',3125+356*j,2418,4,.101,.092-.011*j,o,at,.0017);
      this.tone('sine',2138+638*j,2130+638*j,.137,.017,o,at+.009,.001);
    }
  },
  spent(place){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(place,3);
    this.burst('bandpass',3416,1172,1.8,.09,.178,o,t,.001);
    this.tone('triangle',1151,620,.134,.088,o,t+.011,.001);
    this.burst('bandpass',2800,883,1.6,.05,.085,o,t+.224,.001);
  },
  ratchet(){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(.28);
    for(let i=0;i<3;i++){
      this.burst('bandpass',1580+430*i,900,1.9,.031,.15,o,t+i*.031,.001);
      this.tone('triangle',695+220*i,555+219*i,.056,.068,o,t+.006+i*.031,.001);
    }
  },
  slide(type){
    if(!this.ctx)return;
    const o=this.out(.29);
    if(this.foley('slide',.066,o,type?1.047:.99))return;
    this.burst('bandpass',2730,770,3.8,.123,.129,o);
    this.burst('highpass',6900,1800,1.1,.098,type?.021:.015,o);
  },
  // The vane rush follows the original shaft until it stops, splits or
  // recedes. Piercing hits do not end it. One source per release, with no
  // delayed impact in either the take or its sound graph.
  flight:null,
  cast(a,t){
    if(!this.smp.foley?.b[0])return;
    const v={a};
    const out=this.at(a,5,this.sfx,v),speed=Math.hypot(a.vx,a.vy,a.vz);
    const clip=this.foley('vane',.128+.143*a.power,out,343/(343+speed),t);
    if(!clip?.s)return;
    v.clip=clip;
    this.flight=v;
    clip.s.addEventListener('ended',()=>{if(this.flight===v)this.flight=null},{once:true});
  },
  followShaft(done){
    const v=this.flight;
    if(!v)return;
    const {a,clip,pn}=v,t=this.now();
    if(done||t>=clip.end){
      this.flight=null;
      if(t<clip.end){
        clip.g.gain.setTargetAtTime(0,t,.003);
        clip.s.stop(Math.min(t+.017,clip.end));
      }
      return;
    }
    if(!pn?.positionX)return;
    paramTarget(pn.positionX,a.x,t,.006);
    paramTarget(pn.positionY,a.y,t,.006);
    paramTarget(pn.positionZ,a.z,t,.006);
    updateVoicePath(v,a.x,a.y,a.z,t);
  },
  release(power,type,recurve=false,arrow=null) {
    if (!this.ctx) return; this.drawStop(); const t = this.now();
    if(arrow)this.cast(arrow,t);
    const k=.49+.51*power;
    if(this.foley(recurve?'field':'compound',(recurve?.69:.842)*k,this.sfx,.92+.08*power,t)){
      // Close low end felt at the grip. Preserve the special-arrow cues.
      this.tone('sine',recurve?125:101,62,.14,(recurve?.099:.153)*k,this.sfx,t,.003);
    }else if(recurve){
      const hit=.46+.54*power,f=206+power*41;
      this.burst('bandpass',1840,640,1.33,.113,.221*hit,this.sfx,t,.001);
      this.burst('highpass',3810,1590,.91,.142,.184*hit,this.sfx,t,.002);
      this.tone('triangle',146,66,.139,.224*hit,this.sfx,t,.0013);
      for(const [harmonic,gain,life] of [[1,.21,.268],[2.01,.066,.184],[3.09,.047,.108]]){
        this.tone('sine',f*harmonic,f*harmonic*.84,life,gain*hit,this.sfx,t+.004,.002);
      }
    }else{
      this.tone('triangle', 180 + power * 60, 60, 0.22, 0.5 * (0.5 + power * 0.5));
      this.tone('sine', 90, 45, 0.18, 0.35);
      this.burst('highpass', 3000, 1200, 0.7, 0.25, 0.18 + power * 0.2);
      this.burst('bandpass', 900, 3000, 1.5, 0.3, 0.12);
      // A short attack and a pair of settling harmonics above the existing low body.
      const ring = 258 + 103*power;
      this.burst('bandpass',2400,755,2,.043,.17,this.sfx,t,.001);
      this.tone('sine',ring,ring*.78,.23,.108,this.sfx,t+.012,.002);
      this.tone('sine',ring*2.04,ring*1.68,.13,.058,this.sfx,t+.018,.002);
    }
    if (type === 2) this.tone('square', 900, 300, 0.25, 0.05);
    if (type === 3) { this.tone('sawtooth', 2400, 600, 0.2, 0.06); this.tone('sine', 1200, 3000, 0.15, 0.05); }
    if (type === 4) { this.burst('highpass', 6000, 3000, 2, 0.35, 0.1); this.tone('sine', 1900, 2400, 0.25, 0.05); }
    if (type === 6) { this.burst('lowpass', 1400, 300, 1, 0.3, 0.3); this.tone('square', 120, 50, 0.15, 0.1); }
    if (type === 7) { this.tone('sawtooth', 1600, 3200, 0.12, 0.04); this.burst('highpass', 5000, 7000, 3, 0.12, 0.08); }
    if (type === 8) { this.tone('sine', 2200, 2600, 0.1, 0.05); }
  },
  nock(type) {
    if(!this.ctx)return;
    const t=this.now(),o=this.out(-.1);
    if(this.foley('nock',.166,o,type?1.083:1,t))return;
    this.burst('bandpass',2880,1230,2.9,.043,.19,o,t,.001);
    this.tone('triangle',575,244,.105,.083,o,t+.001,.001);
    this.tone('sine',type?2140:1780,1450,.047,.067,o,t+.012,.001);
  },
  quiver() {
    if(!this.ctx)return;
    if(!this.foley('quiver',.051,this.out(.3)))this.burst('bandpass',1800,900,2,.18,.08);
  },
  hit(head, pan, armor=false, cloth=false, power=1) {
    if(!this.ctx)return;
    const o=this.out(pan,armor?9:7),t=this.now(),k=.59+.41*power;
    const key=armor?'plate':head?'head':cloth?'cloth':'body';
    const gain=armor?.48:head?.56:cloth?.391:.43;
    if(this.foley(key,gain*k,o,armor&&head?1.069:1,t)){
      if(head&&!armor)this.tone('sine',1650,1600,.143,.037,o,t+.006);
      return;
    }
    if(armor){
      // Ceramic strike, suspension strap and the much lower plate mode.
      this.burst('bandpass',3910,1050,1.6,.068,.261*k,o,t,.001);
      this.tone('triangle',head?708:423,head?451:269,.14,.132*k,o,t+.003,.001);
      this.tone('sine',1842,1731,.19,.052*k,o,t+.009,.001);
      this.burst('bandpass',680,217,1.8,.139,.139*k,o,t+.017,.003);
    }else{
      if(cloth){
        // Two very short events straddling the quieter body of the hit.
        this.burst('highpass',5240,1410,.9,.049,.193*k,o,t,.0008);
        this.burst('bandpass',2540,581,1.4,.087,.181*k,o,t+.018,.002);
      }
      if(!this.sample('flesh',(head?.52:cloth?.27:.44)*k,o,head?.92:cloth?.84:1))
        this.burst('lowpass',cloth?622:921,211,1,.123,(cloth?.31:.44)*k,o,t,.001);
      if(!cloth)this.burst('bandpass',1830,477,1.1,.107,.132*k,o,t+.011,.002);
    }
    this.tone('sine',120,50,.12,(armor?.21:.31)*k,o,t,.002);
    if(head){
      this.tone('sine',1650,1600,.19,.103,o,t+.006);
      this.tone('sine',2475,2450,.13,.046,o,t+.022);
    }
  },
  // A tired intercom transducer. Two busy pulses decay into static.
  busyLine(pan){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(pan,5.7);
    this.burst('bandpass',2471,1143,3.42,.244,.218,o,t+.059,.003);
    for(const delay of [.091,.463]){
      const v=t+delay;
      this.tone('sine',487,476,.218,.083,o,v,.018);
      this.tone('sine',622,612,.204,.064,o,v,.015);
      this.tone('triangle',984,974,.146,.023,o,v+.007,.012);
    }
    this.burst('highpass',3518,2417,1.51,.114,.059,o,t+.671,.013);
  },
  unseat(pan){
    if(!this.ctx)return;
    const t=this.now(),o=this.out(pan,11);
    if(this.foley('buckle',.337,o,soundRange(.96,1.046),t)){
      this.duck(2,.18,.31);
      return;
    }
    // A short shearing clasp, then two resonances as the shell separates.
    this.burst('highpass',4100,1611,1.2,.06,.182,o,t+.012,.001);
    this.tone('sine',921,814,.179,.091,o,t+.038,.002);
    this.tone('triangle',655,607,.172,.074,o,t+.094,.001);
    // Air pushed through the diaphragm as the chest folds forward.
    this.burst('bandpass',934,451,1.42,.272,.166,o,t+.139,.047);
    this.burst('bandpass',2625,1397,1.3,.176,.122,o,t+.18,.039);
    this.duck(2,.18,.31);
  },
  helmet(pan) {
    if(!this.ctx)return;
    const o=this.out(pan),t=this.now();
    if(this.foley('helmet',.286,o,soundRange(.917,1.037),t))return;
    this.burst('bandpass',1850,530,1.7,.087,.13,o,t,.001);
    this.tone('sine',389,358,.128,.11,o,t,.002);
    this.tone('sine',934,917,.31,.052,o,t+.002);
    this.tone('triangle',1496,1414,.093,.033,o,t+.003);
  },
  // One spatial destination per contact. Keep the recorded wood/target set off glass and water.
  thunk(pan, surface = 'wood') {
    if (!this.ctx) return;
    const o = this.out(pan), t = this.now();
    const take=CONTACT_AUDIO[surface]||CONTACT_AUDIO.wood;
    if(this.foley(take[0],take[1],o,take[2],t))return;
    switch (surface) {
      case 'metal':
        this.burst('bandpass',3500,1250,1.3,.075,.22,o,t,.001);
        this.tone('triangle',488,374,.16,.11,o,t,.002);
        this.tone('sine',1544,1510,.36,.075,o,t+.004);
        this.tone('sine',2711,2694,.23,.033,o,t+.011);
        break;
      case 'wet':
        this.burst('bandpass',1920,478,1.61,.091,.232,o,t,.001);
        this.tone('triangle',162,74,.106,.167,o,t,.002);
        this.burst('highpass',4760,1170,.81,.194,.154,o,t+.003,.002);
        for(const [f,lag] of [[790,.041],[1246,.096],[873,.162]])
          this.tone('sine',f,f*1.61,.064,.045/(1+lag*5),o,t+lag,.002);
        break;
      case 'basin': case 'water':
        if(surface==='basin'){
          // The tip reaches bare steel just after breaking the surface.
          // The shallow water damps the higher modes of the dish.
          this.burst('bandpass',2697,743,1.43,.063,.211,o,t+.003,.001);
          this.tone('triangle',316,219,.147,.138,o,t+.004,.001);
          this.tone('sine',774,708,.207,.036,o,t+.008);
          this.burst('highpass',5830,1423,1.21,.115,.086,o,t+.053,.011);
        }
        this.burst('bandpass',850,230,1.1,.31,.2,o,t,.006);
        this.burst('highpass',4300,1800,.7,.15,.083,o,t+.008);
        this.tone('sine',410,780,.09,.034,o,t+.069);
        this.tone('sine',630,1090,.08,.021,o,t+.136);
        break;
      case 'glass': case 'ice': {
        const k = surface === 'ice' ? .68 : 1;
        this.burst('highpass',3300*k,1900,.8,.115,.13,o,t,.001);
        for (const [f,delay] of [[2270,0],[3780,.026],[3010,.064]]) {
          this.tone('sine',f*k,f*k*.992,.28,.061/(1+delay*20),o,t+delay,.002);
        }
        break;
      }
      case 'concrete': case 'asphalt': {
        const k = surface === 'concrete' ? 1 : .6;
        this.burst('lowpass',1850*k,360,1.1,.13,.37,o,t,.001);
        this.tone('triangle',240*k,83,.09,.13,o,t,.002);
        this.burst('bandpass',3760*k,1120,1.7,.15,.11,o,t+.029);
        this.burst('bandpass',2280*k,1720,3,.054,.07,o,t+.104);
        break;
      }
      default:
        if (!this.sample('thunk',.29,o)) this.burst('bandpass',1200,500,3,.08,.2,o);
        this.tone('triangle',300,120,.07,.095,o,t);
        this.burst('bandpass',1800,960,5,.05,.075,o,t+.03);
    }
  },
  split(pan) {
    if (!this.ctx) return;
    const o = this.out(pan), t = this.now();
    this.burst('bandpass',3900,880,1,.115,.19,o,t,.001);
    this.tone('triangle',475,135,.115,.093,o,t);
    for (let i=0;i<3;i++) this.burst('bandpass',1610+i*530,5100,4,.18,.072,o,t+.02+i*.023);
  },
  pierce(pan) {
    if (!this.ctx) return;
    const o = this.out(pan), t = this.now();
    this.burst('bandpass',4100,1400,3,.12,.131,o,t,.001);
    this.tone('sine',1870,660,.11,.063,o,t+.008);
  },

  step(k = 1) { if (!this.ctx) return; if (!this.sample('step', 0.1 * k, this.sfx, 1, this.now(), 3)) this.burst('lowpass', 900, 260, 0.8, 0.05, 0.05 * k); this.tone('sine', 70, 50, 0.05, 0.03 * k); },
  land(k = 1) { if (!this.ctx) return; this.tone('sine', 95, 42, 0.13, 0.12 * k); if (!this.sample('step', 0.3 * k, this.sfx, 0.85)) this.burst('lowpass', 500, 180, 0.7, 0.07, 0.07 * k); },
  kill() { if (!this.ctx) return; this.tone('square', 660, 660, 0.05, 0.04, this.ui); this.tone('square', 990, 990, 0.08, 0.04, this.ui, this.now() + 0.05); },
  // how close world point p is to the player, 1 on top of them to 0 at R metres (1 for a sound with no position)
  near(p, R) { if (!p || typeof p !== 'object') return 1; const L = this.lis; return clamp(1 - Math.hypot(p.x - L.x, p.z - L.z) / R, 0, 1); },
  // a blast at world point p; size ~0.35 (a small Blast Arrow) to 1 (a full blast) or more (a fuel tank). It comes from
  // where it went off, the panner doing the distance falloff (from 10 m, so it carries); near ones duck the mix.
  explode(p, size = 1) {
    if (!this.ctx) return; const o = this.out(p, 10), v = 1.2 * (0.45 + 0.55 * size);
    this.burst('lowpass', 2400, 90, 0.8, 1.2, 0.9 * v, o); this.tone('sine', 110, 28, 0.9, 0.9 * v, o); this.burst('highpass', 4000, 2000, 0.5, 0.2, 0.2 * v, o);
    const t = this.now();
    this.burst('bandpass',1780,730,1,.071,.29*v,o,t,.001);  // contact
    this.burst('lowpass',540,96,1.1,.93,.54*v,o,t+.148,.056); // return off the street
    for (let i=0;i<3;i++) this.burst('bandpass',2550-380*i,780,3,.13,.102*v,o,t+[.19,.26,.43][i],.003);
    this.duck(9 * Math.min(1, size) * this.near(p, 50), 1.2);
  },
  // a Volatile body bursting: a wet crack and a low thump
  pop(pan) { if (!this.ctx) return; const o = this.out(pan); this.burst('bandpass', 1400, 300, 1.2, 0.25, 0.35, o); this.tone('sine', 140, 45, 0.22, 0.4, o); this.burst('lowpass', 700, 120, 0.8, 0.4, 0.25, o); },
  fireIgnite() { if (!this.ctx) return; this.burst('bandpass', 600, 2400, 0.7, 0.4, 0.25); },
  // a zombie's voice. low < 1 is a bigger throat (brutes, the boss), > 1 a thinner one (runners); a recording is only
  // pitched part of the way so it stays a voice rather than a chipmunk or a slowed tape
  groan(pan, vol = 0.12, low = 1) {
    if (!this.ctx) return;
    if (this.sample('zgroan', vol * 1.2, this.out(pan), Math.pow(low, 0.45) * soundRange(0.94, 1.06), this.now(), 5)) return;
    const c = this.ctx, t = this.now(), d = soundRange(0.6, 1.3);
    const o = c.createOscillator(); o.type = 'sawtooth'; const f0 = soundRange(70, 120) * low; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * soundRange(0.7, 1.2), t + d);
    const lfo = c.createOscillator(); lfo.frequency.value = soundRange(5, 9); const lg = c.createGain(); lg.gain.value = f0 * 0.06; lfo.connect(lg); lg.connect(o.frequency);
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 6; f1.frequency.setValueAtTime(soundRange(450, 750), t); f1.frequency.linearRampToValueAtTime(soundRange(300, 900), t + d);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(f1); f1.connect(g); g.connect(this.out(pan)); o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
  },
  // a struck zombie flinching; falls back to a short synth groan
  pain(pan, low = 1) { if (!this.ctx) return; if (!this.sample('zpain', 0.35, this.out(pan), Math.pow(low, 0.45), this.now(), 3)) this.groan(pan, 0.08, low * 1.2); },
  // the Warden: its roar and its ground slam come from where it stands and carry (falloff from 10 m)
  roar(pan) { if (!this.ctx) return; this.groan(pan, 0.5, 0.45); this.groan(pan, 0.35, 0.6); this.burst('lowpass', 500, 120, 1, 1.3, 0.4, this.out(pan, 10)); this.duck(5 * this.near(pan, 60), 1); },
  slam(pan) { if (!this.ctx) return; const o = this.out(pan, 10); this.tone('sine', 70, 25, 0.8, 1.0, o); this.burst('lowpass', 900, 60, 0.7, 0.9, 0.8, o); this.duck(6 * this.near(pan, 40), 0.7); },
  hurt(pan,move) {
    if(!this.ctx)return;
    const t=this.now(),o=this.out(pan);
    const grab=move==='snare',slam=move==='maul',heavy=slam||move==='drive',bite=move==='bite';
    const key=bite?'body':grab?'collar':heavy?'ram':'lash';
    const level=bite?.61:grab?.484:slam?.751:heavy?.655:.573;
    const pitch=bite?.83:slam?.892:move==='drive'?1.106:move==='hook'?1.18:1;
    if(bite){
      // Teeth meet, then cloth and skin give. The recorded hit carries the body of it.
      this.burst('bandpass',3350,2050,3.2,.034,.15,o,t,.001);
      this.burst('lowpass',640,170,1.1,.23,.21,o,t+.028,.014);
      this.foley('collar',.27,o,1.21,t+.05);
    }
    if(!this.foley(key,level,o,pitch,t)){
      // Keep a short low impact and the distinctive drag before
      // the sample reel decodes, including on the first play gesture.
      this.burst('lowpass',heavy?941:1362,197,1,heavy?.226:.149,level*.83,o,t,.001);
      this.burst('bandpass',2836,grab?706:1302,1.18,grab?.341:.086,level*.32,o,t+.004,.002);
      if(grab)this.burst('bandpass',2182,591,2,.194,.136,o,t+.09,.029);
      if(heavy)this.tone('triangle',142,65,.134,.147,o,t+.024);
    }
    this.tone('sine',heavy?81:96,41,grab?.139:.238,level*.29,o,t+.004,.007);
    this.duck(heavy?4.4:3.5,grab?.32:.49);
  },
  // A physical latch under a dry, pitched confirmation. All UI events follow the Effects slider.
  latch(t, weight = 1) {
    this.burst('bandpass',3020,1280,2,.053,.105*weight,this.ui,t,.001);
    this.tone('triangle',270,110,.075,.083*weight,this.ui,t+.012,.002);
  },
  pickup(kind = 0) {
    if (!this.ctx) return;
    const t = this.now();
    this.latch(t,kind === 'cache' ? 1.6 : 1);
    if (kind === 'cache') {
      this.burst('lowpass',1200,190,.86,.26,.23,this.ui,t+.016);
      this.latch(t+.093,.87);
      this.tone('sine',523,523,.21,.071,this.ui,t+.112);
      this.tone('sine',784,784,.32,.069,this.ui,t+.172);
    } else {
      const f = kind ? 880 : 660;
      this.tone('sine',f*.96,f,.105,.077,this.ui,t+.025);
      this.tone('sine',f*1.5,f*1.5,.18,.062,this.ui,t+.071);
    }
  },
  heal() {
    if (!this.ctx) return;
    const t = this.now();
    this.burst('highpass',5200,2600,.7,.29,.066,this.ui,t,.016);
    this.tone('sine',390,523,.23,.082,this.ui,t+.015,.02);
    this.tone('sine',659,784,.28,.061,this.ui,t+.084,.024);
    this.tone('sine',1047,1047,.315,.033,this.ui,t+.147,.017);
  },
  click() {
    if (!this.ctx) return;
    this.burst('bandpass',3100,1840,3,.034,.048,this.ui);
    this.tone('triangle',980,640,.044,.049,this.ui);
  },
  buy() {
    if (!this.ctx) return;
    const t = this.now();
    this.latch(t,1.25);
    this.tone('triangle',392,392,.18,.088,this.ui,t+.017);
    this.tone('sine',587,587,.24,.068,this.ui,t+.077);
    this.tone('sine',1175,1175,.35,.057,this.ui,t+.126);
  },
  deny() { if (this.ctx) this.tone('triangle',195,118,.14,.11,this.ui); },
  zap(pan,n = 1) {
    if (!this.ctx) return;
    const o = this.out(pan), t = this.now();
    this.tone('triangle',228,53,.24,.15,o,t,.002);
    for (let i=0;i<Math.min(5,n+1);i++) {
      const at = t+[0,.036,.064,.108,.163][i];
      this.burst('highpass',3900,1600,1.7,.067,.132,o,at,.001);
      this.tone('sawtooth',213+i*56,79,.072,.046,o,at+.002);
    }
  },
  tag(pan) {
    if (!this.ctx) return;
    const o = this.out(pan), t = this.now();
    this.tone('sine',1180,2100,.086,.071,o);
    this.tone('sine',2100,2100,.13,.061,o,t+.082);
    this.tone('sine',1575,1575,.22,.039,o,t+.132);
  },
  armory() {
    if (!this.ctx) return;
    const t = this.now(); this.latch(t,.73);
    [392,523,784].forEach((f,i) => this.tone('triangle',f,f,.18,.065,this.ui,t+.022+i*.067));
  },
  swap() { if (this.ctx) { this.latch(this.now(),.64); this.tone('triangle',500,900,.07,.045,this.ui); } },

  waveHorn(boss) {
    if (!this.ctx) return; const c = this.ctx, t = this.now(), d = boss ? 3.2 : 2.2;
    [55, 55 * 1.5, 110.5].forEach((f, i) => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = boss ? f * 0.75 : f; const lp = c.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(120, t); lp.frequency.exponentialRampToValueAtTime(boss ? 1600 : 1100, t + 0.6); lp.frequency.exponentialRampToValueAtTime(200, t + d);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 / (i + 1), t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(lp); lp.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + d + 0.1);
    });
  },
  // Two banks of recirculating water. A low pulsing return and the
  // brighter spray use different playheads of the prepared rain buffer.
  // They follow the pressure cycle without advancing the gameplay RNG.
  fountain(level,time) {
    const c=this.ctx;
    if(!c||!this.rainBuf||!c.createPanner)return;
    const t=this.now();
    let loop=this.pump;
    if(!loop){
      if(level<=0)return;
      loop=this.pump={voices:[],next:0,silent:null};
      for(const side of [-1,1]){
        const p=c.createPanner();
        p.panningModel='equalpower';p.distanceModel='inverse';
        p.refDistance=2.36;p.rolloffFactor=.76;p.maxDistance=30;
        const x=side*1.784,z=side*1.489;
        if(p.positionX){p.positionX.value=x;p.positionY.value=1.091;p.positionZ.value=z}
        else p.setPosition(x,1.091,z);
        p.connect(this.amb);
        for(const high of [false,true]){
          const source=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
          source.buffer=this.rainBuf;source.loop=true;source.loopEnd=this.rainLen/c.sampleRate;
          source.playbackRate.value=(high?1.29:.807)+side*.051;
          f.type='bandpass';f.Q.value=high?.637:1.181;f.frequency.value=high?3571:574;
          g.gain.value=0;source.connect(f);f.connect(g);g.connect(p);
          source.start(t,(high?6.782:1.24)+side*.871);
          loop.voices.push({source,f,g,high,side});
        }
      }
    }
    if(level>0)loop.silent=null;
    else if(loop.silent==null)loop.silent=t;
    else if(t-loop.silent>.89){
      for(const v of loop.voices)v.source.stop(t);
      this.pump=null;return;
    }
    if(t<loop.next)return;
    loop.next=t+.051;
    const pulse=Math.sin(time*1.31),roll=Math.cos(time*.82+.491);
    for(const {f,g,high,side} of loop.voices){
      const head=pulse*side+.57*roll;
      const amp=high?.142+.029*head:.269-.041*head;
      paramTarget(f.frequency,Math.round(high?3467+364*head:566-116*head),t,.115);
      paramTarget(g.gain,level*amp,t,.094);
    }
  },
  // ---------------- harbour ambience: lapping water (faded in near the Docks), a far-off horn, crane steel creaking ----------------
  harb: null,
  harbour(k, dt) {
    if (!this.ctx) return; const c = this.ctx;
    if (!this.harb) {
      const s = this.noiseSrc(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 0.7;
      const sw = c.createGain(); sw.gain.value = 0.5; const lfo = c.createOscillator(); lfo.frequency.value = 0.17; const lg = c.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(sw.gain);
      const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(sw); sw.connect(g); g.connect(this.amb); s.start(); lfo.start();
      const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 420; hl.connect(this.amb);
      this.harb = { g, hl, horn: soundRange(6, 20), creak: soundRange(3, 9) };
    }
    const H = this.harb, t = this.now();
    paramTarget(H.g.gain, 0.55 * k, t, 0.6);
    if (k < 0.05) return;
    H.horn -= dt; H.creak -= dt;
    if (H.horn <= 0) { H.horn = soundRange(28, 55); for (const f of [82, 87.5, 164]) this.tone('sawtooth', f, f * 0.985, 2.6, 0.07 * k * (f > 100 ? 0.4 : 1), H.hl, t, 0.35); }
    if (H.creak <= 0) { H.creak = soundRange(7, 16); this.burst('bandpass', soundRange(300, 500), soundRange(700, 1100), 18, 1.2, 0.05 * k, this.amb, t, 0.2); this.tone('triangle', soundRange(90, 130), soundRange(70, 90), 0.9, 0.025 * k, this.amb, t + 0.2, 0.15); }
  },
  hookFire() { if (!this.ctx) return; this.burst('highpass', 2500, 900, 1.5, 0.22, 0.2); this.tone('square', 900, 1500, 0.08, 0.04); },
  hookAttach() { if (!this.ctx) return; this.tone('square', 220, 90, 0.08, 0.12); this.burst('bandpass', 1800, 600, 4, 0.12, 0.18); },
  hookRelease() { if (!this.ctx) return; this.tone('triangle', 700, 300, 0.12, 0.05); },
  _reelT: 0,
  hookReel(dt, k) { if (!this.ctx) return; this._reelT -= dt; if (this._reelT > 0) return; this._reelT = 0.05; this.burst('bandpass', 700 + 1400 * k, 900 + 1600 * k, 6, 0.06, 0.05); },
  // rain is built from layers so it never sits on one steady hiss: a slowly drifting mid "wash", a bright
  // hiss, a soft low body, plus randomly timed droplets and the odd bigger plink. Everything breathes with gusts.
  makeRain(c,rng) {
    const sr = c.sampleRate, len = sr * 12;
    const buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
    fillPink(d,rng);   // pink-ish noise: softer and more natural than white
    const xf = Math.floor(sr * 0.6);   // crossfade the loop seam so the repeat can't be heard
    for (let i = 0; i < xf; i++) { const k = i / xf; d[i] = d[i] * k + d[len - xf + i] * (1 - k); }
    return {buf,frames:len-xf};
  },
  startRain(bed=this.makeRain(this.ctx,soundRandom)) {
    const {buf,frames}=bed,c=this.ctx,sr=c.sampleRate;
    this.rainBuf=buf; this.rainLen=frames;
    const master = c.createGain(); master.gain.value = 0; master.connect(this.amb); this.rainG = master;
    const layer = (type, freq, q, gain, lfoRate, gainDepth, freqDepth) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0; s.loopEnd = this.rainLen / sr;  // buffer loop points are seconds
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = gain; s.connect(f); f.connect(g); g.connect(master);
      const l = c.createOscillator(); l.frequency.value = lfoRate;
      const lg = c.createGain(); lg.gain.value = gainDepth; l.connect(lg); lg.connect(g.gain);
      if (freqDepth) { const lf = c.createGain(); lf.gain.value = freqDepth; l.connect(lf); lf.connect(f.frequency); }
      s.start(0, soundRandom() * (this.rainLen / sr)); l.start();
      return { f, g, base: gain };
    };
    this.rainL = {
      wash: layer('bandpass', 1500, 0.45, 0.55, 0.083, 0.16, 380),
      hiss: layer('highpass', 4800, 0.7, 0.10, 0.19, 0.03, 0),
      body: layer('lowpass', 650, 0.6, 0.45, 0.047, 0.10, 0),
    };
    this._dropT = 0; this._plinkT = 0;
  },
  // Wide street hiss gives way to the sound of rain on the roof.
  // Isolated drops on concrete retain their actual direction on either side.
  drip(place,rain,t){
    const o=this.at(place,2.81,this.amb),k=.28+.72*rain;
    const f=980+Math.sin(t*7.41)*295;
    this.burst('bandpass',2168,871,1.7,.107,k*.083,o,t,.0017);
    this.tone('sine',f,f*1.72,.064,k*.019,o,t+.007,.0019);
    this.burst('highpass',5427,2801,1.3,.057,k*.025,o,t+.019,.003);
  },
  weather(rain, snow, wind) {
    if (!this.ctx || !this.rainG) return; const t = this.now(), L = this.rainL;
    const under=LENS.cover,px=PLAYER.x,pz=PLAYER.z;
    const near=Math.abs(px-16)<13.5&&Math.abs(pz-95)<13;
    const metal=under&&Math.abs(px-16)<5.55&&Math.abs(pz-95)<3.55;
    // slow, uneven swelling like gusts pushing sheets of rain past
    const swell = 0.86 + 0.14 * Math.sin(t * 0.31) * Math.sin(t * 0.083 + 1.3) + 0.06 * Math.sin(t * 1.7 + Math.sin(t * 0.21) * 3);
    paramTarget(this.rainG.gain, (0.26 * rain) * swell * (1 + 0.25 * wind) * (under ? metal?.74:.44 : 1), t, .37);
    // light rain is soft and dull with a few sharp drops; heavy rain is fuller, lower and brighter
    paramTarget(L.wash.f.frequency, under ? metal?951:658 : 1100 + 900 * rain, t, .58);
    paramTarget(L.wash.g.gain, L.wash.base * (0.6 + 0.6 * rain), t, 1.5);
    paramTarget(L.hiss.g.gain, L.hiss.base * (0.3 + 1.4 * rain * rain) * (under?.21:1), t, .43);
    paramTarget(L.body.g.gain, L.body.base * rain * rain * (metal?2.34:1.6), t, .64);
    const gust = .84 + .16*Math.sin(.37*t + Math.sin(.17*t));
    paramTarget(this.windG.gain, (.015 + .105*wind*gust + .05*snow)*(under?.48:1), t, .84);
    paramTarget(this.windF.frequency, 320 + 260 * wind + 120 * Math.sin(t * 0.4) + 90 * Math.sin(t * 1.3), t, 0.6);
    if (rain < 0.03) { this._dropT = t; this._plinkT = t; return; }
    if(near&&GAME.state==='playing'&&!THEME.pr&&!WORLD.labGround&&t>=(this._gutterT||0)){
      const i=Math.sin(11.9*t+1.7)>.13?0:1;
      this.drip(FUEL_HEADS[i],rain,t);
      this._gutterT=t+(.246+.104*Math.sin(t*31.78))/(.256+.92*rain);
    }
    // random droplets (poisson-ish spacing, clustered by the swell)
    if (this._dropT < t - 0.3) this._dropT = t;
    const rate = (2 + 26 * rain) * swell * (under?.31:1);
    let n = 0;
    while (this._dropT < t + 0.12 && n++ < 8) {
      const at = Math.max(t, this._dropT), fq = soundRange(2200, 7500) * (under?.49:1);
      let dest = this.amb;
      if (this.ctx.createStereoPanner && soundRandom() < 0.6) { const p = this.ctx.createStereoPanner(); p.pan.value = soundRange(-0.9, 0.9); p.connect(this.amb); dest = p; }
      this.burst('bandpass', fq, fq * soundRange(0.6, 0.9), soundRange(4, 10), soundRange(0.012, 0.035), soundRange(0.01, 0.045) * (0.5 + rain), dest, at, 0.002);
      this._dropT += -Math.log(1 - soundRandom()) / rate;
    }
    // now and then a bigger drop lands in a puddle or on metal
    if (this._plinkT < t - 0.3) this._plinkT = t;
    while (this._plinkT < t + 0.12) {
      const at = Math.max(t, this._plinkT), f = soundRange(500, 1500);
      let dest = this.amb;
      if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = soundRange(-1, 1); p.connect(this.amb); dest = p; }
      this.tone('sine', f, f * soundRange(1.4, 2.1), soundRange(0.04, 0.09), soundRange(0.008, 0.022) * (0.4 + rain), dest, at, 0.003);
      this._plinkT += soundRange(0.4, 2.6) / (0.25 + rain);
    }
  },
  thunder(k) {
    if (!this.ctx) return; const t = this.now(), v = clamp(k, 0.25, 1.2);
    if (k > 0.9) this.burst('highpass', 2500, 700, 0.6, 0.35, 0.28 * v, this.amb, t, 0.002);   // close strike: the crack
    this.burst('lowpass', soundRange(700, 1100), 60, 0.7, soundRange(2.8, 4), 0.45 * v, this.amb, t + (k > 0.9 ? 0.05 : 0), 0.03);
    // rolling rumble: several swells at uneven intervals that die away
    const n = 3 + Math.floor(soundRandom() * 3); let at = t + 0.3;
    for (let i = 0; i < n; i++) {
      const fall = 1 - i / (n + 1);
      this.burst('lowpass', soundRange(150, 400), soundRange(35, 70), soundRange(0.4, 1), soundRange(1.2, 2.6), soundRange(0.2, 0.42) * v * fall, this.amb, at, soundRange(0.15, 0.5));
      at += soundRange(0.3, 1.1);
    }
    this.tone('sine', soundRange(45, 65), 28, 3.5, 0.25 * v, this.amb, t + 0.1, 0.2);
  },
  tick() { if (!this.ctx) return; const t = this.now(); this.tone('square', 880, 880, 0.06, 0.04, this.ui, t); },
  frost(pan) {
    if (!this.ctx) return;
    const o = this.out(pan), t = this.now();
    this.burst('highpass',5000,2500,1.7,.58,.176,o,t,.018);
    this.burst('bandpass',550,1140,1.4,.4,.121,o,t,.004);
    for (const [f,delay] of [[1870,0],[2450,.034],[3100,.103],[2220,.183]]) {
      this.tone('sine',f,f*1.02,.24,.047,o,t+delay,.002);
    }
  },
  spit(pan) {
    if(!this.ctx)return;
    const o=this.out(pan),t=this.now();
    this.foley('wet',.17,o,.84,t);
    this.burst('bandpass',728,1850,2,.22,.224,o,t);
    this.burst('highpass',4797,2142,1,.16,.058,o,t+.062,.028);
  },
  sizzle(pan,cut){
    if(!this.ctx)return;
    const o=this.out(pan),t=this.now();
    this.foley('water',.31,o,cut?1.37:1.02,t);
    this.burst('bandpass',cut?1827:514,197,1.2,.175,.31,o,t,.002);
    this.burst('highpass',5439,1484,1,cut?.184:.71,.13,o,t+.012,.012);
    if(cut)this.burst('bandpass',4281,1587,3,.106,.172,o,t,.001);
  },
  scream(pan) { if (!this.ctx) return; const o = this.out(pan); this.burst('highpass', 2200, 4200, 3, 0.5, 0.16, o); },
  pounce(pan) { if (!this.ctx) return; const o = this.out(pan); this.burst('lowpass', 1400, 300, 1, 0.18, 0.3, o); this.tone('sine', 90, 45, 0.14, 0.2, o); },
  cleared() { if (!this.ctx) return; const t = this.now(); [392, 523, 659, 784].forEach((f, i) => this.tone('square', f, f, 0.25, 0.05, this.ui, t + i * 0.09)); },
  gameOver() { if (!this.ctx) return; const t = this.now(); [392, 330, 262, 196].forEach((f, i) => this.tone('sawtooth', f, f * 0.98, 0.5, 0.08, this.ui, t + i * 0.28)); },
  heartbeat() { if (!this.ctx) return; const t = this.now(); this.tone('sine', 60, 40, 0.12, 0.35, this.ui, t); this.tone('sine', 55, 38, 0.12, 0.25, this.ui, t + 0.18); },   // on the dry bus: it stays clear while danger muffles the world
  // Use actual emitters. At most one fire and one pneumatic/electrical accent can be
  // scheduled per poll. Each source stops on its own, with no per-prop loops to retire.
  _detailAt: 0, _crackleAt: 0, _valveAt: 0, _relayAt: 0,
  detailAmbience() {
    if (!this.ctx || !this.vol.amb || !this.vol.master) return;
    const t = this.now(); if (t < this._detailAt) return;
    this._detailAt = t + .12;
    const L = this.lis;
    const nearest = (kind,radius) => {
      let point, d = radius;
      for (const src of nearbyWorld(kind,L.x,L.z,radius)) {
        if (kind === 'supplies' && src.kind !== 'terminal') continue;
        const x = src.x ?? src[0], y = src.y ?? src[1] ?? 1.6, z = src.z ?? src[2];
        const dist = Math.hypot(L.x-x,L.y-y,L.z-z);
        if (dist < d) { point = {x,y,z}; d = dist; }
      }
      if (point) return { out:this.at(point,3,this.amb), k:1-d/radius };
    };
    if (t >= this._crackleAt) {
      const fire = nearest('fires',14);
      if (fire) {
        const {out:o,k} = fire;
        this.burst('lowpass',850,300,.9,.58,.26*k,o,t,.062);
        this.burst('bandpass',2650,1280,1.8,.057,.145*k,o,t+.051,.001);
        if (Math.sin(31*t) > -.15) this.burst('highpass',4200,1850,1,.037,.077*k,o,t+.098,.001);
        if (Math.cos(8*t) > 0) this.burst('bandpass',1210,540,1.3,.12,.123*k,o,t+.168,.003);
        this._crackleAt = t+.17+.13*(1+Math.sin(41*t));
      } else this._crackleAt = t+.35;
    }
    if (t >= this._valveAt) {
      const vent = nearest('steam',9);
      if (vent) {
        const {out:o,k} = vent;
        this.burst('bandpass',1250,2510,.68,1.32,.137*k,o,t,.27);
        this.tone('sine',233,179,.31,.028*k,o,t+.096,.027);
        this._valveAt = t+4.8+1.7*Math.sin(t*2.4);
      } else this._valveAt = t+.5;
    } else if (t >= this._relayAt) {
      const kiosk = nearest('supplies',7);
      if (kiosk) {
        const {out:o,k} = kiosk;
        this.burst('bandpass',1900,913,3,.062,.1*k,o,t,.001);
        this.tone('triangle',121,118,.63,.066*k,o,t+.02,.032);
        this.tone('sine',481,482,.48,.016*k,o,t+.017);
        this._relayAt = t+5.6+1.2*Math.sin(t*3);
      } else this._relayAt = t+.5;
    }
  },

  // ---------------- ambient ----------------
  startAmbient(rain) {
    const c = this.ctx;
    this.startRain(rain);
    // wind: a low hollow howl that rises in gusts, storms and snow
    const wn = this.noiseSrc(true), wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 1.4; const wg = c.createGain(); wg.gain.value = 0; const wc = c.createGain(); wc.gain.value = Math.pow(420 / 210, 0.47); wn.connect(wf); wf.connect(wc); wc.connect(wg); wg.connect(this.amb); wn.start(); this.windG = wg; this.windF = wf;
    const r2 = this.noiseSrc(); const rf2 = c.createBiquadFilter(); rf2.type = 'lowpass'; rf2.frequency.value = 260; const rg2 = c.createGain(); rg2.gain.value = 0.25; r2.connect(rf2); rf2.connect(rg2); rg2.connect(this.amb); r2.start();
    [41.2, 41.7, 61.8].forEach(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; const g = c.createGain(); g.gain.value = 0.05; o.connect(lp); lp.connect(g); g.connect(this.amb); o.start(); });
    // occasional distant siren
    setInterval(() => { if (!this.ctx || soundRandom() < 0.6) return; const t = this.now(); const o = c.createOscillator(); o.type = 'sine'; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 1); g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
      for (let i = 0; i < 6; i++) { o.frequency.setValueAtTime(700, t + i); o.frequency.linearRampToValueAtTime(980, t + i + 0.5); o.frequency.linearRampToValueAtTime(700, t + i + 1); }
      const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) { p.pan.value = soundRange(-1, 1); o.connect(g); g.connect(p); p.connect(this.amb); } else { o.connect(g); g.connect(this.amb); } o.start(t); o.stop(t + 6.2); }, 9000);
  },
  // ---------------- music ----------------
  startMusic() {
    const c = this.ctx; const bpm = 94, step = 60 / bpm / 4; let next = c.currentTime + 0.1, n = 0;
    const prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    this.intensity = 0.5;
    const sched = () => {
      if (!this.ctx) return;
      // a hidden tab throttles this timer while the audio clock runs on: skip the steps that went by instead of
      // playing them all at once when the tab comes back
      if (next < c.currentTime) { const k = Math.ceil((c.currentTime - next) / step); next += k * step; n += k; }
      while (next < c.currentTime + 0.2) {
        const bar = Math.floor(n / 16) % 4, s = n % 16, ch = prog[bar], t = next;
        // bass
        if (s % 2 === 0) {
          const root = ch[0] - 24 + (s % 8 === 6 ? 12 : 0);
          const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(root); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
          lp.frequency.setValueAtTime(200 + 700 * this.intensity, t); lp.frequency.exponentialRampToValueAtTime(120, t + step * 1.8);
          const g = c.createGain(); this.env(g, t, 0.005, 0.16, step * 1.8); o.connect(lp); lp.connect(g); g.connect(this.music); o.start(t); o.stop(t + step * 2);
        }
        // pad per bar
        if (s === 0) ch.forEach(m => { [0, 7].forEach(dt => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt - 3;
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.022, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + step * 16.5);
          o.connect(lp); lp.connect(g); g.connect(this.music); o.start(t); o.stop(t + step * 17); }); });
        // arp
        if (this.intensity > 0.3) {
          const m = ch[[0, 1, 2, 1][s % 4]] + 12 + (s >= 8 ? 12 : 0);
          const o = c.createOscillator(); o.type = 'square'; o.frequency.value = mtof(m); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
          const g = c.createGain(); this.env(g, t, 0.003, 0.018, step * 0.9); o.connect(lp); lp.connect(g); g.connect(this.music); g.connect(this.delay); o.start(t); o.stop(t + step);
        }
        // drums
        if (this.intensity > 0.6) {
          if (s % 4 === 0) this.tone('sine', 140, 40, 0.18, 0.35, this.music, t);
          if (s % 8 === 4) this.burst('highpass', 1800, 1500, 0.8, 0.12, 0.08, this.music, t);
          if (s % 2 === 1) this.burst('highpass', 8000, 8000, 1, 0.03, 0.03, this.music, t);
        }
        next += step; n++;
      }
    };
    setInterval(sched, 40);
  },
  applyMusic() { if (!this.ctx) return; const t = this.now(); this.music.gain.cancelScheduledValues(t); this.music.gain.setTargetAtTime(this.musicOn && this.musicScreen ? 0.55 * this.vol.music : 0, t, 0.4); },
  setMusic(on) { this.musicOn = !!on; this.applyMusic(); },
  setMusicScreen(on) { this.musicScreen = !!on; this.applyMusic(); },
};
// Every play of these gets its own slight pitch and level, so repeated hits, steps and shots don't sound copy-pasted.
// [name, pitch spread, volume spread]; all layers of one play shift together.
for (const [k, p, v] of [['release', 0.04, 0.1], ['nock', 0.06, 0.15], ['quiver', 0.08, 0.2], ['hit', 0.07, 0.15], ['thunk', 0.08, 0.2], ['pain', 0.04, 0.15], ['step', 0.1, 0.3], ['land', 0.08, 0.2],
  ['explode', 0.06, 0.1], ['fireIgnite', 0.08, 0.15], ['hurt', 0.06, 0.12], ['slam', 0.05, 0.1], ['spit', 0.08, 0.15], ['pounce', 0.08, 0.15], ['zap', 0.06, 0.15],
  ['split', .06, .1], ['pierce', .04, .12], ['tag', 0.03, 0.1], ['frost', 0.05, 0.1], ['scream', 0.06, 0.1], ['hookFire', 0.06, 0.12], ['hookAttach', 0.07, 0.15], ['hookRelease', 0.06, 0.12], ['hookReel', 0.1, 0.25], ['swap', 0.05, 0.1]]) {
  const f = AUD[k];
  AUD[k] = function (...a) { this._pv = soundRange(1 - p, 1 + p); this._vv = soundRange(1 - v, 1 + v * 0.4); try { return f.apply(this, a); } finally { this._pv = this._vv = 1; } };
}
