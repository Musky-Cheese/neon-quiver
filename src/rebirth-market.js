/* Port and market use the same static city shader and batched, reusable meshes.
   The near geometry is built once per recipe, not per stall or container. Keep
   large silhouettes resident farther than the palm-sized stock on a countertop. */
const COMMERCE = { recipes: new Map(), placements: [], batch: null };
function commerceInstance(key, x, y, z, yaw, draw, range = 40, distant = null) {
  let recipe = COMMERCE.recipes.get(key);
  if (!recipe) {
    // Local coordinates aren't city coordinates. Fixtures are placed separately
    // at the world positions, never at the origin of the prototype.
    const saved = GEO_EMIT;
    GEO_EMIT = null;
    try {
      const make = fn => { const g = new Geo(); fn(g); return g.build(); };
      recipe = [make(draw)];
      if (distant) recipe.push(make(distant));
      COMMERCE.recipes.set(key, recipe);
    } finally { GEO_EMIT = saved; }
  }
  const placement = { x, y, z, yaw, range, recipe, lod: 0 };
  COMMERCE.placements.push(placement);
  return placement;
}
function buildCommerceBatches() {
  const { recipes, placements } = COMMERCE;
  if (!placements.length) return;
  let vertices = 0, indices = 0;
  for (const list of recipes.values()) for (const g of list) {
    vertices += g.attributes.position.count; indices += g.index.count;
  }
  const batch = new THREE.BatchedMesh(placements.length, vertices, indices, MAT.static);
  for (const list of recipes.values()) for (let i = 0; i < list.length; i++) list[i] = batch.addGeometry(list[i]);
  for (const p of placements) {
    p.id = batch.addInstance(p.recipe[0]);
    batch.setMatrixAt(p.id, new THREE.Matrix4().makeRotationY(p.yaw).setPosition(p.x, p.y, p.z));
  }
  batch.computeBoundingSphere();
  batch.name = 'containers-and-vendors'; batch.matrixAutoUpdate = false;
  batch.castShadow = true; batch.receiveShadow = true; batch.userData.streamRadius = 1e5;
  COMMERCE.batch = batch; scene.add(batch); WORLD_MESHES.push(batch);
}
function updateCommerceLODs(cam) {
  const { batch, placements } = COMMERCE;
  if (!batch) return;
  const scale = SETTINGS.quality === 1 ? 0.74 : SETTINGS.quality === 3 ? 1.18 : 1;
  for (const p of placements) {
    const r = p.range * scale * (p.lod ? 1 : 1.17);
    const next = (cam[0] - p.x) ** 2 + (cam[2] - p.z) ** 2 + (cam[1] - p.y) ** 2 < r * r ? 0 : 1;
    if (next === p.lod) continue;
    if (p.recipe.length > 1) batch.setGeometryIdAt(p.id, p.recipe[next]);
    else batch.setVisibleAt(p.id, !next);
    p.lod = next;
  }
}

// Small local-space geometry vocabulary shared by both districts.
function commerceKit(g) {
  const m = M4.create();
  const box = (x, y, z, w, h, d, c, mat = 0, e = 0, ry = 0, rx = 0, rz = 0) =>
    g.box(M4.trs(m, x, y, z, rx, ry, rz, w, h, d), c, e, mat);
  const bar = (a, b, w, c, mat = 4, d = w) => g.box(M4.align(m, ...a, ...b, w, d), c, 0, mat);
  const tube = (pts, r, c, mat = 4, e = 0, count = 6) =>
    g.tube(pts, typeof r === 'number' ? pts.map(() => r) : r, c, e, mat, count, false);
  const lathe = (x, y, z, profile, c, mat = 0, seg = 12, e = 0, rx = 0) =>
    g.lathe(pT(m, x, y, z, 0, rx), profile, c, e, mat, seg, true, true);
  const egg = (x, y, z, w, h, d, c, mat = 0, e = 0, ry = 0, rx = 0) =>
    g.sphere(M4.trs(m, x, y, z, rx, ry, 0, w, h, d), c, e, mat, 8, 5);
  const cylinder = (x, y, z, w, h, c, mat = 0, e = 0, rx = 0, seg = 10) =>
    g.cyl(M4.trs(m, x, y, z, rx, 0, 0, w, h, w), c, e, mat, seg);
  return { m, box, bar, tube, lathe, egg, cylinder };
}
const MARKET_SHOPS = [
  ['BROTH CLUB', 'MISO   /   SPICY PORK', '#c64224', [0.57, 0.063, 0.018]],
  ['COAL & SALT', 'CHICKEN   /   LEEK', '#dc742d', [0.17, 0.044, 0.018]],
  ['PLUM STEAM', 'SHRIMP   /   CHIVE', '#cd5363', [0.52, 0.041, 0.096]],
  ['JADE LEAF', 'OOLONG   /   MATCHA', '#398875', [0.038, 0.24, 0.205]],
  ['TIDE N° 7', 'PIER   7   /   FRESH CATCH', '#4287ac', [0.027, 0.116, 0.27]],
  ['ORCHARD', 'CITRUS   /   GREENS', '#b5773e', [0.46, 0.192, 0.022]],
  ['ROOT & PETAL', 'BOTANICALS   /   TONICS', '#987248', [0.192, 0.055, 0.03]],
  ['BYTE REPAIR', 'RADIO   /   PARTS', '#54799c', [0.084, 0.115, 0.185]],
];
const MK_OAK = [0.31, 0.128, 0.051], MK_TEA = [0.084, 0.039, 0.022], MK_STEEL = [0.335, 0.362, 0.372],
  MK_INK = [0.024, 0.02, 0.028], MK_IVORY = [0.8, 0.696, 0.49], MK_BAMBOO = [0.64, 0.32, 0.117];
