/* Port Seven. ISO-sized boxes share one high and low mesh per paint scheme,
   including the units carried by the rail flats, ship and straddle cranes.
   Local +X is the end with the door gear. Hard edges use true folded sheet. */
const PORT_PAINT = [
  [0.527, 0.123, 0.036], [0.038, 0.302, 0.291], [0.512, 0.525, 0.455],
  [0.474, 0.046, 0.028], [0.052, 0.119, 0.316], [0.588, 0.325, 0.024],
];
const PORT_IRON = [0.093, 0.112, 0.117], PORT_ORANGE = [0.683, 0.264, 0.038],
  PORT_GOLD = [0.794, 0.501, 0.036], PORT_LIGHT = [0.563, 0.789, 0.872], PORT_OIL = [0.018, 0.021, 0.024];
const PORT_BRANDS = new Map();

// Handrails already keep ordinary movement on the ramps. A grappling arc
// can clear both rails and would otherwise land on the global y=0 floor
// under the water. Resolve low landings to the closest dry side. Do not
// interfere with a player passing over the gap in mid-air.
function clampPortEdge(p) {
  if (p.z < -43 || p.z > 29) {
    p.x = Math.min(226.5, p.x);
    return;
  }
  if (p.y > 1.45 || Math.abs(p.z) <= 2.85 || Math.abs(p.z + 34) <= 2.85) return;
  if (p.x < 230.55) p.x = Math.min(227.43, p.x);
  else {
    p.x = Math.max(233.75, p.x);
    p.z = clamp(p.z, -39.49, 28.29);
    p.y = Math.max(0.36, p.y);
  }
}

function portMark(n) {
  if (PORT_BRANDS.has(n)) return PORT_BRANDS.get(n);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d'), r = mulberry(4096 + n);
  // Worn transfer lettering. Draw at the corrugation crests, leaving the
  // chipped paint, seams and light variations between the letters visible.
  const name = ['KITA', 'NANHAI', 'FROST', 'ORIENT', 'MISTRAL', 'A  /  C'][n];
  c.fillStyle = '#fff4d9';
  for (let i = 0; i < 3; i++) {
    const y = 19 + i * 30;
    c.beginPath(); c.moveTo(3, y + 22); c.lineTo(38, y); c.lineTo(84, y); c.lineTo(49, y + 22); c.fill();
  }
  c.font = 'italic 700 93px "Quiver Cn", sans-serif'; c.fillText(name, 96, 87, 394);
  c.font = '700 26px "Quiver Cn", sans-serif';
  c.fillText(n === 2 ? 'REFRIGERATED    •    22R1' : 'INTERMODAL    •    22G1', 102, 115, 391);
  for (let i = 0; i < 660; i++) c.clearRect(512 * r(), 128 * r(), 1 + r() * 2, 1 + r() ** 4 * 24);
  const tex = canvasTex(cv); PORT_BRANDS.set(n, tex); return tex;
}
function portSign(tex, x, y, z, yaw, w, h, power = 0.68, additive = false) {
  WORLD.signs.push({ tex, m: M4.trs(M4.create(), x, y, z, 0, yaw, 0, w, h, 1),
    col: [power, power, power], mode: 0, seed: 0.486, add: additive });
}
function portBoxGeometry(g, n, open, far) {
  const { box, m } = commerceKit(g), color = PORT_PAINT[n], dark = PORT_OIL,
    rust = [0.182, 0.059, 0.021], frame = color.map(f => f * 0.727), silver = [0.413, 0.426, 0.404];
  if (far) {
    box(0, 1.306, 0, 6.043, 2.575, 2.393, color, 8);
    for (const s of [-1, 1]) {
      box(2.997 * s, 1.304, 0, 0.087, 2.573, 2.427, frame, 8);
      box(3.049, 1.306, s * 0.663, 0.036, 2.383, 0.064, silver, 4);
    }
    return;
  }
  const rand = mulberry(714 + n);
  box(0, 0.077, 0, 6.046, 0.136, 2.34, open ? [0.253, 0.19, 0.128] : frame, open ? 13 : 8);
  box(0, 2.534, 0, 6.053, 0.104, 2.352, color, 8);
  for (const y of [0.084, 2.533]) for (const s of [-1, 1]) {
    box(0, y, s * 1.15, 6.049, 0.142, 0.13, frame, 8);
    box(s * 2.977, y, 0, 0.117, 0.139, 2.364, frame, 8);
  }
  for (const s of [-1, 1]) {
    // Twenty-three pressed ribs, with small offsets at the foot where forklifts
    // have struck the steel. Emit only the outside unless the box is open.
    for (let i = 0; i < 23; i++) {
      const x = i * 0.254 - 2.921, delta = rand() < 0.1 ? rand() * 0.048 : 0;
      const seam = [[0, 1.143], [0.058, 1.143], [0.106, 1.198], [0.205, 1.198], [0.254, 1.143]];
      const face = color.map(v => v * (0.94 + rand() * 0.12));
      for (let j = 0; j < 4; j++) {
        const [x0, d0] = seam[j], [x1, d1] = seam[j + 1];
        const norm = Math.hypot(x1 - x0, d1 - d0);
        const a = [x + x0, 0.138, s * (d0 - (j ? delta : 0))],
          b = [x + x1, 0.138, s * (d1 - (j < 3 ? delta : 0))],
          c = [x + x1, 2.521, s * d1], d = [x + x0, 2.521, s * d0];
        for (const side of open ? [s, -s] : [s]) {
          const sign = side * s;
          const normal = [(d0 - d1) / norm * sign, 0, side * (x1 - x0) / norm];
          g.quad(null, a, ...(side > 0 ? [b, c, d] : [d, c, b]), normal, j ? face : frame, 0, 8);
        }
      }
    }
    for (const t of [-1, 1]) {
      box(2.967 * t, 1.311, 1.148 * s, 0.136, 2.47, 0.142, frame, 8);
      for (const y of [0.09, 2.531]) {
        box(2.95 * t, y, 1.131 * s, 0.182, 0.178, 0.182, PORT_IRON, 4);
        box(2.95 * t, y, 1.225 * s, 0.076, 0.047, 0.015, dark);
        box(3.045 * t, y, 1.131 * s, 0.015, 0.051, 0.082, dark);
      }
      for (const y of [0.264, 2.359]) box(2.77 * t, y, 1.211 * s, 0.17, 0.094, 0.015, PORT_GOLD, 0, 0.16);
    }
    for (const a of [-1, 1]) {
      box(a * 1.089, 0.091, s * 1.217, 0.345, 0.084, 0.022, dark);
      box(a * 1.089, 0.133, s * 1.223, 0.384, 0.017, 0.018, silver, 4);
    }
    for (let i = 0; i < 7; i++) {
      const w = 0.014 + rand() * 0.061, h = 0.053 + rand() ** 3 * 0.441;
      box((Math.floor(rand() * 22) - 11) * 0.254 + 0.028, 2.511 - 0.5 * h, s * 1.202, w, h, 0.006, rust, 8);
    }
  }
  if (open !== 2) box(-2.961, 1.316, 0, 0.084, 2.377, 2.337, frame, 8);
  if (n === 2 && !open) {
    // Cold-chain unit, with return louvers, twin condensers and a controller.
    for (const s of [-1, 1]) {
      box(-3.036, 1.854, 0.48 * s, 0.045, 0.88, 0.813, dark, 4);
      g.cyl(M4.trs(m, -3.059, 1.854, s * 0.48, 0, 0, Math.PI / 2, 0.741, 0.018, 0.741), PORT_IRON, 0, 4, 14);
      for (let i = 0; i < 9; i++) box(-3.061, 0.418 + i * 0.089, 0.48 * s, 0.054, 0.043, 0.819, silver, 4);
      for (let i = 0; i < 7; i++) box(-3.069, 1.861, 0.481 * s, 0.026, 0.045, 0.749, dark, 4, 0, 0, i * Math.PI / 7);
    }
  }
  for (const s of [-1, 1]) {
    const leaf = (d, y, u, w, h, l, c, mat = 4) => {
      if (open) box(3.091 - u, y, (1.284 + d) * s, l, h, w, c, mat);
      else box(2.931 + d, y, s * u, w, h, l, c, mat);
    };
    leaf(0, 1.304, 0.559, 0.08, 2.333, 1.104, color, 8);
    for (let i = 0; i < 5; i++) leaf(0.048, 0.424 + i * 0.436, 0.561, 0.041, 0.316, 0.951, frame, 8);
    for (const u of [0.198, 0.872]) {
      leaf(0.094, 1.304, u, 0.054, 2.438, 0.052, silver);
      for (const y of [0.232, 1.306, 2.341]) leaf(0.098, y, u, 0.085, 0.091, 0.124, PORT_IRON);
      leaf(0.119, 0.918, u + (u < 0.4 ? 0.143 : -0.143), 0.049, 0.057, 0.341, silver);
    }
    for (const y of [0.331, 1.271, 2.284]) box(3.024, y, s * 1.061, 0.086, 0.128, 0.271, silver, 4);
    leaf(0.081, 1.797, 0.547, 0.019, 0.289, 0.439, s < 0 ? PORT_GOLD : dark, 15);
    for (let j = 0; j < 3; j++) leaf(0.098, 1.728 + j * 0.069, 0.544, 0.017, 0.034, 0.293 + j * 0.037, s < 0 ? dark : silver);
    if (open === 2) box(-2.438, 1.301, s * 1.289, 1.091, 2.358, 0.079, color, 8);
  }
}

