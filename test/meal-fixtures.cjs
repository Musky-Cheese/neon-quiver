// Check torus winding against the actual stored vertex normals and
// validate the streamed meal geometry independently of Three.js.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=name=>fs.readFileSync(path.resolve(__dirname,'../src/'+name+'.js'),'utf8');
const engine=src('engine'),gait=src('strikes');
const source=[
  engine.slice(engine.indexOf("'use strict';"),engine.indexOf('/* ---------------- renderer')),
  engine.slice(engine.indexOf('let GEO_EMIT'),engine.indexOf('  build() {'))+'}',
  src('street-detail'),src('meal'),src('retail'),
  gait.slice(gait.indexOf('function zEase'),gait.indexOf('function zClear')),
  `const WORLD={signs:[],lights:[],circles:[]},canvasTex=c=>c;
  const ctx=new Proxy({},{get:()=>()=>ctx});
  const document={createElement:()=>({getContext:()=>ctx})};
  const ring=new Geo();ring.ring(null,[1,1,1],0,4,.046,.004,20,7);
  const layouts=[];
  for(const [x,w] of [[-12,9.117],[42,11],[146,11]]){
    const q=new Site(x,0,0,0,'counter');setNoodleCounter(q,{x,w,d:8});
    layouts.push(q.g);
  }
  return {WORLD,layouts,ring};`
].join('\n');
const {WORLD,layouts,ring}=new Function(source)();
let triangles=0;
for(const g of [ring,...layouts]){
  assert.ok(g.v.every(Number.isFinite));assert.ok(g.i.every(i=>Number.isInteger(i)&&i>=0&&i<g.n));
  triangles+=g.i.length/3;
  for(let k=0;k<g.i.length;k+=3){
    const a=g.i[k]*11,b=g.i[k+1]*11,c=g.i[k+2]*11,v=g.v;
    assert.ok(v[a+10]===v[b+10]&&v[b+10]===v[c+10],'mixed material on triangle '+k/3);
    if(g!==ring)continue;
    const dx=v[b]-v[a],dy=v[b+1]-v[a+1],dz=v[b+2]-v[a+2];
    const ex=v[c]-v[a],ey=v[c+1]-v[a+1],ez=v[c+2]-v[a+2];
    assert.ok((dy*ez-dz*ey)*v[a+3]+(dz*ex-dx*ez)*v[a+4]+(dx*ey-dy*ex)*v[a+5]>0,'inside-out ring');
  }
}
assert.ok(triangles<125000);
assert.ok(WORLD.signs.length>=8&&WORLD.signs.every(s=>s.m.every(Number.isFinite)));
console.log('Meal settings and ring normals',triangles,'triangles,',WORLD.signs.length,'printed surfaces');
