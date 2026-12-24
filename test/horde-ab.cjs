// Interleaved A/B of the horde frame cost. Every build is loaded once, each in its own page of one Chrome, and they
// take turns: a turn resets the same seeded scene, renders a few unmeasured frames, then measures a few. Timings taken
// minutes apart drift by 2x on one machine, so only numbers from the same run, turn against turn, are comparable.
//   set NODE_PATH=tools/fal_assets/node_modules
//   node test/horde-ab.cjs <out.json> <webgpu|webgl> <name>=<game root>[:empty][:<flag>...] ...
// A spec ending in :empty runs the same scene with no infected, which splits a build's cost into scene and horde.
// A flag name~number sets that renderer knob (NQ.R3.<name>) for the page, e.g. :mirrorRigs~25; :farchunk~168 loads the
// page with ?farchunk=168 (the far skyline in coarser chunks).
// Each page holds the whole game, about 2 GB of RAM: keep a run to six pages on a 32 GB machine, or the late ones page.
// env: ROUNDS (40), FRAMES per turn (12), WARM (8), SCENES (near,deep), Q (2), H (1080)
// <look>-pond, <look>-hall: opening combat volleys with 36 or 12 actors, using the cinema cameras.
// near: the 36-actor block of test/rebirth-perf.cjs, 16-23 m in front of the plaza camera.
// deep: the same 36 in six rows from 8 m to 53 m, so distance-based work has something to act on.
// close: the same 36 in six rows from 2.4 m to 9.9 m, bodies filling the frame, for the cost of their own shading.
// fight: the near block under fire, as the combat and combustion cases of test/rebirth-perf.cjs do it: an arrow of the
//   next special type every 12 frames and a blast every 24, with turns four times as long so the effects build up.
// Reported per build and scene: median and mean of step ms, render ms (draw submission) and their sum, draw calls,
// GPU ms per pass from timestamp queries, and each build's per-round median relative to the first build. On WebGL2 a
// timer query cannot nest, so there are two timers only: the mirror, and everything else (reported under 'grade', the
// outermost pass of the post pipeline, which contains the world, shadow, bow and post passes). PROFILE=<n> adds n more
// rounds of 120 frames under the V8 sampling profiler and reports self time per frame by function for every build,
// which is how a difference in render ms is traced to the code behind it.
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const [dest, api = 'webgpu', ...specs] = process.argv.slice(2);
const ROUNDS = +(process.env.ROUNDS || 40), FRAMES = +(process.env.FRAMES || 12), WARM = +(process.env.WARM || 8);
const SCENES = (process.env.SCENES || 'near,deep').split(',');
const frames = s => FRAMES * (s === 'fight' ? 4 : 1), warm = s => WARM * (s === 'fight' ? 3 : 1);
const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2 : 0; };
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const r3 = v => +v.toFixed(3);

