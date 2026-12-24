// The previous exposure lives in a single half-float pixel. Keeping the
// reduction, temporal filter and grade on the same queue removes the WebGL
// readback stall. A cleared history pixel means neutral gain.
const ADAPT={look:null,last:-1,scale:1,samples:0,inside:0,live:false};
const SHAFT={
  colour:uniform(new THREE.Vector3()),direction:uniform(new THREE.Vector3()),
  inverse:uniform(new THREE.Matrix4()),pose:uniform(new THREE.Matrix4()),
  mist:uniform(new THREE.Vector3()),
  // The sunlit room nearest the eye. dust: extinction per metre, 0 in every Look without T.dust.
  roomLo:uniform(new THREE.Vector3()),roomHi:uniform(new THREE.Vector3(1,1,1)),dust:uniform(0),soft:uniform(0)
};
function makeMeter(world,shaft) {
  // Keep the meter on the scene plus airborne light, before the bow and grade.
  const haze=shaft?texture(shaft.light.renderTarget.texture):null;
  const pair=[0,1].map(()=>new THREE.RenderTarget(1,1,{depthBuffer:false,type:THREE.HalfFloatType,
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}));
  const mat=new THREE.NodeMaterial(),source=texture(world.getTexture('output'));
  const state=texture(GPU_BLACK),param=uniform(new THREE.Vector3());
  mat.fragmentNode=Fn(()=>{
    const sum=float(0).toVar(),high=float(0).toVar();
    Loop(96,({i})=>{
      const y=floor(float(i).div(12)),x=float(i).sub(y.mul(12));
      const st=vec2(x,y).add(.5).div(vec2(12,8)).mul(.88).add(.06);
      const surface=source.sample(cameraUV(st)).level(0).rgb;
      const rgb=haze?surface.add(haze.sample(st).level(0).rgb):surface;
      const Y=dot(rgb,vec3(.2126,.7152,.0722));
      const logY=THREE.TSL.log2(select(Y.greaterThan(.001),min(Y,1),float(.001)));
      const center=abs(x.sub(5.5)).lessThan(3).and(abs(y.sub(3.5)).lessThan(2));
      const weight=select(center,float(3),float(1));
      sum.addAssign(weight.mul(clampT(logY,-8.5,-.85)));
      high.addAssign(weight.mul(clampT(logY.add(1.2).div(1.2),0,1)));
    });
    // Softly protect the upper tail, especially through bright doorways.
    const lum=THREE.TSL.exp2(sum.div(144));
    const headroom=min(1,high.mul(2.5/144)).mul(.17).oneMinus();
    const key=clampT(headroom.mul(pow(param.x.div(lum),param.y)),.737,1.46);
    const old=state.sample(vec2(.5)).level(0).gb.add(1);
    const avg=mix(old.y,key,exp(param.z.mul(-5.855)).oneMinus());
    const tau=select(avg.greaterThan(old.x),float(.62),float(.244));
    const gain=mix(old.x,avg,exp(param.z.negate().div(tau)).oneMinus());
    return vec4(lum,gain.sub(1),avg.sub(1),1);
  })();
  const quad=new THREE.QuadMesh(mat);quad.name='Luminance';
  let next=0,last=-1,prepared=false;
  return {
    gain:state.sample(vec2(.5)).level(0).g.add(1),
    reset(){state.value=GPU_BLACK;last=-1},
    update(T,now){
      // Compile the luminance pass with the rest of the post graph.
      // Do not expose a loading image to the next sample or its history.
      const prime=R3.warming&&!prepared&&last<0;
      if(!prime&&(R3.warming||GAME.state==='title'||(window.__NQ_CAPTURE&&!ADAPT.live)||WX.flash>.02))return;
      if(last>=0&&now-last<.045)return;
      const target=pair[next],prev=renderer.getRenderTarget();
      param.value.set(T.middle,T.pr?.268:.235,last<0?.0167:clamp(now-last,0,.137));
      renderer.setRenderTarget(target);
      try {quad.render(renderer)} finally {renderer.setRenderTarget(prev)}
      prepared=true;
      if(prime)return;
      state.value=target.texture;next^=1;last=now;ADAPT.samples++;
    },
    // Diagnostics explicitly request a sample outside the game loop.
    async sample(){
      if(last<0)return [0,1,1];
      const data=await renderer.readRenderTargetPixelsAsync(pair[next^1],0,0,1,1);
      const half=THREE.DataUtils.fromHalfFloat;
      return [half(data[0]),1+half(data[1]),1+half(data[2])];
    },
    dispose(){for(const rt of pair)rt.dispose();mat.dispose()}
  };
}
// Street haze is tuned for 40 m sightlines, so the metre or two of lit air behind a doorway adds nothing visible.
// Rooms get their own dustier air. Only one room is lit at a time: fade out before moving to another.
const ROOM_AIR={box:null,k:0,last:0};
function updateRoomAir(T,p,now,fixed){
  const A=ROOM_AIR,dt=clamp(now-A.last,0,.1);A.last=now;
  let best=null,near=24;
  if(T.dust)for(const b of WORLD.indoor){
    if((b.x1-b.x0)*(b.z1-b.z0)<40||b.y1<3||p[13]>b.y1+6)continue;
    const d=Math.hypot(Math.max(b.x0-p[12],0,p[12]-b.x1),Math.max(b.z0-p[14],0,p[14]-b.z1));
    if(d<near-(b===A.box?0:1.5)){near=d;best=b}
  }
  if(fixed){A.box=best;A.k=best?1:0}
  else if(A.box!==best){A.k=Math.max(0,A.k-dt*3);if(!A.k)A.box=best}
  else if(best)A.k=Math.min(1,A.k+dt*1.5);
  SHAFT.soft.value=.1/(2*sun.shadow.camera.right);   // 10 cm in shadow-map units
  const b=A.box;
  if(b){
    const d=Math.hypot(Math.max(b.x0-p[12],0,p[12]-b.x1),Math.max(b.z0-p[14],0,p[14]-b.z1));
    SHAFT.roomLo.value.set(b.x0,0,b.z0);SHAFT.roomHi.value.set(b.x1,b.y1,b.z1);
    SHAFT.dust.value=(T.dust||0)*A.k*clamp((24-d)/8,0,1);
  }else SHAFT.dust.value=0;
}
function updateEye(T) {
  const now=performance.now()*.001,dt=clamp(now-ADAPT.last,0,.1),p=camera.matrixWorld.elements;
  const fixed=window.__NQ_CAPTURE&&!ADAPT.live;
  if(ADAPT.look!==T||fixed!==ADAPT.fixed||GAME.state==='title'){
    ADAPT.look=T;ADAPT.fixed=fixed;ADAPT.scale=1;GPOST.meter.reset();
  }
  ADAPT.last=now;
  // A continuous spatial ramp starts on the veranda before crossing the sill.
  let inside=0;
  for(const b of WORLD.indoor) {
    if(p[13]>b.y1||p[12]<b.x0||p[12]>b.x1||p[14]<b.z0||p[14]>b.z1)continue;
    const t=clamp(Math.min(p[12]-b.x0,b.x1-p[12],p[14]-b.z0,b.z1-p[14],b.y1-p[13])*.68,0,1);
    inside=Math.max(inside,t*t*(3-2*t));
  }
  ADAPT.inside=inside;
  const shade=ADAPT.shade=skyShelter(p[12],p[13],p[14]);
  // A covered doorway gradually transitions to the cleaner air inside.
  AIR.fog.value= .851*(1-.481*inside)*(1-.043*shade);
  const gain=1+shade*(T.pr?.387:.155);
  const goal=lerp(gain,T.interior*(T.pr?1:.94),inside);
  const tau=goal>ADAPT.scale?.62:.244;
  ADAPT.scale=fixed?goal:lerp(ADAPT.scale,goal,1-Math.exp(-dt/tau));
  steamUpdate(T,p);
  updateRoomAir(T,p,now,fixed);
  SHAFT.inverse.value.copy(camera.projectionMatrixInverse);
  SHAFT.pose.value.copy(camera.matrixWorld);
  SHAFT.direction.value.set(...T.sunDir).normalize();
  SHAFT.colour.value.set(...T.shaft).multiplyScalar(1+WX.precip*.26);
  SHAFT.mist.value.set(T.mist,(1-.89*inside)*(1-.44*shade),T.horizon);
  return ADAPT.scale;
}
// Analytic integration along a segment through the point lights.
function streetScatter(eye,v,t){
  const air=vec3(0).toVar();
  Loop(AIR.count, ({ i }) => {
    const lp=AIR.posN.element(i),lc=AIR.colN.element(i);
    const Lp=lp.xyz.sub(eye),b=dot(v,Lp);
    const h2=max(dot(Lp,Lp).sub(b.mul(b)),0).add(max(.06,lc.w)).toVar(),rng=lp.w;
    // Integrate (1 - r^2 / R^2)^2 / r^2 over the part of the
    // segment inside the light. h is the closest approach to its
    // softened emitter. In coordinates along the ray r^2 = h^2 + s^2.
    const R2=rng.mul(rng).toVar();
    If(h2.lessThan(R2).and(b.greaterThan(rng.negate())).and(b.lessThan(t.add(rng))),()=>{
      const extent=sqrt(R2.sub(h2)).toVar(),invR=float(1).div(R2);
      const h=sqrt(h2),lo=max(b.negate(),extent.negate()).toVar(),hi=min(t.sub(b),extent).toVar();
      const span=max(0,hi.sub(lo)).toVar();
      // Evaluate the endpoint angles as a single atan2. The two
      // polynomial terms are the falloff integrated over the chord.
      const angle=atan(span.mul(h),h2.add(hi.mul(lo))).div(h);
      const avg=lo.mul(lo).add(hi.mul(lo)).add(hi.mul(hi)).mul(1/3).add(h2).mul(invR);
      const I=max(angle.sub(span.mul(invR).mul(float(2).sub(avg))),0);
      air.addAssign(lc.rgb.mul(I));
    });
  });
  return air.mul(NQN.uAirK).mul(AIR.fog);
}

