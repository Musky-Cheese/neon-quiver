// Run with LOOK=photo through rebirth.cjs. Exercise the field after browser
// decode as well as eviction, rapid Look switching and both atlas resolutions.
const assert=require('node:assert/strict'),sites=require('../baked/reflections/sites.json');
module.exports=async(p,save)=>{
  const field=await p.evaluate(sites=>{
    const N=NQ,{width:w,height:h,data,depth}=N.occMap().image;
    const {walk,x0,z0,cell,w:stride}=N.NAV,B=N.NQU.uOccB.value,P=N.REFLECT;
    const offset=w*h*(depth-1)*4,nearest=(x,z)=>offset+4*(Math.floor((x-B.x)*2)+w*Math.floor((z-B.y)*2));
    if(!P.field||P.layer.value!==depth-1)throw Error('Missing field');
    const missed=[],active=new Set(),coaches=[];
    for(const [x,z,d] of [[-.25,-148.75,0],[-15.25,-148.75,0],[14.75,-148.75,0],
      [-15.25,-163.75,0],[-.25,-163.75,0],[-99.25,-117.25,1],[-99.25,-102.25,1],[-99.25,-87.25,1]]){
      for(const t of [-6,-3,0,3,6]){
        const i=nearest(x+(d?0:t),z+(d?t:0));
        const site=sites[data[i]];
        if(!site[0].endsWith(' car')||Math.hypot(site[1]-x,site[3]-z)>1.5||data[i+3]<220)
          throw Error('Rail aisle uses street reflections '+[x,z,d,t,site[0],data[i+3]]);
        coaches.push([x,z,d,t,data[i],data[i+3]]);
      }
    }
    let visited=0,small=0,overlap=0,tied=0;
    for(const k of walk){
      const i=nearest(x0+(k%stride+.5)*cell,z0+(Math.floor(k/stride)+.5)*cell);
      if(i<offset||i>=data.length||data[i]>=sites.length||data[i+1]>=sites.length)throw Error('Invalid indices');
      if(data[i+3]>.15*255){
        visited++;active.add(data[i]);if(data[i]>=96)small++;
        if(data[i+2]>4){overlap++;active.add(data[i+1]);if(data[i+2]>249)tied++}
      }
    }
    for(let n=0;n<sites.length;n++){
      if(n>=58&&n<62)continue; // upper storeys, selected by height
      const [name,x,y,z]=sites[n],i=nearest(x,z);
      if((data[i]!==n&&data[i+1]!==n)||data[i+3]<127)missed.push(name);
    }
    return {walk:walk.length,coachSamples:coaches.length,visited,small,overlap,tied,active:active.size,missed,depth,w,h};
  },sites);
  console.log(field);save('field',field);
  assert.deepEqual(field.missed,[]);assert.equal(sites.length,240);
  assert.ok(field.visited>.999*field.walk&&field.small>1500&&field.tied>75&&field.active>200);
  const look=k=>{NQ.SETTINGS.look=k;NQ.setTheme(k);NQ.renderOnce()};
  await p.evaluate(()=>{resetScene([0,23.4,-.05,-.35]);NQ.renderOnce()});
  const results=[];
  for(const id of ['photo','noir','dawn','smog','amber','neon','blackout','noir','photo']){
    await p.evaluate(look,id);
    await p.waitForFunction(k=>NQ.REFLECT.key===k&&NQ.REFLECT.ready,id,{timeout:45000});
    const r=await p.evaluate(()=>{
      NQ.renderOnce();const a=NQ.REFLECT,t=a.tex.value;
      // An old or partly filled atlas can have the right dimensions.
      // Inspect the interior of all four filtered elevations, including
      // the tiles in the shorter PMREM rows.
      const canvas=new OffscreenCanvas(384,864),ctx=canvas.getContext('2d');
      ctx.drawImage(t.image,0,0,384,864);
      const pixels=ctx.getImageData(0,0,384,864).data;
      let lowest=255,highest=0;
      for(let i=0;i<228;i++){
        const x=i%16*24+12,y=i<192?48+(i>>4)*64:784+((i-192)>>4)*32;
        let sum=0;
        for(let j=1;j<15;j++)for(let k=1;k<11;k++)sum+=pixels[((y+j)*384+x+k)*4+1];
        lowest=Math.min(lowest,sum/140);highest=Math.max(highest,sum/140);
      }
      return {key:a.key,uuid:t.uuid,lowest,highest,error:NQ.renderer.backend.gl?.getError()||0,active:a.cache.get(a.key)===t,retained:[...a.cache.keys()],
        size:[t.image.width,t.image.height],bytes:snap().length,gain:a.gain.value};
    });
    assert.equal(r.key,id);assert.equal(r.error,0);assert.deepEqual(r.size,[1536,3456]);
    assert.ok(r.active&&r.retained.length<=2&&r.bytes>20000&&r.gain>0);
    assert.ok(r.lowest>7&&r.highest-r.lowest>5,'Empty or flat elevation tiles for '+id);
    results.push(r);
  }
  assert.equal(new Set(results.map(v=>v.uuid)).size,2,'Two persistent probe slots');
  // Issue multiple changes without waiting for the previous decode.
  for(const id of ['blackout','amber','noir','neon'])await p.evaluate(look,id);
  await p.waitForFunction(()=>NQ.REFLECT.ready&&NQ.REFLECT.key==='neon');
  await p.evaluate(()=>{NQ.renderOnce();snap()});
  const final=await p.evaluate(()=>[...NQ.REFLECT.cache.keys()]);
  assert.equal(final.at(-1),'neon');assert.equal(final.length,2);
  console.log(results.map(r=>r.key).join(' > '),'final',final);save('look-cache',{results,final});
};
