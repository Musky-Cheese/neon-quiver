/* ============================================================
   Street props, modelled in code with the Geo kit (rounded boxes, lathes, tubes, blobs).
   Every builder keeps the collision footprint it replaced, so navigation is unchanged.
   Material ids: 4 metal, 8 painted steel, 10 glass, 11 car paint, 12 bark, 13 wood,
                 14 foliage, 15 plastic, 16 concrete.
   ============================================================ */
const PM = { a: M4.create(), b: M4.create(), c: M4.create() };
// rigid transform: translate + rotate (ry yaw, rx pitch, rz roll)
const pT = (m, x, y, z, ry = 0, rx = 0, rz = 0) => M4.trs(m, x, y, z, rx, ry, rz, 1, 1, 1);
// parent * local rigid transform
const pChild = (parent, x, y, z, ry = 0, rx = 0, rz = 0) => M4.mul(PM.c, parent, pT(PM.b, x, y, z, ry, rx, rz));
const pPt = (parent, x, y, z) => M4.pt(parent, x, y, z, [0, 0, 0]);
const DARK = [0.1, 0.1, 0.12], CONC = [0.3, 0.29, 0.28];
// axis-aligned footprint of a local rectangle [x0,x1]x[z0,z1] turned by a quarter-turn yaw
function pFoot(x, z, ry, lx0, lx1, lz0, lz1, y1, surface) {
  const c = Math.round(Math.cos(ry)), s = Math.round(Math.sin(ry)), xs = [], zs = [];
  for (const lx of [lx0, lx1]) for (const lz of [lz0, lz1]) { xs.push(x + lx * c + lz * s); zs.push(z - lx * s + lz * c); }
  WORLD.boxes.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: 0, y1, z0: Math.min(...zs), z1: Math.max(...zs), surface });
}

/* ---------- crashed hover-car: sculpted body, glass cabin, hover pods, damage ---------- */
/* Wrecked cars are Meshy models now (r3.js loadMeshyCars): every spot that used to get a procedural car records a
   spot instead. The old builder still runs into a throwaway mesh so it rolls the same dice and the rest of the
   city's random layout doesn't shift; its collision circles stay, its pod lights don't. */
const CAR_PAINTS = [[0.493, 0.102, 0.087], [0.131, 0.189, 0.348], [0.725, 0.711, 0.652], [0.696, 0.551, 0.232], [0.261, 0.319, 0.203], [0.58, 0.29, 0.116], [0.348, 0.362, 0.377], [0.072, 0.072, 0.08], [0.609, 0.551, 0.435], [0.189, 0.319, 0.334]];   // faded, sun-bleached paints: these cars have sat in the rain for years
function propHoverCar(g, R, x, z, ry, paint, variant = 0) {
  const h = WORLD.halos.length; propHoverCarProc(new Geo(), R, x, z, ry, paint, variant); WORLD.halos.length = h;
  const n = WORLD.carSpots.length, k = ((Math.floor(x * 7.31) * 73856093) ^ (Math.floor(z * 3.17) * 19349663)) >>> 0;
  WORLD.carSpots.push({ x, z, ry, kind: (n % 3 === 1) ? 'van' : 'sedan', paint: CAR_PAINTS[(n * 3 + k) % CAR_PAINTS.length], roll: ((k >> 8) % 100 - 50) / 1400 });
}
function propHoverCarProc(g, R, x, z, ry, paint, variant = 0) {
  const P = M4.trs(PM.a, x, 0, z, 0.06, ry, 0.08, 1, 1, 1), W = M4.create(); W.set(P);
  const part = (lx, ly, lz, sx, sy, sz, r, c, e, mat, lry = 0, lrx = 0, lrz = 0, taper = null, s = 2) => g.rbox(pChild(W, lx, ly, lz, lry, lrx, lrz), sx, sy, sz, r, c, e, mat, s, taper);
  const glass = [0.05, 0.08, 0.1], trim = [0.06, 0.06, 0.07];
  // hull: belly, flanks, sloped hood and deck
  part(0, 0.6, 0, 2.2, 0.56, 4.7, 0.24, paint, 0, 11);
  part(0, 0.93, -1.72, 2.08, 0.34, 1.45, 0.17, paint, 0, 11, 0, -0.1 - (variant === 1 ? 0.14 : 0), variant === 1 ? 0.07 : 0);
  part(0, 0.98, 1.82, 2.12, 0.4, 1.2, 0.18, paint, 0, 11, 0, 0.07);
  part(0, 0.36, 0, 1.9, 0.14, 4.3, 0.06, trim, 0, 15);                                       // undertray
  // cabin: tapered glass canopy, roof skin and pillars
  part(0, 1.27, 0.12, 1.82, 0.62, 2.35, 0.27, variant === 2 ? [0.02, 0.03, 0.035] : glass, 0, 10, 0, 0, 0, [0.8, 0.72]);
  part(0, 1.6, 0.2, 1.4, 0.07, 1.45, 0.035, paint, 0, 11);
  for (const sx of [-1, 1]) {
    part(sx * 0.8, 1.26, -0.95, 0.07, 0.6, 0.09, 0.03, paint, 0, 11, 0, 0.55, -sx * 0.13);
    part(sx * 0.78, 1.28, 0.35, 0.07, 0.58, 0.1, 0.03, paint, 0, 11, 0, 0, -sx * 0.1);
    // side light strip + skirt
    part(sx * 1.1, 0.46, 0.1, 0.05, 0.06, 3.8, 0.02, NEON.cyan, variant === 1 && sx > 0 ? 0.2 : 2.4, 0);
    part(sx * 1.06, 0.62, 0, 0.12, 0.2, 4.1, 0.08, trim, 0, 11);
    // headlights and the tail bar
    part(sx * 0.62, 0.86, -2.36, 0.52, 0.12, 0.12, 0.05, [1, 0.95, 0.85], variant === 1 && sx < 0 ? 0 : 3.2, 0);
  }
  part(0, 1.07, 2.43, 1.75, 0.07, 0.08, 0.03, NEON.red, 4, 0);
  // still half powered: a dash display glowing at the base of the canopy, a plate, and amber hazards blinking out of step (material 24)
  part(0, 1.02, -0.98, 1.45, 0.035, 0.07, 0.012, NEON.cyan, 1.5, 0, 0, 0.5);
  part(0, 0.8, 2.47, 0.52, 0.15, 0.025, 0.01, [0.62, 0.66, 0.7], 0.12, 15);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(sx * 0.98, sz < 0 ? 0.84 : 1.0, sz * 2.36, 0.16, 0.07, 0.06, 0.02, NEON.amber, 6, 24);
  // spoiler on two struts
  for (const sx of [-0.6, 0.6]) part(sx, 1.28, 2.2, 0.06, 0.26, 0.12, 0.02, trim, 0, 4, 0, 0.3);
  part(0, 1.42, 2.28, 1.95, 0.05, 0.36, 0.02, paint, 0, 11, 0, 0.1);
  // hover pods: turned housings with glowing emitters underneath (one dead on a wreck)
  let k = 0;
  for (const sx of [-0.98, 0.98]) for (const sz of [-1.55, 1.55]) {
    const dead = variant > 0 && k === variant + 1; k++;
    if (variant === 2 && k === 4) continue;   // this one was torn off (lies nearby)
    g.lathe(pChild(W, sx, 0.3, sz), [[0.24, -0.16, dead ? DARK : NEON.cyan, dead ? 0 : 2.8], [0.24, -0.16], [0.3, -0.14], [0.37, 0], [0.3, 0.13], [0.18, 0.18]], trim, 0, 4, 14, true, true);
    if (!dead) { const q = pPt(W, sx, 0.3, sz); WORLD.halos.push({ p: [q[0], 0.18, q[2]], s: 1.5, c: [0.06, 0.32, 0.38] }); }   // working pods light the street underneath
  }
  // damage: a door hanging open, a crumpled panel
  if (variant === 1) part(1.35, 1.0, -0.35, 0.07, 0.58, 1.15, 0.03, paint, 0, 11, 0.95, 0, 0.12);
  if (variant === 2) g.lathe(pT(PM.b, x + Math.cos(ry) * 2.6, 0.15, z - Math.sin(ry) * 2.6, 0.4, 1.2, 0.3), [[0.24, -0.16, DARK, 0], [0.24, -0.16], [0.3, -0.14], [0.37, 0], [0.3, 0.13], [0.18, 0.18]], trim, 0, 4, 14, true, true);
  const s = Math.sin(ry), co = Math.cos(ry);
  WORLD.circles.push({ x: x + s * 1.3, z: z + co * 1.3, r: 1.3, h: 1.7 }, { x: x - s * 1.3, z: z - co * 1.3, r: 1.3, h: 1.7 });
}

/* ---------- park bench: bent steel frame, wooden slats. face: '+z' '-z' '+x' '-x' (direction a sitter looks) ---------- */
function propBench(g, R, x, z, face, len = 1.9) {
  const ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
  const P = pT(M4.create(), x, 0, z, ry), wood = [0.27 + R() * 0.05, 0.15, 0.08], frame = [0.07, 0.07, 0.08], h = len / 2;
  const seat = x === -3.4 && z === 12.5 ? 'bench-broken' : 'bench';
  // The garden benches are part of the baked lightmap's triangle layout.
  if (len !== 1.9 || districtAt(x, z)?.id === 'garden' || !placeTransit(seat, x, z, ry)) {
    for (const sx of [-h + 0.14, h - 0.14]) {
      const path = [[sx, 0.02, 0.24], [sx, 0.42, 0.22], [sx, 0.44, 0.1], [sx, 0.45, -0.18], [sx, 0.55, -0.26], [sx, 0.92, -0.33]].map(p => pPt(P, ...p));
      g.tube(path, [0.028, 0.028, 0.028, 0.028, 0.028, 0.025], frame, 0, 4, 6, true);
      g.tube([[sx, 0.45, -0.18], [sx, 0.2, -0.22], [sx, 0.02, -0.26]].map(p => pPt(P, ...p)), [0.026, 0.026, 0.026], frame, 0, 4, 6, true);
      g.rbox(pChild(P, sx, 0.012, 0), 0.1, 0.024, 0.62, 0.01, frame, 0, 4, 1);
      // armrest
      g.tube([[sx, 0.45, 0.12], [sx, 0.66, 0.1], [sx, 0.68, -0.12], [sx, 0.6, -0.22]].map(p => pPt(P, ...p)), [0.022, 0.022, 0.022, 0.022], frame, 0, 4, 6, true);
    }
    for (let i = 0; i < 5; i++) g.rbox(pChild(P, 0, 0.475, 0.19 - i * 0.092), len, 0.04, 0.078, 0.014, wood, 0, 13, 1);
    for (let i = 0; i < 3; i++) g.rbox(pChild(P, 0, 0.62 + i * 0.11, -0.25 - i * 0.025, 0, -0.22), len, 0.04, 0.09, 0.014, wood, 0, 13, 1);
  }
  pFoot(x, z, ry, -h, h, -0.2, 0.25, 0.52, 'wood');          // seat: stand on it
  pFoot(x, z, ry, -h, h, -0.36, -0.2, 0.95, 'wood');         // backrest: stops you walking off the back
}