// Interleaved gradient jitter stays put when the camera stops. Integrate only
// up to opaque depth. Light-space coordinates vary linearly along each ray.
function buildShafts(world,q) {
  const depth=world.getTextureNode('depth'),steps=q===3?15:9;
  const fallback=new THREE.DepthTexture(1,1);fallback.compareFunction=THREE.LessEqualCompare;
  const map=texture(sun.shadow.map?.depthTexture||fallback);
  const beam=SPOTS[GANTRY.slot].caster.shadow;
  const search=texture(beam.map?.depthTexture||fallback);
  const searchMatrix=uniform(beam.matrix,'mat4').onRenderUpdate(()=>beam.matrix);
  const matrix=uniform(sun.shadow.matrix,'mat4').onRenderUpdate(()=>sun.shadow.matrix);
  const viewDistance=()=>sceneViewDepth(depth,passUV);
  const light=convertToTexture(Fn(()=>{
    const st=screenUV,ndc=st.mul(vec2(2,-2)).add(vec2(-1,1));
    const v=SHAFT.inverse.mul(vec4(ndc,1,1)).xyz;
    const eye=SHAFT.pose.mul(vec4(0,0,0,1)).xyz;
    const dir=SHAFT.pose.mul(vec4(v,0)).xyz;
    const D=viewDistance(),travel=min(length(dir).mul(D),42).toVar();
    const ray=normalize(dir).toVar(),seg=ray.mul(travel);
    const a=matrix.mul(vec4(eye,1)).xyz.toVar(),b=matrix.mul(vec4(seg,0)).xyz.toVar();
    const jitter=fract(fract(dot(floor(THREE.TSL.screenCoordinate.xy),vec2(.06711056,.00583715))).mul(52.982)).toVar();
    const sum=float(0).toVar();
    Loop(steps,({i})=>{
      const t=float(i).add(jitter).div(steps);
      const pt=a.add(b.mul(t));
      const edge=max(abs(pt.x.sub(.5)),abs(pt.y.sub(.5)));
      const lit=map.sample(vec2(pt.x,pt.y.oneMinus())).compare(pt.z.sub(.00036));
      const height=max(0,eye.y.add(seg.y.mul(t)));
      sum.addAssign(lit.mul(smoothstep(.45,.5,edge).oneMinus()).div(height.mul(.131).add(1)));
    });
    const phase=pow(max(dot(ray,SHAFT.direction),0),5).mul(2.64).add(0.32);
    // Keep the short path to a face clear while longer sightlines
    // still pick up the sun through gaps in buildings and foliage.
    const amount=smoothstep(1.2,23,travel).mul(.24).add(.59);
    const scattering=travel.mul(-.031).exp().oneMinus().mul(sum.div(steps)).mul(phase).mul(amount);
    // Dust in a sunlit room: march only the stretch of the ray inside it, so a doorway's beam gets every sample.
    const room=float(0).toVar();
    If(SHAFT.dust.greaterThan(0),()=>{
      const safe=select(abs(ray).lessThan(1e-4),vec3(1e-4),ray).toVar();
      const p0=SHAFT.roomLo.sub(eye).div(safe),p1=SHAFT.roomHi.sub(eye).div(safe),lo=min(p0,p1),hi=max(p0,p1);
      const t0=max(max(lo.x,max(lo.y,lo.z)),0).toVar(),t1=min(min(hi.x,min(hi.y,hi.z)),travel).toVar();
      If(t1.greaterThan(t0),()=>{
        const n=q===3?28:18,span=t1.sub(t0).toVar(),lit=float(0).toVar();
        Loop(n,({i})=>{
          const t=t0.add(span.mul(float(i).add(jitter).div(n))).toVar(),P=eye.add(ray.mul(t)).toVar();
          const pt=a.add(b.mul(t.div(travel)));
          // Thin out toward the open sides so the room has no visible outline from the garden.
          const rim=min(min(P.x.sub(SHAFT.roomLo.x),SHAFT.roomHi.x.sub(P.x)),min(P.z.sub(SHAFT.roomLo.z),SHAFT.roomHi.z.sub(P.z)));
          const wisp=sin(P.x.mul(1.7).add(P.y.mul(2.3)).add(NQN.uTime.mul(.21))).mul(sin(P.z.mul(2.1).sub(P.y.mul(1.3)).sub(NQN.uTime.mul(.16)))).mul(.22).add(1);
          // Average over about 20 cm. The slits between shoji panels are thinner than a step and would alias into dots.
          const sunlit=float(0).toVar();
          for(const [x,y] of [[-1,-.4],[.4,-1],[1,.4],[-.4,1]])
            sunlit.addAssign(map.sample(vec2(pt.x,pt.y.oneMinus()).add(SHAFT.soft.mul(vec2(x,y)))).compare(pt.z.sub(.00036)));
          lit.addAssign(sunlit.mul(.25).mul(pow(smoothstep(0,3.2,rim),1.7)).mul(wisp));
        });
        // A wide loading door lights metres of air: level off early so it stays a beam, not a wall.
        room.assign(span.div(n).mul(lit).mul(SHAFT.dust).div(-.42).exp().oneMinus().mul(.42));
      });
    });
    // Dust is coarser than haze: still brightest toward the sun, but visible from the side.
    const roomPhase=pow(max(dot(ray,SHAFT.direction),0),3).mul(1.5).add(.62);
    const steam=steamIntegrate(STEAM.volume,eye,ray,travel,jitter,q===3?20:14);
    const colour=SHAFT.colour.mul(scattering.add(room.mul(roomPhase))).add(steam).add(lampShaft(eye,ray,travel))
      .add(gantryScatter(eye,ray,travel,search,searchMatrix));
    // Attenuate once per ray, including signs and gaps in the skyline.
    const lamps=vec3(0).toVar();
    If(NQN.uAirK.greaterThan(.0001),()=>{
      lamps.assign(streetScatter(eye,ray,length(dir).mul(D).toVar()));
    });
    return vec4(colour.add(lamps),min(D,100));
  })(),null,null,{depthBuffer:false,resolutionScale:.5});
  light.name='Sun shafts';
  const composite=Fn(()=>{
    // Reject across-depth samples instead of blurring through a post or hand.
    // A half-texel tap follows the actual light target. Its ratio to
    // the scene can change as Auto adapts and on large displays.
    const z=min(viewDistance(),100),px=vec2(.5).div(vec2(THREE.TSL.textureSize(light,0)));
    const accum=vec3(0).toVar(),total=float(0).toVar();
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const s=light.sample(passUV.add(px.mul(vec2(x,y)))).toVar();
      const w=float(1).div(abs(s.a.sub(z)).mul(6).div(z.add(.24)).add(1));
      accum.addAssign(s.rgb.mul(w));total.addAssign(w);
    }
    return accum.div(max(.98,total));
  })();
  return {light,map,composite,search};
}
