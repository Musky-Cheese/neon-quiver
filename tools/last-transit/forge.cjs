// Geometry recipes use metres, Y up, front +Z. Bake transforms and material tints before packing.
const T = require('../../vendor/three.core.js'),
  fs = require('fs'),
  cp = require('child_process');
const out = 'assets/last-transit/',
  temp = 'build/transit/',
  V = (...v) => new T.Vector3(...v);
const pi = Math.PI,
  H = pi / 2,
  S = [-1, 1],
  { sin, cos } = Math,
  white = 'ffffff',
  ink = '242e35:2',
  rub = '181f25:2',
  iron = '899497:1',
  alloy = 'eff1df:1',
  rust = 'ebaf85:5',
  teal = '35777a',
  red = 'e04b2c',
  yellow = 'ffb539',
  bone = 'efeada',
  glass = '467684:4',
  wood = 'fff4df:6',
  ice = '67eeff:9',
  fire = 'ff5c21:9',
  blue = '29516a';
let lo, near, mid, g, frame, rng;
function reset(level) {
  lo = level;
  near = !lo;
  mid = lo < 2;
  g = { p: [], n: [], c: [], uv: [], i: [], tiles: new Set() };
  frame = new T.Matrix4();
  rng = 701;
}
function rand() {
  rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
  return rng / 4294967296;
}
const turn = (a) =>
  Array.isArray(a)
    ? new T.Quaternion().setFromEuler(new T.Euler(...a))
    : a?.isQuaternion
      ? a
      : new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a || 0);
function at(x, y, z, a, fn) {
  const save = frame;
  frame = frame.clone().multiply(new T.Matrix4().compose(V(x, y, z), turn(a), V(1, 1, 1)));
  fn();
  frame = save;
}
function part(geo, tint, x = 0, y = 0, z = 0, angle = 0, label = -1) {
  let [hex, t = '0'] = tint.split(':'),
    tile = label < 0 ? +t : 12 + (label >> 2),
    col = new T.Color('#' + hex);
  g.tiles.add(tile);
  geo.applyMatrix4(frame.clone().multiply(new T.Matrix4().compose(V(x, y, z), turn(angle), V(1, 1, 1))));
  const { position: p, normal: n, uv } = geo.attributes,
    start = g.p.length / 3;
  for (let j = 0; j < p.count; j++) {
    const h = p.getY(j),
      light =
        tile === 9 || label >= 0
          ? 1
          : Math.min(1, 0.92 + 0.11 * n.getY(j) + 0.035 * Math.cos(11 * p.getX(j))) *
            (0.68 + 0.32 * Math.min(1, Math.max(0, h * 4.5)));
    g.p.push(p.getX(j), h, p.getZ(j));
    g.n.push(n.getX(j), n.getY(j), n.getZ(j));
    g.c.push(col.r * light, col.g * light, col.b * light);
    const u = uv.getX(j),
      v = tile === 9 ? (tint === fire ? 0.54 : 0.03) + (1 - uv.getY(j)) * 0.41 : 1 - uv.getY(j),
      pad = tile >= 12 ? 5 : 8;
    g.uv.push(
      ((tile % 4) * 256 + pad + u * (256 - 2 * pad)) / 1024,
      ((tile >> 2) * 256 + (label >= 0 ? (label % 4) * 64 + 4 + v * 56 : pad + v * 240)) / 1024
    );
  }
  if (geo.index) for (let a of geo.index.array) g.i.push(start + a);
  else for (let j = 0; j < p.count; j++) g.i.push(start + j);
}
// Three clipped axis pairs give a single planar bevel per edge, with hard face normals.
function box(x, y, z, w, h, d, c, a = 0, b = 0) {
  if (!b || !near) return part(new T.BoxGeometry(w, h, d), c, x, y, z, a);
  const size = [w, h, d],
    r = Math.min(b, 0.46 * Math.min(...size)),
    verts = [],
    uvs = [],
    inds = [];
  function face(points, normal) {
    const p = points.map((v) => V(...v));
    if (
      p[1]
        .clone()
        .sub(p[0])
        .cross(p[2].clone().sub(p[0]))
        .dot(V(...normal)) < 0
    )
      points.reverse();
    const j = verts.length / 3;
    for (let i = 0; i < points.length; i++) {
      verts.push(...points[i]);
      uvs.push(
        ...[
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ][i]
      );
      if (i > 1) inds.push(j, j + i - 1, j + i);
    }
  }
  const corner = (sign, k) => size.map((v, i) => (v / 2 - (i === k ? 0 : r)) * sign[i]);
  for (let k = 0; k < 3; k++)
    for (let s of S) {
      let m = (k + 1) % 3,
        l = (k + 2) % 3;
      const sign = (u, v) => size.map((_, i) => (i === k ? s : i === m ? u : v));
      face(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map((q) => corner(sign(...q), k)),
        sign(0, 0)
      );
      for (let u of S) {
        face(
          [corner(sign(u, -1), k), corner(sign(u, 1), k), corner(sign(u, 1), m), corner(sign(u, -1), m)],
          sign(u, 0)
        );
        if (k === 0)
          for (let v of S)
            face(
              size.map((_, i) => corner(sign(u, v), i)),
              sign(u, v)
            );
      }
    }
  const m = new T.BufferGeometry();
  m.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  m.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  m.setIndex(inds);
  m.computeVertexNormals();
  part(m, c, x, y, z, a);
}
function plate(id, x, y, z, w, h, a = 0) {
  part(new T.PlaneGeometry(w, h), white, x, y, z, a, id);
}
function seg(n) {
  return Math.max(5, Math.round(n * [1, 0.62, 0.32][lo]));
}
function cyl(x, y, z, r, h, c, a = 0, n = 16, top = r) {
  part(new T.CylinderGeometry(top, r, h, seg(n)), c, x, y, z, a);
}
const Z = [H, 0, 0],
  X = [0, 0, H];
function ring(x, y, z, r, t, c, a = 0, n = 20) {
  part(new T.TorusGeometry(r, t, near ? 6 : 4, seg(n)), c, x, y, z, a);
}
function line(p, q, r, c, square = false) {
  let mid = V(...p).lerp(V(...q), 0.5),
    v = V(...q).sub(V(...p)),
    a = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.clone().normalize());
  if (square) box(...mid, r, v.length() + r * 0.1, r, c, a);
  else cyl(...mid, r, v.length(), c, a, 7);
}
function pipe(points, r, c, square = false) {
  for (let i = 1; i < points.length; i++) line(points[i - 1], points[i], r, c, square);
}
function fan(x, y, z, r, n, fn) {
  for (let i = 0; i < n; i++) {
    let a = (2 * pi * i) / n;
    fn(x + cos(a) * r, y + sin(a) * r, z, a, i);
  }
}
function bolts(x, y, z, w, h) {
  if (near) for (let a of S) for (let b of S) cyl(x + (w * a) / 2, y + (b * h) / 2, z, 0.012, 0.016, alloy, Z, 6);
}
function vent(x, y, z, w, h, n) {
  box(x, y, z, w, h, 0.018, rub);
  if (mid)
    for (let j = 0; j < (near ? n : 3); j++)
      box(
        x,
        y - h / 2 + (h * (j + 0.5)) / (near ? n : 3),
        z + 0.016,
        w * 0.96,
        (h * 0.48) / (near ? n : 3),
        0.024,
        iron,
        [0.27, 0, 0]
      );
}
function polygon(pts, c, both = false) {
  const m = new T.BufferGeometry(),
    p = pts.flat(),
    uv = [],
    ix = [];
  for (let j = 0; j < pts.length; j++) {
    uv.push(
      ...[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ][j]
    );
    if (j >= 2) ix.push(0, j - 1, j);
  }
  m.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  m.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  m.setIndex(ix);
  m.computeVertexNormals();
  part(m, c);
  if (both) polygon(pts.slice().reverse(), c);
}
function stripe(x, y, z, w, h, n, c = yellow) {
  box(x, y, z, w, h, 0.015, '202526:7');
  for (let i = 0; i < n; i++) {
    const s = w / n,
      u = x - w / 2 + i * s;
    polygon(
      [
        [u, y - h / 2, z + 0.009],
        [u + s * 0.52, y - h / 2, z + 0.009],
        [u + s, y + h / 2, z + 0.009],
        [u + s * 0.48, y + h / 2, z + 0.009],
      ],
      c
    );
  }
}
function rock(x, y, z, w, h, d, c, n = 1, seed = 1) {
  let m = new T.DodecahedronGeometry(1, near ? n : 0),
    p = m.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let a = p.getX(i),
      b = p.getY(i),
      k = p.getZ(i),
      f = 1 + 0.13 * sin(a * 4 + seed) * cos(k * 7 + b * 4);
    p.setXYZ(i, a * w * f, Math.max(-y, b * h * f), k * d * f);
  }
  m.computeVertexNormals();
  part(m, c, x, y, z);
}
const records = [],
  files = [];
