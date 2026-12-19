// Run "node test/warrens.cjs" from a clean checkout. This isolates the
// authored courts and uses the same navigation, world index, player movement
// and collision code as the game. The sign canvas and audio are silent stubs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', 'src', name+'.js'),'utf8').replaceAll('\r','');
function between(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert(a >= 0 && b > a, 'Source moved. Check '+start+' … '+end);
  return source.slice(a,b);
}
const engine = read('engine'), world = read('world'), game = read('game');
const code = [
  between(engine, "'use strict'", 'const canvas'),
  between(engine, 'let GEO_EMIT','const MESH'),
  between(world,'const NAV =','function navIdx'),
  world.split('\n').find(line => line.startsWith('const NB_DI')),
  between(game,'function groundAt','/* ray vs static world'),
  between(game,'function updatePlayer','  const hs = Math.hypot(P.vx, P.vz)')+'}',
  between(read('zombies'),'function pushOutCircle','// closest-point distance'),
  read('architecture'), read('rebirth-nav'), read('courts'), read('rebirth-warrens'),
  `
  const pT = (m,x,y,z) => M4.trs(m,x,y,z,0,0,0,1,1,1);
  const WORLD_BOUNDS = {x0:-140, x1:226.5, z0:-220, z1:226};
  const WORLD = {signs:[],boxes:[],lights:[],circles:[],glass:[],indoor:[],fires:[],steam:[],petals:[],supplies:[]};
  const g = new Geo(), M = M4.create();
  const B = (x,y,z,sx,sy,sz,c,e=0,mat=0,ry=0) => g.box(M4.trs(M,x,y,z,0,ry,0,sx,sy,sz),c,e,mat);
  const INPUT = {keys:{},dx:0,dy:0}, SETTINGS={sens:1}, BOW={lagX:0,lagY:0}, HOOK={state:'idle'};
  const PLAYER = {}, EYE=1.62, CROUCH_DROP=.58;
  const zGrip=()=>1, waterAt=()=>0, updateHook=()=>false, hookLanded=()=>{}, AUD={land(){}};
  buildWarrens({B,getG:()=>g,setG:()=>{}});
  buildWorldSpatialIndex();
  const field = new FloorField(-140,-35,-68,37);
  ({WORLD, g, field, PLAYER, INPUT, updatePlayer});
  `
].join('\n');
const ctx = {
  document: {createElement: () => ({getContext: () => ({fillRect(){},strokeRect(){},fillText(){}})})},
  canvasTex: cv => cv,
};
const {WORLD,g,field,PLAYER,INPUT,updatePlayer} = vm.runInNewContext(code, ctx);
assert(g.i.length && g.i.every(k => Number.isInteger(k) && k>=0 && k<g.n));
assert(g.v.every(Number.isFinite), 'Non-finite vertex');
// The room lights top out at 1.91. Accidentally passing a material ID
// as emission lights up the entire street from an opaque plaster wall.
for (let i=9;i<g.v.length;i+=11) assert(g.v[i]<=2, 'Unexpected emission '+g.v[i]+' at vertex '+(i-9)/11);
for (const b of WORLD.boxes) assert(b.x0<b.x1 && b.y0<b.y1 && b.z0<b.z1,JSON.stringify(b));
field.flood(-89,0,0);
let upper = 0;
for (let i=0;i<field.height.length;i++) {
  if (field.height[i] < .01) continue;
  assert(field.parent[i]>=0,'Isolated elevated navigation cell '+field.cell[i]+' at height '+field.height[i]);
  upper++;
}
assert(upper>0);

let count=0;
function travel(route, fps, sprint) {
  const [[x,y,z]]=route;
  Object.assign(PLAYER,{x,y,z,vy:0,vx:0,vz:0,grounded:true,crouch:0,sink:0,stam:99,stamMax:99,speedMult:1,pitch:0,yaw:0});
  INPUT.keys = {KeyW:true, ShiftLeft:sprint};
  for (const [tx,ty,tz] of route.slice(1)) {
    // Steer to the waypoint, slow down at turns and let the feet settle.
    let t=0, d;
    while ((d=Math.hypot(tx-PLAYER.x,tz-PLAYER.z))>.25 && t++<fps*6) {
      PLAYER.yaw = Math.atan2(PLAYER.x-tx,PLAYER.z-tz);
      INPUT.keys.ShiftLeft=sprint && d>1;
      updatePlayer(1/fps);
    }
    const state = JSON.stringify({target:[tx,ty,tz],actual:[PLAYER.x,PLAYER.y,PLAYER.z],fps,sprint});
    assert(d<.26 && Math.abs(PLAYER.y-ty)<.44,state);
  }
  INPUT.keys={};
  for (let i=0;i<fps/2;i++) updatePlayer(1/fps);
  assert(PLAYER.grounded && Math.abs(PLAYER.y-route.at(-1)[1])<.02,'Unexpected landing '+JSON.stringify(PLAYER));
  count++;
}
for (const west of [false,true]) for (const s of [-1,1]) {
  const side=west?s<0:s>0;
  const Q=(u,y,v)=>[west?-132+u:-94-u,y,v*s];
  const path=side?[Q(-1.34,0,.3),Q(-1.34,3.3,7.97),Q(5.94,3.3,7.34)]
    :[Q(-1,0,4.64),Q(6.93,3.3,4.64),Q(6.93,3.3,7.34)];
  const steps=[...path,Q(14.85,6.6,7.34),Q(14.85,6.6,13.34),Q(23,6.6,13.34)];
  const flat=[...path,Q(5.91,3.3,7.34),Q(5.91,3.3,13.34),Q(23,3.3,13.34)];
  const lane=[Q(8.4,0,6.54),Q(8.4,0,13.34),Q(23,0,13.34)];
  const cross=west?[Q(6.92,3.3,7.34),Q(6.92,3.3,-7.34)]:[Q(14.84,6.6,7.34),Q(14.84,6.6,-7.34)];
  for (const route of [steps,flat,lane,cross]) {
    for (const fps of [30,60,120]) for (const sprint of [false,true]) {
      travel(route,fps,sprint);
      travel([...route].reverse(),fps,sprint);
    }
  }
}
console.log({triangles:g.i.length/3, boxes:WORLD.boxes.length, reachableUpperNodes:upper, passedRoutes:count});