/* ---------- litter bin ---------- */
function propBin(g, R, x, z, col = [0.08, 0.12, 0.1]) {
  if (!placeTransit('bin', x, z, Math.atan2(-x, -z))) {
    g.lathe(pT(PM.a, x, 0, z), [[0.22, 0], [0.26, 0.05], [0.28, 0.8], [0.3, 0.82], [0.3, 0.86], [0.26, 0.86], [0.26, 0.86, [0.02, 0.02, 0.02]], [0, 0.84, [0.02, 0.02, 0.02]]], col, 0, 15, 16, false, false);
    g.ring(M4.trs(PM.a, x, 0.7, z, 0, 0, 0, 1, 1, 1), NEON.lime, 1.4, 0, 0.285, 0.008, 24, 3);
  }
  WORLD.circles.push({ x, z, r: 0.3, h: 0.86 });
}

/* ---------- street lamp: turned post, collar, blade head with diffuser ---------- */
function propLamp(g, x, z) {
  if (!placeTransit('mast', x, z)) {
    g.lathe(pT(PM.a, x, 0, z), [[0.24, 0], [0.24, 0.12], [0.16, 0.2], [0.1, 0.55], [0.085, 5.8], [0.1, 5.85], [0.1, 6.0], [0.075, 6.05], [0.065, 6.95], [0.1, 7.0]], [0.09, 0.09, 0.11], 0, 4, 12, true, false);
    g.rbox(pT(PM.a, x, 7.05, z), 1.7, 0.18, 0.46, 0.08, [0.08, 0.08, 0.1], 0, 4, 2);
    g.rbox(pT(PM.a, x, 6.94, z), 1.46, 0.04, 0.32, 0.02, [0.8, 0.95, 1.0], 4, 0, 1);
    g.rbox(pT(PM.a, x, 7.16, z), 0.5, 0.06, 0.2, 0.03, NEON.cyan, 1.5, 0, 1);
  }
  WORLD.circles.push({ x, z, r: 0.25, h: 7 });
  WORLD.lights.push({ p: [x, 6.4, z], r: 20, c: [1.2, 1.5, 2.0], kind: 'lamp' });
  WORLD.halos.push({ p: [x, 6.8, z], s: 2.6, c: [-1, 0, 0] });
}

/* ---------- jersey barrier: cast profile, reflector strips ---------- */
function propBarrier(g, x, z, rot) {
  const plaza = Math.abs(x) < 33 && Math.abs(z) < 33;
  if (!plaza || !placeTransit(x < 0 ? 'cordon' : 'barrier', x, z, rot ? Math.PI / 2 : 0)) {
    const prof = [[-0.35, 0], [0.35, 0], [0.34, 0.07], [0.13, 0.3], [0.1, 0.98], [0.08, 1.0], [-0.08, 1.0], [-0.1, 0.98], [-0.13, 0.3], [-0.34, 0.07]];
    const m = pT(PM.a, x, 0, z, rot ? 0 : Math.PI / 2);
    g.extrude(m, prof, 3.16, CONC, 0, 16);
    for (const sx of [-1, 1]) g.rbox(pChild(pT(M4.create(), x, 0, z, rot ? 0 : Math.PI / 2), sx * 0.113, 0.74, 0, 0, sx * 0.03), 0.012, 0.1, 2.9, 0.004, NEON.amber, 1.8, 0, 1);
  }
  const sx = rot ? 0.7 : 3.2, sz = rot ? 3.2 : 0.7;
  WORLD.boxes.push({ x0: x - sx / 2, x1: x + sx / 2, y0: 0, y1: 1.0, z0: z - sz / 2, z1: z + sz / 2 });
}

/* ---------- vending machine: glass front with lit product rows ---------- */
function propVend(g, R, x, z, fx, fz, c) {
  // Roll the same shelf colours on both paths so the next block stays in place.
  const stock = Array.from({length: 25}, () => ({
    paint: [0.3 + R() * 0.7, 0.2 + R() * 0.6, 0.2 + R() * 0.7], glow: 0.4 + R() * 0.6
  }));
  WORLD.boxes.push({ x0: x - 0.6, x1: x + 0.6, y0: 0, y1: 2.2, z0: z - 0.6, z1: z + 0.6 });
  if (placeStreetAsset('vending', x, z, Math.atan2(fx, fz))) return;
  const P = pT(M4.create(), x, 0, z, Math.atan2(fx, fz)), body = [0.11, 0.11, 0.13];
  // shell with a recessed display window on the left and a control column on the right
  g.rbox(pChild(P, 0, 1.1, -0.08), 1.18, 2.2, 0.72, 0.05, body, 0, 4, 2);
  g.rbox(pChild(P, 0.41, 1.1, 0.36), 0.36, 2.2, 0.18, 0.03, body, 0, 4, 1);
  g.rbox(pChild(P, -0.56, 1.1, 0.36), 0.06, 2.2, 0.18, 0.02, body, 0, 4, 1);
  g.rbox(pChild(P, -0.15, 2.1, 0.36), 0.76, 0.2, 0.18, 0.02, body, 0, 4, 1);
  g.rbox(pChild(P, -0.15, 0.26, 0.36), 0.76, 0.52, 0.18, 0.02, body, 0, 4, 1);
  g.rbox(pChild(P, -0.15, 1.3, 0.29), 0.76, 1.5, 0.02, 0.005, [0.5, 0.5, 0.55], 0.5, 15, 1);   // lit back wall
  for (let row = 0; row < 5; row++) {
    g.rbox(pChild(P, -0.15, 0.6 + row * 0.28, 0.36), 0.76, 0.02, 0.14, 0.006, [0.3, 0.3, 0.32], 0.3, 4, 1);   // shelf
    for (let i = 0; i < 5; i++) {
      const item = stock[row * 5 + i];
      g.rbox(pChild(P, -0.45 + i * 0.15, 0.7 + row * 0.28, 0.36), 0.1, 0.17, 0.08, 0.01, item.paint, item.glow, 15, 1);
    }
  }
  for (const [fx0, fy0, fw, fh] of [[-0.15, 2.02, 0.8, 0.04], [-0.15, 0.54, 0.8, 0.04], [-0.54, 1.28, 0.03, 1.5], [0.24, 1.28, 0.03, 1.5]]) g.rbox(pChild(P, fx0, fy0, 0.45), fw, fh, 0.03, 0.01, [0.2, 0.2, 0.22], 0, 4, 1);
  g.rbox(pChild(P, 0.41, 1.45, 0.455), 0.24, 0.46, 0.02, 0.01, c, 1.8, 0, 1);                       // lit panel
  for (let i = 0; i < 4; i++) g.rbox(pChild(P, 0.41, 1.08 - i * 0.07, 0.455), 0.14, 0.04, 0.02, 0.008, [0.9, 0.9, 0.9], i === 0 ? 2.4 : 0.6, 0, 1);
  g.rbox(pChild(P, -0.15, 0.3, 0.455), 0.6, 0.18, 0.02, 0.02, [0.01, 0.01, 0.01], 0, 4, 1);         // pickup slot
  for (const sx of [-0.59, 0.59]) g.rbox(pChild(P, sx, 1.1, 0.3), 0.02, 2.1, 0.03, 0.008, c, 2.4, 0, 1);
}

