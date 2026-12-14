/* ============================================================
   Occlusion culling for the main view: a static chunk that is entirely behind one solid wall is not submitted

   Off unless ?occ=1 (see docs/zero-diff-performance.md for why). The claim it makes is narrow so that it can be exact:
   it only ever removes a chunk from the main camera's render list when no sample of any of its triangles could have
   passed the depth test.

   Occluders are large rectangles the city generator emitted as one quad (two triangles) of the opaque world material:
   building faces, mostly. Foliage and cloth (the only materials the vertex shader moves, and the only one that discards)
   are never occluders. A rectangle only counts while both chunks holding its two triangles are resident, and only from
   its front side (the world material is single-sided).

   A chunk is hidden by a rectangle when all eight corners of its bounding box, grown by 1 m on every side for wind sway,
   are behind the rectangle's plane and the eight rays from the eye to them cross the rectangle inside its border, the
   border being pulled in by 0.25 m plus four pixels at that distance, more at grazing angles. The set of points hidden
   behind a convex shape from one eye is convex, so the whole box is then hidden, with pixels to spare for multisampling
   and sub-pixel jitter. The eye has to stand at least 1 m in front of the plane, so the near plane cannot cut a hole in
   the rectangle anywhere inside the view.

   Shadow maps, the puddle mirror and the sky cube use their own cameras and are not touched: the test only answers for
   a frustum built from the main camera's own matrices (the world pass and Ultra's depth pre-pass).
   ============================================================ */
const OCC = { on: false, list: [], pending: [], cand: [], cx: NaN, cy: NaN, cz: NaN, frame: 0, ex: 0, ey: 0, ez: 0, px: 0,
  hidden: 0, tests: 0, tris: 0, K: 40, PAD: 1, MIN: 6 };