function generate(id, name, category, target, placement, collision, original, draw) {
  const item = { id, name, category, target, placement, collision, original, levels: [] };
  for (let l = 0; l < 3; l++) {
    reset(l);
    draw();
    require('./occlusion.cjs')(g);
    const file = 'models/' + id + '.glb';
    if (!l) {
      item.file = file;
      item.slots = Array.from(g.tiles).sort((a, b) => a - b);
    }
    pack(item, l);
  }
  save(item);
  records.push(item);
}
function start() {
  return {
    asset: { version: '2.0', generator: 'Neon Quiver / Last Transit' },
    scene: 0,
    scenes: [],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
  };
}
let j, bin;
function pack(item, l) {
  if (!l) {
    j = start();
    bin = [];
  }
  function acc(arr, type, usingIndex = false, color = false, bounds = false) {
    const v = j.bufferViews.length,
      d = {
        bufferView: v,
        componentType: usingIndex ? 5125 : color ? 5121 : 5126,
        type: ['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][type],
        count: arr.length / type,
      };
    if (color) d.normalized = true;
    if (bounds) {
      let min = [Infinity, Infinity, Infinity],
        max = min.map((k) => -k);
      arr.forEach((v, i) => {
        let k = i % 3;
        min[k] = Math.min(min[k], v);
        max[k] = Math.max(max[k], v);
      });
      d.min = min;
      d.max = max;
      if (!l) {
        item.bounds = [min, max].map((a) => a.map((k) => +k.toFixed(4)));
        item.dimensions = max.map((k, i) => +(k - min[i]).toFixed(4));
      }
    }
    if (!arr.every(Number.isFinite)) throw Error(item.id + ' NaN');
    const b = Buffer.from((usingIndex ? Uint32Array : color ? Uint8Array : Float32Array).from(arr).buffer);
    let buf = j.buffers[0];
    j.bufferViews.push({
      buffer: 0,
      byteOffset: buf.byteLength,
      byteLength: b.length,
      target: usingIndex ? 34963 : 34962,
    });
    bin.push(b);
    buf.byteLength += b.length;
    j.accessors.push(d);
    return j.accessors.length - 1;
  }
  const color = [];
  for (let k = 0; k < g.c.length; k += 3)
    color.push(...g.c.slice(k, k + 3).map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))), 255);
  let attributes = {
    POSITION: acc(g.p, 3, false, false, true),
    NORMAL: acc(g.n, 3),
    COLOR_0: acc(color, 4, false, true),
  };
  if (g.uv.length) attributes.TEXCOORD_0 = acc(g.uv, 2);
  const name = item.name + ' / LOD ' + l;
  j.scenes.push({ name, nodes: [l] });
  j.nodes.push({ mesh: l });
  j.meshes.push({ name, primitives: [{ attributes, indices: acc(g.i, 1, true) }] });
  item.levels.push({ triangles: g.i.length / 3, vertices: g.p.length / 3 });
}
function write(path, j, b) {
  const data = Buffer.from(JSON.stringify(j)),
    len = (data.length + 3) & ~3;
  let head = Buffer.alloc(20 + len + 8, 32);
  [0x46546c67, 2, head.length + b.length, len, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  data.copy(head, 20);
  head.writeUInt32LE(b.length, 20 + len);
  head.writeUInt32LE(0x004e4942, 24 + len);
  fs.writeFileSync(path, Buffer.concat([head, b]));
}
function save(item) {
  const f = temp + item.id + '.glb';
  write(f, j, Buffer.concat(bin));
  files.push(f);
  item.rawBytes = fs.statSync(f).size;
}
function finish() {
  const pack = cp.spawnSync(process.execPath, ['tools/compress_glb.cjs', ...files], { encoding: 'utf8' });
  if (pack.status !== 0) throw Error(pack.stderr);
  for (let item of records) {
    const b = fs.readFileSync(temp + item.id + '.glb'),
      len = b.readUInt32LE(12),
      json = JSON.parse(b.subarray(20, 20 + len));
    if (item.slots) {
      json.images = ['c', 'n', 'orm', 'e'].map((k) => ({ uri: '../maps/transit-' + k + '.webp' }));
      json.textures = json.images.map((_, source) => ({ extensions: { EXT_texture_webp: { source } } }));
      for (let arr of [json.extensionsUsed, json.extensionsRequired]) arr.push('EXT_texture_webp');
      json.materials = [
        {
          name: 'Transit',
          pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } },
          normalTexture: { index: 1, scale: 0.68 },
          occlusionTexture: { index: 2 },
          emissiveTexture: { index: 3 },
          emissiveFactor: [0.32, 0.42, 0.48],
        },
      ];
      for (let m of json.meshes) m.primitives[0].material = 0;
    }
    write(out + item.file, json, b.subarray(28 + len));
    item.bytes = fs.statSync(out + item.file).size;
    item.levels.forEach(
      (l, i) => (l.vertices = json.accessors[json.meshes[i].primitives[0].attributes.POSITION].count)
    );
    console.log(item.id, ...item.levels.map((l) => l.triangles), item.bytes);
  }
  const surfaces = JSON.parse(fs.readFileSync(out + 'surfaces.json')),
    atlas = surfaces.pop();
  const assets = records
      .filter((x) => x.slots)
      .sort((a, b) => Number(b.category === 'Vehicles') - Number(a.category === 'Vehicles')),
    references = records.filter((x) => !x.slots);
  const digest = cryptoHash([
    ...records.map((x) => x.file),
    ...surfaces.concat(atlas).flatMap((x) => Object.values(x.files)),
  ]);
  fs.writeFileSync(
    out + 'manifest.json',
    JSON.stringify(
      {
        revision: digest,
        units: 'metres',
        axes: 'Y up, front +Z, yaw in radians',
        pivot: 'local ground datum, see bounds and placement',
        lodScenes: [0, 1, 2],
        material: 'shared PBR atlas • vertex tint • OpenGL normals • ORM • emissive',
        slots: [
          'paint',
          'steel',
          'rubber',
          'concrete',
          'glass proxy',
          'rust',
          'wood',
          'plastic',
          'stained paint',
          'lamp',
          'stone',
          'foliage',
          'rescue',
          'cargo',
          'medical',
          'utility',
        ],
        atlas,
        assets,
        references,
      },
      null,
      2
    ) + '\n'
  );
}
function cryptoHash(files) {
  const h = require('crypto').createHash('sha256');
  for (const f of files) h.update(fs.readFileSync(out + f));
  return h.digest('hex').slice(0, 12);
}
fs.mkdirSync(temp, { recursive: true });
for (const dir of ['models', 'reference']) fs.mkdirSync(out + dir, { recursive: true });