function marketPanel(kind) {
  const [title, sub, accent] = MARKET_SHOPS[kind];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d'), rand = mulberry(1700 + kind);
  c.fillStyle = accent; c.fillRect(0, 0, 512, 128);
  c.fillStyle = ['#4b1712', '#251a18', '#431f29', '#17322c', '#102c3e', '#4d2713', '#242014', '#161f32'][kind];
  c.fillRect(6, 6, 500, 116);
  c.strokeStyle = accent; c.lineWidth = 3;
  if (kind % 2 === 0) c.strokeRect(13, 13, 486, 102);
  c.fillStyle = '#fff1d6';
  c.font = kind === 3 || kind === 6 ? 'bold 49px Georgia, serif' : kind === 7 ? 'bold 54px monospace' : '700 54px "Quiver Cn", sans-serif';
  c.textAlign = 'center'; c.fillText(title, 256, 68, 434);
  c.fillStyle = kind === 4 || kind === 7 ? '#b6ebff' : '#ffbd83'; c.font = '700 23px "Quiver Cn",sans-serif'; c.fillText(sub, 256, 98, 392);
  for (const x of [26, 486]) {
    c.fillStyle = accent; c.beginPath(); c.arc(x, 64, 7, 0, TAU); c.fill();
    c.fillStyle = '#f4daab'; c.fillRect(x - 3, 63, 6, 2);
  }
  c.fillStyle = '#381809';
  for (let i = 0; i < 900; i++) {
    c.globalAlpha = rand() * 0.27; c.fillRect(rand() * 512, rand() ** 4 * 128, 0.5 + rand() * 2, rand() ** 4 * 86);
  }
  return canvasTex(cv);
}

// Folded, lined cloth. Each fold follows the hanging curve and receives light
// on either face. Slack is zero at every corner, greatest in unsupported spans.
function marketCloth(g, point, cols, nx, nz, slack = 1) {
  const start = g.i.length;
  for (const side of [1, -1]) {
    const base = g.n;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / nz, p = point(u, v), a = point(u + 0.002, v), b = point(u, v + 0.002);
      for (let k = 0; k < 3; k++) { a[k] -= p[k]; b[k] -= p[k]; }
      const n = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]];
      const len = Math.hypot(...n) || 1;
      const c = cols(i, j), billow = Math.sin(Math.PI * v) * Math.sin(Math.PI * u);
      g._vert(null, ...p, ...n.map(f => f * side / len), c, slack * billow, 35);
      if (!i || !j) continue;
      const k = base + j * (nx + 1) + i;
      g.i.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
    }
  }
  g._fixWinding(start);
}
function marketShade(g, color, n) {
  const { box, bar, tube } = commerceKit(g);
  const slope = n % 3 === 0 ? 0.44 : 0.31;
  const cover = (u, v) => [
    (u - 0.5) * 3.94,
    3.05 - slope * v - 0.135 * Math.sin(v * Math.PI) + (0.65 + 0.35 * v) * Math.cos(u * TAU * 7) * 0.022,
    -1.35 + 3.1 * v,
  ];
  marketCloth(g, cover, (i, j) => !j || j === 6 || !i || i === 28 ? MK_BAMBOO : color, 28, 6, 0.32);
  for (const u of [0.02, 0.5, 0.98]) {
    const pts = Array.from({ length: 9 }, (_, k) => cover(u, k / 8));
    tube(pts, 0.011, MK_TEA, 13);
  }
  for (const v of [0, 1]) {
    const [, y, z] = cover(0, v);
    box(0, y - 0.053, z, 3.96, 0.056, 0.056, MK_TEA, 13);
  }
  const front = cover(0, 1)[1];
  for (const s of [-1, 1]) {
    bar([1.76 * s, 2.08, 1.18], [1.76 * s, front - 0.07, 1.75], 0.048, MK_STEEL);
    bar([1.76 * s, 2.28, -1.12], [1.76 * s, 3, -1.35], 0.055, MK_STEEL);
    // Short split curtains leave an open view of the vendor's worktop.
    for (let i = 0; i < 2; i++) {
      const a = 1.02 + i * 0.49;
      marketCloth(g, (u, v) => [
        (a + 0.47 * u) * s + v * 0.03, front - v * (0.57 + n % 2 * 0.18 + 0.034 * Math.sin(TAU * u)),
        1.75 + v * (0.052 * Math.sin(1 + TAU * u) + 0.06),
      ], (ix, iz) => iz === 4 ? MK_IVORY : color, 6, 5, 0.45);
    }
  }
}

