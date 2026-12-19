import * as T from 'three/webgpu';
import { openTransit } from '../assets/last-transit/library.js';
const $ = (id) => document.getElementById(id),
  params = new URLSearchParams(location.search);
const lookNames = ['photo', 'neon', 'noir', 'smog', 'amber', 'dawn', 'blackout'];
const labels = {
  asphalt: 'Asphalt',
  brick: 'Red brick',
  concrete: 'Cast concrete',
  rust: 'Rusted metal',
  wood: 'Weathered wood',
  soil: 'Wet soil',
  facade: 'Weathered plaster',
  bark: 'Tree bark',
  shutter: 'Roller shutter',
  stone: 'Stone',
  paint: 'Painted steel',
  plastic: 'Molded plastic',
  glass: 'Smoked glass',
  tile: 'Ceramic tile',
  fabric: 'Woven canvas',
  wet: 'Wet pavement',
};
const ui = { mode: 1, level: 0, mat: false, scene: false, id: 'rescue', spin: false, look: 'photo' };
const format = (x) => x.toLocaleString('en-US'),
  kb = (x) => (x / 1024).toFixed(1) + ' KiB';
const color = (rgb) => new T.Color().fromArray(rgb);
const select = (id, index) =>
  [...$(id).children].forEach((b, i) => {
    b.classList.toggle('on', index === i);
    b.setAttribute('aria-pressed', index === i);
  });
const buttons = (id, fn) => [...$(id).children].forEach((b, i) => (b.onclick = () => fn(i)));
const fields = (id, items) =>
  ($(id).innerHTML = Object.entries(items)
    .map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>')
    .join(''));
const canvas = $('gl'),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.015, 128);
let renderer,
  lib,
  manifest,
  surfaces,
  items,
  objects = [],
  token = 0,
  ready = false,
  rendered = 0;
let yaw = 0.79,
  pitch = 0.269,
  zoom = 1,
  panX = 0,
  panY = 0,
  aspect = 1;
const light = new T.DirectionalLight(),
  fill = new T.HemisphereLight(),
  rim = new T.DirectionalLight(),
  bounce = new T.DirectionalLight();
light.castShadow = true;
Object.assign(light.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.05, far: 24 });
light.shadow.camera.updateProjectionMatrix();
light.shadow.mapSize.set(1536, 1536);
light.shadow.bias = -0.00035;
light.shadow.normalBias = 0.007;
light.shadow.radius = 3;
scene.add(light, rim, fill, bounce);
const floor = new T.Mesh(
  new T.PlaneGeometry(50, 50),
  new T.ShadowMaterial({ opacity: 0.53, transparent: true, depthWrite: false })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
const grid = new T.GridHelper(16, 32, 0x6f939e, 0x799099);
grid.material.transparent = true;
grid.material.opacity = 0.064;
grid.material.depthWrite = false;
const tex = document.createElement('canvas');
tex.width = tex.height = 128;
const ctx = tex.getContext('2d'),
  grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, '#000b');