function portContainer(x, y, z, yaw, paint, open = 0) {
  const key = 'iso-' + paint + '-' + open;
  commerceInstance(key, x, y, z, yaw, g => portBoxGeometry(g, paint, open, false), 53,
    g => portBoxGeometry(g, paint, open, true));
  if (y > 6) return;
  const p = pT(M4.create(), x, y, z, yaw);
  const rand = mulberry(Math.floor(13 * x + 49 * z + 17 * y));
  for (const s of [-1, 1]) {
    const angle = yaw + (s < 0 ? Math.PI : 0);
    if (rand() > 0.42) {
      const big = rand() > 0.62, width = big ? 2.672 : 1.493;
      const loc = pPt(p, (big ? -0.239 : -1.778) * s, big ? 1.433 : 2.076, 1.219 * s);
      portSign(portMark(paint), ...loc, angle, width, width / 4, paint === 2 ? 0.172 : 0.286, true);
    }
    // Small block stencil. A bounded set of print plates keeps the texture
    // array compact even if the port receives another full load of freight.
    const id = Math.floor(rand() * 12), key = 'seal' + id;
    if (!PORT_BRANDS.has(key)) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#e7e0c6'; ctx.font = 'bold 49px monospace';
      ctx.fillText('QN7U ' + (142065 + id * 773), 11, 54);
      ctx.font = 'bold 34px monospace'; ctx.fillText('22G1   /   PORT 07', 11, 103);
      PORT_BRANDS.set(key, canvasTex(cv));
    }
    portSign(PORT_BRANDS.get(key), ...pPt(p, s * 1.873, 2.066, s * 1.222), angle, 1.036, 0.259, 0.527, true);
  }
}
function portStack(C, x, z, alongX, count, base = 0) {
  for (let k = 0; k < count; k++) {
    const paint = Math.floor(C.R() * PORT_PAINT.length), yaw = (alongX ? 0 : -Math.PI / 2) + (C.R() < 0.5 ? Math.PI : 0);
    portContainer(x, base + k * 2.62, z, yaw, paint);
  }
  const hx = alongX ? 3.063 : 1.231, hz = alongX ? 1.231 : 3.063;
  C.solid(x - hx, x + hx, base, base + count * 2.62, z - hz, z + hz);
}
function portPallet(C, x, z, sacks) {
  const { box, egg } = commerceKit(C.getG());
  for (const s of [-1, 0, 1]) {
    box(x + s * 0.501, 0.069, z, 0.118, 0.133, 0.966, MK_OAK, 13);
    box(x, 0.031, z + s * 0.397, 1.209, 0.061, 0.105, MK_BAMBOO, 13);
  }
  for (let i = 0; i < 6; i++) box(x, 0.155, z - 0.432 + i * 0.172, 1.22, 0.058, 0.142, MK_BAMBOO, 13);
  if (sacks) for (let i = 0; i < 4; i++) for (const s of [-1, 1])
    egg(x + s * 0.256, 0.281 + 0.207 * i, z, 0.673, 0.282, 1.117, i % 2 ? MK_IVORY : [0.539, 0.448, 0.281], 13, 0, s * i * 0.076);
  else {
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      box(x + s * 0.286, 0.353 + i * 0.341, z, 0.548, 0.329, 0.876, MK_BAMBOO, 13);
      box(x + s * 0.286, 0.389 + i * 0.341, z + 0.441, 0.237, 0.119, 0.012, MK_IVORY);
    }
    for (const s of [-1, 1]) box(x + 0.421 * s, 0.698, z, 0.04, 1.051, 0.913, PORT_IRON, 15);
  }
  C.solid(x - 0.61, x + 0.61, 0, sacks ? 1.05 : 1.217, z - 0.48, z + 0.48);
}
function portOpen(C, x, z, through) {
  const yaw = through ? -Math.PI / 2 : 0;
  portContainer(x, 0, z, yaw, through ? 4 : 0, through ? 2 : 1);
  for (const s of [-1, 1]) pFoot(x, z, yaw, -3.048, 3.048, 1.19 * s - 0.07, 1.19 * s + 0.07, 2.62);
  const a = through ? 1.182 : 3.036, b = through ? 3.036 : 1.182;
  C.solid(x - a, x + a, 0, 0.145, z - b, z + b);
  C.solid(x - a, x + a, 2.481, 2.62, z - b, z + b);
  if (!through) {
    C.solid(x - 3.05, x - 2.919, 0, 2.62, z - b, z + b);
    portPallet(C, x - 2.18, z + 0.376, false);
    portPallet(C, x - 0.827, z + 0.552, true);
  }
  WORLD.indoor.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b, y1: 2.5 });
  C.B(x, 2.439, z, 1.343, 0.061, 0.098, PORT_LIGHT, 1.112);
  WORLD.lights.push({ p: [x, 2.143, z], c: [0.312, 0.667, 0.797], r: 4.232, shop: true, shelter:true, daylight:.481 });
}