// Fleet. Separate cab pillars and saw-tooth shards leave sight lines to the two seats.
function wheel(x, y, z, s, r = 0.425) {
  at(x, y, z, s * H, () => {
    cyl(0, 0, 0, r, 0.29, rub, Z, 28);
    cyl(0, 0, 0.15, r * 0.63, 0.022, iron, Z, 24);
    if (!mid) return;
    ring(0, 0, 0.163, r * 0.78, 0.043, '353737:2');
    ring(0, 0, 0.169, r * 0.58, 0.023, alloy);
    cyl(0, 0, 0.172, r * 0.43, 0.023, ink, Z);
    cyl(0, 0, 0.19, r * 0.27, 0.055, iron, Z, 8);
    if (near) {
      fan(0, 0, 0.193, r * 0.35, 8, (a, b, c) => cyl(a, b, c, 0.018, 0.026, alloy, Z, 6));
      fan(0, 0, 0, r, 28, (a, b, c, t) => box(a, b, c, 0.013, 0.046, 0.253, '2c2e2f:2', [0, 0, t]));
    }
  });
}
function van(med) {
  const body = med ? 'e7e5ce' : '3c8281',
    band = med ? 'cd3622' : yellow;
  box(0, 0.506, 0, 1.85, 0.42, 5.08, ink, 0, 0.08);
  box(0, 1.627, -0.85, 2.16, 2.014, 3.5, body, 0, 0.104);
  box(0, 1.08, 1.65, 2.12, 0.69, 1.55, body, 0, 0.082);
  box(0, 1.03, 2.32, 2.08, 0.56, 0.48, body, [0.1, 0, 0], 0.076);
  box(0, 2.34, 1.32, 2.06, 0.145, 1.44, body, 0, 0.065);
  box(0, 2.41, 0.89, 2.08, 0.225, 0.49, body, [0.32, 0, 0], 0.08);
  box(0, 1.37, 2.12, 2.07, 0.11, 0.88, body, [0.14, 0, 0], 0.022);
  box(0, 0.57, 2.512, 2.16, 0.31, 0.29, iron, 0, 0.06);
  box(0, 0.58, -2.545, 2.2, 0.24, 0.25, ink, 0, 0.05);
  box(0, 0.94, 2.556, 1.13, 0.45, 0.065, ink, 0, 0.02);
  if (mid) {
    vent(0, 0.94, 2.59, 1.04, 0.34, 6);
    box(0, 0.55, 2.67, 0.54, 0.147, 0.03, ink);
    plate(12, 0, 0.55, 2.688, 0.5, 0.12);
    box(0, 0.766, 2.652, 1.96, 0.062, 0.06, alloy);
    box(0, 1.206, 2.582, 1.66, 0.076, 0.045, band);
    for (let s of S) {
      box(s * 0.78, 0.94, 2.582, 0.437, 0.249, 0.064, rub, 0, 0.022);
      box(s * 0.754, 0.954, 2.621, 0.341, 0.133, 0.03, s > 0 ? ice : 'afad84:4', 0, 0.012);
      box(s * 0.941, 0.948, 2.624, 0.05, 0.144, 0.03, yellow);
      box(s * 0.787, 0.583, 2.66, 0.46, 0.087, 0.03, ink);
      if (near) for (let k = 0; k < 3; k++) box(s * (0.62 + k * 0.109), 0.952, 2.641, 0.016, 0.14, 0.012, iron);
    }
  }
  for (let s of S) {
    box(s * 0.987, 1.835, 0.939, 0.122, 1.019, 0.163, ink);
    line([s * 0.984, 1.377, 2.38], [s * 0.96, 2.322, 1.986], 0.104, body, true);
    if (mid) {
      // Upholstered seats, headrests, console, steering column and door mirrors.
      box(s * 0.528, 1.55, 1.285, 0.62, 0.757, 0.17, ink, [-0.13, 0, 0], 0.066);
      box(s * 0.528, 1.975, 1.23, 0.348, 0.198, 0.159, '515950:7', 0, 0.045);
      box(s * 0.53, 1.489, 1.294, 0.495, 0.55, 0.2, '62675d:7', [-0.13, 0, 0], 0.041);
      box(s * 0.536, 1.38, 1.63, 0.594, 0.133, 0.638, ink, 0, 0.04);
      box(s * 1.09, 1.655, 2.065, 0.197, 0.043, 0.05, ink);
      box(s * 1.17, 1.748, 2.07, 0.11, 0.3, 0.129, ink, 0, 0.029);
      box(s * 1.17, 1.748, 2.002, 0.082, 0.249, 0.014, glass);
    }
    if (s < 0 || !mid)
      polygon(
        [
          [s * 0.998, 1.425, 0.984],
          [s * 0.998, 1.425, 2.324],
          [s * 0.953, 2.29, 1.959],
          [s * 0.953, 2.29, 0.984],
        ],
        glass,
        true
      );
    for (let z of [-1.68, 1.636]) {
      wheel(s * 0.953, 0.43, z, s);
      if (mid) {
        for (let i = 0; i < 8; i++) {
          let a = (pi * i) / 8,
            b = (pi * (i + 1)) / 8;
          line(
            [s * 1.09, 0.43 + 0.49 * sin(a), z + 0.49 * cos(a)],
            [s * 1.09, 0.43 + 0.49 * sin(b), z + 0.49 * cos(b)],
            0.067,
            ink,
            true
          );
        }
      }
    }
    box(s * 1.028, 0.528, -0.017, 0.12, 0.239, 2.246, body, 0, 0.023);
    box(s * 1.066, 0.631, 2.301, 0.104, 0.273, 0.349, body);
    box(s * 1.062, 0.623, -2.34, 0.109, 0.31, 0.457, body);
    at(s * 1.08, 0, 0, s * H, () => {
      const off = 0.85 * s;
      box(off, 1.721, 0.012, 3.244, 1.576, 0.036, ink, 0, 0.024);
      box(off, 1.72, 0.033, 3.2, 1.536, 0.042, body, 0, 0.023);
      box(off, 1.114, 0.065, 3.247, 0.218, 0.024, band);
      box(-1.628 * s, 1.114, -0.007, 1.474, 0.206, 0.032, band);
      if (mid) {
        box(off, 1.322, 0.073, 3.236, 0.043, 0.023, band);
        box(off, 2.371, 0.068, 3.148, 0.049, 0.032, iron);
        box(off, 1.787, 0.071, 2.99, 0.775, 0.049, med ? body : '2d535a', 0, 0.04);
        plate(med ? 0 : 4, off - 0.427 * s, 1.85, 0.102, 1.735, 0.442);
        plate(med ? 1 : 15, off + 0.986 * s, 1.561, 0.11, 0.738, 0.2);
        if (med) {
          box(off + 0.995 * s, 1.993, 0.103, 0.214, 0.543, 0.015, band);
          box(off + 0.995 * s, 1.993, 0.106, 0.543, 0.214, 0.017, band);
        } else vent(off + 0.985 * s, 1.968, 0.11, 0.562, 0.307, 5);
        for (let u of [0.891, 2.261]) box(-u * s, 1.186, -0.009, 0.019, 0.612, 0.039, rub);
        box(-1.05 * s, 1.316, 0.01, 0.207, 0.062, 0.05, ink, 0, 0.015);
        box(0, 0.609, 0.024, 2.114, 0.105, 0.056, iron);
        stripe(0, 0.516, 0.038, 1.886, 0.09, 12, band);
        box(off, 2.566, 0, 2.953, 0.057, 0.092, ink);
        if (near) {
          for (let k = 0; k < 7; k++) box(off + (k - 3) * 0.437, 2.39, 0.082, 0.042, 0.14, 0.051, alloy);
          bolts(off, 1.788, 0.11, 2.91, 0.681);
          for (let i = 0; i < 26; i++) {
            let z = rand() * 1.98 - 1;
            box(z, 0.651 + rand() * 0.122, 0.015, 0.025 + rand() * 0.152, 0.009 + rand() * 0.034, 0.016, rust, [
              0,
              0,
              rand() * 0.31,
            ]);
          }
        }
      }
    });
    box(s * 0.522, 1.592, -2.612, 1.016, 1.846, 0.051, ink, 0, 0.022);
    box(s * 0.522, 1.592, -2.644, 0.976, 1.799, 0.038, body, 0, 0.035);
    box(s * 0.522, 1.94, -2.668, 0.791, 0.699, 0.029, glass, 0, 0.039);
    box(s * 0.522, 1.132, -2.675, 0.996, 0.205, 0.016, band);
    if (mid) {
      box(s * 0.946, 0.922, -2.693, 0.091, 0.483, 0.066, fire);
      box(s * 0.159, 1.378, -2.687, 0.171, 0.061, 0.057, rub);
      for (let y of [0.833, 1.53, 2.28]) box(s * 0.962, y, -2.68, 0.148, 0.079, 0.046, iron);
      box(s * 0.803, 2.682, -0.784, 0.071, 0.108, 3.54, iron);
    }
  }
  if (mid) {
    plate(2, 0.524, 1.119, -2.691, 0.666, 0.175, pi);
    box(0, 1.433, 2.156, 1.862, 0.164, 0.47, ink, 0, 0.04);
    ring(0.5, 1.61, 1.88, 0.178, 0.019, rub, [0.6, 0, 0]);
    line([0.5, 1.611, 1.88], [0.5, 1.421, 2.13], 0.037, ink);
    line([0.326, 1.61, 1.88], [0.674, 1.61, 1.88], 0.029, ink);
    for (let z of [-2.212, -0.911, 0.419]) box(0, 2.723, z, 1.72, 0.065, 0.071, iron);
    for (let x of [-0.6, 0.28]) line([x, 1.434, 2.424], [x + 0.488, 1.562, 2.37], 0.013, rub);
  }
  // Missing windscreen section on the driver's side. Faceted safety glass remains in the rubber seal.
  const wind = (x, y) => [x, y, 2.38 - (y - 1.38) * 0.42];
  if (!mid) polygon([wind(-0.97, 1.4), wind(0.97, 1.4), wind(0.97, 2.27), wind(-0.97, 2.27)], glass);
  else {
    polygon([wind(-0.963, 1.404), wind(-0.08, 1.404), wind(0.061, 2.27), wind(-0.963, 2.27)], glass, true);
    let edge = [-0.082, 0.021, 0.23, 0.31, 0.421, 0.477, 0.664, 0.73, 0.895, 0.963];
    for (let i = 0; i < edge.length - 1; i++) {
      let a = edge[i],
        b = edge[i + 1];
      for (let s of S) {
        let y = s < 0 ? 1.404 : 2.27;
        polygon([wind(a, y), wind(b, y), wind(a + 0.03, y - s * (0.04 + rand() * 0.158))], '8dadb7:4', true);
      }
    }
    if (near)
      for (let k = 0; k < 12; k++) {
        const a = (pi * 2 * k) / 12,
          r = 0.16 + rand() * 0.193;
        let p = (u, v) => {
          let q = wind(-0.473 + u, 1.88 + v);
          q[2] += 0.011;
          return q;
        };
        pipe(
          [p(0, 0), p(0.085 * cos(a + 0.35), 0.085 * sin(a + 0.35)), p(r * cos(a), r * sin(a))],
          0.003,
          'a1b4ae:4'
        );
      }
  }
  if (med) {
    box(0, 2.713, 0.56, 1.716, 0.194, 0.401, body, 0, 0.032);
    box(0, 2.79, 0.56, 1.62, 0.101, 0.326, ink, 0, 0.022);
    for (let s of S) box(s * 0.45, 2.888, 0.56, 0.684, 0.159, 0.282, s > 0 ? ice : fire, 0, 0.04);
  } else box(0, 2.46, 1.632, 1.45, 0.072, 0.127, iron);
}
const vehicle = 'src/props.js propHoverCar → src/r3.js van';
generate(
  'rescue',
  'Nexus response van',
  'Vehicles',
  vehicle,
  'Use alternate medical spots only. Add π to car yaw. Mount fits original bar at local Z +0.56. Omit duplicate decals and light geometry when adopting.',
  'Keep procedural car volumes. Mirrors extend beyond body.',
  'van',
  () => van(true)
);
generate(
  'courier',
  'Kito delivery van',
  'Vehicles',
  vehicle,
  'Use non-checkpoint van spots, yaw + π. Preserve the RNG sequence.',
  'Keep existing van collision.',
  'van',
  () => van(false)
);

const street = 'Infrastructure',
  props = 'src/props.js ',
  detail = 'Visual only. No new solids.';
