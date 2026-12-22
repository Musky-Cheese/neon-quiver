// node test/shaft-contact.cjs
// Translation has an analytic solution. Check articulated limbs against
// an independent point-to-segment sampler with a bracketed first contact.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync('src/'+name+'.js','utf8');
const zsrc=read('zombies');
const targets=[],step={n:1};
const {shaftTube,shaftBall,shotTrace,sampleShotVolumes}=new Function('ZOMBIES','STEPN',
  'const PROJ=[{stuck:false}],clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),lerp=(a,b,t)=>a+(b-a)*t;\n'+
  zsrc.slice(zsrc.indexOf('function segPointDist2'),zsrc.indexOf('/* -------- damage'))+
  read('shaft-contact')+'\nreturn {shaftTube,shaftBall,shotTrace,sampleShotVolumes}'
)(targets,step);
let seed=147243;
function random(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
const vector=k=>[random()*2-1,random()*2-1,random()*2-1].map(v=>v*k);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const point=(x,y,z)=>[x,y,z];
const translate=(a,k)=>a.map((x,i)=>i?x:x+k);
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
let cases=0,hits=0;
for(const hz of [20,30,60,144])for(const speed of [85.28,104])
for(const v of [-8,-5,5,8])for(const side of [-1,1])for(const r of [.19,.24,.085,.16])
for(const margin of [-.07,-.03,-.01,.01,.03,.07])for(let phase=0;phase<16;phase++){
  const dt=1/hz,at=(phase+.5)/16*dt,offset=side*(r+margin)*Math.hypot(v,speed)/speed;
  const x=offset-v*at,a=point(x,0,0);
  const p=point(0,0,speed*at),q=point(0,0,speed*(at-dt));
  const near=at-offset*v/(v*v+speed*speed);
  const t=margin<0?Math.max(0,near-Math.sqrt((r*r-(r+margin)**2)/(v*v+speed*speed)))/dt:Infinity;
  const low=point(x,-.31,0),high=point(x,.37,0);
  const ball=shaftBall(p,q,a,translate(a,v*dt),r);
  const limb=shaftTube(p,q,low,high,translate(low,v*dt),translate(high,v*dt),r);
  for(const contact of [ball,limb]){
    if(t===Infinity)assert.equal(contact,t);
    else{assert.ok(Math.abs(t-contact)<1.1e-8);hits++}
    cases++;
  }
}
// Vary both ends independently. Include collapsing segments.
let found=0,worst=0;
for(let i=0;i<8192;i++){
  const p=vector(1),q=vector(1),a=vector(.37),b=i%13===1?a:vector(.45);
  const c=add(a,vector(.35)),d=i%13===1?c:i%37===2?b:add(b,vector(.35)),r=.015+random()*.42;
  const t=shaftTube(p,q,a,b,c,d,r);
  function gap(f){
    let num=0,den=0;
    const X=[],U=[];
    for(let k=0;k<3;k++){
      const x=p[k]+f*(q[k]-p[k]),xa=a[k]+f*(c[k]-a[k]),xb=b[k]+f*(d[k]-b[k]);
      X[k]=x-xa;U[k]=xb-xa;num+=X[k]*U[k];den+=U[k]*U[k];
    }
    const u=den?Math.min(1,Math.max(0,num/den)):0;
    return Math.hypot(X[0]-u*U[0],X[1]-u*U[1],X[2]-u*U[2])-r;
  }
  assert.ok(!Number.isNaN(t));
  if(t!==Infinity){
    assert.ok(t>=0&&t<=1&&gap(t)<1e-7);
    found++;
  }
  for(let j=0;j<=256;j++){
    if(gap(j/256)>0)continue;
    let lo=Math.max(0,(j-1)/256),hi=j/256;
    for(let k=0;k<31;k++){
      const mid=(lo+hi)*.5;
      if(gap(mid)<=0)hi=mid;else lo=mid;
    }
    worst=Math.max(worst,Math.abs(t-hi));
    assert.ok(Math.abs(t-hi)<1e-7,'case '+i);
    break;
  }
  // Splitting the interval at any instant preserves the contact.
  const half=[lerp(p,q,.43),lerp(a,c,.43),lerp(b,d,.43)];
  const start=shaftTube(p,half[0],a,b,half[1],half[2],r);
  const joined=start!==Infinity?.43*start:.43+.57*shaftTube(half[0],q,half[1],half[2],c,d,r);
  assert.ok(joined===t||Math.abs(joined-t)<1e-7);
}
assert.ok(found>1000);
// A piercer or a fan can start a sweep in the middle of a frame.
// Only the remaining fraction of the movement belongs to that chord.
const far=[0,-9,0],z={type:'runner',_ps:0,x:.4,y:0,z:0,scale:1,head:[.4,1.6,0],
  core:far,a:far,b:far,hipL:far,knL:far,ftL:far,hipR:far,knR:far,ftR:far};
targets.push(z);
function sample(x,f,k){
  const out={t:Infinity,point:[]};
  shotTrace(z,[x,1.6,.37],[x,1.6,-.37],f,k,.74,out);
  return out;
}
sampleShotVolumes(.05);
z.x=0;z.head[0]=0;
const late=sample(0,.75,.25);
assert.equal(late.part,'head');
assert.ok(Math.abs(late.point[2])<1e-10);
assert.equal(sample(0,0,.25).t,Infinity);
assert.equal(sample(.35,.75,.25).t,Infinity);
assert.equal(sample(.35,0,.25).part,'head');
z.x=-6;z.head[0]=-6;
assert.equal(sample(-2.8,0,1).t,Infinity);
z.x=0;z.head[0]=0;
step.n++;
assert.equal(sample(.35,0,.25).t,Infinity);
console.log(cases,'straight sweeps,',hits,'contacts,',found,'rotating contacts, maximum timing fraction error',worst);
