const RAIN_U={
  uAlpha:uniform(.5), uRainCol:uniform(new THREE.Color()),
  uDens:uniform(.7), uWind:uniform(new THREE.Vector2(.4,0)),
  rate:uniform(new THREE.Vector2()), speed:uniform(new THREE.Vector3())
};
const SNOW_U = { uAlpha: uniform(0.9), uCol: uniform(new THREE.Color()), uDens: uniform(0), uDrift: uniform(new THREE.Vector2()), uPx: uniform(1) };
const MOTES_U = {
  uSunK: uniform(0), uPetalK: uniform(0), uDrift: uniform(new THREE.Vector2()), uPx: uniform(1),
  uDustCol: uniform(new THREE.Color(1, .94, .80)), uPetalCol: uniform(new THREE.Color(1, .76, .84))
};
// Evaluate the position in the same scope as the vertex transform, even
// before the roof map is ready. A zero mapping scale means open sky.
const indoorAt = (x,z,y) => stepT(.000001,NQN.uOccB.z).mul(stepT(max(y,float(.1)),
  TEXN.indoor.sample(vec2(x,z).sub(NQN.uOccB.xy).mul(NQN.uOccB.zw)).level(0).r.mul(25.5)));

function rainGPU() {
  // Two camera-centred cells. The smaller one supplies the defocused
  // near field. Both move in world space, wrapping only outside the fade.
  const near=463,wide=7561,tiles=37,total=near+wide+tiles*tiles;
  const g=new THREE.InstancedBufferGeometry();
  g.index=SPRITE_QUAD.index;
  g.setAttribute('position',SPRITE_QUAD.attributes.position);
  const rng=mulberry(0x9f72bb1),drops=new Float32Array(4*total);
  for(let i=0;i<near+wide;i++){
    const d=i*4;
    drops[d]=rng();drops[d+1]=rng();drops[d+2]=rng();
    drops[d+3]=rng()+(i<near?1:0);
  }
  // One extra section of the same draw tracks the visible drops
  // whose trajectories end underfoot on the street.
  for(let id=0;id<tiles*tiles;id++){
    const d=(near+wide+id)*4;
    drops[d]=id%tiles-(tiles>>1);drops[d+1]=Math.floor(id/tiles)-(tiles>>1);
    drops[d+3]=2;
  }
  g.setAttribute('weather',new THREE.InstancedBufferAttribute(drops,4));
  g.instanceCount=total;
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const U=RAIN_U;
  const m=basicGPU({transparent:true,depthWrite:false,...ADD});
  const glow=varyingProperty('vec3','rainGlow');
  const rim=varyingProperty('float','rainEdge');
  m.vertexNode=Fn(()=>{
    const input=attribute('weather','vec4'),q=attribute('position','vec3').xy,T=NQN.uTime;
    const layer=input.w,street=layer.greaterThanEqual(2);
    const cp=cameraPosition,head=vec3(0).toVar(),delta=vec3(0).toVar();
    const sd=fract(layer).toVar(),rnd=float(0).toVar(),fade=float(1).toVar();
    const exposure=float(.011).toVar(),len=float(.1).toVar(),splash=float(0).toVar();
    const wind=U.uWind.mul(.296).toVar();
    If(street,()=>{
      const cell=floor(cp.xz.mul(1.93)).add(input.xy).toVar();
      const phase=rainClock(cell,T).toVar();
      const at=cell.add(.5).add(phase.xy).div(1.93).toVar();
      const before=phase.w.oneMinus().div(phase.z),after=phase.w.div(phase.z);
      sd.assign(h21(cell.add(86.92)));rnd.assign(h21(cell.sub(54.12)));
      fade.assign(smoothstep(6.34,8.6,length(at.sub(cp.xz))).oneMinus());
      If(after.lessThan(.18),()=>{
        // A crown catches the light. The ejected droplet rises for
        // about 65 ms before dropping back to the same patch of water.
        const angle=sd.mul(6.28318);
        const radial=vec2(cos(angle),sin(angle)).mul(rnd.mul(.482).add(.193)).add(wind.mul(.61));
        const up=sd.mul(.465).add(.385),height=after.mul(up.sub(after.mul(4.905)));
        const q=at.add(radial.mul(after)).toVar();
        head.assign(vec3(q.x,height.add(.025),q.y));
        const arc=vec3(radial.x,up.sub(after.mul(9.81)),radial.y);
        exposure.assign(.0062);len.assign(.013);
        delta.assign(arc.mul(exposure.negate()));
        fade.mulAssign(smoothstep(.071,.152,after).oneMinus().mul(smoothstep(-.006,.014,height)));
        splash.assign(1);
      }).Else(()=>{
        const speed=sd.mul(3.81).add(5.57);
        const height=before.mul(speed).toVar();
        const q=at.sub(wind.mul(height));
        head.assign(vec3(q.x,height.add(.025),q.y));
        exposure.assign(rnd.mul(.0074).add(.007));
        len.assign(speed.mul(exposure));
        delta.assign(vec3(wind.x.negate(),1,wind.y.negate()).mul(len));
        fade.mulAssign(smoothstep(1.54,2.66,height).oneMinus().mul(.591));
      });
    }).Else(()=>{
      const width=layer.greaterThanEqual(1).select(float(10.4),float(38.6)).toVar();
      rnd.assign(fract(sd.mul(7.31).add(input.x.mul(6.85)).add(input.y.mul(3.55))));
      exposure.assign(fract(rnd.mul(7.96)).mul(.0108).add(.0082));
      const fall=sd.mul(3.81).add(5.57);
      len.assign(fall.mul(exposure));
      const y=gmod(input.z.mul(width).sub(T.mul(fall)).sub(cp.y),width).sub(width.mul(.5)).add(cp.y).toVar();
      const eddy=sin(T.mul(1.21).add(input.y.mul(8.7))).mul(.037);
      const flow=wind.add(vec2(eddy,eddy.mul(-.51))).toVar();
      const grid=input.xy.mul(width).sub(flow.mul(y.sub(1.6)));
      const wrap=v=>gmod(v,width).sub(width.mul(.5));
      head.assign(vec3(wrap(grid.x.sub(cp.x)).add(cp.x),y,wrap(grid.y.sub(cp.z)).add(cp.z)));
      delta.assign(vec3(flow.x.negate(),1,flow.y.negate()).mul(len));
      fade.assign(smoothstep(.346,.49,length(head.sub(cp)).div(width)).oneMinus());
    });
    const diff=head.sub(cp).toVar(),range=length(diff).toVar();
    fade.mulAssign(smoothstep(.61,1.81,range));
    const patchD=sin(head.x.mul(.09).add(T.mul(.35))).mul(sin(head.z.mul(.075).sub(T.mul(.27)))).mul(.3).add(1);
    const density=U.uDens.mul(patchD).toVar();
    const alpha=fade.mul(smoothstep(rnd,rnd.add(.026),density)).toVar();
    const mv=cameraViewMatrix.mul(vec4(head,1)).toVar();
    const end=head.add(delta).toVar();
    // Every corner goes to the same point outside the far plane if dry.
    const clip=vec4(0,0,2,1).toVar();
    glow.assign(vec3(0));rim.assign(0);
    If(alpha.greaterThan(.0001).and(mv.z.lessThan(-.12)),()=>{
      const blocked=max(indoorAt(head.x,head.z,head.y),indoorAt(end.x,end.z,end.y));
      If(blocked.lessThan(.5),()=>{
        const axis=cameraViewMatrix.mul(vec4(delta.add(U.speed.mul(exposure)),0)).xyz;
        const tail=mv.xyz.add(axis).toVar();
        const z=mv.z.negate().toVar();
        // Project the velocity into the film plane and add the rotation
        // during a short exposure. Keep glints small even during a snap turn.
        const travel=tail.xy.mul(mv.z.div(min(tail.z,-.064))).sub(mv.xy);
        const h=travel.add(U.rate.mul(z).mul(exposure)).toVar();
        const span=length(h).toVar();
        const dir=select(span.greaterThan(.0001),h.div(max(.0001,span)),vec2(0,1)).toVar();
        const side=vec2(dir.y,dir.x.negate());
        const size=GRADE_U.uRes.y.div(1080);
        const blur=smoothstep(.88,3.75,range).oneMinus();
        const pixel=z.mul(2).div(GRADE_U.uRes.y.mul(cameraProjectionMatrix.element(1).y));
        const diameter=sd.mul(.0027).add(.0011).add(splash.mul(.0065)).toVar();
        const footprint=size.mul(blur.mul(2.22).add(.784));
        const filter=sqrt(footprint.pow2().add(.411)).toVar();
        const radius=pixel.mul(filter).add(diameter.mul(.491)).toVar();
        const height=min(span,z.mul(.115)).toVar();
        const body=q.y.add(1).mul(.5);
        const offset=side.mul(q.x.mul(radius)).add(dir.mul(body.mul(height).add(q.y.mul(radius))));
        clip.assign(cameraProjectionMatrix.mul(mv.add(vec4(offset,0,0))));
        rim.assign(radius.div(height.add(radius.mul(2))));
        const ray=diff.div(max(.1,range)).toVar();
        const spill=TEXN.occ.sample(head.xz.sub(NQN.uOccB.xy).mul(NQN.uOccB.zw)).depth(int(1)).level(0).toVar();
        const beam=smoothstep(.921,.991,dot(ray,DREAD.beam.xyz)).mul(DREAD.beam.w);
        const light=U.uRainCol.mul(.206).add(vec3(.41,.36,.3).mul(beam)).toVar();
        const neon=vec3(.368,.205,.063).mul(spill.b).add(vec3(.059,.21,.312).mul(spill.a));
        light.addAssign(neon.mul(NQN.uNeon.add(.12)));
        If(GANTRY.lens.w.greaterThan(.0001),()=>{
          const p=head.sub(GANTRY.lens.xyz).toVar(),d=dot(p,p).add(1).toVar();
          const ax=GANTRY.axis;
          const cos=dot(p,ax.xyz).mul(THREE.TSL.inverseSqrt(d));
          const peak=smoothstep(Math.cos(GANTRY.angle),Math.cos(GANTRY.angle*(1-GANTRY.pen)),cos).mul(GANTRY.lens.w);
          const win=clampT(d.div(ax.w.mul(ax.w)).pow2().oneMinus(),0,1);
          light.addAssign(vec3(570,735,870).mul(win.pow2()).mul(peak).div(d));
        });
        If(LAMP.pos.w.greaterThan(.0001),()=>{
          const p=head.sub(LAMP.pos.xyz).toVar(),s=dot(p,LAMP.axis.xyz).toVar(),r=dot(p,p).toVar();
          const focus=smoothstep(.919,.993,s.mul(THREE.TSL.inverseSqrt(max(.001,r))));
          const along=smoothstep(7.5,LAMP.axis.w,s).oneMinus().mul(lampDepth(p,s));
          light.addAssign(vec3(4.9,2.505,.847).mul(focus).mul(along).mul(LAMP.pos.w).div(r.add(.29)));
        });
        // Evaluate the live lights once per corner, including the glow
        // of a moving special arrow. The streak itself is a soft capsule.
        Loop(AIR.count,({i})=>{
          const lamp=AIR.posN.element(i).toVar(),v=lamp.xyz.sub(head).toVar();
          const d2=dot(v,v).add(.362).toVar(),r2=lamp.w.mul(lamp.w).toVar();
          If(d2.lessThan(r2),()=>{
            const inv=THREE.TSL.inverseSqrt(d2);
            const k=smoothstep(.56,1,dot(ray,v).mul(inv));
            const att=d2.div(r2).oneMinus().pow2().mul(inv).mul(k.mul(.721).add(.168));
            light.addAssign(AIR.colN.element(i).rgb.mul(att));
          });
        });
        const damp=clampT(len.div(max(.012,span)),.28,1.28);
        const scatter=sd.mul(.53).add(.29).mul(blur.mul(-.64).add(1)).mul(splash.mul(1.79).add(1));
        // Compensate for subpixel width without doubling brightness
        // when the same lens is rendered on a denser display.
        const correction=clampT(size.mul(1.012).div(sqrt(size.mul(.784).pow2().add(.411))),.48,1.4);
        const gain=alpha.mul(U.uAlpha).mul(scatter).mul(damp).mul(correction).mul(1.176);
        glow.assign(light.div(light.mul(.692).add(1)).mul(gain));
      });
    });
    return clip;
  })();
  m.fragmentNode=taaReactive(Fn(()=>{
    const q=attribute('position','vec3').xy,y=q.y.add(1).mul(.5);
    const edge=max(0,min(y,y.oneMinus()).div(max(.001,rim)).oneMinus());
    const r=dot(vec2(q.x,edge),vec2(q.x,edge));
    const k=smoothstep(0,1,r).oneMinus();
    const hot=smoothstep(.07,.59,y).oneMinus().mul(.45).add(.65);
    return vec4(glow.mul(hot).mul(k),0);
  })(),30);
  m.uniforms=U;
  return new THREE.Mesh(g,m);
}