const cinema=SCENES.some(s=>/-(pond|hall)$/.test(s));
async function open(b, spec) {
  const [name, rest] = spec.split('='), [rootArg, ...flags] = rest.split(/:(?![\\/])/), root = path.resolve(rootArg);
  const height = +(process.env.H || 1080), p = await b.newPage({ viewport: { width: Math.round(height * 16 / 9), height } });
  const errors = [];
  p.on('pageerror', e => { errors.push(e.message); console.error(name, e.stack?.slice(0, 300)); });
  await p.route('**/*', r => {
    const u = new URL(r.request().url()), fn = path.resolve(root, '.' + u.pathname);
    if (u.hostname !== 'localhost' || !fn.startsWith(root + path.sep) || !fs.existsSync(fn)) return r.abort();
    // cross-origin isolation: performance.now() then resolves 5 microseconds instead of 100
    return r.fulfill({ path: fn, headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } });
  });
  await p.addInitScript(({ q, flags, cinema }) => {
    window.__NQ_CAPTURE = window.__NQ_CAPTURE_DPR = 1; window.__AB = Object.fromEntries(flags.map(f => f.split('~')).map(([k, v]) => [k, v === undefined ? true : +v]));
    localStorage.nq_settings = JSON.stringify({ v: 2, quality: q, res: 100, look: cinema ? "photo" : undefined });
    let s = 155; Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; window.__seed = v => { s = v; };
  }, { q: +(process.env.Q || 2), flags, cinema });
  const far = flags.find(f => f.startsWith('farchunk~'));
  await p.goto('http://localhost/index.html?prof=1&gpu=' + api + (far ? '&farchunk=' + far.split('~')[1] : ''));
  await p.waitForFunction(() => window.NQ_READY || document.querySelector('#sysErr:not([hidden]),#nogl:not([hidden])'), null, { timeout: 480000 });
  if (!await p.evaluate(() => window.NQ_READY)) throw Error(name + ': ' + await p.locator('#sysErr:visible,#nogl:visible').first().innerText());
  await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && window.NQ_MZ_READY, null, { timeout: 240000 });
  const info = await p.evaluate(() => {
    const N = NQ, R = N.renderer, P = N.GPU_PROF, dt = 1 / 60;
    N.noLoop(true); N.play();   // no game loop
    // static light fades run on the wall clock: the game gets one 60 Hz tick per rendered frame, the stopwatch keeps the real one
    const real = performance.now.bind(performance), frame = N.renderOnce; let clock = real();
    // The game polls its own timestamp queries at the end of every frame unless a poll is in flight. One usually is when
    // this runs, and when it lands it clears the flag: so the flag is set again before every frame, or the two readers race
    // (the loser sees no pass names, and a page that loses often reads its GPU passes wrong for the whole run).
    performance.now = () => clock; N.renderOnce = () => { clock += 1000 / 60; P.busy = true; frame(); };
    window.__prepareCinema = async key => {
      if (N.EYE) N.EYE.live = true;
      N.SETTINGS.look=key; N.setTheme(key); N.renderOnce();
      const start=real();
      while ((key==='photo'&&N.PR.state!=='ready')||(N.REFLECT&&!N.REFLECT.ready)) {
        if(real()-start>60000)throw Error('Lighting timeout '+key);
        await new Promise(r=>setTimeout(r,20));
      }
      N.PR.k=1;
    };
    while (N.R3.tick % 720) N.renderOnce();   // shadow, mirror and sky-cube refreshes run on frame-count cadences: every page starts on the same phase
    const ts = !!(R.backend.trackTimestamp && R.hasFeature('timestamp-query')), TQ = N.THREE.TimestampQuery;   // WebGPU timestamp queries, or the WebGL2 timer query extension
    const sync = () => R.backend.device ? R.backend.device.queue.onSubmittedWorkDone() : Promise.resolve(R.backend.gl.finish());
    async function gpu(keep) {
      if (!ts) return null;
      await R.resolveTimestampsAsync(TQ.RENDER); const pool = R.backend.timestampQueryPool.render, f = {}; if (!pool) return null;
      for (const [uid, ms] of pool.timestamps) { const n = P.names.get(uid); if (n === undefined) continue; P.names.delete(uid); f[n] = (f[n] || 0) + ms; }
      return keep ? f : null;
    }
    // draw calls by pass, and how many of them are infected bodies (skinned meshes)
    // (shadow maps render nested inside the world pass, hence the stack)
    let tally = {}, sprites = 0; const stack = [];   // sprites: particle instances drawn (the effects' quads)
    const begin = R.backend.beginRender.bind(R.backend), finish = R.backend.finishRender.bind(R.backend), draw = R.backend.draw.bind(R.backend);
    R.backend.beginRender = ctx => { stack.push(P.shadowCams.has(ctx.camera) ? 'shadows' : P.tag || (ctx.camera === N.camera ? 'world' : ctx.camera.isPerspectiveCamera ? 'bow' : 'post')); return begin(ctx); };
    R.backend.finishRender = ctx => { stack.pop(); return finish(ctx); };
    R.backend.draw = (ro, info) => { const k = stack[stack.length - 1] || 'none', t = tally[k] || (tally[k] = [0, 0]); t[0]++; if (ro.object.isSkinnedMesh) t[1]++; if (ro.geometry.attributes.ppos) sprites += ro.geometry.instanceCount; return draw(ro, info); };
    const SPOT = { near: i => [(i % 9 - 4) * 1.62, 7 + Math.floor(i / 9) * 2.21], deep: i => [(i % 6 - 2.5) * 1.9, 22 - Math.floor(i / 6) * 9],
      close: i => [(i % 6 - 2.5) * 1.1, 27.6 - Math.floor(i / 6) * 1.5] }; SPOT.fight = SPOT.near;
    const home = { x: 0, z: 30, y: 0, yaw: 0, pitch: 0, roll: 0, vmIn: 1, vx: 0, vy: 0, vz: 0, grounded: true };
    window.__turn = async (scene, warm, frames) => {
      for (const k in window.__AB) if (k in N.R3) N.R3[k] = window.__AB[k];   // mirrorRigs~25
      const hall=scene.endsWith('-hall'), pond=scene.endsWith('-pond'), garden=hall||pond;
      if(garden)N.bow('ready',0,0);
      const pose=hall?{...home,z:213.92,y:1.16,yaw:Math.PI,pitch:-.14}:pond?{...home,x:-11,z:201,pitch:-.12}:home;
      __seed(garden?352:155); N.clear(); Object.assign(N.GAME, { toSpawn: 0, intermission: true, interT: 1e6, time: 7 });
      Object.assign(N.WX, { state: 'rain', forced: 'rain', precip: .6, snow: 0, wet: 1, cover: 0, flash: 0 });
      N.pose(pose); N.run(10); N.pose(pose);
      if (!window.__AB.empty) for (let i = 0; i < (hall?12:36); i++) {
        const [x,z]=hall?[-4.5+i%4*3,217.5+Math.floor(i/4)*1.9]:pond?[-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21]:SPOT[scene](i);
        N.spawnZombie(i % 4 ? 'walker' : 'runner', x, z, 5);
      }
      const out = { step: [], render: [], draws: [], tris: [], gpu: [] };
      tally = {}; sprites = 0;
      for (let i = 0; i < warm + frames; i++) {
        if (i === warm) { tally = {}; sprites = 0; }
        N.PLAYER.hp = N.PLAYER.maxHp; N.PLAYER.dead = false; N.pose(garden?{...pose,yaw:pose.yaw+.18*Math.sin(i/39)}:{ x: 0, z: 30, yaw: .118 * Math.sin(i / 39) });
        if(garden&&i%24===0){const type=[2,3,4,6][(i/24)%4];N.PLAYER.ammo[type]=9;N.fire(type)}
        if (scene === 'fight') {
          if (i % 12 === 0) { const type = [2, 3, 4, 6, 7, 8][(i / 12) % 6]; N.PLAYER.ammo[type] = 9; N.fire(type); }
          if (i % 24 === 12) N.explode(((i / 24 | 0) - 2) * 2, 1, 19 + i % 7, 6);
        }
        const t0 = real(); N.step(dt); const t1 = real();
        R.info.reset(); N.renderOnce(); const t2 = real(), calls = R.info.render.drawCalls, tris = R.info.render.triangles;
        await sync(); const g = await gpu(i >= warm);
        if (i >= warm) { out.step.push(t1 - t0); out.render.push(t2 - t1); out.draws.push(calls); out.tris.push(tris); if (g) out.gpu.push(g); }
      }
      out.actors = N.ZOMBIES.length; out.programs = R.info.memory.programs; out.passDraws = tally; out.particles = sprites;
      return out;
    };
    R.info.autoReset = false;
    return { api: N.backend(), isolated: self.crossOriginIsolated, quality: N.SETTINGS.quality, size: [R.domElement.width, R.domElement.height], timestamps: ts, programs: R.info.memory.programs };
  });
  if (info.api !== (api === 'webgl' ? 'webgl2' : 'webgpu')) throw Error(name + ': backend mismatch');
  return { name, p, info, errors, flags };
}

