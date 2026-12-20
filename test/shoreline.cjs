// node test/shoreline.cjs, from the game root. Use the real generators
// without WebGL. The independent support check tests the emitted triangles,
// including the seam of the loop and the two sides of a bent bank.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync('src/'+name+'.js','utf8').replaceAll('\r','');
const extract=(s,a,b)=>{
  const i=s.indexOf(a),j=s.indexOf(b,i+1);
  assert.ok(i>=0&&j>i,'source section '+a);
  return s.slice(i,j);
};
const E=load('engine'),B=load('sakura-banks'),P=load('props'),S=load('garden-stone'),W=load('sakura-water');
const {Geo,propPond,buildSakuraRiver,gardenPaving,quarry,mulberry,water}=new Function([
  extract(E,"'use strict';",'/* ---------------- renderer'),
  extract(E,'let GEO_EMIT','  build() {')+'}',
  'const SAKURA_WATER={level:.035,stones:[]},WORLD={boxes:[]};',
  extract(W,'function pondContour','function pondContactMap'),
  P.split('\n').filter(l=>l.startsWith('const PM ')||l.startsWith('const pT ')).join('\n'),
  extract(P,'const pHash =','function propSpot'),
  extract(B,'const SAKURA_POOL','function sakuraLilies'),
  extract(B,'function propPond','  for(const [x,z] of [[-19')+'}',
  extract(B,'function buildSakuraRiver','  // Split granite')+'}',
  extract(S,'function gardenRockFace','    // Clamps, footings').replace('function quarryStone(','function quarry(')+' }}',
  'function quarryStone(g,...a){g.quarry(...a)}',
  'function propBush(){} function sakuraWaterTri(){}',
  'return {Geo,propPond,buildSakuraRiver,gardenPaving,quarry,mulberry,water:SAKURA_WATER}'
].join('\n'))();

for(const area of ['path','loop','river','pond']){
  const R=mulberry(4628),g=new Geo(),rocks=[],faces=[];
  water.stones.length=0;
  // Record ranges, leaving both the generator and random draws intact.
  function mark(build){
    const i=g.i.length;
    build();
    let x=0,z=0;
    for(let p=i;p<g.i.length;p+=3){
      const id=g.i[p]*11;
      x+=g.v[id];z+=g.v[id+2];
    }
    rocks.push({i,end:g.i.length,x:x*3/(g.i.length-i),z:z*3/(g.i.length-i)});
  }
  g.blob=(...a)=>mark(()=>Geo.prototype.blob.call(g,...a));
  g.quarry=(...a)=>mark(()=>quarry(g,...a));
  if(area==='path')gardenPaving(g,R,[[0,165],[0,180],[.6,194],[0,208],[0,212.4]],2.2,.018);
  if(area==='loop'){
    const ring=Array.from({length:29},(_,i)=>[-11+Math.cos(i/28*Math.PI*2)*12.5,192+Math.sin(i/28*Math.PI*2)*9]);
    gardenPaving(g,R,ring,1.3,.018);
  }
  if(area==='pond')propPond(g,R,-11,192,9,6.5);
  if(area==='river')buildSakuraRiver(g,R);
  assert.ok(g.v.every(Number.isFinite)&&g.i.every(k=>k>=0&&k<g.n));
  const pt=k=>g.v.slice(g.i[k]*11,g.i[k]*11+3);
  let leaves=0,next=0;
  for(let p=0;p<g.i.length;p+=3){
    if(next<rocks.length&&rocks[next].i===p){p=rocks[next++].end-3;continue}
    const [x,y,z]=pt(p),[u,v,w]=pt(p+1),[s,h,t]=pt(p+2);
    const a=u-x,b=w-z,c=s-x,d=t-z,den=a*d-b*c;
    const at=g.i[p]*11,mat=g.v[at+10];
    if(mat>.31&&mat<.395){
      const nx=(v-y)*d-b*(h-y),ny=-den,nz=a*(h-y)-(v-y)*c;
      const dot=nx*g.v[at+3]+ny*g.v[at+4]+nz*g.v[at+5];
      assert.ok(dot>0&&Math.hypot(nx,ny,nz)>1e-9,'leaf winding');
      leaves++;
    }
    if(mat<15.5||mat>17.5||den>=-1e-11)continue;
    faces.push({x0:Math.min(x,u,s),x1:Math.max(x,u,s),z0:Math.min(z,w,t),z1:Math.max(z,w,t),
      height(X,Z){
        const m=((X-x)*d-(Z-z)*c)/den,n=((Z-z)*a-(X-x)*b)/den;
        return m>=-1e-6&&n>=-1e-6&&m+n<=1.000001?y+(v-y)*m+(h-y)*n:-Infinity;
      }});
  }
  for(const {i,end,x,z} of rocks){
    const near=faces.filter(f=>f.x0<x+.86&&f.x1>x-.86&&f.z0<z+.86&&f.z1>z-.86);
    let low=Infinity,high=-Infinity;
    for(let p=i;p<end;p++){
      const [u,y,v]=pt(p);
      let bed=area==='river'?(v>=160?.013:0):.012;
      for(const f of near)bed=Math.max(bed,f.height(u,v));
      low=Math.min(low,y-bed);high=Math.max(high,y-bed);
      if(low<0&&high>0)break;
    }
    assert.ok(low<=.00001&&high>0,area+' unsupported or buried stone '+[x,z,low,high]);
  }
  assert.ok(rocks.length>100&&faces.length>100);
  if(area==='pond'||area==='river')assert.ok(leaves>100);
  if(area==='pond'){
    assert.ok(water.stones.length>850);
    for(const contour of water.stones)assert.ok(contour.length>=3&&contour.flat().every(Number.isFinite));
  }
  console.log(area,rocks.length,'stones',leaves,'leaf triangles',water.stones.length,'pond contacts');
}