function portRail(g, a, b, tall = 1.12, color = PORT_GOLD) {
  const { bar } = commerceKit(g), N = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.933);
  const lift = (p, y) => [p[0], p[1] + y, p[2]];
  for (const h of [0.46, 1]) bar(lift(a, tall * h), lift(b, tall * h), 0.049, color);
  if(a[1]<.41&&tall>1.2){
    const {tube}=commerceKit(g);
    tube([lift(a,tall+.014),lift(b,tall+.014)],.034,color,4,0,8);
    tube([lift(a,.235),lift(b,.235)],.014,MK_STEEL,4,0,6);
  }
  for (let k = 0; k <= N; k++) {
    const p = a.map((f, i) => lerp(f, b[i], k / N));
    bar(p, lift(p, tall), 0.057, color);
    if(p[1]<.41&&tall>1.2){
      const {box,cylinder}=commerceKit(g);
      const [x,y,z]=p;
      box(x,y+.045,z,.183,.069,.182,PORT_IRON,4);
      cylinder(x,y+.114,z,.111,.148,color,4,0,0,8);
      cylinder(x,y+tall*.46,z,.094,.124,PORT_IRON,4,0,0,8);
      cylinder(x,y+tall-.056,z,.1,.139,color,4,0,0,8);
      for(const d of [-1,1])cylinder(x+.06*d,y+.087,z+.06*d,.032,.021,MK_STEEL,4,0,0,6);
    }
  }
}

function portCrane(C, cz, parked) {
  const g = C.getG(), { box, bar, tube, cylinder, m } = commerceKit(g);
  const paint = parked ? [0.513, 0.137, 0.037] : PORT_ORANGE, metal = PORT_IRON,
    black = PORT_OIL, white = [0.691, 0.707, 0.643], yellow = PORT_GOLD;
  const accent = parked ? [0.187, 0.103, 0.062] : [0.318, 0.115, 0.029];
  // Portal frames. Bogies turn about the king pins under the four equalizers.
  for (const x of [211.2, 224.6]) {
    const out = x < 218 ? -1 : 1;
    box(x, 1.07, cz, 1.38, 0.662, 12.81, paint, 8);
    box(x, 1.434, cz, 1.606, 0.085, 12.91, metal, 4);
    C.solid(x - 0.812, x + 0.812, 0, 1.482, cz - 6.485, cz + 6.485);
    for (const s of [-1, 1]) {
      const z = cz + s * 4.83;
      box(x, 0.652, z, 1.302, 0.457, 3.623, metal, 4);
      for (const dz of [-1.33, -0.453, 0.453, 1.33]) {
        g.cyl(M4.trs(m, x, 0.426, z + dz, 0, 0, Math.PI / 2, 0.79, 0.954, 0.79), black, 0, 4, 13);
        g.cyl(M4.trs(m, x, 0.426, z + dz, 0, 0, Math.PI / 2, 0.473, 1.069, 0.473), accent, 0, 4, 11);
      }
      box(x, 4.908, z, 1.265, 6.926, 1.181, paint, 8);
      C.solid(x - 0.633, x + 0.633, 1.456, 8.4, z - 0.591, z + 0.591);
      for (const h of [1.653, 3.206, 7.862]) box(x, h, z, 1.393, 0.151, 1.394, metal, 4);
      for (let k = 0; k < 3; k++) box(x, 1.93 + 0.423 * k, z, 1.278, 0.239, 1.193, yellow, 15);
      const shoulder = [x - out * 1.4, 26.638, cz + 2.641 * s];
      bar([x, 8.23, z], shoulder, 1.185, paint, 8, 1.039);
      bar([x, 8.23, cz - s * 4.83], shoulder, 0.438, accent, 8);
      bar([x, 8.21, z], [x - out * 4.19, 12.4, cz + s * 4.37], 0.583, paint, 8);
      box(x, 7.686, z - s * 0.746, 0.622, 0.56, 0.419, metal, 4);
      box(x, 7.609, z - s * 0.978, 0.504, 0.368, 0.057, PORT_LIGHT, 0, 1.817, 0, -s * 0.211);
      box(x + out * 0.76, 3.619, z, 0.417, 0.193, 0.684, metal, 4);
      box(x + out * 0.822, 3.504, z, 0.271, 0.059, 0.618, white, 0, 1.842);
      WORLD.lights.push({ p: [x + out * 1.035, 3.172, z], r: 6.6, c: [0.765, 0.672, 0.475], shop: true });
      box(x, 1.28, z + s * 1.5, 1.187, 0.207, 0.337, NEON.red, 24, 1.087);
    }
    box(x, 8.474, cz, 1.297, 1.18, 11.32, paint, 8);
    box(x - out * 1.4, 26.58, cz, 1.527, 1.036, 7.281, metal, 4);
    // The lower inspection galleries align to the steel running boards.
    const px = x - out * 1.435;
    box(px, 1.371, cz, 1.476, 0.219, 12.956, metal, 4);
    C.solid(px - 0.739, px + 0.739, 0, 1.481, cz - 6.483, cz + 6.483);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const z = cz + s * (6.483 + (6.5 - i) * 0.34), h = 1.481 * (i + 1) / 8;
        box(px, h - 0.058, z, 1.339, 0.116, 0.34, metal, 4);
        box(px, h - 0.014, z + s * 0.16, 1.345, 0.027, 0.047, yellow, 4);
        C.solid(px - 0.669, px + 0.669, 0, h, z - 0.17, z + 0.17);
      }
      for (const d of [-1, 1]) bar([px + d * 0.546, 0, cz + s * 8.82], [px + d * 0.546, 1.373, cz + s * 6.448], 0.103, paint);
      // Handrail only on the bogie side. Jump out along the wider aisle.
      portRail(g, [px + out * 0.668, 0, cz + s * 8.82], [px + out * 0.668, 1.459, cz + s * 6.481]);
    }
    portRail(g, [px + out * 0.667, 1.456, cz - 6.467], [px + out * 0.667, 1.456, cz + 6.467]);
  }
  for (const s of [-1, 1]) {
    const z = cz + s * 4.83;
    box(217.9, 8.536, z, 14.482, 1.133, 0.864, paint, 8);
    box(217.9, 9.148, z, 14.621, 0.138, 1.452, accent, 8);
    portRail(g, [210.673, 9.229, z + s * 0.644], [225.11, 9.229, z + s * 0.644]);
    // Paired tensioned stays fan out from the apex to the heel and boom.
    const apex = [222.194, 40.592, cz + s * 2.541];
    bar([212.58, 26.993, cz + s * 2.641], apex, 0.91, paint, 8);
    bar([223.179, 26.993, cz + s * 2.641], apex, 0.948, paint, 8);
    for (const x of [203.472, 231.859, 242.5, 254.761, 264.883])
      tube([apex, [x, 29.305, cz + s * 2.536]], 0.096, metal);
    const bz = cz + s * 2.553;
    box(232.9, 27.212, bz, 64, 0.619, 0.779, paint, 8);
    box(232.9, 29.336, bz, 64, 0.402, 0.548, paint, 8);
    for (let i = 0; i < 24; i++) {
      const x = 200.901 + i * (64 / 24);
      bar([x, i % 2 ? 27.223 : 29.316, bz], [x + 64 / 24, i % 2 ? 29.316 : 27.223, bz], 0.287, paint, 8);
      if (!(i % 3)) box(x, 28.092, cz, 0.277, 0.31, 5.419, metal, 4);
    }
    box(264.87, 29.813, bz, 0.268, 0.532, 0.268, NEON.red, 24, 1.934);
    box(264.636, 28.27, bz, .412, 2.26, .74, accent, 8);
    box(263.76, 26.81, bz, 1.283, .216, .308, PORT_ORANGE, 4, .91);
  }
  // End ties on the trolley runway and two visible buffer stops.
  for(const h of [27.207,29.313])box(264.612,h,cz,.516,.477,5.84,accent,8);
  for(const d of [-1,1])box(264.107,27.48,cz+d*2.52,.54,.664,.648,black,4);
  box(222.2, 40.58, cz, 1.239, 0.884, 6.134, accent, 8);
  cylinder(222.2, 41.24, cz, 0.414, 0.511, NEON.red, 24, 2.543);
  box(206.285, 29.981, cz, 7.031, 4.933, 6.827, white, 8);
  box(206.285, 32.489, cz, 7.31, 0.189, 7.093, metal, 4);
  for (let k = 0; k < 9; k++) box(202.723, 29.047 + k * 0.254, cz, 0.134, 0.147, 5.261, metal, 4);
  const cx = parked ? 242 : 217.878, spreaderY = parked ? 14.66 : 7.461;
  box(cx, 26.381, cz, 5.635, 1.067, 6.643, accent, 8);
  box(cx - 2.854, 24.451, cz + 1.853, 2.543, 3.026, 2.51, white, 8);
  box(cx - 2.874, 24.638, cz + 1.852, 2.585, 1.643, 2.571, [0.152, 0.422, 0.53], 10, 0.273);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box(cx - 2.874 + s * 1.263, 24.55, cz + 1.852 + t * 1.237, 0.107, 2.824, 0.125, metal, 4);
      bar([cx + s * 1.849, 26.21, cz + t * 2.622], [cx + s * 1.03, spreaderY + 0.21, cz + t * 2.339], 0.064, black);
      bar([cx + s * 0.718, 26.21, cz + t * 2.622], [cx + s * 1.03, spreaderY, cz + t * 2.339], 0.051, metal);
    }
    box(cx + s * 1.031, spreaderY, cz, 0.431, 0.318, 6.074, yellow, 8);
    box(cx, spreaderY, cz + 2.799 * s, 2.629, 0.497, 0.571, yellow, 8);
  }
  if (!parked) {
    portContainer(cx, spreaderY - 2.87, cz, -Math.PI / 2, 3);
    C.solid(cx - 1.224, cx + 1.224, spreaderY - 2.87, spreaderY - 0.239, cz - 3.047, cz + 3.047);
  }
  WORLD.lights.push({ p: [217.913, 7.84, cz], r: 17, c: [1.148, 1.414, 1.566], kind: 'lamp' });
}

