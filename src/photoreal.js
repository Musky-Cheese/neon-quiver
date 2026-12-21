/* ============================================================
   Photorealism Look: runtime for the baked light (PHOTOREALISM.md)
   The Look ('photo' in theme.js) has one locked sun. Direct sun stays live; sky light and every bounce come from data
   baked for one section, Sakura Gardens from the torii to the manor, court and hall:
     - a 2048 x 2048 lightmap: the ground from above in its lower-left quarter, wall, floor and beam charts in the rest
     - two probe grids (garden, manor) that light small geometry and everything that moves
   The shader side is in gpu.js (PRU, PRT). Garden lighting files load only for the daylight Look.
   Lightmap UVs are not stored. prLayout derives them from the built world, the same way in the game and in the
   export for the bake (tools/photoreal), and a hash of the result ties a bake to the geometry it was made for.
   ============================================================ */
const PR_SECTION = { x0: -36, z0: 160, x1: 36, z1: 228 };
const PR_GROUND = { x0: -40, z0: 154, size: 80 };          // the top-down ground map: 80 x 80 m in 1024 x 1024
const PR_ATLAS = 2048, PR_GROUND_PX = 1024;
const PR_HALL = { x0: -9.9, x1: 9.9, z0: 213, z1: 225, y0: 1.0, y1: 4.9 };   // the manor under its roof: denser charts, its own probes
const PR_PROBES = {
  ext: { o: [-37, 0.4, 159], cell: [2, 1.25, 2], n: [38, 8, 36] },           // counts along x, y, z
  int: { o: [-9.75, 1.35, 213.25], cell: [0.5, 0.5, 0.5], n: [40, 8, 24] },
};
const PR_DIR = 'baked/garden/';
const PR = { on: false, state: 'idle', layout: null, meshes: [], mat: null, k: 0, manifest: null, note: '', t: 0 };

