// Verify blossom attachments against generated branch centrelines.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=x=>fs.readFileSync('src/'+x+'.js','utf8').replaceAll('\r','');
const E=load('engine'),P=load('props');
const subset=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const {WORLD,propSakura,Geo,mulberry}=new Function([
  subset(E,"'use strict';",'/* ---------------- renderer'),
  subset(E,'let GEO_EMIT','  build() {')+'}',
  P.split('\n').filter(l=>/^const (PM |pT |DARK )/.test(l)).join('\n'),
  'const WORLD={halos:[],blossoms:[],circles:[],petals:[]};',
  subset(P,'const SAKURA_LOD','// a plain (non-blossom) tree'),
  'return {WORLD,propSakura,Geo,mulberry}'
].join('\n'))();

const logs=[];let total=0,maxGap=0,triangleCount=0;
for(let d=0;d<4;d++)for(let k=0;k<8;k++){
 const seed=17891+d*97+k*993,R=mulberry(seed),x=-17+k*7.38,z=171+5.02*k;
 const g=new Geo(),tubes=[],tube=g.tube.bind(g);
 g.tube=(points,radii,color,e,mat,...args)=>{
   if(mat===12&&points.length===3&&Math.abs(radii[0]-.016*size)<1e-9)tubes.push(points);
   return tube(points,radii,color,e,mat,...args);
 };
 const cards=WORLD.blossoms;cards.length=0;WORLD.circles.length=0;
 const size=.77+.139*k,planter=k%4===1;
 propSakura(g,R,x,z,size,planter,null,d,true);
 assert.equal(WORLD.circles.length,planter?2:1);
 assert.ok(cards.length>12&&cards.length%12===0&&g.v.every(Number.isFinite));
 logs.push(Math.round(R()*1e9));
 assert.ok(tubes.length>0);
 const sprays=cards.length/12/tubes.length;
 assert.ok(Number.isInteger(sprays)&&sprays>=5);
 for(let j=0;j<cards.length;j+=12){
   const p=cards.slice(j,j+3),a=cards.slice(j+3,j+6);
   assert.ok(Math.abs(Math.hypot(...a)-1)<1e-8&&cards[j+6]>.01);
   const branch=tubes[Math.floor(j/(12*sprays))];
   const gap=(u,v)=>{
     const dir=v.map((e,l)=>e-u[l]),seg=Math.hypot(...dir);
     const k=dir.reduce((s,q,i)=>s+q*(p[i]-u[i]),0)/Math.max(seg*seg,1e-16);
     return Math.hypot(...dir.map((e,l)=>p[l]-u[l]-e*Math.min(1,Math.max(k,0))));
   };
   const dist=Math.min(gap(branch[0],branch[1]),gap(branch[1],branch[2]));
   assert.ok(dist<1e-8,'detached spray');maxGap=Math.max(maxGap,dist);
 }
 total+=cards.length/12;
 let wraps=0;
 for(let h=0;h<g.v.length;h+=11){
   assert.notEqual(g.v[h+10],14,'old solid blossom core');
   if(g.v[h+10]>12&&g.v[h+10]<12.5){
     assert.ok(g.v[h+9]<-.04&&g.v[h+9]>-3.99,'bark attribute collision');
     wraps++;
   }
 }
 assert.ok(wraps>60);
 triangleCount+=g.i.length/3;
}
// The next seeded district draw must be unchanged by the new geometry.
assert.deepEqual(logs,[
 965952571,926309562,612692668,225165087,247399352,301101549,964950871,719438339,
 541955317,282359478,175695164,399517540,651126173,769943921,467171709,115552509,
 244121217,672336272,624613779,516524437,557913874,934647364,601469203,660884066,
 639315034,818861464,456699555,713163568,495819356,297286846,249886947,754321379
]);
console.log({trees:logs.length,triangles:triangleCount,sprays:total,maxGap});