function hydrant(color) {
  const profile = [
    [0.136, 0],
    [0.145, 0.043],
    [0.118, 0.06],
    [0.101, 0.114],
    [0.095, 0.38],
    [0.121, 0.417],
    [0.124, 0.624],
    [0.129, 0.658],
    [0.14, 0.685],
    [0.118, 0.718],
    [0.108, 0.751],
    [0.087, 0.778],
    [0.056, 0.793],
  ];
  part(
    new T.LatheGeometry(
      profile.filter((_, i) => mid || [0, 2, 4, 5, 8, 10, 12].includes(i)).map((a) => new T.Vector2(...a)),
      seg(24)
    ),
    color
  );
  cyl(0, 0.796, 0, 0.057, 0.054, iron, 0, 8);
  cyl(0, 0.837, 0, 0.04, 0.042, alloy, 0, 5);
  for (let a of [0, H, -H])
    at(0, 0.526, 0, a, () => {
      const r = a ? 0.069 : 0.091;
      cyl(0, 0, 0.13, r, 0.104, color, Z);
      cyl(0, 0, 0.176, r * 1.08, 0.026, ink, Z);
      cyl(0, 0, 0.195, r, 0.036, iron, Z, 10);
      cyl(0, 0, 0.22, 0.029, 0.024, alloy, Z, 6);
      if (mid) ring(0, 0, 0.208, r * 0.77, 0.006, alloy);
    });
  if (mid) {
    for (let y of [0.083, 0.349, 0.659, 0.703]) cyl(0, y, 0, y > 0.6 ? 0.144 : 0.115, 0.017, y > 0.6 ? iron : color);
    cyl(0, 0.257, 0, 0.104, 0.056, bone);
    cyl(0, 0.271, 0, 0.106, 0.012, fire);
    if (near) {
      for (let k = 0; k < 8; k++)
        at(0, 0, 0, (k * pi) / 4, () => {
          cyl(0, 0.061, 0.125, 0.013, 0.026, iron, 0, 6);
          cyl(0, 0.717, 0.126, 0.012, 0.027, alloy, 0, 6);
          box(0, 0.159, 0.101, 0.018, 0.189, 0.019, color);
        });
      for (let i = 0; i <= 18; i++) {
        let t = i / 18;
        ring(0.177 * t, 0.486 - 0.266 * 4 * t * (1 - t), 0.194 - 0.175 * t, 0.014, 0.0032, iron, i % 2 ? H : 0, 8);
      }
    }
  }
}
for (let s of S)
  generate(
    s > 0 ? 'hydrant' : 'hydrant-oxide',
    s > 0 ? 'Hydrant 07' : 'Hydrant • oxidized',
    street,
    'src/city.js hydrant',
    'Align main cap with kerb. Retain RC() test.',
    'Keep radius 0.2 m, height 0.85 m. Caps project slightly.',
    'hydrant',
    () => hydrant(s > 0 ? red : 'c89355:5')
  );
function jersey(s) {
  let prof = [
    [0.35, 0],
    [0.35, 0.083],
    [0.14, 0.31],
    [0.11, 0.947],
    [0.083, 1],
  ];
  for (let side of S)
    at(0, 0, 0, side === 1 ? 0 : pi, () => {
      for (let j = 0; j < 4; j++) {
        let [z, y] = prof[j],
          [d, h] = prof[j + 1];
        polygon(
          [
            [-1.58, y, z],
            [1.58, y, z],
            [1.58, h, d],
            [-1.58, h, d],
          ],
          'e1dfd6:3'
        );
      }
      at(0, 0.681, 0.127, [0.046, 0, 0], () => {
        stripe(0, 0.121, 0, 3.06, 0.197, 14, s > 0 ? yellow : red);
        if (mid) {
          plate(s > 0 ? 2 : 5, -0.669, -0.114, 0.013, 1.27, 0.291);
          bolts(-0.672, -0.112, 0.019, 1.204, 0.236);
          plate(s > 0 ? 12 : 1, 0.9, -0.11, 0.014, 0.704, 0.169);
          for (let x of [-1.446, 1.445]) box(x, 0.099, 0.022, 0.085, 0.261, 0.04, fire);
        }
      });
      for (let z of [0.228, -0.228]) box(1.576, 0.056, z, 0.012, 0.094, 0.137, ink);
    });
  box(0, 0.484, 0, 3.159, 0.966, 0.188, 'e9e1d3:3');
  box(0, 0.154, 0, 3.158, 0.301, 0.281, 'ded4c3:3');
  for (let s of S)
    for (let i = 0; i < 4; i++) {
      let [a, b] = prof[i],
        [d, h] = prof[i + 1],
        x = s * 1.58;
      polygon(
        [
          [x, b, -a],
          [x, b, a],
          [x, h, d],
          [x, h, -d],
        ],
        'dfd7cb:3',
        true
      );
    }
  box(0, 0.986, 0, 3.16, 0.028, 0.162, 'efeada:3');
  if (near)
    for (let x of [-1.29, -0.4, 0.4, 1.29]) {
      cyl(x, 0.999, 0, 0.043, 0.01, ink);
      ring(x, 1.002, 0, 0.039, 0.009, rust, Z, 10);
      for (let i = 0; i < 8; i++) {
        let y = 0.105 + rand() * 0.13;
        box(
          x + (rand() - 0.5) * 0.332,
          y,
          0.351 - (y - 0.083) * 0.925,
          0.02 + rand() * 0.145,
          0.014,
          0.014,
          '92735a:5',
          [-0.74, 0, rand() * 0.19]
        );
      }
    }
}
for (let s of S)
  generate(
    s > 0 ? 'barrier' : 'cordon',
    s > 0 ? 'Access barrier' : 'Isolation barrier',
    street,
    props + 'propBarrier',
    'Long axis X. Use yaw π/2 for rot=true.',
    'Keep original 3.2 × 1 × 0.7 m box.',
    'barrier',
    () => jersey(s)
  );
