// Offline geometry and projection checks. No GPU or third party packages.
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=k=>fs.readFileSync('src/'+k+'.js','utf8').replaceAll('\r','');
const section=(k,a,b)=>{
  const t=src(k),i=t.indexOf(a),j=t.indexOf(b,i+1);
  assert.ok(i>=0&&j>i,a+' to '+b);
  return t.slice(i,j);
};
const stats=new Function('assert',[
  section('engine',"'use strict';",'/* ---------------- renderer'),
  section('engine','let GEO_EMIT','  build() {'),
  ` build(){return {v:this.v,i:this.i,scale(x,y,z){
      for(let k=0;k<this.v.length;k+=11){this.v[k]*=x;this.v[k+1]*=y;this.v[k+2]*=z}
    }}}
   }
   const MESH={};`,
  section('bow','const LIMB_L','function bowStartDraw'),
  src('bow-hardware'),
  `let faces=0;
   for(const [name,{v,i}] of Object.entries(MESH)){
     assert.ok(i.length>=90&&v.length%11===0&&i.length%3===0,name);
     assert.ok(v.every(Number.isFinite)&&i.every(k=>Number.isInteger(k)&&k>=0&&k*11<v.length),name);
     for(let k=0;k<v.length;k+=11){
       assert.ok(Math.hypot(...v.slice(k,k+3))<=1.2,'unexpected scale '+name);
       assert.ok(Math.abs(Math.hypot(...v.slice(k+3,k+6))-1)<.003,'bad normal '+name);
     }
     faces+=i.length/3;
   }
   assert.ok(faces<90000,'rig complexity');
   for(const b of [-.2,0,.5,1,1.1]){
     let y=.211,z=.011;
     for(let i=0;i<4;i++){
       const th=LIMB_REST[i]+LIMB_BEND[i]*b;
       y+=LIMB_L[i]*Math.cos(th);z+=LIMB_L[i]*Math.sin(th);
     }
     assert.ok(y>.49&&y<.59&&z>.06&&z<.245,'limb envelope '+b);
   }
   return {assemblies:Object.keys(MESH).length,faces};`
].join('\n'))(assert);
const projection=new Function('assert',[
  section('engine',"'use strict';",'/* ---------------- renderer'),
  'const FIELD_CAM={};',
  section('camera','function cameraFov','function setOptics'),
  section('camera','function lensProject','function reticlePosition'),
  `let error=0,points=0;
   for(const k of [0,.048,.08,.105,.158])for(const [w,h] of [[3840,2160],[1280,720],[3440,1440],[820,1080],[1080,1080]]){
     Object.assign(FIELD_CAM,{k,aspect:w/h});
     for(const f of [48,60,78,94]){
       const magnification=(1-k)*Math.tan(cameraFov(f)*Math.PI/360)/Math.tan(f*Math.PI/360);
       assert.ok(Math.abs(magnification-1)<1e-7);
     }
     for(let i=0;i<=80;i++)for(let j=0;j<=80;j++){
       const x=(i-40)/40,y=(j-40)/40,d=(x*x*w*w+y*y*h*h)/(w*w+h*h);
       const ref=1-k+k*d;
       const mapped=ref*lensProject(x*ref,y*ref);
       error=Math.max(error,Math.abs(1-mapped)*Math.hypot(x*w,y*h)/2);
       points++;
     }
   }
   assert.ok(error<.002,'projection error in pixels '+error);
   return {points,error};`
].join('\n'))(assert);
console.log({stats,projection});
