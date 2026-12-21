// Inspect the actual camera, lamp and sun frusta. For every extra cull,
// independently confirm the frustum and the box have disjoint projections.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,T=n.THREE,proto=T.Frustum.prototype;
    const intersect=proto.intersectsObject;
    const scratch=new T.Box3(),sphere=new T.Sphere();
    const pts=Array.from({length:8},()=>new T.Vector3());
    let tested=0,rejected=0,axisTests=0,bounds=0;
    let witnesses=0,disabled=false;
    const used=new Set(),cameras=new Set();
    function space(f,b){
      // Seek a separator made from two inward normals and an axis.
      // The projection interval of the box must be strictly negative.
      for(let j=0;j<8;j++)pts[j].set(j&1?b.max.x:b.min.x,j&2?b.max.y:b.min.y,j&4?b.max.z:b.min.z);
      for(let a=0;a<5;a++)for(let k=a+1;k<6;k++){
        const p=f.planes[a],q=f.planes[k];
        for(const axis of ['x','z']){
          const u=p.normal[axis],v=q.normal[axis];
          if(!(u*v<0))continue;
          axisTests++;
          if(pts.every(x=>p.distanceToPoint(x)*Math.abs(v)+q.distanceToPoint(x)*Math.abs(u)<-1e-6))return true;
        }
      }
      return false;
    }
    proto.intersectsObject=function(o){
      const shown=intersect.call(this,o);
      if(!o.geometry?.userData.cullBox||!o.geometry.boundingSphere||o.isBatchedMesh)return shown;
      if((tested++%47)===0)cameras.add(this.planes.map(p=>p.constant.toFixed(3)).join(','));
      if(o.name.startsWith('occluder-near'))bounds++;
      if(!shown&&this.intersectsSphere(sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld))){
        const b=scratch.copy(o.geometry.userData.cullBox).applyMatrix4(o.matrixWorld);
        if(this.intersectsBox(b)){
          if(!space(this,b))throw Error('Visible box excluded '+o.name);
          rejected++;used.add(o.name);
        }
      }
      return shown;
    };
    try{
      for(const [x,z,yaw,pitch] of [[0,21,0,0],[5,3,-.81,-.17],[-101,-1,.87,0],
        [92,-4,1.37,.073],[0,121,-1.92,-.1],[1,190,2.827,.06],[14,91,-2.63,.15]]){
        resetScene([x,z,yaw,pitch]);n.DBG.noVM=false;
        for(let j=0;j<8;j++){
          n.pose({...home,yaw:yaw+j*.154});
          n.renderOnce();
        }
      }
    }finally{proto.intersectsObject=intersect}
    const f=new T.Frustum(),tmp=new T.Frustum(),mesh=new T.Mesh(new T.BoxGeometry(2,2,2));
    const g=mesh.geometry;
    g.computeBoundingBox();g.computeBoundingSphere();g.userData.cullBox=g.boundingBox;
    try{
      const c=new T.PerspectiveCamera(67,1.777,.1,512);
      for(const sys of [T.WebGPUCoordinateSystem,T.WebGLCoordinateSystem]){
        c.coordinateSystem=sys;c.updateProjectionMatrix();
        for(let i=0;i<250;i++){
          c.position.set(i*.07,Math.sin(i*.172),Math.cos(i*1.17)*7);
          c.rotation.set(.78*Math.sin(i*.76),i*.127,i*.0032);
          c.updateMatrixWorld();
          f.setFromProjectionMatrix(c.projectionMatrix.clone().multiply(c.matrixWorldInverse),sys);
          // A corner at a sampled point of the solid frustum is a witness.
          for(let j=0;j<8;j++){
            const a=new T.Vector3(j&1?.999:-.999,j&2?-.999:.999,j&4?.999:.0001).unproject(c);
            const x=7+(i%3),y=1+(i%5),z=10.5;
            mesh.scale.set(x,y,z);mesh.position.set(a.x+x,a.y-y,a.z+z);
            mesh.updateMatrixWorld();
            if(!f.intersectsObject(mesh))throw Error('Lost visible corner '+sys+' '+i);
            witnesses++;
          }
        }
      }
      if(!f.edgeN)throw Error('Missing frustum separators');
      tmp.copy(f);f.set(...tmp.planes);disabled=!tmp.edgeN&&!f.edgeN;
    }finally{g.dispose();mesh.material.dispose()}
    return {tested,bounds,cameras:cameras.size,rejected,unique:used.size,axisTests,witnesses,disabled};
  });
  save('frustum',result);
  assert.ok(result.tested>500&&result.bounds>0&&result.cameras>=2&&result.rejected>0);
  assert.ok(result.disabled&&result.witnesses===4000);
  console.log(result.rejected,'additional exclusions in',result.tested,'tests,',result.witnesses,'controls');
};