grad.addColorStop(0.57, '#0007');
grad.addColorStop(1, '#0000');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
const shadow = new T.MeshBasicMaterial({ map: new T.CanvasTexture(tex), transparent: true, depthWrite: false });
const tile = new T.PlaneGeometry(1, 1);
scene.add(grid, floor);
function illuminate() {
  const t = THEMES[ui.look],
    a = (+$('angle').value * Math.PI) / 180,
    day = t.pr === 1;
  const boost = day ? 1 : ui.look === 'blackout' ? 4.5 : ui.look === 'dawn' ? 3.2 : 5.7;
  fill.color.copy(color(t.ambHi));
  fill.groundColor.copy(color(t.ambLo));
  fill.intensity = day ? 2.76 : boost * 2.95;
  light.color.copy(color(t.sun));
  light.intensity = day ? 1.52 : boost * 2.42;
  light.position
    .fromArray(t.sunDir)
    .normalize()
    .applyAxisAngle(new T.Vector3(0, 1, 0), a)
    .multiplyScalar(9);
  rim.position.set(-4, 3, -3);
  rim.color.copy(color(t.rim));
  rim.color.add(color(t.glow).multiplyScalar(0.25));
  rim.intensity = day ? 1.85 : boost * 3.7;
  bounce.position.set(-3, 2, 5);
  bounce.color.copy(color(t.lamp)).add(color(t.ambHi));
  bounce.intensity = day ? 2.28 : ui.look === 'blackout' ? 0.32 : 0.83;
  renderer.toneMappingExposure = (day ? 1.05 : t.expo) * 2 ** Number($('exposure').value);
  $('deg').textContent = $('angle').value + '°';
  $('ev').textContent = Number($('exposure').value).toFixed(2) + ' EV';
  const air = color(t.fog)
    .multiplyScalar(day ? 0.18 : 0.64)
    .addScalar(0.009);
  $('stage').style.setProperty('--air', '#' + air.getHexString());
}
const choices = () => (ui.mat ? surfaces : manifest.assets);
const current = () => choices().find((v) => v.id === ui.id);
function list() {
  items = choices().filter((x) => !$('filter').value || x.category === $('filter').value);
  $('count').textContent = String(items.length).padStart(2, '0');
  $('items').replaceChildren(
    ...items.map((x) => {
      const b = document.createElement('button'),
        img = new Image();
      img.alt = '';
      img.loading = 'lazy';
      img.src = ui.mat ? '../assets/last-transit/' + x.files.c : 'tiles/' + x.id + '.webp';
      b.dataset.id = x.id;
      b.innerHTML = '<span>' + x.name + '<em>' + (ui.mat ? x.size + ' × ' + x.size : x.category) + '</em></span>';
      b.prepend(img);
      b.onclick = () => choose(x.id);
      return b;
    })
  );
}
function category() {
  $('filter').innerHTML =
    '<option value="">' +
    (ui.mat ? 'All surfaces' : 'All categories') +
    '</option>' +
    (ui.mat
      ? ''
      : [...new Set(manifest.assets.map((x) => x.category))].map((c) => '<option>' + c + '</option>').join(''));
  $('filter').disabled = ui.mat;
  list();
  select('tabs', +ui.mat);
}
function reset() {
  yaw = ui.mat
    ? 0.24
    : ui.scene
      ? -0.32
      : ui.id === 'rescue' || ui.id === 'courier' || ui.id === 'sedan'
        ? 0.91
        : 0.55;
  pitch = ui.scene
    ? 0.13
    : ui.mat
      ? 0.12
      : ui.id === 'case' || ui.id === 'trauma' || ui.id === 'kit'
        ? 0.49
        : ['drain', 'notices'].includes(ui.id)
          ? 0.93
          : ui.id === 'mast'
            ? 0.09
            : 0.255;
  zoom = 1;
  panX = panY = 0;
}
function choose(id) {
  ui.scene = false;
  ui.id = id;
  ui.mode = 1;
  reset();
  return show();
}
function move(n) {
  const i = items.findIndex((x) => x.id === ui.id);
  choose(items[(i + n + items.length) % items.length].id);
}
async function sample(x) {
  const flat = $('flat').checked,
    geo = flat ? new T.BoxGeometry(1.7, 1.7, 0.09) : new T.SphereGeometry(0.94, 96, 64);
  let m;
  if ($('channel').value === 'pbr') m = await lib.material(x);
  else m = new T.MeshBasicMaterial({ map: await lib.texture(x.files[$('channel').value], true), toneMapped: false });
  const mesh = new T.Mesh(geo, m);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.ownGeometry = true;
  mesh.userData.ownMaterial = m.isMeshBasicMaterial;
  return mesh;
}
async function build(old, x) {
  const group = new T.Group(),
    seen = new Set();
  let triangles = 0,
    bytes = 0,
    models = 0;
  async function add(id, x = 0, y = 0, z = 0, yaw = 0) {
    const def = manifest.assets.find((a) => a.id === id),
      name = def && old ? 'base-' + def.original : id;
    const level = name.startsWith('base-') ? 0 : ui.level;
    const mesh = await lib.place(name, { x, y, z, yaw, level });
    if (!seen.has(name)) {
      bytes += (await lib.load(name)).def.bytes;
      seen.add(name);
    }
    group.add(mesh);
  }
  if (ui.mat) {
    group.add(await sample(x));
    bytes = x.bytes;
  } else if (ui.scene) {
    // Local origin at (-3.4, 0, 12.5). The shelter roof is the same mesh in both views.
    await Promise.all([
      add('base-shelter'),
      add('bench-broken', 0, 0, 0, Math.PI),
      add('case', -0.52, 0.04, 0, 0.12),
      add('case', 0.16, 0.04, 0, 0.12),
      add('trauma', -0.06, 0.02, 0.62),
      add('bin', -1.85, 0, 0.2),
    ]);
  } else await add(x.id);
  group.traverse((m) => {
    if (!m.isMesh) return;
    triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
    models++;
    if ($('wire').checked) {
      if (m.userData.ownMaterial) m.material.dispose();
      m.material = new T.MeshBasicMaterial({ wireframe: true, color: old ? 0xe7ecee : 0x86ffd9 });
      m.userData.ownMaterial = true;
    }
  });
  const bounds = new T.Box3().setFromObject(group),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  return { group, size, center, triangles, bytes, models };
}
function release(list) {
  for (let { group } of list) {
    group.removeFromParent();
    group.traverse((m) => {
      if (m.userData.ownGeometry) m.geometry.dispose();
      if (m.userData.ownMaterial) m.material.dispose();
    });
  }
}
async function show() {
  const ticket = ++token;
  ready = false;
  const x = current(),
    compare = ui.mode === 2,
    old = ui.mode === 0;
  $('scene').classList.toggle('on', ui.scene);
  $('scene').innerHTML = ui.scene ? 'Exit scene  ×' : 'Sector 7 &nbsp; ↗';
  $('modes').hidden = ui.mat || (!ui.scene && !x.original);
  $('mapUI').hidden = !ui.mat;
  $('lod').hidden = ui.mat;
  $('tags').hidden = !compare;
  select('modes', ui.mode);
  select('lod', ui.level);
  for (let b of $('lod').children) b.disabled = old;
  for (const b of $('items').children) {
    const active = b.dataset.id === ui.id && !ui.scene;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', active);
    if (active) b.scrollIntoView({ block: 'nearest' });
  }
  $('code').textContent = ui.scene
    ? 'Sector 7 Plaza  /  A3'
    : (ui.mat ? 'Surface' : x.category) + '   /   ' + String(choices().indexOf(x) + 1).padStart(2, '0');
  document.querySelector('h1').textContent = ui.scene ? 'Last departure' : x.name;
  const status = $('loading');
  status.textContent = 'Loading…';
  status.hidden = false;
  try {
    const fresh = await Promise.all((compare ? [true, false] : [old]).map((bool) => build(bool, x)));
    if (ticket !== token) {
      release(fresh);
      return;
    }
    release(objects);
    objects = fresh;
    const scale = 2 / Math.max(...objects.map((o) => o.size.length()));
    for (const o of objects) {
      o.group.scale.setScalar(scale);
      o.group.position.copy(o.center).multiplyScalar(-scale);
      const pad = new T.Mesh(tile, shadow);
      pad.rotation.x = -Math.PI / 2;
      pad.position.copy(o.center);
      pad.position.y -= o.size.y / 2 - 0.0007;
      pad.scale.set(Math.max(o.size.x, 0.24) * 1.42, Math.max(o.size.z, 0.24) * 1.42, 1);
      o.group.add(pad);
      scene.add(o.group);
    }
    const last = objects.at(-1),
      base = -(last.size.y * scale) / 2;
    floor.position.y = base - 0.003;
    grid.position.y = base - 0.006;
    const data = {
      Triangles: objects.map((o) => format(o.triangles)).join(' → '),
      'Asset files': objects.map((o) => kb(o.bytes)).join(' → '),
    };
    if (!ui.mat && !old) data['Shared maps'] = kb(manifest.atlas.bytes);
    data['Textures'] = old ? 'Vertex tint' : ui.mat ? '512² × 4' : '1,024² × 4';
    if (!ui.mat)
      data['W × H × D'] =
        last.size
          .toArray()
          .map((v) => v.toFixed(2))
          .join(' × ') + ' m';
    else data['Tile width'] = x.metres + ' m';
    fields('stats', data);
    $('note').textContent = ui.scene
      ? 'South shelter at (−3.4, 12.5). Isolated set with a nearby bin.'
      : ui.mat
        ? 'Base color, OpenGL normal, packed ORM and height. Height is available separately.'
        : (old
            ? 'Original mesh with studio lighting and vertex colors. '
            : compare
              ? 'Original on left. Same camera and scale. '
              : '') + x.placement;
    status.hidden = true;
    ready = true;
  } catch (e) {
    if (ticket === token) {
      status.hidden = false;
      status.textContent = e.message;
    }
    console.error(e);
    throw e;
  }
}
function size() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  aspect = w / h;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
let lastFrame = 0,
  fpsAt = 0;
