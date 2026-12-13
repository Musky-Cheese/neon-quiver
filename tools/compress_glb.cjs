#!/usr/bin/env node
// Shrinks a GLB for download without changing what the game draws from it.
//
//   node tools/compress_glb.cjs models/a.glb [models/b.glb ...] [--webp] [--out dir] [--report file.json]
//   node tools/compress_glb.cjs models/a.glb --plain --out build/plain     (undo: a GLB every other tool here can read)
//
// Run it last, on what the model tools (make_rig, optimize_glb, meshy_*, fal_assets/build_asset) wrote. A file that is
// already compressed is left as it is (only --webp and --plain still act on it).
//
// - Geometry and animation go through KHR_meshopt_compression (the ratified form of EXT_meshopt_compression: same
//   container, plus the denser version-1 vertex stream, which is worth 7% here). The decoder is
//   vendor/addons/libs/meshopt_decoder.module.js and every load goes through GLBLoader in src/engine.js.
//   Triangles and vertices are reordered for the codec first.
// - Positions and UVs stay floats in the file and in the game. They are snapped to a fixed power-of-two grid and
//   stored with the EXPONENTIAL filter, which decodes to exactly those floats: positions 1/8192 m (0.06 mm off at
//   most; the tree and the hedge, which the game draws at several times their file size, 1/32768), UVs 1/16384 (1/16 of a texel
//   on a 2048 map). A snapped position never crosses a multiple of 5 mm, so load code that sorts vertices with
//   round-number planes (the street props' lamp masks) decides exactly as before.
// - Skin weights that are whole 255ths (every breed's are) are stored as those bytes, which loses nothing: GLBLoader
//   hands back the same Float32 values the float file gave. Any others are snapped to 1/65536, each vertex still
//   summing to exactly 1.
// - car_*.glb keep their positions bit for bit: carParts() in src/r3.js derives paint, glass, tyres and crease
//   normals from them with hard thresholds, and any snapping flips a few triangles.
// - Float normals become 12-bit and 16-bit tangents 11-bit octahedral vectors (OCTAHEDRAL filter,
//   KHR_mesh_quantization): at most 0.06 and 0.12 degrees from the source, checked here. (The normal maps these
//   vectors orient are 8-bit, a step of 0.45 degrees.) GLBLoader turns the normals back into the Float32 attribute
//   the materials and batches were built around, so vertex layouts and shaders do not change.
// - Everything else (colours, joints, part ids, the rig's packed normals and rotations, indices) is stored bit for bit.
// - --webp re-encodes JPEG textures as WebP at the lowest quality that still measures 42 dB PSNR against the decoded
//   JPEG, and keeps the JPEG when WebP is not smaller or cannot reach it (noisy normal maps cannot: WebP halves chroma).
// Every compressed view is decoded again with the shipped decoder and compared byte for byte before the file is written.
// Needs the asset tools once: npm ci --prefix tools/fal_assets --ignore-scripts
'use strict';
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const need = n => require(require.resolve(n, { paths: [path.join(__dirname, 'fal_assets'), process.cwd()] }));
const { MeshoptEncoder: E } = need('meshoptimizer');
const EXT = 'KHR_meshopt_compression', OLD = 'EXT_meshopt_compression', PSNR_MIN = 42, OCT_BITS = { 3: 12, 4: 11 }, OCT_MAX_DEG = { 3: 0.06, 4: 0.12 };   // by component count: normals, tangents
const EXACT_POSITIONS = /^car_/, UNUSED_MR = /^mz_/, FINE_POSITIONS = [/^(tree|prop_hedge)/, -15], LATTICE = 200;   // 1/LATTICE m: the planes a snapped position may not cross
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const GRID = { POSITION: -13, TEXCOORD_0: -14, TEXCOORD_1: -14, WEIGHTS_0: -16 };   // log2 of the grid step

function readGlb(file) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8')), o = 20 + jl;
  return { json, bin: new Uint8Array(b.buffer, b.byteOffset + o + 8, b.readUInt32LE(o)), size: b.length };
}
function writeGlb(file, json, bin) {
  let js = Buffer.from(JSON.stringify(json), 'utf8'); if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - js.length % 4, 0x20)]);
  const head = Buffer.alloc(20), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546C67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + bin.length, 8);
  head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4E4F534A, 16); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(file, Buffer.concat([head, js, bh, bin]));
}
const bytesOf = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.length), Buffer.from(b.buffer, b.byteOffset, b.length)) === 0;
const psnr = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return s ? 10 * Math.log10(255 * 255 * a.length / s) : Infinity; };

