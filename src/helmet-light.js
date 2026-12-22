// One working helmet lamp identifies the escort, including when a different
// Brute walks past. Store the source in the same frame as the lens mesh.
const LAMP={
  bounds:Array.from({length:3},()=>({
    lo:uniform(new THREE.Vector3()).setGroup(renderGroup),
    hi:uniform(new THREE.Vector3()).setGroup(renderGroup)
  })),
  hits:new Map(),
  pos:uniform(new THREE.Vector4(0,0,0,0)).setGroup(renderGroup),
  axis:uniform(new THREE.Vector4(0,0,1,0)).setGroup(renderGroup),
  origin:new THREE.Vector3(),forward:new THREE.Vector3(),side:new THREE.Vector3(),up:new THREE.Vector3()
};
function updateLamp(cam){
  const {origin:p,forward:n}=LAMP,A=LAMP.pos.value,B=LAMP.axis.value;
  A.w=0;
  let frame=null,loose=false,d2=38**2;
  for(const z of ZOMBIES){
    if(!z.lamp||z.dead||!z.rig?.mz||!wearsHelmet(z))continue;
    const r=(z.x-cam[0])**2+(z.z-cam[2])**2;
    if(r<d2){d2=r;frame=z.rig.B.neck.matrixWorld}
  }
  for(const d of DEBRIS){
    const s=d.shell;
    if(!s?.lamp||s.sounded||s.sleep)continue;
    const r=(d.p[0]-cam[0])**2+(d.p[2]-cam[2])**2;
    if(r>38**2)continue;
    d2=r;loose=true;frame=s.frame;
  }
  if(!frame)return;
  p.fromArray(BREACH_LAMP.point).multiplyScalar(.001);
  if(loose){p.y-=BREACH_CENTER[1];p.z-=BREACH_CENTER[2]}
  else p.x+=BREACH_CENTER[0];
  p.applyMatrix4(frame);
  n.fromArray(BREACH_LAMP.axis).transformDirection(frame);
  A.set(p.x,p.y,p.z,clamp((38-Math.sqrt(d2))*.17,0,1));
  B.set(n.x,n.y,n.z,12);
  castLamp(p,n,frame);
}
function lampLight(builder,lightNode){
  const p=LAMP.pos,a=LAMP.axis;
  Fn(()=>{
    If(p.w.greaterThan(.0001),()=>{
      const path=positionWorld.sub(p.xyz).toVar(),t=dot(path,a.xyz).toVar(),r2=dot(path,path).toVar();
      If(t.greaterThan(.007).and(t.lessThan(a.w)).and(r2.lessThan(t.mul(t).mul(1.133))),()=>{
        const slope=max(0,r2.div(t.mul(t)).sub(1));
        const falloff=smoothstep(.032,.132,slope).oneMinus();
        const focus=smoothstep(.001,.039,slope).oneMinus().mul(2.43).add(1);
        const intensity=p.w.mul(falloff).mul(focus).mul(smoothstep(7.5,a.w,t).oneMinus()).mul(lampDepth(path,t)).div(r2.add(.287));
        const L=cameraViewMatrix.mul(vec4(path.negate(),0)).xyz.normalize();
        builder.lightsNode.setupDirectLight(builder,lightNode,{lightDirection:L,lightColor:vec3(45.32,24.1,9.67).mul(intensity)});
      });
    });
  },'void')();
}
function lampGlass(W,N){
  const P=LAMP.pos,active=smoothstep(.043,.076,length(W.sub(P.xyz))).oneMinus().mul(P.w);
  const view=max(0,dot(N,normalize(cameraPosition.sub(W))));
  return vec3(5.24,2.21,.401).mul(active).mul(view.mul(view).mul(2.61).add(.42));
}
// Integrate inverse-square falloff along the visible part of the
// camera ray. In angle space the radial falloff and the Jacobian cancel.
// The only remaining scale factor is inverse distance to the ray.
function lampShaft(eye,ray,travel){
  const col=vec3(0).toVar(),p=LAMP.pos,a=LAMP.axis;
  If(p.w.greaterThan(.0001),()=>{
    const rel=eye.sub(p.xyz).toVar(),u=dot(rel,ray).toVar(),H=rel.sub(ray.mul(u)).toVar();
    const h2=dot(H,H).toVar(),r2=a.w.mul(a.w).toVar();
    const closest=u.add(u.negate().clamp(0,travel));
    If(h2.add(closest.mul(closest)).lessThan(r2),()=>{
      const h=sqrt(h2.add(.00016)).toVar();
      const base=dot(H,a.xyz).div(h),front=dot(ray,a.xyz);
      const fit=base.mul(base).add(front.mul(front)).toVar();
      If(fit.greaterThan(.873),()=>{
        const c=atan(front,base.add(.00001)).toVar(),cap=sqrt(max(0,r2.sub(h2)));
        const near=atan(max(cap.negate(),u),h),far=atan(min(cap,u.add(travel)),h);
        const cut=x=>smoothstep(-.308,.308,x.sub(c));
        const range=max(0,cut(far).sub(cut(near)));
        const intensity=range.mul(smoothstep(.873,.997,fit)).div(h.add(.134)).mul(p.w);
        const phase=smoothstep(-.986,-.452,front).mul(.644).add(.038);
        // Test the densest point on the visible ray against the
        // same blockers as the surfaces and individual raindrops.
        const d=front.mul(h).div(max(.0001,base)).clamp(max(cap.negate(),u),min(cap,u.add(travel)));
        const path=H.add(ray.mul(d)).toVar(),t=dot(path,a.xyz);
        const occlusion=lampDepth(path,t).mul(smoothstep(7.5,a.w,t).oneMinus());
        const haze=clampT(NQN.uAirK.mul(83.1),.17,1);
        col.assign(vec3(.062,.033,.012).mul(intensity).mul(phase).mul(occlusion).mul(haze));
      });
    });
  });
  return col;
}
// A short fan of rays picks the three blockers covering the most of
// the beam. Intersect their bounds analytically at shading time. This
// leaves the sampler budget unchanged even for the compact shader set.
function castLamp(p,n,frame){
  const U=LAMP.side.fromArray(BREACH_LAMP.right).transformDirection(frame),V=LAMP.up.crossVectors(n,U);
  const x=p.x,y=p.y,z=p.z,tx=x+12*n.x,tz=z+12*n.z;
  const range=worldCandidates(Math.min(x,tx-4.45),Math.max(x,tx+4.45),Math.min(z,tz-4.45),Math.max(z,tz+4.45));
  const boxes=range[0],poles=range[1],hits=LAMP.hits;hits.clear();
  for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
    const r=i*i+j*j;
    if(r>26)continue;
    const u=i*.068,v=j*.068;
    const a=n.x+u*U.x+v*V.x,b=n.y+u*U.y+v*V.y,c=n.z+u*U.z+v*V.z;
    let t=12,hit=null;
    for(const box of boxes){const d=boxHit(box,x,y,z,a,b,c,t);if(d<t){t=d;hit=box}}
    for(const pole of poles){const d=roundHit(pole,x,y,z,a,b,c,t);if(d<t){t=d;hit=pole}}
    if(hit)hits.set(hit,(hits.get(hit)||0)+1/(1+r*.13));
  }
  for(const {lo,hi} of LAMP.bounds){
    let best=0,obj;
    for(const [b,weight] of hits)if(weight>best){best=weight;obj=b}
    if(!obj){lo.value.set(30,30,30);hi.value.set(31,31,31);continue}
    hits.delete(obj);
    if(obj.r!==undefined){
      lo.value.set(obj.x-obj.r-x,-y,obj.z-obj.r-z);
      hi.value.set(obj.x+obj.r-x,obj.h-y,obj.z+obj.r-z);
    }else{
      lo.value.set(obj.x0-x,obj.y0-y,obj.z0-z);
      hi.value.set(obj.x1-x,obj.y1-y,obj.z1-z);
    }
  }
}
function lampDepth(v,t){
  const inv=stepT(vec3(0),v).mul(2).sub(1).div(max(vec3(.00002),abs(v))).toVar();
  const nearest=float(12).toVar();
  for(const {lo,hi} of LAMP.bounds){
    const a=lo.mul(inv),b=hi.mul(inv),l=min(a,b),r=max(a,b);
    const enter=max(max(l.x,l.y),max(l.z,0)),exit=min(min(r.x,r.y),r.z);
    nearest.assign(min(nearest,select(exit.greaterThan(enter),enter.mul(t),float(12))));
  }
  return smoothstep(t.sub(.194),t.sub(.045),nearest);
}