function portVessel(C) {
  const g = C.getG(), { m, box, bar, tube, lathe, cylinder, egg } = commerceKit(g);
  const hull = [0.29, 0.064, 0.045], steel = PORT_IRON, white = [0.722, 0.697, 0.597], iron = PORT_OIL;
  const copper = PORT_ORANGE, yellow = PORT_GOLD, deck = 0.36;
  // A low-freeboard feeder. The two hinged transfer ramps reach the same deck
  // as the crew corridor. The elevated forecastle flares above the waterline.
  box(242, -0.935, -7, 17.61, 2.422, 72.751, hull, 8);
  box(242, -1.036, -7, 17.689, 0.379, 72.88, iron, 4);
  box(242, 0.198, -7, 17.783, 0.324, 72.979, [0.126, 0.181, 0.158], 16);
  for (const x of [234.294, 237.155, 246.385, 249.618]) {
    for (let i = 0; i < 15; i++) box(x, 0.369, -37.306 + i * 4.427, 0.066, 0.017, 3.427, yellow, 15);
  }
  for (let i = 0; i < 17; i++) box(242, 0.364, -38.7 + i * 4.06, 17.524, 0.007, 0.027, iron, 4);
  WORLD.boxes.push({ x0: 233.1, x1: 250.89, y0: -1.7, y1: deck, z0: -43.479, z1: 29.479, walkable: true });
  const rings = [[-40, 8.839, 3.176], [-44, 7.981, 3.643], [-48, 5.954, 4.004], [-51, 3.36, 4.52], [-53.52, 0.264, 4.812]];
  const start = g.i.length;
  for (let i = 1; i < rings.length; i++) {
    const [a, ax, ay] = rings[i - 1], [b, bx, by] = rings[i];
    for (const s of [-1, 1]) {
      const len = Math.hypot(a - b, ax - bx);
      g.quad(null, [242 + s * ax, ay, a], [242 + s * bx, by, b], [242 + s * bx * 0.811, -1.6, b + 1.07], [242 + s * ax * 0.811, -1.6, a + 1.07],
        [s * (a - b) / len, -0.184, (bx - ax) / len], hull, 0, 8);
      portRail(g, [242 + s * ax, ay, a], [242 + s * bx, by, b], 1.04, white);
    }
    g.quad(null, [242 - ax, ay, a], [242 - bx, by, b], [242 + bx, by, b], [242 + ax, ay, a], [0, 1, 0], steel, 0, 8);
  }
  g._fixWinding(start);
  box(242, 1.697, -40.029, 17.65, 2.975, 0.179, hull, 8);
  C.solid(233.143, 250.897, 0, 4.86, -53.489, -39.942);
  cylinder(242, 7.512, -47, 0.198, 7.574, white, 4);
  cylinder(242, 11.334, -47, 0.418, 0.301, NEON.red, 24, 2.485);
  for (const s of [-1, 1]) {
    bar([242, 10, -47], [242 + 4.631 * s, 4.065, -47], 0.049, steel);
    box(242 + s * 6.6, 1.716, -39.808, 2.959, 2.772, 0.236, steel, 8);
    for (let k = 0; k < 6; k++) box(242 + s * 6.6, 0.711 + k * 0.317, -39.662, 2.773, 0.111, 0.131, iron, 4);
  }
  // Railings and ramp collision cover edges even when crowd separation pushes
  // a target sideways. Off-deck ground remains outside the navigation flood.
  const noWater = (x0, x1, z0, z1) => WORLD.navBlocks.push({ x0, x1, z0, z1 });
  noWater(227.47, 260, -80, -43); noWater(227.47, 260, 29, 80);
  noWater(250.251, 260, -44, 30);
  for (const [a, b] of [[-48, -36.85], [-31.15, -2.85], [2.85, 40]]) {
    noWater(227.787, 233.291, a, b);
    portRail(g, [227.936, 0.04, a], [227.936, 0.04, b], 1.298);
    C.solid(227.86, 228.039, 0, 1.52, a, b);
    const from = Math.max(-40, a), to = Math.min(29, b);
    portRail(g, [233.222, deck, from], [233.222, deck, to], 1.42, white);
    C.solid(233.113, 233.311, deck, 1.92, from, to);
  }
  portRail(g, [250.518, deck, -40], [250.518, deck, 28.827], 1.46, white);
  portRail(g, [233.222, deck, 28.827], [250.518, deck, 28.827], 1.46, white);
  C.solid(250.403, 250.841, 0, 2, -40, 29.02); C.solid(233.097, 250.841, 0, 2, 28.731, 29.191);
  for (const z of [0, -34]) {
    for (let i = 0; i < 6; i++) {
      const x = 226.986 + (i + 0.5) * 1.029, y = 0.11 + i * 0.05;
      box(x, y - 0.092, z, 1.029, 0.184, 5.657, steel, 4);
      C.solid(x - 0.515, x + 0.515, -0.2, y, z - 2.828, z + 2.828);
      for (const d of [-0.431, -0.182, 0.065, 0.314]) box(x + d, y + 0.004, z, 0.034, 0.028, 5.546, PORT_OIL, 4);
    }
    for (const s of [-1, 1]) {
      const a = [226.967, 0.059, z + s * 2.85], b = [233.3, deck, z + s * 2.85];
      portRail(g, a, b, 1.403); bar(a, b, 0.233, yellow);
      for(let i=0;i<3;i++){
        const t=(i+.5)/3;
        box(a[0]+6.333*t,1.487+.301*t,a[2],1.936,.068,.082,[1,.534,.104],4,1.15,0,0,.0475);
      }
      C.solid(226.961, 233.31, 0, 1.93, a[2] - 0.107, a[2] + 0.107);
      for (let i = 0; i < 4; i++) {
        const x = a[0] + i * 2.108, y = 1.5 + 0.108 * i;
        box(x, y, a[2], 0.152, 0.114, 0.131, PORT_LIGHT, 0, 1.017);
      }
    }
    WORLD.lights.push({ p: [230, 1.813, z - 2.57], r: 7.589, c: [0.496, 0.861, 1.203] });
  }
  for (const z of [-42, -28, -18, -7, 5, 16, 26, 34]) {
    for (const dx of [-0.239, 0.239])
      lathe(227.066 + dx, 0, z, [[0.198, 0], [0.198, 0.079], [0.138, 0.095], [0.142, 0.459], [0.224, 0.498], [0.213, 0.613]], yellow, 4);
    WORLD.circles.push({ x: 227.066, z, h: 0.607, r: 0.363 });
    if (z > -41 && z < 26) {
      box(233.683, 0.734, z + 1.106, 0.54, 0.759, 0.711, steel, 4);
      WORLD.circles.push({ x: 233.683, z: z + 1.106, h: 1.112, r: 0.356 });
      tube([[227.073, 0.446, z], [228.045, 1.413, z + 0.24], [230.212, 1.19, z + 0.598], [233.251, 1.927, z + 1.049], [233.673, 1.119, z + 1.106]], 0.061, MK_BAMBOO, 13);
    }
  }
  const shipRng = mulberry(7028);
  for (const z of [-27.42, -20.98, -11.763, -5.325, 6.36, 12.8]) {
    for (const x of [239.236, 241.827, 244.419]) {
      const count = 1 + Math.floor(shipRng() * 3);
      for (let i = 0; i < count; i++) portContainer(x, deck + i * 2.62, z, -Math.PI / 2, Math.floor(shipRng() * 6));
      C.solid(x - 1.225, x + 1.225, deck, deck + count * 2.62, z - 3.053, z + 3.053);
    }
  }
  // The deckhouse has an open cross-passage, electrical lockers, a plotting
  // stand and two enclosed lifeboats hung from steel davits.
  for (const z of [18.146, 24.913]) {
    box(242, 1.968, z, 10.672, 3.225, 1.942, white, 8);
    C.solid(236.576, 247.424, deck, 3.58, z - 0.971, z + 0.971);
    for (const s of [-1, 1]) {
      box(242 + s * 5.388, 1.731, z, 0.136, 2.46, 1.231, steel, 4);
      g.cyl(M4.trs(m, 242 + s * 5.476, 2.218, z, 0, 0, Math.PI / 2, 0.51, 0.089, 0.51), PORT_LIGHT, 0.329, 10, 14);
      box(242 + s * 5.388, 3.159, z, 0.223, 0.108, 0.741, PORT_LIGHT, 0, 1.114);
    }
    for (let i = -2; i <= 2; i++) {
      const x = 242 + i * 1.963, pz = z + (z < 20 ? 1.017 : -1.017);
      box(x, 1.889, pz, 1.764, 2.741, 0.128, steel, 4);
      box(x, 2.32, pz + (z < 20 ? 0.084 : -0.084), 1.581, 0.541, 0.041, [0.191, 0.422, 0.523], 10, 0.348);
    }
  }
  box(242, 3.686, 21.587, 12.609, 0.291, 9.436, steel, 8);
  C.solid(235.69, 248.301, 3.537, 3.833, 16.869, 26.305);
  box(241.63, 1.032, 19.391, 2.212, 1.348, 0.362, steel, 4);
  box(241.63, 1.741, 19.392, 2.396, 0.114, 0.459, iron, 4, 0, 0, 0.216);
  box(241.63, 1.817, 19.392, 1.817, 0.014, 0.361, PORT_LIGHT, 15, 0.474, 0, 0.216);
  C.solid(240.44, 242.838, deck, 1.877, 19.081, 19.624);
  for (const x of [236.826, 247.174]) {
    g.ring(pT(m, x, 1.912, 19.294, 0, Math.PI / 2), copper, 0.105, 15, 0.328, 0.078, 18, 6);
    for (const s of [-1, 1]) {
      box(x + s * 0.327, 1.912, 19.295, 0.161, 0.092, 0.161, white, 15);
      box(x, 1.912 + s * 0.326, 19.295, 0.092, 0.161, 0.161, white, 15);
    }
  }
  WORLD.indoor.push({ x0: 236, x1: 248, z0: 18.5, z1: 24.76, y1: 3.58 });
  for (const x of [237, 241.972, 246.944]) {
    box(x, 3.498, 21.491, 0.256, 0.119, 3.811, PORT_LIGHT, 43, .741);
    WORLD.lights.push({ p: [x, 3.12, 21.487], r: 6.56, c: [0.579, 0.917, 1.221], shop: true, shelter:true, daylight:.513 });
  }
  for (let j = 0; j < 4; j++) {
    const y = 5.131 + j * 2.51, w = j === 3 ? 14.374 : 10.493, z = j === 3 ? 20.806 : 21.589;
    box(242, y, z, w, 2.517, 7.761, white, 11);
    box(242, y + 1.253, z, w + 0.96, 0.187, 8.593, steel, 4);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const x = 242 + (k - 3) * w / 7.4, c = k % 4 ? [0.074, 0.157, 0.202] : [0.86, 0.497, 0.223];
        box(x, y + 0.194, z + s * 3.89, w / 8, j === 3 ? 1.346 : 0.834, 0.113, c, 10, k % 4 ? 0.27 : 0.448);
        box(x, y + 0.194, z + s * 3.952, 0.053, j === 3 ? 1.39 : 0.91, 0.067, steel, 4);
        box(x, y - (j === 3 ? 0.501 : 0.256), z + s * 3.972, w / 7.7, 0.084, 0.198, steel, 4);
      }
      for (let i = -2; i <= 2; i++) box(242 + s * w / 2, y + 0.174, z + i * 1.269, 0.097, 0.929, 0.957, [0.236, 0.416, 0.48], 10, 0.611);
      portRail(g, [242 - w / 2, y + 1.326, z + s * 4.214], [242 + w / 2, y + 1.326, z + s * 4.214], 0.967, white);
    }
  }
  C.solid(234.281, 249.721, 3.831, 14.061, 16.47, 26.021);
  cylinder(245.316, 15.222, 22.81, 2.597, 5.25, hull, 8);
  cylinder(245.316, 17.811, 22.81, 2.698, 0.745, iron, 4);
  cylinder(241.948, 17.127, 18.74, 0.214, 6.68, white, 4);
  cylinder(241.948, 20.45, 18.74, 0.386, 0.384, NEON.red, 24, 2.145);
  for (const s of [-1, 1]) {
    bar([241.948, 19.279, 18.74], [242 + s * 2.227, 14.036, 18.74], 0.063, steel);
    box(241.948, 17.331, 18.74, 4.28, 0.247, 0.296, white, 4);
    const x = 242 + 6.611 * s;
    lathe(x, 5.538, 22.739, [[0.157, -2.782], [0.558, -2.38], [0.811, -1.673],
      [0.841, 1.619], [0.612, 2.328], [0.347, 2.669]], copper, 11, 12, 0.13, Math.PI / 2);
    box(x, 5.467, 22.739, 1.789, 0.144, 3.549, iron, 4);
    box(x, 6.258, 22.739, 1.037, 0.418, 1.254, white, 11);
    for (const t of [-1, 1]) {
      box(x, 6.335, 22.739 + t * 0.633, 0.849, 0.296, 0.039, iron, 10);
      const z = 22.739 + t * 1.429;
      bar([x - s * 1.423, 6.609, z], [x + s * 0.453, 7.571, z], 0.197, white);
      bar([x - s * 1.423, 7.527, z], [x + s * 0.453, 7.571, z], 0.197, white);
      bar([x, 7.468, z], [x, 6.338, z], 0.076, iron);
      g.ring(pT(m, x, 5.538, z, 0, Math.PI / 2), white, 0, 15, 0.843, 0.052, 15, 5);
    }
  }
}

