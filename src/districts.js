/* ============================================================
   Districts: the Rail Yard (north), the Night Market (east), the
   Warrens (west) and the Sakura Gardens (south, through the torii)
   hang off Sector 7 plaza. The Docks lie past the far end of the market,
   and the Freight Line runs from the Rail Yard round to the Docks.
   The Flooded Metro joins the Warrens to the Rail Yard, and the Refinery
   joins the Suburbs to the Docks, so both sides of the city loop.
   ============================================================ */
const DISTRICTS = [
  { id: 'hub', name: 'SECTOR 7 PLAZA', x0: -40, x1: 40, z0: -40, z1: 40, env: [0, 5, 10] },
  { id: 'yard', name: 'RAIL YARD', x0: -32, x1: 32, z0: -138, z1: -74, env: [0, 5, -104] },
  { id: 'market', name: 'NIGHT MARKET', x0: 74, x1: 138, z0: -32, z1: 32, env: [106, 5, 0] },
  { id: 'warrens', name: 'THE WARRENS', x0: -138, x1: -74, z0: -32, z1: 32, env: [-84, 5, 0] },
  { id: 'garden', name: 'SAKURA GARDENS', x0: -32, x1: 32, z0: 164, z1: 228, env: [0, 5, 190] },
  { id: 'suburbs', name: 'THE SUBURBS', x0: -60, x1: 60, z0: 74, z1: 162, env: [0, 5, 125] },
  { id: 'docks', name: 'THE DOCKS', x0: 164, x1: 251, z0: -48, z1: 40, env: [196, 5, -4] },
  { id: 'freight', name: 'FREIGHT LINE', x0: 32, x1: 206, z0: -108, z1: -48, env: [118, 5, -100] },
  { id: 'metro', name: 'FLOODED METRO', x0: -136, x1: -34, z0: -136, z1: -36, env: [-113, 2.5, -96] },   // with the underpass from the Warrens and the tunnel from the yard
  { id: 'refinery', name: 'THE REFINERY', x0: 60, x1: 228, z0: 42, z1: 150, env: [168, 5, 116] },       // with the access road from the Suburbs and the gate from the Docks
  { id: 'station', name: 'CENTRAL STATION', x0: -60, x1: 60, z0: -215, z1: -138, env: [0, 4, -142] },
  { id: 'nexus', name: 'NEXUS BIOMEDICAL COMPLEX', x0: -139, x1: -62, z0: 58, z1: 151, env: [-104, 3, 99] },
];
function districtAt(x, z) {
  if (z > 32 && z <= 58 && x > -98 && x < -84) return DISTRICTS[11];
  for (const d of DISTRICTS) if (x > d.x0 - 2 && x < d.x1 + 2 && z > d.z0 - 2 && z < d.z1 + 2) return d;
  // avenues belong to whichever district they lead to
  if (Math.abs(x) < 8 && z < -40) return DISTRICTS[1];
  if (Math.abs(z) < 8 && x > 138) return DISTRICTS[6];   // the cut through the market's far wall
  if (Math.abs(z) < 8 && x > 40) return DISTRICTS[2];
  if (Math.abs(z) < 8 && x < -40) return DISTRICTS[3];
  if (Math.abs(x) < 8 && z > 40) return z < 162 ? DISTRICTS[5] : DISTRICTS[4];
  return DISTRICTS[0];
}
const WORLD_BOUNDS = { x0: -140, x1: 250, z0: -216.5, z1: 226 };

// terminals and ammo caches: static base geometry (the glow is drawn per frame in world.js)
function supplyProp(g, sp) {
  const ry = sp.ry || 0, fx = Math.sin(ry), fz = Math.cos(ry);
  const m = M4.create();
  const pose = (x,y,z,w,h,d,roll) => M4.trs(m,sp.x + fx*z + fz*x,y,sp.z + fz*z - fx*x,0,ry,roll,w,h,d);
  const panel = (x,y,z,w,h,d,c,e=0,mat=4,roll=0) => g.box(pose(x,y,z,w,h,d,roll),c,e,mat);
  const shell = (x,y,z,w,h,d,r,c) => g.rbox(pose(x,y,z,1,1,1,0),w,h,d,r,c,0,4,1);
  const dark = [.031,.044,.055], steel = [.165,.205,.238], trim = [.38,.44,.47], rubber = [.022,.027,.033];
  if (sp.kind === 'terminal') {
    // Recessed monitor flanked by impact guards. The flyer bracket attaches
    // to this cap at y=2.33. One existing light provides the whole spill.
    shell(0,1.18,0,1.25,2.34,.775,.065,dark);
    shell(0,.089,0,1.35,.178,.9,.042,steel);
    shell(0,2.34,.015,1.355,.16,.895,.037,steel);
    panel(0,2.343,.47,1.13,.044,.022,NEON.cyan,.74,0);
    panel(0,1.55,.396,1.10,1.12,.05,rubber);
    panel(0,1.55,.426,.967,.939,.024,[.014,.065,.089],.27,0);
    const line = (x,y,w,h,c=NEON.cyan,roll=0) => panel(x,y,.444,w,h,.008,c,.73,0,roll);
    line(0,1.942,.847,.017);
    // Etched type on the underside of the glass, sharing the static
    // geometry batch. No new texture, extracted area lights or ad slots.
    const font = {
      A: [[0,0,0,.74,.5,1,1,.74,1,0],[0,.42,1,.42]],
      R: [[0,0,0,1,.8,1,1,.82,1,.63,.8,.48,0,.48],[.48,.48,1,0]],
      M: [[0,0,0,1,.5,.49,1,1,1,0]],
      O: [[0,.14,0,.86,.20,1,.80,1,1,.86,1,.14,.80,0,.20,0,0,.14]],
      Y: [[0,1,.5,.52,1,1],[.5,.52,.5,0]]
    };
    const stroke = (x,y,u,v) => {
      const a = Math.atan2(v-y,u-x);
      g.quad(pose((x+u)*.5,(y+v)*.5,.445,Math.hypot(u-x,v-y)+.008,.014,1,a),
             [-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0],[0,0,1],[.63,.93,1],.72);
    };
    for (const [i,letter] of Array.from('ARMORY').entries()) for (const p of font[letter]) {
      const x = -.414+i*.096;
      for (let j=2;j<p.length;j+=2)
        stroke(x+p[j-2]*.063,1.804+p[j-1]*.088,x+p[j]*.063,1.804+p[j+1]*.088);
    }
    for (let i=0;i<4;i++) line(.241+i*.05,1.847,.027,.068,i===3?NEON.amber:NEON.cyan,-.38);
    // Cartridge schematic on the left and three diagnostic rows at right.
    for (let i=0; i<3; i++) {
      const x = -.266+(i-1)*.087, y = 1.702-i*.151;
      line(x,i===1?1.462:1.441,.016,i===1?.32:.277);
      for (const s of [-1,1]) line(x+s*.014,1.589+(i===1?.049:0),.016,.071,NEON.cyan,s*.47);
      panel(.183,y,.441,.407,.057,.004,[.023,.122,.162],.48,0);
      line(.103-.033*i,y,.246-.066*i,.028,i===0?NEON.amber:NEON.cyan);
      line(.05,y-.058,.135,.009,trim);
    }
    line(0,1.178,.85,.016);
    for (const s of [-1,1]) {
      panel(s*.592,1.27,.369,.09,2.09,.14,steel);
      panel(s*.593,2.135,.444,.038,.192,.017,NEON.cyan,.54,0);
      panel(s*.598,.458,.445,.047,.418,.018,trim);
      panel(s*.57,1.31,-.375,.062,2.17,.054,steel);
    }
    // Input deck with a horizontal encoder and two banks of keys.
    shell(0,.889,.488,1.10,.125,.359,.021,steel);
    panel(0,.954,.534,.973,.013,.181,rubber);
    for (let i=0;i<6;i++) panel(-.365+i*.111,.966,.536,.086,.016,.092,i===0?NEON.amber:trim,i===0?.62:0,0);
    panel(.313,.968,.536,.198,.023,.095,NEON.cyan,.54,0);
    panel(0,.530,.392,.874,.432,.047,steel);
    for (let i=0;i<4;i++) panel(0,.403+i*.074,.42,.690,.032,.019,rubber);
    WORLD.boxes.push({ x0: sp.x-.75, x1: sp.x+.75, y0: 0, y1: 2.4, z0: sp.z-.75, z1: sp.z+.75 });
    WORLD.lights.push({ p: [sp.x+fx*1.5,2.2,sp.z+fz*1.5], r: 5.5, c: [.12,.68,.98], shop: true });
  } else {
    const amber = [.66,.288,.069];
    shell(0,.402,0,1.46,.797,.969,.058,dark);
    shell(0,.785,0,1.49,.176,.988,.038,steel);
    panel(0,.678,0,1.485,.044,.992,NEON.amber,.68,0);
    panel(0,.408,0,1.461,.347,.976,steel);
    panel(0,.858,0,1.032,.039,.751,rubber);
    // Two recessed trays. The rails, latches and carry handles remain inside
    // the original collision envelope and can be approached from either side.
    for (const s of [-1,1]) {
      panel(s*.248,.873,0,.449,.021,.688,dark);
      panel(s*.248,.886,0,.223,.012,.052,trim);
      panel(s*.617,.804,0,.093,.192,.991,amber);
      for (let i=0;i<4;i++) panel(s*(.256+i*.049),.46,s*.501,.024,.093,.018,amber,0,4,-.38*s);
      for (const face of [-1,1]) {
        panel(s*.640,.379,face*.466,.14,.717,.108,dark);
        panel(s*.639,.417,face*.523,.077,.409,.021,amber);
        panel(s*.424,.686,face*.501,.118,.254,.068,trim);
        panel(s*.424,.675,face*.538,.068,.132,.019,rubber);
        panel(s*.128,.420,face*.510,.044,.097,.053,trim);
      }
      panel(0,.385,s*.530,.288,.049,.032,rubber);
      panel(0,.79,s*.503,.482,.094,.021,rubber);
    }
    panel(.555,1.274,-.31,.045,.802,.045,steel);
    panel(.555,1.661,-.31,.095,.059,.095,rubber);
    panel(.555,1.844,-.31,.095,.042,.095,steel);
    WORLD.boxes.push({ x0: sp.x-.78, x1: sp.x+.78, y0: 0, y1: .9, z0: sp.z-.55, z1: sp.z+.55 });
  }
}