/* ---------- district props ---------- */
function propDumpster(g, R, x, z, ry, solid) {
  const c = R() < 0.5 ? [0.06, 0.14, 0.09] : [0.07, 0.09, 0.16], P = pT(M4.create(), x, 0, z, ry);
  g.rbox(pChild(P, 0, 0.72, 0), 1.9, 1.16, 1.12, 0.07, c, 0, 8, 2, [1.06, 1.1]);
  g.rbox(pChild(P, 0, 1.36, -0.05, 0, -0.18), 2.04, 0.06, 1.26, 0.025, [0.04, 0.04, 0.05], 0, 15, 1);
  for (const sx of [-1.02, 1.02]) g.rbox(pChild(P, sx, 0.95, 0), 0.08, 0.1, 0.9, 0.02, [0.05, 0.05, 0.05], 0, 4, 1);
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.42, 0.42]) g.lathe(pChild(P, sx, 0.07, sz, 0, 0, Math.PI / 2), [[0.08, -0.03], [0.08, 0.03]], [0.02, 0.02, 0.02], 0, 15, 10, true, true);
  const hx = Math.abs(Math.cos(ry)) > 0.5 ? 1.0 : 0.62, hz = Math.abs(Math.cos(ry)) > 0.5 ? 0.62 : 1.0;
  solid(x - hx, x + hx, 0, 1.3, z - hz, z + hz, 'metal');
  for (let i = 0; i < 4; i++) g.blob(pT(PM.a, x + (R() - 0.5) * 2.8, 0.26, z + (R() - 0.5) * 2.8, R() * 6), 0.34 + R() * 0.12, 0.28, 0.32, 0.18, R() * 99, [0.025, 0.025, 0.03], 0, 15, 10, 6);
}
function propCrate(g, x, y, z, s, ry) {
  if (placeTransit('freight', x, z, ry, y - s / 2, s)) return;
  const P = pT(M4.create(), x, y, z, ry), wood = [0.24, 0.16, 0.08], edge = [0.17, 0.11, 0.06], t = 0.07, h = s / 2 - t / 2;
  g.rbox(P, s - 0.04, s - 0.04, s - 0.04, 0.02, wood, 0, 13, 1);
  for (const a of [-h, h]) for (const b of [-h, h]) {
    g.rbox(pChild(P, 0, a, b), s, t, t, 0.012, edge, 0, 13, 1);
    g.rbox(pChild(P, a, 0, b), t, s, t, 0.012, edge, 0, 13, 1);
    g.rbox(pChild(P, a, b, 0), t, t, s, 0.012, edge, 0, 13, 1);
  }
}
function propCrates(g, R, x, z, solid) {
  for (let i = 0; i < 3; i++) { const s = 0.8 + R() * 0.3; propCrate(g, x + (i % 2) * 1.0, s / 2 + (i === 2 ? 1.0 : 0), z + (i === 1 ? 0.2 : 0), s, (R() - 0.5) * 0.4); }
  solid(x - 0.55, x + 1.55, 0, 1.2, z - 0.55, z + 0.75, 'wood');
}
function propBurnBarrel(g, x, z) {
  const rust = [0.16, 0.08, 0.045];
  g.lathe(pT(PM.a, x, 0, z), [[0.3, 0], [0.33, 0.03], [0.33, 0.28], [0.345, 0.3], [0.33, 0.32], [0.33, 0.66], [0.345, 0.68], [0.33, 0.7], [0.33, 0.97], [0.35, 1.0], [0.31, 1.0], [0.31, 1.0, [0.02, 0.01, 0.005]], [0.0, 0.92, [0.3, 0.1, 0.02], 1.5]], rust, 0, 8, 20, false, false);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.rbox(pT(PM.a, x + Math.cos(a) * 0.335, 0.16 + (i % 2) * 0.06, z + Math.sin(a) * 0.335, -a), 0.02, 0.05, 0.05, 0.01, [1.0, 0.45, 0.1], 3.2, 0, 1); }
  WORLD.circles.push({ x, z, r: 0.45, h: 1.0 });
  WORLD.fires.push({ x, y: 1.0, z }); WORLD.halos.push({ p: [x, 1.36, z], s: 1.64, c: [.54, .174, .031] });
}
// market food cart with a round table and stools around it
function propFoodCart(g, R, x, z, awningCol, solid) {
  const fitted = placeStreetAsset('cart', x, z, 0);
  if (!fitted) {
    const P = pT(M4.create(), x, 0, z);
    g.rbox(pChild(P, 0, 0.72, 0), 2.2, 0.96, 1.2, 0.08, [0.22, 0.22, 0.24], 0, 4, 2);
    g.rbox(pChild(P, 0, 1.24, 0), 2.32, 0.08, 1.32, 0.035, [0.14, 0.14, 0.15], 0, 4, 1);
    g.rbox(pChild(P, 0, 0.8, 0.61), 1.6, 0.42, 0.02, 0.01, awningCol, 1.4, 0, 1);                        // lit menu board
    for (const sx of [-0.8, 0.8]) g.lathe(pChild(P, sx, 0.2, -0.62, 0, 0, Math.PI / 2), [[0.2, -0.05], [0.2, 0.05]], [0.03, 0.03, 0.03], 0, 15, 14, true, true);
    g.lathe(pChild(P, 0.6, 1.28, -0.3), [[0.2, 0], [0.22, 0.02], [0.22, 0.22], [0.2, 0.24]], [0.3, 0.3, 0.32], 0, 4, 14, true, false);   // stock pot
    g.cyl(M4.trs(PM.a, x, 1.9, z, 0, 0, 0, 0.06, 1.3, 0.06), [0.1, 0.1, 0.1], 0, 4, 6);
    g.lathe(pT(PM.a, x, 2.45, z), [[1.5, 0], [1.48, 0.04], [0.02, 0.5]], awningCol, 0.3, 15, 16, false, false);
    g.lathe(pT(PM.a, x, 2.44, z), [[0.02, 0.49], [1.47, 0.03]], [awningCol[0] * 0.5, awningCol[1] * 0.5, awningCol[2] * 0.5], 0.5, 15, 16, false, false);   // underside
  }
  solid(x - 1.15, x + 1.15, 0, 1.3, z - 0.65, z + 0.65); WORLD.steam.push([x + 0.6, 1.4, z]);
  WORLD.lights.push(fitted
    ? { p: [x + 0.52, 1.94, z + 0.42], r: 5.7, c: [1.16, 0.54, 0.25], shop: true }
    : { p: [x, 2.2, z], r: 8, c: [1.8, 0.9, 0.4], shop: true });
  for (let k = 0; k < 2; k++) {
    const tx = x + (R() - 0.5) * 8, tz = z + (k ? 4.5 : -4.5);
    g.lathe(pT(PM.a, tx, 0, tz), [[0.3, 0], [0.3, 0.03], [0.06, 0.06], [0.05, 0.72], [0.55, 0.74], [0.55, 0.78], [0.5, 0.8]], [0.1, 0.1, 0.11], 0, 4, 16, true, false);
    g.cyl(M4.trs(PM.a, tx, 0.795, tz, 0, 0, 0, 1.12, 0.03, 1.12), [0.3, 0.2, 0.11], 0, 13, 20);
    WORLD.circles.push({ x: tx, z: tz, r: 0.55, h: 0.8 });
    for (let s = 0; s < 3; s++) {
      const a = s / 3 * TAU + R(), sx = tx + Math.cos(a) * 0.95, sz = tz + Math.sin(a) * 0.95;
      g.lathe(pT(PM.a, sx, 0, sz), [[0.16, 0], [0.16, 0.02], [0.03, 0.04], [0.03, 0.43], [0.19, 0.44], [0.19, 0.48], [0.17, 0.49]], [0.1, 0.1, 0.11], 0, 4, 12, true, false);
      g.cyl(M4.trs(PM.a, sx, 0.49, sz, 0, 0, 0, 0.36, 0.03, 0.36), [0.35, 0.08, 0.06], 0, 15, 12);
      WORLD.circles.push({ x: sx, z: sz, r: 0.19, h: 0.5 });
    }
  }
}

/* ============================================================
   Sakura Gardens pieces
   ============================================================ */