function marketGoods(g, n, shift = 0) {
  const { m, box, bar, tube, lathe, egg, cylinder } = commerceKit(g);
  const oak = MK_OAK, ink = MK_INK, steel = MK_STEEL, bamboo = MK_BAMBOO, ivory = MK_IVORY, tea = MK_TEA,
    chili = [0.76, 0.046, 0.019], green = [0.124, 0.38, 0.052], jade = [0.12, 0.34, 0.28],
    porcelain = [0.735, 0.82, 0.75], copper = [0.57, 0.21, 0.065], gold = [0.86, 0.41, 0.05];
  const rand = mulberry(4127 + 3 * n + shift);
  const bowl = (x, y, z, filled = true) => {
    lathe(x, y, z, [[0.088, 0], [0.093, 0.028], [0.15, 0.061], [0.206, 0.151], [0.202, 0.171, jade],
      [0.193, 0.171, porcelain], [0.184, 0.14, filled ? copper : porcelain]], porcelain, 15, 16);
    if (!filled) return;
    // Noodles, half an egg, sliced scallions and a nori sheet.
    const noodles = [];
    for (let k = 0; k < 17; k++) noodles.push([x + (k - 8) * 0.012, y + 0.147 + k * 0.0006, z + Math.sin(k * 1.52) * 0.106]);
    tube(noodles, 0.012, ivory, 0);
    egg(x - 0.084, y + 0.155, z + 0.057, 0.114, 0.04, 0.085, ivory);
    egg(x - 0.084, y + 0.174, z + 0.057, 0.068, 0.018, 0.055, gold);
    box(x - 0.048, y + 0.197, z - 0.115, 0.113, 0.125, 0.01, [0.015, 0.053, 0.028], 0, 0, 0.18, -0.22);
    for (let i = 0; i < 5; i++) cylinder(x + rand() * 0.119, y + 0.158, z + (rand() - 0.5) * 0.147, 0.028, 0.018, green);
    for (const a of [0, 0.04]) bar([x + a + 0.047, y + 0.151, z], [x + a + 0.225, y + 0.408, z - 0.138], 0.011, bamboo, 13);
  };
  const jar = (x, y, z, c, cap, r = 0.07, h = 0.22) =>
    lathe(x, y, z, [[r * 0.86, 0], [r, 0.02], [r, h * 0.25], [r * 1.004, h * 0.28, ivory],
      [r * 1.004, h * 0.61, ivory], [r, h * 0.63], [r, h * 0.77], [r * 0.6, h * 0.84],
      [r * 0.62, h * 0.87, cap], [r * 0.62, h, cap]], c, 15, 8);
  const scale = x => {
    box(x, 1.068, 0.96, 0.5, 0.15, 0.44, steel, 4);
    cylinder(x, 1.184, 0.96, 0.4, 0.064, porcelain, 4);
    box(x, 1.073, 1.186, 0.265, 0.08, 0.013, ink);
    box(x - 0.06, 1.08, 1.197, 0.119, 0.029, 0.009, [0.155, 0.79, 0.52], 0, 0.7);
  };
  const stockpot = (x, z, r) => {
    lathe(x, 1, z, [[r * 0.94, 0], [r, 0.035], [r, 0.414], [r + 0.017, 0.422],
      [r + 0.017, 0.451], [r - 0.02, 0.451], [r - 0.02, 0.38, copper]], steel, 4, 16);
    for (const s of [-1, 1]) tube([[x + s * r, 1.28, z], [x + s * (r + 0.102), 1.31, z], [x + s * (r + 0.102), 1.31, z + 0.09], [x + s * r, 1.28, z + 0.09]], 0.018, ink);
    tube([[x + 0.042, 1.332, z], [x - 0.13, 1.69, z - 0.08], [x - 0.156, 1.767, z - 0.08]], 0.016, steel);
  };
  if (n === 8) { bowl(0, 0, 0); jar(0.25, 0, -0.23, tea, chili); return; }
  if (n === 0) {
    stockpot(-1.19, 1.014, 0.295);
    for (let i = 0; i < 3; i++) bowl(-0.48 + 0.55 * i, 1, 1.1 - i * 0.059, i < 2 || shift);
    for (let i = 0; i < 3; i++) jar(1 + i * 0.16, 1, 1.04, i ? tea : chili, i ? gold : chili);
    for (let i = 0; i < 6; i++) bowl(-1.22 + (i % 3) * 0.49, 1.31 + Math.floor(i / 3) * 0.118, -0.86, false);
    for (let i = 0; i < 4; i++) {
      const x = 0.53 + i * 0.233;
      tube([[x, 2.28, -0.74], [x, 1.855, -0.692]], 0.018, steel);
      egg(x, 1.83, -0.69, 0.138, 0.198, 0.062, steel, 4);
    }
  } else if (n === 1) {
    // A brazier's grate is open between the skewers so coals show through.
    box(-0.38, 1.06, 0.98, 1.974, 0.12, 0.652, ink, 4);
    for (const s of [-1, 1]) box(-0.38, 1.163, 0.98 + s * 0.31, 1.974, 0.14, 0.049, steel, 4);
    for (let i = 0; i < 29; i++)
      egg(-1.23 + (i % 10) * 0.185, 1.13, 0.793 + Math.floor(i / 10) * 0.18, 0.221, 0.12, 0.148, [0.78, 0.061, 0.008], 0, rand() * 2.8);
    for (let i = 0; i < 8; i++) {
      const x = -1.19 + i * 0.225;
      bar([x, 1.238, 0.582], [x, 1.238, 1.513], 0.015, bamboo, 13);
      for (let j = 0; j < 5; j++) {
        const c = j % 2 ? i % 2 ? green : gold : i % 3 ? [0.72, 0.215, 0.063] : chili;
        egg(x, 1.251, 0.72 + j * 0.134, 0.141 + rand() * 0.045, 0.114, 0.138, c, 15, 0, rand());
      }
    }
    box(1.14, 1.036, 0.999, 0.76, 0.072, 0.528, steel, 4);
    for (const s of [-1, 1]) bar([0.95, 1.102, 1.214], [1.357 + s * 0.066, 1.102, 0.844 + s * 0.08], 0.024, steel, 4, 0.047);
    for (let i = 0; i < 7; i++) jar(-1.18 + 0.229 * i, 1.31, -0.839, [tea, chili, copper][i % 3], ink);
    // Flared extraction hood with a round elbow through the canvas.
    g.rbox(pT(m, -0.45, 2.222, 0.482), 2.11, 0.356, 0.74, 0.04, steel, 0, 4, 1, [0.53, 0.65]);
    box(-0.45, 2.034, 0.482, 2.131, 0.05, 0.786, ink, 4);
    tube([[-0.45, 2.37, 0.482], [-0.45, 3.212, 0.482], [-0.45, 3.36, 0.29], [-0.45, 3.36, -0.114]], 0.18, steel, 4, 0, 10);
  } else if (n === 2) {
    const steamer = (x, z, count, closed) => {
      for (let j = 0; j < count; j++) lathe(x, 1 + j * 0.124, z, [
        [0.261, 0, oak], [0.276, 0.019], [0.276, 0.098], [0.282, 0.105, oak], [0.282, 0.124, bamboo],
        [0.258, 0.124], [0.258, 0.081, ivory]], bamboo, 13, 18);
      const y = 1 + count * 0.124;
      if (closed) {
        lathe(x, y, z, [[0.279, 0], [0.28, 0.041], [0.24, 0.084], [0.023, 0.125]], bamboo, 13, 16);
        tube([[x - 0.071, y + 0.1, z], [x - 0.052, y + 0.17, z], [x + 0.053, y + 0.17, z], [x + 0.069, y + 0.1, z]], 0.016, oak, 13);
      } else for (let i = 0; i < 7; i++) {
        const a = i / 6 * TAU, r = i < 6 ? 0.16 : 0;
        lathe(x + Math.sin(a) * r, y - 0.043, z + Math.cos(a) * r,
          [[0.044, 0], [0.064, 0.031], [0.055, 0.068], [0.017, 0.093], [0.027, 0.117]], ivory, 0, 8);
      }
    };
    steamer(-1.202, 1.046, 4, true); steamer(-0.551, 1.021, 2, false);
    steamer(0.061, 0.954, 1, false); steamer(0.734, 1.008, 3, shift);
    box(1.346, 1.023, 1, 0.442, 0.045, 0.41, ivory);
    cylinder(1.37, 1.108, 1.047, 0.08, 0.62, bamboo, 13, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) jar(-1.19 + i * 0.36, 1.31, -0.89, i % 2 ? green : copper, oak, 0.137, 0.33);
  } else if (n === 3) {
    for (let i = 0; i < 3; i++) {
      const x = -0.997 + i * 1.01, c = [jade, porcelain, copper][i];
      lathe(x, 1, 0.881, [[0.13, 0], [0.188, 0.05], [0.194, 0.16], [0.129, 0.242],
        [0.121, 0.261, gold], [0.112, 0.298, c], [0.025, 0.328], [0.032, 0.37, gold]], c, 15, 16);
      tube([[x + 0.135, 1.081, 0.881], [x + 0.245, 1.14, 0.881], [x + 0.301, 1.26, 0.881], [x + 0.379, 1.293, 0.881]], [0.074, 0.052, 0.031, 0.037], c, 15);
      tube([[x - 0.12, 1.07, 0.881], [x - 0.24, 1.09, 0.881], [x - 0.273, 1.207, 0.881], [x - 0.148, 1.209, 0.881]], 0.024, c, 15);
      for (const s of [-1, 1]) lathe(x + s * 0.151, 1, 1.257, [[0.047, 0], [0.079, 0.107], [0.076, 0.12, gold], [0.07, 0.1, tea]], c, 15);
    }
    for (let i = 0; i < 8; i++) jar(-1.2 + i * 0.334, 1.31, -0.869, i % 2 ? tea : jade, bamboo, 0.112, 0.317);
  }
  else if (n === 4) {
    // Raked ice bed. The forked tails and gills sit in profile from eye height.
    const ice = [0.524, 0.821, 0.962], silver = [0.53, 0.63, 0.65], tilt = 0.494;
    const bed = z => 1.077 + Math.tan(tilt) * (1.352 - z);
    box(-0.34, 1.183, 0.679, 2.43, 0.363, 0.073, steel, 4);
    box(-0.34, 1.22, 1, 2.428, 0.092, 0.821, ice, 15, 0.117, 0, tilt);
    for (const d of [-1, 1]) {
      box(-0.34 + d * 1.214, 1.249, 1, 0.037, 0.193, 0.845, steel, 4, 0, 0, tilt);
      const z = 1 + d * 0.372;
      box(-0.34, bed(z) - 0.037, z, 2.44, 0.157, 0.032, steel, 4);
      box(-0.34, bed(z), z + d * 0.019, 2.41, 0.027, 0.012, ice, 15, 0.66);
    }
    for (let i = 0; i < 43; i++) {
      const z = 0.693 + rand() * 0.577;
      box(-1.46 + rand() * 2.239, bed(z) - 0.024, z, 0.081, 0.087, 0.079, i % 3 ? ice : porcelain, 15, 0.1, rand(), rand());
    }
    for (let k = 0; k < 6; k++) {
      const x = -1.12 + (k % 3) * 0.714 + rand() * 0.102 + (k > 2 ? .108 : 0), z = (k < 3 ? 0.81 : 1.179) + rand() * 0.093;
      const length = 0.739 + rand() * 0.265, slope = (rand() - 0.5) * 0.41, sign = (k+shift)%5 < 2 ? -1 : 1;
      const c = (k + shift) % 3 ? [0.031, 0.197, 0.248] : [0.634, 0.077, 0.021];
      const pt = (u, v = 0, w = 0) => [x + sign * u * length, bed(z) + 0.086 + v * 0.743 - w * 0.675 + slope * u, z + v * 0.675 + w * 0.743];
      tube([pt(-0.251), pt(-0.165), pt(0), pt(0.174), pt(0.283), pt(0.345)],
        [0.021, 0.053, 0.11, 0.107, 0.059, 0.012], silver, 4, 0.053, 12);
      tube([pt(-0.267, 0.006), pt(-0.169, 0.039), pt(0, 0.063), pt(0.155, 0.06), pt(0.283, 0.043)],
        [0.013, 0.042, 0.067, 0.068, 0.028], c, 15, 0.089, 10);
      const start = g.i.length;
      for (const s of [-1, 1]) {
        g.quad(null, pt(-0.212, s * 0.023), pt(-0.389, s * 0.139), pt(-0.336, 0), pt(-0.205), [0, 0.675, 0.743], c, 0.075, 15);
      }
      g.quad(null, pt(-0.118, 0.072), pt(-0.139, 0.182), pt(0.018, 0.121), pt(0.071, 0.072), [0, 0.675, 0.743], c, 0.063, 15);
      g._fixWinding(start);
      tube([pt(0.195, 0.074, 0.084), pt(0.158, 0, 0.122), pt(0.198, -0.063, 0.083)], 0.009, c, 15);
      egg(...pt(0.245, 0.029, 0.084), 0.057, 0.059, 0.059, gold, 15);
      egg(...pt(0.245, 0.029, 0.099), 0.042, 0.041, 0.043, ink, 15);
    }
    scale(1.211);
    for (let k = 0; k < 6; k++) {
      const x = -1.194 + 0.448 * k;
      box(x, 1.452, -0.85, 0.425, 0.292, 0.348, k % 2 ? jade : silver, 15);
      box(x, 1.461, -0.666, 0.223, 0.08, 0.015, ivory);
      box(x, 1.558, -0.668, 0.406, 0.026, 0.012, ink);
    }
  } else if (n === 5) {
    for (let i = 0; i < 3; i++) {
      const x = -1.142 + 0.827 * i;
      for (const s of [-1, 1]) {
        box(x, 1.09, 1 + s * 0.339, 0.783, 0.136, 0.033, bamboo, 13);
        box(x + s * 0.385, 1.14, 1, 0.046, 0.285, 0.696, oak, 13);
        box(x + s * 0.353, 1.115, 1.36, 0.079, 0.203, 0.021, oak, 13);
      }
      const fruit = [chili, [0.865, 0.297, 0.018], green][(i + shift) % 3];
      for (let j = 0; j < 20; j++) {
        const px = x + ((j % 4) - 1.5) * 0.173 + rand() * 0.018, py = 1.088 + (j >= 12 ? 0.13 : 0), pz = 0.806 + (j % 12 / 4 | 0) * 0.189 + (j >= 12 ? 0.076 : 0);
        egg(px, py, pz, 0.168, 0.156, 0.171, fruit.map(v => v * (0.83 + rand() * 0.24)), 15);
        if (j > 11) egg(px + 0.021, py + 0.08, pz, 0.078, 0.029, 0.039, green, 0, 0, rand() * 2);
      }
    }
    scale(1.309);
    for (let i = 0; i < 12; i++) {
      const x = -1.4 + 0.25 * i, y = 1.417 + rand() * 0.054;
      egg(x, 1.403, -0.86, 0.169, 0.201, 0.226, ivory);
      for (const s of [-1, 0, 1]) tube([[x, 1.378, -0.857], [x + 0.071 * s, y + 0.108, -0.861 + 0.036 * s],
        [x + 0.096 * s, y + 0.167 + rand() * 0.124, -0.837]], [0.041, 0.063, 0.031], s ? green : jade, 0);
    }
  } else if (n === 6) {
    // Apothecary drawers with brass pulls, corked jars and hanging dried herbs.
    for (let k = 0; k < 24; k++) {
      const x = -1.32 + 0.378 * (k % 8), y = 1.463 + (k / 8 | 0) * 0.299;
      box(x, y, -0.932, 0.365, 0.289, 0.238, (k + shift) % 4 ? oak : tea, 13);
      box(x, y + 0.04, -0.806, 0.153, 0.069, 0.02, ivory);
      box(x, y - 0.038, -0.78, 0.093, 0.029, 0.099, bamboo, 4);
    }
    for (let k = 0; k < 10; k++) jar(-1.39 + 0.309 * k, 1, 0.913 + rand() * 0.145, [jade, copper, tea, green][k % 4], bamboo, 0.127, 0.284 + rand() * 0.238);
    for (const x of [-1.25, -0.93, 1.177]) {
      tube([[x, 2.67, 0.766], [x, 2.179, 0.766]], 0.012, oak, 13);
      for (let j = 0; j < 7; j++) tube([[x, 2.231, 0.766], [x + rand() * 0.255 - 0.127, 1.789 + 0.227 * rand(), 0.704 + 0.148 * rand()]],
        [0.014, 0.043], j % 2 ? green : bamboo, 13);
    }
  } else {
    for (let k = 0; k < 4; k++) {
      const x = -1.215 + (k % 2) * 0.729, y = 1.311 + (k >> 1) * 0.551;
      box(x, y, 0.839, 0.694, 0.538, 0.383, k % 3 ? steel : ink, 15);
      box(x - 0.038, y, 1.039, 0.565, 0.43, 0.033, ink, 10);
      for (let j = 0; j < 7; j++) {
        const width = 0.118 + rand() * 0.32;
        box(x - 0.285 + width / 2, y + 0.14 - j * 0.043, 1.064, width, 0.014, 0.01, k === 1 ? chili : [0.113, 0.793, 0.9], 0, k ? 0.74 : 0.15);
      }
      for (let j = -1; j <= 1; j++) cylinder(x + 0.292, y + j * 0.108, 1.042, 0.064, 0.064, steel, 4, 0, Math.PI / 2);
    }
    for (let k = 0; k < 6; k++) {
      const x = 0.298 + k % 3 * 0.456, z = 0.782 + Math.floor(k / 3) * 0.3;
      box(x, 1.021, z, 0.408, 0.029, 0.251, jade);
      box(x - 0.082, 1.043, z, 0.153, 0.033, 0.153, ink);
      for (let j = 0; j < 4; j++) box(x + 0.027 + j * 0.048, 1.059, z, 0.024, 0.064, 0.207, copper, 4);
    }
    for (let k = 0; k < 7; k++) {
      const x = -1.326 + 0.446 * k;
      g.ring(pT(m, x, 1.99, -0.74, 0, Math.PI / 2), [ink, copper, jade][k % 3], 0, 15, 0.184, 0.029, 14, 5);
      tube([[x, 2.265, -0.75], [x, 2.15, -0.75], [x + 0.123, 1.624, -0.678], [x + 0.038, 1.41, -0.639]], 0.017, ink, 15);
    }
    box(0.961, 1.341, 0.548, 0.62, 0.657, 0.178, ink, 15);
    box(0.961, 1.4, 0.643, 0.55, 0.243, 0.019, [0.126, 0.55, 0.6], 15, 0.45);
  }
}

