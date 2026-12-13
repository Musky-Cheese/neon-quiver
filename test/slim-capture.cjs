// Fixed-camera captures, a request log split at NQ_READY and a shader-program count through a play session.
// The same script runs against any checkout, so two builds (or two loads of one build) are captured the same way.
//   set NODE_PATH=tools/fal_assets/node_modules
//   node test/slim-capture.cjs <game root> <out dir> [webgpu|webgl]
// env: Q (quality 1-3, default 2), H (height, default 1080), CLOSE=1 adds close-ups of every street prop, plant,
// tree and breed in dry weather (ONLY=<regex> keeps the matching ones), HORDE=1 adds four views of a 36-actor horde (HORDE=bones also with the rigs' bones shown),
// MIRROR=26,40,60 captures a row of infected at those distances with and without their reflection,
// PLAY=0 skips the play session, KNOBS='{"mirrorRigs":25}' sets renderer knobs (NQ.R3) for every shot, FAR_CHUNK=168 the far skyline's chunk size,
// DELAY=<regex>@<ms> holds back matching files, to show what a different model arrival order alone does to the captures.
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const [rootArg, dest, api = 'webgpu'] = process.argv.slice(2);
const root = path.resolve(rootArg), out = path.resolve(dest);
fs.mkdirSync(out, { recursive: true });
const SHOTS = { plaza: [0, 26, 0, -.04], market: [80, 1, -1.61, 0], garden: [0, 196, 0, -.025] };
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const errors = [], height = +(process.env.H || 1080), width = Math.round(height * 16 / 9);
    const p = await b.newPage({ viewport: { width, height } });
    p.on('pageerror', e => { errors.push(e.message); console.error(e.stack?.slice(0, 400)); });
    p.on('console', m => { if (m.type() === 'error' || /Using original street|failed to load/.test(m.text())) { errors.push(m.text().slice(0, 300)); console.error(errors.at(-1)); } });
    const sizes = {}, delay = process.env.DELAY ? [new RegExp(process.env.DELAY.split('@')[0]), +process.env.DELAY.split('@')[1]] : null;
    await p.route('**/*', r => {
      const u = new URL(r.request().url()), fn = path.resolve(root, '.' + u.pathname);
      if (u.hostname !== 'localhost' || !fn.startsWith(root + path.sep) || !fs.existsSync(fn)) return r.abort();
      sizes[u.pathname] = fs.statSync(fn).size;
      if (delay && delay[0].test(u.pathname)) return setTimeout(() => r.fulfill({ path: fn }), delay[1]);
      return r.fulfill({ path: fn });
    });
    await p.addInitScript(({ q, look }) => {
      window.__NQ_CAPTURE = window.__NQ_CAPTURE_DPR = 1;
      let ready; Object.defineProperty(window, 'NQ_READY', { get: () => ready, set: v => { ready = v; window.__readyAt = performance.now(); window.__rndAtReady = window.__rnd; } });
      localStorage.nq_settings = JSON.stringify({ v: 2, quality: q, res: 100, look });
      // A seeded Math.random. three.js names every object it creates with four draws from it, so a build that makes a
      // different number of buffers would leave the game's own sequence somewhere else from the first frame on: those
      // calls get a sequence of their own.
      let s = 155, u = 977; const next = v => (Math.imul(v, 1664525) + 1013904223) >>> 0;
      window.__rnd = 0; window.__seed = v => { s = v; };
      Math.random = () => { if (new Error().stack.includes('generateUUID')) return (u = next(u)) / 4294967296; window.__rnd++; return (s = next(s)) / 4294967296; };
    }, { look: process.env.LOOK || undefined, q: +(process.env.Q || 2) });
    const t0 = Date.now();
    await p.goto('http://localhost/index.html?gpu=' + api + (process.env.FAR_CHUNK ? '&farchunk=' + +process.env.FAR_CHUNK : ''));
    await p.waitForFunction(() => window.NQ_READY || document.querySelector('#sysErr:not([hidden]),#nogl:not([hidden])'), null, { timeout: 480000 });
    if (!await p.evaluate(() => window.NQ_READY)) throw Error(await p.locator('#sysErr:visible,#nogl:visible').first().innerText());
    const readyMs = Date.now() - t0;
    await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && window.NQ_MZ_READY, null, { timeout: 240000 });
    await p.waitForTimeout(3000);   // sounds and late fonts
    const net = await p.evaluate(() => ({ readyAt: window.__readyAt, res: performance.getEntriesByType('resource').map(e => [new URL(e.name).pathname, e.startTime]) }));
    const reqs = net.res.map(([n, t]) => ({ path: n, bytes: sizes[n] || 0, beforeReady: t < net.readyAt }));
    reqs.push({ path: '/index.html', bytes: sizes['/index.html'] || 0, beforeReady: true });
    const sum = f => reqs.filter(f).reduce((s, r) => s + r.bytes, 0);
    const meta = await p.evaluate(() => {
      const N = NQ, { device, gl } = N.renderer.backend;
      N.noLoop(true); N.play();
      // Shadow, mirror and sky-cube refreshes run on frame-count cadences, and the title screen has drawn a different
      // number of frames on every load: start every run on the same phase of all of them.
      // Light fades run on the wall clock: give them one 60 Hz tick per rendered frame instead, however busy the machine is.
      let clock = performance.now(); const draw = N.renderOnce; performance.now = () => clock; N.renderOnce = (ms = 1000 / 60) => { clock += ms; draw(); };
      const tick0 = N.R3.tick; while (N.R3.tick % 720) N.renderOnce();
      // The infected's animation rates follow a step counter that has run since the title screen: start it on a fixed phase too.
      { N.clear(); const z = N.spawnZombie('walker', 0, 0, 5); N.run(1); N.run((720 - z._ps % 720) % 720); N.clear(); }
      window.resetScene = ([x, z, yaw, pitch = 0, y = 0], dry) => {
        // every shot starts the game's random sequence from the same place
        __seed(155); N.clear(); Object.assign(N.GAME, { toSpawn: 0, intermission: true, interT: 1e6, time: 7 });
        Object.assign(N.WX, dry ? { state: 'dry', forced: 'dry', precip: 0, snow: 0, wet: .2, cover: 0, flash: 0, wind: .15, storm: 0 }
          : { state: 'rain', forced: 'rain', precip: .6, snow: 0, wet: 1, cover: 0, flash: 0 });
        window.home = { x, z, yaw, pitch, y, roll: 0, vmIn: 1, vx: 0, vy: 0, vz: 0, grounded: true };
        N.pose(home); N.run(10); N.pose(home);
      };
      window.snap = () => document.querySelector('#gl').toDataURL('image/png').split(',')[1];
      return { api: N.backend(), device: device ? [device.adapterInfo.vendor, device.adapterInfo.architecture] : gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        random: [window.__rndAtReady, window.__rnd], tick: [tick0, N.R3.tick], warm: N.R3.warm, quality: N.SETTINGS.quality, look: N.SETTINGS.look, programs: N.renderer.info.memory.programs,
        geometries: N.renderer.info.memory.geometries, textures: N.renderer.info.memory.textures, mz: Object.keys(N.MZ) };
    });
    Object.assign(meta, { browser: b.version(), width, height, readyMs, errors,
      bytesBeforeReady: sum(r => r.beforeReady), bytesAfterReady: sum(r => !r.beforeReady), bytesTotal: sum(() => true),
      modelBytes: sum(r => r.path.startsWith('/models/')), requests: reqs });
    console.log({ ...meta, requests: reqs.length });
    if (meta.api !== (api === 'webgl' ? 'webgl2' : 'webgpu')) throw Error('Backend mismatch');
    const knobs = process.env.KNOBS ? JSON.parse(process.env.KNOBS) : null;   // renderer knobs (NQ.R3) to set for every shot
    const shot = async (name, coords, dry, setup) => {
      const img = await p.evaluate(({ coords, dry, setup, knobs }) => {
        resetScene(coords, dry); if (setup) new Function('N', setup)(NQ); if (knobs) Object.assign(NQ.R3, knobs);
        for (let i = 0; i < 24; i++) NQ.renderOnce(100);   // long ticks first: the lights of the last view finish fading out, this one's finish fading in
        for (let i = 0; i < 12; i++) NQ.renderOnce(); return snap();
      }, { coords, dry, setup, knobs });
      fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(img, 'base64'));
    };
    for (const [name, c] of Object.entries(SHOTS)) await shot(name, c, false);
    if (process.env.CLOSE) {
      // every street prop from four sides at 3.5 m, then at its two far meshes; plants, a tree, parked cars, and each breed
      const targets = await p.evaluate(() => {
        const out = [], m = new NQ.THREE.Matrix4();
        for (const o of NQ.scene.children) if (o.isBatchedMesh && /^(street-asset-|meshy-)/.test(o.name)) for (const id of o.name === 'meshy-cars' ? [0, o.instanceCount - 1] : [0]) { o.getMatrixAt(id, m); out.push([o.name.replace(/^street-asset-|^meshy-/, '') + (id ? '2' : ''), m.elements[12], m.elements[13], m.elements[14]]); }
        return out.sort((a, b) => a[0] < b[0] ? -1 : 1);   // by name: scene order follows whichever model finished loading first
      });
      const only = process.env.ONLY ? new RegExp(process.env.ONLY) : /./;
      for (const [name, x, y, z] of targets) if (only.test(name)) {
        for (const [tag, d, a] of [['n', 3.5, 0], ['e', 3.5, 1.57], ['s', 3.5, 3.14], ['w', 3.5, 4.71], ['mid', 18, 0.6], ['far', 42, 0.6]])
          await shot('close-' + name + '-' + tag, [x + Math.sin(a) * d, z + Math.cos(a) * d, a, d < 5 ? -.12 : 0, y], true);
      }
      meta.closeTargets = targets;
      const line = meta.mz.map((t, i) => `{const z=N.spawnZombie('${t === 'alpha' ? 'walker' : t.replace(/_.*/, '')}',${(i - (meta.mz.length - 1) / 2) * 1.15},21.5,6);z.speed=0;z.yaw=Math.PI;z.outfit='${t}';}`).join('');
      if (only.test('breeds')) await shot('close-breeds', [0, 26, 0, -.06], true, line + 'N.run(2);N.pose(home);');
      if (only.test('breeds')) await shot('close-breeds-near', [0, 23.4, 0, -.1], true, line + 'N.run(2);N.pose(home);');
    }
    if (process.env.HORDE) {
      // the two 36-actor scenes of test/horde-ab.cjs from the plaza camera, in rain (the mirror is on) and dry, 90 steps after they spawn
      const SPOT = { near: '[(i%9-4)*1.62,7+Math.floor(i/9)*2.21]', deep: '[(i%6-2.5)*1.9,22-Math.floor(i/6)*9]' };
      const horde = f => `for(let i=0;i<36;i++){const [x,z]=${f};N.spawnZombie(i%4?'walker':'runner',x,z,5);}N.run(90);N.PLAYER.hp=N.PLAYER.maxHp;N.PLAYER.dead=false;N.pose(home);`;
      for (const [k, f] of Object.entries(SPOT)) for (const dry of [false, true])
        await shot('horde-' + k + (dry ? '-dry' : ''), [0, 30, 0, 0], dry, horde(f));
      if (process.env.HORDE === 'bones') {
        // Does hiding each rig's bone hierarchy (src/rig.js) move a pixel? The same four views in the same page load: as
        // shipped, with every bone visible again, and as shipped once more for the noise floor.
        for (const v of ['hidden', 'shown', 'hidden2']) {
          fs.mkdirSync(path.join(out, 'bones-' + v), { recursive: true });
          for (const [k, f] of Object.entries(SPOT)) for (const dry of [false, true])
            await shot('bones-' + v + '/horde-' + k + (dry ? '-dry' : ''), [0, 30, 0, 0], dry, horde(f) + (v === 'shown' ? 'N.scene.traverse(o=>{if(o.isBone)o.visible=true;});' : ''));
        }
      }
    }
    if (process.env.MIRROR) {
      // What an infected body's reflection in the wet street is worth at each distance: an unobstructed row of twelve,
      // captured with the mirror drawing them (twice, for the noise floor) and leaving them out, in one page load.
      for (const k of ['on', 'on2', 'off']) fs.mkdirSync(path.join(out, 'mirror-' + k), { recursive: true });
      for (const d of process.env.MIRROR.split(',').map(Number)) for (const k of ['on', 'on2', 'off'])
        await shot('mirror-' + k + '/d' + d, [0, 30, 0, 0], false, `for(let i=0;i<12;i++){const z=N.spawnZombie(i%4?'walker':'runner',(i-5.5)*1.3,${30 - d},5);z.speed=0;z.yaw=Math.PI;}N.run(2);N.pose(home);N.R3.mirrorRigs=${k === 'off' ? d - 3 : 100};`);
      await p.evaluate(() => { NQ.R3.mirrorRigs = 100; });
    }
    if (process.env.PLAY !== '0') {
      // a short fight in three districts with every breed, arrow type and a blast: the program count must not move
      meta.play = await p.evaluate(async () => {
        const N = NQ, R = N.renderer, log = [R.info.memory.programs], types = Object.keys(N.MZ);
        const sync = () => R.backend.device ? R.backend.device.queue.onSubmittedWorkDone() : R.backend.gl.finish();
        for (const [x, z, yaw] of [[0, 26, 0], [80, 1, -1.61], [0, 196, 0]]) {
          resetScene([x, z, yaw]); const fx = x - Math.sin(yaw), fz = z - Math.cos(yaw);
          types.forEach((t, i) => { N.spawnZombie(t === 'alpha' ? 'walker' : t.replace(/_.*/, ''), x - Math.sin(yaw) * (9 + i) + Math.cos(yaw) * (i % 5 - 2) * 1.6, z - Math.cos(yaw) * (9 + i) - Math.sin(yaw) * (i % 5 - 2) * 1.6, 6).outfit = t; });
          for (let i = 0; i < 150; i++) {
            N.PLAYER.hp = N.PLAYER.maxHp; N.pose({ x, z, yaw: yaw + .5 * Math.sin(i / 25) });
            if (i % 15 === 0) { const t = [0, 2, 3, 4, 6, 7, 8][(i / 15) % 7]; N.PLAYER.ammo[t] = 9; N.fire(t); }
            if (i === 60) N.explode(fx * 1 + (x - fx) * -8, 1, fz + (z - fz) * -8, 6);
            N.step(1 / 60); N.renderOnce();
            if (i % 30 === 29) { await sync(); log.push(R.info.memory.programs); }
          }
        }
        return { programs: log, flat: log.every(v => v === log[0]) };
      });
      console.log('play', meta.play);
    }
    fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta, null, 1));
    if (errors.length) process.exitCode = 1;
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