// cherry blossom: short gnarled trunk, limbs spreading low and wide, a broad umbrella of pink clusters.
// planter: sit it in a concrete planter (plaza) or straight in the lawn (garden).
// detail: 3 is the full tree (the garden's big sakuras and the plaza planters); 2, 1 and 0 grow the same limbs and
// the same loose sprays of flowers with fewer clusters, cards and tube sides, for the forest round the grove (2 by
// the lawn, 0 at the back) and the suburbs' yards (1). solidTree: trunk collision (not for a treeline you can't reach).
const SAKURA_LOD = [   // clusters per tip, cards per cluster, cluster/card size make-up, roots, tube sides by depth
  { cl: 4, cards: 5, clK: 1.35, cardK: 1.5, roots: 0, sides: [4, 3, 3], mound: false },
  { cl: 6, cards: 6, clK: 1.2, cardK: 1.3, roots: 3, sides: [5, 4, 3], mound: true },
  { cl: 9, cards: 7, clK: 1.1, cardK: 1.15, roots: 5, sides: [6, 5, 4], mound: true },
  { cl: 14, cards: 9, clK: 1, cardK: 1, roots: 5, sides: [8, 6, 4], mound: true },
];
function propSakura(g, R, x, z, s = 1, planter = false, ringCol = null, detail = 3, solidTree = true) {
  const r = (a, b) => a + (b - a) * R(), L = SAKURA_LOD[detail] || SAKURA_LOD[3];
  const base = planter ? 0.8 : 0.02;
  if (planter) {
    g.lathe(pT(PM.a, x, 0, z), [[1.36, 0], [1.4, 0.06], [1.37, 0.7], [1.47, 0.73], [1.47, 0.84], [1.3, 0.86], [1.27, 0.8]], CONC, 0, 16, 28, false, false);
    g.cyl(M4.trs(PM.a, x, 0.76, z, 0, 0, 0, 2.56, 0.04, 2.56), [0.06, 0.03, 0.035], 0, 16, 24);
    if (ringCol) g.ring(M4.trs(PM.a, x, 0.42, z, 0, 0, 0, 1, 1, 1), ringCol, 2.2, 0, 1.415, 0.018, 40, 4);
  } else if (L.mound) {
    g.blob(pT(PM.a, x, 0.0, z, r(0, TAU)), 1.1 * s, 0.14, 1.1 * s, 0.3, r(0, 99), [0.05, 0.08, 0.03], 0, 17, 12, 5);   // moss mound
  }
  const bark = [0.075, 0.05, 0.05], tips = [];
  const blossom = [0.95, 0.5 + r(-0.06, 0.06), 0.68 + r(-0.06, 0.06)];
  // Rings on the trunk and exposed roots share a grain coordinate. Arc
  // length increases along the grain, and wraps once around the cross section.
  function limb(wood,widths,sides,cap=false){
    const off=g.v.length;
    g.tube(wood,widths,bark,0,12,sides,cap);
    let arcLength=.091+.192*Math.sin(wood[0][0]*1.07+wood[0][2]*.76+wood[0][1]*2.11)+.208;
    for(let j=0;j<wood.length;j++){
      const p=wood[j];
      if(j)arcLength+=Math.hypot(p[0]-wood[j-1][0],p[1]-wood[j-1][1],p[2]-wood[j-1][2]);
      for(let k=0;k<=sides;k++){
        const h=off+(j*(sides+1)+k)*11,f=k/sides,a=f*TAU+p[0]*.25;
        const furrow=Math.cos(a*5-.32*j)*.074+Math.sin(a*3+.38*j)*.054+Math.cos(a*2+j*.85)*.046;
        for(let d=0;d<3;d++){
          g.v[h+d]+=(g.v[h+d]-p[d])*furrow;
          g.v[h+d+6]*=1+1.832*furrow;
        }
        // Two continuous coordinates within the existing stem material.
        g.v[h+9]=-.051-arcLength*.39;
        g.v[h+10]=12.019+.403*f;
      }
    }
    if(cap&&widths[widths.length-1]>.004){
      const k=g.v.length-11;
      g.v[k+9]=-.051-arcLength*.39;
      g.v[k+10]=12.22;
    }
  }
  // Draw these angles before the trunk to preserve the city's seed.
  const flares=Array.from({length:L.roots},(_,i)=>i/L.roots*TAU+r(0,.6));
  function buttress(stem){
    // A leaning trunk can move farther than a root radius. Begin on its
    // centreline, then carry that offset down into the root flare.
    const d=detail>=2?2:1,p=stem[d],dx=p[0]-x,dz=p[2]-z;
    for(const a of flares){
      const sweep=Math.sin(a*3.27+x-z)*.136,drop=planter?.082:.14;
      const at=(dist,y,side=0)=>{
        const lean=Math.max(0,1-dist*2.06);
        return [x+lean*dx+s*(Math.cos(a)*dist-Math.sin(a)*side),base+y*s,
          z+lean*dz+s*(Math.sin(a)*dist+Math.cos(a)*side)];
      };
      const shoulder=at(.215,.219,sweep*.27);
      const foot=at(.394,.09+.024*Math.sin(a*3.97),sweep*.72);
      const toe=at(.576,.032+.028*Math.cos(a*3.88),sweep*.38);
      limb([p,shoulder,foot,toe,at(.79,-drop,sweep*.94)],
        [.106*s,.128*s,.089*s,.045*s,.016*s],detail>1?10:6);
      if(detail>=2){
        const side=Math.sign(Math.cos(a*2.43))*.212;
        limb([foot,at(.489,.041,sweep*.633+side*.62),at(.615,-.087,sweep*.84+side)],
          [.049*s,.037*s,.011*s],6);
      }
    }
  }
  function grow(p, d, len, rad, depth) {
    const pts = [p], rr = [rad]; let q = p, dir = d.slice();
    for (let k = 1; k <= 4; k++) {   // kinked, slightly drooping limbs
      dir = [dir[0] + r(-0.3, 0.3), dir[1] + (depth >= 2 ? 0.05 : -0.06) + r(-0.12, 0.12), dir[2] + r(-0.3, 0.3)]; const dl = Math.hypot(...dir); dir = dir.map(v => v / dl);
      q = [q[0] + dir[0] * len / 4, q[1] + dir[1] * len / 4, q[2] + dir[2] * len / 4]; pts.push(q); rr.push(rad * (1 - k * 0.1));
    }
    // Subdivide the accessible trunks only. The original forks and the
    // ground contact stay fixed. Extra rings round off the elbows.
    const wood=[],widths=[];
    for(let j=0;j<pts.length;j++){
      if(j&&depth>0&&detail>=2){
        const a=pts[j-1],b=pts[j],back=pts[Math.max(j-2,0)],next=pts[Math.min(j+1,pts.length-1)];
        const avg=k=>(9*(a[k]+b[k])-back[k]-next[k])/16;
        wood.push([avg(0),avg(1),avg(2)]);
        widths.push((rr[j-1]+rr[j])*.5);
      }
      const v=pts[j];
      wood.push(depth===2&&j===0&&!planter?[v[0],base-.12*s,v[2]]:v);
      widths.push(rr[j]*(depth===0?1-.19*j:depth===1?1-.122*j:j===0?1.27:1));
    }
    const sides=depth===0?L.sides[2]:depth===1?L.sides[1]+(detail>=2?2:0):L.sides[0]+(detail>=2?6:0);
    limb(wood,widths,sides,depth===0);
    if(depth===2&&flares.length)buttress(wood);
    if (depth === 0) { tips.push(q); return; }
    const n = depth === 2 ? 4 : 2 + (R() < 0.5 ? 1 : 0), a0 = r(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU + r(-0.35, 0.35), spread = depth === 2 ? r(0.7, 0.95) : r(0.45, 0.8);
      const nd = [dir[0] * (1 - spread) + Math.cos(a) * spread, dir[1] * (1 - spread) * 0.6 + (depth === 2 ? 0.28 : 0.12), dir[2] * (1 - spread) + Math.sin(a) * spread];
      grow(q, nd, len * r(0.65, 0.85), rad * 0.6, depth - 1);
    }
    if (depth === 1) tips.push(q);
  }
  grow([x, base, z], [r(-0.12, 0.12), 1, r(-0.12, 0.12)], 1.7 * s, 0.26 * s, 2);
  // blossom: not one solid cloud per branch but a loose spray of small clusters riding out along each tip,
  // drooping at the ends, with gaps you can see sky and twigs through. Shaded darker toward the heart of the
  // canopy and paler on top, a few near-white and a few deep pink, glowing faintly as if lit through.
  let cx = 0, cy = 0, cz = 0; for (const t of tips) { cx += t[0]; cy += t[1]; cz += t[2]; }
  cx /= tips.length; cy /= tips.length; cz /= tips.length;
  let top = -1e9, bot = 1e9; for (const t of tips) { top = Math.max(top, t[1]); bot = Math.min(bot, t[1]); }
  for (const t of tips) {
    let ox = t[0] - x, oy = 0.35, oz = t[2] - z; const oL = Math.hypot(ox, oy, oz) || 1; ox /= oL; oy /= oL; oz /= oL;   // outward from the trunk, a little upward
    for (let i = 0; i < L.cl; i++) {
      const u = R(), reach = (0.15 + 0.85 * u) * 0.646 * s, a = r(0, TAU), rr = r(.119,.427) * s * (.53 + .51 * u);
      const px = t[0] + ox * reach + Math.cos(a) * rr, pz = t[2] + oz * reach + Math.sin(a) * rr;
      const py = t[1] + oy * reach + r(-.14,.25) * s - u * u * .343 * s;                     // the far ends droop under their own weight
      const inner = Math.min(1, Math.hypot(px - cx, pz - cz) / (1.9 * s)), hk = (py - bot) / Math.max(0.5, top - bot + 0.8);
      const sh = 0.62 + 0.28 * inner + 0.2 * hk, tint = R();
      const c = tint < 0.14 ? [1.0 * sh, 0.8 * sh, 0.88 * sh] : tint > 0.9 ? [0.84 * sh, 0.34 * sh, 0.5 * sh] : [blossom[0] * sh, blossom[1] * sh, blossom[2] * sh];
      const sz = r(0.2, 0.36) * s * (1.05 - 0.35 * u) * L.clK;
      // A branch carries each spray right to its base. Use the two original
      // cluster rolls for the bend so this tree never shifts later props.
      const twist=r(0,TAU),bend=r(.044,.137)*s;
      const joint=[t[0]+.52*(px-t[0])+Math.cos(twist)*bend,(t[1]+py)*.5+.047*s,
        t[2]+.52*(pz-t[2])+Math.sin(twist)*bend];
      g.tube([t,joint,[px,py,pz]],[.016*s,.009*s,.0041*s],bark,0,12,3,false);
      for(let k=0;k<L.cards;k++){
        const ux=r(-1,1),uy=r(-.7,.9),uz=r(-1,1);
        const nx=(px-t[0])*.386+ux,ny=uy+.094,nz=(pz-t[2])*.386+uz;
        const l=Math.hypot(nx,ny,nz)||1,distance=0.31+(1-0.31)*k/(L.cards-1);
        const from=distance<.5?t:joint,to=distance<.5?joint:[px,py,pz],q=distance<.5?distance*2:distance*2-1;
        const root=[from[0]+(to[0]-from[0])*q,from[1]+(to[1]-from[1])*q,from[2]+(to[2]-from[2])*q];
        if(detail>=2&&k>=L.cards-2){
          // A short lateral shoot on the otherwise thin outer tip.
          WORLD.blossoms.push(...root,nz/l,-ny/l,-nx/l,sz*1.24,c[0],c[1],c[2],.645+.67*inner,(i+k)%4);
        }
        WORLD.blossoms.push(...root,nx/l,ny/l,nz/l,sz*r(.95,1.45)*L.cardK*1.142,c[0],c[1],c[2],.75+.75*inner,(R()*4)|0);
      }
    }
  }
  if (detail >= 2) {   // the soft pink haze and the drifting petals: the trees you can stand under
    WORLD.halos.push({ p: [cx, cy + 0.4, cz], s: 4.2 * s, c: [0.22, 0.07, 0.12] });
    WORLD.petals.push([cx, cy, cz, 2.6 * s]);
  }
  if (solidTree) {
    WORLD.circles.push({ x, z, r: 0.34 * s, h: 5, surface:'wood' });
    if (planter) WORLD.circles.push({ x, z, r: 1.45, h: 0.86 });
  }
}
// a plain (non-blossom) tree: the folded-leaf model stands here (r3.js loadMeshyTrees draws WORLD.treeSpots in one
// batch). s is the old procedural tree's scale (about 4.4 m tall at 1). The spot rolls its own dice from its position,
// so the city's shared random sequence is untouched. solidTree: a trunk you can't walk through (the yards, not the woods).
function propTreeSpot(x, z, s = 1, solidTree = false) {
  let seed = ((Math.floor(x * 131.7) * 73856093) ^ (Math.floor(z * 97.3) * 19349663)) >>> 0 || 1;
  const CR = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const h = 4.4 * s * (0.9 + CR() * 0.25);
  const spot = { x, z, h, ry: CR() * TAU, tint: 0.72 + CR() * 0.36 };
  WORLD.treeSpots.push(spot);
  if (solidTree) WORLD.circles.push({ x, z, r: 0.065 * h, h: 4, surface:'wood' });
  return spot;
}
/* ---------- Meshy props: bushes, hedges and stone lanterns ----------
   Textured Meshy models (models/prop_<kind>.glb from tools/meshy_prop.py) that r3.js loadMeshyProps draws from
   WORLD.propSpots, one batch per model, culled one by one. h is the height in metres, len (hedges) the length along the
   row (local x), tint a shade lighter or darker. Their variety comes from pHash, never from the city's dice, so the rest of
   the random layout is unchanged. */