function marketCounter(g, n) {
  const { box, bar, lathe } = commerceKit(g), ink = MK_INK, steel = MK_STEEL, oak = MK_OAK, bamboo = MK_BAMBOO;
  const c = MARKET_SHOPS[n][3], wood = [0, 2, 3, 5, 6].includes(n);
  const base = wood ? MK_TEA : steel, material = wood ? 13 : 4;
  // Hinged rear screen and service shelves. The work aisle between them and
  // the front counter is accessible from both ends of every kiosk.
  box(0, 1.33, -1.126, 3.47, 2.66, 0.106, base, material);
  for (const y of [0.926, 1.274, 2.286]) box(0, y, -0.858, 3.473, 0.07, 0.448, wood ? oak : ink, material);
  for (const s of [-1, 1]) {
    box(s * 1.762, 1.486, -1.12, 0.084, 3, 0.089, base, material);
    box(s * 1.762, 1.368, 1.18, 0.074, 2.742, 0.079, base, material);
    bar([s * 1.762, 2.67, 1.18], [s * 1.762, 2.924, -1.12], 0.073, base, material);
    for (const z of [-1.12, 1.18]) box(s * 1.762, 0.218, z, 0.14, 0.42, 0.14, steel, 4);
  }
  box(0, 0.961, 1, 3.482, 0.078, 0.818, wood ? bamboo : steel, material);
  box(0, 0.496, 1, 3.383, 0.841, 0.725, base, material);
  box(0, 0.46, 1.369, 3.286, 0.724, 0.04, c, wood ? 13 : 11);
  for (let k = -5; k <= 5; k++) {
    const x = k * 0.293;
    if (wood) box(x, 0.468, 1.404, 0.027, 0.693, 0.042, oak, 13);
    else if (n !== 1) box(x, 0.27, 1.396, 0.091, 0.204, 0.012, ink, 4);
  }
  if (n === 1) {
    // Charcoal drawer and sliding dampers.
    for (const x of [-0.98, 0.051, 1.063]) {
      box(x, 0.511, 1.409, 0.927, 0.532, 0.051, ink, 4);
      for (let i = 0; i < 5; i++) box(x, 0.37 + i * 0.044, 1.441, 0.764, 0.017, 0.015, [0.74, 0.085, 0.014], 4, 0.458);
      box(x, 0.667, 1.456, 0.49, 0.047, 0.069, steel, 4);
    }
  } else if (n === 4 || n === 7) {
    box(0, 0.631, 1.414, 3.179, 0.243, 0.087, steel, 4);
    box(1.147, 0.652, 1.47, 0.477, 0.106, 0.048, ink, 4);
    for (let i = 0; i < 3; i++) box(1.027 + i * 0.109, 0.656, 1.505, 0.062, 0.034, 0.023, [0.39, 0.852, 0.711], 0, 0.72);
  }
  if (n === 0 || n === 2 || n === 1) {
    // A rail of unfilled orders and slotted red clips.
    box(0.64, 0.911, 1.443, 1.82, 0.052, 0.063, steel, 4);
    for (let j = 0; j < 6 - n; j++) {
      const x = 0.146 + j * 0.229, a = 0.061 * Math.sin(j * 4.81);
      box(x, 0.769, 1.487, 0.162, 0.246, 0.009, MK_IVORY, 0, 0.12, 0, 0, a);
      box(x, 0.895, 1.491, 0.052, 0.066, 0.028, tasselSilk, 15);
      for (let i = 0; i < 4; i++) box(x - 0.007, 0.836 - i * 0.038, 1.493, i < 2 ? 0.112 : 0.078, 0.012, 0.004, ink, 0, 0, 0, 0, a);
    }
  }
  for (const s of [-1, 1]) {
    box(s * 1.596, 0.474, 1.408, 0.063, 0.701, 0.053, steel, 4);
    box(s * 0.793, 2.474, 1.622, 0.035, 0.473, 0.034, steel, 4);
  }
  box(0, 2.285, 1.625, 1.872, 0.516, 0.094, ink, 4);
  box(0, 2.427, -0.354, 2.344, 0.072, 0.186, ink, 4);
  box(0, 2.384, -0.354, 2.167, 0.035, 0.139, n === 4 || n === 7 ? [0.418, 0.877, 1] : [1, 0.599, 0.286], 0, 0.74);
  for (const s of [-1, 1]) bar([s, 2.425, -0.36], [s, 2.445, -1.097], 0.028, steel);
  if (n === 3 || n === 0) {
    for (const x of [-0.96, 0, 0.96]) {
      lathe(x, 0, 2.002, [[0.182, 0], [0.159, 0.046], [0.049, 0.076], [0.046, 0.469], [0.201, 0.486], [0.222, 0.558, c]], steel, 4);
      lathe(x, 0.554, 2.002, [[0.193, 0], [0.219, 0.016], [0.224, 0.044], [0.202, 0.068]], c, 15, 14);
    }
  }
}