(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const pages = []; for (const s of specs) { pages.push(await open(b, s)); console.log('ready', s, JSON.stringify(pages.at(-1).info)); }
    const report = { api, browser: b.version(), rounds: ROUNDS, framesPerTurn: FRAMES, warmFrames: WARM, builds: Object.fromEntries(pages.map(x => [x.name, x.info])), scenes: {} };
    for (const scene of SCENES) {
      if(/-(pond|hall)$/.test(scene))for(const x of pages){
        await x.p.bringToFront();
        await x.p.evaluate(key=>__prepareCinema(key),scene.split('-')[0]);
      }
      const raw = Object.fromEntries(pages.map(x => [x.name, []]));
      for (const x of pages) await x.p.evaluate(([s, w, f]) => __turn(s, w, f), [scene, 20, 0]);   // settle caches and JIT before the first measured turn
      for (let r = 0; r < ROUNDS; r++) for (let k = 0; k < pages.length; k++) {
        const x = pages[(r + k) % pages.length];   // the order rotates so no build always follows the same neighbour
        await x.p.bringToFront();   // a background page waits far longer for the GPU queue
        raw[x.name].push(await x.p.evaluate(([s, w, f]) => __turn(s, w, f), [scene, warm(scene), frames(scene)]));
      }
      const res = report.scenes[scene] = {}, first = pages[0].name;
      const roundMed = (name, f) => raw[name].map(t => med(f(t)));
      for (const x of pages) {
        const T = raw[x.name], all = f => T.flatMap(f), cpu = t => t.step.map((v, i) => v + t.render[i]);
        const o = res[x.name] = { actors: T[0].actors, programs: [T[0].programs, T.at(-1).programs] };
        for (const [k, f] of [['step', t => t.step], ['render', t => t.render], ['cpu', cpu]]) {
          const a = all(f); o[k] = { median: r3(med(a)), mean: r3(mean(a)), p95: r3([...a].sort((p, q) => p - q)[Math.floor(a.length * .95)]) };
          const ra = roundMed(x.name, f), rb = roundMed(first, f); o[k].vsFirst = r3(med(ra.map((v, i) => v / rb[i])));
          if (k === 'cpu') o[k].rounds = ra.map(r3);   // per-round medians, so any two builds can be compared round by round
        }
        const pd = {}; for (const t of T) for (const k in t.passDraws) { const a = pd[k] || (pd[k] = [0, 0]); a[0] += t.passDraws[k][0]; a[1] += t.passDraws[k][1]; }
        o.drawsPerFrameByPass = Object.fromEntries(Object.entries(pd).map(([k, a]) => [k, { all: r3(a[0] / (T.length * frames(scene))), infected: r3(a[1] / (T.length * frames(scene))) }]));
        o.particlesPerFrame = r3(T.reduce((s, t) => s + t.particles, 0) / (T.length * frames(scene)));
        o.draws = { median: med(all(t => t.draws)), mean: r3(mean(all(t => t.draws))) }; o.tris = Math.round(mean(all(t => t.tris)));
        const g = all(t => t.gpu), sum = f => Object.values(f).reduce((s, v) => s + v, 0);
        if (g.length) {
          const names = [...new Set(g.flatMap(Object.keys))].sort(), tot = g.map(sum);
          o.gpu = { frameMedian: r3(med(tot)), frameMean: r3(mean(tot)), passMean: Object.fromEntries(names.map(n => [n, r3(mean(g.map(f => f[n] || 0)))])),
            passMedianWhenRun: Object.fromEntries(names.map(n => [n, r3(med(g.filter(f => f[n] !== undefined).map(f => f[n])))])) };
          const rel = t => mean(t.gpu.map(sum));
          const ra = raw[x.name].map(t => rel(t)), rb = raw[first].map(t => rel(t));
          o.gpu.vsFirst = r3(med(ra.map((v, i) => v / rb[i]))); o.gpu.rounds = ra.map(r3);
        }
        console.log(scene.padEnd(5), x.name.padEnd(14), `step ${o.step.median} render ${o.render.median} cpu ${o.cpu.median} (mean ${o.cpu.mean}, x${o.cpu.vsFirst})  draws ${o.draws.median} ${JSON.stringify(Object.fromEntries(Object.entries(o.drawsPerFrameByPass).map(([k, v]) => [k, v.all + '/' + v.infected])))}  gpu ${o.gpu ? o.gpu.frameMean + ' x' + o.gpu.vsFirst + ' ' + JSON.stringify(o.gpu.passMean) : 'n/a'}`);
      }
    }
    const save = () => { report.errors = Object.fromEntries(pages.map(x => [x.name, x.errors])); fs.mkdirSync(path.dirname(path.resolve(dest)), { recursive: true }); fs.writeFileSync(dest, JSON.stringify(report, null, 1)); };
    save();
    const PROFILE = +(process.env.PROFILE || 0);
    if (PROFILE) {
      report.profile = {};
      for (const x of pages) { x.cdp = await x.p.context().newCDPSession(x.p); await x.cdp.send('Profiler.enable'); await x.cdp.send('Profiler.setSamplingInterval', { interval: 100 }); x.self = new Map(); x.frames = 0; }
      for (const scene of SCENES) {
        for (const x of pages) { x.self = new Map(); x.frames = 0; }
        for (let r = 0; r < PROFILE; r++) for (let k = 0; k < pages.length; k++) {
          const x = pages[(r + k) % pages.length];
          await x.p.bringToFront(); await x.cdp.send('Profiler.start'); await x.p.evaluate(([s]) => __turn(s, 120, 0).then(() => 0), [scene]);
          const { profile } = await x.cdp.send('Profiler.stop');
          x.frames += 120;
          const dt = new Map(); profile.samples.forEach((id, i) => dt.set(id, (dt.get(id) || 0) + profile.timeDeltas[i]));
          for (const n of profile.nodes) { const c = n.callFrame, key = (c.functionName || '(anonymous)') + ' ' + c.url.split('/').pop().split('?')[0] + ':' + (c.lineNumber + 1); x.self.set(key, (x.self.get(key) || 0) + (dt.get(n.id) || 0) / 1000); }
        }
        report.profile[scene] = Object.fromEntries(pages.map(x => [x.name, Object.fromEntries([...x.self].map(([k, v]) => [k, r3(v / x.frames)]).filter(e => e[1] >= 0.002).sort((a, b) => b[1] - a[1]))]));
      }
    }
    save();
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