function portVehicle(g, kind) {
  // +Z is forward for all three vehicles. A purpose-built mast truck is the
  // fallback when the textured forklift fails to load.
  const { m, box, bar, cylinder, tube } = commerceKit(g);
  const iron = PORT_IRON, paint = PORT_ORANGE, tyre = PORT_OIL, glass = [0.203, 0.306, 0.321];
  function wheel(x, z, r, w) {
    g.lathe(pT(m, x, r, z, 0, 0, -Math.sign(x) * Math.PI / 2), [
      [0.874 * r, -w], [r, -w * 0.738], [r, w * 0.704], [0.897 * r, w], [0.56 * r, w],
      [0.519 * r, 0.852 * w, iron], [0.472 * r, 0.798 * w, MK_STEEL],
      [0.233 * r, 0.819 * w, iron], [0.205 * r, w * 1.016, PORT_GOLD],
    ], tyre, 0, 15, 20, true, true);
    if (kind === 'stacker') {
      for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24;
        box(x, r + Math.cos(a) * r * 0.971, z + Math.sin(a) * r * 0.971,
          w * 1.665, 0.061, 0.093, [0.047, 0.046, 0.042], 0, 0, 0, a);
        if (i % 3 === 0) box(x + Math.sign(x) * w * 0.836, r + Math.cos(a) * r * 0.321,
          z + Math.sin(a) * r * 0.321, 0.068, 0.068, 0.068, MK_STEEL, 4, 0, 0, a);
      }
    }
  }
  function cab(x, y, z, w, d, color) {
    const h = w * 0.79;
    g.rbox(pT(m, x, y, z), w, h, d, 0.073, glass, 0, 10, 1, [0.883, 0.839]);
    box(x, y + h / 2, z, 0.951 * w, 0.112, d * 0.917, color, 11);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) bar([x + 0.471 * w * s, y - h / 2, z + d * t * 0.483],
        [x + 0.426 * w * s, y + h / 2, z + d * t * 0.403], 0.097, color);
      box(x + 0.463 * w * s, y + 0.041, z, 0.078, h, 0.079, color, 4);
      tube([[x + 0.427 * s * w, y + 0.283, z + d * 0.312],
        [x + 0.612 * w * s, y + 0.283, z + d * 0.419], [x + 0.612 * s * w, y - 0.086, z + d * 0.419]], 0.028, iron);
      box(x + 0.612 * w * s, y + 0.131, z + d * 0.419, 0.16, 0.316, 0.103, iron, 15);
    }
    cylinder(x, y + 0.5 * h + 0.167, z, 0.209, 0.207, PORT_GOLD, 15, 0.763);
  }
  if (kind === 'forklift') {
    box(0, 0.491, -0.65, 1.218, 0.627, 2.279, paint, 11);
    cab(0, 1.492, -0.747, 1.202, 1.491, iron);
    box(0, 0.914, -1.565, 1.164, 0.464, 0.661, paint, 11);
    for (const s of [-1, 1]) {
      wheel(0.52 * s, -1.261, 0.321, 0.161); wheel(0.52 * s, 0.393, 0.381, 0.169);
      box(0.448 * s, 1.219, 0.718, 0.113, 2.291, 0.159, iron, 4);
      box(0.328 * s, 0.696, 0.848, 0.069, 1.138, 0.114, iron, 4);
      box(0.328 * s, 0.136, 1.401, 0.124, 0.073, 1.11, iron, 4);
    }
    for (const h of [0.24, 1.1, 2.286]) box(0, h, 0.737, 0.934, 0.108, 0.143, iron, 4);
  } else if (kind === 'stacker') {
    g.rbox(pT(m, 0, 1.203, -0.771), 3.132, 1.147, 6.933, 0.207, paint, 0, 11, 1);
    g.rbox(pT(m, 0, 1.993, -3.409), 3.354, 1.132, 2.117, 0.295, iron, 0, 11, 1);
    cab(0.292, 2.762, 0.937, 2.168, 2.417, paint);
    for (const s of [-1, 1]) {
      wheel(1.566 * s, -2.843, 0.976, 0.393);
      wheel(1.629 * s, 1.639, 1.077, 0.447);
      tube([[1.441 * s, 1.736, -0.88], [0.583 * s, 4.483, 1.218]], 0.119, MK_STEEL, 0, 10);
      tube([[1.441 * s, 1.736, -0.88], [0.973 * s, 3.241, 0.276]], 0.196, paint, 11, 0, 12);
      tube([[1.589 * s, 1.651, -1.01], [1.621 * s, 1.991, -1.133], [1.481 * s, 2.914, -0.08],
        [1.28 * s, 3.064, 0.142], [1.09 * s, 3.133, 0.198]], 0.049, tyre, 15);
      for (const [y, z] of [[2.501, -3.32], [4.483, 1.218]])
        g.cyl(M4.trs(m, s * 0.612, y, z, 0, 0, Math.PI / 2, 0.559, 0.243, 0.559), MK_STEEL, 0, 4, 12);
      for (let i = 0; i < 9; i++) box(1.699 * s, 2.267, -4.121 + i * 0.149, 0.081, 0.236, 0.061, tyre, 4, 0, 0, 0.192);
      box(1.706 * s, 2.01, -3.413, 0.06, 0.078, 1.629, PORT_GOLD, 15);
      bar([s * 0.635, 2.818, -2.774], [s * 0.635, 4.726, 1.82], 0.089, PORT_GOLD, 4);
      box(s * 1.58, 2.276, 1.749, 0.911, 0.139, 2.266, iron, 4);
      box(s * 1.676, 2.332, 2.765, 0.449, 0.164, 0.311, PORT_LIGHT, 15, 0.673);
      bar([0.346 * s, 4.447, 1.398], [0.346 * s, 6.048, 5.946], 0.103, MK_STEEL);
      for (let i = 0; i < 4; i++) box(1.554 * s, 0.541 + 0.352 * i, -0.643, 0.381, 0.081, 0.744, iron, 4);
      box(s * 1.154, 2.133, -4.482, 0.583, 0.139, 0.04, NEON.red, 0, 0.706);
      box(s * 2.764, 5.326, 6.243, 0.393, 0.446, 2.623, paint, 8);
    }
    bar([0, 2.502, -3.381], [0, 4.848, 2.183], 1.251, paint, 11, 0.99);
    bar([0, 4.62, 1.77], [0, 6.217, 6.233], 0.824, iron, 4, 0.647);
    cylinder(0, 5.77, 6.243, 0.949, 0.768, iron, 4);
    box(0, 0.673, -0.716, 1.866, 0.547, 5.903, iron, 4);
    for (const z of [-2.843, 1.639]) g.cyl(M4.trs(m, 0, 0.99, z, 0, 0, Math.PI / 2, 0.395, 3.449, 0.395), iron, 0, 4, 12);
    box(0, 5.454, 6.243, 5.802, 0.524, 0.845, PORT_GOLD, 8);
    for (let i = 0; i < 6; i++) box(0, 1.57 + 0.127 * i, -4.49, 1.702, 0.036, 0.072, tyre, 4);
  } else {
    const pearl = [0.646, 0.604, 0.53];
    box(0, 0.928, 0, 2.382, 0.466, 10.77, iron, 8);
    box(0, 1.327, -1.319, 2.584, 0.276, 7.107, paint, 8);
    g.rbox(pT(m, 0, 1.413, 4.009), 2.524, 1.358, 2.833, 0.17, pearl, 0, 11, 1);
    cab(0, 2.966, 4.019, 2.493, 2.735, pearl);
    for (const s of [-1, 1]) {
      for (const z of [-3.88, -2.54, 1.221, 4.335]) wheel(s * 1.12, z, 0.576, 0.264);
      box(s * 1.112, 0.924, -0.63, 0.472, 0.742, 1.933, MK_STEEL, 4);
      box(s * 0.911, 1.077, 5.427, 0.562, 0.217, 0.067, PORT_LIGHT, 0, 0.735);
      box(s * 0.547, 2.564, 5.324, 0.984, 0.032, 0.058, tyre, 15, 0, 0, 0, 0.124);
    }
    box(0, 0.531, 5.434, 2.569, 0.392, 0.266, iron, 4);
    for (let j = 0; j < 5; j++) box(0, 1.259 + 0.144 * j, 5.458, 1.373, 0.074, 0.127, tyre, 4);
  }
}