const pHash = (x, z, k = 0) => {
  let h = (Math.floor(x * 73.1) * 73856093) ^ (Math.floor(z * 37.7) * 19349663) ^ Math.imul(k + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296;
};
function propSpot(kind, x, z, ry, h, len = 0, tint = 1, y = 0) { WORLD.propSpots.push({ kind, x, z, ry, h, len, tint, y }); }
// one garden bush: a clipped boxwood dome, a loose leafy shrub, a pink satsuki azalea or a blue mophead hydrangea
const BUSH_KINDS = [['boxwood', 0.85, 1.15], ['shrub', 1.0, 1.35], ['azalea', 0.6, 0.85], ['hydrangea', 0.85, 1.1]];   // kind, min/max height
function propBush(x, z, s = 1, k = 0, flowers = 0.5) {
  const u = pHash(x, z, k), v = pHash(x, z, k + 7), w = pHash(x, z, k + 13);
  // flowers: the chance it is one of the flowering kinds
  const fl = u < flowers, set = fl ? BUSH_KINDS.slice(2) : BUSH_KINDS.slice(0, 2);
  const [kind, h0, h1] = set[Math.floor(v * set.length) % set.length];
  propSpot(kind, x, z, w * TAU, (h0 + (h1 - h0) * pHash(x, z, k + 21)) * s, 0, 0.82 + pHash(x, z, k + 29) * 0.3);
}
// a clipped hedge, its length along yaw ry, with the odd flowering bush tucked in front of it
function propHedge(x, z, ry, len, h, k = 0) {
  propSpot('hedge', x, z, ry + (pHash(x, z, k) < 0.5 ? Math.PI : 0), h, len, 0.85 + pHash(x, z, k + 3) * 0.25);
}
// stone lantern (toro): a weathered Meshy ishi-doro whose paper fire box glows. kasuga: the tall path lantern;
// yukimi: the low, wide-roofed snow-viewing lantern by the water. ry turns its lit face.
const TORO = { kasuga: { h: 2.05, lamp: 0.68, r: 0.36 }, yukimi: { h: 1.15, lamp: 0.55, r: 0.6 } };
function propToro(g, x, z, lit = true, kind = 'kasuga', ry = 0) {
  const T = TORO[kind];
  propSpot(kind, x, z, ry, T.h * (0.97 + pHash(x, z, 5) * 0.06), 0, 1);
  WORLD.circles.push({ x, z, r: T.r, h: T.h * 0.9 });
  const ly = T.h * T.lamp;
  if (lit) {
    WORLD.lights.push({ p: [x, ly, z], r: 5.9, c: [1.21, 0.63, 0.27], shop: true });
    WORLD.halos.push({ p: [x, ly, z], s: 1.45, bias: 0, c: [0.32, 0.14, 0.043] });
  }
}
// Votive paper lamps along the garden approach, under the shrine and manor eaves.
const lanternCord = [0.017, 0.012, 0.009];
const lampLacquer = [0.052, 0.015, 0.009], tasselSilk = [0.48, 0.032, 0.012];
const amberPaper = [1, 0.218, 0.037], rosePaper = [1, 0.065, 0.128];
// Rolled shoulders and straight sides. Material 30 reads the fourth profile value
// (nqm.x) as height on the shade, so the bamboo ribs always meet the collars.
const lanternShade = [
  [0.126, -0.34], [0.17, -0.326], [0.216, -0.296], [0.25, -0.253],
  [0.269, -0.198], [0.282, -0.123], [0.288, 0], [0.282, 0.123],
  [0.269, 0.198], [0.25, 0.253], [0.216, 0.296], [0.17, 0.326], [0.126, 0.34],
].map(([r, h]) => [r, h, null, h / 0.68 + 0.5]);
const lampBrass = [0.5, 0.22, 0.065];
const lanternCollar = [
  [0.113, -0.041], [0.144, -0.029], [0.144, -0.017, lampBrass, 0.66],
  [0.137, -0.013], [0.137, 0.012], [0.153, 0.018, lampBrass, 0.72], [0.154, 0.03],
];
function propChochin(g, x, y, z, top, plum = false) {
  const m = PM.a;
  g.lathe(pT(m, x, y, z), lanternShade, plum ? rosePaper : amberPaper, 0, 30, 24, false);
  for (const end of [-1, 1])
    g.lathe(pT(m, x, y + end * 0.36, z, 0, end > 0 ? Math.PI : 0),
      lanternCollar, lampLacquer, 0, 4, 18, true, true);
  // A bail over the top cap, with its short tie fastened to the cable.
  const apex = y + 0.487;
  g.tube([[x - 0.096, y + 0.39, z], [x - 0.08, y + 0.45, z], [x, apex, z],
    [x + 0.08, y + 0.45, z], [x + 0.096, y + 0.39, z]], [0.008, 0.008, 0.008, 0.008, 0.008], lampBrass, 0.28, 4);
  g.tube([[x, top, z], [x, apex, z]], [0.011, 0.009], lanternCord);
  // Knotted tassel with a gilt binding and separate, uneven ends.
  g.lathe(pT(m, x, y, z),
    [[0.024, -0.516], [0.022, -0.49, lampBrass, 0.8], [0.034, -0.465],
      [0.021, -0.44], [0.009, -0.433], [0.009, -0.398]], tasselSilk, 0.48, 0, 10, false);
  for (let j = -2; j <= 2; j++) {
    const tail = [x + j * 0.018 + 0.012, y - 0.652 - pHash(x, z, j + 2) * 0.036, z + j * 0.008];
    g.tube([[x + j * 0.007, y - 0.503, z], tail], [0.011, 0.006], tasselSilk, 0.3 + pHash(x, z, j + 7) * 0.38, 0, 4, false);
  }
  WORLD.halos.push({ p: [x, y, z], s: 2.18, bias: 0, c: plum ? [0.27, 0.035, 0.04] : [0.28, 0.099, 0.023] });
}
// torii gate across the avenue: two red pillars, black-capped curved top beam, tie beam, name plaque
function propTorii(g, x, z, span = 8.4) {
  const red = [0.5, 0.05, 0.035], blk = [0.03, 0.03, 0.035], h = span / 2;
  for (const sx of [-h, h]) {
    g.lathe(pT(PM.a, x + sx, 0, z), [[0.42, 0, blk], [0.42, 0.55, blk], [0.42, 0.55], [0.3, 0.6], [0.26, 6.0]], red, 0, 11, 16, false, false);
    WORLD.circles.push({ x: x + sx, z, r: 0.42, h: 6.5 });
  }
  g.rbox(pT(PM.a, x, 5.15, z), span + 1.6, 0.34, 0.34, 0.05, red, 0, 11, 1);                                  // nuki
  g.rbox(pT(PM.a, x, 6.05, z), span + 1.2, 0.36, 0.46, 0.05, red, 0, 11, 1);                                   // shimaki
  for (const sx of [-1, 1]) g.rbox(pT(PM.a, x + sx * (h + 1.1), 6.42, z, 0, 0, -sx * 0.12), 2.6, 0.32, 0.7, 0.06, blk, 0, 11, 1);   // upswept ends
  g.rbox(pT(PM.a, x, 6.36, z), span - 0.6, 0.3, 0.7, 0.06, blk, 0, 11, 1);                                      // kasagi
  g.rbox(pT(PM.a, x, 5.6, z), 0.9, 0.9, 0.16, 0.04, blk, 0, 11, 1);                                             // plaque
  g.rbox(pT(PM.a, x, 5.6, z), 0.76, 0.76, 0.18, 0.02, [1, 0.55, 0.72], 1.4, 0, 1);
}
// small shrine on a raised deck: two steps, vermilion posts, sweeping roof, hanging lanterns
function propShrine(g, x, z, solid) {
  const red = [0.5, 0.05, 0.035], wood = [0.2, 0.12, 0.07], roof = [0.07, 0.08, 0.08];
  g.rbox(pT(PM.a, x, 0.3, z), 8, 0.6, 6, 0.04, wood, 0, 13, 1); solid(x - 4, x + 4, 0, 0.6, z - 3, z + 3);
  g.rbox(pT(PM.a, x, 0.15, z - 3.4), 4, 0.3, 0.8, 0.03, [0.26, 0.25, 0.24], 0, 16, 1); solid(x - 2, x + 2, 0, 0.3, z - 3.8, z - 3);
  for (const sx of [-3.5, 3.5]) for (const sz of [-2.5, 2.5]) { g.lathe(pT(PM.a, x + sx, 0.6, z + sz), [[0.2, 0], [0.18, 3.3]], red, 0, 11, 12, false, false); WORLD.circles.push({ x: x + sx, z: z + sz, r: 0.22, h: 4 }); }
  g.rbox(pT(PM.a, x, 2.6, z + 2.4), 7, 2.0, 0.2, 0.03, [0.12, 0.07, 0.05], 0, 13, 1);                           // back wall
  g.rbox(pT(PM.a, x, 1.4, z + 2.25), 2.2, 1.2, 0.06, 0.02, [1, 0.62, 0.4], 0.9, 0, 1);                          // glowing screen
  solid(x - 3.5, x + 3.5, 0.6, 3.6, z + 2.3, z + 2.5);
  g.rbox(pT(PM.a, x, 3.9, z), 8.6, 0.2, 6.6, 0.05, red, 0, 11, 1);
  g.extrude(pT(PM.a, x, 4.0, z, Math.PI / 2), [[-4.3, 0], [4.3, 0], [4.6, 0.25], [2.5, 1.1], [0.35, 1.9], [-0.35, 1.9], [-2.5, 1.1], [-4.6, 0.25]], 10.2, roof, 0, 8);
  g.rbox(pT(PM.a, x, 5.95, z), 10.6, 0.22, 0.5, 0.06, roof, 0, 8, 1);                                          // ridge
  for (const sx of [-2.8, -0.9, 0.9, 2.8]) propChochin(g, x + sx, 3.05, z - 3.2, 3.8, true);
  for (const sx of [-0.9, 0.9]) WORLD.lights.push({ p: [x + sx, 3.05, z - 3.2], r: 6, c: [1.15, 0.32, 0.19], shop: true });
}
function propSteppingStone(g, R, x, z) {
  gardenTread(g,x,z,R()*6,R()*99);
  // Traversable stone treads, using the same step allowance as the bridge.
  WORLD.boxes.push({x0:x-.36,x1:x+.36,z0:z-.32,z1:z+.32,y0:0,y1:.2,walkable:true});
}
// flat stone path along a polyline (flagstones with gaps)
function propPath(g, R, pts, w, y = 0.018) {
  gardenPaving(g,R,pts,w,y);
}
function inPond(x, z) { return waterAt(x, z) > 0; }   // any water you wade through (see hazards.js)
function inKoiPond(x,z) {
  return z>183 && z<201 && x>-23 && x<1 && sakuraInside(SAKURA_POOL,x,z);
}

/* ---------- suburban house on its lot. face: '+z' / '-z' (the street side). Some are boarded up, some burnt out ---------- */
const SIDING = [[0.3, 0.28, 0.24], [0.22, 0.26, 0.28], [0.3, 0.24, 0.2], [0.26, 0.26, 0.24], [0.2, 0.24, 0.2], [0.32, 0.3, 0.27]];
// Narrow lots. Buildings use their own windows instead of projecting the
// downtown tower shader across the porch. Position hashes preserve lot rolls.
function houseJoinery(box,x,z,w,d,h,trim,burnt,boarded,garage) {
  const dark=[.045,.049,.051], steel=[.137,.152,.155], glass=[.055,.117,.137];
  const white=[.436,.416,.367], wood=[.182,.122,.085], face=d/2-1;
  const c=burnt?dark:pHash(x,z,13)<.5?[.043,.118,.115]:wood;
  const front=(a,y,b,width,height,depth,col,mat=13,e=0)=>
    box(a,y,face+b,width,height,depth,col,e,mat);
  for(const side of [-1,1]){
    // Fascia, porch shoes and properly supported handrails.
    front(side*1.4,.86,1.6,.215,.34,.212,c);
    front(side*1.4,2.905,1.6,.234,.177,.294,c);
    front(side*1.508,1.32,.872,.211,.098,1.748,c);
    front(side*1.509,1.008,.429,.076,.611,.077,c);
    front(side*.315,1.634,.066,.059,1.642,.052,c);

    front(side*1.509,1.008,.901,.059,.611,.064,c);
    // Narrow downpipe shoe and reveal at the corner of the lot.
    front(side*(w/2-.134),.432,.091,.188,.174,.202,steel,4);
    front(side*(w/2-.134),h-.295,.079,.167,.189,.187,steel,4);
    if(!burnt){
      for(const floor of h>4?[1.685,4.387]:[1.685]){
        const a=side*(w/2-1.382),lit=pHash(x,side*z,floor*103)<.22&&!boarded;
        front(a,floor,.042,1.73,1.558,.114,c);
        front(a,floor,.105,1.495,1.317,.038,lit?[.81,.44,.172]:glass,10,lit?.378:0);
        front(a,floor,.143,.063,1.352,.055,trim);
        front(a,floor+.24,.144,1.534,.061,.059,trim);
        front(a,floor-.809,.146,1.862,.123,.287,white,16);
        if(lit || pHash(z,x*side,floor*75)<.39)
          for(let i=0;i<4;i++)front(a,floor+.558-i*.109,.155,1.507,.063,.037,steel,4);
        if(boarded&&floor<2)for(let k=0;k<3;k++)
          front(a,1.227+k*.391,.222,1.815,.174,.064,wood);
        // Side sash in a deep surround under the gable, clear of garage doors.
        if(garage===side&&floor<2)continue;
        box(side*(w/2+.036),floor,-1,.091,1.415,2.14,c,0,13);
        box(side*(w/2+.097),floor,-1,.041,1.27,1.96,glass,0,10);
        box(side*(w/2+.134),floor,-1,.058,1.273,.096,trim,0,13);
        box(side*(w/2+.141),floor-.707,-1,.272,.12,2.16,white,0,16);
      }
      if(side===1 && h>4)box(0,3.095,-1,w+.103,.193,d+.107,c,0,13);
    }
  }
  if(!burnt){
    front(0,h-.083,.24,w+.591,.161,.521,c);
    front(0,3.129,2.16,3.565,.167,.147,c);
    front(0,2.032,.061,.56,.708,.046,glass,10);
    front(0,2.05,.094,.059,.71,.048,c);
    front(0,2.054,.095,.586,.054,.048,c);
    front(0,1.076,.058,.531,.439,.033,c);
    front(.866,2.1,.077,.245,.437,.108,steel,4);
    for(const y of [1.927,2.279])front(.866,y,.159,.27,.066,.244,dark,4);
    // Drain shoe joins the gutter on the overhang.
    for(const side of [-1,1])front(side*(w/2-.14),h-.218,.176,.118,.153,.295,steel,4);
  } else {
    // Charred studs and plywood keep the old roofline recognisable.
    for(const a of [-2.46,2.46]){
      front(a,1.658,.054,1.518,1.38,.114,dark);
      for(const y of [1.21,1.729,2.06])front(a,y,.153,1.749,.184,.079,wood);
    }
  }
  if(garage){
    const a=garage*(w/2+1.9);
    box(a,2.86,2.473,3.74,.201,.42,steel,0,4);
    for(let i=1;i<7;i++)box(a,.34*i,2.55,3.02,.034,.04,dark,0,4);
    for(let i=-1;i<=1;i++)box(a+.825*i,1.89,2.558,.691,.196,.04,glass,0,10);
    for(const s of [-1,1])box(a+s*1.548,1.23,2.545,.133,2.46,.137,c,0,13);
    box(a,.618,2.616,.43,.056,.123,steel,0,4);
  }
  // Bridge the two old step heights, and run a jointed path to the gate.
  front(0,.34,1.733,1.673,.243,.463,[.26,.249,.228],16);
  const reach=Math.abs(z-(z<129?116:142))-face-1.83;
  for(let i=0;i<4;i++){
    const length=(reach-2.379)*.25;
    front(0,.033,2.379+(i+.5)*length,1.345,.061,length-.017,[.212,.206,.18],16);
  }
  for(const s of [-1,1]){
    front(s*.969,.536,4.4,.153,1.072,.137,c);
    front(s*.969,1.083,4.4,.187,.081,.168,trim);
  }
}

// Closed lots have two unbroken rails, inset pickets, an occasional
// replacement slat and weathered end grain. Keep the gate at least 1.8 m.
function picketFence(g,P,x,z,v,burnt,box){
  const U=mulberry(Math.floor(pHash(x,z,87)*0x7fffffff));
  const kind=Math.floor(U()*4);
  const paint=burnt?[.061,.052,.046]:[[.44,.414,.354],[.215,.16,.114],[.199,.243,.22],[.366,.356,.303]][kind];
  const total=kind===1?12:kind===2?15:14,half=.049+U()*.033;
  const base=.848+U()*.095,arc=(U()-.298)*.161;
  for(const s of [-1,1]){
    const end=s*5.144;
    box(end,.501,v,.143,1.002,.133,paint,0,13);
    box(end,1.012,v,.165,.045,.146,paint.map(a=>a*.63),0,13);
    for(const y of [.308,.671])box(s*3.063,y,v-.031,4.136,.079,.067,paint.map(a=>a*.72),0,13);
    for(let j=0;j<total;j++){
      const t=(j+.5)/total,fx=s*(1.047+4.019*t)+(U()-.5)*.025;
      const a=half*(.911+U()*.18),snap=U()<(burnt?.416:.066);
      const tilt=(U()-.5)*(snap?.104:.032),h=base-arc*4*t*(1-t)+(U()-.5)*.038;
      const f=snap?.42+U()*.326:h,lo=Math.min(.043,f-.26)-U()*.024;
      const lift=.772+U()*.331;
      const col=!burnt&&U()<.047?[.301,.197,.104]:paint.map(a=>a*lift);
      const plank=[[-a,lo],[a,lo]];
      if(snap)plank.push([a,f-.049],[-a,f+.036]);
      else if(kind===1)plank.push([a,h-.069],[0,h],[-a,h-.069]);
      else if(kind===3)plank.push([a,h],[-a,h]);
      else plank.push([a,h-.029],[a-.024,h],[.024-a,h],[-a,h-.029]);
      g.extrude(pChild(P,fx,0,v+.024,0,0,tilt),plank,.045,col,0,13);
    }
  }
}

function propHouse(g, R, x, z, face, solid) {
  const ry = face === '+z' ? 0 : Math.PI, fz = face === '+z' ? 1 : -1;
  const burnt = R() < 0.15, two = R() < 0.55, w = 7.5 + R() * 1.5, lotDepth = 7 + R() * 1.2, h = two ? 5.8 : 3.2;
  // Keep the street facade, gate and frontage in their seeded positions.
  // Shorten the rear of the two inner rows to make a continuous fire lane.
  const row=z,inner=z===125.5||z===132.5;
  const d=inner?4.52+(lotDepth-7)*.29:lotDepth;
  z+=fz*(lotDepth-d)*.5;
  const P=pT(M4.create(),x,0,z,ry);
  const wall = burnt ? [0.05, 0.045, 0.04] : SIDING[Math.floor(R() * SIDING.length)], trim = burnt ? [0.03, 0.03, 0.03] : [0.36, 0.35, 0.33];
  const box = (lx, ly, lz, sx, sy, sz, c, e, mat, lry = 0, lrx = 0) => g.box(M4.mul(PM.c, P, M4.trs(PM.b, lx, ly, lz, lrx, lry, 0, sx, sy, sz)), c, e, mat);
  // Scuffed plaster under the fitted sash windows.
  const lap=!burnt && pHash(x,z,528)<.67;
  box(0, h / 2, -1, w, h, d, wall, 0, burnt ? 16 : lap ? 37 : 20);
  box(0, 0.25, -1, w + 0.3, 0.5, d + 0.3, [0.16, 0.16, 0.16], 0, 16);                                     // foundation
  // roof: gable across the width, or charred rafters when burnt
  let rise=0,chimney=false;
  if (!burnt) {
    const rh = 1.8 + R() * 0.8, roof = R() < 0.5 ? [0.09, 0.08, 0.08] : [0.12, 0.07, 0.06];
    g.extrude(M4.mul(PM.c, P, pT(PM.b, 0, h, -1, Math.PI / 2)), [[-d / 2 - 0.5, 0], [d / 2 + 0.5, 0], [0, rh]], w + 0.6, roof, 0, 8);
    rise=rh; chimney=R()<.6;
    if (chimney) box(w * 0.28, h + rh * 0.7, -1.5, 0.6, 1.8, 0.6, [0.18, 0.1, 0.08], 0, 9);           // chimney
  } else for (let i = 0; i < 5; i++) box(-w / 2 + 0.6 + i * (w - 1.2) / 4, h + 0.8, -1, 0.14, 0.14, d + 0.8, [0.02, 0.02, 0.02], 0, 16, 0, 0.5 * (i % 2 ? 1 : -1));
  // porch, door, steps
  box(0, 0.35, d / 2 - 0.1, 3.2, 0.7, 1.8, [0.2, 0.15, 0.1], 0, 13);
  for (const sx of [-1.4, 1.4]) box(sx, 1.85, d / 2 + 0.6, 0.14, 2.3, 0.14, trim, 0, 13);
  box(0, 3.05, d / 2 + 0.1, 3.5, 0.12, 2.2, trim, 0, 13);
  box(0, 1.55, d / 2 - 1.0 + 0.01, 1.0, 2.1, 0.08, burnt ? [0.01, 0.01, 0.01] : [0.12, 0.06, 0.04], 0, 13);
  box(0, 0.12, d / 2 + 1.1, 1.6, 0.24, 0.6, [0.2, 0.2, 0.2], 0, 16);
  // Deep door jambs, doorstep, rainwater downspouts and wall light.
  for(const side of [-1,1]){
    box(side*.55,1.48,d/2-.926,.087,2.28,.19,trim,0,13);
    box(side*(w/2-.14),h*.5,d/2-.93,.103,h,.13,[.13,.15,.16],0,4);
    box(side*1.5,1.006,d/2+.346,.09,.618,.1,trim,0,13);
  }
  box(0,2.61,d/2-.92,1.17,.104,.18,trim,0,13);
  box(.36,1.38,d/2-.859,.18,.049,.064,[.56,.44,.224],.12,4);
  box(0,h-.13,d/2-.76,w+.51,.17,.16,[.105,.11,.116],0,4);
  box(.86,2.1,d/2-.85,.18,.35,.17,[.96,.6,.32],burnt?0:.82,4);
  if(!burnt && x<0)WORLD.lights.push({p:[x+.86*fz,2.1,z+fz*(d/2-.37)],r:3.25,c:[.76,.44,.25],shop:true});
  // boarded windows on abandoned houses
  const boarded = !burnt && R() < 0.45;
  // garage with a ribbed door on some
  const parking=R()<.4, gs=R()<.5?1:-1;
  // A full garage needs 3.8 m clear. Between houses the narrow side
  // yards belong to the through route. Keep garages on the end lots.
  const gar=parking&&(Math.abs(x)<20?x*gs*fz<0:Math.abs(x)>50&&x*gs*fz>0);
  if (gar) { box(gs * (w / 2 + 1.9), 1.5, -0.5, 3.6, 3.0, 6, wall, 0, 16); box(gs * (w / 2 + 1.9), 1.2, 2.51, 3.0, 2.4, 0.06, [0.22, 0.22, 0.22], 0, 8); }
  houseJoinery(box,x,z,w,d,h,trim,burnt,boarded,gar?gs:0);
  // Ghost lots only consume the original generator's draws. The two open
  // cottages occupying those sites register their own coordinates.
  if(GEO_EMIT&&typeof STREET_DETAIL!=='undefined')
    STREET_DETAIL.homes.push({x,z:z-fz,yaw:ry,row,w,d,h,rise,chimney,burnt,boarded,garage:gar?gs:0,parking,gs,trim,lap});
  // front yard: picket fence with a gate gap, a hedge, bins, a wrecked car in the drive
  const fzl = d / 2 + 3.4;
  picketFence(g,P,x,z,fzl,burnt,box);
  if (R() < 0.7) {   // a hedge, or a few garden bushes, along the front of the house (the two rolls the old blob took)
    R(); R();
    const hp = pPt(P, -gs * 3.2, 0, d / 2 + 1.6), pick = pHash(hp[0], hp[2], 41);
    // Leave a clear patch round the burn barrel in a scorched garden.
    if (burnt) { const b=pPt(P,-gs*4.52,0,d/2+.87); propBush(b[0],b[2],.594,72,0); }
    else if (pick < 0.4) propHedge(hp[0], hp[2], ry, 3.0, 0.95 + pHash(hp[0], hp[2], 43) * 0.3, 47);
    else { const n = pick < 0.75 ? 3 : 2; for (let i = 0; i < n; i++) { const bp = pPt(P, -gs * 3.2 + (i - (n - 1) / 2) * (3.2 / n) + (pHash(hp[0], hp[2], 50 + i) - 0.5) * 0.4, 0, d / 2 + 1.6 + (pHash(hp[0], hp[2], 60 + i) - 0.5) * 0.5); propBush(bp[0], bp[2], 1, 70 + i, 0.4); } }
  }
  const wp = pPt(P, gs * (w / 2 + 1.9), 0, d / 2 + 1.5);
  if (R() < 0.35) {
    const angle=ry+(R()-.5)*.4, paint=SIDING[Math.floor(R()*SIDING.length)], variant=Math.floor(R()*3);
    // Allot the parking bay inside this plot and open the street side.
    const xp=x+gs*fz*3.53,zp=z+fz*(d/2+1.24);
    if(placeRebirth('scooter',xp,zp,angle)){
      solid(xp-.39,xp+.39,0,1.12,zp-.93,zp+.93);
      const circles=WORLD.circles.length,halos=WORLD.halos.length;
      propHoverCarProc(new Geo(),R,wp[0],wp[2],angle,paint,variant);
      WORLD.circles.length=circles;WORLD.halos.length=halos;
    }else propHoverCar(g,R,wp[0],wp[2],angle,paint,variant);
  }
  if (burnt) { const bp = pPt(P, -gs * 2.5, 0, d / 2 + 2); propBurnBarrel(g, bp[0], bp[2]); }
  // collision: house (+ garage), fence line with its gate gap
  const hx = w / 2 + 0.2, z0 = z - fz * (d / 2 + 1) , z1 = z + fz * (d / 2 - 1);
  solid(x - hx, x + hx, 0, h, Math.min(z0, z1), Math.max(z0, z1));
  if (gar) { const gx = x + gs * (w / 2 + 1.9) * (fz > 0 ? 1 : -1); const ga = z - fz * 3.5, gb = z + fz * 2.5; solid(gx - 1.8, gx + 1.8, 0, 3, Math.min(ga, gb), Math.max(ga, gb)); }
  // Three shallow rises. A complete central approach fits between the
  // balustrades even at sprint speed. Top clearance includes a standing body.
  const porch=(x0,x1,y0,y1,v0,v1,material)=>{
    const a=z1+fz*v0,b=z1+fz*v1;
    solid(x+x0,x+x1,y0,y1,Math.min(a,b),Math.max(a,b),material);
  };
  porch(-.8,.8,0,.24,1.97,2.4,'concrete');
  porch(-.835,.835,0,.462,1.8,1.97,'concrete');
  porch(-1.6,1.6,0,.7,0,1.8,'wood');
  for(const side of [-1.44,1.44])porch(side-.102,side+.102,.7,3,.05,1.704,'wood');
  porch(-1.75,1.75,2.99,3.117,0,2.2,'wood');
  const zf = z + fz * fzl;
  for (const s of [-1, 1]) { const a = x + s * 0.9, b = x + s * 5.3; solid(Math.min(a, b), Math.max(a, b), 0, 0.9, zf - 0.08, zf + 0.08); }
}

/* ---------- elevated freeway across the city/suburb seam: the only way through is the barricaded underpass ---------- */
function propHighway(g, R, z, solid) {
  const conc = [0.3, 0.3, 0.29], dark = [0.1, 0.1, 0.1];
  const B = (x, y, zz, sx, sy, sz, c, e = 0, mat = 16) => g.box(M4.trs(PM.a, x, y, zz, 0, 0, 0, sx, sy, sz), c, e, mat);
  B(0, 7.0, z, 136, 1.0, 14, conc);                                        // deck
  // Use the real underside for projectiles, the winch and line of sight.
  // This span shades the street, but isn't a 136 m wall at street level.
  WORLD.boxes.push({x0:-68,x1:68,y0:6.5,y1:7.537,z0:z-7,z1:z+7,
    surface:'concrete',walkable:true,overhead:true});
  for(const o of [-5,0,5])WORLD.boxes.push({x0:-65,x1:65,y0:5.801,y1:6.5,z0:z+o-.595,z1:z+o+.595,
    surface:'metal',overhead:true});
  for(const s of [-1,1])WORLD.boxes.push({x0:-68,x1:68,y0:7.5,y1:8.5,
    z0:z+s*6.8-.2,z1:z+s*6.8+.2,surface:'concrete',overhead:true});
  B(0,7.518,z,135.98,.038,13.24,[.064,.062,.063],0,3);
  for (const o of [-5, 0, 5]) B(0, 6.2, z + o, 136, 0.7, 0.9, dark);       // girders underneath
  for (const s of [-1, 1]) { B(0, 8.0, z + s * 6.8, 136, 1.0, 0.4, conc); B(0, 8.55, z + s * 6.8, 136, 0.1, 0.45, [0.9, 0.55, 0.1], 0.25, 0); }
  for (let x = -60; x <= 60.1; x += 16) {                                   // lamp posts on the deck, most of them dead
    B(x, 10, z - 6.4, 0.18, 4, 0.18, dark, 0, 4); B(x, 11.9, z - 5.9, 0.3, 0.12, 1.1, dark, 0, 4);
    if (R() < 0.3) { B(x, 11.8, z - 5.5, 0.25, 0.05, 0.5, [1, 0.6, 0.25], 3, 0); WORLD.halos.push({ p: [x, 11.7, z - 5.5], s: 2.5, c: [0.5, 0.25, 0.08] }); }
  }
  const neon = [[1, 0.2, 0.6], [0.2, 0.9, 1], [0.9, 1, 0.2], [1, 0.4, 0.1]];
  for (let x = -60; x <= 60.1; x += 12) {                                   // pillars: pairs under a cap beam, tagged with glowing graffiti
    if (Math.abs(x) < 7) continue;
    B(x, 6.0, z, 1.6, 0.6, 11, dark);
    for (const s of [-1, 1]) {
      B(x, 3.0, z + s * 4, 1.3, 6, 1.3, conc); solid(x - 0.65, x + 0.65, 0, 6, z + s * 4 - 0.65, z + s * 4 + 0.65);
      if (R() < 0.5) B(x, 1.4 + R(), z + s * 4 - s * 0.66, 0.67, 0.105, 0.035, neon[Math.floor(R() * 4)], 0.27, 4);
    }
  }
  // flanks: jersey barriers topped with chain-link, blocking everything but the avenue
  for (const s of [-1, 1]) {
    for (let x = 10.6; x < 64; x += 3.2) propBarrier(g, s * x, z, false);
    // Welded panels are added after layout by dressCrossings.
    for (let x = 9; x <= 64; x += 3.2) B(s * x, 2.2, z, 0.08, 2.4, 0.08, dark, 0, 4);
    solid(s > 0 ? 9 : -64, s > 0 ? 64 : -9, 0, 3.4, z - 0.4, z + 0.4);
  }
  // the barricade across the avenue leaves a gap to squeeze through
  for (const x of [-7.6, -4.4, 4.4, 7.6]) propBarrier(g, x, z + 0.5, false);
  propHoverCar(g, R, -5.5, z + 4.2, 1.3, [0.25, 0.08, 0.06], 0); solid(-8, -3, 0, 1.6, z + 2.8, z + 5.6);
  // sodium lamps bolted under the deck
  for(const o of [-3.5,3.5]){
    B(0,5.75,z+o,1.76,.12,.3,[1,.573,.261],2.82,4.1875);
    WORLD.lights.push({p:[0,5.2,z+o],r:11,c:[1.6,.75,.22],shop:true,daylight:.321});
  }
}
/* ---------- gas station: canopy over two pump islands and a kiosk ---------- */
function propGasStation(g, x, z, solid) {
  const ink=[.034,.046,.053], rubber=[.014,.016,.018], metal=[.38,.41,.4], ivory=[.72,.71,.62];
  const teal=[.023,.29,.253], mint=[.13,.94,.74], orange=[.97,.3,.039], lamp=[1,.91,.77];
  const B = (bx, by, bz, sx, sy, sz, c, e = 0, mat = 16) => g.box(M4.trs(PM.a, x + bx, by, z + bz, 0, 0, 0, sx, sy, sz), c, e, mat);
  const rounded = (a,y,d,w,h,l,r,c,mat=11) => g.rbox(pT(PM.a,x+a,y,z+d),w,h,l,r,c,0,mat,1);
  const panel = (a,y,d,w,tex,ry=Math.PI) => WORLD.signs.push({
    tex,m:M4.trs(M4.create(),x+a,y,z+d,0,ry,0,w,w/4,1),col:[1,1,1],mode:0,seed:42.65,add:false,store:'kiosk'
  });
  // Keep the forecourt below the shop's 6 cm tile surface, including the threshold.
  B(0,.025,0,16,.05,12,[.27,.27,.26],0,16.375);
  // The sole, spent arrows and splashes meet the face of the slab.
  solid(x-8,x+8,0,.05,z-6,z+6,'concrete');
  solid(x-5.55,x+5.55,4.19,4.923,z-3.55,z+3.55,'metal');
  const start=GEO_EMIT?.length;
  // Unlit soffit with inset lamps. Only the narrow lenses cast light.
  B(0,4.6,0,11,.6,7,teal,0,11);
  B(0,4.25,0,11.1,.12,7.1,ivory,0,15);
  B(0,4.88,0,11.08,.086,7.08,metal,0,4);
  for(const s of [-1,1]){
    B(0,4.363,s*3.51,11.04,.053,.034,mint,.74,0);
    B(s*5.51,4.363,0,.034,.053,7,mint,.74,0);
    B(0,4.78,s*3.51,11.04,.092,.03,orange,.18,11);
    B(s*5.51,4.78,0,.03,.092,7,orange,.18,11);
    for(const t of [-1,1]){
      const a=s*4.5,d=t*2.8;
      B(a,2.15,d,.34,4.3,.34,ivory,0,15);
      B(a,.46,d,.395,.87,.395,teal,0,11);
      B(a,.96,d,.356,.076,.356,orange,.23,11);
      B(a,4.05,d,.54,.28,.54,metal,0,4);
      solid(x+a-.2,x+a+.2,0,4.3,z+d-.2,z+d+.2);
    }
  }
  for(let i=-4;i<=4;i++) B(i*1.15,4.183,0,.018,.018,7.03,metal,0,4);
  for(const t of [-1,1]){
    const d=t*2.12;
    B(0,4.166,d,3.33,.057,.4,ink,0,4);
    for(const s of [-1,1]) B(s*.81,4.13,d,1.54,.025,.246,lamp,1.45,0);
    WORLD.lights.push({p:[x,3.29,z+d],r:7,c:[1.08,1.16,1.12],shop:true,canopy:'kiosk',daylight:.91});
  }

  for(const s of [-1,1]){
    const a=s*2;
    rounded(a,.16,0,1.2,.28,4,.09,[.27,.26,.24],16);
    for(const t of [-1,1]){
      B(a+t*.59,.225,0,.027,.072,3.83,orange,.12,11);
      B(a+t*.78,.054,0,.061,.006,4.56,[.72,.6,.3]);
      B(a,.223,t*1.992,1.02,.07,.025,orange,.12,11);
      // Low striped impact posts at either end of the island.
      g.lathe(pT(PM.a,x+a,.3,z+t*1.75),[[.108,0],[.108,.057],[.069,.058,orange],
        [.069,.375,orange],[.069,.38,ink],[.069,.464,ink],[.069,.469,orange],
        [.069,.56,orange],[.055,.586,orange]],metal,0,11,10);
    }
    for (const d of [-1,1]) {
      const number=(s>0?1:3)+(d>0?1:0), dial=shopPanel('dispenser','0'+number);
      rounded(a,.364,d,.74,.128,.54,.028,ink,15);
      rounded(a,.69,d,.624,.57,.451,.042,teal);
      rounded(a,1.235,d,.714,.652,.503,.052,ivory);
      rounded(a,1.554,d,.748,.095,.539,.027,teal);
      // Face both ends of the lane. Recess the payment slot below the meter.
      for (const t of [-1,1]){
        B(a,1.29,d+t*.254,.604,.366,.022,ink,0,15);
        panel(a,1.37,d+t*.269,.554,dial,t<0?Math.PI:0);
        B(a-s*.13,1.192,d+t*.273,.207,.047,.031,metal,0,4);
        B(a-s*.13,1.192,d+t*.291,.154,.015,.008,rubber,0,15);
        for(let i=0;i<3;i++) B(a+s*(.048+i*.078),1.194,d+t*.274,.056,.054,.024,[mint,ivory,orange][i],.37,15);
        for(let i=-1;i<=1;i++) g.box(M4.trs(PM.a,x+a+i*.049,1.013,z+d+t*.253,0,0,t*-.39,.031,.082,.013),i===t?orange:teal,.16,11);
        B(a,.805,d+t*.226,.58,.061,.012,ivory,0,11);
        B(a,.747,d+t*.226,.58,.029,.012,orange,.16,11);
        for(let j=0;j<4;j++) B(a,.498+j*.044,d+t*.227,.364,.018,.012,ink,0,15);
      }
      // Mount the hose and nozzle on the driver's side, inside the island footprint.
      const tube=(pts,r,c,mat)=>g.tube(pts.map(([u,y,v])=>[x+a-s*u,y,z+d+v]),pts.map(()=>r),c,0,mat,7);
      tube([[.34,1.43,.14],[.409,1.43,.14]],.044,metal,4);
      tube([[.398,1.43,.14],[.446,1.42,.14],[.486,1.386,.133],[.517,1.31,.12],[.55,1.03,.07],
        [.56,.62,.01],[.551,.512,-.033],[.526,.45,-.075],[.483,.419,-.11],[.448,.419,-.147],
        [.413,.445,-.19],[.39,.503,-.218],[.386,.57,-.235],[.4,.89,-.24]],.026,rubber,15);
      tube([[.396,.827,-.24],[.4,.894,-.24]],.035,metal,4);
      tube([[.4,.893,-.24],[.423,1.046,-.218]],.037,ink,15);
      tube([[.42,1.026,-.22],[.425,1.078,-.213],[.4,1.12,-.18]],.056,orange,11);
      tube([[.4,1.12,-.18],[.402,1.217,-.128],[.331,1.245,-.053]],.022,metal,4);
      tube([[.4,.92,-.24],[.362,.95,-.135],[.362,1.064,-.115],[.41,1.084,-.2]],.012,ink,15);
      B(a-s*.346,1.076,d-.128,.058,.34,.135,ink,0,15);
      for(let j=0;j<4;j++) B(a+s*.358,1.16+j*.055,d,.012,.023,.29,ink,0,15);
    }
    solid(x+a-.6,x+a+.6,0,1.6,z-2,z+2);
  }
  const fuel=shopPanel('kiosk','FUEL');
  B(0,4.59,-3.554,2.66,.7,.086,ink,0,4);
  panel(0,4.59,-3.608,2.57,fuel);
  B(-7,3.92,-5,.28,7.84,.28,metal,0,4);
  B(-7,8.15,-5,3.13,.97,.29,teal,0,11);
  for(const s of [-1,1]) panel(-7,8.15,-5+s*.153,2.98,fuel,s<0?Math.PI:0);
  if (GEO_EMIT) for (let j=start;j<GEO_EMIT.length;j++) GEO_EMIT[j].canopy='kiosk';
  // Stop short of the neighbouring house foundation at z=101.53.
  makeRoom(g,g,x,z+3.7,0,7,2.74,4,'kiosk',4242,solid);
  B(0,4.05,5.07,7.2,.14,2.94,[.25,.28,.29],0,4);
  B(0,4.15,3.61,7.18,.12,.26,ink,0,4);
}
/* ---------- arched wooden footbridge over the stream ---------- */
/* ---------- walk-in shop interiors (local frame: a along the facade, d into the room) ---------- */
function propShopInterior(L, type) {
  const { Bl, BlP, Sl, W, D, RH, R, light } = L;
  const T = SHOP_DEFS[type];
  const room=typeof registerRoom==='function'?registerRoom(L,type):null;
  function shell(index,...args){
    const geo=BlP(...args);
    if(room)markRoomPlane(geo,room.surfaces[index]);
  }
  shell(0,0,D/2,.03,W,D,.06,T.floor,0,T.fmat);
  shell(2,0,D-.03,RH/2,W,.06,RH,T.wall,0,T.wmat);
  for(const s of [-1,1])shell(s<0?3:4,s*(W/2-.03),D/2,RH/2,.06,D,RH,T.wall,0,T.wmat);
  shell(1,0,D/2,RH-.05,W,D,.1,T.ceil,0,20);
  const legacy = type === 'clinic';
  if (legacy) for (const dd of [2.2, 5.6]) Bl(0, dd, RH - 0.12, W * 0.6, 0.25, 0.04, T.glow, 1.25, 0);
  // front: real glass either side of an open doorway (you can see in from the street), mullions, a lintel above
  for (const s of [-1, 1]) {
    const bay=safetyBay(L,room,s);
    if(!bay)L.glass(s * (1.4 + W / 2) / 2, 0.06, 1.65, W / 2 - 1.4, 0.03, 3.1, T.glow);
    Bl(s * (W / 2 - 0.05), 0.06, 1.6, 0.1, 0.12, 3.2, [0.06, 0.06, 0.07], 0, 4); Bl(s * (1.4 + W / 2) / 2, 0.06, 0.08, W / 2 - 1.4, 0.14, 0.16, [0.06, 0.06, 0.07], 0, 4);
    if(!bay)Sl(s * 1.3, s * W / 2, 0, 0.12, 0, 3.2);
    if(type!=='kiosk'&&R()<.75){
      const a=s*(1.4+W/2)/2+(R()-.5),c=[[1,.2,.3],[.3,1,.5],[1,.8,.2]][Math.floor(R()*3)];
      // Hang the lightbox on the fixed frame, independent of the safety pane.
      const at=bay?s*(bay.end+W/2)*.5:a;
      Bl(at,.154,2.2,.783,.083,.282,[.045,.048,.051],0,4);
      Bl(at,.107,2.2,.721,.018,.204,c,1.46,0);
      const word={clinic:'TRIAGE',cyberdoc:'IMPLANTS',pawn:'CASH',bar:'LIVE',
        ramen:'HOT SOUP',hotel:'VACANCY',grocer:'FRESH',herbal:'TEA',conbini:'25 H',
        volt:'REPAIRS',memory:'BACKUP',lucky:'JACKPOT',cafe:'ONLINE',hardware:'TOOLS'}[type]||'OPEN';
      const text=s>0?word:['OPEN','24 H','ENTRY'][Math.abs(Math.round(a*41))%3];
      const tex=shopPanel('tube',text);
      WORLD.signs.push({tex,m:L.MS(at,.094,2.2,Math.PI,.719,.181,1).slice(),col:c.map(k=>k*2.79+.071),
        mode:0,seed:17.42,add:false,range:52});
      for(const u of [-1,1]){
        Bl(at+u*.268,.154,2.512,.017,.018,.358,[.091,.094,.098],0,4);
        Bl(at+u*.268,.11,2.67,.051,.14,.029,[.164,.172,.181],0,4);
      }
    }
  }
  Bl(0, 0.06, (3.2 + RH) / 2, W, 0.2, RH - 3.2, [0.05, 0.05, 0.06], 0, 4);
  if (legacy) light(0, D * 0.5, RH - 0.8, 10, [T.glow[0] * 1.5, T.glow[1] * 1.5, T.glow[2] * 1.5]);
  interiorKit(L, type);
  if (type === 'ramen') {
    Sl(-(W - 2) / 2, (W - 2) / 2, D - 2.85, D - 1.95, 0, 1.15);
  } else if (type === 'clinic') {
    for (const s of [-1, 1]) { const a = s * (W / 2 - 1.2);
      Bl(a, D / 2 + 0.5, 0.45, 1.0, 2.2, 0.15, [0.7, 0.72, 0.75], 0, 4); Bl(a, D / 2 + 0.5, 0.62, 0.95, 2.1, 0.18, [0.8, 0.85, 0.86], 0, 15); Sl(a - 0.5, a + 0.5, D / 2 - 0.6, D / 2 + 1.6, 0, 0.7);
      Bl(a, D / 2 + 0.5, 0.25, 0.9, 2, 0.04, [0.1, 0.1, 0.1], 0, 4); }
    Bl(0, D - 1.6, 0.1, 0.9, 0.9, 0.2, [0.2, 0.22, 0.25], 0, 4); Bl(0, D - 1.6, 2.05, 0.9, 0.9, 0.12, [0.2, 0.22, 0.25], 0, 4); Sl(-0.45, 0.45, D - 2.05, D - 1.15, 0, 2.1);
    for (const s of [-1, 1]) Bl(s * (W / 2 - 0.35), D - 1, 1.1, 0.5, 1.4, 2.2, [0.8, 0.8, 0.8], 0, 4);
  }
}
