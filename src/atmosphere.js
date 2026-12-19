// Exposure follows protected middle tones. The small meter is sampled only
// after the normal render has submitted, with at most one read in flight.
const ADAPT={look:null,last:-1,scale:1,meter:1,running:false,samples:0,inside:0,live:false};
const SHAFT={
  colour:uniform(new THREE.Vector3()),direction:uniform(new THREE.Vector3()),
  inverse:uniform(new THREE.Matrix4()),pose:uniform(new THREE.Matrix4()),
  mist:uniform(new THREE.Vector3())
};
function makeMeter(world) {
  const target=new THREE.RenderTarget(12,8,{depthBuffer:false,type:THREE.UnsignedByteType});
  const mat=new THREE.NodeMaterial(),source=texture(world.getTexture('output'));
  mat.fragmentNode=Fn(()=>{
    const rgb=source.sample(uv().mul(.88).add(.06)).rgb;
    const Y=clampT(dot(rgb,vec3(.2126,.7152,.0722)),.001,1);
    return vec4(THREE.TSL.log2(Y).mul(.1).add(1),0,0,1);
  })();
  const quad=new THREE.QuadMesh(mat);quad.name='Luminance';
  return {target,quad,dispose(){target.dispose();mat.dispose()}};
}
function readMeter() {
  const m=GPOST.meter,look=THEME;
  if(!m||ADAPT.running||R3.tick%12||R3.warming||GAME.state==='title'||
    (window.__NQ_CAPTURE&&!ADAPT.live)||WX.flash>.02)return;
  const prev=renderer.getRenderTarget();
  renderer.setRenderTarget(m.target);
  try {m.quad.render(renderer)} finally {renderer.setRenderTarget(prev)}
  ADAPT.running=true;
  renderer.readRenderTargetPixelsAsync(m.target,0,0,12,8).then(data=>{
    if(GPOST.meter!==m||THEME!==look)return;
    // WebGPU aligns row starts to 256 bytes but the last row ends at pixel 12.
    // WebGL uses 48 bytes per row. Dividing buffer length by 8 reads padding.
    const stride=data.length===12*8*4?48:256;
    let sum=0,total=0,highlights=0;
    for(let y=0;y<8;y++)for(let x=0;x<12;x++){
      const weight=(x>=3&&x<9&&y>=2&&y<6)?3:1;
      const logY=data[y*stride+x*4]/25.5-10;
      sum+=weight*clamp(logY,-8.5,-.85);total+=weight;
      highlights+=weight*clamp((logY+1.2)/1.2,0,1);
    }
    const lum=2**(sum/total);
    // Softly weight the bright upper tail. Looking into a doorway should
    // leave a little headroom for the sky while metering the darker room.
    const headroom=1-.17*Math.min(1,highlights*2.5/total);
    const key=clamp(headroom*(look.middle/lum)**(look.pr ? .268 : .235),.737,1.46);
    ADAPT.meter=lerp(ADAPT.meter,key,.69);
    ADAPT.samples++;ADAPT.luminance=lum;
  }).catch(()=>{ADAPT.meter=1}).finally(()=>{ADAPT.running=false});
}
function updateEye(T) {
  const now=performance.now()*.001,dt=clamp(now-ADAPT.last,0,.1),p=camera.matrixWorld.elements;
  const fixed=window.__NQ_CAPTURE&&!ADAPT.live;
  if(ADAPT.look!==T){ADAPT.look=T;ADAPT.meter=1;ADAPT.scale=1}
  ADAPT.last=now;
  // A continuous spatial ramp starts on the veranda before crossing the sill.
  let inside=0;
  for(const b of WORLD.indoor) {
    if(p[13]>b.y1||p[12]<b.x0||p[12]>b.x1||p[14]<b.z0||p[14]>b.z1)continue;
    const t=clamp(Math.min(p[12]-b.x0,b.x1-p[12],p[14]-b.z0,b.z1-p[14],b.y1-p[13])*.68,0,1);
    inside=Math.max(inside,t*t*(3-2*t));
  }
  ADAPT.inside=inside;
  const goal=lerp(1,T.interior*(T.pr?1:.94),inside)*(fixed?1:ADAPT.meter);
  const tau=goal>ADAPT.scale?.62:.244;
  ADAPT.scale=fixed?goal:lerp(ADAPT.scale,goal,1-Math.exp(-dt/tau));
  SHAFT.inverse.value.copy(camera.projectionMatrixInverse);
  SHAFT.pose.value.copy(camera.matrixWorld);
  SHAFT.direction.value.set(...T.sunDir).normalize();
  SHAFT.colour.value.set(...T.shaft).multiplyScalar(1+WX.precip*.26);
  SHAFT.mist.value.set(T.mist,1-.89*inside,T.horizon);
  return ADAPT.scale;
}
// Interleaved gradient jitter stays put when the camera stops. Integrate only
// up to opaque depth. Light-space coordinates vary linearly along each ray.
function buildShafts(world,q) {
  const depth=world.getTextureNode('depth'),steps=q===3?15:9;
  const fallback=new THREE.DepthTexture(1,1);fallback.compareFunction=THREE.LessEqualCompare;
  const map=texture(sun.shadow.map?.depthTexture||fallback);
  const matrix=uniform(sun.shadow.matrix,'mat4').onRenderUpdate(()=>sun.shadow.matrix);
  const viewDistance=()=>float(.03).div(max(float(1).sub(depth.sample(screenUV).r.mul(1-.03/1400)),.00002));
  const light=convertToTexture(Fn(()=>{
    const st=screenUV,ndc=st.mul(vec2(2,-2)).add(vec2(-1,1));
    const v=SHAFT.inverse.mul(vec4(ndc,1,1)).xyz;
    const eye=SHAFT.pose.mul(vec4(0,0,0,1)).xyz;
    const dir=SHAFT.pose.mul(vec4(v,0)).xyz;
    const D=viewDistance(),travel=min(length(dir).mul(D),42).toVar();
    const ray=normalize(dir).toVar(),seg=ray.mul(travel);
    const a=matrix.mul(vec4(eye,1)).xyz.toVar(),b=matrix.mul(vec4(seg,0)).xyz.toVar();
    const jitter=fract(fract(dot(floor(st.mul(GRADE_U.uRes).mul(.5)),vec2(.06711056,.00583715))).mul(52.982));
    const sum=float(0).toVar();
    Loop(steps,({i})=>{
      const t=float(i).add(jitter).div(steps);
      const pt=a.add(b.mul(t));
      const edge=max(abs(pt.x.sub(.5)),abs(pt.y.sub(.5)));
      const lit=map.sample(vec2(pt.x,pt.y.oneMinus())).compare(pt.z.sub(.00036));
      const height=max(0,eye.y.add(seg.y.mul(t)));
      sum.addAssign(lit.mul(smoothstep(.45,.5,edge).oneMinus()).div(height.mul(.131).add(1)));
    });
    const phase=pow(max(dot(ray,SHAFT.direction),0),5).mul(2.9).add(.36);
    const scattering=travel.mul(-.038).exp().oneMinus().mul(sum.div(steps)).mul(phase);
    return vec4(SHAFT.colour.mul(scattering),min(D,100));
  })()).setResolutionScale(.5);
  light.name='Sun shafts';
  const composite=Fn(()=>{
    // Reject across-depth samples instead of blurring through a post or hand.
    const z=min(viewDistance(),100),px=vec2(1).div(GRADE_U.uRes);
    const accum=vec3(0).toVar(),total=float(0).toVar();
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const s=light.sample(screenUV.add(px.mul(vec2(x,y)))).toVar();
      const w=float(1).div(abs(s.a.sub(z)).mul(6).div(z.add(.24)).add(1));
      accum.addAssign(s.rgb.mul(w));total.addAssign(w);
    }
    return accum.div(max(.98,total));
  })();
  return {light,map,composite};
}
