// Twelve nozzle streams cross the shallow basin. The rim is 1.036 m
// above grade and the wet, walkable plane underneath them is at 1 m.
const CASCADE={
  running:uniform(1),wind:uniform(new THREE.Vector2()),
  ends:Array.from({length:12},()=>new THREE.Vector4()),
  orbits:Array.from({length:3},()=>new THREE.Vector4())
};
CASCADE.end=uniformArray(CASCADE.ends,'vec4').setGroup(renderGroup);
CASCADE.orbit=uniformArray(CASCADE.orbits,'vec4').setGroup(renderGroup);
// Separate feeds phase the pressure on adjacent emitter banks.
// Sample the same launch law on the CPU, in the continuous stream
// and in the ballistic droplets. The derivative tilts the cross section.
const FEEDS=[[1.31,-Math.PI/2,.613],[.82,Math.PI*7/6,.26]];
function nozzleSpeed(time,i){
  let v=3.251;
  for(const [w,offset,k] of FEEDS)v+=k*Math.sin(time*w+i*offset);
  return v;
}

function nozzleNodes(time,i){
  let speed=float(3.251),rate=float(0);
  for(const [w,offset,k] of FEEDS){
    const phase=time.mul(w).add(i.mul(offset));
    speed=speed.add(sin(phase).mul(k));
    rate=rate.add(cos(phase).mul(k*w));
  }
  return {speed,rate};
}

function syncCascade(time){
  const c=CASCADE;
  if(!c.surface)return;
  c.running.value=Math.max(...THEME.fountain)>0?1:0;
  if((PLAYER.x**2+PLAYER.z**2>90**2&&!R3.warming)||!c.running.value)return;
  c.wind.value.set((WX.flowX||0)*.112,(WX.flowZ||0)*.112);
  // Solve the descending root using pressure at departure. The fixed
  // point contracts by < .22 per iteration over the entire cycle.
  for(let i=0;i<12;i++){
    const theta=i*Math.PI/6;
    let age=.707;
    for(let j=0;j<6;j++){
      const u=nozzleSpeed(time-age,i);
      age=(u+Math.sqrt(u*u+19.62*.076))/9.81;
    }
    const r=1.397+age*2.064;
    c.ends[i].set(r*Math.sin(theta)+age*age*c.wind.value.x,r*Math.cos(theta)+age*age*c.wind.value.y,
      age,nozzleSpeed(time-age,i));
  }
}

