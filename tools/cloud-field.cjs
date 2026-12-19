// Bake a sky hemisphere of optical depth, direct sunlight and skylight.
// Run with node tools/cloud-field.cjs [field|high|front] from repo root.
// One data texture per cloud deck, with no RGB sky colour.
// Horizontal panorama centre is the bearing of the sun. No visible azimuth seam.
// Density and lighting are computed offline, at runtime this costs two samples.
const sharp=require('sharp');
const {floor, min,max,sin,cos,PI,exp}=Math;
const N=512, layers=74, area=N*N, count=area*layers, W=4096,H=1024;
const sat=a=>Math.max(0,Math.min(1,a));
const smooth=a=>a*a*(3-2*a);
const step=(a,b,t)=>smooth(sat((t-a)/(b-a)));
const wrap=n=>n&511;
const mode=process.argv[2]||'field';
if(!['field','high','front'].includes(mode))throw Error('Choose field, high, or front');
const high=mode==='high',front=mode==='front';
let seed=high?18143:front?77994:56872;
const noiseTable=Float32Array.from({length:128**3},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function noise(x,y,z,f) {
  x=x*f/N;y=y*f/N;z=z*f/N;
  const i=floor(x),j=floor(y),k=floor(z), u=smooth(x-i),v=smooth(y-j),w=smooth(z-k);
  const a=(i%f+f)%f&127, b=(i+1+f)%f&127, c=((j%f+f)%f&127)<<7, d=((j+1+f)%f&127)<<7;
  const e=(k&127)<<14, g=(k+1&127)<<14,t=noiseTable;
  return ((t[e+c+a]*(1-u)+t[e+c+b]*u)*(1-v)+(t[e+d+a]*(1-u)+t[e+d+b]*u)*v)*(1-w)
    + ((t[g+c+a]*(1-u)+t[g+c+b]*u)*(1-v)+(t[g+d+a]*(1-u)+t[g+d+b]*u)*v)*w;
}
const field=new Float32Array(count), lit=new Float32Array(count),ambient=new Float32Array(count);
const blend=(a,b,c)=>a+(b-a)*c;
function bilinear(arr,off,x,y){
  const i=floor(x), j=floor(y),u=x-i,v=y-j;
  const a=wrap(i), b=wrap(i+1), c=off+wrap(j)*N, d=off+wrap(j+1)*N;
  return blend(blend(arr[c+a],arr[c+b],u),blend(arr[d+a],arr[d+b],u),v);
}
function sample(arr,x,y,h){
  const l=floor(h), off=l*area;
  return blend(bilinear(arr,off,x,y),bilinear(arr,off+area,x,y),h-l);
}
// A broken layer of stratocumulus with a flat condensation base. Cellular
// lobes accumulate along a low-frequency front. Turbulence eats the margins.
let active=0;
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const t=x+y*N,warp=noise(x,y,37,8);
  // High rippled cloud streets stretch perpendicular to the morning
  // sun. The thicker storm front breaks into ragged lower rolls.
  const cover=high?
    .52*noise(x+warp*43,y+warp*13,39,7)+.21*noise(x+warp*15,y*2,82,12)+
    .17*noise(x,y*3+warp*13,14,13)+.1*noise(x,y,93,58):
    front?.55*noise(x+warp*27,y+warp*35,42,4)+.23*noise(x+warp*19,y,37,9)+
    .16*noise(x,y+warp*6,72,29)+.06*noise(x,y,93,58):
    .52*noise(x+warp*57,y,124,5)+.25*noise(x,y+warp*23,5,12)+.14*noise(x,y,72,21)+.09*noise(x,y,93,52);
  const base=high?19+(warp-.5)*16:front?9+(warp-.5)*16:5+(warp-.5)*8;
  const top=base+(high?2:3)+(high?18:front?49:56)*step(.29,.79,cover);
  const amount=cover+(high?-.038:front?.041:.008);
  for(let k=1;k<layers-1;k++){
    const h=(k-base)/(top-base);
    if(h<0 || h>1)continue;
    const ax=x+warp*18-k*(high?.85:front?.61:.28), ay=y+warp*17+k*(high?.27:.13);
    const n=.32*noise(ax,ay,k,13)+.24*noise(ax,ay,k,29)+.18*noise(ax,ay,k,52)+
      .132*noise(ax,ay,k,92)+.081*noise(ax,ay,k,158)+.047*noise(ax,ay,k,247);
    const d=step(.006,.143,h)*step(1,.41,h)*(n-.45+(amount-.535)*1.29+.085);
    const rho=step(.015,.284,d);
    field[t+k*area]=rho;
    if(rho)active++;
  }
}
console.log('Active voxels',active,'of',count);
// Integrate extinction down the sun vector, then straight down for diffuse
// illumination. Store transmittances halfway through each voxel.
const optical=new Float32Array(count);
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let tau=0;
  for(let k=layers-2;k>=0;k--){
    const i=x+y*N+k*area, v=field[i]*.25;
    ambient[i]=.15+.60*exp(-.34*(tau+v*.5))+.25*k/layers;
    tau+=v;
  }
}
for(let k=layers-2;k>=0;k--)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=x+y*N+k*area, v=field[i]*.625;
  const ray=bilinear(optical,(k+1)*area,x+(high?4.09:front?1.83:2.36),y);
  optical[i]=ray+v;
  lit[i]=.78*exp(-(ray+.5*v))+.22*exp(-.18*(ray+.5*v));
}
const buffer=Buffer.alloc(W*H*3);
let avg=0;
for(let j=0;j<H;j++){
  const a=(j+.5)/H*PI/2, dh=sin(a), ds=cos(a);
  // Ray from below a cloud deck 106 voxels above the camera. At the very
  // horizon a short path is enough, with residual opacity fading into air.
  const low=max(.042,dh), dt=1.05+low*.4;
  for(let i=0;i<W;i++){
    const angle=((i+.5)/W-.5)*PI*2, dx=ds*cos(angle),dy=ds*sin(angle);
    const x0=high?343.2:front?72.8:169.2, y0=high?126.1:front?303.3:48.8;
    let sun=0, sky=0, tr=1;
    const jitter=(noiseTable[(i+j*W)&2097151]-.5)*.82;
    for(let k=(jitter+.5)*dt*low;k<layers-1 && tr>.004;k+=dt*low){
      const L=((high?187:front?101:143)+k)/low,x=x0+dx*L,y=y0+dy*L;
      let rho=sample(field,x,y,k);
      if(rho<=.0001)continue;
      if(rho<.87){
        const v=noise(x+154,y+97,k,326)*.54+noise(x,y,k,634)*.29+noise(x+2,y+4,k+7,1259)*.17;
        rho=sat(rho+(v-.54)*Math.min(.95,rho*9));
      }
      const al=1-exp(-dt*(high?.225:front?.304:.25)*rho), weight=tr*al;
      sun+=weight*sample(lit,x,y,k);
      sky+=weight*sample(ambient,x,y,k);
      tr*=1-al;
    }
    // Turbulence at the front of the column breaks up the bright silver lining.
    const b=(j*W+i)*3;
    buffer[b]=Math.round(255*(1-tr));
    buffer[b+1]=Math.round(255*sat(sun));
    buffer[b+2]=Math.round(255*sat(sky));
    avg+=1-tr;
  }
}
console.log('Mean coverage',avg/(W*H));
sharp(buffer,{raw:{width:W,height:H,channels:3}}).webp({quality:94,effort:6,smartSubsample:true}).toFile('textures/cloud-'+mode+'.webp').then(console.log);
