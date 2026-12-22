// Run with test/rebirth.cjs and PROBE_BAKE=1. Write the four filtered CubeUV bands
// from Three's own 128px PMREM, in the same orientation as the runtime sampler.
const sharp=require('sharp'),fs=require('fs');
const {elevation}=require('./elevations.cjs');
module.exports=async(p,save)=>{
 const {tiles,W,H}=await p.evaluate(()=>{
   const {centres,tile,W,H}=window.probeTools();
   return {tiles:centres.map((_,i)=>tile(i)),W,H};
 });
 const out=process.env.PROBE_DEST||'baked/reflections';
 fs.mkdirSync(out,{recursive:true});
 for(const k of (process.env.LOOKS||'photo,neon,noir,blackout,dawn,amber,smog').split(',')){
  await p.evaluate(k=>{NQ.SETTINGS.look=k;NQ.setTheme(k);resetScene([0,170,Math.PI]);NQ.renderOnce()},k);
  await p.waitForFunction(()=>NQ.CLOUDS.state==='ready');
  if(k==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready');
  const data=Buffer.alloc(W*H*3),summary=[];
  if(tiles.length!==240)throw Error('Wrong number of cameras');
  for(let slot=0;slot<tiles.length;slot++){
   const b64=await p.evaluate(async ([slot,wet])=>{
    const {centres,cubeCam,envFace,pmrem,capRT,PL,AIR}=window.probeTools();
    const [x,y,z]=centres[slot];resetScene([x,z,0,0,y-1.6]);NQ.PR.k=1;
    NQ.DREAD.on=false;NQ.DREAD.next=1e7;NQ.DREAD.outage.value.set(0,0,0,0);
    NQ.DBG.noVM=true;NQ.HUDVIS.on=false;
    if(!wet)Object.assign(NQ.WX,{state:'dry',forced:'dry',snow:0,precip:0,wet:.34,cover:0,flash:0});
    // Settle the district, lights and shadow maps. Never bake the carried light.
    for(let j=0;j<7;j++)NQ.renderOnce();
    PL[0].intensity=0;AIR.col[0].set(0,0,0,0);
    cubeCam.position.set(x,y,z);
    for(let i=0;i<6;i++){NQ.renderer._nodes.nodeFrame.update();envFace(i)}
    const rt=pmrem.fromCubemap(capRT.texture);
    if(rt.width!==384||rt.height!==512)throw Error('unexpected PMREM dimensions');
    const rgba=await NQ.renderer.readRenderTargetPixelsAsync(rt,0,0,384,512);
    const small=slot>=96,width=small?96:192,height=small?128:256;
    const buf=new Uint8Array(width*height*3);
    const lin=NQ.THREE.DataUtils.fromHalfFloat;
    for(const [size,ox,oy,dy] of [[64,0,256,0],[32,0,384,128],[16,0,448,192],[16,96,448,224]]){
     if(small&&size===64)continue;
     for(let j=0;j<size*2;j++)for(let i=0;i<size*3;i++)for(let c=0;c<3;c++){
      const v=lin(rgba[((oy+j)*384+ox+i)*4+c]);
      buf[((j+dy-(small?128:0))*width+i)*3+c]=Math.round(Math.min(1,Math.cbrt(Math.max(v,0)/6))*255);
     }
    }
    rt.dispose();
    let s='';for(let a=0;a<buf.length;a+=24576)s+=String.fromCharCode(...buf.subarray(a,a+24576));return btoa(s);
   },[slot,['neon','noir','blackout'].includes(k)]);
   const buf=Buffer.from(b64,'base64'),small=slot>=96,w=small?96:192,h=small?128:256;
   const [x,top]=tiles[slot],y=top+(small?128:0);
   if(buf.length!==w*h*3||x+w>W||y+h>H)throw Error('Unpack '+slot);
   // Copy only occupied columns. The lower-right quadrant of a large
   // camera is shared with the upper band of another capture.
   for(let j=0;j<h;j++){
     const span=small||j<128?w:96;
     buf.copy(data,((y+j)*W+x)*3,j*w*3,(j*w+span)*3);
   }
   const count=w*h/2,hist=new Uint32Array(256);
   let sum=0,zero=0;
   for(let i=0;i<count*3;i+=3){
    const l=Math.round((buf[i]+buf[i+1]*2+buf[i+2])/4);
    hist[l]++;sum+=l;if(l<2)zero++;
   }
   let n=0,p99=0;while(n<count*.99&&p99<256)n+=hist[p99++];
   summary.push({slot,mean:sum/count,p99:p99-1,dark:zero/count});
   if(zero>count*.995)throw Error('Empty camera '+k+' '+slot);
   if(slot%48===47)console.log(k,slot+1,'/',tiles.length,new Date().toISOString());
  }
  save('captures-'+k,summary);
  // All six cube bands must be in place before filling their gaps.
  await elevation(p,k,data);
  const info=await sharp(data,{raw:{width:W,height:H,channels:3}}).webp({quality:96,smartSubsample:true}).toFile(out+'/'+k+'.webp');
  console.log(k,info.size);
 }
};