function catchmentGPU(tile){
  const c=CASCADE,m=basicGPU({depthTest:true,depthWrite:true,side:THREE.FrontSide});
  m.name='Fountain basin';
  const wave=texture(tile);
  const read=st=>wave.sample(st).setUpdateMatrix(false);
  const sun=reference('value','color',SKY_U.uDiscCol),sunDir=reference('value','vec3',SKY_U.uDiscDir);
  m.positionNode=Fn(()=>{
    const p=positionLocal.xz,t=NQN.uTime;
    const s=sin(dot(p,vec2(6.1,3.7)).sub(t.mul(5.7))).mul(.0023)
      .add(sin(dot(p,vec2(-3.9,10.7)).sub(t.mul(7.6))).mul(.0016))
      .add(sin(length(p).mul(18.7).sub(t.mul(6.8))).mul(.0032).mul(c.running));
    return vec3(p.x,s.add(.992),p.y);
  })();
  m.outputNode=Fn(()=>{
    const W=positionWorld,p=W.xz,r=length(p).toVar(),time=NQN.uTime;
    const px=dFdx(p).toVar(),py=dFdy(p).toVar(),fp=max(length(px),length(py)).toVar();
    const V=normalize(cameraPosition.sub(W)).toVar(),d=length(cameraPosition.sub(W));
    const day=PRU.day;
    const wave1=read(p.mul(.131).sub(vec2(time.mul(.029),time.mul(.017)))).toVar();
    const phase=p.yx.mul(vec2(.327,-.327)).add(vec2(time.mul(.057),time.mul(-.04)));
    const wave2=read(phase.add(wave1.xy.mul(.151))).toVar();
    const wave3=read(p.mul(.691).sub(phase.mul(.42)).add(wave2.xy.mul(.114))).toVar();
    // Broad surface normals, a travelling trough from the distributor,
    // then the short wave packets around each submerged impact.
    const energy=c.running.mul(.48).add(NQN.uRain.mul(.21)).add(.35);
    const slope=wave1.xy.sub(.502).mul(.147).sub(wave2.yx.sub(.502).mul(vec2(.11,-.11)))
      .add(wave3.xy.sub(.502).mul(.057)).mul(energy).toVar();
    slope.addAssign(p.div(r).mul(cos(r.mul(18.7).sub(time.mul(6.8)))).mul(.032).mul(c.running));
    const th=atan(p.x,p.y.add(.000001)).mul(1.909859317);
    const idx=floor(fract(th.add(.5).div(12)).mul(12));
    const source=c.end.element(int(idx));
    const delta=p.sub(source.xy),off=max(.0001,length(delta)).toVar();
    const edge=smoothstep(.28,.617,off).oneMinus().mul(c.running);
    const near=smoothstep(.036,.158,fp).oneMinus();
    const crest=cos(off.mul(51).sub(time.mul(16.4)).add(wave2.x.mul(1.46)));
    const plume=exp(off.mul(-7.52)).mul(c.running);
    slope.addAssign(delta.div(off).mul(edge).mul(crest).mul(near).mul(.071));
    slope.addAssign(wave3.yx.sub(.501).mul(plume.mul(2.13)));
    const raindrops=sakuraDrop(p.mul(1.953),time.mul(1.284))
      .add(sakuraDrop(p.mul(3.741).add(.127),time.mul(1.87)).mul(.54));
    slope.addAssign(raindrops.mul(.158).mul(near).mul(NQN.uRain));
    const churn=vec2(0).toVar();
    for(const {origin,drive} of stepRings){
      const age=time.sub(origin.z);
      If(age.lessThan(.641).and(age.greaterThanEqual(0)).and(abs(origin.w.sub(.996)).lessThan(.09)),()=>{
        churn.addAssign(contactWave(p.sub(origin.xy),age,drive,px,py));
      });
    }
    slope.addAssign(churn.mul(1.65));
    const N=normalize(vec3(slope.x.negate(),1,slope.y.negate())).toVar();
    const mu=clampT(dot(N,V),0,1);
    const R=N.mul(mu.mul(2)).sub(V).toVar();
    // The street mirror has a different plane. Reproject a point along
    // the reflected ray, then fade to a local cube at screen edges.
    const target=W.add(R.mul(42));
    const clip=REFLECT.mirror.mul(vec4(target,1));
    const coord=clip.xy.div(max(clip.w,.01)).mul(vec2(.5,-.5)).add(.5).toVar();
    const margin=min(coord,coord.oneMinus());
    const valid=smoothstep(0,.063,min(margin.x,margin.y)).mul(stepT(.01,clip.w)).mul(NQN.uReflOn);
    const reflected=TEXN.refl.sample(coord).setUpdateMatrix(false).rgb.toVar();
    const horizon=localRadiance(W,R,float(.115),NQN.uFogCol.mul(.88));
    const sky=mix(horizon,reflected,valid.mul(.739)).toVar();
    const glint=pow(max(0,dot(normalize(sunDir),R)),296);
    const light=pow(max(0,dot(normalize(sunDir),R)),43);
    sky.addAssign(sun.mul(glint.mul(1.26).add(light.mul(.086))));
    const high=R.y.max(.008);
    // Ray/plane tests of the actual three live projector orbits and
    // the illuminated bezel, including high-angle reflections.
    const disc=length(p.add(R.xz.mul(float(.841).div(high))));
    const lamp=exp(disc.sub(.71).pow2().mul(-124)).mul(1.2)
      .add(smoothstep(.39,.59,disc).oneMinus().mul(1.9));
    const tint=vec3(.126,.664,.93).mul(c.running).mul(mix(1,.23,day));
    const shine=lamp.toVar();
    for(let i=0;i<3;i++){
      const plane=c.orbit.element(i);
      const base=vec3(0,4.5+i*.3,0).sub(W),den=dot(R,plane.xyz);
      const t=dot(base,plane.xyz).mul(sign(den)).div(max(.002,abs(den)));
      const err=length(R.mul(t).sub(base)).sub(plane.w);
      const thickness=fp.mul(.72).add(.116);
      const halo=exp(err.div(thickness).pow2().mul(-.61));
      shine.addAssign(halo.mul(stepT(0,t)).mul(.61-i*.105).mul(float(.116).div(thickness)));
    }
    sky.addAssign(tint.mul(shine).mul(smoothstep(.005,.106,R.y)));
    const fres=pow(mu.oneMinus(),5).mul(.831).add(.098);
    // Refracted pattern on the submerged metal tray. Include the
    // shadow of its centre drum and the return under the outer lip.
    const q=p.sub(V.xz.mul(.09)).add(slope.mul(.154)),rad=length(q);
    const seams=abs(fract(rad.mul(4.32)).sub(.5));
    const tray=smoothstep(.006,.011,seams).mul(.326).add(.677);
    const occlusion=smoothstep(.922,1.47,rad).mul(smoothstep(3.178,3.567,r).oneMinus()).mul(.82).add(.18);
    const ambient=vec3(.013,.032,.04).mul(day.mul(2.24).add(.61));
    const scatter=tint.mul(exp(rad.sub(1.365).mul(-.91)).mul(.131).add(.056));
    const caustic=wave3.z.mul(.17).add(wave2.z.mul(.076)).add(wave2.w.mul(.312)).add(.703);
    const body=ambient.add(scatter).mul(tray).mul(caustic).mul(occlusion);
    const col=mix(body,sky.mul(vec3(.86,.966,1)),fres).toVar();
    const micro=read(p.mul(1.942).add(wave3.xy.mul(.163)).add(vec2(0,time.mul(.123))));
    const mousse=pow(micro.w.mul(1.23).add(micro.z.mul(.478)),2);
    const bubbles=plume.mul(mousse.mul(5.348).add(.482)).add(length(churn).mul(1.689));
    const foam=vec3(.043,.131,.158).add(sky.mul(.191)).add(day.mul(.296));
    col.addAssign(foam.mul(bubbles));
    return vec4(fogMix(col,d),1);
  })();
  return m;
}
// Backlit drops carried by each stream and the smaller spray kicked out
// of the tray. These share a single indexed buffer, independent of the
// finite pool used for arrows and combat effects.
function jetMist(){
  const c=CASCADE,m=basicGPU({transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const g=new THREE.BufferGeometry(),verts=[],drop=[],sprite=[],tri=[];
  m.name='Pressure spray';m.forceSinglePass=true;
  const random=mulberry(4926841);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    for(let j=0;j<182;j++){
      const wet=j>=78,grain=random(),life=random(),phase=TAU*random(),start=random();
      const k=verts.length/3;
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        verts.push(Math.sin(a)*1.7,1.19,Math.cos(a)*1.7);
        sprite.push(x,y,grain,wet?1:0);
        drop.push(i,start,phase,life);
      }
      tri.push(k,k+1,k+2,k+2,k+3,k);
    }
  }
  for(let j=0;j<213;j++){
    const a=TAU*random(),reach=random(),speed=random(),grain=random();
    const k=verts.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      verts.push(1.3,1.17,.01);
      sprite.push(x,y,grain,4);
      drop.push(0,reach,a,speed);
    }
    tri.push(k,k+1,k+2,k+2,k+3,k);
  }
  // Hollow crown followed by a narrower return column. The shot owns
  // stepRings[0], so walking through the spray cannot steal the effect.
  for(let kind=2;kind<=3;kind++){
    for(let i=0;i<=56;i++){
      const a=i*TAU/56,k=verts.length/3;
      for(let h=0;h<5;h++){
        const x=Math.sin(a),z=Math.cos(a),p=i===56?0:a;
        verts.push(x*.12,1+h*.05,z*.12);
        sprite.push(x,z,h*.25,kind);
        drop.push(0,0,p,.5);
        if(i<56&&h<4){
          const v=k+h;tri.push(v,v+1,v+6,v+6,v+5,v);
        }
      }
    }
  }
  g.setIndex(tri);g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('drop',new THREE.Float32BufferAttribute(drop,4));
  g.setAttribute('spray',new THREE.Float32BufferAttribute(sprite,4));
  g.computeVertexNormals();g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.46,0),4.9);
  const r=attribute('drop','vec4'),s=attribute('spray','vec4');
  const motion=varyingProperty('vec3','sprayState');
  m.positionNode=Fn(()=>{
    const time=NQN.uTime,axis=normalize(positionLocal.xz);
    const nozzle=r.x,alt=r.y,th=r.z,grain=s.z,wet=s.w.greaterThan(.5);
    // Keep this shared direction outside the conditional. A lazy
    // expression can reuse a temporary owned by a different branch.
    const outward=vec2(sin(th),cos(th)).toVar();
    const pos=vec3(0).toVar(),speed=vec3(0).toVar(),alpha=float(1).toVar();
    const radius=r.w.mul(.00417).add(.00224).toVar();
    If(wet,()=>{
      const at=c.end.element(int(nozzle)),power=at.w.mul(.21).add(.057);
      const up=grain.pow2().mul(1.81).add(.4).mul(power);
      const life=up.mul(.204);
      const f=fract(time.div(life).add(alt).add(sin(time.mul(1.73).add(th)).mul(.14)));
      const t=f.mul(life).toVar();
      const launch=outward.mul(r.w.mul(.84).add(.44)).add(axis.mul(.36));
      const start=at.xy.add(outward.mul(alt.mul(.119))).sub(axis.mul(t).mul(.09));
      const xz=start.add(launch.mul(t)).add(c.wind.mul(t.pow2()));
      pos.assign(vec3(xz.x,t.mul(up.sub(t.mul(4.905))).add(.995),xz.y));
      speed.assign(vec3(launch.x,up.sub(t.mul(9.81)),launch.y));
      alpha.assign(smoothstep(0,.095,f).mul(smoothstep(.831,1,f).oneMinus()).mul(.81));
      radius.mulAssign(1.13);
    }).Else(()=>{
      const t=fract(time.mul(grain.mul(.119).add(.914)).add(alt)).mul(.968);
      const base=nozzleNodes(time.sub(t),nozzle).speed;
      const scatter=outward.mul(.167).mul(grain.mul(.77).add(.47));
      const launch=axis.mul(2.064).add(scatter);
      const xz=axis.mul(1.397).add(launch.mul(t)).add(c.wind.mul(t.pow2()));
      const up=base.add(alt.sub(.5).mul(.317));
      pos.assign(vec3(xz.x,t.mul(up.sub(t.mul(4.905))).add(1.068),xz.y));
      speed.assign(vec3(launch.x,up.sub(t.mul(9.81)),launch.y));
      alpha.assign(smoothstep(.038,.498,t).mul(smoothstep(.989,1.047,pos.y)));
    });
    const {origin,drive}=stepRings[0];
    const interval=time.sub(origin.z).toVar();
    const live=stepT(abs(origin.w.sub(.992)),.003).mul(stepT(length(origin.xy),3.48)).toVar();
    If(s.w.greaterThan(3.5),()=>{
      const age=interval.sub(alt.pow2().mul(.076)).max(0).min(.54);
      const high=stepT(.71,grain);
      const launch=outward.mul(alt.mul(1.181).add(.594)).mul(high.mul(-.684).add(1))
        .add(drive.xy.mul(drive.z).mul(.624));
      const up=r.w.mul(1.794).add(high.mul(.649)).add(.677);
      const xz=origin.xy.add(launch.mul(age));
      const h=up.sub(age.mul(4.905)).mul(age);
      pos.assign(vec3(xz.x,h.add(.993),xz.y));
      speed.assign(vec3(launch.x,up.sub(age.mul(9.81)),launch.y));
      radius.assign(grain.mul(.0054).add(.0029));
      alpha.assign(live.mul(smoothstep(.001,.023,h)).mul(smoothstep(.312,.484,age).oneMinus()));
    });
    // Project velocity into the eye plane. Short shutter and minimum
    // width with area compensation keep the small glints stable.
    const V=cameraPosition.sub(pos).toVar(),dist=length(V);
    const dir=V.div(max(.001,dist));
    const right=cross(speed,dir).toVar();
    const width=length(right);
    const u=right.div(max(.0001,width)),v=cross(dir,u);
    const pixel=dist.mul(.00139);
    const size=max(radius,pixel);
    const reach=size.add(min(width,3.8).mul(.0064));
    const peak=cos(th.add(time.mul(11.7))).mul(.5).add(.5);
    const bright=pow(peak,4).mul(.793).add(r.w.mul(.463)).add(.27);
    const base=select(s.w.greaterThan(3.5),float(1),c.running);
    alpha.mulAssign(radius.div(size).mul(smoothstep(24,41,dist).oneMinus()).mul(base));
    motion.assign(vec3(alpha,bright,dist));
    const result=pos.add(u.mul(size).mul(s.x)).add(v.mul(reach).mul(s.y)).toVar();
    // Collapse dormant quads before rasterization, especially at the
    // camera when a previously active shot is off the lip.
    If(alpha.lessThan(.0001),()=>{result.assign(pos)});
    If(s.w.greaterThan(1.5).and(s.w.lessThan(3.5)),()=>{
      const axis=drive.xy;
      const k=s.z,unit=s.xy,jet=s.w.greaterThan(2.5);
      const elapsed=time.sub(origin.z);
      const age=clampT(elapsed,0,.36).toVar();
      const twist=th.mul(5).add(age.mul(6.62));
      const twirl=sin(th.mul(7).sub(age.mul(8))).mul(.114).add(cos(twist).mul(.136))
        .add(sin(th.mul(11).add(age.mul(27))).mul(.08));
      const a=clampT(age.div(.213),0,1);
      const b=clampT(age.sub(.043).div(.314),0,1);
      const strength=select(jet,b,a);
      const arc=strength.mul(strength.oneMinus());
      const front=a.mul(a.mul(-.26).add(.548)).add(.024);
      const r0=front.add(twirl.mul(a).mul(.218)).sub(k.oneMinus().mul(arc).mul(.247));
      const r1=sin(k.mul(16).sub(age.mul(47))).mul(.0031).add(k.oneMinus().mul(.016))
        .add(pow(k.oneMinus(),4).mul(.071)).add(.023).mul(twirl.mul(.59).add(1));
      const lift=arc.mul(select(jet,float(.82),float(.637))).mul(twirl.add(.918));
      const y=k.mul(lift.add(.014)).add(.981);
      const adv=axis.mul(drive.z).mul(age).mul(select(jet,k.mul(1.29).add(.232),float(1.125)));
      const xz=origin.xy.add(unit.mul(select(jet,r1,r0))).add(adv);
      result.assign(vec3(xz.x,y,xz.y).mul(live).mul(stepT(.0001,arc)));
      const shine=twirl.add(.61).add(sin(th.mul(17).add(age.mul(56))).mul(.38)).mul(k.mul(.76).add(.49));
      const opacity=smoothstep(0,.199,arc).mul(k.mul(.178).add(.337)).mul(smoothstep(.552,.98,strength).oneMinus());
      motion.assign(vec3(opacity,shine.max(.17),length(cameraPosition.sub(result))));
    });
    return result;
  })();
  m.outputNode=Fn(()=>{
    const fall=smoothstep(.137,.942,dot(s.xy,s.xy)).oneMinus();
    const split=vn(s.xy.mul(18.7).add(s.z.mul(7.6)).sub(NQN.uTime.mul(13.65)));
    const crown=smoothstep(.314,.674,split.add(s.z.oneMinus().mul(.201))).mul(smoothstep(.78,1,s.z).oneMinus());
    const a=select(s.w.greaterThan(1.5).and(s.w.lessThan(3.5)),crown,fall).mul(motion.x).mul(.87);
    const col=mix(vec3(.282,.691,.964),vec3(.908,.963,1.024),PRU.day).mul(motion.y);
    return vec4(fogMix(col,motion.z),a);
  })();
  const w=new THREE.Mesh(g,m);
  w.layers.set(8);w.name='pressure-spray';w.userData.streamRadius=48;w.matrixAutoUpdate=false;
  scene.add(w);WORLD_MESHES.push(w);
  return w;
}

