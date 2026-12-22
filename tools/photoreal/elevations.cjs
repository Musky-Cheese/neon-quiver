// The six cubemap bands leave 240 independent 48 by 64 gaps. The
// inner 44 by 60 pixels hold an elevation tile, with two guard texels
// for bilinear filtering and the atlas encoder.
const W=1536,H=3456,cols=8,rows=5,tw=44,th=60;
function tileAddress(i){
  const row=i<192?(i>>4)*256+192:3136+((i-192)>>4)*128;
  return [i%16*96+48,row];
}
function packLevel(dst,face,lod,src,width,height){
  const start=face*57+[0,40,52,56][lod];
  const nx=Math.ceil(width/tw),ny=Math.ceil(height/th);
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const [a,b]=tileAddress(start+y*nx+x);
    for(let v=0;v<64;v++)for(let u=0;u<48;u++){
      const cx=Math.max(0,Math.min(width-1,x*tw+u-2)),cy=Math.max(0,Math.min(height-1,y*th+v-2));
      const ii=(cy*width+cx)*3,j=((b+v)*W+a+u)*3;
      dst[j]=src[ii];dst[j+1]=src[ii+1];dst[j+2]=src[ii+2];
    }
  }
}
// A pixel covers an exact rectangle of the supersampled scene. Integrate
// in radiance space so a thin bright sign keeps its energy in rough glass.
// The last 37 rows have a fractional footprint (300 / 8 is not integral).
function filterLevels(raw,width,height){
  const W=width*3,H=height*3,stride=W+1;
  if(raw.length!==W*H*3)throw Error('Missing elevation');
  const levels=[0,1,2,3].map(lod=>{
    const w=width>>lod,h=height>>lod;
    return {lod,w,h,rgb:Buffer.alloc(w*h*3)};
  });
  // Column and row zero stay clear. Every other entry is the integral
  // up to this corner, in the units of the cubed atlas code.
  const table=new Float64Array((H+1)*stride);
  const integral=(x,y)=>{
    const low=Math.min(H-1,Math.floor(y)),t=y-low;
    const k=low*stride+x;
    return table[k]+(table[k+stride]-table[k])*t;
  };
  for(let c=0;c<3;c++){
    for(let y=0;y<H;y++){
      let sum=0;
      for(let x=0,i=3*y*W+c,j=(y+1)*stride+1;x<W;x++,i+=3,j++){
        const v=raw[i];
        sum+=v*v*v;
        table[j]=table[j-stride]+sum;
      }
    }
    for(const {w,h,rgb} of levels){
      const dx=W/w,dy=H/h;
      for(let y=0;y<h;y++){
        const low=y*dy,high=(y+1)*dy;
        let prev=0;
        for(let x=0;x<w;x++){
          const p=(x+1)*dx;
          const total=integral(p,high)-integral(p,low);
          const mean=(total-prev)/(dx*dy);
          rgb[3*(y*w+x)+c]=Math.round(Math.cbrt(Math.max(0,mean)));
          prev=total;
        }
      }
    }
  }
  return levels;
}
async function elevation(p,k,atlas){
 if(atlas.length!==W*H*3)throw Error('Unexpected probe dimensions');
 const width=cols*tw,height=rows*th,w=width*3,h=height*3;
 for(let face=0;face<4;face++){
  const base=await p.evaluate(async({w,h,face,k})=>{
   const {PL,AIR,envHide}=probeTools(),n=NQ,r=n.renderer,T=n.THREE;
   const wet=['neon','noir','blackout'].includes(k);
   const yaw=-face*Math.PI/2,x=42.5*Math.sin(yaw),z=42.5*Math.cos(yaw);
   // Align lights, shadows and weather to the street. The camera itself
   // stands on the opposite elevation at a nominal fourth-storey height.
   n.noLoop(true);n.clear();
   Object.assign(n.GAME,{toSpawn:0,intermission:true,interT:1e6,time:7});
   Object.assign(n.WX,{state:wet?'rain':'dry',forced:wet?'rain':'dry',snow:0,precip:wet?.61:0,wet:wet?1:.34,cover:0,flash:0});
   const pose={x:-x*.531,z:-z*.531,yaw,pitch:.354,y:0,vmIn:1,vx:0,vy:0,vz:0,grounded:true};
   n.pose(pose);n.run(10);n.pose(pose);
   n.DREAD.on=false;n.DREAD.next=1e7;n.DREAD.outage.value.set(0,0,0,0);
   n.PR.k=1;n.DBG.noVM=true;n.HUDVIS.on=false;
   for(let i=0;i<5;i++)n.renderOnce();
   PL[0].intensity=0;AIR.col[0].set(0,0,0,0);
   const near=76,far=1289,c=new T.PerspectiveCamera(94,1,near,far);
   c.coordinateSystem=r.coordinateSystem;c.position.set(x,16,z);
   c.rotation.set(0,yaw,0,'YXZ');c.updateMatrixWorld();
   const scale=near/85;
   c.projectionMatrix.makePerspective(-43*scale,43*scale,105*scale,-16*scale,near,far,r.coordinateSystem);
   c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
   const prev=r.getRenderTarget(),rt=new T.RenderTarget(w,h,{type:T.HalfFloatType});
   const ek=n.NQU.uEnvK.value;
   n.NQU.uEnvK.value=0;
   let data;
   try{
    envHide(true);r._nodes.nodeFrame.update();
    r.setRenderTarget(rt);r.clear(true,true,false);r.render(n.scene,c);
    data=await r.readRenderTargetPixelsAsync(rt,0,0,w,h);
   }finally{
    r.setRenderTarget(prev);envHide(false);rt.dispose();n.NQU.uEnvK.value=ek;
   }
   if(!(data instanceof Uint16Array)||data.length!==w*h*4)throw Error('Expected RGBA16F');
   const buf=new Uint8Array(w*h*3),lin=T.DataUtils.fromHalfFloat;
   for(let m=0;m<w*h;m++)for(let a=0;a<3;a++){
    const v=lin(data[m*4+a]);buf[m*3+a]=Math.round(255*Math.min(1,Math.cbrt(Math.max(0,v)/6)));
   }
   let result='';
   for(let i=0;i<buf.length;i+=24576)result+=String.fromCharCode(...buf.subarray(i,i+24576));
   return btoa(result);
  },{w,h,face,k});
  const raw=Buffer.from(base,'base64');
  const levels=filterLevels(raw,width,height);
  if(!levels[0].rgb.some(v=>v>27))throw Error('Empty elevation '+k+' '+face);
  for(const {lod,w,h,rgb} of levels)packLevel(atlas,face,lod,rgb,w,h);
 }
}
module.exports={elevation,tileAddress,packLevel,filterLevels};