generate(
  'mast',
  'Transit light',
  street,
  props + 'propLamp',
  'Align blade along X. Preserve halo and light pool.',
  'Retain 0.25 m pole circle.',
  'mast',
  () => {
    cyl(0, 0.07, 0, 0.247, 0.14, iron);
    cyl(0, 0.42, 0, 0.179, 0.61, teal, 0, 16, 0.128);
    cyl(0, 3.728, 0, 0.113, 6.55, iron, 0, 14, 0.067);
    box(0, 7.04, 0, 1.731, 0.187, 0.464, ink, 0, 0.053);
    box(0, 6.932, 0, 1.565, 0.041, 0.36, ice);
    box(0, 7.153, 0, 1.384, 0.04, 0.27, teal);
    if (mid) {
      for (let y of [0.192, 0.7, 0.765, 1.9, 5.62, 6.81])
        cyl(0, y, 0, y < 1 ? 0.169 : 0.118, 0.065, y === 0.765 ? yellow : ink);
      for (let s of S) {
        line([0, 6.412, 0], [s * 0.569, 6.98, 0], 0.045, iron, true);
        box(s * 0.816, 7.05, 0, 0.083, 0.13, 0.491, ice);
      }
      box(0, 1.48, 0.11, 0.221, 0.63, 0.14, ink, 0, 0.021);
      plate(6, 0, 1.622, 0.183, 0.213, 0.06);
      stripe(0, 1.302, 0.183, 0.21, 0.093, 3);
      if (near) for (let i = -6; i <= 6; i++) box(i * 0.103, 7.188, 0, 0.022, 0.04, 0.278, iron);
    }
  }
);
generate(
  'drain',
  'Storm grate',
  street,
  'src/dressing.js dressStreet',
  'Sink bottom to kerb height minus 0.018 m. Keep thresholds clear.',
  detail,
  'drain',
  () => {
    box(0, 0.008, 0, 0.894, 0.016, 0.422, rub);
    for (let s of S) {
      box(s * 0.419, 0.017, 0, 0.055, 0.03, 0.42, iron);
      box(0, 0.017, s * 0.187, 0.796, 0.03, 0.046, iron);
    }
    for (let j = -6; j <= 6; j++) box(j * 0.061, 0.022, 0, 0.031, 0.024, 0.338, j % 5 ? iron : rust, 0, 0.005);
    if (mid)
      for (let s of S) {
        box(0, 0.021, s * 0.077, 0.792, 0.018, 0.021, iron);
        for (let k of S) cyl(s * 0.42, 0.033, 0.125 * k, 0.016, 0.005, ink, 0, 6);
      }
    if (near)
      for (let k = 0; k < 8; k++)
        rock(rand() * 0.74 - 0.37, 0.037, rand() * 0.28 - 0.14, 0.045, 0.009, 0.018, k % 3 ? rust : yellow, 0, k);
  }
);
function cabinet(worn) {
  let c = worn ? 'cac192:8' : '57908a';
  box(0, 0.413, 0, 0.575, 0.826, 0.283, c, 0, 0.034);
  box(0, 0.411, 0.139, 0.547, 0.773, 0.042, ink, 0, 0.014);
  box(0, 0.412, 0.159, 0.526, 0.75, 0.041, c, 0, 0.011);
  box(0, 0.821, 0.009, 0.59, 0.035, 0.349, iron);
  vent(-0.047, 0.189, 0.185, 0.332, 0.155, 6);
  plate(7, 0, 0.576, 0.182, 0.337, 0.084);
  if (!mid) return;
  plate(6, -0.049, 0.429, 0.181, 0.254, 0.066);
  for (let s of S) {
    box(-0.257, 0.41 + s * 0.246, 0.186, 0.036, 0.121, 0.044, iron);
    cyl(0.193, 0.398 + s * 0.056, 0.192, 0.022, 0.041, ink, Z, 8);
    box(s * 0.173, 0.031, 0.164, 0.043, 0.045, 0.045, iron);
  }
  box(0.193, 0.397, 0.217, 0.024, 0.139, 0.029, alloy, 0, 0.009);
  bolts(0, 0.41, 0.186, 0.446, 0.661);
  if (near)
    for (let i = 0; i < 4; i++) {
      let x = i * 0.086 - 0.134;
      cyl(x, 0.013, 0.084, 0.024, 0.042, iron);
      pipe(
        [
          [x, 0.006, 0.084],
          [x, -0.09 - i * 0.026, 0.084],
          [x + 0.061, -0.14 - i * 0.026, 0.067],
          [0.32, -0.14 - i * 0.026, -0.04],
        ],
        0.009,
        i % 2 ? rub : rust
      );
    }
}
generate(
  'grid',
  'Power cabinet',
  street,
  'src/dressing.js dressStreet',
  'Anchor at façade +0.15 m, Y 0.91 m. Cable tails below pivot.',
  detail,
  'grid',
  () => cabinet(false)
);
generate(
  'grid-rust',
  'Cabinet • salt bloom',
  street,
  'src/dressing.js dressStreet',
  'As grid. Use exposed alleys and port walls.',
  detail,
  'grid',
  () => cabinet(true)
);
generate(
  'bin',
  'Municipal bin',
  street,
  props + 'propBin',
  'Face the access hatch toward foot traffic.',
  'Preserve circle r 0.3, h 0.86.',
  'bin',
  () => {
    cyl(0, 0.385, 0, 0.236, 0.77, teal, 0, 24, 0.272);
    cyl(0, 0.781, 0, 0.282, 0.06, rub);
    ring(0, 0.805, 0, 0.268, 0.029, iron, Z);
    cyl(0, 0.065, 0, 0.26, 0.094, ink);
    if (mid) {
      for (let j = 0; j < 12; j++)
        at(0, 0, 0, (j * pi) / 6, () => box(0, 0.405, 0.258, 0.028, 0.62, 0.032, iron, [0.043, 0, 0]));
      for (let y of [0.144, 0.689, 0.734]) cyl(0, y, 0, 0.282, 0.03, y === 0.689 ? ice : ink, 0, 24);
      box(0, 0.456, 0.276, 0.313, 0.169, 0.039, ink, 0, 0.016);
      plate(11, 0, 0.469, 0.299, 0.293, 0.08);
      for (let k = 0; k < (near ? 10 : 3); k++)
        rock(
          rand() * 0.29 - 0.145,
          0.81,
          rand() * 0.25 - 0.12,
          0.074,
          0.047,
          0.061,
          [bone, ink, yellow][k % 3],
          0,
          k
        );
    }
  }
);
function bench(damaged) {
  for (let s of S) {
    let x = 0.786 * s;
    box(x, 0.034, -0.04, 0.137, 0.068, 0.602, iron, 0, 0.022);
    pipe(
      [
        [x, 0.049, -0.266],
        [x, 0.438, -0.199],
        [x, 0.461, 0.195],
        [x, 0.025, 0.217],
      ],
      0.054,
      teal,
      true
    );
    line([x, 0.373, -0.189], [x, 0.925, -0.346], 0.057, iron, true);
    if (mid) {
      pipe(
        [
          [x, 0.44, 0.178],
          [x, 0.61, 0.174],
          [x, 0.674, 0.121],
          [x, 0.674, -0.198],
          [x, 0.608, -0.256],
        ],
        0.024,
        iron
      );
      box(x, 0.675, -0.036, 0.089, 0.049, 0.303, ink, 0, 0.019);
      for (let z of [-0.273, 0.189]) cyl(x, 0.074, z, 0.024, 0.033, ink, 0, 6);
    }
  }
  for (let i = 0; i < (mid ? 5 : 1); i++)
    box(0, 0.482, mid ? 0.185 - i * 0.091 : 0, 1.9, 0.05, mid ? 0.082 : 0.446, wood, 0, 0.009);
  for (let i = 0; i < (mid ? 3 : 1); i++) {
    if (damaged && i === 2) box(-0.637, 0.871, -0.324, 0.629, 0.094, 0.056, wood, [-0.239, 0, -0.08], 0.011);
    else
      box(
        0,
        mid ? 0.626 + i * 0.12 : 0.74,
        mid ? -0.241 - i * 0.029 : -0.27,
        1.9,
        mid ? 0.105 : 0.347,
        0.054,
        wood,
        [-0.239, 0, 0],
        0.012
      );
  }
  if (mid) {
    box(0, 0.381, -0.028, 1.644, 0.066, 0.094, iron);
    box(-0.42, 0.73, -0.209, 0.563, 0.157, 0.031, teal, 0, 0.012);
    plate(9, -0.42, 0.73, -0.19, 0.545, 0.133);
    if (near)
      for (let s of S) for (let j = 0; j < 5; j++) cyl(0.794 * s, 0.507, 0.185 - j * 0.091, 0.01, 0.008, alloy, 0, 6);
  }
}
for (let s of S)
  generate(
    s > 0 ? 'bench' : 'bench-broken',
    s > 0 ? 'Shelter bench' : 'Bench • fractured',
    'Interiors',
    props + 'propBench',
    'Use only 1.9 m seats. Orient to existing face.',
    'Keep both pFoot calls and the layout RNG.',
    'bench',
    () => bench(s < 0)
  );