// Soft flakes drift and swirl with the integrated wind, so a gust
// changes their velocity without moving their whole field at once.
function snowGPU(n) {
  const g=new THREE.InstancedBufferGeometry();
  g.index=SPRITE_QUAD.index;g.setAttribute('position',SPRITE_QUAD.attributes.position);
  const p=new Float32Array(n*3),s=new Float32Array(n);
  for(let i=0;i<n;i++){
    p[i*3]=Math.random()*50;p[i*3+1]=Math.random()*50;
    p[i*3+2]=Math.random()*36;s[i]=Math.random();
  }
  g.setAttribute('dpos', new THREE.InstancedBufferAttribute(p, 3)); g.setAttribute('dseed', new THREE.InstancedBufferAttribute(s, 1));
  g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const U = SNOW_U, m = basicGPU({ transparent: true, depthWrite: false, ...ADD });
  const P = attribute('dpos', 'vec3'), sd = attribute('dseed', 'float'), T = NQN.uTime, cp = cameraPosition, S = 24;
  const rnd = fract(sd.mul(7.31).add(P.x.mul(0.137)).add(P.y.mul(0.071)));
  const sw = sin(T.mul(rnd.add(0.7)).add(P.x.mul(3.1))).mul(0.7), sw2 = cos(T.mul(rnd.mul(0.8).add(0.5)).add(P.y.mul(2.3))).mul(0.5);
  const x = gmod(P.x.mul(0.48).add(U.uDrift.x).add(sw).sub(cp.x), float(S)).sub(S * 0.5).add(cp.x);
  const z = gmod(P.y.mul(0.48).add(U.uDrift.y).add(sw2).sub(cp.z), float(S)).sub(S * 0.5).add(cp.z);
  const y = gmod(P.z.mul(0.55).sub(T.mul(rnd.mul(1.1).add(1.3))).sub(cp.y), float(20)).sub(4).add(cp.y);
  const distance=length(vec3(x,y,z).sub(cp));
  const fade=smoothstep(.38,1.76,distance).mul(smoothstep(7.8,13.55,distance).oneMinus());
  const K=stepT(rnd,U.uDens).mul(fract(rnd.mul(13.7)).mul(.64).add(.256))
    .mul(indoorAt(x,z,y).oneMinus()).mul(fade);
  const phase=sd.mul(33).add(T.mul(rnd.add(.9)));
  m.vertexNode = Fn(() => {
    const mv=cameraViewMatrix.mul(vec4(x,y,z,1));
    const size=fract(rnd.mul(5.3)).pow2().mul(42).add(16).mul(sin(phase).mul(.17).add(.94));
    const px=K.greaterThan(0).select(clampT(U.uPx.mul(size).div(max(mv.z.negate(),.1)),1.5,U.uPx.mul(15)),float(0));
    return spriteClip(mv,px);
  })();
  m.fragmentNode=taaReactive(Fn(()=>{
    const q=attribute('position','vec3').xy;
    const fall=length(vec2(q.x.add(q.y.mul(varying(sin(phase)).mul(.33))),q.y.mul(.859)));
    const feather=smoothstep(.02,1,fall).oneMinus();
    const glow=feather.mul(.61).add(feather.pow2().mul(.32));
    return vec4(U.uCol.mul(glow.mul(varying(K)).mul(U.uAlpha)),0);
  })(),12);
  m.uniforms = U; return new THREE.Mesh(g, m);
}