function portInspection(C) {
  const g = C.getG(), { box, bar, cylinder } = commerceKit(g);
  const dark = PORT_IRON, gold = PORT_GOLD, white = [0.561, 0.586, 0.536], blue = [0.051, 0.22, 0.316];
  // A staffed island, weighbridges and parallel scanner lanes divide the
  // access road into two escape paths between the market and quay.
  box(156, 0.132, 0, 11.56, 0.264, 2.679, dark, 16);
  C.solid(150.221, 161.781, 0, 0.264, -1.343, 1.343);
  box(156, 0.952, 0, 5.966, 1.378, 2.289, blue, 8);
  box(156, 3.158, 0, 6.714, 0.471, 2.982, white, 8);
  portOffice(g);
  C.solid(152.998, 159.005, 0, 3.396, -1.151, 1.151);
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) box(156 + 1.472 * i, 2.297, s * 1.11, 0.072, 1.364, 0.091, dark, 4);
    box(156, 1.502, 1.287 * s, 4.318, 0.078, 0.373, white, 4);
    box(156, 2.891, 1.281 * s, 4.714, 0.061, 0.091, PORT_LIGHT, 43, .66);
    box(155.617, 0.039, s * 4.034, 11.842, 0.049, 4.173, dark, 4);
    for (const d of [-1, 1]) box(155.626, 0.071, s * 4.034 + d * 2.009, 11.844, 0.011, 0.106, gold, 15);
    for (let i = 0; i < 8; i++) box(150.494 + i * 1.417, 0.068, s * 4.034, 0.061, 0.011, 3.851, PORT_OIL, 4);
    for (const x of [151.442, 160.822]) {
      cylinder(x, 0.922, s * 0.878, 0.311, 1.427, gold, 4);
      C.solid(x - 0.161, x + 0.161, 0, 1.684, 0.878 * s - 0.162, 0.878 * s + 0.162);
      box(x, 1.417, s * 1.089, 0.427, 0.516, 0.361, dark, 4);
      box(x, 1.486, s * 1.294, 0.344, 0.168, 0.079, s === 1 ? NEON.red : NEON.lime, 0, 0.891);
    }
    // Broken-up stripe along the raised pivot arm.
    for (let i = 0; i < 8; i++)
      bar([151.44, 1.482 + i * 0.49, s * (0.89 + i * 0.081)], [151.44, 1.972 + i * 0.49, s * (0.971 + i * 0.081)], 0.127, i % 2 ? white : NEON.red);
    WORLD.lights.push({ p: [156, 2.671, 1.611 * s], r: 6.732, c: [0.392, 0.831, 1.167], shop: true, shelter:true, daylight:.462 });
  }
  for (const x of [149.274, 162.476]) {
    box(x, 5.947, 0, 0.671, 0.722, 14.45, dark, 4);
    box(x, 5.516, 0, 0.381, 0.091, 13.921, PORT_LIGHT, 0, 1.21);
    for (const s of [-1, 1]) {
      box(x, 2.909, 7.107 * s, 0.66, 5.822, 0.572, blue, 8);
      C.solid(x - 0.33, x + 0.33, 0, 5.836, 7.107 * s - 0.287, 7.107 * s + 0.287);
      box(x, 2.438, 6.789 * s, 0.291, 4.238, 0.068, PORT_LIGHT, 0, 1.406);
      bar([x, 5.929, 4.885 * s], [x, 3.488, 7.107 * s], 0.121, dark);
      for (let i = 0; i < 3; i++) box(x, 0.458 + i * 0.446, s * 7.103, 0.695, 0.226, 0.598, gold, 15);
    }
  }
  // Shed D is open on the south and has a side exit onto the freight head.
  box(176.199, 8.234, -39.942, 21.2, 0.538, 16.091, dark, 8);
  C.solid(165.602, 186.799, 7.965, 8.502, -47.983, -31.9);
  box(166.073, 4.062, -39.999, 0.235, 8.103, 15.949, blue, 8);
  C.solid(165.948, 166.191, 0, 8.156, -47.992, -32.018);
  for (const x of [166.097, 176.184, 186.163]) {
    for (const z of [-46.729, -32.689]) {
      box(x, 4.051, z, 0.477, 8.041, 0.492, dark, 4);
      box(x, 0.895, z, 0.729, 1.791, 0.762, gold, 16);
      C.solid(x - 0.365, x + 0.365, 0, 8.016, z - 0.381, z + 0.381);
      bar([x, 5.385, z], [x, 7.881, z + (z > -38 ? -3.531 : 3.531)], 0.257, dark);
    }
    box(x, 7.83, -39.876, 0.582, 0.485, 15.974, dark, 4);
  }
  for (const x of [171.13, 181.164]) {
    box(x, 6.948, -32.263, 9.599, 2.192, 0.273, blue, 8);
    box(x, 5.895, -32.188, 9.636, 0.184, 0.47, gold, 4);
    box(x, 7.571, -40.638, 0.412, 0.214, 10.23, PORT_LIGHT, 43, .814);
    C.solid(x - 4.808, x + 4.808, 5.808, 8.054, -32.406, -31.969);
    WORLD.lights.push({ p: [x, 6.951, -40.411], r: 13, c: [0.816, 1.181, 1.459], shop: true, shelter:true, daylight:.476 });
  }
  WORLD.indoor.push({ x0: 166.053, x1: 186.324, z0: -47.984, z1: -32.073, y1: 8.016 });
  for (const z of [-43.54, -37.128]) {
    for (const x of [168.599, 175.885]) {
      box(x, 2.49, z, 0.244, 4.978, 1.937, blue, 8);
      C.solid(x - 0.123, x + 0.123, 0, 4.98, z - 0.971, z + 0.971);
    }
    for (const h of [0.135, 2.08, 4.094]) {
      box(172.214, h, z, 7.321, 0.222, 1.912, PORT_ORANGE, 8);
      C.solid(168.553, 175.875, h - 0.111, h + 0.111, z - 0.959, z + 0.959);
      for (let i = 0; i < 5; i++) {
        const x = 169.537 + 1.328 * i, y = h + 0.677;
        box(x, y, z, 1.228, 1.128, 1.577, i % 3 ? MK_BAMBOO : MK_OAK, 13);
        for (const s of [-1, 1]) box(x + s * 0.383, y, z, 0.059, 1.155, 1.603, dark, 15);
        box(x, y + 0.159, z + 0.797, 0.389, 0.263, 0.015, MK_IVORY);
      }
    }
    C.solid(168.705, 175.741, 0, 5.319, z - 0.793, z + 0.793);
  }
  portPallet(C, 182.81, -44.12, true);
  portPallet(C, 182.68, -42.514, false);
  portPallet(C, 176.9, -32.19, false);
  portPallet(C, 185.892, -25, true);
}

