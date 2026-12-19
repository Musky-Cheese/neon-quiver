// Export static room geometry in game coordinates for the local ray tracer.
// node test/rebirth.cjs build/shops webgpu test tools/photoreal/shops.cjs
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async (p,save)=>{
  const manifest=await p.evaluate(()=>{
    const N=NQ,L=N.ROOM_LIGHT;
    return {width:L.width,height:L.height,layers:L.layers,hash:L.layout,faces:L.faces,plots:L.plots};
  });
  assert.equal(manifest.faces,manifest.plots.length*5);
  console.log(manifest.hash,manifest.faces,'faces');
  for(const [i,plot] of manifest.plots.entries()){
    const out=await p.evaluate(plot=>{
      const {x,z,yaw,w,d,h,type}=plot, c=Math.cos(yaw),s=Math.sin(yaw);
      const room=(X,Y,Z)=>{
        const a=(X-x)*c-(Z-z)*s,b=(X-x)*s+(Z-z)*c;
        return a>=-w/2-.051&&a<=w/2+.051&&b>=-.101&&b<=d+.051&&Y>=-.027&&Y<=h+.04;
      };
      const lights=NQ.WORLD.lights.filter(l=>room(...l.p)&&l.room===type).map(({p,c,r})=>({p,c,r}));
      const triangles=[];
      const v=new NQ.THREE.Vector3(x+d*.5*s,h*.5,z+d*.5*c);
      NQ.scene.traverse(m=>{
        if(!m.isMesh||!(/^(props-|near-|suburbs-|street-detail-)/.test(m.name)))return;
        const g=m.geometry;
        if(g.boundingSphere&&g.boundingSphere.distanceToPoint(v)>9)return;
        const {position:P,color:C,nqm:M}=g.attributes;
        if(!P||!C||!M||!g.index)return;
        const indices=g.index.array;
        for(let k=0;k<indices.length;k+=3){
          const a=indices[k],b=indices[k+1],c=indices[k+2];
          const x=(P.getX(a)+P.getX(b)+P.getX(c))/3;
          const y=(P.getY(a)+P.getY(b)+P.getY(c))/3;
          const z=(P.getZ(a)+P.getZ(b)+P.getZ(c))/3;
          if(!room(x,y,z))continue;
          for(const j of [a,b,c])triangles.push(P.getX(j),P.getY(j),P.getZ(j));
          const e=Math.max(0,M.getX(a));
          triangles.push(C.getX(a),C.getY(a),C.getZ(a),e);
        }
      });
      const bytes=new Uint8Array(new Float32Array(triangles).buffer);
      let text='';
      for(let i=0;i<bytes.length;i+=24000)text+=String.fromCharCode(...bytes.subarray(i,i+24000));
      return {lights,bytes:btoa(text),triangles:triangles.length/13};
    },plot);
    assert.ok(out.triangles>256,'Empty geometry '+plot.type);
    plot.lights=out.lights;plot.triangles=out.triangles;
    fs.writeFileSync(path.join(process.argv[2],i+'.bin'),Buffer.from(out.bytes,'base64'));
  }
  save('shops',manifest);
  console.log('Export',manifest.plots.length,'rooms',manifest.plots.reduce((n,p)=>n+p.triangles,0),'triangles');
};
