// Run from the game root. OLD_BUILD points to an earlier game.js and index.html.
// Earlier builds get the same lab entry, forced-clip selector and terrain callback.
const fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright');
const [dir, mode = 'metrics', ...names] = process.argv.slice(2);
const scenes = {
  idle: { speed: 0 },
  slow: { speed: 0.76 },
  pursuit: { speed: 1.86 },
  jog: { speed: 3.1, breed: 'runner' },
  spit: { demo: 'Spit', breed: 'spitter' },
  scream: { demo: 'Scream', breed: 'screamer' },
  brute: { speed: 1.42, breed: 'brute' },
  screamer: { breed: 'screamer' },
  spitter: { breed: 'spitter' },
  climber: { speed: 2.38, breed: 'climber' },
  overhead: { view: 'top' },
  turn45: { demo: 'Turn 45' },
  curb: { floor: 'Curb' },
  walk: {},
  run: { breed: 'runner', speed: 4.8 },
  front: { view: 'front' },
  runFront: { view: 'front', breed: 'runner', speed: 4.8 },
  runRear: { view: 'rear', breed: 'runner', speed: 4.8 },
  runTop: { view: 'top', breed: 'runner', speed: 4.8 },
  rear: { view: 'rear' },
  start: { demo: 'Start / stop' },
  turn: { demo: 'Turn 180', view: 'side' },
  turn90: { demo: 'Turn 90', view: 'top' },
  stairs: { floor: 'Stairs' },
  diagonal: { floor: 'Stairs', speed: 1.47, dir: 15 },
  uphill: { floor: 'Stairs', breed: 'runner', speed: 5.93, dir: -10 },
  stairRush: { demo: 'Attack', floor: 'Stairs', breed: 'runner', speed: 5.5 },
  slope: { floor: 'Slope' },
  rough: { floor: 'Uneven' },
  injured: { demo: 'Injured' },
  crowd: { demo: 'Pack 8', view: 'front', radius: 6.8 },
  block: { demo: 'Blocked', floor: 'Wall' },
  vault: { demo: 'Traverse', floor: 'Barrier' },
  climb: { demo: 'Climb', floor: 'Wall', breed: 'climber', dir: 180, radius: 8 },
  back: { demo: 'Fall back' },
  forwardDeath: { demo: 'Forward death', radius: 4.5 },
  backwardDeath: { demo: 'Backward death', radius: 4.5 },
  stagger: { demo: 'Stagger' },
  tackle: { demo: 'Attack', breed: 'runner', speed: 4.8 },
  maul: { demo: 'Attack', breed: 'brute', radius: 5.6 },
  recover: { demo: 'Recovery' },
  attack: { demo: 'Attack' },
  car: { demo: 'Traverse', floor: 'Vehicle' },
  blend: { demo: 'Walk / run' },
  groundAttack: { demo: 'Ground attack' },
  goProne: { demo: 'Go prone' },
  crawlTop: { demo: 'Crawl', view: 'top' },
  crawlRough: { demo: 'Crawl', floor: 'Uneven' },
  crawl: { demo: 'Crawl' },
};
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e);
      console.log(String(e.stack).slice(0, 800));
    });
    p.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 140));
    });
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      let file = path.resolve('.' + u.pathname);
      if (u.hostname !== 'localhost' || !file.startsWith(process.cwd() + path.sep) || !fs.existsSync(file))
        return r.fulfill({ status: 404 });
      if (process.env.OLD_BUILD && ['/index.html', '/game.js'].includes(u.pathname)) {
        file = path.resolve(process.env.OLD_BUILD, '.' + u.pathname);
        if (u.pathname === '/game.js') {
          const body = fs
            .readFileSync(file, 'utf8')
            .replace('function groundAt(x, z, y, rad) {', '$& if(WORLD.labGround)return WORLD.labGround(x,z,y);')
            .replace('function zWantClip(z) {', '$& if(z.labClip)return z.labClip;')
            .replace(
              /\nboot\(\);\s*$/,
              '\n' + fs.readFileSync('src/lab-entry.js', 'utf8') + '\nawait launchAnimLab();',
            );
          return r.fulfill({ body, contentType: 'text/javascript' });
        }
      }
      return r.fulfill({ path: file });
    });
    if (mode !== 'live')
      await p.addInitScript(() => {
        window.__NQ_CAPTURE = 1;
        window.__NQ_CAPTURE_DPR = 1;
      });
    await p.goto('http://localhost/index.html?animlab=1&gpu=' + (process.env.API || 'webgpu'));
    await p.waitForFunction(() => window.lab?.getActor !== undefined, null, { timeout: 35000 });
    fs.mkdirSync(dir, { recursive: true });
    console.log(await p.evaluate(() => [NQ.backend(), lab.getActor().rig.key]));
    await p.evaluate(() => {
      const V = NQ.THREE.Vector3,
        pt = new V();
      window.sampleMotion = () => {
        const z = lab.getActor(),
          r = z.rig,
          B = r.B,
          m = r.mesh,
          g = m.geometry,
          attr = g.attributes.position;
        if (!r.probes) {
          r.probes = ['L', 'R'].map((k, i) => {
            const indices = [];
            for (let j = 0; j < attr.count; j++)
              if (attr.getX(j) > 0 === !!i && attr.getY(j) < 0.03) indices.push(j);
            if (!indices.length) throw Error('missing shoe samples');
            return indices;
          });
        }
        let feet = r.probes.map((indices, i) => {
          let x = 0,
            y = Infinity,
            a = 0,
            surface = Infinity;
          for (const j of indices) {
            pt.fromBufferAttribute(attr, j);
            m.applyBoneTransform(j, pt);
            pt.applyMatrix4(m.matrixWorld);
            x += pt.x;
            a += pt.z;
            y = Math.min(y, pt.y);
            surface = Math.min(surface, pt.y - window.motionFloor(pt.x, pt.z, z.y));
          }
          x /= indices.length;
          a /= indices.length;
          const side = i ? 'R' : 'L',
            leg = z.motion?.[side],
            knee = B['knee' + side],
            hip = B['hip' + side];
          const pos = (b) => new V().setFromMatrixPosition(b.matrixWorld);
          const ankle = B['ankle' + side],
            len = ankle ? pos(knee).distanceTo(pos(ankle)) / ankle.position.length() : z.scale;
          const stretch = Math.max(len, pos(knee).distanceTo(pos(hip)) / knee.position.length());
          return [
            x,
            y,
            a,
            y - window.motionFloor(x, a, z.y),
            +!!leg?.locked,
            stretch / z.scale,
            ...pos(knee).toArray(),
            surface,
          ];
        });
        let gap = 100;
        for (const a of NQ.ZOMBIES)
          for (const b of NQ.ZOMBIES)
            if (a !== b) gap = Math.min(gap, Math.hypot(a.x - b.x, a.z - b.z) - 0.32 * (a.scale + b.scale));
        return {
          t: lab.time,
          x: z.x,
          y: z.y,
          z: z.z,
          v: z.mv,
          want: z.request,
          yaw: z.yaw,
          u: z.gaitU,
          step: z.motion?.stride * z.scale || null,
          mode: r.mode,
          feet,
          joints: Object.fromEntries(Object.entries(B).map(([name, bone]) =>
            [name, new V().setFromMatrixPosition(bone.matrixWorld).toArray()])),
          angles: Object.fromEntries(Object.entries(B).map(([name, bone]) => [name, bone.quaternion.toArray()])),
          move: z.moveName, atk: z.atkT,
          hands: ['L','R'].map(k => {
            const palm = z.motion?.prone?.[k], el = B['elbow' + k];
            const wrist = z.vault && B['wrist' + k];
            const point = wrist ? new V().setFromMatrixPosition(wrist.matrixWorld) :
              new V(0, -(palm?.reach || 0.342), 0).applyMatrix4(el.matrixWorld);
            const grip = z.motion?.[k];
            const hold = grip?.gripW > 0.99 && !palm;
            return [...point.toArray(), palm?.support || hold ? 1 : 0,
              palm ? point.distanceTo(palm.goal) : hold ? point.distanceTo(grip.grip) : null];
          }),
          support: ['L','R'].map(k => z.motion?.[k]?.locked ? 1 : 0),
          gap,
          hip: z.a.slice(),
          head: z.head.slice(),
          state: z.climbState,
          vault: z.vault?.t,
          clip: r.cur,
        };
      };
      window.motionFloor = lab.floorAt;
    });
    if (mode === 'variety') {
      // Same model, size, starting phase, target speed and straight lanes.
      // Measure travel, foot or palm contacts and hand positions after acceleration.
      const results = await p.evaluate(() => {
        const hand = new NQ.THREE.Vector3();
        const range = a => Math.max(...a) - Math.min(...a);
        return [['walker', 1.5], ['runner', 4.8], ['brute', 1.4], ['crawl', 1.5]].map(([kind, request]) => {
          const crawl = kind === 'crawl', breed = crawl ? 'walker' : kind;
          const speed = crawl ? request * 0.31 : request;
          lab.reset({ breed, demo: 'Pack 8', speed: request, dir: 0, floor: 'Grid' });
          const pack = NQ.ZOMBIES;
          const spawnRange = range(pack.map(z => z.speed));
          const samples = pack.map((z, i) => {
            z.x = z.lastX = 3 * (i - (pack.length - 1) / 2);
            z.z = z.lastZ = 0;
            z.scale = 1;
            z.phase = 0;
            z.motion = null;
            z.crawl = crawl;
            z.los = false;
            z.hunt.style = '';
            return { cycles: 0, contacts: 0, arm: 0 };
          });
          for (let i = 0; i < 120; i++) lab.tick();
          const limbs = z => crawl ? z.motion.prone : z.motion;
          pack.forEach((z, j) => Object.assign(samples[j], {
            start: z.z, phase: z.gaitU, L: limbs(z).L.locked, R: limbs(z).R.locked,
          }));
          for (let i = 0; i < 240; i++) {
            lab.tick();
            pack.forEach((z, j) => {
              const s = samples[j];
              s.cycles += (z.gaitU - s.phase + 1) % 1;
              s.phase = z.gaitU;
              for (const side of ['L', 'R']) {
                const locked = limbs(z)[side].locked;
                if (locked && !s[side]) s.contacts++;
                s[side] = locked;
              }
              const B = z.rig.B;
              const left = hand.set(0, -0.34, 0).applyMatrix4(B.elbowL.matrixWorld).z;
              const right = hand.set(0, -0.34, 0).applyMatrix4(B.elbowR.matrixWorld).z;
              s.arm += (left - right) / 240;
            });
          }
          const speeds = pack.map((z, i) => (z.z - samples[i].start) / 4);
          const cadence = samples.map(s => s.cycles * 30); // two steps per cycle, per minute
          const armRange = range(samples.map(s => s.arm));
          if (!speeds.every(v => Math.abs(v - speed) < 0.01) || !(spawnRange > 0.3) ||
              !samples.every(s => Math.abs(s.contacts - s.cycles * 2) <= 1) ||
              !(range(cadence) > 0.1 * Math.min(...cadence)) || !(armRange > (crawl ? 0.02 : 0.12)))
            throw Error(JSON.stringify({ kind, speeds, spawnRange, cadence, armRange, samples }));
          return { kind, speed, spawnRange, minSteps: Math.min(...cadence), maxSteps: Math.max(...cadence), armRange };
        });
      });
      console.table(results);
      fs.writeFileSync(path.join(dir, 'variety.json'), JSON.stringify(results, null, 2));
      if (errors.length) throw errors[0];
      return;
    }
    if (mode === 'live') {
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.selectOption('#breed', 'runner');
      await p.selectOption('#demo', 'Turn 90');
      await p.check('#targets');
      await p.check('#trail');
      await p.selectOption('#rate', '0.5');
      await p.click('#reset');
      await p.waitForFunction(() => lab.count >= 78);
      await p.click('#play');
      const f = await p.evaluate(() => lab.count);
      await p.click('#step');
      const next = await p.evaluate(() => lab.count);
      if (next !== f + 1) throw Error('Frame step failed');
      await p.waitForFunction(() => lab.paused);
      await p.screenshot({ path: path.join(dir, 'live.png') });
      await p.click('#play');
      await p.waitForFunction((n) => lab.count > n, next);
      console.log('Live loop, pause, step and resume passed');
      if (errors.length) throw errors[0];
      return;
    }
    if (mode === 'ui') {
      await p.screenshot({ path: path.join(dir, 'lab.png') });
      // Manual captures can submit multiple poses in one browser frame.
      await p.evaluate(() => {
        for (let i=0; i<8; i++) {
          lab.tick();
          lab.draw();
          const r=lab.getActor().rig;
          if (r.skelN !== r.poseN) throw Error('Stale skin at lab step '+i);
        }
      });
      for (const s of ['Turn 90', 'Walk / run', 'Traverse', 'Climb', 'Pack 8', 'Crowd 200']) {
        await p.selectOption('#demo', s);
        await p.click('#step');
        await p.evaluate(() => lab.draw());
      }
      if (await p.evaluate(() => NQ.ZOMBIES.length) !== 200) throw Error('Crowd preview failed');
      for (const id of await p.locator('#take option').evaluateAll(items => items.slice(1).map(o => o.value))) {
        await p.selectOption('#take', id);
        const ok = await p.evaluate(id => {
          for (let i = 0; i < 64; i++) lab.tick();
          const z = lab.getActor();
          return z.labTake === id && z.motion.pose.every(Number.isFinite);
        }, id);
        if (!ok) throw Error('Invalid capture ' + id);
      }
      await p.selectOption('#take', 'Blended');
      console.log('UI', await p.evaluate(() => NQ.ZOMBIES.length));
      const audit = await p.evaluate(() => {
        const items = (id) => Array.from(document.querySelector(id).options, (o) => o.value);
        const breeds = items('#breed'),
          clips = items('#clip');
        // Valid bone matrices cannot detect stray triangles spanning two body parts.
        // Probe the rendered vertices of the two affected models in metre space.
        const a = new NQ.THREE.Vector3(), b = new NQ.THREE.Vector3();
        const checkMesh = (z, breed, clip) => {
          const mesh = z.rig.mesh;
          if (z.rig.mz?.name !== breed) throw Error('Expected the ' + breed + ' skin');
          const { index, attributes } = mesh.geometry;
          const points = new Float32Array(attributes.position.count * 3);
          for (let i = 0; i < attributes.position.count; ++i) {
            a.fromBufferAttribute(attributes.position, i);
            mesh.applyBoneTransform(i, a).toArray(points, i * 3);
          }
          for (let i = 0; i < index.count; i += 3) {
            for (let j = 0; j < 3; ++j) {
              a.fromArray(points, index.getX(i + j) * 3);
              b.fromArray(points, index.getX(i + ((j + 1) % 3)) * 3);
              if (a.distanceToSquared(b) > 0.4 ** 2)
                throw Error('Stretched triangle ' + i / 3 + ' on ' + breed + ' in ' + clip);
            }
          }
        };
        for (const breed of breeds)
          for (const clip of clips) {
            lab.reset({ breed, clip, demo: 'Travel', floor: 'Grid', speed: 2, dir: 0 });
            for (let i = 0; i < 32; i++) lab.tick();
            const z = lab.getActor();
            if (breed === 'walker' || breed === 'brute') checkMesh(z, breed, clip);
            if (z.rig.mesh.skeleton.bones.some((b) => !b.matrixWorld.elements.every(Number.isFinite)))
              throw Error('Invalid pose ' + breed + ' ' + clip);
          }
        return { breeds, clips };
      });
      console.log(audit);
      fs.writeFileSync(path.join(dir, 'matrix.json'), JSON.stringify(audit));
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.evaluate(() => {
        lab.reset({ demo: 'Turn 90', clip: 'Controller', breed: 'runner', speed: 4.8, view: 'side', radius: 3.6 });
        for (let i = 0; i < 97; i++) lab.tick();
        document.getElementById('targets').checked = true;
        document.getElementById('trail').checked = true;
        lab.draw();
      });
      await p.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => {
              lab.draw();
              requestAnimationFrame(() => done(true));
            }),
          ),
      );
      await p.screenshot({ path: path.join(dir, 'review.png') });
    }
    for (const name of names.length ? names : mode === 'ui' ? [] : Object.keys(scenes)) {
      const opt = {
        breed: 'walker',
        demo: 'Travel',
        view: 'side',
        floor: 'Grid',
        speed: 1.5,
        dir: 0,
        ...scenes[name],
      };
      const folder = path.join(dir, name);
      fs.mkdirSync(folder, { recursive: true });
      const samples = await p.evaluate((o) => {
        lab.reset(o);
        const out = [];
        for (let i = 0; i < 300; i++) {
          lab.tick();
          out.push(sampleMotion());
        }
        return out;
      }, opt);
      fs.writeFileSync(
        path.join(folder, 'trace.json'),
        JSON.stringify(samples, (k, v) => (typeof v === 'number' ? +v.toFixed(6) : v)),
      );
      if (['movie', 'sheet'].includes(mode)) {
        await p.evaluate((o) => lab.reset(o), opt);
        const inc = mode === 'sheet' ? 10 : 2;
        for (let t = 0; t < 240; t += inc) {
          const data = await p.evaluate(
            ([inc, name]) => {
              for (let i = 0; i < inc; i++) lab.tick();
              if (name === 'climb') lab.pan.y = 1.15;
              if (name === 'crowd') lab.pan.y = 0.4;
              lab.draw();
              return document.getElementById('gl').toDataURL('image/jpeg', 0.955).split(',')[1];
            },
            [inc, name],
          );
          fs.writeFileSync(path.join(folder, t / inc + '.jpg'), Buffer.from(data, 'base64'));
        }
      }
      console.log(name, samples.at(-1).z, samples.at(-1).feet[0].slice(0, 4));
    }
    if (errors.length) throw errors[0];
  } finally {
    await b.close();
  }
})();