function marketLamp(g, n, simple = false) {
  const { lathe, tube } = commerceKit(g);
  const r = [0.286, 0.214, 0.239, 0.189][n], h = [0.28, 0.393, 0.32, 0.278][n];
  const paper = [[0.993, 0.139, 0.055], [0.97, 0.468, 0.156], [0.9, 0.064, 0.156], [0.226, 0.073, 0.041]][n];
  const shade = [[0.4, -1], [0.804, -0.817], [0.966, -0.523], [1, 0], [0.966, 0.523], [0.804, 0.817], [0.4, 1]];
  lathe(0, 0, 0, shade.map(([u, v]) => [r * u, h * v, null, n === 3 ? 0 : 0.5 + 0.5 * v]), paper, n === 3 ? 13 : 30, simple ? 7 : 14);
  if (simple) return;
  for (const s of [-1, 1]) lathe(0, s * h, 0,
    [[r * 0.428, -0.041], [r * 0.509, -0.028, MK_BAMBOO], [r * 0.512, 0.029, lampLacquer], [r * 0.466, 0.041]], MK_INK, 4);
  tube([[-0.097, h + 0.037, 0], [-0.071, h + 0.111, 0], [0, h + 0.146, 0], [0.071, h + 0.111, 0], [0.097, h + 0.037, 0]], 0.01, MK_BAMBOO);
  tube([[0, h + 0.146, 0], [0, 0.694, 0]], 0.014, MK_INK);
  tube([[0, -h - 0.026, 0], [0, -h - 0.081, 0], [0.028, -h - 0.228, 0]], [0.012, 0.026, 0.051], tasselSilk, 0, 0.19);
}
function hangMarketLamp(x, top, z, n) {
  commerceInstance('paper' + n, x, top - 0.69, z, 0, g => marketLamp(g, n), 41, g => marketLamp(g, n, true));
}

