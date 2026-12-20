// node test/commerce.cjs
// Exercise market and port generation with optional GLBs unavailable. Use the
// same collision, math and flow-field code as the game. The browser integration
// test covers neighbouring districts, textures, optional GLBs and the HUD.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = name => fs.readFileSync(path.join(__dirname, '../src/' + name + '.js'), 'utf8').replaceAll('\r', '');
const engine = source('engine'), world = source('world'), districts = source('districts');
function slice(src, first, last) {
  const a = src.indexOf(first), b = src.indexOf(last, a + first.length);
  assert.ok(a >= 0 && b > a, 'Update fixture for ' + first);
  return src.slice(a, b);
}
const fixture = [
  // The isolated district has no lake. Load the same navigation helpers as build.py.
  'const SAKURA_DEEP=[];', source('sakura-nav'),
  slice(engine, "'use strict';", '/* ---------------- renderer'),
  slice(engine, 'let GEO_EMIT', '/* ---------------- Unit meshes'),
  source('props'), source('market-stock'), source('rebirth-market'), source('harbour'), source('rebirth-port'), source('rebirth-nav'),
  slice(world, 'const NAV =', '// shortest-path distances'),
  slice(world, 'function navNearestFree(', 'function navDistAt'),
  world.match(/const NB_DI.*$/m)[0],
  source('zombies').match(/function pushOutCircle[\s\S]*?\n\}/)[0],
  source('game').match(/function groundAt[\s\S]*?\n\}/)[0],
  slice(districts, 'const WORLD_BOUNDS', '  /* ---------------- RAIL YARD (north)'),
  slice(districts, '  /* ---------------- NIGHT MARKET (east)', '  /* ---------------- FREIGHT LINE (Rail'), '}',
  `const document = {createElement: () => ({getContext: () => new Proxy({}, {get: () => () => {}})})};
   const canvasTex = c => c, buildMinimap = () => {};
   const NEON = {mag:[1,.2,.8], lime:[.3,.6,.1], red:[1,.2,.2], cyan:[0,.7,1], amber:[1,.5,.1]};
   const WORLD = {boxes:[], circles:[], indoor:[], supplies:[], glass:[], signs:[], lights:[],
      navBlocks:[], fires:[], petals:[], steam:[], halos:[], treeSpots:[], propSpots:[], carSpots:[]};
   const g = new Geo(), m = M4.create(), R = mulberry(7);
   const no = () => {}, placeStreetAsset = no, placeRebirth = no, placeTransit = no, billboardTexture = no, signTexture = no, MARKET_ORDER = [];
   const C = {
     B: (x,y,z,w,h,d,c,e=0,mat=0,ry=0) => g.box(M4.trs(m,x,y,z,0,ry,0,w,h,d),c,e,mat),
     solid: (x0,x1,y0,y1,z0,z1) => WORLD.boxes.push({x0,x1,y0,y1,z0,z1}),
     R, r: (a,b) => a + R() * (b-a), getG: () => g, setG: no,
     lamp: (x,z) => propLamp(g,x,z), barrier: (x,z,r) => propBarrier(g,x,z,r),
     building: no, ghost: no, addSign: no,
   };
   GEO_EMIT = [];
   buildDistricts(C);
   for (const s of WORLD.supplies) supplyProp(g,s);
   buildWorldSpatialIndex();
   buildNav();
   return {WORLD, NAV, navIdx, g, COMMERCE, pushOutCircle, groundAt, clampPortEdge};`,
].join('\n');
const {WORLD, NAV, navIdx, g, COMMERCE, pushOutCircle, groundAt, clampPortEdge} =
  new Function('THREE', fixture)(require('../vendor/three.core.js'));
const prototypes = [...COMMERCE.recipes.values()].flat();
for (const geo of [g.build(), ...prototypes]) {
  const n = geo.attributes.position.count;
  assert.ok(n > 0 && Object.values(geo.attributes).every(a => a.count === n && a.array.every(Number.isFinite)));
  assert.ok(geo.index.array.every(i => i >= 0 && i < n));
}