generate(
  'cooler',
  'Split condenser',
  'Interiors',
  'src/architecture.js cityCondenser',
  'Back rails flush on wall, Y = original centre − 0.77 m.',
  detail,
  'cooler',
  () => {
    box(0, 0.77, 0.303, 1.03, 0.678, 0.48, bone, 0, 0.032);
    for (let s of S) {
      box(s * 0.396, 0.399, 0.31, 0.069, 0.065, 0.62, iron);
      line([s * 0.396, 0, 0], [s * 0.396, 0.39, 0.51], 0.037, iron, true);
    }
    cyl(-0.14, 0.78, 0.55, 0.278, 0.05, ink, Z, 26);
    vent(0.322, 0.713, 0.547, 0.259, 0.27, 8);
    plate(13, 0.32, 0.981, 0.549, 0.266, 0.078);
    if (mid) {
      if (near)
        fan(-0.14, 0.78, 0.579, 0.145, 8, (x, y, z, a) =>
          box(x, y, z, 0.201, 0.076, 0.024, iron, [0, 0.12, a + 0.34])
        );
      cyl(-0.14, 0.78, 0.603, 0.068, 0.04, alloy, Z);
      for (let r of near ? [0.076, 0.119, 0.162, 0.205, 0.247, 0.28] : [0.26])
        ring(-0.14, 0.78, 0.614, r, 0.0075, bone);
      for (let s of S) line([-0.33, 0.78 - s * 0.191, 0.624], [0.05, 0.78 + s * 0.191, 0.624], 0.009, iron);
      pipe(
        [
          [0.499, 0.59, 0.28],
          [0.628, 0.59, 0.28],
          [0.628, 0.161, 0.28],
          [0.628, 0.109, 0.031],
        ],
        0.024,
        rust
      );
      bolts(0.309, 0.771, 0.558, 0.31, 0.584);
    }
  }
);
generate(
  'terminal',
  'Checkout terminal',
  'Interiors',
  'src/interiors.js conbini checkout',
  'Counter height 1.04 m. Aim screen into aisle.',
  detail,
  'terminal',
  () => {
    box(0, 0.065, 0, 0.364, 0.127, 0.302, ink, 0, 0.017);
    box(0, 0.063, 0.15, 0.332, 0.071, 0.021, iron, 0, 0.009);
    box(0, 0.191, -0.041, 0.081, 0.187, 0.07, iron);
    box(0, 0.344, -0.04, 0.329, 0.223, 0.054, ink, [-0.142, 0, 0], 0.013);
    at(0, 0.344, -0.04, [-0.142, 0, 0], () => {
      box(0, 0, 0.029, 0.296, 0.188, 0.013, glass);
      plate(9, 0, 0.031, 0.037, 0.24, 0.061);
      if (mid)
        for (let k = 0; k < 3; k++) box(-0.054, -0.031 - 0.016 * k, 0.039, 0.127 - k * 0.023, 0.006, 0.004, ice);
    });
    if (mid) {
      box(0, 0.142, 0.09, 0.245, 0.043, 0.106, iron, 0, 0.008);
      if (near)
        for (let i = 0; i < 9; i++)
          for (let k = 0; k < 3; k++)
            box((i - 4) * 0.025, 0.168, 0.058 + k * 0.033, 0.022, 0.012, 0.028, i === 8 ? yellow : ink);
      box(-0.149, 0.194, -0.033, 0.093, 0.132, 0.149, teal, 0, 0.014);
      box(-0.149, 0.263, -0.017, 0.069, 0.003, 0.052, bone);
      box(-0.149, 0.294, 0.009, 0.069, 0.065, 0.002, bone, [-0.22, 0, 0]);
      cyl(0.122, 0.061, 0.169, 0.017, 0.014, rub, Z);
    }
  }
);
generate(
  'pharmacy',
  'Cold storage',
  'Interiors',
  'src/interiors.js clinic or grocer cold case',
  'Use only against a clear wall in a bay at least 1 m wide.',
  'Requires map owner to fit existing cabinet solid.',
  null,
  () => {
    box(0, 0.997, -0.212, 0.95, 1.989, 0.191, teal, 0, 0.031);
    for (let s of S) box(s * 0.434, 1, 0, 0.078, 1.979, 0.611, bone, 0, 0.011);
    for (let y of [0.161, 1.88]) box(0, y, 0, 0.913, 0.244, 0.623, iron, 0, 0.013);
    plate(13, 0, 1.883, 0.319, 0.694, 0.176);
    vent(0, 0.144, 0.321, 0.677, 0.109, 5);
    for (let k = 0; k < 4; k++) {
      let y = 0.331 + k * 0.357;
      box(0, y, 0.072, 0.822, 0.041, 0.435, alloy);
      if (!mid) {
        box(0, y + 0.118, 0, 0.699, 0.189, 0.201, k % 2 ? red : bone);
        continue;
      }
      for (let j = -3; j <= 3; j++) {
        let x = j * 0.103;
        if ((j + k) % 4 === 0) continue;
        let col = [red, bone, teal, yellow][(k + 4 + j) % 4];
        if (k % 2) {
          cyl(x, y + 0.125, 0.103, 0.041, 0.2, col, 0, 9);
          if (near) {
            cyl(x, y + 0.231, 0.103, 0.024, 0.039, ink, 0, 7);
            cyl(x, y + 0.141, 0.103, 0.042, 0.082, bone, 0, 9);
          }
        } else {
          box(x, y + 0.128, 0.104, 0.093, 0.212, 0.112, col);
          if (near) box(x, y + 0.16, 0.163, 0.089, 0.041, 0.007, bone);
        }
      }
    }
    if (mid) for (let s of S) box(0.384 * s, 1, 0.274, 0.018, 1.479, 0.018, ice);
  }
);
function kit(med) {
  const c = med ? red : yellow;
  box(0, 0.145, 0, 0.569, 0.253, 0.369, c, 0, 0.037);
  box(0, 0.177, 0, 0.595, 0.034, 0.381, ink, 0, 0.012);
  box(0, 0.224, 0, 0.579, 0.09, 0.372, c, 0, 0.022);
  for (let s of S) {
    box(0.209 * s, 0.144, 0, 0.048, 0.276, 0.395, ink, 0, 0.012);
    if (mid) {
      box(s * 0.21, 0.167, 0.208, 0.062, 0.104, 0.028, iron, 0, 0.007);
      box(s * 0.21, 0.176, 0.227, 0.04, 0.066, 0.011, alloy);
      box(s * 0.081, 0.131, 0.211, 0.029, 0.035, 0.069, ink);
      for (let k of S) box(s * 0.252, 0.054, k * 0.152, 0.089, 0.078, 0.086, rub, 0, 0.019);
    }
  }
  box(0, 0.135, 0.246, 0.194, 0.039, 0.034, ink, 0, 0.009);
  if (med) {
    box(0, 0.274, 0, 0.058, 0.01, 0.23, bone);
    box(0, 0.274, 0, 0.228, 0.011, 0.058, bone);
  } else plate(15, 0, 0.271, 0, 0.329, 0.096, [-H, 0, 0]);
  if (mid) {
    plate(med ? 8 : 15, 0, 0.218, 0.19, 0.231, 0.057);
    if (near)
      for (let s of S)
        for (let i = -2; i <= 2; i++) box(s * 0.277, 0.24, i * 0.061, 0.043, 0.072, 0.034, c, 0, 0.008);
  }
}
for (let s of S)
  generate(
    s > 0 ? 'trauma' : 'kit',
    s > 0 ? 'Trauma kit' : 'Field toolbox',
    'Evacuation',
    'src/aftermath.js kit',
    'Match local box centre. Retain the loose items separately. Never a pickup.',
    detail,
    s > 0 ? 'trauma' : 'kit',
    () => kit(s > 0)
  );
generate(
  'case',
  'Lost luggage',
  'Evacuation',
  'src/streets.js broken shelter',
  'Under the southern seat at Y 0.04, yaw 0.12.',
  detail,
  'case',
  () => {
    box(0, 0.211, 0, 0.559, 0.342, 0.391, 'ae6946', 0, 0.051);
    box(0, 0.205, 0, 0.571, 0.031, 0.409, ink, 0, 0.011);
    for (let s of S) {
      box(0.17 * s, 0.209, 0, 0.042, 0.373, 0.412, ink, 0, 0.009);
      if (mid) {
        box(0.17 * s, 0.207, 0.212, 0.061, 0.092, 0.033, iron, 0, 0.008);
        for (let k of S) cyl(s * 0.206, 0.046, k * 0.138, 0.046, 0.042, rub, X, 10);
        box(s * 0.076, 0.194, 0.228, 0.034, 0.029, 0.048, iron);
      }
    }
    box(0, 0.194, 0.246, 0.165, 0.033, 0.034, ink, 0, 0.009);
    if (mid) {
      plate(12, -0.012, 0.386, 0, 0.25, 0.071, [-H, 0.24, 0]);
      for (let j = -2; j <= 2; j++) box(j * 0.056, 0.376, 0, 0.022, 0.024, 0.312, 'a55a3c', 0, 0.008);
    }
  }
);
generate(
  'notices',
  'Discarded notices',
  'Evacuation',
  'src/city.js scraps or src/dressing.js paper',
  'On flat dry pavement, keep clear of stairs.',
  detail,
  null,
  () => {
    for (let j = 0; j < (near ? 7 : mid ? 4 : 2); j++)
      at(0.38 * sin(8 * j), 0.004 + j * 0.003, 0.29 * cos(7 * j), j * 1.77, () => {
        box(0, 0, 0, 0.174, 0.002, 0.239, bone);
        plate(j % 2 ? 5 : 3, 0, 0.002, -0.074, 0.162, 0.047, [-H, 0, 0]);
        if (near)
          for (let k = 0; k < 8; k++)
            box(-0.012, 0.002, -0.028 + k * 0.015, 0.071 + rand() * 0.062, 0.001, 0.003, ink);
        polygon(
          [
            [-0.087, 0, 0.119],
            [-0.087, 0.019, 0.168],
            [0.087, 0.014, 0.168],
            [0.087, 0, 0.119],
          ],
          bone,
          true
        );
      });
  }
);
generate(
  'freight',
  'Bonded crate',
  'Industrial',
  props + 'propCrate',
  'Unit crate at base height. Uniform scale by s, subtract s/2 from centre Y.',
  'Keep propCrates aggregate solid.',
  'freight',
  () => {
    box(0, 0.499, 0, 0.91, 0.932, 0.91, wood, 0, 0.014);
    for (let i = 0; i < 4; i++)
      at(0, 0, 0, i * H, () => {
        for (let s of S) {
          box(s * 0.441, 0.5, 0.466, 0.102, 0.991, 0.061, wood, 0, 0.011);
          box(0, 0.5 + s * 0.435, 0.46, 0.822, 0.124, 0.077, wood, 0, 0.008);
          if (mid) box(s * 0.316, 0.499, 0.475, 0.049, 0.983, 0.057, iron);
        }
        if (mid) {
          box(0, 0.5, 0.466, 0.953, 0.097, 0.031, 'd2b396:6', [0, 0, 0.79]);
          box(-0.038, 0.585, 0.487, 0.548, 0.197, 0.023, ink);
          plate(i % 2 ? 2 : 4, -0.038, 0.585, 0.501, 0.521, 0.145);
          bolts(0, 0.504, 0.502, 0.881, 0.884);
        }
      });
  }
);
generate(
  'valve',
  'Gate valve',
  'Industrial',
  'src/rebirth-petrochem.js petroPlant',
  'Insert between pipe ends at Y 0.3 m. Keep out of tank damage volumes.',
  detail,
  null,
  () => {
    cyl(0, 0.3, 0, 0.134, 1.25, teal, X, 24);
    cyl(0, 0.435, 0, 0.172, 0.474, teal, 0, 20, 0.114);
    for (let s of S) {
      cyl(0.398 * s, 0.3, 0, 0.214, 0.109, iron, X, 20);
      cyl(0.407 * s, 0.3, 0, 0.219, 0.018, rub, X);
      if (near)
        for (let i = 0; i < 8; i++)
          cyl(0.398 * s, 0.3 + 0.173 * sin((i * pi) / 4), 0.173 * cos((i * pi) / 4), 0.021, 0.144, alloy, X, 6);
    }
    cyl(0, 0.626, 0, 0.167, 0.076, iron);
    cyl(0, 0.78, 0, 0.038, 0.271, alloy);
    ring(0, 0.903, 0, 0.295, 0.029, red, Z, 24);
    for (let k = 0; k < 3; k++) at(0, 0, 0, (k * pi) / 3, () => box(0, 0.9, 0, 0.564, 0.038, 0.032, red));
    if (mid) {
      cyl(0, 0.923, 0, 0.062, 0.058, iron, 0, 6);
      box(0, 0.441, 0.179, 0.281, 0.097, 0.035, ink);
      plate(10, 0, 0.441, 0.198, 0.266, 0.073);
      if (near) for (let i = 0; i < 9; i++) cyl(0, 0.689 + i * 0.021, 0, 0.046, 0.007, iron);
    }
  }
);
generate(
  'genset',
  'Emergency generator',
  'Industrial',
  'src/rebirth-nexus.js service bays, petroYard',
  'Against rear service wall, vents facing lane.',
  'Fit existing machinery footprint or request map collision review.',
  null,
  () => {
    box(0, 0.129, 0, 1.788, 0.242, 0.92, ink, 0, 0.043);
    box(0, 0.741, 0, 1.66, 1.073, 0.864, yellow, 0, 0.058);
    box(0, 1.292, 0, 1.71, 0.068, 0.88, ink, 0, 0.016);
    for (let s of S)
      at(0, 0, 0, s > 0 ? 0 : pi, () => {
        vent(-0.443, 0.745, 0.441, 0.604, 0.821, 13);
        box(0.319, 0.745, 0.442, 0.809, 0.844, 0.024, ink, 0, 0.023);
        box(0.322, 0.744, 0.454, 0.778, 0.808, 0.018, 'bcb9a7');
        plate(7, 0.308, 0.474, 0.468, 0.489, 0.13);
        if (mid) {
          box(0.288, 0.912, 0.481, 0.572, 0.283, 0.064, ink, 0, 0.017);
          for (let i = 0; i < 3; i++) {
            cyl(0.101 + 0.165 * i, 0.935, 0.525, 0.063, 0.035, bone, Z);
            line([0.101 + 0.165 * i, 0.93, 0.547], [0.083 + 0.165 * i, 0.967, 0.547], 0.006, ink);
          }
          box(0.313, 0.816, 0.521, 0.371, 0.019, 0.016, ice);
          bolts(0.32, 0.751, 0.474, 0.709, 0.737);
          stripe(0, 0.149, 0.466, 1.444, 0.105, 14);
        }
      });
    if (mid) {
      cyl(-0.36, 1.409, 0, 0.117, 0.19, iron);
      pipe(
        [
          [-0.36, 1.426, 0],
          [-0.36, 1.606, 0],
          [-0.6, 1.606, 0],
        ],
        0.064,
        ink
      );
      for (let s of S) at(s * 0.823, 0.741, 0, H * s, () => vent(0, 0, 0.019, 0.668, 0.829, 12));
    }
  }
);
function verge(autumn) {
  for (let i = 0; i < (near ? 6 : mid ? 4 : 2); i++)
    rock(
      0.38 * sin(i * 1.94),
      0.051,
      0.26 * cos(i * 5),
      0.182 / (i * 0.24 + 1),
      0.177 / (1 + i * 0.33),
      0.146,
      'c5d3b2:10',
      1,
      i
    );
  for (let i = 0; i < (near ? 86 : mid ? 38 : 12); i++) {
    const h = 0.16 + rand() * 0.367,
      lean = 0.042 + rand() * 0.173,
      w = 0.013 + rand() * 0.026,
      x = rand() * 0.881 - 0.441,
      z = rand() * 0.548 - 0.274;
    at(x, 0, z, rand() * 6.28, () => {
      const c = autumn
        ? ['d5a83e:11', 'af6023:11', '8d9138:11'][i % 3]
        : ['82aa50:11', '659750:11', '99bb54:11'][i % 3];
      const p = [-w, 0.61 * h, lean * 0.42],
        q = [w, 0.61 * h, lean * 0.42];
      polygon([[-w * 0.41, 0, 0], [w * 0.41, 0, 0], q, p], c, true);
      polygon([p, q, [0.023, h, lean]], c, true);
      if (near && i % 6 === 0)
        polygon(
          [
            [-0.02, 0.007, 0],
            [0.053, 0.015, 0.023],
            [0.107, 0.021, 0],
            [0.041, 0.013, -0.033],
          ],
          autumn ? red : 'ebada1',
          true
        );
    });
  }
}
for (let s of S)
  generate(
    s > 0 ? 'sedge' : 'sedge-gold',
    s > 0 ? 'Canal sedge' : 'Sedge • dry bank',
    'Nature',
    'src/dressing.js grass + drift',
    'Scatter on level garden or rail margins. Rotate patches. Preserve collision and shadows of trees.',
    detail,
    'sedge',
    () => verge(s < 0)
  );

