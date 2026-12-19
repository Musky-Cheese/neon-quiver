// Shops have a continuous floor, lid, flanks and back. Their only opening
// is the front, even after breaking both glass bays. Use that whole face as
// the portal. A view touching it by even a fraction keeps the entire street.
const SHOP_VIEW={
  rooms:[],frustum:new THREE.Frustum(),vp:new THREE.Matrix4(),
  masked:[],active:null,count:0,enabled:true
};
function indexShopViews(){
  const S=SHOP_VIEW;
  S.rooms.length=0;
  for(const p of ROOM_LIGHT.plots){
    const right=p.surfaces[0].u,back=p.surfaces[0].v;
    const min=new THREE.Vector3(p.x-Math.abs(right[0])*.5,0,p.z-Math.abs(right[2])*.5);
    const max=new THREE.Vector3(p.x+Math.abs(right[0])*.5,p.h,p.z+Math.abs(right[2])*.5);
    const portal=new THREE.Box3(min.clone(),max.clone()).expandByScalar(.27);
    min.x+=Math.min(0,back[0]);min.z+=Math.min(0,back[2]);
    max.x+=Math.max(0,back[0]);max.z+=Math.max(0,back[2]);
    const bounds=new THREE.Box3(min,max),pad=bounds.clone().expandByScalar(1.14);
    // Streaming groups in city coordinates only. Never mask a moving
    // actor or assume a batch's vertices are in world space.
    const outside=[];
    for(const m of WORLD_MESHES){
      if(m.layers.mask!==1||!m.frustumCulled||m.isBatchedMesh||m.isInstancedMesh||m.matrixAutoUpdate)continue;
      const g=m.geometry,b=g.userData.cullBox||g.boundingBox;
      if(b?!pad.intersectsBox(b):g.boundingSphere&&!pad.intersectsSphere(g.boundingSphere))outside.push(m);
    }
    S.rooms.push({p,bounds,portal,outside});
  }
}
function maskShopView(){
  const S=SHOP_VIEW;
  S.active=null;S.count=0;
  if(!S.enabled||R3.prime||R3.warming||R3.primeBatches)return false;
  const e=camera.matrixWorld.elements,x=e[12],y=e[13],z=e[14];
  if(y<.23||y>4.08)return false;
  for(const room of S.rooms){
    const {min:a,max:b}=room.bounds;
    if(y>b.y-.22||x<a.x+.41||x>b.x-.41||z<a.z+.41||z>b.z-.41)continue;
    S.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    S.frustum.setFromProjectionMatrix(S.vp,camera.coordinateSystem,camera.reversedDepth);
    if(S.frustum.intersectsBox(room.portal))return false;
    // The shadow cameras still see these objects on the street-caster
    // layer. Keep the normal CPU streaming list and lighting unchanged.
    for(const mesh of room.outside)if(mesh.visible&&mesh.layers.mask===1){
      S.masked.push(mesh);
      mesh.layers.set(STREET_CAST.layer);
    }
    S.active=room;S.count=S.masked.length;
    return true;
  }
  return false;
}
function restoreShopView(){
  const a=SHOP_VIEW.masked;
  for(const mesh of a)mesh.layers.mask=1;
  a.length=0;
}
