// Sample the live archer meshes in bow space. Angles and cable routing
// come from the same call that submits instances to the viewmodel.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=k=>fs.readFileSync('src/'+k+'.js','utf8').replaceAll('\r','');
function block(k,a,b){
  const s=read(k), i=s.indexOf(a), j=s.indexOf(b,i+a.length);
  assert(i>=0&&j>i);return s.slice(i,j);
}
const {pose,B,M}=new Function('forearm',[
  block('engine',"'use strict';",'/* ---------------- renderer'),
  block('engine','let GEO_EMIT','  build() {')+
  'build(){return {v:this.v,i:this.i,scale(x,y,z){for(let j=0;j<this.v.length;j+=11){this.v[j]*=x;this.v[j+1]*=y;this.v[j+2]*=z}}}}}',
  block('game','const MPOOL','/* ---------------- settings'),read('bow'),read('fingers'),
  'const MESH={cyl:"wire"},MODEL={g_forearm:forearm},SETTINGS={camera:"steady"},upLv=()=>0;',
  read('bow-hardware'),
  'const PLAYER={fov:70,pitch:0,vmIn:1,reloadTime:.62};',
  'const I=M4.trs(M4.create(),0,0,0,0,0,0,1,1,1);',
  'forearm.v=[];for(let i=0;i<forearm.pos.length;i+=3)forearm.v.push(...forearm.pos.slice(i,i+3),0,0,0,0,0,0,0,0);',
  'for(const [name,g] of Object.entries(MESH))if(g.v)g.name=name;forearm.name="forearm";',
  'return {B:BOW,M:M4,pose(){mpi=VM_ITEMS.n=0;drawBowViewmodel(I,1,PLAYER);const k=M4.invert(poolM(),_bm);return VM_ITEMS.a.slice(0,VM_ITEMS.n).map(({m,mesh})=>({m:M4.mul(poolM(),k,m),g:mesh}))}};'
].join('\n'))(JSON.parse(fs.readFileSync('tools/sculpts/g_forearm.json','utf8')));
const mm=v=>v.map(t=>t*1000),lowest={};
let poses=0,checks=0,maxTangent=0;
const ends=({m})=>[-.5,.5].map(y=>mm(M.pt(m,0,y,0,[])));
const lastTurn=[-Infinity,-Infinity],length=[];
function camCheck(items,cables,state){
  const cams=items.filter(x=>x.g.name==='nqCam');
  assert.equal(cams.length,2);
  for(let i=0;i<2;i++){
    const sign=i?-1:1,axis=cams[i].m;
    const p=mm(Array.from(axis.slice(12,15)));
    for(const [tip,dest] of [[mm(B.contacts[i]),mm(B.restPoint)],...cables.slice(i*2,i*2+2)]){
      const y=tip[1]-p[1],z=tip[2]-p[2],u=dest[1]-tip[1],v=dest[2]-tip[2];
      assert(Math.abs(Math.hypot(y,z)-38)<.0002);
      const err=Math.abs(y*u+z*v)/(38*Math.hypot(u,v));
      maxTangent=Math.max(maxTangent,err);checks++;
      assert(err<.00001,'cord left the track at an angle');
    }
    if(state!=='drawing')continue;
    const tip=mm(B.contacts[i]),sp=mm(B.restPoint);
    const turn=sign*Math.atan2(-axis[9],axis[10]);
    assert(turn>lastTurn[i],'reversed wheel');
    lastTurn[i]=turn;
    const lift=Math.atan2(sign*(tip[1]-p[1]),tip[2]-p[2]);
    const lengthLeft=Math.hypot(...tip.map((x,k)=>x-sp[k]))-38*(turn+lift);
    length[i]??=lengthLeft;
    assert(Math.abs(length[i]-lengthLeft)<.0003,'slipped string');
  }
}
function vertices(item){
  const {g,m}=item,pts=new Float64Array(g.v.length/11*3),v=g.v;
  for(let i=0,j=0;i<v.length;i+=11){
    const x=v[i],y=v[i+1],z=v[i+2];
    for(let k=0;k<3;k++)pts[j++]=1000*(m[k]*x+m[4+k]*y+m[8+k]*z+m[12+k]);
  }
  return pts;
}
function distance(pts,a,b){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l=1/(x*x+y*y+z*z);
  let q=1e10;
  for(let i=0;i<pts.length;i+=3){
    const u=pts[i]-a[0],v=pts[i+1]-a[1],w=pts[i+2]-a[2];
    const k=Math.min(1,Math.max(0,(x*u+y*v+z*w)*l));
    q=Math.min(q,(u-k*x)**2+(v-k*y)**2+(w-k*z)**2);
  }
  return Math.sqrt(q);
}
const take=(label,d,id,name)=>{
  if(!lowest[label]||lowest[label].d>d)lowest[label]={d,id,name};
};
for(const recurve of [false,true]){
  for(const state of ['drawing','release','reload','swap']){
    const count=state==='release'?39:state==='drawing'?31:36;
    for(let i=0;i<=count;i++){
      const f=i/count,id=[recurve?'field':'compound',state,i].join(' ');
      Object.assign(B,{type:0,recurve,draw:state==='drawing'?f:0,relFrom:1,state:state==='swap'?'reload':state,
        t:state==='release'?f*.139:f,carryOld:state==='swap'&&f<.45,swapFrom:1,kick:state==='release'?Math.exp(-f*3):0});
      const items=pose(),wires=items.filter(x=>x.g==='wire');
      const hands=items.findIndex(x=>x.g.name==='nqBowPalm'),right=items.findIndex(x=>x.g.name==='nqDrawPalm');
      const handle=items.findIndex(x=>x.g.name==='nqCuff');
      assert(hands>0&&handle>hands&&right>handle&&wires.length>=(recurve?4:8),id);
      const cables=recurve?[]:wires.slice(0,4).map(ends);
      if(!recurve)camCheck(items,cables,state);
      // Include the actual post-release oscillation. The two wraps and
      // four wire segments retain their own transforms in the draw list.
      const string=items.slice(handle+1,right).filter(x=>x.g==='wire'||x.g.name==='nqServing').slice(0,6).map(v=>
        v.g==='wire'?ends(v):[-.044,.044].map(y=>mm(M.pt(v.m,0,y,0,[]))));
      assert.equal(string.length,6);
      poses++;
      for(let j=hands;j<items.length;j++){
        const {g}=items[j],name=g.name;
        if(!g.v||name==='nqServing')continue;
        if(j>handle&&j<right&&name!=='nqNocked')continue;
        const pts=vertices(items[j]);
        for(const [a,b] of cables){
          take(j<=handle?'cable grip':j>=right?'cable draw':'cable shaft',distance(pts,a,b),id,name);
        }
        if(j<=handle)for(const [a,b] of string)take((recurve?'field':'compound')+' string',distance(pts,a,b),id,name);
      }
    }
  }
}
// Distances in mm from centre lines to mesh vertices. Keep a margin
// above the radius of the serving and the thinner bus cables.
for(const key of ['field string','compound string'])assert(lowest[key].d>3,key);
for(const key of ['cable draw','cable grip','cable shaft'])assert(lowest[key].d>8,key);
console.log({poses,checks,maxTangent});console.table(lowest);