try { if (new URLSearchParams(location.search).get('occ') === '1') OCC.on = true; } catch (e) { }
// spatialChunks (r3.js) hands over every index triple pair that came from one Geo.quad, with the chunk key of each triangle
function occCollect(pos, nqm, ia, ib, ic, id, k1, k2, chunkOf) {
  const m = nqm ? nqm.getY(ia) : 0;
  if (m > 13.5 && m < 14.5 || m > 34.5 && m < 35.5) return;   // foliage sways and has holes; cloth billows
  if (nqm && (nqm.getY(ib) !== m || nqm.getY(ic) !== m || nqm.getY(id) !== m)) return;
  const ax = pos.getX(ia), ay = pos.getY(ia), az = pos.getZ(ia);
  const ux = pos.getX(ib) - ax, uy = pos.getY(ib) - ay, uz = pos.getZ(ib) - az, vx = pos.getX(id) - ax, vy = pos.getY(id) - ay, vz = pos.getZ(id) - az;
  const lu = Math.hypot(ux, uy, uz), lv = Math.hypot(vx, vy, vz);
  if (!(lu >= OCC.MIN && lv >= OCC.MIN)) return;
  if (Math.abs(ux * vx + uy * vy + uz * vz) > 1e-4 * lu * lv) return;   // rectangles only
  // the fourth corner must close the rectangle: c = b + d - a
  if (Math.abs(pos.getX(ic) - (ax + ux + vx)) > 1e-3 || Math.abs(pos.getY(ic) - (ay + uy + vy)) > 1e-3 || Math.abs(pos.getZ(ic) - (az + uz + vz)) > 1e-3) return;
  // front side by winding (a, b, c counter-clockwise): n = u x v
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  OCC.pending.push({ ax, ay, az, ux: ux / lu, uy: uy / lu, uz: uz / lu, vx: vx / lv, vy: vy / lv, vz: vz / lv, nx, ny, nz, lu, lv,
    mx: ax + (ux + vx) / 2, my: ay + (uy + vy) / 2, mz: az + (uz + vz) / 2, area: lu * lv, k1, k2, chunkOf, m1: null, m2: null });
}
// addWorldChunks: the meshes now exist, so each rectangle learns which two it lives in
function occResolve(meshByKey, chunkOf) {
  for (const o of OCC.pending) if (o.chunkOf === chunkOf) {
    o.m1 = meshByKey.get(o.k1) || null; o.m2 = meshByKey.get(o.k2) || null; o.chunkOf = null;
    if (o.m1 && o.m2) OCC.list.push(o);
  }
  OCC.pending = OCC.pending.filter(o => o.chunkOf !== null);
}
// the rectangles that cover the most of the view from here, front side only; refreshed when the eye has moved 1.5 m
function occCandidates(x, y, z) {
  OCC.cx = x; OCC.cy = y; OCC.cz = z;
  const K = OCC.K, best = OCC.cand, score = OCC._score || (OCC._score = new Float64Array(K)); best.length = 0;
  for (const o of OCC.list) {
    const dn = (x - o.ax) * o.nx + (y - o.ay) * o.ny + (z - o.az) * o.nz;
    if (dn < 1) continue;
    const dx = o.mx - x, dy = o.my - y, dz = o.mz - z, d2 = dx * dx + dy * dy + dz * dz;
    const s = o.area * dn / (d2 * Math.sqrt(d2));
    let n = best.length;
    if (n === K) { if (s <= score[K - 1]) continue; n = K - 1; }
    while (n > 0 && score[n - 1] < s) { score[n] = score[n - 1]; best[n] = best[n - 1]; n--; }
    score[n] = s; best[n] = o;
  }
}
// is the grown box entirely behind rectangle o, as seen from the eye?
function occBehind(o, b) {
  if (o.m1.visible === false || o.m2.visible === false) return false;
  const ex = OCC.ex, ey = OCC.ey, ez = OCC.ez;
  const dn = (ex - o.ax) * o.nx + (ey - o.ay) * o.ny + (ez - o.az) * o.nz;
  if (dn < 1) return false;
  const P = OCC.PAD, x0 = b.min.x - P, y0 = b.min.y - P, z0 = b.min.z - P, x1 = b.max.x + P, y1 = b.max.y + P, z1 = b.max.z + P, px4 = OCC.px * 4;
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0;
    const dp = (x - o.ax) * o.nx + (y - o.ay) * o.ny + (z - o.az) * o.nz;
    if (dp > -0.1) return false;   // not strictly behind the wall
    const t = dn / (dn - dp), hx = ex + (x - ex) * t, hy = ey + (y - ey) * t, hz = ez + (z - ez) * t;   // where the ray meets the plane
    const L = Math.hypot(hx - ex, hy - ey, hz - ez), mg = (0.25 + px4 * L) * L / dn;   // border, widened by 1 / cos of the angle the ray meets the wall at
    const rx = hx - o.ax, ry = hy - o.ay, rz = hz - o.az, s = rx * o.ux + ry * o.uy + rz * o.uz, r = rx * o.vx + ry * o.vy + rz * o.vz;
    if (!(s >= mg && s <= o.lu - mg && r >= mg && r <= o.lv - mg)) return false;
  }
  return true;
}
// called from the frustum test (r3.js) for a registered static chunk that is inside the main camera's frustum
function occHidden(object, box) {
  let st = object.userData.occ;
  if (st === undefined) st = object.userData.occ = { by: null, next: 0, frame: -1, hid: false, phase: (object.id * 7) % 6 };
  if (st.frame === OCC.frame) return st.hid;   // the depth pre-pass asks again in the same frame
  st.frame = OCC.frame; OCC.tests++;
  if (st.by !== null) { if (occBehind(st.by, box)) { OCC.hidden++; return st.hid = true; } st.by = null; st.next = 0; }
  if (OCC.frame >= st.next) {
    const c = OCC.cand;
    for (let i = 0; i < c.length; i++) if (c[i].m1 !== object && c[i].m2 !== object && occBehind(c[i], box)) { st.by = c[i]; OCC.hidden++; return st.hid = true; }
    st.next = OCC.frame + 3 + st.phase;   // looked at everything and it shows: look again in a few frames
  }
  return st.hid = false;
}
// once per frame, before the passes (r3.js render3): where the eye is, how big a pixel is
function occBegin(cam, H) {
  OCC.frame++; OCC.hidden = 0; OCC.tests = 0;
  const e = cam.matrixWorld.elements; OCC.ex = e[12]; OCC.ey = e[13]; OCC.ez = e[14];
  OCC.px = 2 / (cam.projectionMatrix.elements[5] * Math.max(H, 1));
  if (!((OCC.ex - OCC.cx) ** 2 + (OCC.ey - OCC.cy) ** 2 + (OCC.ez - OCC.cz) ** 2 < 2.25)) occCandidates(OCC.ex, OCC.ey, OCC.ez);
}
// a frustum built from the main camera's own matrices is the main view; anything else (shadows, mirror, sky cube, bow) is not
{
  const F = THREE.Frustum.prototype, set = F.setFromProjectionMatrix, M = new THREE.Matrix4();
  F.setFromProjectionMatrix = function (m, a, b) {
    if (OCC.on) {
      const x = M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, y = m.elements; let same = true;
      for (let i = 0; i < 16; i++) if (x[i] !== y[i]) { same = false; break; }
      this.nqMain = same;
    }
    return set.call(this, m, a, b);
  };
}
