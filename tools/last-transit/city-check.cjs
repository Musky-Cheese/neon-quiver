// Test the actual game from the current checkout in an ephemeral tab. Only public NQ hooks.
const { chromium } = require('../fal_assets/node_modules/playwright'),
  fs = require('node:fs'),
  path = require('node:path');
const root = process.cwd(),
  out = 'build/transit/city/',
  gpu = process.argv[2] || 'webgpu';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-precise-memory-info'] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message.slice(0, 330));
    });
    p.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text().slice(0, 250));
        console.log(errors.at(-1));
      }
    });
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url()),
        f = path.resolve(root, '.' + u.pathname);
      if (u.hostname !== 'localhost' || !f.startsWith(root + path.sep) || !fs.existsSync(f)) return r.abort();
      return r.fulfill({ path: f });
    });
    await p.addInitScript(() => {
      window.__NQ_CAPTURE = window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({ v: 2, quality: 2, res: 100, look: 'photo' });
      let s = 155;
      Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    });
    const start = Date.now();
    await p.goto('http://localhost/index.html?gpu=' + gpu);
    await p.waitForFunction(() => window.NQ_READY && window.NQ_MZ_READY, null, { timeout: 180000 });
    const cdp = await p.context().newCDPSession(p);
    async function memory() {
      await cdp.send('HeapProfiler.collectGarbage');
      return {
        ...(await cdp.send('Runtime.getHeapUsage')),
        ...(await p.evaluate(() => ({ ...NQ.renderer.info.memory }))),
      };
    }
    const log = { browser: b.version(), readyMs: Date.now() - start, errors };
    log.scene = await p.evaluate(() => {
      const N = NQ;
      N.noLoop(true);
      N.play();
      N.clear();
      N.DBG.noVM = true;
      N.renderer.info.autoReset = false;
      Object.assign(N.GAME, { toSpawn: 0, intermission: true, interT: 1e6, time: 7 });
      const home = {
        x: -19.41,
        z: 7.86,
        yaw: Math.atan2(1.59, -4.14),
        pitch: -0.062,
        y: 0,
        roll: 0,
        vmIn: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
      };
      N.pose(home);
      N.run(10);
      N.pose(home);
      const cars = N.scene.getObjectByName('meshy-cars'),
        i = cars.userData.wrecks.findIndex((a) => a.x === -21 && a.z === 12);
      const spot = cars.userData.wrecks[i];
      if (spot?.kind !== 'van') throw Error('Unexpected plaza layout');
      const { device, gl } = N.renderer.backend;
      const pixel = new Uint8Array(4);
      const sync = () =>
        device ? device.queue.onSubmittedWorkDone() : gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const shape = () =>
        JSON.stringify([N.WORLD.boxes, N.WORLD.circles, N.WORLD.navBlocks, N.WORLD.carSpots, Array.from(N.NAV.walk)]);
      const before = shape();
      window.cityTest = {
        N,
        cars,
        i,
        spot,
        sync,
        check: () => before === shape(),
        draw: async (n) => {
          for (let j = 0; j < n; j++) N.renderOnce();
          await sync();
        },
      };
      return {
        home,
        spot,
        api: N.backend(),
        adapter: device
          ? [device.adapterInfo.vendor, device.adapterInfo.architecture]
          : gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        quality: N.SETTINGS.quality,
        cars: cars.userData.wrecks.length,
      };
    });
    console.log(log.scene);
    await p.evaluate(() => cityTest.draw(12));
    await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && NQ.PR.state === 'ready', null, { timeout: 45000 });
    await p.evaluate(() => cityTest.draw(36));
    log.beforeMemory = await memory();
    log.load = await p.evaluate(async () => {
      const { N, cars, spot, i } = cityTest;
      const { mountPlaza } = await import('./assets/last-transit/plaza.js');
      const start = performance.now(),
        handle = await mountPlaza(N),
        { lib, mesh } = handle;
      const loadMs = performance.now() - start;
      if ((await mountPlaza(N)) !== handle) throw Error('Duplicate installation');
      cityTest.handle = handle;
      for (const [dist, level] of [
        [5, 0],
        [26, 1],
        [80, 2],
        [5, 0],
      ]) {
        handle.update([spot.x + dist, 1, spot.z]);
        if (mesh.geometry.index.count / 3 !== lib.manifest.assets[0].levels[level].triangles)
          throw Error('Incorrect van LOD');
      }
      mesh.visible = false;
      cars.setVisibleAt(i, true);
      cityTest.swap = (enable) => {
        cars.setVisibleAt(i, !enable);
        mesh.visible = enable;
      };
      return { loadMs, modelBytes: lib.manifest.assets[0].bytes, atlasBytes: lib.manifest.atlas.bytes };
    });
    log.timing = [];
    for (let look of ['photo', 'neon']) {
      await p.evaluate(async (look) => {
        const N = NQ;
        N.SETTINGS.look = look;
        N.setTheme(look);
        await cityTest.draw(12);
      }, look);
      for (let upgraded of [false, true]) {
        const jpg = await p.evaluate(async (upgraded) => {
          cityTest.swap(upgraded);
          await cityTest.draw(16);
          NQ.renderOnce();
          return document.getElementById('gl').toDataURL('image/jpeg', 0.95).split(',')[1];
        }, upgraded);
        fs.writeFileSync(
          out + gpu + '-' + look + '-' + (upgraded ? 'after' : 'before') + '.jpg',
          Buffer.from(jpg, 'base64')
        );
      }
      if (look === 'photo') log.afterMemory = await memory();
      const runs = await p.evaluate(async () => {
        const rows = [],
          { swap, draw, N } = cityTest;
        for (let k = 0; k < 40; k++) {
          const upgraded = [0, 1, 1, 0][k % 4];
          swap(upgraded);
          await draw(3);
          N.renderer.info.reset();
          const start = performance.now();
          await draw(8);
          const { drawCalls, triangles } = N.renderer.info.render;
          rows.push({
            upgraded,
            msPerFrame: (performance.now() - start) / 8,
            drawCalls: drawCalls / 8,
            triangles: triangles / 8,
          });
        }
        return rows;
      });
      log.timing.push({ look, runs });
      console.log(look, runs.slice(-2));
    }
    log.worldUnchanged = await p.evaluate(async () => {
      const { handle, cars, i } = cityTest;
      await handle.dispose();
      return cityTest.check() && cars.getVisibleAt(i) && !handle.mesh.parent;
    });
    fs.writeFileSync(out + gpu + '.json', JSON.stringify(log, null, 2));
    console.log(log.readyMs, log.load, log.worldUnchanged, log.errors.length);
    if (!log.worldUnchanged || log.errors.length) throw Error('City regression');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
