// Is a build pixel-identical to another, and what does its frame cost on the CPU?
// Deterministic captures (seeded random, a fixed clock, fixed cadence phases) read straight back from the GPU, a CPU
// profile, a live-heap sample. Run it against two checkouts, then compare the two output folders:
//   set NODE_PATH=tools/fal_assets/node_modules        (anywhere playwright is installed)
//   node test/zero-diff.cjs <game root> <out dir> [webgpu|webgl]
//   python test/zero-diff-compare.py <out A> <out B>            every frame, every byte
//   python test/zero-diff-sheet.py <out A> <out B> sheet.png "main" "branch" plaza.1 garden.1 ...
// env: H (height, default 360), Q (quality 1-3, default 2), VIEWS (regex over view names), FRAMES (full frames per view, default 4),
//      STRESS=1 (weather, Look, quality, resize, blast, horde and teleports in one page, every frame kept),
//      WALK=<n> (a walk through the streets, one frame per step), QUERY (extra URL parameters, e.g. occ=1 or fastdraw=0),
//      PROFILE=<frames> (CPU profile: self time per file and function; PSCENES=regex), BENCH=<frames>, HEAPSAMPLE=1,
//      CHROME (executable; default the installed Chrome), SOFT=1 (software rasteriser flags, for a machine without a GPU),
//      EVAL (js run after ready, N = NQ; its return value lands in meta.json)
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const [rootArg, dest, api = 'webgpu'] = process.argv.slice(2);
if (!rootArg || !dest) { console.error('usage: node test/zero-diff.cjs <game root> <out dir> [webgpu|webgl]'); process.exit(2); }
const root = path.resolve(rootArg), out = path.resolve(dest);
fs.mkdirSync(out, { recursive: true });
// [x, z, yaw, pitch, y]
const VIEWS = {
  plaza: [0, 26, 0, -.04], market: [80, 1, -1.61, 0], garden: [0, 196, 0, -.025],
  plazaE: [0, 26, 1.57, 0], plazaS: [0, 26, 3.14, -.1], plazaUp: [0, 26, 0.8, .45],
  street1: [40, 40, 0.7, 0], street2: [-60, 20, 2.2, -.05], street3: [120, -80, -2.4, 0], street4: [-140, -120, 0.3, .1],
  far1: [200, 150, -0.8, 0], far2: [-220, 60, 1.2, 0], far3: [30, -230, 3.0, 0], far4: [10, 300, 0.2, -.05],
};
const SPOT = { near: '[(i%9-4)*1.62,7+Math.floor(i/9)*2.21]', deep: '[(i%6-2.5)*1.9,22-Math.floor(i/6)*9]' };
const horde = f => `for(let i=0;i<36;i++){const [x,z]=${f};N.spawnZombie(i%4?'walker':'runner',x,z,5);}N.run(90);N.PLAYER.hp=N.PLAYER.maxHp;N.PLAYER.dead=false;N.pose(home);`;
(async () => {
  const soft = process.env.SOFT ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : [];
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc', ...soft] });
  try {
    const errors = [], height = +(process.env.H || 360), width = Math.round(height * 16 / 9);
    const p = await b.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(0);
    p.on('pageerror', e => { errors.push(e.message); console.error('PAGEERR', e.stack?.slice(0, 600)); });
    p.on('console', m => { if (m.type() === 'error') { errors.push(m.text().slice(0, 300)); console.error('CON', errors.at(-1)); } });
    await p.route('**/*', r => {
      const u = new URL(r.request().url()), fn = path.resolve(root, '.' + u.pathname);
      if (u.hostname !== 'localhost' || !fn.startsWith(root + path.sep) || !fs.existsSync(fn)) return r.abort();
      return r.fulfill({ path: fn });
    });
    await p.addInitScript(({ q }) => {
      window.__NQ_CAPTURE = window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({ v: 2, quality: q, res: 100 });
      let s = 155, u = 977; const next = v => (Math.imul(v, 1664525) + 1013904223) >>> 0;
      window.__rnd = 0; window.__seed = v => { s = v; };
      Math.random = () => { if (new Error().stack.includes('generateUUID')) return (u = next(u)) / 4294967296; window.__rnd++; return (s = next(s)) / 4294967296; };
    }, { q: +(process.env.Q || 2) });
    let hcdp = null;
    if (process.env.HEAPSAMPLE) { hcdp = await p.context().newCDPSession(p); await hcdp.send('HeapProfiler.enable'); await hcdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: false, includeObjectsCollectedByMinorGC: false }); }
    const t0 = Date.now();
    await p.goto('http://localhost/index.html?gpu=' + api + (process.env.QUERY ? '&' + process.env.QUERY : ''));
    await p.waitForFunction(() => window.NQ_READY || document.querySelector('#sysErr:not([hidden]),#nogl:not([hidden])'), null, { timeout: 0, polling: 500 });
    if (!await p.evaluate(() => window.NQ_READY)) throw Error(await p.locator('#sysErr:visible,#nogl:visible').first().innerText());
    const readyMs = Date.now() - t0;
    await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && window.NQ_MZ_READY, null, { timeout: 0, polling: 500 });
    await p.waitForTimeout(2000);
    console.log('ready', readyMs, 'ms; assets after', Date.now() - t0);
    const meta = await p.evaluate(() => {
      const N = NQ, { device, gl } = N.renderer.backend;
      N.noLoop(true); N.play(); N.renderer.setAnimationLoop(null);   // frames are drawn by hand from here on
      let clock = performance.now(); const draw = N.renderOnce, now = performance.now.bind(performance); window.__now = now;
      performance.now = () => clock; N.renderOnce = (ms = 1000 / 60) => { clock += ms; draw(); };
      const tick0 = N.R3.tick;
      { N.clear(); const z = N.spawnZombie('walker', 0, 0, 5); N.run(1); N.run((720 - z._ps % 720) % 720); N.clear(); }
      window.resetScene = ([x, z, yaw, pitch = 0, y = 0], dry) => {
        __seed(155); N.clear(); Object.assign(N.GAME, { toSpawn: 0, intermission: true, interT: 1e6, time: 7 });
        Object.assign(N.WX, dry ? { state: 'dry', forced: 'dry', precip: 0, snow: 0, wet: .2, cover: 0, flash: 0, wind: .15, storm: 0 }
          : { state: 'rain', forced: 'rain', precip: .6, snow: 0, wet: 1, cover: 0, flash: 0 });
        window.home = { x, z, yaw, pitch, y, roll: 0, vmIn: 1, vx: 0, vy: 0, vz: 0, grounded: true };
        // park far outside the map until the frame counter is on a fixed phase, so every cadence (shadows, mirror) restarts
        // identically when the camera jumps to the view
        N.pose({ ...home, x: 5000, z: 5000 }); do N.renderOnce(); while (N.R3.tick % 12 !== 11);   // (callers set R3.prime = 'cube' around this)
        N.pose(home); N.run(10); N.pose(home);
      };
      // The frame as the GPU holds it: the canvas texture copied to a buffer in the same task that drew it (before the browser
      // presents it), read back as bytes. No PNG encoder or colour management in between, and it works on a software adapter.
      const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
      window.snap = async () => {
        const B = N.renderer.backend, dev = B.device;
        if (!dev) { const gl = B.gl, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), out = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
          for (let y = 0; y < H; y++) out.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); return { w: W, h: H, b64: b64(out) }; }
        const tex = B.context.getCurrentTexture(), W = tex.width, H = tex.height, bpr = Math.ceil(W * 4 / 256) * 256;
        const buf = dev.createBuffer({ size: bpr * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), enc = dev.createCommandEncoder();
        enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: bpr, rowsPerImage: H }, [W, H]); dev.queue.submit([enc.finish()]);
        await buf.mapAsync(GPUMapMode.READ);
        const src = new Uint8Array(buf.getMappedRange()), out = new Uint8Array(W * H * 4), bgr = tex.format.startsWith('bgra');
        for (let y = 0; y < H; y++) out.set(src.subarray(y * bpr, y * bpr + W * 4), y * W * 4);
        if (bgr) for (let i = 0; i < out.length; i += 4) { const t = out[i]; out[i] = out[i + 2]; out[i + 2] = t; }
        buf.unmap(); buf.destroy(); return { w: W, h: H, b64: b64(out) };
      };
      return { api: N.backend(), device: device ? [device.adapterInfo.vendor, device.adapterInfo.architecture] : gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        tick: [tick0, N.R3.tick], quality: N.SETTINGS.quality, look: N.SETTINGS.look, programs: N.renderer.info.memory.programs,
        geometries: N.renderer.info.memory.geometries, textures: N.renderer.info.memory.textures };
    });
    Object.assign(meta, { browser: b.version(), width, height, readyMs, errors });
    if (hcdp) {
      await p.evaluate(() => { if (window.gc) { gc(); gc(); } });
      const { profile } = await hcdp.send('HeapProfiler.getSamplingProfile');
      const byFn = new Map(), byFile = new Map(); let total = 0;
      const walk = (nd, stack) => { const cf = nd.callFrame, file = cf.url ? cf.url.split('/').pop().split('?')[0] : '(native)', key = (cf.functionName || '(anon)') + ' ' + file + ':' + cf.lineNumber;
        if (nd.selfSize) { total += nd.selfSize; byFn.set(key, (byFn.get(key) || 0) + nd.selfSize); byFile.set(file, (byFile.get(file) || 0) + nd.selfSize); }
        for (const c of nd.children || []) walk(c, stack); };
      walk(profile.head);
      const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, +(v / 1048576).toFixed(1)]);
      meta.heapSample = { totalMB: +(total / 1048576).toFixed(1), byFile: top(byFile, 12), byFn: top(byFn, 40) };
      console.log('heapSample', JSON.stringify(meta.heapSample));
    }
    if (process.env.EVAL) meta.eval = await p.evaluate(src => new (Object.getPrototypeOf(async function () { }).constructor)('N', src)(NQ), process.env.EVAL);
    console.log(JSON.stringify(meta));
    if (meta.api !== (api === 'webgl' ? 'webgl2' : 'webgpu')) throw Error('Backend mismatch');
    const only = process.env.VIEWS ? new RegExp(process.env.VIEWS) : /./, stats = {};
    const REAL = +(process.env.FRAMES || 4);
    const save = (name, img) => fs.writeFileSync(path.join(out, name + '.' + img.w + 'x' + img.h + '.rgba'), Buffer.from(img.b64, 'base64'));
    const shot = async (name, coords, dry, setup) => {
      if (!only.test(name)) return;
      const t = Date.now();
      const r = await p.evaluate(async ({ coords, dry, setup, REAL }) => {
        const N = NQ, sync = () => N.renderer.backend.device ? N.renderer.backend.device.queue.onSubmittedWorkDone() : N.renderer.backend.gl.finish();
        // fast-forward: every per-frame update runs (light fades, cadences, env cube), but the mirror and the main
        // pipeline are not drawn; then REAL frames are drawn in full, the camera turning a little between them
        N.R3.prime = 'cube';
        resetScene(coords, dry); if (setup) new Function('N', setup)(N);
        for (let i = 0; i < 24; i++) N.renderOnce(100);
        N.R3.prime = null;
        const R = N.renderer.info, imgs = []; let calls = 0, tris = 0;
        for (let i = 0; i < REAL; i++) {
          N.pose({ yaw: home.yaw + i * 0.011, pitch: home.pitch + i * 0.004 });
          const c0 = R.render.drawCalls, t0 = R.render.triangles; N.renderOnce(); calls += R.render.drawCalls - c0; tris += R.render.triangles - t0;
          imgs.push(await snap()); await sync();
        }
        return { imgs, calls: calls / REAL, tris: tris / REAL, stat: N.FASTDRAW ? { fast: N.FASTDRAW.fast, full: N.FASTDRAW.full, lead: N.FASTDRAW.lead, bump: N.FASTDRAW.bump, groups: N.FASTDRAW.groups } : null };
      }, { coords, dry, setup, REAL });
      r.imgs.forEach((img, i) => save(name + '.' + i, img));
      stats[name] = { calls: r.calls, tris: r.tris, stat: r.stat };
      console.log(name, JSON.stringify(stats[name]), (Date.now() - t) + ' ms');
    };
    for (const [name, c] of Object.entries(VIEWS)) await shot(name, c, false);
    for (const [name, c] of Object.entries(VIEWS)) if (/^(plaza|market|garden|street1)$/.test(name)) await shot(name + '-dry', c, true);
    for (const [k, f] of Object.entries(SPOT)) for (const dry of [false, true]) await shot('horde-' + k + (dry ? '-dry' : ''), [0, 30, 0, 0], dry, horde(f));
    meta.views = stats;
    if (process.env.STRESS) {
      // one page, many state changes: every kind of thing a skipped refresh could miss (texture swaps, new render targets,
      // rebuilt post chains, new lights, a resize), two or three full frames after each, every frame kept
      let idx = 0; const sshot = async (tag, n = 2) => {
        const imgs = await p.evaluate(async n => { const N = NQ, o = [], sync = () => N.renderer.backend.device ? N.renderer.backend.device.queue.onSubmittedWorkDone() : N.renderer.backend.gl.finish();
          for (let i = 0; i < n; i++) { N.PLAYER.hp = N.PLAYER.maxHp; N.run(1); N.pose(home); N.renderOnce(); o.push(await snap()); await sync(); } return o; }, n);
        imgs.forEach((img, i) => save('stress-' + String(idx).padStart(2, '0') + '-' + tag + '.' + i, img)); idx++;
        console.log('stress', tag);
      };
      const act = src => p.evaluate(src => new Function('N', src)(NQ), src);
      await p.evaluate(c => { NQ.R3.prime = 'cube'; resetScene(c, false); for (let i = 0; i < 24; i++) NQ.renderOnce(100); NQ.R3.prime = null; }, VIEWS.plaza);
      await sshot('start', 3);
      await act("Object.assign(N.WX, { state: 'dry', forced: 'dry', precip: 0, snow: 0, wet: .2, cover: 0, flash: 0, wind: .15, storm: 0 })"); await sshot('dry', 3);
      await act("Object.assign(N.WX, { state: 'rain', forced: 'rain', precip: .6, snow: 0, wet: 1, cover: 0, flash: 0 })"); await sshot('rain', 3);
      await act("N.setTheme('neon')"); await sshot('neon', 4);
      await act("N.setTheme('blackout')"); await sshot('blackout', 3);
      await act("N.setTheme('noir')"); await sshot('noir', 3);
      await act("N.SETTINGS.quality = 1"); await sshot('q1', 3);
      await act("N.SETTINGS.quality = 3"); await sshot('q3', 4);
      await act("N.SETTINGS.quality = 2"); await sshot('q2', 3);
      await p.setViewportSize({ width: 400, height: 224 }); await p.waitForTimeout(300); await sshot('small', 3);
      await p.setViewportSize({ width, height }); await p.waitForTimeout(300); await sshot('size-back', 3);
      await act("N.explode(home.x + 1, 1, home.z - 9, 6, false); N.flashLight(home.x - 2, 2, home.z - 6, [1, .5, .2], 14, .6)"); await sshot('blast', 4);
      await act("for (let i = 0; i < 12; i++) N.spawnZombie(i % 4 ? 'walker' : 'runner', home.x + (i % 6 - 2.5) * 1.7, home.z - 8 - Math.floor(i / 6) * 3, 5)"); await sshot('horde', 3);
      await act("Object.assign(home, { x: 80, z: 1, yaw: -1.61 })"); await sshot('market', 3);
      await act("Object.assign(home, { x: 0, z: 196, yaw: 0 })"); await sshot('garden', 3);
      await act("Object.assign(home, { x: 0, z: 26, yaw: 2.2 })"); await sshot('plaza-back', 3);
    }
    if (process.env.WALK) {
      // a walk and look-around through the streets, one full frame per step with no settling: what the game does as you move
      const n = +process.env.WALK;
      const pts = [[0, 26, 0], [0, 10, .4], [12, -4, 1.2], [30, -6, 1.57], [52, -4, 1.9], [74, 0, -1.4], [80, 14, -.6], [78, 34, .2], [60, 44, 1.3], [38, 46, 1.57], [18, 44, 2.2], [0, 52, 3.1],
        [-14, 70, 2.6], [-22, 96, 3.14], [-16, 124, -2.6], [0, 150, 3.14], [4, 176, 2.8], [0, 196, 0], [-30, 30, 1.0], [-60, 20, 2.2], [-96, 8, 1.57], [-120, -30, .6], [-140, -80, 0], [-140, -120, .3],
        [-90, -130, -1.57], [-40, -110, -1.2], [10, -90, -.4], [60, -100, -1.9], [120, -80, -2.4], [150, -20, 3.0], [170, 60, 2.4], [200, 150, -.8]];
      await p.evaluate(c => { NQ.R3.prime = 'cube'; resetScene(c, false); for (let i = 0; i < 24; i++) NQ.renderOnce(100); NQ.R3.prime = null; }, VIEWS.plaza);
      const walk = {};
      for (let i = 0; i < n; i++) {
        const f = i / Math.max(1, n - 1) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), t = f - k, A = pts[k], B = pts[k + 1];
        const pose = { x: A[0] + (B[0] - A[0]) * t, z: A[1] + (B[1] - A[1]) * t, yaw: A[2] + (B[2] - A[2]) * t + .5 * Math.sin(i * 1.7), pitch: .12 * Math.sin(i * .9) };
        const r = await p.evaluate(async pose => { const N = NQ; Object.assign(home, pose); N.pose(home); N.run(1); N.pose(home); const R = N.renderer.info, c0 = R.render.drawCalls, t0 = R.render.triangles; N.renderOnce();
          const img = await snap(), res = { img, calls: R.render.drawCalls - c0, tris: R.render.triangles - t0, occ: N.OCC && N.OCC.on ? { tests: N.OCC.tests, hidden: N.OCC.hidden } : null };
          await (N.renderer.backend.device ? N.renderer.backend.device.queue.onSubmittedWorkDone() : N.renderer.backend.gl.finish()); return res; }, pose);
        save('walk-' + String(i).padStart(2, '0') + '.0', r.img); delete r.img; walk[i] = { pose, ...r };
        console.log('walk', i, JSON.stringify(r));
      }
      meta.walk = walk;
    }
    if (process.env.BENCH) {
      // CPU cost of a frame (game step + render submission) with the rasteriser idle between frames: median, mean and best of n
      const n = +process.env.BENCH, bench = {};
      const SC = { horde: [[0, 30, 0, 0], horde(SPOT.near)], plaza: [VIEWS.plaza, ''], market: [VIEWS.market, ''], garden: [VIEWS.garden, ''], street2: [VIEWS.street2, ''] };
      for (const [scene, [coords, setup]] of Object.entries(SC)) {
        if (process.env.BSCENES && !new RegExp(process.env.BSCENES).test(scene)) continue;
        bench[scene] = await p.evaluate(async ({ coords, setup, n }) => {
          const N = NQ, sync = () => N.renderer.backend.device ? N.renderer.backend.device.queue.onSubmittedWorkDone() : N.renderer.backend.gl.finish();
          N.R3.prime = 'cube'; resetScene(coords, false); if (setup) new Function('N', setup)(N); for (let i = 0; i < 24; i++) N.renderOnce(100); N.R3.prime = null;
          for (let i = 0; i < 4; i++) { N.renderOnce(); await sync(); }
          const ts = [], R = N.renderer.info; let calls = 0;
          for (let i = 0; i < n; i++) {
            if (window.gc && i % 8 === 0) gc();
            N.PLAYER.hp = N.PLAYER.maxHp; N.pose({ ...home, yaw: home.yaw + 0.02 * Math.sin(i / 5) });
            const c0 = R.render.drawCalls, t = __now(); N.run(1); N.renderOnce(); ts.push(__now() - t); calls += R.render.drawCalls - c0; await sync();
          }
          ts.sort((a, b) => a - b);
          return { n, median: +ts[n >> 1].toFixed(3), mean: +(ts.reduce((a, b) => a + b, 0) / n).toFixed(3), best: +ts[0].toFixed(3), p90: +ts[Math.floor(n * .9)].toFixed(3), calls: calls / n, fd: N.FASTDRAW ? { fast: N.FASTDRAW.fast, full: N.FASTDRAW.full, lead: N.FASTDRAW.lead, bump: N.FASTDRAW.bump } : null };
        }, { coords, setup, n });
        console.log('bench', scene, JSON.stringify(bench[scene]));
      }
      meta.bench = bench;
    }
    if (process.env.PROFILE) {
      const n = +process.env.PROFILE, cdp = await p.context().newCDPSession(p);
      const prof = {};
      for (const [scene, coords, setup] of [['horde', [0, 30, 0, 0], horde(SPOT.near)], ['plaza', VIEWS.plaza, ''], ['garden', VIEWS.garden, '']]) {
        if (process.env.PSCENES && !new RegExp(process.env.PSCENES).test(scene)) continue;
        await p.evaluate(async ({ coords, setup }) => { NQ.R3.prime = 'cube'; resetScene(coords, false); if (setup) new Function('N', setup)(NQ); for (let i = 0; i < 24; i++) NQ.renderOnce(100); NQ.R3.prime = null; for (let i = 0; i < 3; i++) { NQ.renderOnce(); await NQ.renderer.backend.device.queue.onSubmittedWorkDone(); } if (window.gc) gc(); }, { coords, setup });
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); await cdp.send('Profiler.start');
        // the software rasteriser is given time to finish each frame before the next is timed, so it never competes with the JS thread
        const wall = await p.evaluate(async n => { let w = 0; for (let i = 0; i < n; i++) { const t = __now(); NQ.PLAYER.hp = NQ.PLAYER.maxHp; NQ.run(1); NQ.pose(home); NQ.renderOnce(); w += __now() - t; await NQ.renderer.backend.device.queue.onSubmittedWorkDone(); } return w / n; }, n);
        const { profile } = await cdp.send('Profiler.stop');
        const dt = profile.timeDeltas, self = new Map(); let k = 0;
        for (const id of profile.samples) self.set(id, (self.get(id) || 0) + dt[k++]);
        const byFn = new Map(), byFile = new Map();
        for (const nd of profile.nodes) {
          const us = self.get(nd.id) || 0; if (!us) continue; const cf = nd.callFrame, file = cf.url ? cf.url.split('/').pop().split('?')[0] : '(native)';
          const key = (cf.functionName || '(anon)') + ' ' + file + ':' + cf.lineNumber;
          byFn.set(key, (byFn.get(key) || 0) + us); const fk = cf.functionName === '(idle)' ? '(idle)' : cf.functionName === '(garbage collector)' ? '(gc)' : file; byFile.set(fk, (byFile.get(fk) || 0) + us);
        }
        const ms = m => Object.fromEntries([...m].sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k2, v]) => [k2, +(v / 1000 / n).toFixed(4)]));
        prof[scene] = { frames: n, wallMsPerFrame: +wall.toFixed(3), byFile: ms(byFile), byFn: ms(byFn) };
        console.log(scene, 'wall ms/frame', wall.toFixed(2), JSON.stringify(prof[scene].byFile));
      }
      meta.profile = prof;
    }
    meta.heap = await p.evaluate(async () => { if (window.gc) { gc(); gc(); } const m = performance.memory; let ua = null; try { ua = (await performance.measureUserAgentSpecificMemory()).bytes; } catch (e) { } return { usedJSHeap: m.usedJSHeapSize, uaBytes: ua }; });
    fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta, null, 1));
    console.log('heap', JSON.stringify(meta.heap), 'errors', errors.length);
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