// Two split market halls. The open joints are deliberate daylight slots.
// Each tension cable runs between braced masts at the ends of counter runs.
function marketHall(C) {
  const g = C.getG(), { bar, box, tube } = commerceKit(g);
  const towers = [78.25, 86.05, 90.35, 99, 103.25, 107.55, 112.65, 119.55, 124.75, 129.9, 133.35];
  const pin = (j, t) => [towers[j] + (j % 2 ? 0.55 : -0.48) * t, 6.62 + (j % 3) * 0.31 - 5.34 * t * (1 - t), -12.78 + t * 25.56];
  const dyes = [[0.66, 0.107, 0.034], [0.498, 0.043, 0.092], [0.688, 0.381, 0.192], [0.091, 0.317, 0.31]];
  for (let j = 0; j < towers.length; j++) {
    for (const s of [0, 1]) {
      const [x, h, z] = pin(j, s);
      box(x, h * 0.5, z, 0.099, h, 0.099, MK_STEEL, 4);
      for (const y of [0.19, 2.68, h - 0.051]) box(x, y, z, 0.155, 0.146, 0.155, MK_BAMBOO, 4);
      const contact = [x, h - 0.3, z];
      bar(contact, [x, 2.96, z * 1.164], 0.059, MK_STEEL);
      WORLD.circles.push({ x, z, r: 0.073, h });
    }
    const points = Array.from({ length: 29 }, (_, i) => pin(j, i / 28));
    tube(points, 0.024, MK_INK);
    const cord = points.map(([x, y, z], i) => [x, y - 0.74 - Math.sin(i * Math.PI / 28) * 0.62, z]);
    tube(cord, 0.019, MK_INK);
    for (let i = 2; i < 27; i += 3) {
      const [x, y, z] = cord[i], n = (i + j) % 13 === 0 ? 3 : (j + (i - 2) / 3) % 3;
      hangMarketLamp(x, y, z, n);
      if ((i === 14 || (i === 5 || i === 23) && j % 2) && n !== 3)
        WORLD.lights.push({ p: [x, y - 0.78, z], r: 7.8, c: n === 2 ? [1.65, 0.286, 0.216] : [1.74, 0.75, 0.21] });
    }
    if (j === towers.length - 1 || j === 2 || j === 6) continue;
    const color = dyes[j % 4];
    const fly = (u, v) => {
      const t = v * (j % 3 === 0 ? 0.76 : 1) + (j % 3 === 0 && j % 2 ? 0.24 : 0);
      const a = pin(j, t), b = pin(j + 1, t);
      const wave = Math.sin(u * Math.PI);
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - wave * (0.26 + 0.081 * Math.sin(12 * v + u * 13)) + Math.sin(u * 6 * TAU) * 0.047, a[2]];
    };
    marketCloth(g, fly, (i, k) => i === 0 || i === 23 || k % 9 === 0 ? color.map(v => v * 0.49) : color, 23, 27);
    for (const v of [0, 1, 1 / 3, 2 / 3]) tube(Array.from({ length: 11 }, (_, i) => fly(i / 10, v)), 0.018, MK_BAMBOO, 13);
  }
  // Two strings on each side lane, including the alley behind the vendors.
  for (const s of [-1, 1]) for (const z of [9.36, 22.2]) {
    const pts = [];
    for (let k = 0; k <= 32; k++) {
      const x = 76 + k * 1.875, y = 4.526 - Math.abs(Math.sin(k / 8 * Math.PI)) * 0.887;
      pts.push([x, y, s * z]);
      if (k % 2) hangMarketLamp(x, y, s * z, (k + (s > 0 ? 1 : 0)) % 3);
      if (k % 8 === 0) {
        const end = s * (z < 10 ? 12.75 : 19.95);
        const mast = [x, y, end];
        bar([x, 0, end], mast, 0.082, MK_STEEL);
        bar(mast, [x, y, s * z], 0.052, MK_STEEL);
        bar([x, 3.04, end], [x, y, s * z], 0.048, MK_STEEL);
        WORLD.circles.push({ x, z: end, h: y, r: 0.051 });
      }
    }
    tube(pts, 0.021, MK_INK);
  }
}