function sedan() {
  const body = 'bd492c',
    frame = '452e29:8';
  // Section stations, from boot to crushed nose. Shoulder and sill widths taper separately.
  const stations = [
    [-2.32, 0.72, 0.73, 0.79],
    [-2.19, 0.896, 0.989, 0.907],
    [-1.7, 0.936, 1.026, 0.933],
    [-1.08, 0.954, 1.037, 0.961],
    [0.88, 0.944, 1.018, 0.936],
    [1.598, 0.926, 0.984, 0.946],
    [2.066, 0.912, 0.895, 0.882],
    [2.277, 0.768, 0.73, 0.764],
  ];
  function band(z, w, h, b) {
    return [
      [-w * 0.96, 0.226, z],
      [-w, 0.625, z],
      [-b, h - 0.106, z],
      [-b * 0.896, h, z],
      [b * 0.896, h, z],
      [b, h - 0.106, z],
      [w, 0.625, z],
      [w * 0.96, 0.226, z],
    ];
  }
  const rows = stations.map((v) => band(...v));
  for (let j = 1; j < rows.length; j++)
    for (let k = 0; k < 7; k++) {
      let a = rows[j - 1],
        b = rows[j];
      polygon([a[k], b[k], b[k + 1], a[k + 1]], k === 3 && j === 4 ? ink : body);
    }
  for (let s of S) {
    const cap = rows[s < 0 ? 0 : rows.length - 1];
    for (let k = 0; k < 3; k++) polygon([cap[k], cap[k + 1], cap[6 - k], cap[7 - k]], frame, true);
    for (let z of [-1.23, 1.547]) {
      at(s * 0.836, 0.37, z, H * s, () => {
        cyl(0, 0, 0.089, 0.41, 0.052, rub, Z, 22);
        for (let k = 0; k < 10; k++) {
          let a = (k * pi) / 10,
            b = a + pi / 10;
          line([0.433 * cos(a), 0.433 * sin(a), 0.124], [0.433 * cos(b), 0.433 * sin(b), 0.124], 0.047, ink, true);
        }
      });
      wheel(s * 0.844, 0.369, z, s, 0.362);
    }
    box(s * 0.945, 0.332, 0.146, 0.073, 0.127, 1.883, ink, 0, 0.027);
    if (mid) {
      line([s * 0.951, 0.838, 0.128], [s * 0.956, 0.363, 0.15], 0.009, rub);
      line([s * 0.944, 0.855, -0.786], [s * 0.95, 0.366, -0.519], 0.008, ink);
      for (let z of [-0.611, 0.289]) box(s * 0.953, 0.816, z, 0.035, 0.057, 0.195, ink, 0, 0.016);
      box(s * 0.964, 0.404, 0.181, 0.047, 0.032, 1.768, rust);
      box(s * 0.98, 1.064, 0.781, 0.19, 0.103, 0.128, body, 0, 0.031);
      box(s * 0.98, 1.064, 0.714, 0.164, 0.079, 0.009, glass);
      box(s * 0.414, 1.069, 0.081, 0.511, 0.292, 0.146, ink, [-0.21, 0, 0], 0.069);
      box(s * 0.414, 1.295, 0.006, 0.275, 0.205, 0.118, ink, 0, 0.035);
    }
    const a = [s * 0.863, 1.012, -1.608],
      b = [s * 0.654, 1.493, -0.85],
      d = [s * 0.664, 1.492, 0.279],
      e = [s * 0.861, 1.006, 1.046];
    pipe([a, b, d, e], 0.075, body, true);
    line([s * 0.846, 1.015, -0.248], [s * 0.668, 1.487, -0.256], 0.084, ink, true);
    polygon([a, b, [s * 0.664, 1.486, -0.256], [s * 0.85, 1.016, -0.256]], glass, true);
    if (s < 0 || !mid) polygon([[s * 0.85, 1.016, -0.256], [s * 0.664, 1.486, -0.256], d, e], glass, true);
  }
  box(0, 1.481, -0.29, 1.362, 0.079, 1.197, body, 0, 0.038);
  polygon(
    [
      [-0.866, 1.014, -1.631],
      [-0.655, 1.489, -0.85],
      [0.655, 1.489, -0.85],
      [0.866, 1.014, -1.631],
    ],
    glass,
    true
  );
  const point = (x, y) => [x, 1.01 + y * 0.486, 1.046 - y * 0.764];
  polygon([point(-0.858, 0), point(0.861, 0), point(0.666, 1), point(-0.666, 1)], glass, true);
  if (near)
    for (let i = 0; i < 16; i++) {
      let a = (i * pi) / 8,
        t = 0.12 + rand() * 0.18;
      const d = (r, k) => point(0.383 + r * cos(k), 0.542 + r * sin(k));
      pipe([d(0, a), d(0.09, a + 0.332), d(t, a)], 0.0032, 'e1e1c9:4');
    }
  box(0, 0.642, 2.245, 1.569, 0.219, 0.139, ink, [0, 0.014, -0.022], 0.039);
  box(0, 0.419, 2.287, 1.799, 0.221, 0.127, iron, [0, -0.067, -0.062], 0.052);
  box(0, 0.409, -2.279, 1.673, 0.138, 0.153, ink, 0, 0.03);
  box(0, 0.678, -2.316, 1.509, 0.1, 0.066, red);
  for (let s of S) {
    box(0.569 * s, 0.657, 2.322, 0.394, 0.081, 0.015, s > 0 ? ice : glass);
    box(0.617 * s, 0.691, -2.353, 0.357, 0.067, 0.021, fire);
    if (mid) box(0.603 * s, 0.872, -2.207, 0.337, 0.071, 0.087, red);
  }
  if (mid) {
    vent(0, 0.646, 2.316, 0.676, 0.151, 4);
    plate(12, 0, 0.443, -2.362, 0.434, 0.112, pi);
    for (let i = 0; i < 16; i++)
      box(0.76 + rand() * 0.68, 0.009, rand() * 1.15, 0.071, 0.01, 0.046, glass, rand() * pi);
    if (near)
      for (let i = 0; i < 14; i++)
        box(
          0.957,
          0.51 + rand() * 0.21,
          rand() * 0.23,
          0.007,
          0.008 + rand() * 0.021,
          0.106 + rand() * 0.358,
          rust,
          [0.29, 0, 0]
        );
  }
}
generate(
  'sedan',
  'Wrecked coupe',
  'Vehicles',
  'src/r3.js sedan',
  'Align nose with car yaw + π. Allow space on driver side for safety glass. Avoid police checkpoints.',
  'Retain original propHoverCarProc collision and nav.',
  'sedan',
  sedan
);
generate(
  'signal',
  'Crossing signal',
  street,
  'src/streets.js transit mast',
  'Attach to existing poles, facing traffic, bottom at least 2.4 m up.',
  detail,
  null,
  () => {
    box(0, 0.67, 0, 0.511, 1.347, 0.222, ink, 0, 0.044);
    box(0, 0.67, 0.118, 0.467, 1.295, 0.045, yellow, 0, 0.021);
    for (let k = 0; k < 3; k++) {
      let y = 0.269 + k * 0.4;
      cyl(0, y, 0.147, 0.186, 0.081, rub, Z, 24);
      cyl(0, y, 0.19, 0.141, 0.022, [teal, '6f481e:4', fire][k], Z, 24);
      if (mid) {
        ring(0, y, 0.206, 0.147, 0.011, iron);
        for (let j = 0; j < 12; j++) {
          const a = (j * pi) / 12,
            b = ((j + 1) * pi) / 12,
            v = (t, z) => [0.171 * cos(t), y + 0.171 * sin(t), z];
          polygon([v(a, 0.174), v(a, 0.276 + 0.097 * sin(a)), v(b, 0.276 + 0.097 * sin(b)), v(b, 0.174)], ink, true);
        }
      }
    }
    if (mid) {
      bolts(0, 0.67, 0.149, 0.399, 1.201);
      for (let y of [0.217, 1.114]) {
        box(0, y, -0.168, 0.096, 0.096, 0.156, iron);
        ring(0, y, -0.314, 0.097, 0.021, iron, Z);
      }
      pipe(
        [
          [0.143, 0.191, -0.1],
          [0.152, 0.068, -0.231],
          [0.023, 0.046, -0.266],
          [0, 0.19, -0.325],
        ],
        0.013,
        rub
      );
    }
  }
);

