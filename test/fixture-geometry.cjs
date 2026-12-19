// Exercise the same vertex writer as the browser. Only the canvas is stubbed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const src=name=>fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8');
const engine=src('engine'),source=[
  engine.slice(engine.indexOf("'use strict';"),engine.indexOf('/* ---------------- renderer')),
  engine.slice(engine.indexOf('let GEO_EMIT'),engine.indexOf('  build() {'))+'}',
  src('street-detail'),src('transit-detail'),src('hospital'),
  `const WORLD={signs:[],lights:[]},canvasTex=c=>c;
  const ctx=new Proxy({},{get:()=>()=>ctx});
  const document={createElement:()=>({getContext:()=>ctx})};
  const S=STREET_DETAIL;
  S.curtains.push([-117,0,121],[-91,4.2,133]);
  S.beds.push([-115,0,122,false],[-119,4.2,134,true]);
  S.desks.push([-107,0,104,5.95],[-91,4.2,101.8,5.72]);
  for(let line=1;line<=3;line++)for(let i=0;i<3;i++)
    S.coaches.push({x:i*15,y:.44,z:-148.75,angle:line===3?-Math.PI/2:0,index:i,line,lit:i!==0});
  publicTransitDetail();detailNexus();
  return {WORLD,S}`
].join('\n');
const {WORLD,S}=new Function(source)();
let triangles=0;
for(const [key,{g}] of S.batches){
  assert.ok(g.v.every(Number.isFinite),key+' invalid vertex');
  assert.equal(g.v.length,g.n*11);
  assert.ok(g.i.every(a=>a>=0&&a<g.n),key+' invalid index');
  triangles+=g.i.length/3;
}
for(const {m} of WORLD.signs)assert.ok(m.every(Number.isFinite));
assert.ok(WORLD.signs.length>12&&triangles>10000);
console.log({batches:S.batches.size,triangles,signs:WORLD.signs.length});
