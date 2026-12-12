const fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright');
// From the game root, run node test/compare.cjs capture webgpu 2.
// Set LOOK=neon to profile Full Neon. The default follows the game's initial Look.
// MOTION=1 records the three animated paths. QUICK=1 limits the static sweep.
const [tag, api = 'webgpu', q = '2'] = process.argv.slice(2),
  out = path.resolve('..', tag || 'capture');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'metrics.jsonl'), '');
const errors = [];
const note = (e) => {
  errors.push(String(e).slice(0, 800));
  console.error(errors.at(-1));
};
const spots = [
  ['plaza', 0, 26, 0, -0.055],
  ['cars', -16, 15, 2.05, -0.09],
  ['crossing', 7, 21, 0.55, -0.15],
  ['market', 96, 6, 1.57, -0.02],
  ['yard', 4, -83, 0.35, 0.04],
  ['garden', 0, 196, 0, -0.02],
  ['warrens', -107, 3, -1.22, 0.025],
  ['suburbs', 0, 110, 1.57, -0.02],
  ['docks', 196, -4, 1, 0],
  ['freight', 118, -100, 1.57, 0],
  ['metro', -113, -96, 0, 0],
  ['refinery', 168, 116, 1.57, 0],
  ['infected', 0, 30, 0, -0.06],
];
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', note);
    p.on('console', (m) => {
      if (m.type() === 'warning') console.log(m.text().slice(0, 120));
      if (m.type() === 'error') note(m.text());
    });
    await p.route('**/*', (r) => {
      let u = new URL(r.request().url()),
        f = path.resolve('.' + u.pathname);
      if (u.hostname != 'localhost' || !f.startsWith(process.cwd() + path.sep) || !fs.existsSync(f))
        return r.fulfill({ status: 404 });
      if (process.env.ORIGINAL && ['/index.html', '/game.js'].includes(u.pathname))
        f = path.resolve(process.env.ORIGINAL, '.' + u.pathname);
      return r.fulfill({ path: f });
    });
    await p.addInitScript(({ q, look }) => {
      window.__NQ_CAPTURE = 1;
      window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({ v: 2, quality: +q, res: 100, look });
      let s = 155;
      Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    }, { q, look: process.env.LOOK || undefined });
    await p.goto('http://localhost/index.html?gpu=' + api + (api === 'webgl' ? '' : '&prof=1'));
    await p.waitForFunction(() => window.NQ_READY, {}, { timeout: 600000 });
    const info = await p.evaluate((q) => {
      const N = NQ;
      N.noLoop(true);
      N.SETTINGS.quality = +q;
      N.play();
      N.clear();
      N.GAME.toSpawn = 0;
      N.GAME.intermission = true;
      N.GAME.interT = 1e9;
      Object.assign(N.WX, {
        state: 'rain',
        forced: 'rain',
        precip: 0.6,
        snow: 0,
        wet: 1,
        cover: 0,
        flash: 0,
      });
      let { gl, device } = N.renderer.backend;
      return [
        N.backend(),
        gl
          ? gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
          : device.adapterInfo.description,
        device?.adapterInfo.vendor,
        N.renderer.backend.trackTimestamp,
        N.SETTINGS.quality,
      ];
    }, q);
    console.log(info);
    if (info[0] !== (api === 'webgl' ? 'webgl2' : 'webgpu')) throw Error('Unexpected backend');
    const layout = await p.evaluate(() => ({
      boxes: NQ.WORLD.boxes,
      circles: NQ.WORLD.circles,
      slots: NQ.ADS.slots.map((s) => [s.id, s.sign?.m || null]),
    }));
    const hash = require('crypto').createHash('sha256').update(JSON.stringify(layout)).digest('hex');
    // World queries mutate _wq, so compare the stable fields separately.
    const geometryHash = require('crypto')
      .createHash('sha256')
      .update(JSON.stringify(layout, (key, value) => (key === '_wq' ? undefined : value)))
      .digest('hex');
    const meta = {
      info,
      hash,
      geometryHash,
      look: await p.evaluate(() => NQ.SETTINGS.look),
      ads: layout.slots.filter((s) => s[1]).length,
      browser: b.version(),
    };
    if (process.env.LOOK && meta.look !== process.env.LOOK) throw Error('Unexpected Look');
    await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && window.NQ_MZ_READY, {}, { timeout: 90000 });
    if (process.env.MOTION) {
      for (const key of ['plaza', 'market', 'metro']) {
        const dir = path.join(out, key);
        fs.mkdirSync(dir, { recursive: true });
        for (let i = -12; i < 96; i++) {
          const data = await p.evaluate(
            ([key, i]) => {
              const N = NQ,
                t = Math.max(0, i) / 95;
              const [x, z, yaw, pitch] =
                key === 'plaza'
                  ? [2 * t, 28 - 9 * t, 0.12 * t, -0.08 + 0.11 * t]
                  : key === 'market'
                    ? [100 - 9 * t, 6, 1.77 - 0.38 * t, 0.025]
                    : [-113 + 1.2 * t, -92 - 6 * t, -0.18 + 0.37 * t, 0.03];
              if (i === -12) {
                N.clear();
                N.GAME.time = 5;
                let s = 606;
                Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
              }
              const P = { x, y: 0, z, yaw, pitch, roll: 0, vmIn: 1 };
              N.pose(P);
              N.step(1 / 24);
              N.pose(P);
              N.renderOnce();
              return i < 0 ? '' : document.getElementById('gl').toDataURL('image/jpeg', 0.96);
            },
            [key, i],
          );
          if (i >= 0)
            fs.writeFileSync(
              path.join(dir, String(i).padStart(3, '0') + '.jpg'),
              Buffer.from(data.split(',')[1], 'base64'),
            );
        }
        console.log(key, errors.length);
      }

      if (errors.length) process.exitCode = 1;
      return;
    }
    for (let spot of process.env.QUICK ? spots.slice(0, 3) : spots) {
      const [img, stats] = await p.evaluate(async ([name, x, z, yaw, pitch]) => {
        const N = NQ,
          P = { x, z, yaw, pitch, y: 0, roll: 0, vmIn: 1 };
        N.clear();
        N.GAME.time = 7;
        let seed = 7;
        Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        if (name === 'infected')
          ['walker', 'runner', 'brute'].forEach((t, i) => {
            let a = N.spawnZombie(t, (i - 1) * 1.7, 26, 6);
            a.speed = 0;
            a.yaw = Math.PI;
          });
        for (let i = 0; i < 12; i++) {
          N.pose(P);
          N.step(1 / 60);
        }
        N.pose(P);
        for (let i = 0; i < 16; i++) N.renderOnce();
        const R = N.renderer,
          sync = async () =>
            R.backend.device ? R.backend.device.queue.onSubmittedWorkDone() : R.backend.gl.finish();
        await sync();
        N.GPU_PROF.acc = {};
        let times = [],
          calls = R.info.render.calls,
          tris = R.info.render.triangles;
        for (let j = 0; j < 5; j++) {
          let start = performance.now();
          for (let i = 0; i < 12; i++) N.renderOnce();
          await sync();
          times.push((performance.now() - start) / 12);
        }
        N.renderOnce();
        let c = document.getElementById('gl');
        return [
          c.toDataURL(),
          {
            name,
            times,
            view: [x, z, yaw, pitch],
            passes: N.GPU_PROF.acc,
            w: c.width,
            h: c.height,
            calls: (R.info.render.calls - calls) / 61,
            tris: (R.info.render.triangles - tris) / 61,
          },
        ];
      }, spot);
      fs.writeFileSync(out + '/' + spot[0] + '.png', Buffer.from(img.split(',')[1], 'base64'));
      console.log(stats.name, stats.times[2]);
      fs.appendFileSync(out + '/metrics.jsonl', JSON.stringify(stats) + '\n');
    }
    meta.moving = await p.evaluate(async () => {
      const N = NQ,
        R = N.renderer;
      N.clear();
      for (let i = 0; i < 8; i++) N.spawnZombie('walker', (i - 3.5) * 1.7, 11 + (i % 2), 1);
      const ms = [];
      for (let batch = 0; batch < 11; batch++) {
        const start = performance.now();
        for (let i = 0; i < 12; i++) {
          const t = (batch * 12 + i) / 60;
          N.pose({ x: 2 * Math.sin(t), z: 30 - 2 * t, y: 0, yaw: 0.14 * Math.sin(t), pitch: -0.04, roll: 0 });
          N.step(1 / 60);
          N.renderOnce();
        }
        if (R.backend.device) await R.backend.device.queue.onSubmittedWorkDone();
        else R.backend.gl.finish();
        if (batch) ms.push((performance.now() - start) / 12);
      }
      return {
        ms,
        infected: N.ZOMBIES.length,
        mirrorWidth: N.TEXN.refl.value.image.width,
        quality: N.SETTINGS.quality,
      };
    });
    meta.errors = errors;
    console.log(meta);
    fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(meta, null, 2));
    if (errors.length) process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