// Export a review-only snapshot of the game's builders. No renderer or world startup.
async function originals() {
  const src = (file) => fs.readFileSync('src/' + file + '.js', 'utf8').replaceAll('\r', '');
  const slice = (file, a, b) => {
    const s = src(file),
      start = s.indexOf(a),
      end = s.indexOf(b, start + 1);
    if (start < 0 || end < 0) throw Error(file + ' missing anchor ' + a + ' or ' + b);
    return s.slice(start, end);
  };
  const { MeshoptDecoder: D } = await import('../../vendor/addons/libs/meshopt_decoder.module.js');
  await D.ready;
  function vehicleGeometry(kind) {
    const b = fs.readFileSync('models/car_' + kind + '.glb'),
      len = b.readUInt32LE(12),
      doc = JSON.parse(b.subarray(20, 20 + len)),
      van = new T.BufferGeometry();
    function decode(id, type) {
      const x = doc.bufferViews[id].extensions.KHR_meshopt_compression,
        bytes = new Uint8Array(x.count * x.byteStride);
      D.decodeGltfBuffer(
        bytes,
        x.count,
        x.byteStride,
        b.subarray(28 + len + (x.byteOffset || 0), 28 + len + (x.byteOffset || 0) + x.byteLength),
        x.mode,
        x.filter
      );
      return new T.BufferAttribute(new type(bytes.buffer), x.byteStride / type.BYTES_PER_ELEMENT);
    }
    van.setAttribute('position', decode(0, Float32Array));
    van.setIndex(decode(2, Uint16Array));
    return van;
  }
  const van = vehicleGeometry('van'),
    sedan = vehicleGeometry('sedan');
  const parts = [
    slice('engine', 'const TAU', 'const canvas'),
    slice('engine', 'let GEO_EMIT', 'const MESH'),
    slice('city', 'const WORLD', 'function signTexture'),
    src('props'),
    src('architecture'),
    slice('r3', 'function weldVerts', 'function spatialChunks'),
    slice('r3', 'function weldGeometry', 'const _cullBoxW'),
    slice('r3', 'const CAR_LAYOUT', 'async function loadMeshyCars'),
  ].join('\n');
  const setup =
    'const g=new Geo(),R=mulberry(7),m=M4.create(); const B=(x,y,z,w,h,d,c,e=0,id=0,a=0)=>g.box(M4.trs(m,x,y,z,0,a,0,w,h,d),c,e,id);\n';
  const shelter =
    slice('streets', 'const m = M4.create()', '// Two-colour enamel') +
    slice('streets', 'const shelterTrim', '// Traction cables').replace(
      'const s = Math.sign(z),',
      'if (x!==-3.4 || z!==12.5) continue; const s = Math.sign(z),'
    );
  const ox = slice('aftermath', 'const rand=mulberry', 'rescueBars.length').split('    if(medical){')[0];
  const baseline = {
    sedan: 'return weldGeometry(carParts(sedan,"sedan")).rotateY(Math.PI/2)',
    van: 'return weldGeometry(carParts(van,"van")).rotateY(Math.PI/2)',
    bench: 'propBench(g,R,0,0,"+z")',
    bin: 'propBin(g,R,0,0)',
    mast: 'propLamp(g,0,0)',
    barrier: 'propBarrier(g,0,0,false)',
    freight: 'propCrate(g,0,.5,0,1,0)',
    cooler: 'cityCondenser(cityElevation(g,0,0,"+z"),0,.77,true,true)',
    grid:
      'const {box}=cityElevation(g,0,-.151,"+z"),c=0,cab=[.134,.22,.213],ink=[.017,.024,.033];' +
      slice('dressing', 'box(c,1.323', 'p([[c,.943') +
      'return g.build().translate(0,-.91,0);',
    drain:
      'const {box}=cityElevation(g,0,-.675,"+z"),u=0,y=.012,ink=[.017,.024,.033],zinc=[.204,.245,.238];' +
      slice('dressing', 'box(u,y,.675', 'for(let i=0;i<17;i++)'),
    case:
      'const x=.52,z=0,brass=[.5,.22,.065],iron=[.09,.12,.146],tar=[.023,.031,.04],ivory=[.73,.69,.54];' +
      slice('streets', 'for (const dx of [-0.52', '    }\n    for (const a of [-0.82').replace(
        '[-0.52, 0.16]',
        '[-0.52]'
      ) +
      'return g.build().translate(0,-.04,0).rotateY(-.12);',
    shelter: '{' + shelter.replace('if (broken) {', 'if (false) {') + '}return g.build().translate(3.4,0,-12.5);',
    kit: '{' + ox + '}kit(0,0,false)}',
    trauma: '{' + ox + 'box(x,.283,z,.069,.012,.21,chalk);box(x,.284,z,.22,.012,.063,chalk);}kit(0,0,true)}',
    sedge:
      '{' +
      slice('dressing', 'const R=mulberry(0x51c4)', '  function pot(') +
      'grass(0,0,0,.46,10);drift(0,0,.84,10)}',
    hydrant: 'const q=[0,0,0];' + slice('city', 'B(q[0], 0.4, q[2], 0.26', 'WORLD.circles.push'),
    terminal: 'B(0,.10,0,.35,.2,.30,[.12,.12,.13]);B(0,.34,.05,.28,.2,.01,[.3,1,.6],1.2);',
  };
  for (let [id, code] of Object.entries(baseline)) {
    let geo;
    try {
      geo = new Function('THREE', 'van', 'sedan', parts + '\n' + setup + code + '\nreturn g.build();')(T, van, sedan);
    } catch (e) {
      console.error('Failed on', id);
      throw e;
    }
    reset(0);
    g.p = [...geo.attributes.position.array];
    g.n = [...geo.attributes.normal.array];
    g.i = [...geo.index.array];
    const attr = geo.attributes;
    for (let k = 0; k < g.p.length; k += 3) {
      const mat = attr.nqm.getY(k / 3),
        power = attr.nqm.getX(k / 3);
      const color = mat === 25 ? [0.49, 0.52, 0.48] : Array.from(attr.color.array.slice(k, k + 3));
      g.c.push(...color.map((c) => c * (1 + power)));
    }
    const item = { id: 'base-' + id, name: 'Original ' + id, file: 'reference/base-' + id + '.glb', levels: [] };
    pack(item, 0);
    save(item);
    records.push(item);
  }
  finish();
}
originals().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