async function main() {
  const args = process.argv.slice(2), files = [], opt = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--webp') opt.webp = true; else if (a === '--plain') opt.plain = true; else if (a === '--out') opt.out = args[++i];
    else if (a === '--report') opt.report = args[++i]; else files.push(a);
  }
  if (!files.length) { console.error(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 22).join('\n')); process.exit(2); }
  const { MeshoptDecoder: D } = await import(pathToFileURL(path.join(__dirname, '..', 'vendor', 'addons', 'libs', 'meshopt_decoder.module.js')).href);
  await Promise.all([E.ready, D.ready]);
  const reports = [];
  for (const f of files) {
    const r = await convert(f, opt.out ? path.join(opt.out, path.basename(f)) : f, opt, D);
    reports.push(r);
    console.log(`${r.file}  ${r.before} -> ${r.after} B (${(100 * r.after / r.before).toFixed(1)}%)  geometry ${r.geometryBefore} -> ${r.geometryAfter}  images ${r.imagesBefore} -> ${r.imagesAfter}  tris ${JSON.stringify(r.trisBefore)} -> ${JSON.stringify(r.trisAfter)}`);
  }
  if (opt.report) fs.writeFileSync(opt.report, JSON.stringify(reports, null, 1));
}

async function convert(src, dst, opt, D) {
  const { json: J, bin, size } = readGlb(src);
  const report = { file: path.basename(src), before: size, meshes: [], textures: [] };
  const already = (J.extensionsUsed || []).includes(EXT), exact = EXACT_POSITIONS.test(path.basename(src));
  const grid = s => s === 'POSITION' && FINE_POSITIONS[0].test(path.basename(src)) ? FINE_POSITIONS[1] : GRID[s];
  if ((J.extensionsUsed || []).includes(OLD)) throw Error('re-encode from a plain file: ' + src);
  const decode = (enc, count, stride, mode, filter) => { const o = new Uint8Array(count * stride); D.decodeGltfBuffer(o, count, stride, enc, mode, filter); return o; };
  // ---- source views, decoded if the file is already compressed
  const cache = new Map();
  const view = vi => {
    if (cache.has(vi)) return cache.get(vi);
    const v = J.bufferViews[vi], x = v.extensions && v.extensions[EXT];
    const out = x ? decode(bin.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength), x.count, x.byteStride, x.mode, x.filter) : bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    cache.set(vi, out); return out;
  };
  const read = ai => {
    const a = J.accessors[ai], T = CT[a.componentType], nc = NC[a.type], v = J.bufferViews[a.bufferView], raw = view(a.bufferView);
    const es = T.BYTES_PER_ELEMENT, stride = v.byteStride || es * nc, out = new T(a.count * nc), ob = bytesOf(out), base = a.byteOffset || 0;
    for (let i = 0; i < a.count; i++) ob.set(raw.subarray(base + i * stride, base + i * stride + es * nc), i * es * nc);
    return out;
  };
  const sceneTris = () => (J.scenes || []).map(s => { let t = 0; const walk = n => { const nd = J.nodes[n]; if (nd.mesh !== undefined) for (const p of J.meshes[nd.mesh].primitives) t += J.accessors[p.indices].count / 3; (nd.children || []).forEach(walk); }; s.nodes.forEach(walk); return t; });
  report.trisBefore = sceneTris();
  const imgViews = new Set((J.images || []).map(i => i.bufferView)), srcViews = J.bufferViews;
  report.imagesBefore = [...imgViews].reduce((s, v) => s + srcViews[v].byteLength, 0);
  report.geometryBefore = srcViews.reduce((s, v, i) => s + (imgViews.has(i) ? 0 : (v.extensions && v.extensions[EXT] ? v.extensions[EXT].byteLength : v.byteLength)), 0);

  // ---- output buffer
  const chunks = [], views = [], checks = []; let off = 0, foff = 0, quantized = false;
  const push = b => { const pad = (4 - off % 4) % 4; if (pad) { chunks.push(new Uint8Array(pad)); off += pad; } chunks.push(b); const o = off; off += b.length; return o; };
  const plainView = (b, extra) => { views.push({ buffer: 0, byteOffset: push(b), byteLength: b.length, ...extra }); return views.length - 1; };
  // enc: codec output. expect: the bytes the decoder must hand back
  const packed = (enc, expect, count, stride, mode, filter, extra) => {
    if (opt.plain) return plainView(expect, extra);
    const o = push(enc); foff += (4 - foff % 4) % 4;
    views.push({ buffer: 1, byteOffset: foff, byteLength: count * stride, ...extra, extensions: { [EXT]: { buffer: 0, byteOffset: o, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
    foff += count * stride; checks.push([views.length - 1, expect]);
    return views.length - 1;
  };
  const vcode = (raw, count, stride) => E.encodeVertexBufferLevel(raw, count, stride, 3, 1);
  // snap floats to a grid of 2^e and pack them for the EXPONENTIAL filter (24-bit mantissa, 8-bit exponent)
  const snap = (src, nc, e, unitSum, lattice) => {
    const step = 2 ** e, n = src.length, floats = new Float32Array(n), enc = new Uint32Array(n), one = Math.round(1 / step);
    for (let i = 0; i < n; i += nc) {
      let sum = 0, big = i;
      for (let k = i; k < i + nc; k++) {
        const v = src[k]; let m = Math.round(v / step);
        if (lattice) {   // keep v on its side of the nearest lattice plane (compared the way the game would: a float against a decimal literal)
          const T = parseFloat((Math.round(v * lattice) / lattice).toFixed(4));
          if (v !== T) { if (v < T) while (m * step >= T) m--; else while (m * step <= T) m++; if (m !== Math.round(v / step)) snap.moved++; }
        }
        if (Math.abs(m) >= 0x800000) throw Error('value outside the 24-bit grid'); enc[k] = m; sum += m; if (m > (enc[big] | 0)) big = k;
      }
      if (unitSum && sum !== one) enc[big] += one - sum;
      for (let k = i; k < i + nc; k++) { const m = enc[k] | 0; floats[k] = m * step; enc[k] = (((e & 255) << 24) | (m & 0xffffff)) >>> 0; }
    }
    return { floats, enc };
  };
  // unit vectors (xyz, plus a sign in w for tangents) as octahedral int16; returns what the decoder will produce and the worst angle
  const oct = (src, nc, scale, count) => {
    const f = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) f[i * 4 + k] = src[i * nc + k] * scale; f[i * 4 + 3] = nc === 4 ? src[i * nc + 3] * scale : 1; }
    const coded = E.encodeFilterOct(f, count, 8, OCT_BITS[nc]), value = decode(vcode(coded, count, 8), count, 8, 'ATTRIBUTES', 'OCTAHEDRAL'), d = new Int16Array(value.buffer);
    let worst = 0;
    for (let i = 0; i < count; i++) {
      let dot = 0, a = 0, b = 0; for (let k = 0; k < 3; k++) { const x = d[i * 4 + k], y = f[i * 4 + k]; dot += x * y; a += x * x; b += y * y; }
      if (b > 1e-12) worst = Math.max(worst, Math.acos(Math.min(1, dot / Math.sqrt(a * b))) * 180 / Math.PI);
      if (nc === 4 && Math.sign(d[i * 4 + 3]) !== Math.sign(src[i * 4 + 3])) throw Error('tangent sign changed');
    }
    if (worst > OCT_MAX_DEG[nc]) throw Error(`octahedral error ${worst} deg`);
    return { coded, value, worst };
  };
  snap.moved = 0;
  const done = new Set();
  const setAcc = (ai, vi, count, patch) => {
    const a = J.accessors[ai]; a.bufferView = vi; delete a.byteOffset; a.count = count;
    if (patch && patch.componentType !== a.componentType) { delete a.min; delete a.max; }   // bounds written for the old number type (positions get theirs again below)
    Object.assign(a, patch); done.add(ai);
  };

  if (already) {
    // geometry was packed by an earlier run: carry every view across untouched (or decoded, for --plain)
    J.bufferViews.forEach((v, vi) => {
      if (imgViews.has(vi)) { views.push(null); return; }
      const x = v.extensions && v.extensions[EXT], { buffer, byteOffset, byteLength, extensions, ...extra } = v;
      if (!x) plainView(view(vi), extra);
      else packed(bin.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength), view(vi), x.count, x.byteStride, x.mode, x.filter, extra);
    });
  } else for (const [mi, mesh] of J.meshes.entries()) for (const prim of mesh.primitives) {
    if ((prim.mode ?? 4) !== 4 || prim.targets) throw Error('only plain triangle lists are handled');
    const sems = Object.keys(prim.attributes);
    if (done.has(prim.indices) || sems.some(s => done.has(prim.attributes[s]))) throw Error('accessors shared between primitives are not handled');
    const idx = Uint32Array.from(read(prim.indices)), nv = J.accessors[prim.attributes.POSITION].count;
    const rec = { mesh: mi, name: mesh.name || '', tris: idx.length / 3, vertsBefore: nv, maxError: {} };
    // reorder for the codec, dropping unreferenced vertices
    const [remap, unique] = E.reorderMesh(idx, true, true);
    rec.verts = unique;
    // one stream per attribute: `coded` goes to the codec, `value` is what must come back (both `stride` bytes a vertex)
    const streams = [];
    for (const s of sems) {
      const acc = J.accessors[prim.attributes[s]], nc = NC[acc.type], a = read(prim.attributes[s]), arr = new a.constructor(unique * nc), es = arr.BYTES_PER_ELEMENT;
      for (let v = 0; v < nv; v++) { const t = remap[v]; if (t !== 0xffffffff) for (let k = 0; k < nc; k++) arr[t * nc + k] = a[v * nc + k]; }
      if (s === 'WEIGHTS_0' && arr instanceof Float32Array && nc === 4 && arr.every(w => Math.fround(Math.round(w * 255) / 255) === w)) {
        // every weight is a whole number of 255ths (the rig tools bake them that way): store the numerators, which is exact
        const b = Uint8Array.from(arr, w => Math.round(w * 255));
        rec.maxError[s] = 0; rec.weights = 'exact 255ths';
        streams.push({ s, coded: b, value: b, stride: 4, patch: { componentType: 5121, normalized: true } });
      } else if (arr instanceof Float32Array && grid(s) !== undefined && !(exact && s === 'POSITION')) {
        const q = snap(arr, nc, grid(s), s === 'WEIGHTS_0', s === 'POSITION' ? LATTICE : 0);
        let worst = 0; for (let i = 0; i < arr.length; i++) worst = Math.max(worst, Math.abs(arr[i] - q.floats[i]));
        rec.maxError[s] = worst;
        streams.push({ s, coded: bytesOf(q.enc), value: bytesOf(q.floats), stride: 4 * nc, filter: 'EXPONENTIAL' });
      } else if ((s === 'NORMAL' && (arr instanceof Float32Array || (arr instanceof Int16Array && acc.normalized))) || (s === 'TANGENT' && arr instanceof Int16Array && acc.normalized)) {
        const q = oct(arr, nc, arr instanceof Int16Array ? 1 / 32767 : 1, unique);
        rec.maxError[s + '_deg'] = q.worst; quantized = true;
        streams.push({ s, coded: q.coded, value: q.value, stride: 8, filter: 'OCTAHEDRAL', extra: nc === 3 ? { byteStride: 8 } : {}, patch: { componentType: 5122, normalized: true } });
      } else if ((es * nc) % 4) {   // the codec wants a stride that is a multiple of four: pad, as the rig's packed normals already are
        const st = es * nc, ps = st + 4 - st % 4, p = new Uint8Array(unique * ps), raw = bytesOf(arr);
        for (let i = 0; i < unique; i++) p.set(raw.subarray(i * st, (i + 1) * st), i * ps);
        streams.push({ s, coded: p, value: p, stride: ps, extra: { byteStride: ps } });
      } else streams.push({ s, coded: bytesOf(arr), value: bytesOf(arr), stride: es * nc });
    }
    // Vertex order. The codec stores each vertex as a difference from the one before it, and these atlases repeat a
    // position once per UV island. Order A is plain first-use order; order B keeps every copy of a position next to
    // the first one, which costs a little in the index stream. Keep whichever is smaller.
    const permute = (b, st, to) => { const o = new Uint8Array(b.length); for (let v = 0; v < unique; v++) o.set(b.subarray(v * st, (v + 1) * st), to[v] * st); return o; };
    const build = to => {
      const st = streams.map(x => to ? { ...x, coded: permute(x.coded, x.stride, to), value: x.value === x.coded ? null : permute(x.value, x.stride, to) } : { ...x });
      for (const x of st) { if (!x.value) x.value = x.coded; x.enc = vcode(x.coded, unique, x.stride); }
      const wide = unique > 65535, out = wide ? (to ? idx.map(v => to[v]) : idx) : Uint16Array.from(idx, v => to ? to[v] : v);
      const ienc = E.encodeIndexBuffer(bytesOf(out), out.length, wide ? 4 : 2);
      // the index codec may rotate a triangle's corners (same triangle, same winding): what it returns is the file's index buffer
      const got = decode(ienc, out.length, wide ? 4 : 2, 'TRIANGLES'), g = new out.constructor(got.buffer);
      for (let i = 0; i < out.length; i += 3) { const r = g[i] === out[i] ? 0 : g[i] === out[i + 1] ? 1 : 2; if (g[i] !== out[i + r] || g[i + 1] !== out[i + (r + 1) % 3] || g[i + 2] !== out[i + (r + 2) % 3]) throw Error('index stream changed a triangle'); }
      return { st, wide, ienc, indices: got, count: out.length, bytes: st.reduce((n, x) => n + x.enc.length, ienc.length) };
    };
    let best = build(null);
    {
      const pos = streams.find(x => x.s === 'POSITION'), key = new Uint32Array(pos.value.buffer, pos.value.byteOffset, unique * 3), seen = new Map(), members = [];
      for (let v = 0; v < unique; v++) { const k = key[v * 3] + ',' + key[v * 3 + 1] + ',' + key[v * 3 + 2]; let g = seen.get(k); if (g === undefined) { g = members.length; seen.set(k, g); members.push([]); } members[g].push(v); }
      rec.positions = members.length;
      if (members.length < unique) { const to = new Uint32Array(unique); let n = 0; for (const m of members) for (const v of m) to[v] = n++; const alt = build(to); rec.orderBytes = [best.bytes, alt.bytes]; if (alt.bytes < best.bytes) best = alt; }
    }
    for (const x of best.st) {
      setAcc(prim.attributes[x.s], packed(x.enc, x.value, unique, x.stride, 'ATTRIBUTES', x.filter, { target: 34962, ...x.extra }), unique, x.patch);
      if (x.s === 'POSITION') {
        const a = J.accessors[prim.attributes.POSITION], f = new Float32Array(x.value.buffer, x.value.byteOffset, unique * 3), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < f.length; i++) { mn[i % 3] = Math.min(mn[i % 3], f[i]); mx[i % 3] = Math.max(mx[i % 3], f[i]); } a.min = mn; a.max = mx;
      }
    }
    setAcc(prim.indices, packed(best.ienc, best.indices, best.count, best.wide ? 4 : 2, 'TRIANGLES', null, { target: 34963 }), best.count, { componentType: best.wide ? 5125 : 5123 });
    report.meshes.push(rec);
    report.latticeMoves = snap.moved;
  }
  // ---- everything else an accessor points at: animation tracks are packed, the rest (bind matrices) is copied
  if (!already) {
    const anim = new Set(); for (const an of J.animations || []) for (const s of an.samplers) { anim.add(s.input); anim.add(s.output); }
    for (const [ai, a] of J.accessors.entries()) {
      if (done.has(ai) || a.bufferView === undefined) continue;
      if (a.sparse) throw Error('sparse accessors are not handled');
      const raw = bytesOf(read(ai)), stride = raw.length / a.count;
      setAcc(ai, anim.has(ai) && stride % 4 === 0 && a.count > 16 ? packed(vcode(raw, a.count, stride), raw, a.count, stride, 'ATTRIBUTES', null, {}) : plainView(raw, {}), a.count);
    }
  }
  // ---- textures
  // The breed loader (loadMeshyZombies in src/rig.js) builds its material from the colour and normal maps only, so a
  // metal-roughness map in an mz_ file is downloaded and decoded for nothing. Drop it, and anything else left unreferenced.
  if (!already && UNUSED_MR.test(path.basename(src))) {
    for (const m of J.materials || []) if (m.pbrMetallicRoughness) delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    const slots = m => [m.pbrMetallicRoughness?.baseColorTexture, m.pbrMetallicRoughness?.metallicRoughnessTexture, m.normalTexture, m.occlusionTexture, m.emissiveTexture].filter(Boolean);
    const srcOf = t => t.source ?? t.extensions?.EXT_texture_webp?.source;
    const keepT = [...new Set((J.materials || []).flatMap(m => slots(m).map(t => t.index)))].sort((a, b) => a - b);
    const keepI = [...new Set(keepT.map(t => srcOf(J.textures[t])))].sort((a, b) => a - b);
    report.dropped = (J.images || []).map((im, i) => keepI.includes(i) ? null : { image: i, name: im.name || '', bytes: srcViews[im.bufferView].byteLength, why: 'metal-roughness map the game never samples' }).filter(Boolean);
    for (const m of J.materials || []) for (const t of slots(m)) t.index = keepT.indexOf(t.index);
    J.textures = keepT.map(t => J.textures[t]); J.images = keepI.map(i => J.images[i]);
    for (const t of J.textures) { if (t.source !== undefined) t.source = keepI.indexOf(t.source); const w = t.extensions?.EXT_texture_webp; if (w) w.source = keepI.indexOf(w.source); }
  }
  const sharp = opt.webp ? need('sharp') : null;
  for (const [ii, im] of (J.images || []).entries()) {
    let b = view(im.bufferView); const rec = { image: ii, name: im.name || '', from: im.mimeType, bytesBefore: b.length };
    if (sharp && im.mimeType === 'image/jpeg') {
      const { data: A, info } = await sharp(Buffer.from(b)).raw().toBuffer({ resolveWithObject: true });
      rec.size = [info.width, info.height];
      const enc = async q => { const w = await sharp(A, { raw: info }).webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer(); return [w, psnr(A, await sharp(w).raw().toBuffer())]; };
      let lo = 50, hi = 100, best = null;
      while (lo <= hi) { const q = (lo + hi) >> 1, [w, p] = await enc(q); if (p >= PSNR_MIN) { best = { w, p, q }; hi = q - 1; } else lo = q + 1; }
      if (best && best.w.length < b.length * 0.97) { b = new Uint8Array(best.w); im.mimeType = 'image/webp'; rec.psnr = +best.p.toFixed(2); rec.quality = best.q; }
      else rec.kept = best ? `WebP at ${PSNR_MIN} dB is ${best.w.length} B at quality ${best.q}: not smaller` : `WebP reaches ${(await enc(100))[1].toFixed(1)} dB at quality 100`;
    }
    rec.to = im.mimeType; rec.bytes = b.length;
    if (already) { views[im.bufferView] = null; const vi = plainView(b, {}); views[im.bufferView] = views.pop(); void vi; } else im.bufferView = plainView(b, {});
    report.textures.push(rec);
  }
  const ext = { used: new Set(J.extensionsUsed || []), req: new Set(J.extensionsRequired || []) }, both = n => { ext.used.add(n); ext.req.add(n); };
  if ((J.images || []).some(i => i.mimeType === 'image/webp')) {
    for (const t of J.textures || []) if (t.source !== undefined && J.images[t.source].mimeType === 'image/webp') { t.extensions = { ...t.extensions, EXT_texture_webp: { source: t.source } }; delete t.source; }
    both('EXT_texture_webp');
  }
  if (quantized) both('KHR_mesh_quantization');
  if (opt.plain) { ext.used.delete(EXT); ext.req.delete(EXT); } else both(EXT);
  if (ext.used.size) J.extensionsUsed = [...ext.used].sort(); else delete J.extensionsUsed;
  if (ext.req.size) J.extensionsRequired = [...ext.req].sort(); else delete J.extensionsRequired;
  // ---- assemble
  J.bufferViews = views;
  const body = new Uint8Array(off + (4 - off % 4) % 4); let o = 0; for (const c of chunks) { body.set(c, o); o += c.length; }
  J.buffers = opt.plain ? [{ byteLength: body.length }] : [{ byteLength: body.length }, { byteLength: foff, extensions: { [EXT]: { fallback: true } } }];
  // ---- prove the shipped decoder returns exactly what was intended
  for (const [vi, expect] of checks) {
    const x = views[vi].extensions[EXT];
    if (!same(decode(body.subarray(x.byteOffset, x.byteOffset + x.byteLength), x.count, x.byteStride, x.mode, x.filter), expect)) throw Error(`${src}: view ${vi} does not decode to its source`);
  }
  report.verifiedViews = checks.length;
  fs.mkdirSync(path.dirname(path.resolve(dst)), { recursive: true });
  writeGlb(dst, J, Buffer.from(body.buffer));
  report.after = fs.statSync(dst).size; report.trisAfter = sceneTris();
  report.imagesAfter = (J.images || []).reduce((s, i) => s + views[i.bufferView].byteLength, 0);
  report.geometryAfter = views.reduce((s, v, i) => s + ((J.images || []).some(im => im.bufferView === i) ? 0 : (v.extensions ? v.extensions[EXT].byteLength : v.byteLength)), 0);
  return report;
}
main().catch(e => { console.error(e); process.exit(1); });
