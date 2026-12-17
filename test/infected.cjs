const fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright');
// node test/infected.cjs <output> webgpu 2 [all|check|bench|clips|quick|showcase]
const [tag, api = 'webgpu', q = '2'] = process.argv.slice(2),
  out = path.resolve(tag || 'capture');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'metrics.jsonl'), '');
const errors = [];
const note = (e) => {
  errors.push(String(e).slice(0, 800));
  console.error(errors.at(-1));
};
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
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
      if (u.pathname === '/game.js' && process.argv[5] === 'bench') {
        // Profile the animation batch once per step, outside the shipping build.
        const body = fs.readFileSync(f, 'utf8')
          .replace('updateZombies(dt, t);', 'updateZombies(dt, t); const poseStart=performance.now();')
          .replace('z._pdt = 0; } }','z._pdt = 0; } } window.poseTime=performance.now()-poseStart;');
        return r.fulfill({contentType:'text/javascript',body});
      }
      if (u.pathname === '/game.js' && process.argv[5] === 'check')
        return r.fulfill({
          contentType: 'text/javascript',
          body: fs.readFileSync(f, 'utf8') + '\nwindow.probe={buildWorldSpatialIndex,navDistAt,zNoise,zPace};',
        });
      return r.fulfill({ path: f });
    });
    await p.addInitScript((q) => {
      window.__NQ_CAPTURE = 1;
      window.__NQ_CAPTURE_DPR = 1;
      localStorage.nq_settings = JSON.stringify({ v: 2, quality: +q, res: 100 });
      let s = 155;
      Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    }, q);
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
      ads: layout.slots.filter((s) => s[1]).length,
      browser: b.version(),
    };
    await p.waitForFunction(() => NQ.ULTRA.state === 'ready' && window.NQ_MZ_READY, {}, { timeout: 90000 });
    const mode = process.argv[5] || 'all';
    const cdp = await b.newBrowserCDPSession();
    async function cpu() {
      return (await cdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((s, x) => s + x.cpuTime, 0);
    }
    await p.evaluate(() => {
      window.resetScene = (n, key) => {
        const N = NQ;
        N.clear();
        N.GAME.time = 5;
        N.pose({ x: 0, z: 30, y: 0, yaw: 0, pitch: -0.13, hp: 100, dead: false, vx: 0, vz: 0, vy: 0 });
        let s = 606;
        Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4,
            r = 5 + Math.sqrt(i) * 1.75;
          const z = N.spawnZombie(i % 4 ? 'walker' : 'runner', Math.sin(a) * r, 30 - Math.cos(a) * r, 4);
          z.yaw = -a;
        }
        if (key === 'crowd') {
          for (let row = 0; row < 5; row++)
            for (let col = -4; col <= 4; col++) {
              const z = N.spawnZombie(
                row === 2 && col % 2 === 0 ? 'runner' : col === -2 && row === 1 ? 'brute' : 'walker',
                col * 1.55,
                23 - row * 1.54,
                7,
              );
              z.yaw = 0;
            }
        } else if (key === 'recover') {
          const z = N.spawnZombie('runner', 0, 22, 6);
          z.yaw = 0;
        } else if (key === 'chain') {
          for (let col = -2; col <= 2; col++) {
            const z = N.spawnZombie('brute', col * 2.25, 19 - Math.abs(col), 5);
            z.yaw = 0;
          }
        } else if (key === 'rush') {
          for (const [type, x, d] of [
            ['walker', -1, 5],
            ['runner', 1, 10],
            ['walker', 0, 9],
            ['brute', -2, 11],
          ]) {
            const z = N.spawnZombie(type, x, 30 - d, 5);
            z.yaw = 0;
          }
        } else if (key) {
          const z = N.spawnZombie(
            key === 'crawl' ? 'walker' : key === 'fall' || key === 'evade' ? 'runner' : key,
            0,
            30 - { fall: 10, evade: 10, runner: 11, brute: 4.6, crawl: 1.92, walker: 5 }[key],
            5,
          );
          z.yaw = 0;
          if (key === 'crawl') N.dmgTest(z, 50, 'legs', [0, 0.4, 28.08], [0, 0, -1]);
        }
      };
      window.flush = async () => {
        const { device, gl } = NQ.renderer.backend;
        if (device) await device.queue.onSubmittedWorkDone();
        else gl.finish();
      };
    });
    if (mode !== 'bench' && mode !== 'check')
      for (const key of mode === 'showcase'
        ? ['recover', 'chain', 'crowd']
        : mode === 'quick'
          ? ['rush']
          : ['rush', 'walker', 'runner', 'brute', 'crawl', 'fall', 'evade']) {
        const dir = path.join(out, key);
        fs.mkdirSync(dir, { recursive: true });
        await p.evaluate((k) => resetScene(0, k), key);
        const trace = [];
        for (let i = 0; i < (key === 'rush' ? 144 : 120); i++) {
          const [img, state] = await p.evaluate(
            ([key, i]) => {
              const N = NQ,
                P = N.PLAYER;
              if (key === 'rush' && i === 20) N.shootAt(...N.ZOMBIES[0].b, 7, 0.65);
              if (key === 'rush' && i === 69) N.shootAt(...N.ZOMBIES[2].b, 3, 1);
              if (key === 'fall' && i === 24) {
                const z = N.ZOMBIES[0];
                N.dmgTest(z, 9, 'legs', z.knL, [0, 0, -1]);
              }
              const pitch = key === 'crawl' ? -0.69 : key === 'brute' ? 0.08 : -0.15;
              N.pose({
                pitch,
                x:
                  key === 'evade'
                    ? Math.min(1.9, Math.max(0, (i - 41) * 0.18))
                    : key === 'rush'
                      ? Math.min(1.65, Math.max(0, (i - 34) * 0.14))
                      : 0,
              });
              N.run(2, 1 / 48);
              if (key === 'recover') {
                if (i === 24) {
                  const z = N.ZOMBIES[0];
                  N.dmgTest(z, 8, 'legs', z.knL, [0, 0, -1]);
                }
                P.fov = 36 + Math.max(0, Math.min(42, (i - 64) * 2));
                P.pitch = -0.18;
              }
              if (key === 'chain') {
                P.pitch = 0;
                P.fov = 53;
                if (i === 20 || i === 61 || i === 95) {
                  const type = i === 20 ? 7 : i === 61 ? 4 : 2;
                  P.ammo[type] = 6;
                  N.fire(type, 1);
                }
              }
              if (key === 'crowd') {
                P.fov = 68;
                if (i === 52) {
                  P.ammo[2] = 5;
                  N.fire(2, 1);
                }
              }
              N.renderOnce();
              return [
                document.getElementById('gl').toDataURL('image/jpeg', 0.93),
                [i, P.hp, ...N.ZOMBIES.map((z) => [z.type, z.state, z.moveName, z.atkT, z.x, z.z, z.hitDone])],
              ];
            },
            [key, i],
          );
          trace.push(state);
          fs.writeFileSync(path.join(dir, i + '.jpg'), Buffer.from(img.split(',')[1], 'base64'));
        }
        fs.writeFileSync(path.join(dir, 'trace.json'), JSON.stringify(trace));
        console.log(key, trace.at(-1)[1]);
      }
    if (['all', 'bench'].includes(mode))
      for (const n of [25, 50, 100, 200]) {
        await p.evaluate(async (n) => {
          resetScene(n);
          for (let i = 0; i < 30; i++) {
            NQ.step(1 / 60);
            NQ.renderOnce();
          }
          await flush();
        }, n);
        let start = await cpu(),
          wall = performance.now();
        let data = await p.evaluate(async () => {
          let times = [],
            sim = [], submit = [], animation = [];
          NQ.GPU_PROF.acc = {};
          for (let i = 0; i < 150; i++) {
            let t = performance.now();
            NQ.step(1 / 60);
            sim.push(performance.now() - t);
            animation.push(window.poseTime);
            NQ.renderOnce();
            submit.push(performance.now() - t);
            await flush();
            times.push(performance.now() - t);
          }
          const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
          return {
            mean: mean(times),
            p95: [...times].sort((a, b) => a - b)[142],
            over33: times.filter((v) => v > 1000 / 30).length,
            sim: mean(sim), animation:mean(animation),submit:mean(submit),
            passes: NQ.GPU_PROF.acc,
            heapMB: performance.memory.usedJSHeapSize / 1048576,
            times,
          };
        });
        const cpuPct = (((await cpu()) - start) * 1e5) / (performance.now() - wall);
        const { times, passes, ...metrics } = data;
        console.log(n, metrics, cpuPct);
        fs.appendFileSync(path.join(out, 'metrics.jsonl'), JSON.stringify({ meta, n, cpuPct, ...data }) + '\n');
      }
    if (mode === 'check') {
      const report = await p.evaluate(() => {
        const N = NQ,
          G = N.GAME,
          P = N.PLAYER,
          X = window.probe,
          results = {};
        const check = (k, v) => (results[k] = !!v);
        const spawn = (type, d) => {
          const z = N.spawnZombie(type, 0, 30 - d, 8);
          z.yaw = 0;
          return z;
        };
        const box = (x0, x1, z0, z1, y1) => ({ x0, x1, z0, z1, y0: 0, y1 });
        const fixtures = (boxes, fn) => {
          N.WORLD.boxes.push(...boxes);
          X.buildWorldSpatialIndex();
          try {
            fn();
          } finally {
            N.WORLD.boxes.splice(-boxes.length);
            X.buildWorldSpatialIndex();
          }
        };
        resetScene(0);
        N.run(3);
        // Station and Nexus added terminal slots after the original 14 placements.
        const worldSlots = N.ADS.slots.filter((s) => s.kind !== 'ui');
        check('ads', worldSlots.length === 16 && worldSlots.every((s) => s.sign?.m));
        // Full connected component. The live pursuit field stops at 135 metres.
        const { w, h, block, free, x0, z0, cell } = N.NAV;
        const at = (x, z) => free[Math.floor((z - z0) / cell) * w + Math.floor((x - x0) / cell)];
        const seen = new Set([at(P.x, P.z)]);
        for (const i of seen)
          for (const j of [i - w, i + w, i - 1, i + 1]) {
            if (j >= 0 && j < w * h && !block[j] && Math.abs((j % w) - (i % w)) <= 1) seen.add(j);
          }
        for (const d of N.DISTRICTS) check(d.id, seen.has(at(d.env[0], d.env[2])));
        for (const action of ['stand', 'dodge', 'interrupt', 'wall', 'jump']) {
          resetScene(0);
          const z = spawn('runner', 7);
          let start;
          for (let i = 0; i < 160; i++) {
            N.step(1 / 60);
            if (z.moveName) {
              start = z.yaw;
              break;
            }
          }
          if (action === 'dodge') P.x = 2.3;
          if (action === 'interrupt') N.dmgTest(z, 8, 'head', z.head, [0, 0, -1]);
          if (action === 'jump') {
            P.y = 3;
            P.vy = 5;
            P.grounded = false;
          }
          const run = () => {
            N.run(40);
            check(action, start !== undefined && (action === 'stand' ? P.hp < 100 : P.hp === 100));
          };
          if (action === 'wall') fixtures([box(-3, 3, 29.26, 29.38, 3)], run);
          else run();
          if (action === 'dodge') check('locked yaw', Math.abs(z.yaw - start) < 0.001);
        }
        resetScene(0);
        fixtures([box(-4, 4, 28, 28.35, 1.1)], () => {
          const z = spawn('runner', 2.4);
          z.stuckT = 0.4;
          let height = 0;
          for (let i = 0; i < 120; i++) {
            N.step(1 / 60);
            height = Math.max(height, z.y);
          }
          check('mantle', height >= 1.09 && z.z > 28.4);
        });
        resetScene(0);
        fixtures([box(-3, -1, 19, 29, 3), box(1, 3, 19, 29, 3)], () => {
          for (let i = 0; i < 6; i++) spawn('walker', 3 + i * 1.15);
          N.run(160);
          check('alley', N.ZOMBIES.every((z) => Number.isFinite(z.x) && Math.abs(z.x) < 1) && P.hp < 100);
        });
        resetScene(0);
        let victim = spawn('runner', 11);
        N.run(45);
        N.dmgTest(victim, 8, 'legs', victim.knL, [0, 0, -1]);
        check('fall', victim.down > 0);
        N.run(105);
        check('rise', victim.down === 0 && victim.mv > 0);
        resetScene(0);
        fixtures([box(-3, 3, 19, 20, 4)], () => {
          const z = spawn('climber', 9.2);
          z.climbCd = 0;
          const states = new Set();
          for (let i = 0; i < 220; i++) {
            N.step(1 / 60);
            states.add(z.climbState);
          }
          check('climb', states.has('perch') && states.has('pounce') && states.has('ground'));
          check('pounce contact', z.pounceHit);
        });
        for (const wall of [false, true]) {
          resetScene(0);
          const z = spawn('spitter', 10);
          z.spitCd = 0;
          N.run(38);
          const run = () => {
            N.run(54);
            check(wall ? 'acid cover' : 'acid contact', wall ? P.hp === 100 : P.hp < 100);
          };
          if (wall) fixtures([box(-3, 3, 24, 24.3, 4)], run);
          else run();
        }
        resetScene(0);
        victim = spawn('walker', 10);
        N.run(20);
        fixtures([box(-3, 3, 26, 27, 3)], () => {
          N.run(18);
          check('memory', victim.mode === 'lastSeen');
          victim.focus = 0;
          victim.mode = 'trail';
          X.zNoise(1, 22, 9);
          check('noise', victim.mode === 'investigate');
          victim.mx = victim.x;
          victim.mz = victim.z;
          N.run(2);
          check('search', victim.mode === 'search');
        });
        for (const a of [0, 2, 3, 4, 6, 7, 8]) {
          resetScene(0);
          const z = spawn('brute', 8);
          z.speed = 0;
          const other = spawn(a === 2 ? 'walker' : 'brute', a === 2 ? 8 : 11);
          other.speed = 0;
          if (a === 2) other.x = 1.32;
          N.run(4);
          P.ammo[a] = 5;
          P.pitch = 0;
          N.fire(a, 1);
          let maxBolts = 0,
            arc = false;
          for (let i = 0; i < 22; i++) {
            N.step(1 / 120);
            maxBolts = Math.max(maxBolts, N.PROJ.length);
            arc ||= N.ARCS.length > 0;
          }
          check(
            'arrow ' + a,
            z.hp < z.maxHp &&
              (a === 4
                ? z.chill > 0
                : a === 7
                  ? arc
                  : a === 8
                    ? z.markT > 0
                    : a === 6
                      ? maxBolts > 1
                      : a === 3 || a === 2
                        ? other.hp < other.maxHp
                        : true),
          );
        }
        resetScene(0);
        const sleeper = N.spawnZombie('walker', 0, 190, 3);
        sleeper.sleep = 4;
        N.run(3);
        check('dormant', sleeper.sleep > 0 && sleeper.mv === 0);
        X.zNoise(0, 190, 8);
        check('wake', sleeper.sleep === 0);
        resetScene(0);
        P.hp = 16;
        P.lastHurt = G.playT;
        P.ammo.fill(0);
        check('rest', X.zPace(G, P) > 1.5);
        resetScene(0);
        G.wave = 0;
        G.startWave();
        check('first wave', G.wave === 1 && G.toSpawn === 15);
        G.toSpawn = 0;
        N.run(200);
        check('intermission', G.intermission || G.state === 'shop');
        G.state = 'playing';
        G.wave = 4;
        G.startWave();
        N.run(385);
        N.renderOnce();
        check('warden', G.boss?.type === 'boss' && G.boss.state !== 'drop');
        if (G.boss) {
          N.dmgTest(G.boss, 1e6, 'core', G.boss.core, [0, 0, -1]);
          check('warden kill', !G.boss);
        }
        return results;
      });
      console.log(report);
      fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify(report, null, 2));
      if (Object.values(report).includes(false)) process.exitCode = 1;
    }

    if (errors.length) throw Error(errors[0]);
  } finally {
    await b.close();
  }
})();