// Sunlit airborne pollen/dust motes across open air + backlit tumbling cherry petals
// drifting around Sakura Gardens and the Plaza planters. Zero extra textures, zero CPU cost.
function motesGPU(n) {
  const g=new THREE.InstancedBufferGeometry();
  g.index=SPRITE_QUAD.index;g.setAttribute('position',SPRITE_QUAD.attributes.position);
  const p=new Float32Array(n*3),s=new Float32Array(n);
  const rng=mulberry(0x5a4c91f);
  for(let i=0;i<n;i++){
    p[i*3]=rng()*28;p[i*3+1]=rng()*28;p[i*3+2]=rng()*14;s[i]=rng();
  }
  g.setAttribute('mpos',new THREE.InstancedBufferAttribute(p,3));
  g.setAttribute('mseed',new THREE.InstancedBufferAttribute(s,1));
  g.instanceCount=n;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const U=MOTES_U,m=basicGPU({transparent:true,depthWrite:false,...ADD});
  const mCol=varyingProperty('vec3','moteCol');
  const mShape=varyingProperty('vec3','moteShape'); // x=isPetal, y=spinAngle, z=tilt
  m.vertexNode=Fn(()=>{
    const P=attribute('mpos','vec3'),sd=attribute('mseed','float'),T=NQN.uTime,cp=cameraPosition,S=24;
    const rnd=fract(sd.mul(9.71).add(P.x.mul(.19)).add(P.y.mul(.13)));
    const isPetalSeed=stepT(.52,sd);
    const sw=sin(T.mul(rnd.mul(.45).add(.35)).add(P.x.mul(2.1))).mul(1.15);
    const sw2=cos(T.mul(rnd.mul(.38).add(.28)).add(P.y.mul(1.9))).mul(0.95);
    const fallRate=mix(float(.08),float(.46),isPetalSeed).mul(rnd.mul(.55).add(.72));
    const x=gmod(P.x.add(U.uDrift.x).add(sw).sub(cp.x),float(S)).sub(S*.5).add(cp.x);
    const z=gmod(P.y.add(U.uDrift.y).add(sw2).sub(cp.z),float(S)).sub(S*.5).add(cp.z);
    const y=gmod(P.z.sub(T.mul(fallRate)).sub(cp.y),float(12)).sub(2.4).add(cp.y);
    const pos=vec3(x,y,z),diff=pos.sub(cp),dist=length(diff);
    const ray=diff.div(max(.1,dist));
    const nearGardens=smoothstep(138,164,z).max(smoothstep(42,24,max(abs(x),abs(z))));
    const petalMask=isPetalSeed.mul(nearGardens).mul(U.uPetalK);
    const dustMask=isPetalSeed.oneMinus().mul(U.uSunK);
    const active=max(petalMask,dustMask);
    const fade=smoothstep(.8,2.6,dist).mul(smoothstep(9.5,14.5,dist).oneMinus())
      .mul(smoothstep(.15,.75,y)).mul(indoorAt(x,z,y).oneMinus());
    const glint=pow(max(0,dot(ray,NQN.uSunDir)),4.5);
    const shimmer=sin(T.mul(rnd.mul(2.2).add(1.1)).add(sd.mul(41))).mul(.32).add(.68);
    const dustCol=U.uDustCol.mul(glint.mul(1.85).add(.28)).mul(shimmer).mul(.24);
    const petalCol=U.uPetalCol.mul(glint.mul(1.35).add(.42)).mul(shimmer.mul(.35).add(.65)).mul(.44);
    const isPetal=petalMask.greaterThan(dustMask);
    mCol.assign(select(isPetal,petalCol,dustCol).mul(active).mul(fade));
    const spin=T.mul(rnd.mul(1.8).add(.9)).add(sd.mul(27));
    const tilt=sin(T.mul(rnd.mul(2.4).add(1.3)).add(P.x)).mul(.55).add(.62);
    mShape.assign(vec3(select(isPetal,float(1),float(0)),spin,tilt));
    const mv=cameraViewMatrix.mul(vec4(pos,1));
    const basePx=select(isPetal,rnd.mul(28).add(20),rnd.mul(13).add(6.5));
    const px=active.mul(fade).greaterThan(.002).select(clampT(U.uPx.mul(basePx).div(max(mv.z.negate(),.2)),1.2,U.uPx.mul(14)),float(0));
    return spriteClip(mv,px);
  })();
  m.fragmentNode=taaReactive(Fn(()=>{
    const q=attribute('position','vec3').xy;
    const isP=mShape.x,ang=mShape.y,tilt=mShape.z;
    const ca=cos(ang),sa=sin(ang);
    const r=vec2(q.x.mul(ca).sub(q.y.mul(sa)),q.x.mul(sa).add(q.y.mul(ca)));
    const petalDist=length(vec2(r.x.mul(1.15),r.y.div(max(.32,tilt)).mul(1.9)));
    const notch=smoothstep(.45,.95,r.x).mul(smoothstep(.28,0,abs(r.y))).mul(.25);
    const petalK=smoothstep(.92,.22,petalDist.add(notch));
    const dustK=smoothstep(1,0,length(q)).pow2();
    const mask=mix(dustK,petalK,isP);
    return vec4(mCol.mul(mask),0);
  })(),14);
  m.uniforms=U;return new THREE.Mesh(g,m);
}
