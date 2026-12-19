// Browser decode, wall direction, intensity and the temporal response while
// emerging from shade. Run using test/rebirth.cjs with LOOK=photo.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const report=await p.evaluate(async()=>{
    const N=NQ,S=N.SKY_VOLUME,image=N.occMap().image;
    if(S.state!=='ready'||image.depth-2!==S.layer.value||!S.ready.value||S.sky.length!==418*559)
      throw Error('Incomplete street lighting');
    const sample=(x,z,k=1)=>{
      const i=Math.floor(x+154)+(k%2)*418,j=Math.floor((z+230.5)*4/3)+(k>>1)*559;
      const a=((image.height*S.layer.value+j)*image.width+i)*4;
      const [r,g,b,c]=image.data.subarray(a,a+4);
      if(k===1&&b!==S.sky[(j%559)*418+i%418])throw Error('Different CPU/GPU sky');
      return {x:r-127,z:g-127,sky:(b/233)**2,bounce:(Math.max(0,c-117)/137)**2/3.152};
    };
    const road=sample(0,116),plaza=sample(0,18),under=sample(0,77),hall=sample(-112,111),edge=sample(0,83);
    const roof=[0,1,2,3].map(k=>sample(16,91,k));
    const previous=performance.now,frames=[];
    try{
      let t=2100000;
      performance.now=()=>t;
      resetScene([0,62,Math.PI,-.02]);N.EYE.live=true;N.EYE.look=null;
      Object.assign(N.WX,{state:'dry',forced:'dry',precip:0,snow:0,cover:0,flash:0});
      N.DREAD.next=500;N.DREAD.on=false;N.DBG.noVM=false;
      N.PR.k=1;
      for(let n=0;n<268;n++){
        const z=62+Math.max(0,Math.min(n-20,187))*.21;
        N.pose({...home,z});t+=50;N.renderOnce();
        const {shade,inside,scale}=N.EYE;
        const meter=n%9===0||n===267?await N.GPOST.meter.sample():null;
        frames.push({z,shade,inside,scale,meter});
      }
      // Simulate a missing optional WebP. It must not poison the shared
      // sampler, the pre-existing six maps or the fallback exposure.
      N.EYE.live=false;S.ready.value=0;N.pose({...home,z:76});N.renderOnce();
      const off={shade:N.EYE.shade,scale:N.EYE.scale,bytes:snap().length,street:N.STREET_LIGHT.ready.value};
      S.ready.value=1;N.renderOnce();
      const on={shade:N.EYE.shade,scale:N.EYE.scale,bytes:snap().length};
      return {road,plaza,under,hall,edge,roof,frames,off,on,error:N.renderer.backend.gl?.getError()||0};
    }finally{performance.now=previous;S.ready.value=1;N.EYE.live=false}
  });
  save('sky-volume',report);
  const {road,plaza,under,hall,edge,roof,frames,off,on,error}=report;
  const peak=Math.max(...frames.map(f=>f.scale)),delta=Math.max(...frames.slice(1).map((f,i)=>Math.abs(f.scale-frames[i].scale)));
  console.log({road,plaza,under,hall,edge,peak,delta,off,on});
  assert.equal(error,0);
  assert.ok(road.sky>plaza.sky&&plaza.sky>under.sky&&under.sky>hall.sky&&road.sky>.5&&hall.sky<.065);
  assert.ok(edge.z>26&&edge.z>edge.x);
  assert.ok(roof.length===4&&roof[3].sky>roof[1].sky+.19);
  assert.ok(frames.every(r=>r.inside===0&&Number.isFinite(r.shade)&&r.shade>=0&&r.shade<=1));
  assert.ok(frames.filter(f=>f.meter).every(f=>f.meter.every(Number.isFinite)&&f.meter[0]>0&&f.meter[1]>.72&&f.meter[1]<1.61));
  assert.ok(peak>1.2&&peak<1.45&&frames.at(-1).scale<1.01&&delta<.059);
  assert.ok(off.shade===0&&off.scale===1&&off.street===1&&on.scale>1.28&&off.bytes>15000&&on.bytes>15000);
};
