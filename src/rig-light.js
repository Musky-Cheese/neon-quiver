// Close-range self-shadowing. Two light directions, three moving silhouettes.
// Pack all active casters into one depth draw list. No world geometry is
// resubmitted, and all six views use the same already posed bone buffers.
const RIG_TILE=512,RIG_SLOTS=3;
function makeRigLight(){
  const width=RIG_TILE*RIG_SLOTS,height=2*RIG_TILE;
  const depth=new THREE.DepthTexture(width,height,THREE.UnsignedIntType);
  depth.compareFunction=THREE.LessEqualCompare;
  depth.minFilter=depth.magFilter=THREE.LinearFilter;
  const target=new THREE.RenderTarget(width,height,{depthTexture:depth,format:THREE.RedFormat});
  target.texture.name='Infected occlusion';
  const material=new THREE.MeshBasicNodeMaterial({colorWrite:false,side:THREE.DoubleSide,fog:false});
  const half=RIG_SLOTS*.5;
  const light=new THREE.OrthographicCamera(-half,half,1,-1,.01,4.01);
  light.coordinateSystem=renderer.coordinateSystem;light.updateProjectionMatrix();
  const world=new THREE.Scene();
  world.matrixWorldAutoUpdate=false;
  return {world,depth,light,target,material,slots:[],draws:0,casts:0,active:0,
    view:new THREE.Matrix4(),focus:new THREE.Vector3(),tmp:new THREE.Vector3(),
    pole:new THREE.Vector3(0,1,0),sun:uniform(new THREE.Vector3(0,1,0)),
    turn:new THREE.Quaternion(),up:new THREE.Quaternion(Math.SQRT1_2,0,0,Math.SQRT1_2)};
}
const RIG_LIGHT=makeRigLight();
function rigCaster(a,r){
  a.material.positionNode=r.mat.positionNode;
  const m=new THREE.SkinnedMesh(r.mesh.geometry,a.material);
  m.name='infected-depth';m.frustumCulled=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;
  m.skeleton=r.mesh.skeleton;
  m.bindMatrix.copy(r.mesh.bindMatrix);m.bindMatrixInverse.copy(r.mesh.bindMatrixInverse);
  m.userData.u=r.u;
  return m;
}
// One direction toward the practical lights at this point. Sky is a
// stronger source for the full silhouette than for the sheltered hands.
// Opposing lamps weaken the cast as their contributions cancel.
function nearLightAxis(c,key,T,v,held=false){
  const sky=held?.136:1.17;
  key.set(0,sky,0);
  let total=sky;
  function add(x,y,z,power,reach){
    v.set(x-c.x,y-c.y,z-c.z);
    const d=v.lengthSq(),f=d/(reach*reach);
    if(f>=1||power<=0||reach<=0)return;
    const w=power*(1-f*f)**2/(1+d*(held?.136:.121));
    total+=w;
    key.addScaledVector(v,w/Math.sqrt(d+(held?.056:.016)));
  }
  const k=Math.min(1.4,T.neon*3.9),stop=13.38*clamp(c.z/3,-1,1);
  add(-3.4,2.74,stop,1.63*k,12);add(3.4,2.74,stop,1.37*k,12);
  add(0,3.65,0,2.21*k,14);
  for(let i=1;i<PL.length;i++){
    const l=PL[i],{x,y,z}=l.position,b=l.color;
    add(x,y,z,.164*l.intensity*(.21*b.r+.72*b.g+.07*b.b),l.distance);
  }
  for(const {s} of SPOTS)if(s.intensity>0){
    const {x,y,z}=s.position;
    const gain=s.userData.gantry?gantryFootprint(c):1;
    if(y>c.y+(held?1:0))add(x,y,z,.21*s.intensity*gain,s.distance);
  }
  const lamp=DREAD.beam.value;
  if(!held&&lamp.w>.2){
    const p=camera.position;
    v.copy(c).sub(p).normalize();
    const cone=zEase(v.dot(lamp),.68,.96);
    add(p.x,p.y,p.z,2.21*cone,17);
  }
  const strength=Math.min(1,key.length()*(held?1.38:1.34)/total);
  if(strength<.001)key.set(0,1,0);else key.normalize();
  return strength;
}
function drawRigLight(T){
  const a=RIG_LIGHT,slots=a.slots;
  a.active=0;
  slots.length=0;
  const m=camera.matrixWorld.elements,k=Math.tan(.5*camera.fov*Math.PI/180);
  for(const z of ZRIG.live){
    const r=z.rig;
    r.u.uCastInfo.value.x=0;
    if(!r.mz||!r.mesh.visible||SETTINGS.quality===1)continue;
    const h=r.B.spine.matrixWorld.elements,s=z.scale||1;
    const x=h[12]-m[12],y=h[13]-m[13],w=h[14]-m[14];
    const d2=x*x+y*y+w*w;
    const d=-(x*m[8]+y*m[9]+w*m[10]),across=x*m[0]+y*m[1]+w*m[2],above=x*m[4]+y*m[5]+w*m[6];
    // Soften entry at the edge of the view and the outer distance.
    // The fourth candidate sets a continuous cutoff at a rank swap.
    // A distant or offscreen body must not evict a lit foreground one.
    if(!z.warm&&d2>196)continue;
    const side=Math.max(-d,Math.abs(across)-d*k*camera.aspect,Math.abs(above)-d*k)/s;
    const fringe=z.warm?1:(1-zEase(side,.51,1.57))*(1-zEase(Math.sqrt(d2),8.4,14));
    if(fringe<.001)continue;
    const fallen=z.dead?zEase(z.dieT||0,.11,1.77):0;
    // Uniform skinning programs specialize on the bone count. Several
    // outfits have identical palettes and used to take all three slots
    // before the longer palette could prime its depth program.
    if(z.warm&&slots.some(e=>e.warm&&
      e.rig.mesh.skeleton.bones.length===r.mesh.skeleton.bones.length))continue;
    const score=z.warm?-1:d2*(1+.64*(across*across+above*above)/(1+d2))*(1+1.45*fallen)/(s*s*fringe);
    r.castRank=score;r.castFade=fringe;
    let i=slots.length;
    while(i&&score<slots[i-1].rig.castRank){
      if(i<=RIG_SLOTS)slots[i]=slots[i-1];
      i--;
    }
    if(i<=RIG_SLOTS)slots[i]=z;
  }
  if(!slots.length)return;
  const cut=slots[RIG_SLOTS]?.rig.castRank??Infinity;
  a.sun.value.set(...T.sunDir).normalize();
  const count=Math.min(slots.length,RIG_SLOTS);
  for(let i=0;i<count;i++){
    const z=slots[i],r=z.rig,u=r.u;
    const s=z.scale||1;
    const fade=z.warm?1:r.castFade*(1-zEase(r.castRank/Math.max(cut,.001),.78,1));
    if(fade<=.001)continue;
    const span=s*2.89,focus=a.focus.setFromMatrixPosition(r.B.spine.matrixWorld);
    const local=u.uCastDir.value;
    const power=nearLightAxis(focus,local,T,a.tmp);
    u.uCastInfo.value.set(fade,span,power,i);
    if(!r.casters)r.casters=[rigCaster(a,r),rigCaster(a,r)];
    for(let row=0;row<2;row++){
      const mat=row?u.uCastB.value:u.uCastA.value;
      const dir=row?local:a.sun.value;
      const view=a.view,proxy=r.casters[row];
      a.turn.setFromUnitVectors(dir,a.pole).premultiply(a.up);
      view.makeRotationFromQuaternion(a.turn).scale(a.tmp.setScalar(1/span));
      const p=a.tmp.copy(focus).applyMatrix4(view);
      view.setPosition(i+.5-RIG_SLOTS*.5-p.x,.5-row-p.y,-2.01-p.z);
      mat.multiplyMatrices(a.light.projectionMatrix,view);
      proxy.geometry=r.mesh.geometry;
      // The attached skeleton already contains the owner's transform.
      // Undo the current transform, including the first frame after reuse.
      proxy.bindMatrixInverse.copy(r.mesh.bindMatrixInverse);
      proxy.matrixWorld.multiplyMatrices(view,r.mesh.matrixWorld);
      a.world.add(proxy);
      a.casts++;
    }
    a.active++;
  }
  if(!a.active)return;
  const prev=renderer.getRenderTarget();
  try{
    renderer.setRenderTarget(a.target);
    renderer.clear(false,true,false);
    renderer.render(a.world,a.light);
    a.draws++;
  }finally{
    a.world.clear();
    renderer.setRenderTarget(prev);
  }
}
// Sample rounded beads in the undeformed scan, in metres. A 3D lattice
// keeps drops round around the helmet rim and fixed to bending fabric.
// Fade unresolved beads and differentiate the lens profile analytically.
function rigFilm(p,C,rain,cloth,close){
  const dx=dFdx(p).toVar(),dy=dFdy(p).toVar(),f=max(abs(dx),abs(dy));
  const reach=smoothstep(.00126,.00334,max(f.x,max(f.y,f.z))).oneMinus();
  const plate=stepT(7.5,attribute('part','float'));
  const polymer=mix(float(.139),float(1),plate);
  const patch=select(C.w.greaterThan(7.5),float(.85),polymer.mul(stepT(5.5,C.w)));
  const exposed=select(C.w.lessThan(1.45),cloth.mul(-.81).add(1).mul(clampT(C.w,0,1).mul(-.24).add(1)),patch);
  const film=exposed.mul(close).mul(rain).toVar();
  NQP.coat.x.assign(film);
  If(film.greaterThan(.001).and(reach.greaterThan(.001)),()=>{
    const scale=vec3(98,76,98);
    const drop=p.mul(scale).add(zRef('uSeed','float').mul(29.8));
    const box=floor(drop),id=box.xy.add(box.z.mul(vec2(.811,.429))).toVar(),seed=h21(id.sub(11.335));
    const jitter=vec3(h21(id),h21(id.add(8.733)),h21(id.add(4.469)));
    const d=fract(drop).sub(.5).sub(jitter.sub(.5).mul(.344)).toVar();
    const radius=seed.mul(seed).mul(.133).add(.204).toVar();
    const feather=clampT(dot(d,d).div(radius.mul(radius)),0,1).oneMinus();
    const density=film.mul(reach).mul(smoothstep(.336,.681,seed)).mul(feather).toVar();
    const slope=d.mul(scale).mul(density).mul(-.00281).div(radius.pow2());
    NQP.filmSlope.addAssign(vec2(dot(slope,dx),dot(slope,dy)));
    NQP.coat.y.assign(density);
    NQP.rough.assign(mix(NQP.rough,.124,density));
    NQP.metal.mulAssign(density.mul(-.58).add(1));
  });
}
function rigVisibility(W,N){
  const a=RIG_LIGHT,info=zRef('uCastInfo','vec4'),dir=zRef('uCastDir','vec3');
  NQP.cast.assign(vec2(0));
  If(info.x.greaterThan(.001),()=>{
    const span=info.y;
    function occlusion(matrix,key,row){
      const ndl=clampT(dot(key,N),0,1).toVar();
      const bias=N.mul(ndl.mul(-.75).add(1.08)).add(key.mul(.47)).mul(span.div(RIG_TILE));
      const clip=matrix.mul(vec4(W.add(bias),1)).xyz.toVar();
      const uv=clip.xy.mul(vec2(.5,-.5)).add(.5);
      const d=NQ_BACKEND==='webgpu'?clip.z:clip.z.mul(.5).add(.5);
      const n=matrix.mul(vec4(N,0)).xy;
      // Project each PCF tap onto the local tangent plane. Each tile
      // spans one light-space unit and the depth interval spans four.
      const slope=n.mul(vec2(RIG_SLOTS*.5,-1)).mul(span).div(max(.25,ndl).mul(4*RIG_TILE)).toVar();
      const px=vec2(1/(RIG_SLOTS*RIG_TILE),1/(2*RIG_TILE));
      function tap(x,y){
        return texture(a.depth,uv.add(px.mul(vec2(x,y)))).compare(d.add(dot(slope,vec2(x,y))));
      }
      const r=row?1.52:.97;
      const v=tap(-r,-r).add(tap(r,-r)).add(tap(-r,r)).add(tap(r,r)).add(tap(0,0).mul(2)).div(6);
      const edge=abs(uv.mul(vec2(RIG_SLOTS,2)).sub(vec2(info.w.add(.5),row+.5)));
      return smoothstep(.004,.97,v.oneMinus()).mul(smoothstep(.436,.496,max(edge.x,edge.y)).oneMinus());
    }
    const solar=occlusion(zRef('uCastA','mat4'),a.sun,0);
    const local=occlusion(zRef('uCastB','mat4'),dir,1);
    NQP.cast.assign(vec2(solar,local.mul(info.z)).mul(info.x));
  });
  const hemi=smoothstep(vec2(-.91),vec2(.07),vec2(dot(N,a.sun),dot(N,dir)));
  NQP.occ.mulAssign(dot(NQP.cast,vec2(-.181,-.267).mul(hemi.mul(.7).add(.3))).add(1));
  NQP.gi.mulAssign(dot(NQP.cast,vec2(-.038,-.259).mul(hemi)).add(1));
}
