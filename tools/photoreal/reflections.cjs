// Run with test/rebirth.cjs and PROBE_BAKE=1. Write the four filtered CubeUV bands
// from Three's own 128px PMREM, in the same orientation as the runtime sampler.
const sharp=require('sharp'),fs=require('fs');
module.exports=async(p,save)=>{
 const W=768,H=1024,out='baked/reflections';
 fs.mkdirSync(out,{recursive:true});
 for(const k of (process.env.LOOKS||'photo,neon,noir,blackout,dawn,amber,smog').split(',')){
  await p.evaluate(k=>{NQ.SETTINGS.look=k;NQ.setTheme(k);resetScene([0,170,Math.PI]);NQ.renderOnce()},k);
  if(k==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready');
  const data=Buffer.alloc(W*H*3);
  for(let slot=0;slot<16;slot++){
   const b64=await p.evaluate(async slot=>{
    const {centres,cubeCam,envFace,pmrem,capRT,PL,AIR}=window.probeTools();
    const [x,y,z]=centres[slot];resetScene([x,z,0,0,y-1.6]);NQ.PR.k=1;
    // Settle the district, lights and shadow maps. Never bake the carried light.
    for(let j=0;j<10;j++)NQ.renderOnce();
    PL[0].intensity=0;AIR.col[0].set(0,0,0,0);
    cubeCam.position.set(x,y,z);
    for(let i=0;i<6;i++){NQ.renderer._nodes.nodeFrame.update();envFace(i)}
    const rt=pmrem.fromCubemap(capRT.texture);
    if(rt.width!==384||rt.height!==512)throw Error('unexpected PMREM dimensions');
    const rgba=await NQ.renderer.readRenderTargetPixelsAsync(rt,0,0,384,512);
    const buf=new Uint8Array(192*256*3);
    const lin=NQ.THREE.DataUtils.fromHalfFloat;
    for(const [size,ox,oy,dy] of [[64,0,256,0],[32,0,384,128],[16,0,448,192],[16,96,448,224]]){
     for(let j=0;j<size*2;j++)for(let i=0;i<size*3;i++)for(let c=0;c<3;c++){
      const v=lin(rgba[((oy+j)*384+ox+i)*4+c]);
      buf[((j+dy)*192+i)*3+c]=Math.round(Math.min(1,Math.cbrt(Math.max(v,0)/6))*255);
     }
    }
    rt.dispose();
    let s='';for(let a=0;a<buf.length;a+=24576)s+=String.fromCharCode(...buf.subarray(a,a+24576));return btoa(s);
   },slot);
   const buf=Buffer.from(b64,'base64');
   for(let j=0;j<256;j++)buf.copy(data,((Math.floor(slot/4)*256+j)*W+slot%4*192)*3,j*576,(j+1)*576);
  }
  const info=await sharp(data,{raw:{width:W,height:H,channels:3}}).webp({quality:96,smartSubsample:true}).toFile(out+'/'+k+'.webp');
  console.log(k,info.size);
 }
};
