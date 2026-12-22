// Developer scene. No copy of the game animator or character controller.
export async function startLab(api) {
  const { THREE: T, GLTFLoader, scene, renderer, canvas, WORLD, GAME, PLAYER: P, ZOMBIES: Z, ZRIG, MZ } = api;
  const V = T.Vector3,
    cam = new T.PerspectiveCamera(36, 1, 0.04, 260),
    dt = 1 / 60;
  document.title = 'Neon Quiver • Motion lab';
  document.body.replaceChildren(canvas);
  document.body.insertAdjacentHTML(
    'beforeend',
    `
<style>
body{margin:0;display:block;background:#0b121e}
#gl{position:fixed;inset:0;width:100%;height:100%;cursor:grab;touch-action:none;pointer-events:auto}
#lab,#readout{position:fixed;z-index:500;left:16px;top:16px;font:13px "IBM Plex Mono",monospace;color:#dfebf9;background:#0a101ce8;border:1px solid #49617488;border-radius:9px;padding:14px;box-shadow:0 8px 35px #04081040;letter-spacing:0;text-align:left;user-select:auto}
#lab{width:234px;max-height:calc(100vh - 36px);overflow:auto;scrollbar-width:thin}
#lab header{font:700 22px 'Quiver Cn',sans-serif;letter-spacing:1.6px;color:white;margin-bottom:10px}
#lab header i{color:#58efcd;font-style:normal}
#lab label,#lab .line{display:flex;align-items:center;justify-content:space-between;gap:4px;margin:6px 0}
#lab select,#lab button{appearance:auto;min-width:0;background:#192738;font:inherit;font-size:12px;letter-spacing:0;color:white;padding:5px 6px;cursor:pointer;border:1px solid #384859;border-radius:4px;text-transform:none;box-shadow:none;transform:none}
#lab select{width:124px}
#lab button{flex:1} #lab button:hover,#lab button:focus{background:#21465a}
#lab input{width:105px;accent-color:#58efcd}
#lab input[type=checkbox]{width:auto}
#lab fieldset{border:0;border-top:1px solid #344352;padding:5px 0 1px;margin:10px 0}
#lab small{display:block;line-height:1.55;color:#a5b5c8}
#readout{top:auto;bottom:14px;left:auto;right:14px;white-space:pre;font-size:12px;line-height:1.55;pointer-events:none}
#scope{position:fixed;inset:0;pointer-events:none;z-index:499}
</style>
<canvas id="scope"></canvas>
<aside id="lab"><header>NEON QUIVER <i>/ MOTION</i></header>
<label>Breed<select id="breed"></select></label>
<label>Exercise<select id="demo"></select></label>
<label>Ground<select id="floor"></select></label>
<label>Actor<select id="actor"></select></label>
<label>Legacy clip<select id="clip"></select></label>
<label>Gait source<select id="take"></select></label>
<label>Speed <output id="vel"></output><input type="range" min="0" max="8" step=".05" id="speed"></label>
<label>Heading <output id="deg"></output><input type="range" min="-180" max="180" value="0" id="dir"></label>
<fieldset><div class="line"><button id="play">Pause</button><button id="step">+1 frame</button><button id="reset">Reset</button></div>
<label>Playback<select id="rate"><option>1</option><option>0.5</option><option>0.25</option><option>0.1</option></select></label>
<div class="line"><button id="front">Front</button><button id="rear">Rear</button><button id="side">Side</button><button id="top">Top</button></div>
<label>Follow actor<input id="follow" type="checkbox" checked></label>
<label>Skeleton<input id="bones" type="checkbox"></label>
<label>Foot contacts<input id="feet" type="checkbox" checked></label>
<label>IK targets<input id="targets" type="checkbox"></label>
<label>Root path<input id="trail" type="checkbox"></label></fieldset>
<small>Drag to orbit · Right drag to pan<br>Wheel to zoom · Space to pause<br>Period to step · H hides panel</small></aside><div id="readout"></div>`,
  );
  const $ = (id) => document.getElementById(id),
    ctx = $('scope').getContext('2d');
  const menu = (id, items) => $(id).replaceChildren(...items.map((x) => new Option(x, x)));
  menu('breed', ['walker', 'runner', 'brute', 'climber', 'screamer', 'spitter', 'boss']);
  menu('demo', [
    'Travel',
    'Start / stop',
    'Walk / run',
    'Turn 45',
    'Turn 90',
    'Turn 180',
    'Injured',
    'Recovery',
    'Fall back',
    'Forward death',
    'Backward death',
    'Stagger',
    'Attack',
    'Crawl',
    'Ground attack',
    'Go prone',
    'Spit',
    'Scream',
    'Traverse',
    'Climb',
    'Blocked',
    'Pack 8',
    'Crowd 50',
    'Crowd 200',
  ]);
  menu('floor', ['Grid', 'Slope', 'Stairs', 'Curb', 'Uneven', 'Barrier', 'Vehicle', 'Wall']);
  menu('take', ['Blended', ...Object.keys(api.takes || {})]);
  menu('clip', ['Controller', ...Object.keys(ZRIG.clips)]);
  renderer.autoClear = true;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.autoUpdate = true;
  scene.clear();
  scene.background = new T.Color(0x253349);
  scene.fog = new T.FogExp2(0x253349, 0.045);
  const key = new T.DirectionalLight(0xffedda, 3.15),
    rim = new T.DirectionalLight(0xa4dbff, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.normalBias = 0.015;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 34 });
  key.shadow.camera.updateProjectionMatrix();
  rim.position.set(-3, 3, -4);
  scene.add(new T.HemisphereLight(0xe1efff, 0xc1cee5, 1.62), key, key.target, rim);
  const ground = new T.Group();
  scene.add(ground);
  let car;
  try {
    const model = (await new GLTFLoader().loadAsync('models/car_sedan.glb')).scene;
    model.traverse((o) => {
      if (!o.isMesh || car) return;
      const geo = api.carParts(o.geometry, 'sedan');
      car = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ vertexColors: true, color: 0x8baec4, roughness: 0.53, metalness: 0.22 }),
      );
    });
  } catch (err) {
    console.warn('Lab vehicle unavailable', err);
  }
  const trim = new T.MeshStandardMaterial({ color: 0x596d80, roughness: 0.88 }),
    accent = new T.MeshStandardMaterial({ color: 0xd98648 });
  function makeFloor() {
    for (const child of ground.children)
      if (child !== car) {
        child.geometry?.dispose();
        if (child.isGridHelper) child.material.dispose();
      }
    ground.clear();
    WORLD.boxes.length = 0;
    WORLD.labGround = null;
    const kind = $('floor').value;
    const box = (x, z, w, d, h, solid = true) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), h > 0.5 ? accent : trim);
      m.position.set(x, h / 2, z);
      m.castShadow = m.receiveShadow = true;
      ground.add(m);
      if (solid) WORLD.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 0, y1: h });
    };
    const geo = new T.PlaneGeometry(180, 180, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const flat = new T.Mesh(geo, trim);
    flat.receiveShadow = true;
    flat.position.y = -0.003;
    ground.add(flat);
    const grid = new T.GridHelper(160, 160, 0x99afbe, 0x3f5366);
    grid.position.y = 0.001;
    ground.add(grid);
    if (kind === 'Stairs') for (let i = 0; i < 12; i++) box(0, 1.28 + 0.56 * i, 6, 0.56, 0.135 * (i + 1));
    if (kind === 'Curb') box(0, 3, 5, 2.8, 0.17);
    if (kind === 'Barrier' || kind === 'Wall') box(0, 2.3, 6, 0.55, kind === 'Wall' ? 4 : 0.93);
    if (kind === 'Vehicle' && car) {
      car.position.set(0, 0, 0);
      car.scale.setScalar(1);
      const bounds = new T.Box3().setFromObject(car),
        v = bounds.getSize(new V());
      car.scale.set(4.4 / v.x, 1.36 / v.y, 1.85 / v.z);
      car.position.set(
        -0.5 * (bounds.max.x + bounds.min.x) * car.scale.x,
        -bounds.min.y * car.scale.y,
        3 - 0.5 * (bounds.max.z + bounds.min.z) * car.scale.z,
      );
      car.traverse((o) => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
      ground.add(car);
      // The door is wider than the roof. Measurements in metres on the
      // normalized sedan. The outer collision box remains unchanged.
      WORLD.boxes.push({ x0: -2.2, x1: 2.2, z0: 2.075, z1: 3.925, y0: 0, y1: 1.36,
        mantle: { inset: 0.305, drop: 0.137, landing: 0.565, halfWidth: 0.46 } });
    }
    if (kind === 'Slope' || kind === 'Uneven') {
      const height = (x, z) =>
        kind === 'Slope'
          ? Math.max(0, Math.min(1.5, (z - 0.4) * 0.17))
          : 0.105 + 0.057 * Math.sin(z * 3.9 + x * 2) + 0.045 * Math.cos(z * 5.3 - x * 3);
      WORLD.labGround = height;
      const g = new T.PlaneGeometry(20, 48, 100, 480);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.01, 12);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) + 0.004);
      g.computeVertexNormals();
      const m = new T.Mesh(g, trim);
      m.receiveShadow = true;
      ground.add(m);
    }
    api.buildWorldSpatialIndex();
  }
  const A = {
    time: 0,
    count: 0,
    paused: false,
    manual: !!window.__NQ_CAPTURE,
    theta: Math.PI / 2,
    elev: 0.095,
    radius: 3.65,
    center: new V(),
    pan: new V(),
    history: [],
    physics: 0,
    pose: 0,
  };
  let focus, scenario;
  function chooseView(name) {
    A.theta = { side: Math.PI / 2, rear: Math.PI, front: 0, top: 0 }[name];
    A.elev = name === 'top' ? 1.569 : 0.095;
    A.pan.set(0, 0, 0);
  }
  function reset(opt = {}) {
    for (const id of ['breed', 'demo', 'floor', 'speed', 'clip', 'dir'])
      if (opt[id] !== undefined) $(id).value = opt[id];
    scenario = $('demo').value;
    if (opt.view) chooseView(opt.view);
    const n = Number(scenario.split(' ')[1]) || 1,
      count = /Crowd|Pack/.test(scenario) ? n : 1;
    const breed = $('breed').value;
    A.radius = opt.radius ?? (count > 1 ? 9 : breed === 'boss' ? 11 : breed === 'brute' ? 5.6 : 3.65);
    Z.length = 0;
    api.syncRigs();
    makeFloor();
    menu(
      'actor',
      Array.from({ length: count }, (_, i) => String(i + 1)),
    );
    GAME.time = A.time = A.count = 0;
    A.history = [];
    GAME.state = 'lab';
    Object.assign(P, {
      x: 0,
      y: 0,
      z: scenario === 'Climb' ? -10 : scenario === 'Ground attack' ? 2.05 : scenario === 'Attack' ? 3.7 : 100,
      hp: 100,
      dead: false,
    });
    const random = Math.random;
    Math.random = api.mulberry(812);
    A.random = api.mulberry(941);
    try {
      for (let i = 0; i < count; i++) {
        const z = api.spawnZombie(
          breed,
          i ? (((i - 1) % 7) - 3) * 1.25 : 0,
          i ? -1.25 - Math.floor((i - 1) / 7) * 1.25 : 0,
          5,
        );
        Object.assign(z, {
          yaw: 0,
          state: 'walk',
          climbCd: 0,
          atkCd: 0,
          y: 0,
          scale: count > 1 ? z.scale : z.T.scale,
          gait: breed === 'runner' ? 'run' : 'walk',
          phase: 0.15 + i * 2.31,
          idleClip: 'idle',
          outfit: breed,
          seed: count > 1 ? z.seed : 0,
          los: true,
          side: 1,
          flinch: 0,
          legDmg: 0,
          crawl: scenario === 'Crawl' || scenario === 'Ground attack',
          crawlT: 1,
        });
        if (scenario === 'Injured') {
          z.legDmg = z.maxHp * 0.31;
          z.lame = -1;
          z.gait = 'walk_b';
        }
        if ($('take').value !== 'Blended') z.labTake = $('take').value;
        if ($('clip').value !== 'Controller') z.labClip = $('clip').value;
        const r = api.makeRig(z);
        if (!r.labMat) {
          r.labMat = new T.MeshStandardMaterial({
            map: r.mz?.map || null,
            normalMap: r.mz?.normalMap || null,
            vertexColors: !r.mz,
            roughness: 0.78,
          });
          r.mesh.material = r.labMat;
        }
        z.y = api.groundAt(z.x, z.z, 0.15, 0.17 * z.scale);
        z.mv = 0;
        api.poseZombieRig(z, 0, 0);
      }
    } finally {
      Math.random = random;
    }
    focus = Z[0];
    syncUI();
  }
  function syncUI() {
    $('vel').value = (+$('speed').value).toFixed(1);
    $('deg').value = $('dir').value + '°';
    $('play').textContent = A.paused ? 'Play' : 'Pause';
  }
  function tick() {
    const random = Math.random;
    Math.random = A.random;
    try {
      simulateFrame();
    } finally {
      Math.random = random;
    }
  }
  function simulateFrame() {
    const t = (A.time = GAME.time = ++A.count * dt),
      frame = performance.now();
    api.STEPN.n++;
    api.rebuildZombieGrid();
    const cycle = t % 4;
    for (const z of Z) {
      const turn = scenario.startsWith('Turn') && cycle > 1.65 ? +scenario.slice(5) : 0,
        theta = ((+$('dir').value + turn) * Math.PI) / 180;
      let v = +$('speed').value;
      if (scenario === 'Start / stop' && (cycle < 0.45 || cycle > 2.15)) v = 0;
      if (scenario === 'Walk / run') v = cycle < 1.2 || cycle > 3.3 ? 1.4 : 5;
      if (scenario === 'Spit' || scenario === 'Scream') {
        const t = cycle - 1.26;
        z.state = t >= 0 && t <= 1.1 ? (scenario === 'Spit' ? 'attack' : 'roar') : 'walk';
        z.atkT = Math.max(0, Math.min(t / 1.1, 1));
        z.roarT = t;
        if (cycle > 1 && cycle < 2.5) v = 0;
      }
      if (scenario === 'Injured') v *= 0.73;
      if (scenario === 'Go prone') {
        z.crawl = cycle > 0.72 && cycle < 3.21;
        z.lame = 1;
        z.legDmg = z.crawl ? z.maxHp * 0.45 : 0;
        if (cycle > 0.72 && cycle < 1.28 || cycle > 3 && cycle < 3.65) v = 0;
      }
      if (z.crawl) v *= 0.31;
      if (scenario.endsWith('death') && A.count === 55) {
        z.dead = true;
        z.state = 'dying';
        z.fallBack = scenario === 'Backward death';
        z.pitchSign = z.fallBack ? -1 : 1;
        z.pitchV = 1.94 * z.pitchSign;
        z.rollV = 0.38;
        z.dv = [0, 0.2, 2.8 * z.pitchSign];
      }
      if (z.dead) {
        api.updateDying(z, dt);
        continue;
      }
      if (scenario === 'Stagger' && A.count % 240 === 69) {
        z.R.tv = -6;
        z.R.yv = 3.8;
        z.R.lv = 1.8;
        z.stumble = 0.45;
      }
      if (scenario === 'Stagger' && z.stumble > 0) v *= 0.35;
      if ((scenario === 'Recovery' || scenario === 'Fall back') && A.count % 240 === 55) {
        z.downBack = scenario === 'Fall back';
        z.down = 1.45;
        z.stumble = 0.7;
        z.R.lv = 5;
        z.sp = z.mvx = z.mvz = 0;
      }
      z.down = Math.max(0, (z.down || 0) - dt);
      z.stumble = Math.max(0, z.stumble - dt);
      api.updateReact(z, dt);
      if (z.down || z.moveName) v = 0;
      z.speed = Math.max(0.2, +$('speed').value);
      z.request = v;
      if (scenario === 'Climb') {
        api.updateClimber(z, dt, P);
        continue;
      }
      const x = z.x + Math.sin(theta) * 10,
        zz = z.z + Math.cos(theta) * 10;
      if (scenario === 'Traverse' && api.mantle?.(z, { x, z: zz }, dt, 10)) continue;
      const h = api.groundAt(z.x, z.z, z.y + 0.15, 0.2 * z.scale);
      z.floor = h;
      z.y += Math.max(-dt * 5, Math.min(dt * 3, h - z.y));
      api.zLocomote(z, dt, x, zz, v, null, 0.9);
      z.phase += dt * (z.type === 'runner' ? 11 : 5.2);
      if (scenario === 'Attack' || scenario === 'Ground attack') {
        z.tok = true;
        z.atkCd -= dt;
        GAME.state = 'playing';
        if (api.strike) api.strike(z, dt, P, z.crawl ? 1.25 : z.T.reach * z.scale + 0.35);
        else if (P.z - z.z < 1.7) {
          z.state = 'attack';
          z.atkT = Math.min(0.999, z.atkT + dt / 0.85);
        }
        GAME.state = 'lab';
      }
      if (z.labClip) z.atkT = t % 1;
    }
    const mark = performance.now();
    for (const z of Z) api.poseZombieRig(z, dt, t);
    const end = performance.now();
    A.pose += 0.08 * (end - mark - A.pose);
    A.physics += 0.08 * (mark - frame - A.physics);
    A.history.push([focus.x, focus.y + 0.025, focus.z]);
    if (A.history.length > 270) A.history.shift();
  }
  function resize() {
    const w = innerWidth,
      h = innerHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    $('scope').width = w;
    $('scope').height = h;
  }
  function draw() {
    const z = focus;
    if ($('follow').checked) A.center.set(z.x, z.y + (scenario === 'Go prone' ? 0.91 : z.crawl ? 0.43 : 0.93) * z.scale, z.z);
    const target = A.center.clone().add(A.pan);
    cam.position.setFromSphericalCoords(A.radius, Math.PI / 2 - A.elev, A.theta).add(target);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    key.target.position.copy(target);
    key.position.copy(target).add(new V(5, 8, 4));
    // Like the game, advance skinning once per rendered frame. Frame
    // stepping and capture can draw several poses in one browser tick.
    const frame = renderer._nodes.nodeFrame;
    frame.update();
    renderer.info.frame = frame.frameId;
    renderer.render(scene, cam);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const project = (v) => {
      const u = new V(...v).project(cam);
      return [((1 + u.x) * innerWidth) / 2, ((1 - u.y) * innerHeight) / 2];
    };
    function line(points, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const v of points) ctx.lineTo(...project(v));
      ctx.stroke();
    }
    if ($('trail').checked) line(A.history, '#ffbc62');
    if ($('bones').checked) {
      const pt = (b) => new V().setFromMatrixPosition(b.matrixWorld).toArray();
      for (const b of z.rig.mesh.skeleton.bones) if (b.parent?.isBone) line([pt(b.parent), pt(b)], '#8edaff');
    }
    for (const side of ['L', 'R']) {
      const f = z['ft' + side],
        leg = z.motion?.[side];
      if ($('feet').checked) {
        ctx.fillStyle = leg?.locked ? '#5af6ae' : '#ffba73';
        ctx.beginPath();
        ctx.arc(...project(f), 5, 0, 7);
        ctx.fill();
      }
      const palm = z.motion?.prone?.[side];
      const hand = palm?.goal || (leg?.gripW > 0 ? leg.grip : null);
      if ($('targets').checked && hand) {
        const pt = new V(0, -(palm?.reach || 0.342), 0).applyMatrix4(z.rig.B['elbow' + side].matrixWorld);
        line([pt.toArray(), hand.toArray()], '#e5a0f1');
        const [u,v] = project(hand.toArray());
        ctx.strokeStyle = palm?.support || leg.gripW > 0.99 ? '#5af6ae' : '#ffba73';
        ctx.strokeRect(u - 7, v - 7, 14, 14);
      }
      if ($('targets').checked && leg?.ready && leg?.target) {
        const [u, v] = project(leg.target.toArray());
        ctx.strokeStyle = '#ff60ad';
        ctx.strokeRect(u - 8, v - 8, 16, 16);
      }
    }
    const n = z.motion;
    const support = (k) => {
      const palm = n?.prone?.[k];
      if (palm) return palm.support ? 'palm ' : 'reach';
      if (n?.[k].gripW > 0.99) return 'grip ';
      return n?.[k].locked ? 'plant' : 'free ';
    };
    $('readout').textContent = [
      (z.rig.mz?.name || z.type) + '  /  ' + z.rig.cur + '    ' + A.count + ' f',
      'speed ' + (z.mv || 0).toFixed(2) + ' m/s     phase ' + (z.gaitU || 0).toFixed(2),
      'L ' + support('L') + '    R ' + support('R') + '    ' + z.rig.mode,
      'hip   ' + ((z.a[1] - z.y) * 100).toFixed(1) + ' cm    ' + (z.rig.driven ? (z.labTake || 'blended') : z.rig.mode),
      'pose  ' + A.pose.toFixed(2) + ' ms    move ' + A.physics.toFixed(2) + ' ms',
    ].join('\n');
  }
  const restart = () => reset();
  $('speed').value = 1.5;
  $('breed').onchange = () => {
    $('speed').value = $('breed').value === 'runner' ? 4.8 : 1.5;
    reset();
  };
  $('demo').onchange = () => {
    const d = $('demo').value;
    if (d === 'Spit' || d === 'Scream') $('breed').value = d === 'Spit' ? 'spitter' : 'screamer';
    if (d === 'Climb') {
      $('breed').value = 'climber';
      $('dir').value = 180;
    } else $('dir').value = 0;
    $('floor').value = d === 'Climb' || d === 'Blocked' ? 'Wall' : d === 'Traverse' ? 'Barrier' : 'Grid';
    reset();
  };
  $('floor').onchange = restart;
  $('clip').onchange = () => {
    $('take').value = 'Blended';
    reset();
  };
  $('take').onchange = () => {
    const take = api.takes[$('take').value];
    if (take) {
      $('speed').value = take.distance / take.duration;
      $('clip').value = 'Controller';
      $('demo').value = 'Travel';
      $('floor').value = 'Grid';
      $('dir').value = 0;
    }
    reset();
  };
  $('actor').onchange = () => {
    focus = Z[+$('actor').value - 1];
    A.history = [];
  };
  $('speed').oninput = $('dir').oninput = syncUI;
  $('play').onclick = () => {
    A.paused = !A.paused;
    syncUI();
  };
  $('step').onclick = () => {
    A.paused = true;
    tick();
    syncUI();
  };
  $('reset').onclick = restart;
  for (const name of ['front', 'rear', 'side', 'top']) $(name).onclick = () => chooseView(name);
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    if (e.buttons === 1) {
      A.theta -= e.movementX * 0.009;
      A.elev = Math.max(-0.22, Math.min(1.57, A.elev + e.movementY * 0.008));
    } else
      A.pan.add(
        new V(-e.movementX, e.movementY, 0).applyQuaternion(cam.quaternion).multiplyScalar(0.0014 * A.radius),
      );
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    A.radius = Math.min(65, Math.max(0.55, A.radius * Math.exp(0.001 * e.deltaY)));
  };
  addEventListener(
    'keydown',
    (e) => {
      if (e.target.tagName === 'SELECT') return;
      if (e.code === 'Space') $('play').click();
      else if (e.code === 'Period') $('step').click();
      else if (e.code === 'KeyH') $('lab').hidden = $('readout').hidden = !$('lab').hidden;
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
  addEventListener('resize', resize);
  resize();
  reset();
  draw();
  window.lab = Object.assign(A, {
    floorAt: (x, z, h) => api.groundAt(x, z, h + 0.2, 0),
    tick,
    draw,
    reset,
    view: chooseView,
    getActor: () => focus,
  });
  let then = performance.now(),
    acc = 0;
  function loop(now) {
    if (!A.paused) {
      acc += Math.min(0.1, (now - then) / 1000) * +$('rate').value;
      while (acc >= dt) {
        tick();
        acc -= dt;
      }
    }
    then = now;
    draw();
    requestAnimationFrame(loop);
  }
  if (!A.manual) requestAnimationFrame(loop);
}
