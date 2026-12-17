// node test/central.cjs
// Isolated construction and collision tests. Exercise the production math,
// geometry builder, collision and flow fields without a browser or renderer.
// The separate rebirth.cjs browser run covers integration with neighbouring
// buildings, the actual input loop, rendered materials and shared cargo props.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = name => fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8').replaceAll('\r','');
const engine = source('engine'), world = source('world'), districts = source('districts');
function slice(text, first, last) {
  const start = text.indexOf(first), end = text.indexOf(last,start+first.length);
  assert.ok(start >= 0 && end > start, 'Update the fixture for '+first);
  return text.slice(start,end);
}
const fixture = [
  // The isolated district has no lake. Load the same navigation helpers as build.py.
  'const SAKURA_DEEP=[];', source('sakura-nav'),
  slice(engine, "'use strict';", '/* ---------------- renderer'),
  slice(engine, 'let GEO_EMIT', '  build() {')+'}',
  source('rebirth-rail'),
  districts.match(/const WORLD_BOUNDS = .*$/m)[0],
  slice(world,'const NAV =','// shortest-path distances'),
  world.match(/const NB_DI.*$/m)[0],
  slice(world,'function navNearestFree(','function navDistAt'),
  source('rebirth-nav'),
  source('zombies').match(/function pushOutCircle[\s\S]*?\n\}/)[0],
  source('game').match(/function groundAt[\s\S]*?\n\}/)[0],
  `const canvasTex = c => c, buildMinimap = () => {}, NEON = {mag: [1,.2,.8]};
   const document = {createElement: () => ({getContext: () => new Proxy({}, {get: () => () => {}})})};
   const WORLD = {boxes:[], circles:[], indoor:[], supplies:[], glass:[], signs:[],
     lights:[], navBlocks:[], fires:[], petals:[], steam:[]};
   const g = new Geo();
   GEO_EMIT = [];
   CENTRAL.train(g,7,25.125,-24,0,4);
   CENTRAL.yard(g, () => {});
   CENTRAL.station(g, () => {});
   CENTRAL.freight(g, () => {});
   CENTRAL.train(g,-99.25,.44,-102.25,3,3);
   CENTRAL.metroGates(g);
   buildWorldSpatialIndex();
   buildNav();
   return {WORLD, NAV, navIdx, FLOOR_NAV, g, pushOutCircle, groundAt};`
].join('\n');
const {WORLD,NAV,navIdx,FLOOR_NAV,g,pushOutCircle,groundAt} = new Function(fixture)();
assert.ok(g.v.every(Number.isFinite));
assert.ok(g.i.every(j => j >= 0 && j < g.n));
for (const b of WORLD.boxes) assert.ok(b.x1>b.x0 && b.y1>b.y0 && b.z1>b.z0);
for (const [x,z] of [[-.25,-86],[4.25,-148.75],[-.25,-148.75],[-99.25,-102.25],[4.25,-141]]) {
  assert.equal(NAV.block[navIdx(x,z)],0,'City flow field blocked at '+[x,z]);
}

// Flood from the centre train. The elevated bridges and the rear workshops
// must all connect. Count inaccessible elevated nodes across the entire field.
const f = FLOOR_NAV.fields.find(field => field.contains(0,-149));
f.flood(4.25,.44,-148.75);
for (const [x,y,z] of [[-.25,0,-111],[-20.25,.44,-148.75],[-15.25,5.4,-157],
  [16.25,5.4,-157],[-26,0,-205],[26,0,-205],[-50,0,-175]]) {
  const v = f.nearest(x,y,z);
  assert.ok(v>=0 && f.parent[v]>=0, 'No path from '+[x,y,z]);
}
for (let i=0; i<f.height.length; i++) {
  if (f.height[i]>.001) assert.ok(f.parent[i]>=0,'Isolated upper node '+f.cell[i]);
}

// Drive a 42 cm radius footprint at the game's two target speeds. Keep the
// actual gravity, floor query and player collision order. No jumps, teleports
// or path corrections during a run. The initial height uses spawn tolerance.
const paths = [
  ['ticket line to platform',-.25,-64,-.25,-144],
  ['east door crossing',4.25,-133,4.25,-181],
  ['west door crossing',-4.75,-133,-4.75,-181],
  ['gangways',-20.25,-148.75,20.25,-148.75],
  ['west stair bridge',-15.25,-111,-15.25,-189.05,5.4],
  ['inner escalator',14.25,-111,14.25,-194,5.4],
  ['outer escalator',16.25,-111,16.25,-194,5.4],
  ['flooded thresholds',-104,-97.75,-94,-97.75],
  ['Metro aisle',-99.25,-121,-99.25,-84],
  ['east bypass',28,-93,28,-181]
];
let runs = 0;
for (const [name,sx,sz,ex,ez,peak=.44] of paths) {
  for (const hz of [24,30,60,120]) for (const speed of [5.4,8.37]) for (const reverse of [false,true]) {
    const [x,z,a,b] = reverse ? [ex,ez,sx,sz] : [sx,sz,ex,ez];
    const p = {x,z,y:groundAt(x,z,.15,.26),grounded:true,vy:0};
    let high = p.y;
    for (let j=0; j<(Math.hypot(x-a,z-b)/speed+2)*hz; j++) {
      const d = Math.hypot(a-p.x,b-p.z);
      if (d<.04) break;
      p.x += (a-p.x)*Math.min(speed/hz/d,1);
      p.z += (b-p.z)*Math.min(speed/hz/d,1);
      p.vy -= 20/hz;
      p.y += p.vy/hz;
      const h = groundAt(p.x,p.z,p.y,.26);
      if (p.y<=h && p.vy<=0) {p.y=h;p.vy=0;p.grounded=true;}
      else if (p.y>h+.03) p.grounded=false;
      pushOutCircle(p,.42);
      high = Math.max(high,p.y);
    }
    assert.ok(Math.hypot(p.x-a,p.z-b)<.04 && Math.abs(high-peak)<.02,
      JSON.stringify({name,hz,speed,reverse,p,high}));
    runs++;
  }
}
console.log({runs,railTriangles:g.i.length/3,railLights:WORLD.lights.length,colliders:WORLD.boxes.length});