function marketPushcart(g, dumplings) {
  const { box, tube, lathe, bar, m } = commerceKit(g);
  const c = MARKET_SHOPS[dumplings ? 2 : 1][3];
  // Exposed wheel spokes, axle, curved pushbar, drawers and folding sideboard.
  box(0, 0.668, 0, 2.26, 0.686, 1.11, MK_TEA, 13);
  box(0, 1.04, 0, 2.45, 0.077, 1.29, MK_STEEL, 4);
  box(0.438, 0.439, 0, 0.104, 0.108, 1.441, MK_STEEL, 4);
  for (const s of [-1, 1]) {
    const z = 0.634 * s;
    g.ring(pT(m, 0.438, 0.439, z, 0, Math.PI / 2), MK_INK, 0, 15, 0.379, 0.064, 22, 7);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      bar([0.438, 0.439, z], [0.438 + Math.cos(a) * 0.371, 0.439 + Math.sin(a) * 0.371, z], 0.023, MK_STEEL);
    }
    box(-0.905, 0.182, z * 0.65, 0.059, 0.369, 0.059, MK_STEEL, 4);
    for (let k = 0; k < 3; k++) {
      box(-0.587, 0.487 + k * 0.186, z * 0.9, 0.879, 0.17, 0.06, c, 13);
      box(-0.587, 0.49 + k * 0.186, z, 0.214, 0.04, 0.066, MK_BAMBOO, 4);
    }
    for (const u of [-1, 1]) box(u * 1.035, 1.676, s * 0.52, 0.052, 1.374, 0.052, MK_STEEL, 4);
  }
  tube([[-1.053, 0.783, -0.423], [-1.531, 1.006, -0.423], [-1.531, 1.006, 0.423], [-1.053, 0.783, 0.423]], 0.043, MK_STEEL);
  marketCloth(g, (u, v) => [(u - 0.5) * 2.691, 2.347 + Math.sin(v * Math.PI) * 0.316 + 0.034 * Math.cos(u * 5 * TAU), (v - 0.5) * 1.737],
    i => i === 2 || i === 17 ? MK_IVORY : c, 19, 9, 0.256);
  for (const s of [-1, 1]) {
    box(0, 2.327, 0.84 * s, 2.674, 0.063, 0.054, MK_TEA, 13);
    tube(Array.from({ length: 11 }, (_, i) => [s * 1.042, 2.309 + Math.sin(i / 10 * Math.PI) * 0.309, -0.86 + 0.172 * i]), 0.033, MK_STEEL);
  }
  box(0, 2.152, 0.79, 1.157, 0.324, 0.091, MK_TEA, 13);
  if (dumplings) {
    for (let i = 0; i < 3; i++) {
      const x = -0.714 + i * 0.681;
      for (let j = 0; j < i + 1; j++) lathe(x, 1.082 + j * 0.137, 0,
        [[0.273, 0], [0.294, 0.11], [0.294, 0.136, MK_OAK], [0.272, 0.13, MK_BAMBOO], [0.263, 0.075]], MK_BAMBOO, 13, 14);
      for (let k = 0; k < 6; k++) lathe(x + 0.171 * Math.sin(k * TAU / 6), 1.163 + i * 0.137, 0.17 * Math.cos(k * TAU / 6),
        [[0.055, 0], [0.069, 0.058], [0.018, 0.125]], MK_IVORY, 0, 9);
    }
  } else {
    box(0, 1.149, 0, 1.819, 0.137, 0.709, MK_INK, 4);
    box(0, 1.22, 0, 1.748, 0.029, 0.649, [0.97, 0.163, 0.018], 0, 1.03);
    for (let i = 0; i < 9; i++) {
      const x = -0.79 + 0.191 * i;
      bar([x, 1.261, -0.342], [x, 1.261, 0.51], 0.019, MK_BAMBOO, 13);
      for (let j = 0; j < 4; j++) lathe(x, 1.268, -0.146 + 0.124 * j, [[0.053, -0.071], [0.074, 0.026], [0.055, 0.061]],
        j % 3 === 1 ? [0.158, 0.41, 0.083] : [0.61, 0.144, 0.036], 15, 7, 0, Math.PI / 2);
    }
  }
}

