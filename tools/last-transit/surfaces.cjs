// Node 24, Sharp from the existing tooling. Single-asset downloads only at build time.
const fs = require('node:fs'),
  sharp = require('../fal_assets/node_modules/sharp'),
  crypto = require('node:crypto');
const root = 'assets/last-transit/',
  folder = process.argv[2] || 'build/transit/scans',
  S = 512;
const scans = {
  asphalt: ['asphalt_02', 3],
  concrete: ['concrete_wall_008', 2.5],
  brick: ['red_brick_03', 2.2],
  rust: ['rusty_metal_02', 1.6],
  wood: ['weathered_brown_planks', 2],
  soil: ['brown_mud_03', 2],
  facade: ['plastered_wall_02', 2],
  bark: ['bark_brown_02', 1.4],
  shutter: ['painted_metal_shutter', 2.4],
  stone: ['rock_face_03', 2.5],
};
const sources = {},
  maps = {},
  results = [],
  clamp = (x) => Math.max(0, Math.min(255, Math.round(x)));
let seed = 7;
function rnd() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
async function read(id, k) {
  const file = id + '_' + k + '_1k.jpg',
    p = folder + '/' + file,
    url = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/' + id + '/' + file;
  if (!fs.existsSync(p)) {
    const r = await fetch(url);
    if (!r.ok) throw Error(url + ' ' + r.status);
    fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  }
  const buf = fs.readFileSync(p);
  sources[file] = { url, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
  return sharp(buf).resize(S, S).toColourspace('srgb').raw().toBuffer();
}
const raw = (width, height = width) => ({ raw: { width, height, channels: 3 } });
async function emit(id, channels, size = S) {
  const files = {};
  let bytes = 0;
  for (const [k, data] of Object.entries(channels)) {
    let path = 'maps/' + id + '-' + k + '.webp',
      q = k === 'n' ? 93 : k === 'c' ? 86 : 82;
    const { size: b } = await sharp(data, raw(size))
      .webp({ quality: q, effort: 5, smartSubsample: true })
      .toFile(root + path);
    files[k] = path;
    bytes += b;
  }
  results.push({
    id,
    size,
    metres: scans[id]?.[1] ?? ({ glass: 1.5, plastic: 0.6, fabric: 0.55, tile: 1.2, paint: 1.2, wet: 3 }[id] || 1),
    files,
    bytes,
  });
  maps[id] = channels;
}
function heightNormal(h, scale) {
  let n = Buffer.alloc(h.length),
    ix = (x, y) => 3 * ((x & 511) + (y & 511) * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let a = (h[ix(x - 1, y)] - h[ix(x + 1, y)]) * scale,
        b = (h[ix(x, y + 1)] - h[ix(x, y - 1)]) * scale,
        l = 127 / Math.hypot(a, b, 1),
        i = ix(x, y);
      n.set([128 + a * l, 128 + b * l, 128 + l], i);
    }
  return n;
}
async function main() {
  fs.mkdirSync(folder, { recursive: true });
  fs.mkdirSync(root + 'maps', { recursive: true });
  for (const [id, [slug]] of Object.entries(scans)) {
    const [c, n, h, r, a] = await Promise.all(
      ['diff', 'nor_gl', 'disp', 'rough', 'ao'].map((k) => (k === 'ao' && id === 'stone' ? null : read(slug, k)))
    );
    const orm = Buffer.alloc(c.length);
    for (let i = 0; i < c.length; i += 3) {
      let metal = id === 'rust' ? Math.max(0, 1 - (c[i] - c[i + 2]) / 45) * 0.56 : id === 'shutter' ? 0.18 : 0;
      orm.set([a ? a[i] : 255, Math.max(85, r[i]), metal * 255], i);
    }
    await emit(id, { c, n, orm, h });
  }
  // Periodic weave, grout bevels, scratches, oxidation and water filling asphalt depressions.
  for (const id of ['paint', 'plastic', 'glass', 'fabric', 'tile', 'wet']) {
    const c = Buffer.alloc(S * S * 3),
      h = Buffer.alloc(c.length),
      orm = Buffer.alloc(c.length);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        let i = (x + y * S) * 3,
          v = maps.facade.h[i],
          grain = rnd() - 0.5,
          w = maps.rust.h[i],
          rgb,
          ht,
          ro,
          met = 0,
          ao = 255;
        if (id === 'wet') {
          const f = maps.asphalt,
            a = f.h[i],
            pool = Math.min(
              1,
              Math.max(0, (145 - a + Math.sin((x * Math.PI) / 128) * 14 + Math.cos((y * Math.PI) / 64) * 9) / 32)
            );
          rgb = f.c.slice(i, i + 3).map((k) => k * (0.79 - pool * 0.24));
          ht = a * (1 - pool) + 145 * pool;
          ro = 125 - pool * 93;
          ao = f.orm[i];
        } else if (id === 'fabric') {
          let weave =
            Math.sin((x * Math.PI) / 2) * Math.cos((y * Math.PI) / 4) * 19 + Math.sin((y * Math.PI) / 2) * 11;
          rgb = [111, 126, 118].map((k) => k + weave + grain * 19);
          ht = 130 + weave + grain * 8;
          ro = 226 + grain * 18;
        } else if (id === 'tile') {
          let d = Math.min(x % 128, y % 128, 127 - (x % 128), 127 - (y % 128)),
            t = ((x >> 7) * 5 + (y >> 7) * 3) % 7;
          rgb = (d < 2 ? [62, 61, 55] : [158 + t, 183 + t, 173 + t]).map((k) => k + grain * 9 + (v - 128) * 0.16);
          ht = d < 2 ? 84 : d === 2 ? 115 : 137 + grain * 3;
          ro = d < 2 ? 200 : 84 + v * 0.22;
          ao = d < 2 ? 181 : 255;
        } else {
          const scratch = Math.sin(((x * 2 + y * 23) * Math.PI) / 256) > 0.995 && v > 150,
            bare = id === 'paint' && (w < 58 || w > 212 || scratch);
          rgb = bare
            ? [...maps.rust.c.slice(i, i + 3)]
            : { plastic: [64, 73, 74], paint: [68, 114, 123], glass: [52, 87, 98] }[id].map(
                (k) => k + (v - 128) * 0.16 + grain * 8 + (scratch ? 19 : 0)
              );
          ro = bare ? 154 : id === 'glass' ? 37 + v * 0.27 : id === 'plastic' ? 172 + grain * 19 : 123 + v * 0.25;
          ht = bare ? 88 + w * 0.11 : 130 + grain * (id === 'plastic' ? 12 : 3) - (scratch ? 8 : 0);
          met = bare ? 115 : id === 'paint' ? 18 : 0;
        }
        c.set(rgb.map(clamp), i);
        h.fill(clamp(ht), i, i + 3);
        orm.set([ao, clamp(ro), met], i);
      }
    await emit(id, { c, n: heightNormal(h, id === 'glass' ? 0.012 : 0.023), orm, h });
  }
  // Four by four, with an 8px guard at each edge. Bottom row is a decal sheet.
  // 0 paint, 1 steel, 2 rubber, 3 concrete, 4 glass, 5 rust, 6 wood, 7 polymer
  // 8 grime, 9 lens, 10 stone, 11 foliage, 12..15 graphic plates.
  const size = 1024,
    c = Buffer.alloc(size * size * 3),
    n = Buffer.alloc(c.length),
    orm = Buffer.alloc(c.length),
    e = Buffer.alloc(c.length);
  const decals = [
    ['NEXUS', 'MOBILE RESPONSE'],
    ['07', 'RESCUE   /   S-7'],
    ['KEEP CLEAR', 'EMERGENCY  ACCESS'],
    ['A3', 'EVAC  CLOSED'],
    ['KITO', 'EXPRESS FREIGHT'],
    ['NO ENTRY', 'SECTOR   07'],
    ['P-04', 'POWER   /   480 V'],
    ['CAUTION', 'HIGH VOLTAGE'],
    ['MED', 'TRAUMA   04'],
    ['02:17', 'LAST DEPARTURE'],
    ['DANGER', 'ISOLATION'],
    ['WASTE', 'MUNICIPAL  07'],
    ['07 - 418', 'TRANSIT AUTHORITY'],
    ['COLD', 'UNIT  03'],
    ['EXIT  〉', 'PLATFORM  A'],
    ['NQ-41', 'FIELD SERVICE'],
  ];
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256">';
  for (let j = 0; j < 16; j++) {
    let [a, b] = decals[j],
      bg = ['#132d33', '#c43d21', '#eaa338', '#102934'][j % 4],
      ink = j % 4 === 2 ? '#161c20' : '#fbf2d7';
    svg +=
      '<g transform="translate(' +
      (j >> 2) * 256 +
      ' ' +
      (j % 4) * 64 +
      ')"><rect width="256" height="64" fill="' +
      bg +
      '"/><path fill="' +
      ink +
      '" d="M10 8h5v48h-5z M21 43h222v1H21z"/><g font-family="Arial,sans-serif" font-weight="900" fill="' +
      ink +
      '"><text x="22" y="38" font-size="33" letter-spacing="1">' +
      a +
      '</text><text x="23" y="56" font-size="11" letter-spacing="1">' +
      b +
      '</text></g>';
    for (let k = 0; k < 7; k++)
      svg += '<rect x="' + (224 + k * 3) + '" y="48" height="8" width="' + (k % 3 ? 1 : 2) + '" fill="' + ink + '"/>';
    svg += '</g>';
  }
  const labels = await sharp(Buffer.from(svg + '</svg>'))
    .removeAlpha()
    .raw()
    .toBuffer();
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let t = (x >> 8) + (y >> 8) * 4,
        u = x % 256,
        v = y % 256,
        i = (x + y * size) * 3,
        j = 3 * (2 * u + 2 * v * S);
      const f =
        maps[
          [
            'facade',
            'rust',
            'plastic',
            'concrete',
            'glass',
            'rust',
            'wood',
            'plastic',
            'facade',
            'glass',
            'stone',
            'bark',
          ][t] || 'facade'
        ];
      const edge = Math.min(u, v, 255 - u, 255 - v),
        speck = rnd(),
        noise = maps.rust.h[j],
        r = maps.facade.h[j];
      let value = [218, 180, 200, 255, 184, 255, 255, 216, 160, 252, 255, 213][t] || 230;
      const chip =
        (t === 0 || t === 8 || t === 1) &&
        ((edge < 11 + (maps.soil.h[j] - 115) * 0.075 && speck < 0.49) ||
          (noise < 61 && r < 122) ||
          (noise > 202 && speck < 0.57));
      let rough = [153, 103, 212, 203, 54, 178, 198, 158, 185, 91, 198, 201, 156, 151, 148, 150][t];
      let metal = t === 1 ? 215 : t === 5 ? 74 : chip ? 124 : t === 0 ? 19 : 0;
      const dirt = maps.soil.h[j],
        stain = maps.stone.h[j],
        streak = maps.rust.c[(2 * u + 2 * Math.floor(v * 0.21) * 512) * 3 + 2];
      let luma =
        (noise - 128) * 0.22 + (r - 128) * 0.12 + (dirt - 128) * 0.19 + (stain - 128) * 0.18 + (speck - 0.5) * 27;
      if (t === 0 || t === 8 || t === 3) {
        luma -= Math.max(0, (154 - streak) * 0.48) * (1 - v / 287);
        luma -= Math.max(0, 26 - edge) * 1.12 * (0.6 + speck);
        luma -= dirt < 93 && stain < 130 ? 33 : 0;
      }
      if (t === 0 || t === 8) luma -= Math.max(v - 178, 0) * (0.44 + 0.24 * Math.sin(u * 0.31));
      for (let k = 0; k < 3; k++) {
        const base =
          t >= 12 ? labels[3 * (x + (y - 768) * 1024) + k] : [3, 5, 6, 10].includes(t) ? f.c[j + k] : value;
        c[i + k] = chip ? [140, 107, 82][k] : clamp(base + (t === 9 ? 0 : luma * (t >= 12 ? 0.53 : 0.88)));
        n[i + k] = clamp(
          [128, 128, 255][k] + (f.n[j + k] - [128, 128, 255][k]) * (t >= 12 ? 0.15 : t === 0 ? 0.44 : 0.8)
        );
        e[i + k] = t === 9 ? (v < 128 ? [61, 213, 255] : [255, 32, 8])[k] : 0;
      }
      orm.set([f.orm[j], clamp(rough - luma * 0.55), metal], i);
    }
  await emit('transit', { c, n, orm, e }, size);
  fs.writeFileSync(root + 'surfaces.json', JSON.stringify(results, null, 2) + '\n');
  fs.writeFileSync(
    'tools/last-transit/sources.json',
    JSON.stringify(Object.fromEntries(Object.entries(sources).sort()), null, 2) + '\n'
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
