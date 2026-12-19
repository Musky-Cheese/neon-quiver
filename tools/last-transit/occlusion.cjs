// Short-range hemisphere visibility, baked into the vertex tint only.
// Triangle BVH, two-sided occluders. Keep large faces from acquiring black corners.
module.exports = function shade(g) {
  const { p, n, i, c } = g,
    triangles = [];
  for (let k = 0; k < i.length; k += 3) {
    let a = i[k] * 3,
      b = i[k + 1] * 3,
      d = i[k + 2] * 3;
    let l = [0, 1, 2].map((j) => Math.min(p[a + j], p[b + j], p[d + j]));
    let h = [0, 1, 2].map((j) => Math.max(p[a + j], p[b + j], p[d + j]));
    triangles.push({
      l,
      h,
      a,
      ux: p[b] - p[a],
      uy: p[b + 1] - p[a + 1],
      uz: p[b + 2] - p[a + 2],
      vx: p[d] - p[a],
      vy: p[d + 1] - p[a + 1],
      vz: p[d + 2] - p[a + 2],
    });
  }
  function tree(tris) {
    let low = [Infinity, Infinity, Infinity],
      high = low.map((v) => -v);
    for (let t of tris)
      for (let j = 0; j < 3; j++) {
        low[j] = Math.min(low[j], t.l[j]);
        high[j] = Math.max(high[j], t.h[j]);
      }
    let node = { low, high };
    if (tris.length < 9) node.list = tris;
    else {
      let w = high.map((x, j) => x - low[j]),
        k = w.indexOf(Math.max(...w)),
        m = tris.length >> 1;
      tris.sort((a, b) => a.l[k] + a.h[k] - b.l[k] - b.h[k]);
      node.left = tree(tris.slice(0, m));
      node.right = tree(tris.slice(m));
    }
    return node;
  }
  const root = tree(triangles),
    len = Math.min(0.25, 0.1 * Math.max(...root.high.map((x, k) => x - root.low[k])));
  let ox, oy, oz, dx, dy, dz, ix, iy, iz, limit;
  function hit(node) {
    const { low: l, high: h } = node;
    let a = (l[0] - ox) * ix,
      b = (h[0] - ox) * ix,
      d = (l[1] - oy) * iy,
      e = (h[1] - oy) * iy,
      f = (l[2] - oz) * iz,
      m = (h[2] - oz) * iz;
    if (
      Math.max(0, Math.min(a, b), Math.min(d, e), Math.min(f, m)) >
      Math.min(limit, Math.max(a, b), Math.max(d, e), Math.max(f, m))
    )
      return;
    if (!node.list) {
      hit(node.left);
      hit(node.right);
      return;
    }
    for (let t of node.list) {
      const x = dy * t.vz - dz * t.vy,
        y = dz * t.vx - dx * t.vz,
        z = dx * t.vy - dy * t.vx;
      const det = t.ux * x + t.uy * y + t.uz * z;
      if (Math.abs(det) < 1e-11) continue;
      const qx = ox - p[t.a],
        qy = oy - p[t.a + 1],
        qz = oz - p[t.a + 2],
        u = (qx * x + qy * y + qz * z) / det;
      if (u < 0 || u > 1) continue;
      const s = qy * t.uz - qz * t.uy,
        r = qz * t.ux - qx * t.uz,
        v = qx * t.uy - qy * t.ux,
        w = (dx * s + dy * r + dz * v) / det;
      if (w < 0 || u + w > 1) continue;
      const dist = (t.vx * s + t.vy * r + t.vz * v) / det;
      if (dist > 0.001 && dist < limit) limit = dist;
    }
  }
  const rays = Array.from({ length: 24 }, (_, k) => {
    let v = (k + 0.5) / 12 - 1,
      r = Math.sqrt(1 - v * v);
    return [Math.cos(2.4 * k) * r, v, Math.sin(2.4 * k) * r];
  });
  for (let j = 0; j < p.length; j += 3) {
    ox = p[j] + n[j] * 0.002;
    oy = p[j + 1] + n[j + 1] * 0.002;
    oz = p[j + 2] + n[j + 2] * 0.002;
    let occ = 0,
      weight = 0;
    for (let ray of rays) {
      [dx, dy, dz] = ray;
      let cos = dx * n[j] + dy * n[j + 1] + dz * n[j + 2];
      if (cos < 0.04) continue;
      ix = 1 / (dx || 1e-10);
      iy = 1 / (dy || 1e-10);
      iz = 1 / (dz || 1e-10);
      limit = len;
      hit(root);
      occ += (1 - limit / len) * cos;
      weight += cos;
    }
    const ao = 1 - (0.61 * occ) / (weight || 1);
    for (let k = 0; k < 3; k++) c[j + k] *= ao;
  }
};