function buildNightMarket(C) {
  const g = C.getG(), { box, bar, cylinder, lathe } = commerceKit(g);
  const panels = MARKET_SHOPS.map((_, i) => marketPanel(i));
  const sign = (n, x, y, z, facing, width) => WORLD.signs.push({
    tex: panels[n], m: M4.trs(M4.create(), x, y, z, 0, facing > 0 ? 0 : Math.PI, 0, width, width / 4, 1),
    col: [1.58, 1.43, 1.36], mode: 0, seed: 0.345, add: false,
  });
  const side = [1, -1, -1, 1], lanes = [-14, -18.88, 14, 18.88];
  const order = [
    [0, 1, 2, 3, 4, 5, 6, 7, 2, 3],
    [5, 6, 4, 7, 3, 1, 0, 5, 6, 7],
    [1, 3, 4, 2, 0, 7, 5, 3, 1, 4],
    [7, 0, 6, 4, 5, 6, 2, 1, 0, 5],
  ];
  for (let row = 0; row < 4; row++) {
    const s = side[row], yaw = s > 0 ? 0 : Math.PI;
    for (let k = 0; k < 10; k++) {
      const n = order[row][k], x = 80 + 4.3 * (k + Math.floor(k / 3)), z = lanes[row];
      commerceInstance('counter' + n, x, 0, z, yaw, p => {
        marketCounter(p, n);
        marketShade(p, MARKET_SHOPS[n][3], n);
      }, 64, p => {
        const { box } = commerceKit(p);
        box(0, 1.36, -1.09, 3.45, 2.71, 0.157, MK_TEA, 13);
        box(0, 0.521, 1, 3.42, 1.04, 0.752, MARKET_SHOPS[n][3], 13);
        box(0, 2.825, 0.19, 3.88, 0.068, 3.1, MARKET_SHOPS[n][3], 0, 0, 0, 0.124);
      });
      const shift = (k + row) % 2;
      commerceInstance('wares' + n + shift, x, 0, z, yaw, p => marketGoods(p, n, shift), 29);
      sign(n, x, 2.285, z + s * 1.678, s, 1.81);
      if ((n === 0 || n === 3 || n === 2) && !shift) hangMarketLamp(x + 1.497 * s, 2.69, z + s * 1.978, n % 3);
      WORLD.indoor.push({ x0: x - 1.862, x1: x + 1.862, z0: z - 1.353, z1: z + 1.353, y1: 2.72 });
      // Independent solids keep a full-width service aisle and open side exits.
      pFoot(x, z, yaw, -1.79, 1.79, 0.596, 1.411, 1);
      pFoot(x, z, yaw, -1.794, 1.794, -1.184, -0.679, 2.706);
      C.solid(x - 1.945, x + 1.945, 2.68, 2.963, z - 1.326, z + 1.326);
      if (n === 0 || n === 3) for (const dx of [-0.96, 0, 0.96]) WORLD.circles.push({ x: x + dx, z: z + s * 2, r: 0.212, h: 0.615 });
      if ((n === 0 || n === 2) && (k + row) % 2 === 0) WORLD.steam.push([x - s * (n ? 0.536 : 1.19), n ? 1.247 : 1.462, z + s]);
      const glow = n === 4 || n === 7 ? [0.61, 1.21, 1.65] : [1.72, 0.946, 0.41];
      WORLD.lights.push({ p: [x, 2.114, z + s * 1.589], r: 5.6, c: glow, shop: true });
      if (n === 1) WORLD.lights.push({ p: [x - 0.378 * s, 1.429, z + s], r: 1.71, c: [0.735, 0.131, 0.021], shop: true });
    }
  }
  marketHall(C);
  for (const [x, z, recipe] of [[88, -4, 0], [104, 5, 2], [121, -6, 0], [131, 4, 1], [96, 7, 1], [110, -5, 2]]) {
    const s = -Math.sign(z), yaw = s < 0 ? Math.PI : 0;
    if (recipe || !placeStreetAsset('cart', x, z, yaw)) {
      const kind = recipe || 2;
      commerceInstance('barrow' + kind, x, 0, z, yaw, p => marketPushcart(p, kind === 2), 122);
      sign(kind, x, 2.15, z + s * 0.846, s, 1.12);
      hangMarketLamp(x - s * 0.855, 2.3, z + s * 0.821, kind);
    }
    C.solid(x - 1.161, x + 1.161, 0, 1.28, z - 0.676, z + 0.676);
    WORLD.lights.push({ p: [x + 0.2 * s, 1.914, z + s * 0.879], r: 5.639, c: [1.424, 0.572, 0.236], shop: true });
    if (recipe !== 1) WORLD.steam.push([x + 0.55, 1.415, z]);
  }
  for (const [x, z] of [[82, -5], [89, 5], [98, -5], [101, 6], [115, 6], [126, -5], [133, -7], [86, 25], [116, -24]]) {
    lathe(x, 0, z, [[0.294, 0], [0.293, 0.058], [0.064, 0.108], [0.053, 0.752], [0.583, 0.759], [0.575, 0.807, MK_BAMBOO]], MK_STEEL, 4, 16);
    WORLD.circles.push({ x, z, r: 0.58, h: 0.803 });
    commerceInstance('supper', x, 0.814, z, x, p => marketGoods(p, 8), 29);
    for (const s of [-1, 1]) {
      const tx = x + s * 1.02;
      if (s > 0 && x === 82) {
        cylinder(tx + 0.293, 0.239, z, 0.429, 0.072, tasselSilk, 15, 0, -Math.PI / 2);
        box(tx + 0.293, 0.222, z - 0.265, 0.078, 0.074, 0.499, MK_STEEL, 4);
        cylinder(tx + 0.293, 0.212, z - 0.526, 0.368, 0.029, MK_STEEL, 4, 0, -Math.PI / 2);
        WORLD.circles.push({ x: tx + 0.293, z: z - 0.249, r: 0.27, h: 0.406 });
      } else {
        lathe(tx, 0, z, [[0.174, 0], [0.18, 0.036], [0.048, 0.059], [0.043, 0.397], [0.208, 0.435], [0.211, 0.493, tasselSilk]], MK_STEEL, 4);
        WORLD.circles.push({ x: tx, z, h: 0.493, r: 0.211 });
      }
    }
  }
  // Entrance canopy and lost order slips. Keep the long visual axis to the port.
  for (const s of [-1, 1]) {
    bar([76, 4.79, s * 6.5], [76, 7.12, s * 3.85], 0.259, MK_TEA, 13);
    for (const y of [0.23, 4.81, 6.32]) box(76, y, s * 6.5, 0.655, 0.219, 0.655, MK_BAMBOO, 4);
    for (let i = 0; i < 5; i++) hangMarketLamp(75.84, 6.764, s * (0.568 + i * 1.038), i % 2);
    const rand = mulberry(417 + s);
    for (let i = 0; i < 48; i++) {
      const x = 78 + rand() * 56, z = s * (4.25 + rand() * 7.055);
      box(x, 0.034, z, 0.137, 0.004, 0.239, rand() < 0.67 ? MK_IVORY : tasselSilk, 0, 0.086, rand() * 3.2);
    }
  }
  // Preserve the seeded shop selection in districts generated after the market.
  for (let i = 0; i < 40 * 17 + 9 + 4 * 9 + 5; i++) C.R();
}
