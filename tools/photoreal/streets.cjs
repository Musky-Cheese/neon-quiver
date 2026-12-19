// Static geometry for ground-level visibility. Run with test/rebirth.cjs.
// Blocks stay small even in the industrial districts. Never write a scene
// snapshot to the published game. Only the packed irradiance is needed.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
module.exports=async(p,save)=>{
  const dest=path.join(process.argv[2],'city.bin'),sha=createHash('sha256');
  const output=fs.openSync(dest,'w');let bytes=0;
  await p.exposeFunction('saveStreetBlock',b64=>{
    const block=Buffer.from(b64,'base64');
    assert.equal(block.length%40,0);
    sha.update(block);bytes+=block.length;fs.writeFileSync(output,block);
  });
  const report=await p.evaluate(async()=>{
    const N=NQ,root=N.scene,three=N.THREE,world=[];
    root.updateMatrixWorld(true);
    // Select a fixed physical shell for each placement, independently of
    // the spawn camera and LOD hysteresis. Wheels and vehicle underbodies
    // receive the full silhouette, small goods use the middle mesh.
    const shells=new Map();
    for(const [key,model] of N.STREET_ASSETS){
      if(!model.batch)continue;
      if(!shells.has(model.batch))shells.set(model.batch,[]);
      const shell=model.ids[/^(ambulance|police|transit-(sedan|rescue|courier))$/.test(key)?0:1];
      for(const spot of model.spots)shells.get(model.batch)[spot.id]=shell;
    }
    root.traverse(m=>{
      if(!m.isMesh||m.isSkinnedMesh||m.isInstancedMesh||!m.geometry?.index)return;
      if(/^(?:props-|near-|far-|suburbs-|street-detail-|meshy-cars|street-asset-|containers-and-vendors)/.test(m.name))world.push(m);
    });
    const values=new Float32Array(10*65536),pos=new Float32Array(9);
    const A=new three.Matrix4(),v=new three.Vector3(),byType={};
    let k=0,all=0;
    const flush=async()=>{
      const b=new Uint8Array(values.buffer,0,4*k);
      let s='';
      for(let n=0;n<b.length;n+=24576)s+=String.fromCharCode(...b.subarray(n,n+24576));
      await window.saveStreetBlock(btoa(s));k=0;
    };
    for(const mesh of world){
      const {attributes,index}=mesh.geometry;
      const {position:P,color:C,nqm:Q}=attributes;
      const family=mesh.name.replace(/-\d+$/,'').split(':')[0];
      const II=index.array,batched=!!mesh.isBatchedMesh,instances=batched?mesh.instanceCount:1;
      const area=mesh.name.startsWith('far-')?.69:.003;
      let kept=0;
      for(let b=0;b<instances;b++){
        let start=0,end=II.length;
        if(batched){
          const range=mesh.getGeometryRangeAt(shells.get(mesh)?.[b]??mesh.getGeometryIdAt(b));
          start=range.indexStart;end=start+range.indexCount;
          mesh.getMatrixAt(b,A);A.premultiply(mesh.matrixWorld);
        }else A.copy(mesh.matrixWorld);
        for(let t=start;t<end;t+=3){
          const id=II[t],mat=Q?Q.getY(id):0;
          if((mat>22.5&&mat<23.5)||(mat>35.5&&mat<36.5)||(mat>39.5&&mat<40.5))continue;
          let x0=1e4,x1=-1e4,y0=1e4,y1=-1e4,z0=1e4,z1=-1e4;
          for(let i=0;i<3;i++){
            v.fromBufferAttribute(P,II[t+i]).applyMatrix4(A);
            v.toArray(pos,3*i);
            x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);
            z0=Math.min(z0,v.z);z1=Math.max(z1,v.z);
          }
          if(y1<-.471||y0>91||x1< -179||x0>291||z0>182||z1< -246)continue;
          const x=x1-x0,y=y1-y0,z=z1-z0;
          // Sub-centimetre trim is resolved in the live pass.
          if(x*y+y*z+x*z<area||!Number.isFinite(x+y+z))continue;
          values.set(pos,k);k+=9;
          const grey=C?.getZ?C.getX(id)*.287+C.getY(id)*.595+C.getZ(id)*.118:.188;
          values[k++]=Math.min(.736,Math.max(.028,grey));
          kept++;if(k===values.length)await flush();
        }
      }
      all+=kept;byType[family]=(byType[family]||0)+kept;
    }
    if(k)await flush();
    return {all,byType,world:N.WORLD_BOUNDS,indoor:N.WORLD.indoor};
  });
  fs.closeSync(output);
  assert.equal(bytes,report.all*40);assert.ok(report.all>100000);
  report.hash=sha.digest('hex').slice(0,10);
  save('street',report);
  console.log(report.hash,report.all,'triangles',Math.round(bytes/1e6),'MB',report.byType);
}