function buildDistricts(C) {
  const SOOT = [0.06, 0.06, 0.065];   // sooted concrete and steel: the Metro's and the Refinery's dark tone
  const { B, solid, building, lamp, barrier, addSign, r, R, neonPick, setG } = C;
  const quad = (x0, x1, z0, z1, y, col, mat) => C.getG().quad(null, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], col, 0, mat);
  // a contiguous row of buildings between a0..a1 along one axis. A cut [c0, c1] leaves an opening: the buildings it
  // touches are rolled as ghosts (same dice, nothing built) and rebuilt round the gap at the end (see rebuildCuts)
  const CUTS = [];
  function row(axis, a0, a1, b0, b1, face, hmin, hmax, opt, cut) {
    let a = a0;
    while (a < a1 - 0.01) {
      let w = r(11, 20); if (a1 - (a + w) < 7) w = a1 - a;
      const o = typeof opt === 'function' ? opt(w) : opt, s0 = a, s1 = a + w;
      const make = () => { if (axis === 'x') building(s0, s1, b0, b1, r(hmin, hmax), face, o); else building(b0, b1, s0, s1, r(hmin, hmax), face, o); };
      if (cut && s0 < cut.c1 && s1 > cut.c0) { C.ghost(make); CUTS.push({ axis, s0, s1, b0, b1, face, hmin, hmax, o, cut }); } else make();
      a += w;
    }
  }
  const M = M4.create();
  const rot = (x, y, z, sx, sy, sz, c, e, mat, rx, ry, rz) => C.getG().box(M4.trs(M, x, y, z, rx, ry, rz, sx, sy, sz), c, e, mat);
  // a sagging cable between two points, optionally strung with lanterns
  function cable(ax, ay, az, bx, by, bz, sag, lanterns, lc) {
    const n = 10; let px = ax, py = ay, pz = az;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = lerp(ay, by, t) - Math.sin(t * Math.PI) * sag;
      C.getG().box(M4.align(M, px, py, pz, x, y, z, 0.035, 0.035), [0.03, 0.03, 0.035], 0, 0);
      if (lanterns && i < n) { const c = lc || [1, 0.4, 0.15]; C.getG().sphere(M4.trs(M, x, y - 0.3, z, 0, 0, 0, 0.36, 0.44, 0.36), c, 2.6, 0, 8, 6); WORLD.halos.push({ p: [x, y - 0.3, z], s: 1.3, c: [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5] }); }
      px = x; py = y; pz = z;
    }
  }
  const container = (x, z, alongX, stack, base = 0) => portStack(C, x, z, alongX, stack, base);
  function flood(x, z) {
    B(x, 6, z, 0.4, 12, 0.4, [0.1, 0.1, 0.11], 0, 4);
    B(x, 12.1, z, 2.2, 0.35, 0.7, [0.1, 0.1, 0.11], 0, 4);
    B(x, 11.9, z, 2.0, 0.08, 0.5, [0.95, 0.95, 1.0], 4);
    WORLD.circles.push({ x, z, r: 0.35, h: 12 });
    WORLD.lights.push({ p: [x, 11.6, z], r: 24, c: [1.5, 1.5, 1.6], kind: 'lamp' });
    WORLD.halos.push({ p: [x, 11.85, z], s: 3.4, c: [-1, 0, 0] });
  }
  const burnBarrel = (x, z) => propBurnBarrel(C.getG(), x, z);
  const dumpster = (x, z, ry) => propDumpster(C.getG(), R, x, z, ry, solid);
  const crates = (x, z) => propCrates(C.getG(), R, x, z, solid);
  const bench = (x, z, face, len) => propBench(C.getG(), R, x, z, face, len);

  /* ---------------- RAIL YARD (north) ---------------- */
  setG('near');
  quad(-32, 32, -138, -74, 0.012, [0.07, 0.068, 0.064], 3);
  row('z', -138, -74, -58, -32, '+x', 14, 30, { industrial: true, railWall: true, mat: 8, col: [0.16, 0.15, 0.14] }, { c0: -108, c1: -92, roof: 6.2 });
  row('z', -138, -108, 32, 58, '-x', 14, 30, { industrial: true, railWall: true, mat: 8, col: [0.14, 0.15, 0.16] });
  row('z', -92, -74, 32, 58, '-x', 14, 30, { industrial: true, railWall: true, mat: 8, col: [0.14, 0.15, 0.16] });
  setG('props');
  CENTRAL.yard(C.getG(), container);
  CENTRAL.station(C.getG(), container);

  /* ---------------- NIGHT MARKET (east) ---------------- */
  setG('near');
  quad(74, 138, -32, 32, 0.014, [0.1, 0.082, 0.075], 2);
  let mk = 0; const mshop = (w) => w >= 12 ? { shop: MARKET_ORDER[mk++ % MARKET_ORDER.length] } : {};   // market frontages are all walk-in shops
  row('x', 74, 164, 32, 58, '-z', 26, 70, mshop);
  row('x', 74, 164, -58, -32, '+z', 26, 70, mshop);
  row('z', -32, -8, 138, 164, '-x', 40, 90, mshop);   // the far wall, split by the cut through to the docks
  row('z', 8, 32, 138, 164, '-x', 40, 90, mshop);
  setG('props');
  buildNightMarket(C);
  // entrance arch
  for (const az of [-6.5, 6.5]) { B(76, 3.5, az, 0.5, 7, 0.5, [0.25, 0.05, 0.05], 0, 4); WORLD.circles.push({ x: 76, z: az, r: 0.35, h: 7 }); }
  B(76, 7.2, 0, 0.6, 0.5, 14.5, [0.25, 0.05, 0.05], 0, 4);
  B(76, 8.2, 0, 0.5, 2.7, 9.8, [0.03, 0.03, 0.035], 0, 4);   // backboard: each NIGHT MARKET sign reads on its own side, not mirrored through the other
  addSign(signTexture('NIGHT MARKET', '#ff5a3c', 'font'), 75.65, 8.2, 0, -Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  addSign(signTexture('NIGHT MARKET', '#ff5a3c', 'font'), 76.35, 8.2, 0, Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  addSign(billboardTexture(4), 137.6, 22, -20, -Math.PI / 2, 16, 8, [1, 1, 1], 1, true);
  WORLD.supplies.push({ kind: 'terminal', x: 79, z: 25, ry: Math.PI / 2 + 0.3, d: 'market' }, { kind: 'cache', x: 134, z: -2, d: 'market' }, { kind: 'cache', x: 108, z: -27, d: 'market' });


  /* ---------------- THE DOCKS (far east, through the market) ---------------- */
  // a dead container port: stacks you can get lost in, two gantry cranes over the quay, a ship that never sailed
  setG('near');
  quad(138, 164, -8, 8, 0.013, [0.06, 0.058, 0.055], 3);                           // the cut through the market wall
  quad(164, 228, -48, 40, 0.012, [0.075, 0.073, 0.068], 16);                        // quay concrete
  for (const lz of [-7.5, 7.5]) quad(166, 226, lz - 0.12, lz + 0.12, 0.02, [0.42, 0.33, 0.05], 16);   // haul-lane lines
  for (let x = 170; x < 226; x += 5) quad(x, x + 2.4, -0.1, 0.1, 0.02, [0.42, 0.33, 0.05], 16);
  quad(210, 226, -48, 40, 0.015, [0.06, 0.06, 0.058], 16);                          // crane apron
  for (const rx of [211.2, 224.6]) quad(rx - 0.15, rx + 0.15, -48, 40, 0.03, [0.2, 0.19, 0.18], 4);   // crane rails
  quad(226.8, 228.4, -48, 40, 0.04, [0.45, 0.35, 0.05], 16);                        // painted quay edge
  const dind = (c) => ({ industrial: true, mat: 8, col: c });
  row('x', 164, 190, -74, -48, '+z', 13, 24, () => dind([0.13 + R() * 0.04, 0.13, 0.12]));   // split by the Freight Line coming in from the north
  row('x', 206, 244, -74, -48, '+z', 13, 24, () => dind([0.13 + R() * 0.04, 0.13, 0.12]));
  row('x', 164, 244, 40, 66, '-z', 13, 24, () => dind([0.12, 0.13, 0.14 + R() * 0.03]), { c0: 199, c1: 213 });   // the gate through to the Refinery
  // harbour: black oily water to the horizon, a quay wall, and the ship
  setG('far');
  quad(228.5, 700, -400, 400, -1.3, [0.012, 0.02, 0.024], 23);
  B(228.6, -0.62, -4, 0.8, 1.3, 88, [0.1, 0.1, 0.1], 0, 16);
  setG('props');
  buildPort(C);
  barrier(186, -5, 1); barrier(203, 4.5, 0); barrier(214, -9, 1);
  crates(209, -3); crates(184, 20); crates(173, -46);
  dumpster(165.5, -24, Math.PI / 2); dumpster(186, 38.2, 0);
  burnBarrel(188, -33); burnBarrel(205, 31); burnBarrel(220, -12);
  for (const [x, z] of [[176, -6], [196, 8], [218, -38], [218, 34]]) flood(x, z);
  lamp(168, 9.5); lamp(186, -9.5); lamp(204, 9.5);
  for (const [x, z] of [[188, -33], [205, 31], [220, -12]]) WORLD.steam.push([x, 0.1, z]);
  // entrance arch from the market side, and the port's name on the warehouse wall
  for (const az of [-7.5, 7.5]) { B(164.5, 4, az, 0.6, 8, 0.6, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: 164.5, z: az, r: 0.4, h: 8 }); }
  B(164.5, 8.2, 0, 0.7, 0.6, 15.6, [0.3, 0.2, 0.03], 0, 4);
  B(164.5, 9.4, 0, 0.45, 2.5, 9.6, [0.04, 0.04, 0.045], 0, 4);                         // sign board between the two faces
  addSign(signTexture('PORT SEVEN', '#ffb52e', 'seg'), 164.15, 9.4, 0, -Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  addSign(signTexture('THE DOCKS', '#29e7ff', 'font'), 164.85, 9.4, 0, Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  addSign(signTexture('CUSTOMS HOLD', '#ff5a3c', 'panel'), 177, 12, -47.9, 0, 12, 3, [1.3, 1.3, 1.3], 0, false);
  WORLD.supplies.push({ kind: 'terminal', x: 166.4, z: -13, ry: Math.PI / 2 + 0.4, d: 'docks' }, { kind: 'cache', x: 222, z: 38, d: 'docks' }, { kind: 'cache', x: 194.5, z: -46, d: 'docks' });


  /* ---------------- FREIGHT LINE (Rail Yard east to the Docks) ---------------- */
  // the yard's free track runs on out through the east wall, along a walled rail cut, and curves south into the port
  setG('near');
  quad(32, 206, -108, -92, 0.012, [0.065, 0.062, 0.058], 3);
  quad(190, 206, -92, -48, 0.012, [0.065, 0.062, 0.058], 3);
  row('x', 58, 216, -134, -108, '+z', 12, 22, () => ({ railWall: true, ...dind([0.12 + R() * 0.04, 0.12, 0.115]) }));
  row('x', 58, 190, -92, -66, '-z', 12, 22, () => ({ railWall: true, ...dind([0.12, 0.12 + R() * 0.03, 0.13]) }));
  row('z', -108, -74, 206, 232, '-x', 12, 22, () => ({ railWall: true, ...dind([0.13, 0.12, 0.12]) }));
  setG('props');
  function track(pts) {   // sleepers + two rails along a polyline
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ang = Math.atan2(dx, dz);
      for (let d = 0; d < L; d += 0.9) rot(ax + ux * d, 0.07, az + uz * d, 2.7, 0.12, 0.26, [0.09, 0.07, 0.06], 0, 0, 0, ang, 0);
      for (const o of [-0.72, 0.72]) C.getG().box(M4.align(M, ax - uz * o, 0.2, az + ux * o, bx - uz * o, 0.2, bz + ux * o, 0.1, 0.14), [0.25, 0.24, 0.24], 0, 4);
    }
  }
  const arc = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; arc.push([190 + Math.cos(a) * 8, -92 + Math.sin(a) * 8]); }
  track([[32, -100], [190, -100]]); track(arc); track([[198, -92], [198, -52]]);
  // buffer stop where the line ends at the docks
  B(198, 0.6, -51, 3.2, 1.2, 0.6, [0.3, 0.22, 0.04], 0, 8); B(198, 1.3, -50.7, 3, 0.2, 0.1, NEON.red, 2); solid(196.4, 199.6, 0, 1.2, -51.3, -50.7);
  CENTRAL.freight(C.getG(), container);
  crates(104, -95.5); crates(146, -105.5); barrier(88, -95, 0); barrier(178, -104, 1); barrier(195, -70, 0);
  burnBarrel(110, -95); burnBarrel(185, -95); dumpster(60, -106.2, 0);
  for (const [x, z] of [[110, -95], [185, -95], [140, -106]]) WORLD.steam.push([x, 0.1, z]);
  // signal masts along the line: red aspect, the line is closed
  for (const x of [50, 96, 142, 182]) { B(x, 3, -107, 0.25, 6, 0.25, [0.1, 0.1, 0.11], 0, 4); B(x, 5.8, -106.8, 0.6, 1.2, 0.35, [0.05, 0.05, 0.05]); B(x, 6.1, -106.6, 0.22, 0.22, 0.05, NEON.red, 4); WORLD.circles.push({ x, z: -107, r: 0.2, h: 6 }); }
  B(203, 3, -80, 0.25, 6, 0.25, [0.1, 0.1, 0.11], 0, 4); B(202.8, 6.1, -80, 0.05, 0.22, 0.22, NEON.red, 4);
  flood(84, -106); flood(134, -94); flood(192, -106); flood(204, -66);
  // gantry sign over the yard end of the cut
  for (const gz of [-107.4, -92.6]) { B(33, 4.5, gz, 0.5, 9, 0.5, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: 33, z: gz, r: 0.35, h: 9 }); }
  B(33, 9, -100, 0.6, 0.6, 15.6, [0.3, 0.2, 0.03], 0, 4); B(33, 10.3, -100, 0.4, 2.3, 9.4, [0.04, 0.04, 0.045], 0, 4);
  addSign(signTexture('PORT SEVEN', '#ffb52e', 'seg'), 32.75, 10.3, -100, -Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  addSign(signTexture('RAIL YARD 7', '#ffb52e', 'seg'), 33.25, 10.3, -100, Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  for (const gx of [190.6, 205.4]) { B(gx, 4.5, -48.6, 0.5, 9, 0.5, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: gx, z: -48.6, r: 0.35, h: 9 }); }   // where the line meets the port
  B(198, 9, -48.6, 15.4, 0.6, 0.6, [0.3, 0.2, 0.03], 0, 4); B(198, 10.3, -48.6, 9.4, 2.3, 0.4, [0.04, 0.04, 0.045], 0, 4);
  addSign(signTexture('FREIGHT LINE', '#29e7ff', 'font'), 198, 10.3, -48.35, 0, 9, 2.25, [1.3, 1.3, 1.3], 0, true);
  addSign(signTexture('PORT SEVEN', '#ffb52e', 'seg'), 198, 10.3, -48.85, Math.PI, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
  WORLD.supplies.push({ kind: 'cache', x: 120, z: -106.2, d: 'freight' });

  /* ---------------- THE WARRENS (west) ---------------- */
  setG('near');
  quad(-138, -74, -32, 32, 0.013, [0.04, 0.04, 0.05], 3);
  const brick = { tenement: true, mat: 9, col: [0.16, 0.09, 0.07] }, brick2 = { tenement: true, mat: 9, col: [0.12, 0.1, 0.09] };
  row('x', -164, -74, 32, 58, '-z', 18, 36, brick, {c0:-98,c1:-84});   // south to Nexus
  row('x', -164, -74, -58, -32, '+z', 18, 36, brick2, { c0: -98, c1: -84, roof: 5.4 });   // the Metro underpass
  row('z', -32, 32, -164, -138, '+x', 22, 40, brick);
  // Consume the original eight rolls off-scene to keep later plots stable.
  C.ghost(() => {
    for (const [x0, x1] of [[-132, -116], [-110, -94]]) for (const s of [-1, 1]) {
      const zi = s * 6, zm = s * 16.5, zo = s * 27;
      building(x0, x1, Math.min(zi, zm), Math.max(zi, zm), r(16, 30), s > 0 ? '-z' : '+z', s > 0 ? brick : brick2);
      building(x0, x1, Math.min(zm, zo), Math.max(zm, zo), r(16, 30), s > 0 ? '+z' : '-z', s > 0 ? brick2 : brick);
    }
  });
  buildWarrens(C);
  setG('props');
  dumpster(-119, -3.4, 0); dumpster(-102, 3.6, 0); dumpster(-135.5, 14, Math.PI / 2); dumpster(-113, -22, Math.PI / 2); dumpster(-82, 29.3, 0); dumpster(-127, 29.4, 0);
  crates(-101, -29.6); crates(-136, -20); crates(-114.5, 8.4);
  burnBarrel(-86, -8); burnBarrel(-113, -29); burnBarrel(-136.5, 6);
  for (const [x, z] of [[-116, 0], [-94, -30], [-138, 18], [-104, 29], [-121, -29]]) WORLD.steam.push([x, 0.1, z]);
  for (const x of [-128, -120, -106, -98]) for (const s of [-1,1])
    cable(x,11,27*s,x-1,10,32*s,.8,false);
  lamp(-80,-20); lamp(-87,22);
  bench(-78.4,-13,'-x'); bench(-86.9,9.3,'+x',1.6);
  WORLD.supplies.push({ kind: 'terminal', x: -79, z: 26, ry: Math.PI / 2 + 0.6, d: 'warrens' }, { kind: 'cache', x: -135, z: -29, d: 'warrens' }, { kind: 'cache', x: -113, z: 29.4, d: 'warrens' });


  /* ---------------- THE SUBURBS (south of the plaza) ---------------- */
  // dead suburbia between the towers and the gardens: a strip of low shops, then houses on two cross streets
  setG('near');
  row('z', 89, 101, -24, -8, '+x', 7, 11, (w) => w >= 12 ? { shop: 'hardware' } : {});                                           // two-storey shops on one side, a gas station on the other
  setG('sub');
  const SG = C.getG();
  quad(-64, 64, 100, 163, 0.012, [0.06, 0.08, 0.045], 19);                          // overgrown lawns
  quad(-64, 64, 74, 100, 0.012, [0.07, 0.07, 0.07], 3); quad(-64, -24, 74, 100, 0.013, [0.06, 0.08, 0.045], 19); quad(24, 64, 74, 100, 0.013, [0.06, 0.08, 0.045], 19);
  quad(-6, 6, 100, 163, 0.016, [0.05, 0.05, 0.055], 3);                             // the avenue runs on to the gardens
  for (const sz of [116, 142]) {                                                     // cross streets + sidewalks
    quad(-62, 62, sz - 5, sz + 5, 0.017, [0.05, 0.05, 0.055], 3);
    for (const o of [-6.2, 6.2]) quad(-62, 62, sz + o - 1.2, sz + o + 1.2, 0.03, [0.2, 0.2, 0.2], 16);
  }
  for (const o of [-7.2, 7.2]) quad(o - 1.2, o + 1.2, 100, 163, 0.03, [0.2, 0.2, 0.2], 16);
  // houses: [row z, facing]; lots every 11 m either side of the avenue
  for (const [hz, face] of [[106.5, '+z'], [125.5, '-z'], [132.5, '+z'], [151.5, '-z']])
    for (const hx of [-51, -40, -29, -18, 18, 29, 40, 51]) {
      const x=hx+(R()-.5)*1.2;
      if ((hx===-40&&hz===106.5)||(hx===29&&hz===132.5)) {
        C.ghost(g=>propHouse(g,R,x,hz,face,solid));
        openCottage(SG,x,hz-1,solid,hx>0);
      } else propHouse(SG,R,x,hz,face,solid);
    }
  for (const [x, z] of [[-10, 104], [10, 128], [-10, 148], [10, 104]]) lamp(x, z);
  // The old +/-9 m offsets landed in the middle of the residential rows.
  // Reserve grass beds on the avenue, side verges and north lawn. Check the
  // entire crown against real footprints (including garages, eaves and open
  // cottages). Moving the original draws keeps the following district seed.
  const beds = [], planted = [];
  for (const side of [-1,1]) {
    for (const tz of [105,111,124,129,134,150,154]) beds.push([side*10.6,tz,.59]);
    for (const tz of [100,106,125,132,151]) beds.push([side*60,tz,.83]);
    for (const tx of [31,39,48,55]) beds.push([side*tx,95.8,1.05]);
  }
  const buildings = WORLD.boxes.filter(b => (b.y0||0)<4 && b.y1>1.2 && b.z1>88 && b.z0<160);
  const fitsBed = (x,z,r) => !buildings.some(b =>
    x+r+.46>b.x0 && x-r-.46<b.x1 && z+r+.65>b.z0 && z-r-.65<b.z1) &&
    !planted.some(([a,d,s]) => Math.hypot(x-a,z-d)<r+s+.2) &&
    ![[-10,104],[10,128],[-10,148],[10,104],[8.5,108]].some(([a,d])=>Math.hypot(x-a,z-d)<r+.6);
  for (let i = 0; i < 14; i++) {
    const x = (R()<.5?-1:1)*(9.5+R()*50), z = 118+(R()<.5?0:26)+(R()-.5)*4;
    if (Math.abs(x)<=12) continue;
    const tz=z+(R()<.5?-9:9), sc=.8+R()*.3, cherry=R()<.3;
    const cost = ([a,d]) => (a-x)**2+(d-tz)**2;
    const reach = scale => (cherry ? 4.7 : 2.12)*Math.min(sc,scale);
    const bed = beds.sort((a,b)=>cost(a)-cost(b)).find(([a,d,s])=>fitsBed(a,d,reach(s)));
    if (!bed) {
      if (cherry) C.ghost(g=>propSakura(g,R,x,tz,sc,false,null,1,true));
      continue;
    }
    const [a,d,limit]=bed, size=Math.min(sc,limit);
    planted.push([a,d,reach(size)]);
    if (cherry) propSakura(SG,R,a,d,size,false,null,1,true);
    else propTreeSpot(a,d,size,true);
  }
  // the edges: dark woods you can't enter
  for (let fz = 78; fz < 168; fz += 8) for (const sgn of [-1, 1]) for (let k = 0; k < 4; k++) {
    const x = sgn * (66 + k * 8 + (R() - 0.5) * 4), z = fz + (R() - 0.5) * 5, s = 1 + R() * 0.4;
    // Stop the two generators from planting on top of one another. Carry the
    // grove across the creek with an independent seed for each bank tree.
    if (z > 142) {
      if (z < 161) {
        let k = 0;
        propSakura(C.getForest(), () => pHash(x,z,++k), x,z,s,false,null,Math.abs(x) < 72 ? 2 : 1,false);
      }
    } else if (sgn > 0 && (z <= 105 || z >= 127)) propTreeSpot(x, Math.max(z,79.5), s);
  }
  propHighway(SG, R, 80, solid);                                                     // the freeway: city behind, suburbs ahead
  propGasStation(SG, 16, 95, solid);
  quad(-62, 62, 155.8, 161.2, 0.014, [0.03, 0.03, 0.025], 16);                         // the stream and its muddy banks
  quad(-62, 62, 156.6, 160.4, 0.024, [0.02, 0.04, 0.045], 18);
  for (let i = 0; i < 40; i++) { const x = -60 + i * 3 + (R() - 0.5) * 2; if (Math.abs(x) < 3) continue; const s = 0.25 + R() * 0.4; SG.blob(pT(PM.a, x, 0.05, (R() < 0.5 ? 156.3 : 160.7) + (R() - 0.5) * 0.5, R() * 6), s * 1.2, s * 0.5, s, 0.3, R() * 99, [0.2, 0.2, 0.19], 0, 16, 9, 6); }
  // Close the abrupt ends of the water plane with a rock garden. Use
  // position hashes here so these details never reseed the city.
  for (const side of [-1,1]) {
    propToro(SG,side*60.7,156.23,true,'yukimi',-side*1.21);
    propToro(SG,side*62.5,161.8,true,'kasuga',-side*1.34);
    for (let i=0;i<18;i++){
      const x=side*(61.81+pHash(side,i)*1.2),z=155.2+i*.388;
      const size=.4+pHash(x,z)*.61;
      SG.blob(pT(PM.a,x,.112,z,i),size,size*.733,size,.32,i+23,[.225,.208,.212],0,16,9,6);
      if (i%3===1) propBush(x+side, z,1.24,i+71,.82);
    }
  }
  propFootBridge(SG, 0, 158.5, solid);
  WORLD.navBlocks.push({ x0: -150, x1: -61, z0: 151, z1: 166 }, { x0: 61, x1: 108, z0: 76, z1: 110.4 }, { x0: 61, x1: 108, z0: 121.6, z1: 166 });
  WORLD.supplies.push({ kind: 'terminal', x: 8.5, z: 108, ry: -1.2, d: 'suburbs' }, { kind: 'cache', x: -40, z: 118, d: 'suburbs' }, { kind: 'cache', x: 44, z: 145, d: 'suburbs' });

  /* ---------------- SAKURA GARDENS (far south) ---------------- */
  // no buildings: the grove is walled in by cherry forest that fades into the mist
  const OZ = 90;
  setG('garden');
  const G = C.getG();
  quad(-110, 110, 74 + OZ, 230 + OZ, 0.012, [0.07, 0.11, 0.05], 17);
  quad(-64, 64, 160, 164, 0.013, [0.06, 0.08, 0.045], 19);
  for (let fz = 77; fz < 200; fz += 8.5) for (let fx = -90; fx <= 90; fx += 8.5) {
    const x = fx + (R() - 0.5) * 6, z = fz + (R() - 0.5) * 6 + OZ;
    if (Math.abs(x) < 33 && z < 137.5 + OZ) continue;                 // the grove itself
    if (z < 166 && Math.abs(x) < 62) continue;                        // leave the way in from the suburbs open
    const edge = Math.max(0, Math.min(Math.abs(x) - 33, z - 137.5 - OZ)); if (edge > 48 || (edge > 22 && R() < 0.35)) continue;
    const dg = Math.hypot(Math.max(0, Math.abs(x) - 33), Math.max(0, z - 137.5 - OZ));   // distance from the lawn: full sprays beside it, thinner further in
    propSakura(C.getForest(), R, x, z, 0.9 + R() * 0.5 + edge * 0.012, false, null, dg < 8 ? 2 : dg < 22 ? 1 : 0, false);
  }
  // hedge line between the last houses and the grove, with a gap for the path
  for (let x = -60; x <= 60; x += 2.4) if (Math.abs(x) > 6) {   // clipped Meshy hedge sections (the two rolls the old blobs took), flowering bushes tucked along both faces
    R(); R();
    propHedge(x, 163.5, (pHash(x, 163.5, 2) - 0.5) * 0.05, 2.62, 1.28 + pHash(x, 163.5, 4) * 0.16, 6);
    for (const [fz, k] of [[161.85, 10], [165.15, 20]]) if (pHash(x, fz, k) < (Math.abs(x) < 16 ? 0.75 : 0.4)) propBush(x + (pHash(x, fz, k + 1) - 0.5) * 1.6, fz + (pHash(x, fz, k + 2) - 0.5) * 0.3, 0.8, k + 3, 0.55);
  }
  solid(-62, -5.5, 0, 1.4, 162.6, 164.4); solid(5.5, 62, 0, 1.4, 162.6, 164.4);
  WORLD.navBlocks.push({ x0: -150, x1: -32, z0: 166, z1: 240 }, { x0: 32, x1: 150, z0: 166, z1: 240 }, { x0: -150, x1: 150, z0: 227, z1: 240 });
  propTorii(G, 0, 77 + OZ);
  const gt = signTexture('SAKURA GARDENS', '#ff8fc8', 'font');
  G.rbox(pT(PM.a, 0, 4.45, 77 + OZ), 6.7, 1.8, 0.3, 0.03, [0.03, 0.03, 0.035], 0, 11, 1);   // backboard under the nuki: each sign reads on its own side, not mirrored through the other
  addSign(gt, 0, 4.45, 76.8 + OZ, Math.PI, 6.4, 1.6, [1.4, 1.4, 1.4], 0, true);
  // the way back out names the Suburbs; a fixed seed (fraction >= 0.08, or the sign renders dead) so addSign's roll doesn't shift the layout dice
  WORLD.signs.push({ tex: signTexture('↑  SUBURBS', '#f6ce97', 'font'), m: M4.trs(M4.create(), 0, 4.45, 77.2 + OZ, 0, 0, 0, 2.45, .61, 1), col: [.9,.84,.71], mode: 0, seed: 43.5, add: true });
  propPath(G, R, [[0, 75 + OZ], [0, 90 + OZ], [0.6, 104 + OZ], [0, 118 + OZ], [0, 122.4 + OZ]], 2.2);
  const loop = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU; loop.push([-11 + Math.cos(a) * 12.5, 102 + OZ + Math.sin(a) * 9]); }
  propPath(G, R, loop, 1.3);
  propPond(G, R, -11, 102 + OZ, 9, 6.5);
  for (let i = 0; i < 13; i++) propSteppingStone(G, R, -3.2 - i * 1.3, 102 + OZ + (i % 2 ? 0.35 : -0.35));
  // A few big hand-built sakuras instead of a dense grove: [x, z, scale].
  for (const [x, z, s] of [[-13, 80.5 + OZ, 1.3], [13.5, 82 + OZ, 1.2], [-27, 93 + OZ, 1.4], [18.5, 105 + OZ, 1.5],
    [-21, 127 + OZ, 1.4], [21, 129 + OZ, 1.45], [-9.5, 202, 1.25], [11, 199.5, 1.3]]) {
    propSakura(G, R, x, z, s, false);
    solid(x - 0.45, x + 0.45, 0, 2.6, z - 0.45, z + 0.45);
  }
  // stone lanterns: tall kasuga-doro along the path, their lit faces to it; low yukimi-doro by the pond, facing the water
  for (const [x, z] of [[2.3, 80], [-2.3, 80], [2.3, 92], [-2.3, 94], [2.4, 110], [-2.4, 114], [3.4, 120.8], [-3.4, 120.8]]) propToro(G, x, z + OZ, true, 'kasuga', x > 0 ? -Math.PI / 2 : Math.PI / 2);
  for (const [x, z] of [[-11, 91.5], [-25, 108.5]]) propToro(G, x, z + OZ, true, 'yukimi', Math.atan2(-11 - x, 102 - z));
  // garden bushes: round the pond outside its path, at the lantern feet and either side of the torii
  const keepClear = [[-11, 113.2], [3.6, 99], [-26.3, 101], [-11, 91.5], [-25, 108.5], [-26, 86], [0.3, 102], [-3.2, 102]];   // benches, lanterns, the cache, the stepping stones' end
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU + 0.2, bx = -11 + Math.cos(a) * 14.6, bz = 102 + Math.sin(a) * 11;
    if (keepClear.some(([cx, cz]) => Math.hypot(bx - cx, bz - cz) < 2.4) || Math.abs(bx) < 2.6) continue;
    if (pHash(bx, bz, 80) < 0.8) propBush(bx, bz + OZ, 0.95, 81, 0.5);
  }
  for (const [x, z] of [[3.6, 81.2], [-3.6, 78.6], [3.7, 93.4], [-3.6, 95.5], [3.8, 108.6], [-3.8, 115.4]]) propBush(x, z + OZ, 0.75, 90, 0.85);
  for (const [x, z] of [[6.8, 76.2], [-6.8, 76.2], [8.6, 77.6], [-8.6, 77.6]]) propBush(x, z + OZ, 1.05, 95, 0.5);
  propShrine(G, 20, 115 + OZ, solid);                                   // the old shrine now sits off to the side
  // the end of the path: a walled manor
  propManor(G, 0, 219, solid);
  propGate(G, 0, 207.5, 5, solid);
  propCompoundWall(G, -13.5, 207.5, -3, 207.5, solid); propCompoundWall(G, 3, 207.5, 13.5, 207.5, solid);
  propCompoundWall(G, -13.5, 207.5, -13.5, 226, solid); propCompoundWall(G, 13.5, 207.5, 13.5, 226, solid);
  bench(-11, 113.2 + OZ, '-z'); bench(3.6, 99 + OZ, '-x'); bench(-26.3, 101 + OZ, '+x');
  setG('props');
  WORLD.supplies.push({ kind: 'terminal', x: 6.5, z: 203, ry: -0.6, d: 'garden' }, { kind: 'cache', x: -26, z: 86 + OZ, d: 'garden' }, { kind: 'cache', x: 26, z: 131 + OZ, d: 'garden' });

  // the buildings the cuts went through, rebuilt either side of the opening; with a roof height the block carries on overhead
  setG('near');
  for (const q of CUTS) {
    const { axis, s0, s1, b0, b1, face, hmin, hmax, o, cut } = q, h = r(hmin, hmax);
    const mk = (a0, a1) => { if (a1 - a0 < 0.3) return; if (axis === 'x') building(a0, a1, b0, b1, h, face, o); else building(b0, b1, a0, a1, h, face, o); };
    mk(s0, Math.min(s1, cut.c0)); mk(Math.max(s0, cut.c1), s1);
    if (cut.roof) {
      const a0 = Math.max(s0, cut.c0), a1 = Math.min(s1, cut.c1);
      const [x0, x1, z0, z1] = axis === 'x' ? [a0, a1, b0, b1] : [b0, b1, a0, a1];
      B((x0 + x1) / 2, (cut.roof + h) / 2, (z0 + z1) / 2, x1 - x0, h - cut.roof, z1 - z0, o.col || [0.12, 0.12, 0.12], 0, o.mat || 1);
      solid(x0, x1, cut.roof, h, z0, z1);
    }
  }

  /* ---------------- THE FLOODED METRO (north-west, between the Warrens and the Rail Yard) ---------------- */
  // Line 3 ran in an open cut below the streets. The pumps died with the power: the track beds are knee-deep in black
  // water, a stalled train still waits at Sector 7 West, and one of the street bridges has come down into the cut.
  {
    const WALL = [0.12, 0.12, 0.125], WALL2 = [0.1, 0.1, 0.105], TILE = [0.46, 0.45, 0.41], L3 = hex('#ff3d7a'), TOP = 7.4;
    const TR = [-127.5, -99.25];   // east rail and doors align with the pedestrian flow grid
    setG('near');
    quad(-136, -84, -136, -58, 0.011, [0.05, 0.051, 0.054], 16);                  // the floor of the cut
    quad(-84, -58, -108, -92, 0.012, [0.06, 0.06, 0.062], 3);                      // service ramp to the yard tunnel
    quad(-58, -32, -108, -92, 0.012, [0.055, 0.053, 0.05], 3);                     // the tunnel under the yard wall
    quad(-98, -84, -58, -32, 0.02, [0.3, 0.29, 0.27], 21);                        // underpass tiles
    const water = (x0, x1, z0, z1) => { quad(x0, x1, z0, z1, 0.034, [0.012, 0.02, 0.024], 23); WORLD.floods.push({ x0, x1, z0, z1 }); };
    water(-134, -121, -131, -64); water(-105, -92, -131, -64);
    for (const [x0, x1] of [[-134, -121], [-105, -92]]) B((x0 + x1) / 2, 0.03, -63.85, x1 - x0, 0.06, 0.3, [0.2, 0.2, 0.2], 0, 16);   // the lip where the track bed ends
    // retaining walls: west and north sides of the cut, the street up at the top, buttresses, a tie beam and a railing
    B(-139, TOP / 2, -100, 6, TOP, 84, WALL, 0, 16); solid(-142, -136, 0, TOP, -142, -58);
    B(-113, TOP / 2, -139, 58, TOP, 6, WALL, 0, 16); solid(-142, -84, 0, TOP, -142, -136);
    for (let z = -130; z <= -62; z += 6) { B(-135.7, TOP / 2 - 0.3, z, 0.6, TOP - 0.6, 0.8, WALL2, 0, 16); solid(-136, -135.4, 0, TOP - 0.6, z - 0.4, z + 0.4); }
    for (let x = -130; x <= -90; x += 6) { B(x, TOP / 2 - 0.3, -135.7, 0.8, TOP - 0.6, 0.6, WALL2, 0, 16); solid(x - 0.4, x + 0.4, 0, TOP - 0.6, -136, -135.4); }
    B(-135.75, 6.9, -97, 0.5, 0.4, 78, WALL2, 0, 16); B(-110, 6.9, -135.75, 52, 0.4, 0.5, WALL2, 0, 16);
    B(-135.9, 0.35, -97, 0.2, 0.7, 78, [0.03, 0.035, 0.03], 0, 16); B(-110, 0.35, -135.9, 52, 0.7, 0.2, [0.03, 0.035, 0.03], 0, 16);   // tide mark
    for (const y of [TOP + 0.55, TOP + 1.05]) { B(-136.2, y, -100, 0.07, 0.07, 84, SOOT, 0, 4); B(-113, y, -136.2, 58, 0.07, 0.07, SOOT, 0, 4); }
    for (let z = -140; z <= -60; z += 2.4) B(-136.2, TOP + 0.55, z, 0.07, 1.1, 0.07, SOOT, 0, 4);
    for (let x = -140; x <= -86; x += 2.4) B(x, TOP + 0.55, -136.2, 0.07, 1.1, 0.07, SOOT, 0, 4);
    // street lamps at the top, their heads out over the edge: they light the cut from above
    const edgeLamp = (x, z, dx, dz) => {
      B(x, TOP + 3, z, 0.22, 6, 0.22, [0.08, 0.08, 0.1], 0, 4);
      B(x + dx * 1.4, TOP + 6, z + dz * 1.4, dx ? 2.8 : 0.16, 0.14, dz ? 2.8 : 0.16, [0.08, 0.08, 0.1], 0, 4);
      B(x + dx * 2.6, TOP + 5.86, z + dz * 2.6, dx ? 1.0 : 0.4, 0.1, dz ? 1.0 : 0.4, [0.95, 0.9, 0.8], 3.5);
      WORLD.lights.push({ p: [x + dx * 2.6, TOP + 5.4, z + dz * 2.6], r: 24, c: [1.5, 1.3, 1.0], kind: 'lamp' });
      WORLD.halos.push({ p: [x + dx * 2.6, TOP + 5.75, z + dz * 2.6], s: 2.8, c: [-1, 0, 0] });
    };
    edgeLamp(-137.6, -120, 1, 0); edgeLamp(-137.6, -96, 1, 0); edgeLamp(-137.6, -66, 1, 0); edgeLamp(-112, -137.6, 0, 1);
    // emergency lighting on the walls: red, running off batteries that should have died years ago
    for (const [x, z, ry] of [[-135.3, -124, 0], [-135.3, -106, 0], [-135.3, -88, 0], [-135.3, -70, 0], [-121, -135.3, 1], [-104, -135.3, 1], [-90, -135.3, 1]]) {
      B(x, 3.3, z, ry ? 1.2 : 0.12, 0.14, ry ? 0.12 : 1.2, [1, 0.15, 0.12], 3.2);
      WORLD.halos.push({ p: [ry ? x : x + 0.25, 3.3, ry ? z + 0.25 : z], s: 1.4, c: [0.8, 0.08, 0.06] });
      WORLD.lights.push({ p: [ry ? x : x + 1.5, 3, ry ? z + 1.5 : z], r: 9, c: [1.5, 0.18, 0.12] });
    }
    // the tunnel mouths at the north end: black, with the signals still at danger
    for (const tx of TR) {
      B(tx, 2.9, -135.94, 6.2, 5.8, 0.1, [0.004, 0.004, 0.006]);
      B(tx, 6.1, -135.7, 7.4, 0.6, 0.6, WALL2, 0, 16); for (const s of [-1, 1]) B(tx + s * 3.4, 2.9, -135.7, 0.6, 5.8, 0.6, WALL2, 0, 16);
      for (let i = 0; i < 6; i++) B(tx - 3.1 + i * 1.24, 6.1, -135.38, 0.55, 0.3, 0.04, i % 2 ? [0.03, 0.03, 0.03] : [0.9, 0.62, 0.08], i % 2 ? 0 : 0.6);
      B(tx + 2.2, 4.6, -135.5, 0.4, 0.9, 0.3, SOOT, 0, 4); B(tx + 2.2, 4.8, -135.33, 0.2, 0.2, 0.05, NEON.red, 4);
      WORLD.halos.push({ p: [tx + 2.2, 4.8, -135.2], s: 1.1, c: [0.8, 0.05, 0.05] });
      for (const o of [-0.72, 0.72]) B(tx + o, 0.03, -97.5, 0.1, 0.06, 67, [0.3, 0.26, 0.24], 0, 4);   // rails just breaking the surface
      addSign(signTexture('LINE 3', '#ff3d7a', 'seg'), tx, 7.0, -135.3, 0, 4.4, 1.1, [1.3, 1.3, 1.3], 0, true);
    }
    // the island platform: dry ground, with steps up out of the water
    for (const x of [-121.37,-104.63]) for(const z of [-123,-107,-92,-77]) {
      B(x,.72,z,.11,1.44,.11,SOOT,0,4);
      for(let j=0;j<8;j++)B(x,.18+j*.136,z,.13,.081,.13,j>=4?NEON.amber:NEON.cyan,.56);
      B(x,1.47,z,.18,.09,.18,NEON.amber,1.1);
      WORLD.lights.push({p:[x+(x<-113?-1:1),.71,z],r:3.3,c:[.032,.42,.49],shop:true});
    }
    B(-113, 0.22, -98, 16, 0.44, 60, [0.15, 0.15, 0.15], 0, 29); solid(-121, -105, 0, 0.44, -128, -68);
    for (const ex of [-120.7, -105.3]) { B(ex, 0.447, -98, 0.36, 0.01, 60, [0.8, 0.62, 0.08], 0.35, 0); B(ex + (ex < -113 ? 0.9 : -0.9), 0.447, -98, 0.5, 0.01, 60, [0.3, 0.28, 0.22], 0, 16); }
    const step = (x0, x1, z0, z1) => { B((x0 + x1) / 2, 0.11, (z0 + z1) / 2, x1 - x0, 0.22, z1 - z0, [0.13, 0.13, 0.13], 0, 16); solid(x0, x1, 0, 0.22, z0, z1); };
    step(-121, -105, -68, -67.2); step(-121, -105, -128.8, -128);
    for (const sz of [-106, -88, -74]) { step(-121.8, -121, sz - 1.6, sz + 1.6); step(-105, -104.2, sz - 1.6, sz + 1.6); }
    // The submerged return path aligns with each open door on the east train.
    step(-105, -104.2, -99.35, -96.15);
    for (const sz of [-106.75,-97.75]) for(const s of [-1,1]){
      B(-104.56,.232,sz+s*.932,.69,.019,.125,[.94,.57,.056],.61,4);
      B(-105.15,.463,sz+s*.932,.534,.019,.134,[.99,.85,.541],.96,4);
    }
    // the canopy over the middle of the platform: out of the rain, lit by the last working tubes
    for (const cx of [-117, -109]) for (const cz of [-101, -93, -85]) { B(cx, 2.5, cz, 0.5, 5, 0.5, [0.2, 0.2, 0.21], 0, 4); WORLD.circles.push({ x: cx, z: cz, r: 0.3, h: 5 }); }
    B(-113, 5.2, -93, 17, 0.4, 23, WALL, 0, 16); solid(-121.5, -104.5, 5.0, 5.4, -104.5, -81.5);
    for (const ex of [-121.4, -104.6]) B(ex, 4.7, -93, 0.2, 0.7, 23, [0.08, 0.08, 0.09], 0, 4);
    WORLD.indoor.push({ x0: -121, x1: -105, z0: -104, z1: -82, y1: 5 });
    for (const tx of [-117, -109]) for (let tz = -102; tz <= -84; tz += 3) { const dead = ((tx * 7 + tz * 13) & 7) === 3; B(tx, 4.96, tz, 0.12, 0.06, 1.3, dead ? [0.25, 0.25, 0.27] : [0.9, 0.95, 1], dead ? 0 : 3); }
    for (const tz of [-99, -91, -84]) WORLD.lights.push({ p: [-113, 4.4, tz], r: 11, c: [1.0, 1.15, 1.3] });
    const stn = signTexture('SECTOR 7 WEST', '#ff3d7a', 'panel');
    addSign(stn, -121.55, 4.7, -93, -Math.PI / 2, 8, 2, [1.3, 1.3, 1.3], 0, false); addSign(stn, -104.45, 4.7, -93, Math.PI / 2, 8, 2, [1.3, 1.3, 1.3], 0, false);
    for (const [bz, ry] of [[-103.6, Math.PI], [-82.4, 0]]) { B(-113, 4.3, bz, 3.6, 0.8, 0.2, [0.03, 0.03, 0.035], 0, 4); addSign(signTexture('NO SERVICE', '#ffb52e', 'seg'), -113, 4.3, bz + (ry ? -0.12 : 0.12), ry, 3.2, 0.8, [1.3, 1.3, 1.3], 0, true); }
    // A through aisle and lowered boarding treads above the flooded rail bed.
    setG('props');
    CENTRAL.train(C.getG(), TR[1], 0.44, -102.25, 3, 3);
    setG('near');
    // the street bridge that came down: stubs on the walls, the deck slid into the west track bed and across the platform
    B(-131, 7.0, -120, 10, 0.9, 8, WALL, 0, 16); solid(-136, -126, 6.55, 7.45, -124, -116);
    B(-89, 7.0, -120, 10, 0.9, 8, WALL, 0, 16); solid(-94, -84, 6.55, 7.45, -124, -116);
    for (const x of [-126.3, -93.7]) for (let i = 0; i < 5; i++) rot(x + (x < -110 ? 0.4 : -0.4) * (i % 2), 6.9 + (i - 2) * 0.12, -123 + i * 1.6, 1.4 + (i % 3) * 0.5, 0.05, 0.05, [0.3, 0.16, 0.08], 0, 4, 0, 0.3 * (i - 2), 0);   // rebar
    { const ax = -126, ay = 6.6, bx = -110, by = 0.55, L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
      rot((ax + bx) / 2, (ay + by) / 2, -120, L + 0.6, 0.8, 7.6, WALL, 0, 16, 0, 0, ang);
      rot((ax + bx) / 2, (ay + by) / 2 + 0.6, -123.7, L, 0.9, 0.3, WALL2, 0, 16, 0, 0, ang); rot((ax + bx) / 2, (ay + by) / 2 + 0.6, -116.3, L, 0.9, 0.3, WALL2, 0, 16, 0, 0, ang);   // parapets
      for (let x = ax; x < bx; x += 2) { const t = (x + 2 - ax) / (bx - ax); solid(x, Math.min(bx, x + 2), 0, lerp(ay, by, Math.min(1, t)) + 0.5, -123.8, -116.2); }
      for (let i = 0; i < 16; i++) { const t = R(), s = 0.3 + R() * 0.5; C.getG().blob(pT(PM.a, lerp(ax + 3, bx + 1, t) + (R() - 0.5) * 2, s * 0.4 + (t > 0.7 ? 0.44 : 0), -120 + (R() < 0.5 ? -1 : 1) * (4.2 + R() * 1.2), R() * 6), s * 1.3, s * 0.6, s, 0.35, R() * 99, [0.14, 0.14, 0.14], 0, 16, 9, 6); }
    }
    // a bridge that held: shelter from the rain, and a deck overhead
    B(-110, 7.45, -76, 52, 0.9, 8, WALL, 0, 16); solid(-136, -84, 7.0, 7.9, -80, -72);
    for (const bz of [-80.15, -71.85]) B(-110, 8.4, bz, 52, 1.0, 0.3, WALL2, 0, 16);
    for (const bz of [-78.5, -73.5]) B(-110, 6.8, bz, 52, 0.4, 0.5, SOOT, 0, 4);
    B(-113, 3.5, -76, 1.4, 7, 1.4, WALL2, 0, 16); WORLD.circles.push({ x: -113, z: -76, r: 0.75, h: 7 });
    WORLD.indoor.push({ x0: -136, x1: -84, z0: -80, z1: -72, y1: 7 });
    for (const x of [-126, -99]) { B(x, 6.5, -76, 0.6, 0.12, 0.3, [1, 0.55, 0.2], 3); WORLD.lights.push({ p: [x, 6, -76], r: 11, c: [1.6, 0.75, 0.22], shop: true }); }
    addSign(signTexture("DON'T TOUCH THE WATER", '#a6ff3a', 'font'), -135.35, 3.6, -94, Math.PI / 2, 7, 1.75, [1.2, 1.2, 1.2], 0, true);
    addSign(signTexture('THEY LIVE BELOW', '#ff2e88', 'font'), -118, 3.2, -135.35, 0, 6, 1.5, [1.1, 1.1, 1.1], 0, true);
    // broken pipes in the walls still pouring into the cut
    for (const [x, y, z, dx, dz] of [[-135.4, 5.0, -109, 1, 0], [-135.4, 4.2, -83, 1, 0], [-114, 5.4, -135.4, 0, 1], [-101.5, 4.6, -135.4, 0, 1]]) {
      B(x + dx * 0.3, y, z + dz * 0.3, dx ? 0.8 : 0.5, 0.5, dz ? 0.8 : 0.5, [0.2, 0.12, 0.07], 0, 4);
      WORLD.cascades.push([x + dx * 0.7, y - 0.1, z + dz * 0.7, dx, dz]);
    }
    // east side: the station buildings, the service strip along the train, and the ramp to the yard tunnel
    building(-84, -58, -142, -108, r(16, 26), '-x', { industrial: true, mat: 8, col: [0.13, 0.13, 0.135] });
    building(-84, -58, -92, -58, r(16, 26), '-x', { industrial: true, mat: 8, col: [0.12, 0.125, 0.13] });
    // behind the walls, up at street level: tenements looking down into the cut
    const flats = () => R() < 0.5 ? { tenement: true, mat: 9, col: [0.15, 0.09, 0.07] } : { tenement: true, mat: 1, col: [0.1, 0.1, 0.115] };
    row('z', -176, -58, -178, -142, '+x', 24, 52, flats);
    row('x', -142, -84, -178, -142, '+z', 24, 52, flats);
    // the Warrens underpass: white tile, Line 3 magenta, a row of dead ticket gates
    for (const wx of [-97.95, -84.05]) { B(wx, 2.7, -45, 0.1, 5.4, 26, TILE, 0, 20); B(wx + (wx < -91 ? 0.06 : -0.06), 2.1, -45, 0.06, 0.35, 26, L3, 0.9); }
    B(-91, 5.35, -45, 14, 0.1, 26, [0.2, 0.2, 0.21], 0, 16);
    WORLD.indoor.push({ x0: -98, x1: -84, z0: -58, z1: -32, y1: 5.4 });
    for (const tz of [-54, -45, -36]) { B(-91, 5.27, tz, 0.16, 0.06, 2.4, [0.9, 0.95, 1], 3); WORLD.lights.push({ p: [-91, 4.8, tz], r: 10, c: [1.0, 1.1, 1.25] }); }
    CENTRAL.metroGates(C.getG());
    addSign(signTexture('METRO  LINE 3', '#ff3d7a', 'panel'), -91, 6.6, -31.75, 0, 10, 2.5, [1.3, 1.3, 1.3], 0, false);
    addSign(signTexture('SECTOR 7 WEST', '#ff3d7a', 'panel'), -91, 6.6, -58.25, Math.PI, 10, 2.5, [1.3, 1.3, 1.3], 0, false);
    for (const gx of [-99.2, -82.8]) {   // the magenta globes either side of the entrance
      B(gx, 1.6, -31.2, 0.14, 3.2, 0.14, SOOT, 0, 4); C.getG().sphere(M4.trs(M, gx, 3.45, -31.2, 0, 0, 0, 0.55, 0.55, 0.55), L3, 2.4, 0, 12, 8);
      WORLD.halos.push({ p: [gx, 3.45, -31.2], s: 2, c: [0.6, 0.12, 0.28] }); WORLD.lights.push({ p: [gx, 3.2, -30.4], r: 9, c: [1.6, 0.3, 0.7], shop: true }); WORLD.circles.push({ x: gx, z: -31.2, r: 0.12, h: 3.2 });
    }
    // the yard tunnel: bare concrete, sodium lamps, the way marked in paint
    for (const wz of [-107.95, -92.05]) { B(-45, 3.1, wz, 26, 6.2, 0.1, [0.16, 0.16, 0.155], 0, 16); B(-45, 0.6, wz + (wz < -100 ? 0.06 : -0.06), 26, 0.3, 0.05, NEON.amber, 0.7); }
    B(-45, 6.15, -100, 26, 0.1, 16, [0.13, 0.13, 0.13], 0, 16);
    WORLD.indoor.push({ x0: -58, x1: -32, z0: -108, z1: -92, y1: 6.2 });
    for (const tx of [-52, -38]) { B(tx, 6.05, -100, 0.6, 0.12, 0.3, [1, 0.55, 0.2], 3); WORLD.lights.push({ p: [tx, 5.4, -100], r: 12, c: [1.6, 0.75, 0.22], shop: true }); }
    addSign(signTexture('METRO  LINE 3', '#ff3d7a', 'panel'), -31.75, 7.4, -100, Math.PI / 2, 9, 2.25, [1.3, 1.3, 1.3], 0, false);
    addSign(signTexture('RAIL YARD 7', '#ffb52e', 'seg'), -58.25, 7.4, -100, -Math.PI / 2, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
    setG('props');
    // wreckage and squatters' camps
    C.ghost((dummy) => propHoverCar(dummy, R, TR[0], -70.5, 0.5, [0.22, 0.05, 0.07], 1));   // no cars on a metro line: the wreck that sat on the tracks is rolled as a ghost so the layout after it holds
    for (const [x, z] of [[-110, -61], [-87, -82]]) burnBarrel(x, z);
    crates(-89, -114); crates(-126, -60.5); barrier(-88, -100, 1); barrier(-96, -62, 0); dumpster(-131, -60.4, 0);
    for (const [x, z] of [[-86, -104], [-121, -61], [-113, -66]]) WORLD.steam.push([x, 0.1, z]);
    propVend(C.getG(), R, -113, -103.3, 0, 1, NEON.cyan); propVend(C.getG(), R, -114.3, -103.3, 0, 1, NEON.mag);
    bench(-113.4, -89, '-x'); bench(-112.6, -89, '+x'); bench(-113.4, -97, '-x'); bench(-112.6, -97, '+x');
    propBin(C.getG(), R, -113, -93); propBin(C.getG(), R, -113, -85.5);
    { const kx = -113, kz = -73; B(kx, 1.3, kz, 3.2, 2.6, 2.2, [0.12, 0.12, 0.14], 0, 4); B(kx, 1.4, kz + 1.12, 2.8, 1.0, 0.04, [0.2, 0.18, 0.15], 0.5, 8); B(kx, 2.75, kz, 3.5, 0.15, 2.5, L3, 1.2); solid(kx - 1.6, kx + 1.6, 0, 2.6, kz - 1.1, kz + 1.1);
      addSign(signTexture('TICKETS', '#ff3d7a', 'font'), kx, 2.2, kz + 1.16, 0, 2.4, 0.6, [1.3, 1.3, 1.3], 0, true); }
    for (const [x, z] of [[-89, -124], [-89, -71]]) { B(x, 1.1, z, 2.4, 2.2, 3.2, [0.2, 0.22, 0.2], 0, 8); B(x - 1.25, 1.6, z, 0.06, 0.4, 0.4, NEON.lime, 2); solid(x - 1.2, x + 1.2, 0, 2.2, z - 1.6, z + 1.6); }   // dead pump sets
    WORLD.supplies.push({ kind: 'terminal', x: -119.4, z: -97, ry: Math.PI / 2, d: 'metro' }, { kind: 'cache', x: -88.5, z: -118, d: 'metro' }, { kind: 'cache', x: -131, z: -63, d: 'metro' });
  }

  /* ---------------- THE REFINERY (south-east, between the Suburbs and the Docks) ---------------- */
  // Petrochem 7: a tank farm, a process unit still venting, a loading rack and a tanker at the jetty. Down the access
  // road from the Suburbs, or through the gate at the south end of the Docks. The small fuel tanks still hold pressure.
  {
    const YEL = [0.8, 0.6, 0.08], CONCR = [0.2, 0.2, 0.19];
    setG('near');
    quad(104, 228, 66, 146, 0.012, [0.068, 0.066, 0.062], 16);                        // plant concrete
    quad(199, 213, 40, 66, 0.012, [0.07, 0.068, 0.064], 16);                          // the gate through the Docks wall
    quad(60, 108, 108.5, 123.5, 0.013, [0.04, 0.05, 0.035], 19);                      // verges of the access road
    quad(62, 226, 111, 121, 0.016, [0.045, 0.045, 0.05], 3);                           // the road in, carrying on through the plant to the jetty
    quad(201, 211, 40, 144, 0.017, [0.045, 0.045, 0.05], 3);                           // north-south haul road from the Docks
    for (let x = 64; x < 224; x += 5) if (x < 199 || x > 211) quad(x, x + 2.4, 115.9, 116.1, 0.021, YEL, 16);
    for (let z = 42; z < 142; z += 5) if (z < 109 || z > 121) quad(205.9, 206.1, z, z + 2.4, 0.021, YEL, 16);
    quad(114, 166, 72, 97, 0.014, [0.055, 0.052, 0.048], 16);                          // inside the bund
    quad(226.8, 228.4, 66, 146, 0.04, [0.45, 0.35, 0.05], 16);                         // painted quay edge
    row('x', 104, 164, 56, 66, '+z', 12, 22, () => dind([0.13, 0.125 + R() * 0.03, 0.12]));   // the north wall: backs onto the market
    // fences: chain-link on posts, barbed wire on top (the woods show through)
    const fence = (x0, z0, x1, z1) => {
      const ax = z0 === z1, L = ax ? x1 - x0 : z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, out = ax ? (cz > 116 ? 1 : -1) : -1;
      for (const y of [0.2, 1.4, 2.6]) B(cx, y, cz, ax ? L : 0.05, 0.05, ax ? 0.05 : L, [0.2, 0.21, 0.22], 0, 4);
      for (const y of [3.05, 3.25, 3.45]) B(cx + (ax ? 0 : out * (y - 2.85)), y, cz + (ax ? out * (y - 2.85) : 0), ax ? L : 0.02, 0.02, ax ? 0.02 : L, [0.15, 0.15, 0.16], 0, 4);
      for (let a = 0; a <= L + 0.01; a += 3) { const px = ax ? x0 + a : cx, pz = ax ? cz : z0 + a; B(px, 1.45, pz, 0.08, 2.9, 0.08, SOOT, 0, 4); rot(px + (ax ? 0 : out * 0.2), 3.1, pz + (ax ? out * 0.2 : 0), 0.05, 0.6, 0.05, SOOT, 0, 4, ax ? out * 0.6 : 0, 0, ax ? 0 : -out * 0.6); }
      solid(ax ? x0 : cx - 0.1, ax ? x1 : cx + 0.1, 0, 3.4, ax ? cz - 0.1 : z0, ax ? cz + 0.1 : z1);
    };
    fence(60, 110.2, 108, 110.2); fence(60, 121.8, 108, 121.8);
    fence(108, 66, 108, 110.2); fence(108, 121.8, 108, 144); fence(108, 144, 228, 144);
    // woods round the outside of the fence, closing the gap to the suburbs' treeline
    for (let i = 0; i < 70; i++) {
      const x = 76 + R() * 30, z = 58 + R() * 92; if (z > 106 && z < 126) continue; if (x < 96 && z > 74) continue;
      propTreeSpot(x, z, 1 + R() * 0.4);
    }
    setG('props');
    // the checkpoint where the road meets the fence
    for (const gz of [110.6, 121.4]) { B(106, 3.5, gz, 0.5, 7, 0.5, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: 106, z: gz, r: 0.35, h: 7 }); }
    B(106, 7.1, 116, 0.6, 0.6, 11.4, [0.3, 0.2, 0.03], 0, 4); B(106, 8.3, 116, 0.4, 2.2, 8.4, [0.04, 0.04, 0.045], 0, 4);
    addSign(signTexture('PETROCHEM 7', '#ffb52e', 'seg'), 105.75, 8.3, 116, -Math.PI / 2, 8, 2, [1.4, 1.4, 1.4], 0, true);
    addSign(signTexture('SUBURBS', '#29e7ff', 'font'), 106.25, 8.3, 116, Math.PI / 2, 8, 2, [1.3, 1.3, 1.3], 0, true);
    { const bx = 110.8, bz = 124.6; B(bx, 1.4, bz, 3, 2.8, 3, [0.16, 0.16, 0.17], 0, 8); B(bx - 1.52, 1.7, bz, 0.04, 1.0, 2.2, [0.3, 0.4, 0.42], 0.8); B(bx, 2.95, bz, 3.4, 0.2, 3.4, SOOT, 0, 4); solid(bx - 1.5, bx + 1.5, 0, 2.8, bz - 1.5, bz + 1.5);
      WORLD.lights.push({ p: [bx - 2.5, 2.2, bz], r: 8, c: [0.9, 1.1, 1.2], shop: true }); }
    B(108.6, 0.6, 121.1, 0.3, 1.2, 0.3, SOOT, 0, 4); B(108.6, 1.32, 121.1, 0.42, 0.34, 0.5, [0.75, 0.62, 0.08], 0, 8);   // the boom, left up: hinged on its post, striped, no glow
    { const a = 0.48, py = 1.38, pz = 121.1, dy = Math.cos(a), dz = -Math.sin(a);
      for (let i = 0; i < 9; i++) { const t = 0.3 + i * 0.5; rot(108.6, py + dy * t, pz + dz * t, 0.12, 0.5, 0.12, i % 2 ? [0.72, 0.7, 0.66] : [0.62, 0.06, 0.05], 0, 8, -a, 0, 0); }
      rot(108.6, py - dy * 0.35, pz - dz * 0.35, 0.26, 0.45, 0.26, SOOT, 0, 4, -a, 0, 0); }   // counterweight
    WORLD.circles.push({ x: 108.6, z: 121.1, r: 0.2, h: 1.2 });
    addSign(signTexture('DANGER  FLAMMABLE', '#ff3040', 'panel'), 107.85, 2.1, 103, -Math.PI / 2, 4, 1, [1.2, 1.2, 1.2], 0, false);
    addSign(signTexture('NO NAKED FLAMES', '#ff3040', 'panel'), 107.85, 2.1, 129, -Math.PI / 2, 4, 1, [1.2, 1.2, 1.2], 0, false);
    lamp(74, 111.4); lamp(94, 120.6);
    propHoverCar(C.getG(), R, 85, 117.5, 2.2, [0.2, 0.2, 0.08], 0); solid(83, 87, 0, 1.3, 115.6, 119.4);
    barrier(98, 113.5, 0); barrier(117, 119.3, 0);
    // sodium masts: the plant's own lighting, orange and hard
    const sodium = (x, z) => {
      B(x, 7, z, 0.35, 14, 0.35, [0.14, 0.14, 0.15], 0, 4); B(x, 14.1, z, 1.8, 0.2, 0.5, SOOT, 0, 4);
      for (const o of [-0.6, 0.6]) B(x + o, 13.9, z, 0.5, 0.12, 0.35, [1, 0.62, 0.25], 3.5);
      WORLD.circles.push({ x, z, r: 0.25, h: 14 }); WORLD.lights.push({ p: [x, 13.3, z], r: 26, c: [1.8, 1.05, 0.45], kind: 'lamp' });
      WORLD.halos.push({ p: [x, 13.8, z], s: 3.2, c: [0.9, 0.5, 0.15] });
    };
    sodium(112, 124); sodium(162, 123); sodium(199.5, 123); sodium(199.5, 70); sodium(213, 109); sodium(140, 69); sodium(222, 141);
    // tank farm: two big storage tanks in a bund
    for (const [x0, x1, z0, z1] of [[114, 166, 71.85, 72.15], [114, 138, 96.85, 97.15], [142, 166, 96.85, 97.15], [113.85, 114.15, 72, 97], [165.85, 166.15, 72, 97]]) { B((x0 + x1) / 2, 0.15, (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, CONCR, 0, 16); solid(x0, x1, 0, 0.3, z0, z1); }
    const plant = petroPlant(C);
    petroStorage(C, plant, 126, 84, 7, 11, 101);
    petroStorage(C, plant, 153, 84, 7, 11, 102);
    // the process unit: distillation columns in a steel frame, exchangers on saddles, lights up the columns
    for (const [x, z, rad, h] of [[176, 80, 2.0, 34], [186, 76.5, 1.4, 26], [193, 89, 1.7, 30]]) {
      const g = C.getG();
      g.cyl(M4.trs(M, x, h / 2, z, 0, 0, 0, rad * 2, h, rad * 2), [0.56, 0.56, 0.54], 0, 4, 18);
      g.sphere(M4.trs(M, x, h, z, 0, 0, 0, rad * 2, rad * 1.1, rad * 2), [0.5, 0.5, 0.48], 0, 4, 14, 6);
      for (let y = 6; y < h - 2; y += 6) { g.ring(M4.trs(M, x, y, z, 0, 0, 0, 1, 1, 1), [0.3, 0.22, 0.04], 0, 4, rad + 0.7, 0.06, 24, 3); B(x + rad + 0.2, y - 0.02, z, 1, 0.06, 1.2, [0.2, 0.2, 0.2], 0, 4);
        if ((y / 6) % 2) { B(x + rad + 0.75, y + 0.9, z, 0.2, 0.2, 0.2, [1, 0.8, 0.5], 3); WORLD.halos.push({ p: [x + rad + 0.9, y + 0.9, z], s: 1.1, c: [0.5, 0.35, 0.15] }); } }
      B(x + rad + 0.1, h / 2, z - 0.6, 0.06, h, 0.06, SOOT, 0, 4); B(x + rad + 0.1, h / 2, z + 0.6, 0.06, h, 0.06, SOOT, 0, 4);   // ladder
      B(x, h + rad * 0.6 + 0.5, z, 0.3, 0.3, 0.3, NEON.red, 4); WORLD.halos.push({ p: [x, h + rad * 0.6 + 0.5, z], s: 1.6, c: [0.8, 0.05, 0.05] });
      WORLD.circles.push({ x, z, r: rad + 0.1, h });
    }
    for (const [fx, fz] of [[171, 72], [197, 72], [171, 98], [197, 98]]) { B(fx, 7.5, fz, 0.4, 15, 0.4, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: fx, z: fz, r: 0.25, h: 15 }); }
    for (const y of [5, 10, 15]) { for (const fz of [72, 98]) B(184, y, fz, 26, 0.35, 0.35, [0.3, 0.2, 0.03], 0, 4); for (const fx of [171, 197]) B(fx, y, 85, 0.35, 0.35, 26, [0.3, 0.2, 0.03], 0, 4); }
    B(184, 10.1, 94, 26, 0.08, 8, [0.14, 0.14, 0.15], 0, 4); solid(171, 197, 9.9, 10.2, 90, 98);   // a grating deck
    for (let i = 0; i < 7; i++) { B(172 + i * 4, 9.6, 90.3, 0.25, 0.2, 0.25, [1, 0.85, 0.6], 3); } WORLD.lights.push({ p: [184, 8.5, 92], r: 14, c: [1.4, 1.2, 0.9] });
    for (const [x, z] of [[179, 93.5], [188, 95]]) {
      const g = C.getG(); g.cyl(M4.trs(M, x, 1.5, z, 0, 0, Math.PI / 2, 2.0, 8, 2.0), [0.42, 0.44, 0.44], 0, 4, 14);
      for (const o of [-2.6, 2.6]) B(x + o, 0.35, z, 0.5, 0.7, 2.2, CONCR, 0, 16);
      solid(x - 4, x + 4, 0, 2.5, z - 1, z + 1);
    }
    // the pipe rack along the road, and the pipe bridge that crosses it
    for (let x = 112; x <= 196; x += 8) for (const pz of [107.4, 109.6]) { B(x, 3.7, pz, 0.3, 7.4, 0.3, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x, z: pz, r: 0.2, h: 7.4 }); }
    for (const y of [4.8, 6.8]) B(154, y, 108.5, 84.5, 0.3, 2.5, [0.3, 0.2, 0.03], 0, 4);
    for (const [y, pz, rad, c] of [[5.2, 107.8, 0.45, [0.5, 0.5, 0.48]], [5.2, 108.7, 0.3, [0.1, 0.25, 0.4]], [5.15, 109.3, 0.25, [0.55, 0.1, 0.08]], [7.2, 108, 0.35, [0.4, 0.4, 0.38]], [7.15, 109, 0.3, [0.2, 0.3, 0.12]]])
      C.getG().cyl(M4.trs(M, 154, y, pz, 0, 0, Math.PI / 2, rad * 2, 84, rad * 2), c, 0, 4, 10);
    solid(112, 196, 4.6, 7.6, 107.2, 109.8);
    for (const [px, pz] of [[148, 110.6], [152, 110.6], [148, 121.4], [152, 121.4]]) { B(px, 3.4, pz, 0.35, 6.8, 0.35, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: px, z: pz, r: 0.22, h: 6.8 }); }
    B(150, 6.7, 116, 4.4, 0.3, 14.5, [0.3, 0.2, 0.03], 0, 4);
    for (const [ox, rad, c] of [[-1.2, 0.4, [0.5, 0.5, 0.48]], [0, 0.3, [0.1, 0.25, 0.4]], [1.1, 0.35, [0.55, 0.1, 0.08]]]) C.getG().cyl(M4.trs(M, 150 + ox, 7.2, 116, Math.PI / 2, 0, 0, rad * 2, 16, rad * 2), c, 0, 4, 10);
    solid(147.5, 152.5, 6.5, 7.6, 108, 124);
    WORLD.fires.push({ x: 160, y: 5.35, z: 108.3 }); WORLD.halos.push({ p: [160, 5.9, 108.3], s: 2.6, c: [0.9, 0.4, 0.08] }); WORLD.lights.push({ p: [160, 5, 110], r: 12, c: [1.9, 0.8, 0.2] });   // a flange that's been burning for weeks
    // the loading rack: a canopy over two bays, tankers still waiting to fill
    for (const cx of [130, 144, 158]) for (const cz of [125.5, 140.5]) { B(cx, 3.2, cz, 0.45, 6.4, 0.45, [0.25, 0.25, 0.27], 0, 4); WORLD.circles.push({ x: cx, z: cz, r: 0.28, h: 6.4 }); }
    B(144, 6.6, 133, 34, 0.4, 17, [0.3, 0.3, 0.31], 0, 8); B(144, 6.25, 124.55, 34, 0.5, 0.1, [0.9, 0.9, 0.9], 0, 16); B(144, 6.25, 141.45, 34, 0.5, 0.1, [0.9, 0.9, 0.9], 0, 16);
    B(144, 6.25, 124.5, 34, 0.14, 0.12, [0.8, 0.15, 0.1], 1.2);
    solid(127, 161, 6.4, 6.8, 124.5, 141.5); WORLD.indoor.push({ x0: 128, x1: 160, z0: 125, z1: 141, y1: 6.4 });
    for (const lx of [134, 144, 154]) for (const lz of [128, 138]) { B(lx, 6.36, lz, 2.2, 0.06, 0.2, [0.95, 0.95, 1], 3); }
    for (const [lx, lz] of [[137, 128], [151, 128], [137, 138], [151, 138]]) WORLD.lights.push({ p: [lx, 5.8, lz], r: 11, c: [1.2, 1.25, 1.35] });
    B(144, 0.12, 133, 24, 0.24, 1.4, CONCR, 0, 16); solid(132, 156, 0, 0.24, 132.3, 133.7);
    for (const mx of [137, 144, 151]) { B(mx, 1.1, 133, 0.7, 1.8, 0.6, [0.2, 0.22, 0.25], 0, 8); B(mx, 1.5, 133.31, 0.4, 0.3, 0.02, NEON.lime, 1.4); WORLD.circles.push({ x: mx, z: 133, r: 0.35, h: 1.9 }); rot(mx, 4.2, 131.6, 0.18, 3.2, 0.18, SOOT, 0, 4, 0.5, 0, 0); }
    const tanker = (x, z, dir) => {
      const g = C.getG(), paint = [0.7, 0.68, 0.62];
      B(x + dir * 6.3, 1.7, z, 2.4, 2.6, 2.5, [0.55, 0.08, 0.06], 0, 11); B(x + dir * 7.52, 2.2, z, 0.04, 0.9, 2.1, [0.05, 0.07, 0.08], 0.2, 0);
      B(x, 0.7, z, 14.5, 0.35, 1.2, SOOT, 0, 4);
      g.cyl(M4.trs(M, x - dir * 1.2, 2.2, z, 0, 0, Math.PI / 2, 2.5, 10, 2.5), paint, 0, 11, 16);
      B(x - dir * 1.2, 2.2, z, 9.4, 0.3, 2.56, [0.8, 0.45, 0.05], 0.15, 0);
      for (const wx of [-5, -3.6, 1, 6]) for (const s of [-1, 1]) C.getG().cyl(M4.trs(M, x + dir * wx, 0.5, z + s * 1.1, Math.PI / 2, 0, 0, 1, 0.35, 1), [0.03, 0.03, 0.03], 0, 15, 12);
      solid(x - 7.6, x + 7.6, 0, 3.5, z - 1.3, z + 1.3);
    };
    tanker(143, 128, 1); tanker(145, 138, -1);
    petroControl(C, plant);
    // the jetty: loading arms over the water, a manifold, bollards, and a tanker that will never sail
    for (const az of [88, 100]) {
      B(224.6, 1.8, az, 1.1, 3.6, 1.1, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: 224.6, z: az, r: 0.6, h: 3.6 });
      rot(226.2, 6.2, az, 0.5, 0.5, 6.4, [0.3, 0.2, 0.03], 0, 4, 0, Math.PI / 2, -0.95); rot(230.4, 7.4, az, 0.4, 0.4, 5.4, [0.3, 0.2, 0.03], 0, 4, 0, Math.PI / 2, 0.7);
      B(223.2, 4.4, az, 1.2, 1.2, 1.2, [0.2, 0.2, 0.2], 0, 4);
    }
    B(222, 0.45, 94, 1.2, 0.9, 20, [0.4, 0.2, 0.05], 0, 4); solid(221.4, 222.6, 0, 0.9, 84, 104);
    for (let bz = 70; bz <= 140; bz += 10) { B(227.2, 0.35, bz, 0.5, 0.7, 0.5, [0.12, 0.12, 0.13], 0, 4); WORLD.circles.push({ x: 227.2, z: bz, r: 0.3, h: 0.7 }); }
    { const hull = [0.1, 0.12, 0.14];
      B(237, 2.2, 108, 13, 9, 52, hull, 0, 8); B(237, -1.5, 108, 13.2, 1.6, 52.2, [0.3, 0.06, 0.05], 0, 4); B(237, 6.9, 108, 13.4, 0.4, 52.4, [0.2, 0.25, 0.22], 0, 4);
      rot(237, 2.6, 81.5, 9.2, 8.2, 9.2, hull, 0, 8, 0, Math.PI / 4, 0);
      B(237, 12.5, 129, 12, 11, 7, [0.6, 0.6, 0.58], 0, 8); for (let i = 0; i < 3; i++) B(237, 9.5 + i * 3, 125.45, 10, 0.7, 0.1, [0.9, 0.75, 0.5], i === 2 ? 1.6 : 0.3);
      B(237, 20, 131, 2.6, 5, 2.6, [0.1, 0.1, 0.12], 0, 4); B(237, 22.7, 131, 2.8, 0.5, 2.8, [0.8, 0.15, 0.1], 0.2, 4);
      for (const o of [-2.5, 0, 2.5]) C.getG().cyl(M4.trs(M, 237 + o, 7.6, 104, Math.PI / 2, 0, 0, 0.7, 40, 0.7), [0.35, 0.36, 0.33], 0, 4, 8);
      B(237, 14, 96, 0.3, 14, 0.3, SOOT, 0, 4); B(237, 21.2, 96, 0.4, 0.4, 0.4, NEON.red, 4); WORLD.halos.push({ p: [237, 21.2, 96], s: 1.6, c: [0.8, 0.05, 0.05] });

      solid(230.5, 243.5, -3, 20, 80, 136); }
    petroYard(C, plant);
    // odds and ends
    burnBarrel(198, 73); burnBarrel(126, 142.5);
    container(186, 128, true, 2); container(186, 134.5, true, 1); for (let i = 0; i < 12; i++) R();   // preserve the old crate draws
    dumpster(116, 70, 0);
    for (const [x, z] of [[186, 99.5], [150, 104], [196, 131]]) WORLD.steam.push([x, 0.1, z]);
    // the Docks gate
    for (const gx of [199.6, 212.4]) { B(gx, 4.5, 40.6, 0.5, 9, 0.5, [0.3, 0.2, 0.03], 0, 4); WORLD.circles.push({ x: gx, z: 40.6, r: 0.35, h: 9 }); }
    B(206, 9, 40.6, 13.4, 0.6, 0.6, [0.3, 0.2, 0.03], 0, 4); B(206, 10.3, 40.6, 9.4, 2.3, 0.4, [0.04, 0.04, 0.045], 0, 4);
    addSign(signTexture('REFINERY', '#ffb52e', 'seg'), 206, 10.3, 40.35, Math.PI, 9, 2.25, [1.4, 1.4, 1.4], 0, true);
    addSign(signTexture('PORT SEVEN', '#29e7ff', 'font'), 206, 10.3, 40.85, 0, 9, 2.25, [1.3, 1.3, 1.3], 0, true);
    WORLD.navBlocks.push({ x0: 227.4, x1: 260, z0: 80, z1: 160 });
    WORLD.supplies.push({ kind: 'terminal', x: 212.3, z: 124.6, ry: -Math.PI / 2, d: 'refinery' }, { kind: 'cache', x: 114.5, z: 128, d: 'refinery' }, { kind: 'cache', x: 222, z: 69.5, d: 'refinery' });
    // on the skyline: the flare stack, the far tank farm and two cooling towers breathing steam
    setG('far');
    { const g = C.getG(), fx = 172, fz = 158;
      g.cyl(M4.trs(M, fx, 23, fz, 0, 0, 0, 1.6, 46, 1.6), [0.4, 0.4, 0.4], 0, 4, 12); g.cyl(M4.trs(M, fx, 46.3, fz, 0, 0, 0, 2.2, 0.6, 2.2), [0.2, 0.2, 0.2], 0, 4, 12);
      for (let i = 0; i < 12; i++) B(fx, 3 + i * 3.6, fz - 0.7, 0.9, 0.1, 0.1, [0.9, 0.1, 0.08], 0.2, 0);
      for (const a of [0.5, 2.6, 4.7]) C.getG().box(M4.align(M, fx, 40, fz, fx + Math.cos(a) * 26, 0, fz + Math.sin(a) * 26, 0.05, 0.05), SOOT, 0, 4);
      WORLD.flares.push([fx, 46.9, fz]); WORLD.halos.push({ p: [fx, 48.5, fz], s: 9, c: [1.1, 0.5, 0.12] }); WORLD.lights.push({ p: [fx, 44, fz], r: 40, c: [2.2, 1.0, 0.3] }); }
    for (const row of [[122, 168, 9, 12, 103], [150, 172, 11, 15, 104], [196, 166, 8, 11, 105], [218, 176, 10, 13, 106]])
      petroStorage(C, plant, ...row, true);
    petroSkyline(C);
    for (const [x, z] of [[128, 212], [204, 206]]) {
      C.getG().lathe(pT(PM.a, x, 0, z), [[18, 0], [15.5, 9], [12.6, 24], [11.8, 33], [12.4, 41], [13.2, 46]], [0.3, 0.3, 0.29], 0, 16, 36, false, false);
      C.getG().lathe(pT(PM.a, x, 0, z), [[12.9, 46], [12.1, 41], [11.5, 33], [12.3, 24], [15.2, 9], [17.7, 0]], [0.06, 0.06, 0.065], 0, 16, 36, false, false);   // the inside wall
      WORLD.plumes.push([x, 46, z, 11]);
    }
    setG('props');
  }
  buildNexus(C);
}