// ---- lightmap charts: one rectangle per large flat quad of the section's merged geometry ----
// The world is boxes: two triangles (a,b,c)(a,c,d) per face. A face of at least 0.05 m2 inside the section gets a
// rectangle sized by its metres; the ground is left to the top-down map, small and round things to the probes.
function prLayout() {
  if (PR.layout) return PR.layout;
  const S = PR_SECTION, H = PR_HALL, meshes = [], charts = [], lone = new Map();
  // a face becomes a chart if it is flat, rectangular, at least 0.05 m2 and 10 cm wide, inside the section and not ground
  const want = (P, Nn, s1, ux, uy, uz, vx, vy, vz) => {
    const ax = P[s1 * 3], ay = P[s1 * 3 + 1], az = P[s1 * 3 + 2], w = Math.hypot(ux, uy, uz), h = Math.hypot(vx, vy, vz);
    const cx = ax + (ux + vx) / 2, cy = ay + (uy + vy) / 2, cz = az + (uz + vz) / 2;
    if (Math.abs(ux * vx + uy * vy + uz * vz) > 0.02 * w * h || w * h < 0.05 || Math.min(w, h) < 0.1) return null;
    if (cx < S.x0 || cx > S.x1 || cz < S.z0 || cz > S.z1) return null;
    const hall = cx > H.x0 && cx < H.x1 && cz > H.z0 && cz < H.z1 && cy > H.y0 && cy < H.y1;
    if (Nn[s1 * 3 + 1] > 0.6 && Math.max(ay, ay + uy, ay + vy, ay + uy + vy) < 0.12 && !hall) return null;   // ground: the top-down map has it
    return { w, h, d: hall ? 32 : 16, tw: 0, th: 0, x: 0, y: 0, parts: [] };   // d: texels per metre before the fit
  };
  for (const m of WORLD_MESHES) {
    if (!m.isMesh || m.isBatchedMesh || m.material !== MAT.park || !/^garden-\d+$/.test(m.name) || !m.geometry.index) continue;
    const bs = m.geometry.boundingSphere; if (!bs) continue;
    if (bs.center.x + bs.radius < S.x0 || bs.center.x - bs.radius > S.x1 || bs.center.z + bs.radius < S.z0 || bs.center.z - bs.radius > S.z1) continue;
    const g = m.geometry, P = g.attributes.position.array, Nn = g.attributes.normal.array, I = g.index.array, mi = meshes.length;
    const bits = new Uint32Array(P.buffer, P.byteOffset, P.length), id = v => bits[v * 3] + '.' + bits[v * 3 + 1] + '.' + bits[v * 3 + 2];
    meshes.push(m);
    for (let t = 0; t + 2 < I.length;) {
      // the usual case: two consecutive triangles that share an edge and make a rectangle (s1, s2 on the shared diagonal)
      const A = [I[t], I[t + 1], I[t + 2]];
      if (t + 5 < I.length) {
        const Bq = [I[t + 3], I[t + 4], I[t + 5]], sh = A.filter(v => Bq.includes(v));
        if (sh.length === 2) {
          const s1 = sh[0], s2 = sh[1], o1 = A.find(v => v !== s1 && v !== s2), o2 = Bq.find(v => v !== s1 && v !== s2);
          const ux = P[o1 * 3] - P[s1 * 3], uy = P[o1 * 3 + 1] - P[s1 * 3 + 1], uz = P[o1 * 3 + 2] - P[s1 * 3 + 2];
          const vx = P[o2 * 3] - P[s1 * 3], vy = P[o2 * 3 + 1] - P[s1 * 3 + 1], vz = P[o2 * 3 + 2] - P[s1 * 3 + 2];
          const closes = Math.hypot(P[s2 * 3] - P[s1 * 3] - ux - vx, P[s2 * 3 + 1] - P[s1 * 3 + 1] - uy - vy, P[s2 * 3 + 2] - P[s1 * 3 + 2] - uz - vz) < 0.01 * (Math.hypot(ux, uy, uz) + Math.hypot(vx, vy, vz));
          const c = closes && want(P, Nn, s1, ux, uy, uz, vx, vy, vz);
          if (c) { c.parts.push({ mi, t, n: 6, q: [s1, o1, s2, o2] }); charts.push(c); }
          t += 6; continue;
        }
      }
      // a lone right-angled triangle: half of a face whose other half fell into the next chunk (the manor straddles a chunk
      // line). Kept by its hypotenuse until the other half turns up; the two then share one rectangle.
      // Long boards can have two angles within the tolerance. The right angle
      // is opposite the longest edge, independent of triangle winding.
      const edge2 = (i, j) => (P[i*3]-P[j*3])**2 + (P[i*3+1]-P[j*3+1])**2 + (P[i*3+2]-P[j*3+2])**2;
      const sides = [edge2(A[1], A[2]), edge2(A[2], A[0]), edge2(A[0], A[1])];
      for (let k = 0; k < 3; k++) {
        if (sides[k] < Math.max(...sides)) continue;
        const r = A[k], p1 = A[(k + 1) % 3], p2 = A[(k + 2) % 3];
        const ux = P[p1 * 3] - P[r * 3], uy = P[p1 * 3 + 1] - P[r * 3 + 1], uz = P[p1 * 3 + 2] - P[r * 3 + 2], vx = P[p2 * 3] - P[r * 3], vy = P[p2 * 3 + 1] - P[r * 3 + 1], vz = P[p2 * 3 + 2] - P[r * 3 + 2];
        if (Math.abs(ux * vx + uy * vy + uz * vz) > 0.02 * Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz)) continue;
        const a = id(p1), b = id(p2), key = a < b ? a + '|' + b : b + '|' + a, twin = lone.get(key);
        if (!twin) { lone.set(key, { mi, t, r, p1, p2, a, P, Nn, u: [ux, uy, uz], v: [vx, vy, vz] }); break; }
        lone.delete(key);
        const tp = twin.P, tr = twin.r * 3, gap = Math.hypot(P[r * 3] - tp[tr] - twin.u[0] - twin.v[0], P[r * 3 + 1] - tp[tr + 1] - twin.u[1] - twin.v[1], P[r * 3 + 2] - tp[tr + 2] - twin.u[2] - twin.v[2]);
        const c = gap < 0.01 * (Math.hypot(...twin.u) + Math.hypot(...twin.v)) && want(twin.P, twin.Nn, twin.r, ...twin.u, ...twin.v);   // (a kite is not a rectangle)
        if (c) {   // corners: the first half's right angle, its p1, the second half's right angle, its p2
          c.parts.push({ mi: twin.mi, t: twin.t, n: 3, q: [twin.r, twin.p1, -1, twin.p2] });
          c.parts.push({ mi, t, n: 3, q: a === twin.a ? [-1, p1, r, p2] : [-1, p2, r, p1] });
          charts.push(c);
        }
        break;
      }
      t += 3;
    }
  }
  // shelf packing, tallest first, skipping the ground quarter; if it overflows, everything shrinks a little and it runs again
  let scale = 1, fits = false;
  const order = charts.map((_, i) => i);
  for (let pass = 0; pass < 40 && !fits; pass++) {
    for (const c of charts) { c.tw = Math.max(2, Math.min(256, Math.ceil(c.w * c.d * scale) + 1)); c.th = Math.max(2, Math.min(256, Math.ceil(c.h * c.d * scale) + 1)); }
    order.sort((i, j) => charts[j].th - charts[i].th || charts[j].tw - charts[i].tw || i - j);
    let x = PR_GROUND_PX, y = 0, rowH = 0; fits = true;
    for (const i of order) {
      const c = charts[i], w = c.tw + 2, h = c.th + 2;
      if (x + w > PR_ATLAS) { y += rowH; rowH = 0; x = y < PR_GROUND_PX ? PR_GROUND_PX : 0; }
      if (y + h > PR_ATLAS) { fits = false; break; }
      c.x = x + 1; c.y = y + 1; x += w; if (h > rowH) rowH = h;
    }
    if (!fits) scale *= 0.9;
  }
  if (!fits) { PR.note = 'lightmap charts do not fit the atlas'; return null; }
  // FNV-1a over every chart, so a bake can tell whether it still matches this world
  let hash = 0x811c9dc5, texels = 0;
  const mix32 = v => { hash ^= v & 0xffff; hash = Math.imul(hash, 0x01000193); hash ^= v >>> 16; hash = Math.imul(hash, 0x01000193); };
  for (const c of charts) { for (const p of c.parts) { mix32(p.mi); mix32(p.t); } mix32(c.x); mix32(c.y); mix32(c.tw); mix32(c.th); texels += c.tw * c.th; }
  // uv1 per vertex. A welded vertex shared by two faces is split, so every chart owns its corners; triangles without a
  // chart carry uv1 = (-1, -1), which the shader reads as "use the probes".
  for (let mi = 0; mi < meshes.length; mi++) {
    const m = meshes[mi], g = m.geometry, I = g.index.array;
    const chartOf = new Int32Array(I.length / 3).fill(-1), mine = [];
    for (let ci = 0; ci < charts.length; ci++) for (const p of charts[ci].parts) if (p.mi === mi) { for (let k = 0; k < p.n; k += 3) chartOf[(p.t + k) / 3] = ci; mine.push([ci, p]); }
    const key = new Map(), src = [], nI = new Uint32Array(I.length);
    for (let k = 0; k < I.length; k++) {
      const v = I[k], kk = v * 1048576 + chartOf[(k / 3) | 0] + 1; let n = key.get(kk);
      if (n === undefined) { n = src.length; src.push(v); key.set(kk, n); }
      nI[k] = n;
    }
    const ng = new THREE.BufferGeometry();
    for (const [name, at] of Object.entries(g.attributes)) {
      const s = at.itemSize, A = new at.array.constructor(src.length * s);
      for (let n = 0; n < src.length; n++) for (let j = 0; j < s; j++) A[n * s + j] = at.array[src[n] * s + j];
      ng.setAttribute(name, new THREE.BufferAttribute(A, s, at.normalized));
    }
    const uv = new Float32Array(src.length * 2).fill(-1);
    for (const [ci, p] of mine) {
      const c = charts[ci], u0 = (c.x + 0.5) / PR_ATLAS, u1 = (c.x + c.tw - 0.5) / PR_ATLAS, v0 = (c.y + 0.5) / PR_ATLAS, v1 = (c.y + c.th - 0.5) / PR_ATLAS;
      const at = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (let k = p.t; k < p.t + p.n; k++) { const j = p.q.indexOf(I[k]); uv[nI[k] * 2] = at[j][0]; uv[nI[k] * 2 + 1] = at[j][1]; }
    }
    // Keep the data on the chunk, but only bind it with its reader.
    // Leaving uv1 attached at night creates a duplicate park shader
    // in every pass. Three keys on the entire attribute layout.
    m.nqChartUV = new THREE.BufferAttribute(uv, 2);
    ng.setIndex(new THREE.BufferAttribute(nI, 1));
    ng.boundingSphere = g.boundingSphere; ng.boundingBox = g.boundingBox; Object.assign(ng.userData, g.userData); ng.name = g.name;
    m.geometry = ng; g.dispose();
  }
  if (charts.length >= 1048575) { PR.note = 'too many charts'; return null; }
  for (const c of charts) delete c.parts;
  PR.layout = { charts, hash: (hash >>> 0).toString(16), scale, texels };
  PR.meshes = meshes;
  return PR.layout;
}