// A topology change to even one fruit or bowl can shift later vertices in
// the shared visibility stream. Exercise the runtime guard before opening a browser.
const stalls = new Function('window', 'uniform', 'COMMERCE', `
  const ROOM_LIGHT = {plots:[0], layers:4}, STREET_LIGHT = {layers:4}, PUBLIC_LIGHT = {layers:5};
  ${source('stalls')}
  prepareStalls(COMMERCE);
  return STALL_LIGHT;
`)({}, () => ({}), COMMERCE);
assert.equal(stalls.layout, stalls.baked, 'Re-export and bake the updated market geometry');
assert.equal(stalls.stock.length, 26);
assert.equal(stalls.surfaces.length, 32);
assert.ok(stalls.vertices <= (stalls.height - stalls.firstRow) * stalls.width * 3);
assert.ok(fs.statSync(path.join(__dirname, '../baked/market', stalls.baked + '-0.webp')).size > 0);
for (const b of WORLD.boxes) assert.ok(b.x1>b.x0 && b.y1>b.y0 && b.z1>b.z0);
for (const kind of ['hauler', 'stacker', 'forklift']) {
  // Wheels must touch down on both sides at both axles. Ignore isolated
  // triangle vertices, which would pass a bounding-box-only height check.
  const v = COMMERCE.recipes.get(kind)[0].attributes.position;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    let n = 0;
    for (let i = 0; i < v.count; i++) {
      if (v.getX(i) * sx > 0.24 && v.getY(i) < 0.071 && v.getZ(i) * sz > 0.19) n++;
    }
    assert.ok(n >= 4, kind + ' wheel missing at ' + [sx, sz]);
  }
}
const points = [
  [78,0],[108,0],[137,0],[158,-4],[182,0],[202,0],[206.75,17.341],
  [218,-34],[218,0],[226,0],[230,0],[230,-34],[235,0],[235,-34],
  [235,21],[242,21],[248,21],[248,0],[248,-34],
];
for (const [x,z] of points) assert.equal(NAV.block[navIdx(x,z)], 0, 'No pursuit route to ' + [x,z]);
for (const [x,z] of [[156,0],[230,-9],[230,-26],[230,19],[242,8]]) {
  assert.equal(NAV.block[navIdx(x,z)], 1, 'Blocked area leak at ' + [x,z]);
}
for (const [x,y,z,expected] of [[229,1,-6,227.43],[232,1,-6,233.75],[229,3.4,-6,229],[229,.1,0,229],[229,.1,-34,229]]) {
  const p = {x,y,z};
  clampPortEdge(p);
  assert.equal(p.x, expected, 'Grapple landing at ' + [x,y,z]);
}
// Walk sections in both directions. Resolve the floor before wall pushout
// to match the player movement loop. A side snag or a missed stair fails.
const paths = [
  [73,0,145,0,0], [140,-3,175,-3,0], [140,3,175,3,0],
  [166,0,238,0,.36], [237,0,237,-34,.36], [237,-34,211,-34,.36],
  [235,-34,235,22,.36], [235,21.5,249,21.5,.36],
  [206.75,10,206.75,23,.145], [212.635,-34,212.635,-15,1.481],
  [212.635,6,212.635,25,1.481],
];
for (const [a,b,c,d,peak] of paths) for (const [x,z,tx,tz] of [[a,b,c,d],[c,d,a,b]]) {
  const p = {x,z,y:groundAt(x,z,.1,.26),grounded:true};
  const steps = Math.ceil(Math.hypot(tx-x,tz-z)/.08);
  const dx = (tx-x)/steps, dz = (tz-z)/steps;
  let top = p.y;
  for (let i = 1; i <= steps; i++) {
    p.x += dx; p.z += dz;
    p.y = groundAt(p.x,p.z,p.y,.26);
    pushOutCircle(p,.42);
    if (p.x > 226.5) clampPortEdge(p);
    top = Math.max(top,p.y);
    assert.ok(Math.hypot(p.x-x-dx*i,p.z-z-dz*i)<.12, 'Collision snag at ' + [p.x,p.z]);
  }
  assert.ok(Math.abs(top-peak)<.01, 'Missing crossing surface at ' + [x,z]);
}
console.log('Market and Port Seven passed', points.length, 'pursuit samples,', paths.length * 2,
  'walks, vehicle contact, water exclusions and', prototypes.length, 'procedural meshes.');
