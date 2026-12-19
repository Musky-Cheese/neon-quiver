// Deterministic surface channels. Run once with Node and sharp.
// Four periodic scalar fields, vertically packed to avoid chroma subsampling.
// Rasters have no source photography. Uses the spare alpha of four layers in
// the existing city array, so a textured wall never binds another sampler.
const sharp=require('sharp'),path=require('node:path');
const N=1024,S=N*N,mask=N-1,clamp=x=>Math.max(0,Math.min(1,x)),sat=x=>Math.round(255*clamp(x));
const output=Buffer.alloc(S*4),index=(x,y)=>(y&mask)*N+(x&mask);
let seed=695113;
function rand(){
  let t=seed=(seed+0x6d2b79f5)|0;
  t=Math.imul(t^(t>>>15),t|1);
  t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
}
function grid(w,h=w){
  const a=Float32Array.from({length:w*h},()=>rand());
  return (x,y)=>{
    x*=w/N;y*=h/N;
    const a0=Math.floor(x),b0=Math.floor(y);
    let u=x-a0,v=y-b0;u=u*u*(3-2*u);v=v*v*(3-2*v);
    const x0=(a0%w+w)%w,x1=(x0+1)%w,j=(b0%h+h)%h,j0=j*w,j1=(j+1)%h*w;
    const top=a[j0+x0]*(1-u)+a[j0+x1]*u,btm=a[j1+x0]*(1-u)+a[j1+x1]*u;
    return top+(btm-top)*v;
  };
}
const [n2,n4,n8,n16,n32,n64,n128,n256,n512]=[2,4,8,16,32,64,128,256,512].map(n=>grid(n));
const warp=grid(6),cross=grid(5),rain=grid(36,3),leak=grid(112,6),vein=grid(275,8),stripe=grid(468,17);
const cuts=new Float32Array(S),scuff=new Float32Array(S),film=new Float32Array(S);
function dab(buf,x,y,r,a,ratio=1,theta=0){
  const co=Math.cos(theta),si=Math.sin(theta),R=r*Math.max(1,ratio)+.52;
  for(let j=Math.ceil(y-R);j<y+R;j++)for(let i=Math.ceil(x-R);i<x+R;i++){
    const dx=i-x,dy=j-y,xp=dx*co+dy*si,yp=(dy*co-dx*si)/ratio;
    const k=index(i,j),l=clamp(r+.52-Math.sqrt(xp*xp+yp*yp));
    buf[k]=Math.max(buf[k],l*a);
  }
}
function fault(x,y,a,length,r,depth,amount){
  const bend=rand()-.5;
  let travelled=0;
  while(travelled<length){
    const size=2+rand()*11,left=1-travelled/length;
    const theta=a+(rand()-.5)*.81;
    a+=(rand()-.5)*.34+bend*.024;
    const weight=.73+.27*rand();
    for(let j=0;j<size;j++){
      x+=Math.cos(theta);y+=Math.sin(theta);
      const h=r*(.46+.54*left)*(.72+.58*rand());
      dab(cuts,x,y,h+2,weight*.18*amount);
      dab(cuts,x,y,h,weight*amount);
      if(rand()<.09)dab(cuts,x-4+rand()*8,y-4+rand()*8,.25+rand()*r*1.85,rand()*.72);
    }
    if(depth&&rand()<.085)fault(x,y,theta+(rand()<.5?-1:1)*(.6+rand()*.7),length*left*(.2+.4*rand()),r*.66,depth-1,amount*.88);
    travelled+=size;
  }
}
for(let i=0;i<21;i++)fault(rand()*N,rand()*N,rand()*6.28,100+rand()**3*645,.7+rand()**3*1.95,3,.78+rand()*.22);
for(let i=0;i<350;i++){
  const x=rand()*N,y=rand()*N,r=3+rand()**3*57,value=.16+rand()*.7;
  for(let j=0;j<22;j++){
    const t=rand()*6.28,d=rand()*r;
    dab(film,x+Math.sin(t)*d,y+Math.cos(t)*d,r*(.05+rand()**4*.57),value*(1-d/r*.66),.64,rand()*6.28);
  }
}
for(let i=0;i<49600;i++){
  dab(scuff,rand()*N,rand()*N,.32+rand()**7*2.82,.1+rand()*.78,.47+rand()*.6,rand()*6.28);
}
// Long scuffs in clusters, including very thin aggregate scratches.
for(let i=0;i<61;i++){
  const x=rand()*N,y=rand()*N,r=1+rand()**2*3,t=rand()*6.28,w=rand()*100+10;
  for(let j=0;j<8;j++){
    const d=rand()*32,l=rand()*w,a=rand()*.47;
    for(let k=0;k<l;k++)dab(scuff,x+d*Math.cos(t)+k*Math.sin(t),y+d*Math.sin(t)-k*Math.cos(t),r*rand(),a*(1-k/l));
  }
}
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const k=index(x,y),u=x+(warp(x,y)-.5)*153+(n16(x,y)-.5)*24+(n64(x,y)-.5)*8;
  const v=y+(cross(x,y)-.5)*167+(n32(x,y)-.5)*11+(n256(x,y)-.5)*5;
  const a=n2(u,v),b=n4(u,v),c=n8(u,v),d=n16(u,v),e=n32(u,v),f=n64(u,v);
  const fine=n128(x,y)*.41+n256(x,y)*.29+n512(x,y)*.19+rand()*.11;
  const strata=.15*a+.18*b+.14*c+.12*d+.12*e+.1*f+.19*fine;
  const mask=clamp((strata-.326)*3.2-.25*scuff[k]);
  const patina=clamp(.58*mask+.23*e+.19*fine-.4*scuff[k]+film[k]*.36);
  output[k]=sat(patina);
  output[k+S]=sat(cuts[k]*(.58+.72*fine)+.13*scuff[k]);
  const rx=x+4*(warp(x,y)-.5)+1.5*(n64(x,y)-.5);
  const drip=rain(rx,y)*.33+leak(rx,y)*.24+vein(rx,y)*.21+stripe(rx,y)*.13+.09*fine;
  output[k+S*2]=sat(.5+(drip-.5)*1.82+(c-.5)*.35-.22*scuff[k]);
  const basin=b*.16+c*.34+d*.14+e*.11+f*.08+a*.08+fine*.09;
  output[k+S*3]=sat(.44+(basin-.5)*1.61+film[k]*(.4+.43*d)-scuff[k]*.26+cuts[k]*.14);
}
sharp(output,{raw:{width:N,height:N*4,channels:1}}).webp({quality:92,effort:6,smartSubsample:true})
  .toFile(path.resolve(__dirname,'../textures/weathering.webp')).then(({size})=>console.log({size}));