// ---- switching the Look on and off ----
function prApply() {
  const on = !!THEME.pr;
  if (on === PR.on) return;
  // All Looks share the same shadow casters and material programs. An
  // inactive street lamp has zero energy and never refreshes its shadow.
  PR.on=on; PRU.day.value=on?1:0;
  if (!on) {
    for (const m of PR.meshes) {
      m.material = MAT.park;
      m.geometry.deleteAttribute('uv1');
    }
    PRU.on.value = PR.k = 0;
  }
  else if (PR.state === 'ready' && PR.layout && PR.manifest?.layout === PR.layout.hash) prUseCharts();
}
function prChartMaterial(){
  if(!PR.mat){PR.mat=nqMaterial('static');PR.mat.defines.NQ_LM=1;}
  return PR.mat;
}
function prUseCharts() {
  prChartMaterial();
  for (const m of PR.meshes) {
    m.geometry.setAttribute('uv1', m.nqChartUV);
    m.material = PR.mat;
  }
}
function prSetLightmap(tex, range) { PRT.lm.value = tex; PRU.lmRange.value = range; }
function prSetProbes(tex, range) {
  const E = PR_PROBES.ext, I = PR_PROBES.int;
  PRT.probe.value = tex; PRU.pRange.value = range;
  PRU.pInv.value.set(1 / tex.image.width, 1 / tex.image.height, 1 / tex.image.depth);
  PRU.eO.value.set(...E.o); PRU.eC.value.set(1 / E.cell[0], 1 / E.cell[1], 1 / E.cell[2]); PRU.eD.value.set(...E.n);
  PRU.iO.value.set(...I.o); PRU.iC.value.set(1 / I.cell[0], 1 / I.cell[1], 1 / I.cell[2]); PRU.iD.value.set(...I.n); PRU.iRow.value = E.n[2];
}
// the probe texture's size: six cube faces of the wider grid across, both grids' z rows down, y layers deep
const prProbeDims = () => [6 * Math.max(PR_PROBES.ext.n[0], PR_PROBES.int.n[0]), PR_PROBES.ext.n[2] + PR_PROBES.int.n[2], Math.max(PR_PROBES.ext.n[1], PR_PROBES.int.n[1])];