function draw(t = performance.now()) {
  const dt = Math.min(0.1, (t - lastFrame) / 1000);
  lastFrame = t;
  if (ui.spin) yaw += dt * 0.4;
  const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
    along = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const up = new T.Vector3().crossVectors(along, right),
    aim = right.clone().multiplyScalar(panX).addScaledVector(up, panY);
  const compare = objects.length === 2;
  const o = objects.at(-1);
  let dist = 5;
  if (o) {
    const s = o.size.clone().multiplyScalar(o.group.scale.x),
      width = Math.hypot(s.x, s.z),
      height = s.y + width * Math.abs(Math.sin(pitch));
    const extent = Math.max((width * (compare ? 2.3 : 1)) / aspect, height * 1.32, 1.28);
    dist = Math.max(2.25, extent * 2.09 + 0.48) * zoom;
    for (let [k, q] of objects.entries()) {
      q.group.position.copy(q.center).multiplyScalar(-q.group.scale.x);
      if (compare) q.group.position.addScaledVector(right, (k ? 1 : -1) * width * 0.565);
    }
  }
  camera.position.copy(aim).addScaledVector(along, dist);
  camera.lookAt(aim);
  renderer.info.reset();
  renderer.render(scene, camera);
  rendered++;
  if (t - fpsAt > 550) {
    const fps = (rendered * 1000) / (t - fpsAt);
    $('fps').textContent = Math.round(fps) + ' FPS';
    fpsAt = t;
    rendered = 0;
    const info = renderer.info;
    fields('perf', {
      'Frame interval': (1000 / fps).toFixed(2) + ' ms',
      Draws: info.render.drawCalls,
      'Submitted tris': format(info.render.triangles),
      'Loaded textures': info.memory.textures,
      Geometries: info.memory.geometries,
    });
  }
}
function controls() {
  $('filter').onchange = () => {
    list();
    choose(items[0].id);
  };
  buttons('tabs', (i) => {
    ui.mat = !!i;
    category();
    choose(items[0].id);
  });
  buttons('modes', (i) => {
    ui.mode = i;
    show();
  });
  buttons('lod', (i) => {
    ui.level = i;
    show();
  });
  $('spin').onclick = () => {
    $('spin').classList.toggle('on', (ui.spin = !ui.spin));
    $('spin').textContent = ui.spin ? 'Ⅱ   Pause' : '▷   Rotate';
  };
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  $('reset').onclick = reset;
  $('scene').onclick = () => {
    if (ui.mat) {
      ui.mat = false;
      ui.id = 'rescue';
      category();
    }
    ui.scene = !ui.scene;
    ui.mode = 1;
    reset();
    show();
  };
  $('grid').onchange = () => (grid.visible = $('grid').checked);
  for (let id of ['wire', 'channel', 'flat']) $(id).onchange = show;
  for (let id of lookNames) $('look').add(new Option(THEMES[id].name, id));
  $('look').onchange = () => {
    ui.look = $('look').value;
    illuminate();
  };
  $('angle').oninput = $('exposure').oninput = illuminate;
  const points = new Map(),
    zoomBy = (k) => (zoom = T.MathUtils.clamp(zoom * k, 0.22, 3.4));
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
  };
  canvas.onlostpointercapture = canvas.onpointercancel = canvas.onpointerup = (e) => points.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.clientX,
      dy = e.clientY - p.clientY;
    if (points.size === 2) {
      const q = [...points.values()].find((x) => x.pointerId !== e.pointerId);
      const d = (r) => Math.max(1, Math.hypot(q.clientX - r.clientX, q.clientY - r.clientY));
      zoomBy(d(p) / d(e));
    } else if (e.buttons === 2 || e.shiftKey) {
      panX -= dx * 0.004 * zoom;
      panY += dy * 0.004 * zoom;
    } else {
      yaw -= dx * 0.009;
      pitch = T.MathUtils.clamp(pitch + dy * 0.007, -1.5, 1.5);
    }
    points.set(e.pointerId, e);
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.001));
  };
  window.onkeydown = (e) => {
    if (/INPUT|SELECT|BUTTON/.test(e.target.tagName)) return;
    const fn = { ArrowRight: () => move(1), ArrowLeft: () => move(-1), ' ': () => $('spin').click(), r: reset }[
      e.key
    ];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };
}
async function boot() {
  renderer = new T.WebGPURenderer({ canvas, alpha: true, antialias: true, forceWebGL: params.get('api') === 'gl' });
  await renderer.init();
  renderer.info.autoReset = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  $('gpu').textContent = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  lib = await openTransit();
  manifest = lib.manifest;
  surfaces = (await lib.surfaces()).filter((x) => x.id !== 'transit').map((x) => ({ ...x, name: labels[x.id] }));
  controls();
  category();
  size();
  new ResizeObserver(size).observe(canvas);
  illuminate();
  if (manifest.assets.some((a) => a.id === params.get('asset'))) ui.id = params.get('asset');
  reset();
  await show();
  await renderer.setAnimationLoop(draw);
  if (params.has('review'))
    window.transit = {
      T,
      scene,
      camera,
      renderer,
      lib,
      ui,
      choose,
      show,
      draw,
      reset,
      get ready() {
        return ready;
      },
      get objects() {
        return objects;
      },
    };
}
boot().catch((e) => {
  $('loading').textContent = e.message;
  console.error(e);
});

function captureLook(i) {
  select('captureLook', i);
  const prefix = 'captures/' + (i ? 'neon' : 'photo');
  $('old').src = prefix + '-before.webp';
  $('new').src = prefix + '-after.webp';
}
buttons('captureLook', captureLook);
$('city').onclick = () => {
  captureLook(ui.look === 'neon' ? 1 : 0);
  $('captures').showModal();
};
$('dismiss').onclick = () => $('captures').close();
$('wipe').oninput = () => $('split').style.setProperty('--wipe', $('wipe').value + '%');