function pressureJets(){
  const c=CASCADE;
  const g=new THREE.BufferGeometry(),verts=[],flow=[],tri=[],steps=38,sides=8;
  for(let i=0;i<12;i++){
    const theta=i*Math.PI/6,x=Math.sin(theta),z=Math.cos(theta);
    for(let j=0;j<=steps;j++){
      const f=j/steps;
      for(let k=0;k<sides;k++){
        const slot=verts.length/3,a=k*TAU/sides;
        verts.push(x*(1.397+f*1.47),1.068+f*(1-f)*2.3,z*(1.397+f*1.47));
        flow.push(f,Math.cos(a),Math.sin(a),i);
        if(j===steps)continue;
        const following=slot+1-(k===sides-1?sides:0);
        tri.push(slot,following,following+sides,slot,following+sides,slot+sides);
      }
    }
  }
  g.setIndex(tri);
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('jet',new THREE.Float32BufferAttribute(flow,4));
  g.computeVertexNormals();
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.41,0),3.7);
  const m=basicGPU({transparent:true,depthWrite:false});
  const attr=attribute('jet','vec4'),frame=varyingProperty('vec3','jetNormal');
  const clock=varyingProperty('float','departure');
  m.name='Jet water';
  m.positionNode=Fn(()=>{
    const i=attr.w,age=attr.x.mul(c.end.element(int(i)).z);
    const time=NQN.uTime.sub(age);
    const {speed,rate:thrust}=nozzleNodes(time,i);
    const df=speed.sub(age.mul(thrust.add(9.81)));
    const axis=normalize(positionLocal.xz);
    const path=axis.mul(age.mul(2.064).add(1.397)).add(c.wind.mul(age.pow2()));
    const y=age.mul(speed.sub(age.mul(4.905))).add(1.068);
    const D=axis.mul(2.064).add(c.wind.mul(age.mul(2)));
    const T=normalize(vec3(D.x,df,D.y)),B=normalize(vec3(D.y,0,D.x.negate()));
    const A=cross(T,B);
    const phase=i.mul(23.864).add(time.mul(21.48));
    const pulse=sin(phase.mul(2.03)).mul(.261).add(sin(phase.mul(1.341)).mul(.254));
    const ragged=attr.x.mul(1.23).add(.207);
    // Cross-section varies inversely with speed along the stream.
    const ratio=speed.pow2().add(4.26).div(df.pow2().add(4.26));
    const r=pulse.mul(ragged).add(1).mul(.0226).mul(sqrt(sqrt(ratio)));
    const bend=sin(phase.mul(.713)).mul(.022).mul(ragged);
    const shake=cos(phase.mul(.828)).mul(.017).mul(ragged);
    frame.assign(B.mul(attr.y).add(A.mul(attr.z)));
    clock.assign(phase);
    return vec3(path.x,y,path.y).add(B.mul(bend)).add(A.mul(shake)).add(frame.mul(r));
  })();
  const disc=reference('value','color',SKY_U.uDiscCol),sun=reference('value','vec3',SKY_U.uDiscDir);
  m.outputNode=Fn(()=>{
    const W=positionWorld,V=normalize(cameraPosition.sub(W)),d=length(cameraPosition.sub(W));
    const f=attr.x,day=PRU.day;
    // One raster pixel covers most of a distant jet. Filter the
    // transverse capillary ripples before evaluating its narrow glints.
    const scale=cameraProjectionMatrix.element(1).element(1).mul(THREE.TSL.viewportSize.y);
    const pitch=positionView.z.mul(-2).div(scale);
    const width=smoothstep(0.004,0.024,pitch).toVar();
    const fine=smoothstep(.23,1.09,fwidth(clock)).oneMinus().mul(width.mul(-0.356).add(1));
    const breakup=smoothstep(.079,.771,f);
    const rnd=vn(vec2(clock.mul(1.12),attr.w)).toVar();
    const cap=vn(vec2(clock.mul(6.68).add(attr.y.mul(3.84)),attr.z.mul(6.13).add(attr.w)));
    const flow=vn(vec2(clock.mul(1.63).add(attr.y.mul(.736)),attr.z.mul(.661).add(attr.w)));
    const micro=mix(cap,flow.mul(.62).add(.19),width.mul(0.82)).toVar();
    const chop=mix(vn(vec2(clock.mul(.963),attr.z.mul(3.4).add(attr.w))),micro,fine.mul(.482)).toVar();
    const bend=vec3(sin(clock.mul(.77)),rnd.sub(.5),cos(clock.mul(1.85))).mul(.32);
    const N=normalize(frame.add(bend.mul(breakup.mul(.73).add(.32))));
    const mu=abs(dot(N,V));
    const R=THREE.TSL.reflect(V.negate(),N).toVar();
    const sky=localRadiance(W,R,width.mul(0.291).add(.131),NQN.uFogCol.mul(1.62));
    const glint=pow(max(0,dot(normalize(sun),R)),91);
    const rim=mix(pow(clampT(mu,0,1).oneMinus(),3),.15,width.mul(.389));
    const white=pow(clampT(rnd.add(chop).add(micro.mul(.43)).sub(.466),0,1),7);
    const roll=pow(smoothstep(.273,.899,flow),3);
    const flash=mix(roll.mul(0.296).add(.057),white,fine);
    const scatter=flash.mul(2.7).add(chop.mul(.476)).add(rim.mul(.73)).add(.149);
    const light=mix(vec3(.176,.516,.687),vec3(.38,.473,.487),day);
    const lum=scatter.mul(smoothstep(.071,.85,f).mul(.36).add(.47)).mul(mix(.71,1,day));
    const col=sky.mul(.82).add(light.mul(lum)).add(disc.mul(glint).mul(.52).mul(width.mul(-.74).add(1)))
      .add(light.mul(width).mul(0.084));
    const cut=mix(.605,smoothstep(.191,.672,rnd.mul(.65).add(micro.mul(.35))),fine);
    const opacity=mix(1,cut,breakup).mul(rim.mul(.5).add(chop.mul(.47)).add(.346));
    const a=opacity.mul(smoothstep(.992,1.035,W.y)).mul(c.running).mul(smoothstep(32,56,d).oneMinus());
    return vec4(fogMix(col,d),min(.946,a));
  })();
  const w=new THREE.Mesh(g,m);
  w.layers.set(8);w.matrixAutoUpdate=false;w.name='pressure-jets';w.userData.streamRadius=64;
  scene.add(w);WORLD_MESHES.push(w);
  return w;
}

function installCascade(tile){
  CASCADE.jets=pressureJets();
  CASCADE.spray=jetMist();
  const g=new THREE.RingGeometry(.689,3.527,112,23);
  g.rotateX(-Math.PI/2);g.translate(0,.992,0);
  const w=CASCADE.surface=new THREE.Mesh(g,catchmentGPU(tile));
  // Draw the opaque water just after street depth. When the player is
  // on the rim the hidden tray alone can fill the screen at 4K.
  w.layers.set(8);w.matrixAutoUpdate=false;w.name='pressure-basin';w.renderOrder=-8;w.userData.streamRadius=80;
  scene.add(w);WORLD_MESHES.push(w);
}