function buildPort(C) {
  portInspection(C); portVessel(C);
  portPassage(C.getG());portRackDetail(C.getG());berthFittings(C.getG());
  portCrane(C, -24.833, false); portCrane(C, 15.571, true);
  // The service lane at x=184 links the warehouse and its adjacent reefer
  // stacks. Keep x=198 free north of the last row for freight arrivals.
  const rng = mulberry(7713), props = { ...C, R: rng };
  for (const [z, stackHeights] of [
    [-26.8, [2, 2, 0, 1]], [-23.99, [1, 3, 0, 2]],
    [-15.233, [0, 2, 2, 3]], [-12.536, [1, 3, 1, 0]],
    [12.512, [2, 0, 3, 2]], [15.193, [1, 2, 0, 3]],
    [24.59, [0, 3, 2, 1]], [27.276, [2, 1, 1, 0]], [34.614, [3, 2, 1, 0]],
  ]) {
    for (let i = 0; i < 4; i++) if (stackHeights[i])
      portStack(props, [171.41, 177.916, 191.52, 198.034][i], z, true, stackHeights[i]);
  }
  portOpen(C, 177.92, 12.512, false); portOpen(C, 206.75, 17.341, true);
  for (let k = 0; k < 3; k++) {
    portContainer(218, k * 2.62, -44.2, 0, 2);
    C.B(215.098, 1.23 + k * 2.62, -43.068, 0.097, 0.137, 0.126, k === 1 ? NEON.red : NEON.lime, 1.332);
  }
  C.solid(214.914, 221.086, 0, 7.86, -45.438, -42.945);
  for (const [x, z, yaw] of [[181.156, -37.267, 0], [184.23, 14.133, Math.PI], [201.25, -6.123, Math.PI / 2]]) {
    if (!placeRebirth('forklift', x, z, yaw)) commerceInstance('forklift', x, 0, z, yaw, g => portVehicle(g, 'forklift'), 124);
    pFoot(x, z, yaw, -0.667, 0.667, -1.949, 0.816, 2.29);
    pFoot(x, z, yaw, -0.471, 0.471, 0.816, 1.951, 0.184);
  }
  commerceInstance('stacker', 191.512, 0, -34.375, 0, g => portVehicle(g, 'stacker'), 168);
  C.solid(189.423, 193.608, 0, 3.678, -38.918, -31.684);
  C.solid(188.448, 194.556, 5.041, 6.88, -29.58, -26.61);
  portContainer(191.512, 2.496, -28.132, 0, 5);
  C.solid(188.45, 194.577, 2.496, 5.116, -29.367, -26.904);
  commerceInstance('hauler', 191.26, 0, 5.117, Math.PI / 2, g => portVehicle(g, 'hauler'), 181);
  portContainer(189.959, 1.463, 5.117, 0, 4);
  C.solid(185.878, 196.885, 0, 4.084, 3.717, 6.527);
  // Ground markings define turning circles at the shipping lanes. Keep their
  // projection on the concrete separate from collision and AI.
  for (const z of [-42.638, -30.285, -18.971, 18.992, 30.593])
    for (const x of [171.319, 177.896, 191.566, 198.031])
      for (const s of [-1, 1]) C.B(x + s * 2.893, 0.027, z, 0.102, 0.013, 1.491, PORT_GOLD, 0, 16);
  for (const z of [-5.045, 5.045])
    for (let i = 0; i < 5; i++) C.B(169.638 + i * 0.713, 0.033, z, 0.303, 0.019, 3.22, [0.506, 0.531, 0.482], 0, 16, 0.539);
}