function prepareDaylight(){
  if(WORLD.labGround)return;
  prLayout();
  if(!THEME.pr||PR.state!=='idle')return;
  prApply();
  return prLoad();
}
async function prLoad() {
  PR.state = 'loading';
  try {
    const get = async (f, as) => { PR.step = 'fetch ' + f; const r = await fetch(PR_DIR + f + '?v=' + PR_VER); PR.step = 'read ' + f; if (!r.ok) throw new Error(f + ' ' + r.status); return r[as](); };
    PR.step = 'manifest'; const man = await get('manifest.json', 'json');
    if (!PR.on) { PR.state = 'idle'; return; }
    const [w, h, d] = prProbeDims();
    if (man.probes.size.join() !== [w, h, d].join()) throw new Error('probe grid changed since the bake');
    PR.step = 'probes'; const bytes = new Uint8Array(await get(man.probes.file, 'arrayBuffer'));
    if (bytes.length !== w * h * d * 4) throw new Error('probe file size');
    const p3 = new THREE.Data3DTexture(bytes, w, h, d);
    p3.format = THREE.RGBAFormat; p3.type = THREE.UnsignedByteType; p3.minFilter = p3.magFilter = THREE.LinearFilter; p3.unpackAlignment = 1; p3.needsUpdate = true;
    prSetProbes(p3, man.probes.range);
    PR.step = 'lightmap'; const bmp = await createImageBitmap(await get(man.lightmap.file, 'blob'), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const lm = new THREE.Texture(bmp);
    lm.flipY = false; lm.colorSpace = THREE.NoColorSpace; lm.generateMipmaps = false; lm.minFilter = lm.magFilter = THREE.LinearFilter; lm.needsUpdate = true;
    PR.step = 'upload'; if (renderer.initTexture) { renderer.initTexture(p3); renderer.initTexture(lm); }
    prSetLightmap(lm, man.lightmap.range);
    if (!PR.on) { PR.state = 'idle'; return; }
    // the chart lightmap only applies to the world it was baked for; ground and probes do not depend on the charts
    if (PR.layout && man.layout === PR.layout.hash) prUseCharts();
    else PR.note = 'the world changed since the bake (' + man.layout + ' vs ' + (PR.layout && PR.layout.hash) + '): walls use the probes until it is baked again';
    if (PR.note) console.warn('[photoreal] ' + PR.note);
    PR.manifest = man; PR.state = 'ready';
  } catch (e) { PR.state = 'missing'; PR.note = String(e.message || e); console.warn('[photoreal] no baked light: ' + PR.note); }
}
// Start a later Look change as soon as it is selected. The shaders are
// already primed by this point. Fade the result as both textures arrive.
function prFrame() {
  const now = performance.now() / 1000, dt = now - PR.t; PR.t = now;   // wall clock: the fade also runs while the game clock is paused
  if (!!THEME.pr !== PR.on) prApply();
  if (!PR.on) return;
  PRU.box.value.set(PR_SECTION.x0, PR_SECTION.z0, PR_SECTION.x1, PR_SECTION.z1);
  PRU.gB.value.set(PR_GROUND.x0, PR_GROUND.z0, 1 / PR_GROUND.size, 0);
  if (PR.state === 'idle' && !WORLD.labGround && WORLD_MESHES.length) { prLayout(); prLoad(); }
  if (PR.state === 'ready' && PR.k < 1) PR.k = Math.min(1, PR.k + Math.max(0, Math.min(0.1, dt)) * 1.2);
  if (PR.state === 'ready' || PR.debug) PRU.on.value = PR.debug ? 1 : PR.k * PR.k * (3 - 2 * PR.k);
}

// ---- tools/photoreal/export_section.cjs reads the section through these ----
// The meshes a bake needs: the chart meshes (with uv1), and everything else nearby that blocks or bounces light.
function prExportList() {
  if (!prLayout()) return null;
  const S = PR_SECTION, R = 50, out = [];
  for (const m of WORLD_MESHES) {
    // Meshy batches each contain one indexed mesh. Export nearby instances only,
    // in world space, without modifying their shared runtime buffers.
    if (m.isBatchedMesh && m.name.startsWith('meshy-')) {
      for (let i = 0; i < m.instanceCount; i++) {
        const transform = new THREE.Matrix4();
        m.getMatrixAt(i, transform); transform.premultiply(m.matrixWorld);
        const c = new THREE.Vector3().setFromMatrixPosition(transform);
        if (c.x < S.x0-8 || c.x > S.x1+8 || c.z < S.z0-8 || c.z > S.z1+8) continue;
        out.push({m,transform,role:m.material.defines.NQ_TREE ? 'foliage' : 'stone'});
      }
      continue;
    }
    if (!m.isMesh || m.isBatchedMesh || m.isInstancedMesh || m.geometry.isInstancedBufferGeometry || m.isSkinnedMesh || !m.geometry.index || !m.geometry.attributes.position) continue;
    const bs = m.geometry.boundingSphere; if (!bs) continue;
    const c = bs.center.clone().applyMatrix4(m.matrixWorld);
    if (c.x + bs.radius < S.x0 - R || c.x - bs.radius > S.x1 + R || c.z + bs.radius < S.z0 - R || c.z - bs.radius > S.z1 + R) continue;
    const role = PR.meshes.includes(m) ? 'charts' : m.material.nqAlphaTest || m.material.map ? 'cards' : m.material instanceof NQMaterial ? 'solid' : null;
    if (role) out.push({ m, role });
  }
  PR._exp = out;
  return out.map(o => o.m.name + ':' + o.role);
}
function prExportMesh(i) {
  const { m, role, transform } = PR._exp[i], g = transform ? (m.nqSource || m.geometry).clone().applyMatrix4(transform) : m.geometry, b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode.apply(null, u.subarray(k, k + 32768)); return btoa(s); };
  const pos = g.attributes.position.array.slice(), nor = g.attributes.normal ? g.attributes.normal.array.slice() : null, e = (transform ? new THREE.Matrix4() : m.matrixWorld).elements;
  for (let k = 0; k < pos.length; k += 3) { const x = pos[k], y = pos[k + 1], z = pos[k + 2]; pos[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  const col = !transform && g.attributes.color && g.attributes.color.itemSize === 3 && g.attributes.color.array instanceof Float32Array ? g.attributes.color.array : null;
  return { name: m.name, role, count: g.attributes.position.count, position: b64(pos), normal: nor && b64(nor), color: col && b64(col),
    emit: g.attributes.nqm ? b64(g.attributes.nqm.array) : null, uv1: m.nqChartUV ? b64(m.nqChartUV.array) : null, index: b64(new Uint32Array(g.index.array)) };
}
