// Export post-build geometry for the transport and clinical interiors.
// node test/rebirth.cjs build/public webgpu test tools/photoreal/public.cjs
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const out=fs.openSync(path.join(process.argv[2],'structure.bin'),'w');
  let count=0;
  await p.exposeFunction('saveStructure',encoded=>{
    const chunk=Buffer.from(encoded,'base64');
    assert.equal(chunk.length%52,0);
    count+=chunk.length/52;fs.writeFileSync(out,chunk);
  });
  const courtyard=process.env.COURTS==='1';
  const report=await p.evaluate(async court=>{
    const N=NQ,L=court?N.COURT_LIGHT:N.PUBLIC_LIGHT;
    const rooms=court?[[-151,-63,-42,44],[41,266,-125,43]]:[
      [-144,-68,70,154],[-144,-72,-144,-55],[-70,70,-188,-124],[200,241,111,157]
    ];
    const inside=(x,y,z)=>y<38&&y> -1&&rooms.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d);
    const stream=new Float32Array(13*65536);
    let k=0;
    async function send(){
      const bytes=new Uint8Array(stream.buffer,0,k*4);
      let text='';
      for(let i=0;i<bytes.length;i+=24576)text+=String.fromCharCode(...bytes.subarray(i,i+24576));
      await window.saveStructure(btoa(text));k=0;
    }
    const meshes=[];
    N.scene.traverse(m=>{
      if(m.isMesh&&/^(props-|near-|suburbs-|street-detail-)/.test(m.name)&&m.geometry.index)meshes.push(m);
    });
    for(const mesh of meshes){
      const g=mesh.geometry,{position:P,color:C,nqm:M}=g.attributes;
      const ii=g.index.array;
      if(!P||!C||!M)continue;
      for(let j=0;j<ii.length;j+=3){
        const a=ii[j],b=ii[j+1],c=ii[j+2];
        const x=(P.getX(a)+P.getX(b)+P.getX(c))/3;
        const y=(P.getY(a)+P.getY(b)+P.getY(c))/3;
        const z=(P.getZ(a)+P.getZ(b)+P.getZ(c))/3;
        if(!inside(x,y,z))continue;
        const mat=M.getY(a);
        if((mat>22.5&&mat<23.5)||(mat>35.5&&mat<36.5))continue;
        if(k===stream.length)await send();
        for(const h of [a,b,c]){
          stream[k++]=P.getX(h);stream[k++]=P.getY(h);stream[k++]=P.getZ(h);
        }
        stream[k++]=C.getX(a);stream[k++]=C.getY(a);stream[k++]=C.getZ(a);
        stream[k++]=Math.max(0,M.getX(a));
      }
    }
    // Mobile furniture is static at each placement. Bake the individual
    // transforms once, independent of the LOD selected by this camera.
    const furniture=[];
    N.scene.traverse(m=>{
      if(m.isBatchedMesh&&m.name.startsWith('street-asset-')&&m.geometry.index)furniture.push(m);
    });
    const mat=new N.THREE.Matrix4(),v=new N.THREE.Vector3();
    let furnishings=0;
    for(const m of furniture){
      const P=m.geometry.attributes.position,ii=m.geometry.index.array;
      for(let i=0;i<m.instanceCount;i++){
        m.getMatrixAt(i,mat);
        if(!inside(...mat.elements.slice(12,15)))continue;
        // Individual glTF batches use geometry zero as the near model.
        // The transit atlas contains several objects with different IDs.
        const id=m.name==='street-asset-transit'?m.getGeometryIdAt(i):0;
        const r=m.getGeometryRangeAt(id);
        for(let j=r.indexStart;j<r.indexStart+r.indexCount;j+=3){
          if(k===stream.length)await send();
          for(let a=0;a<3;a++){
            v.fromBufferAttribute(P,ii[j+a]).applyMatrix4(mat);
            stream[k++]=v.x;stream[k++]=v.y;stream[k++]=v.z;
          }
          stream[k++]=.216;stream[k++]=.215;stream[k++]=.197;stream[k++]=0;
        }
        furnishings++;
      }
    }
    if(k)await send();
    const lights=N.WORLD.lights.filter(l=>inside(...l.p)).map(({p,c,r})=>({p,c,r}));
    return {width:L.width,height:L.height,layers:L.pages,hash:L.layout,stats:L.stats,ms:L.ms,
      faces:L.maps.length,charts:L.maps,lights,furnishings,top:L.top};
  },courtyard);
  fs.closeSync(out);report.triangles=count;
  console.log(report.stats,report.hash,report.faces,'faces',report.layers,'pages',report.ms,'ms',
      count,'triangles',report.lights.length,'lights');
  console.log('placed furniture',report.furnishings,'last row',report.top);
  assert.ok(report.faces>400&&count>60000);
  if(!courtyard)assert.ok(report.faces>1000&&report.furnishings>=20&&report.top<=848);
  save('public',report);
};
