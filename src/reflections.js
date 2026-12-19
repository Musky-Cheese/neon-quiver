// Reflection captures, in atlas order. Centres in metres, then proxy boxes.
// The first three are inside the shoji wall, the next three face the garden.
const REF_CENTRES=[
  [-5.52,2.39,219],[0,2.48,216.32],[5.41,2.45,219],
  [0,2.51,214.24],[0,1.76,209.86],[-2.1,1.87,186],
  [0,2.42,19],[0,2.57,-19],[0,2.24,-57],[0,2.32,-109],
  [81,2.29,0],[113,2.3,0],[-84,2.24,0],[-112,2.14,0],
  [-113,2.35,-96],[-104,2.57,100]
];
// Half extents relative to the capture point. Overlap near doorways but
// clamp the start of the ray to the room, even when it originates on trim.
const REF_BOXES=[
  [2.21,1.21,4.01],[4,1.24,6.63],[2.33,1.21,4.01],
  [9.13,1.41,1.19],[13.2,2.32,3.33],[24,7,21.7],
  [40,22,23],[40,22,23],[6,9,19],[20,10,36],
  [16,10,8],[24,9,10],[16,9,6],[21,9,6],[17,4,28],[19,6,21]
];
const REFLECT = {
  centres:uniformArray(REF_CENTRES.map((v,i)=>new THREE.Vector4(...v,i)),'vec4').setGroup(renderGroup),
  boxes:uniformArray(REF_BOXES.map(v=>new THREE.Vector4(...v,0)),'vec4').setGroup(renderGroup),
  tex:texture(filteredPlaceholder(GPU_BLACK.clone())), gain:uniform(0), key:'', ready:false, cache:new Map(), fade:0,
  mirror:uniform(new THREE.Matrix4(),'mat4').setGroup(renderGroup)
};
function syncProbes() {
  if (GAME.state==='title'||WORLD.labGround||window.probeTools) { REFLECT.gain.value=0;return; }
  const k=THEME_ORDER.find(id=>THEMES[id]===THEME),p=REFLECT;
  if(p.key!==k){
    p.key=k;p.ready=false;p.fade=0;p.gain.value=0;
    if(!p.cache.has(k))p.cache.set(k,(async()=>{
      const res=await fetch('baked/reflections/'+k+'.webp?v='+REF_VER);
      if(!res.ok)throw Error('HTTP '+res.status);
      const bmp=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
      if(bmp.width!==768||bmp.height!==1024)throw Error('atlas size');
      const t=new THREE.Texture(bmp);
      t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
      renderer.initTexture(t);return t;
    })());
    p.cache.get(k).then(tex=>{
      if(p.key!==k)return;
      p.tex.value=tex;p.ready=true;
    }).catch(e=>{p.cache.delete(k); console.warn('Using district reflections',k,e.message)});
  }
  if(p.ready)p.fade=Math.min(1,p.fade+(window.__NQ_CAPTURE?1:.06));
  p.gain.value=p.fade*(THEME.reflection??1);
}
// The atlas retains the two-texel PMREM gutter. Four bands (64/32/16/16)
// use the same signed-face convention as Three's filtered environment.
function probeSample(index,ray,W,rough) {
  const i=int(index),c=REFLECT.centres.element(i).toVar(),half=REFLECT.boxes.element(i).xyz.toVar();
  const p=clampT(W.sub(c.xyz),half.mul(-.985),half.mul(.985)).toVar();
  const wall=select(ray.greaterThanEqual(vec3(0)),half,half.negate());
  const t=abs(wall.sub(p)).div(max(abs(ray),vec3(.0001)));
  const hit=p.add(ray.mul(min(t.x,min(t.y,t.z)))).toVar();
  const d=vec3(hit.x,hit.y.negate(),hit.z),a=abs(d);
  const X=a.x.greaterThan(max(a.z,a.y)),Y=a.y.greaterThan(a.z);
  const side=select(X,d.x,select(Y,d.y,d.z)),sg=sign(side);
  const coord=select(X,vec2(d.z.mul(sg),d.y),select(Y,vec2(d.x.negate(),d.z.mul(sg.negate())),vec2(d.x.mul(sg.negate()),d.y)));
  const q=coord.div(max(abs(side),.0001)).mul(.5).add(.5);
  const face=vec2(select(X,float(0),select(Y,float(1),float(2))),stepT(side,0));
  const origin=vec2(fract(c.w.mul(.25)).mul(768),floor(c.w.mul(.25)).mul(256));
  const mip=clampT(rough.mul(7.6).sub(.7),0,3),lo=floor(mip);
  const band=m=>{
    const s=select(m.lessThan(1),float(64),select(m.lessThan(2),float(32),float(16)));
    const y=select(m.greaterThanEqual(3),float(224),float(256).sub(s.mul(4)));
    const at=origin.add(face.mul(s)).add(q.mul(s.sub(2))).add(vec2(1,y.add(1))).div(vec2(768,1024));
    const v=REFLECT.tex.sample(at).level(0).rgb.toVar();
    return v.mul(v).mul(v).mul(6);
  };
  return mix(band(lo),band(lo.add(1)),fract(mip));
}
// Select by the shaded point rather than the eye. Exactly two captures
// bracket each point along its street or room. Fade at unmeasured boundaries.
function localRadiance(W,ray,rough,fallback) {
  const result=fallback.toVar(),x=W.x,z=W.z,ax=abs(x),az=abs(z);
  If(REFLECT.gain.greaterThan(.001).and(NQN.uEnvK.greaterThan(0)).and(rough.lessThan(.6)).and(W.y.lessThan(17)),()=>{
    const first=float(0).toVar(),last=float(0).toVar(),blend=float(0).toVar(),gain=float(0).toVar();
    const pair=(i,j,k,g)=>{first.assign(i);last.assign(j);blend.assign(k);gain.assign(g)};
    const band=(p,a,b)=>smoothstep(a,b,abs(p)).oneMinus();
    If(z.greaterThan(157).and(z.lessThan(227)).and(ax.lessThan(25)),()=>{
      const room=band(x,7.42,7.63).mul(band(z.sub(219),3.91,4.12)).mul(band(W.y,4.29,4.62));
      If(room.greaterThan(.01),()=>{
        const door=band(x,1.55,1.82).mul(smoothstep(215,215.86,z).oneMinus());
        If(door.greaterThan(.001),()=>pair(1,3,door,1))
          .Else(()=>pair(1,select(x.lessThan(0),float(0),float(2)),smoothstep(.8,5.16,ax),room));
      }).Else(()=>{
        const weight=band(x,13,25).mul(band(z.sub(192),28,35)).mul(band(W.y,4.4,8));
        If(z.lessThan(210),()=>pair(5,4,smoothstep(199,209.99,z),weight))
          .Else(()=>pair(4,3,smoothstep(210,214,z),weight.mul(band(z.sub(210),4.6,6))));
      });
    }).ElseIf(ax.lessThan(44).and(az.lessThan(42)),()=>{
      pair(7,6,smoothstep(-19,19,z),band(x,35,44).mul(band(z,35,42)));
    }).ElseIf(ax.lessThan(20).and(z.lessThan(-38)),()=>{
      pair(8,9,smoothstep(55,108,az),smoothstep(42,48,az).mul(band(x,6,20)).mul(band(z,117,140)));
    }).ElseIf(ax.greaterThan(63).and(az.lessThan(22)),()=>{
      const left=x.lessThan(0),g=band(z,5,22).mul(band(ax.sub(98),27,36));
      pair(select(left,float(12),float(10)),select(left,float(13),float(11)),smoothstep(81,113,ax),g);
    }).ElseIf(x.lessThan(-77),()=>{
      const id=select(z.lessThan(0),float(14),float(15));
      pair(id,id,0,band(x.add(108),12,26).mul(band(az.sub(98),12,29)));
    });
    If(gain.greaterThan(.001),()=>{
      const A=probeSample(first,ray,W,rough);
      const B=probeSample(last,ray,W,rough);
      const k=gain.mul(REFLECT.gain).mul(smoothstep(.36,.6,rough).oneMinus());
      result.assign(mix(result,mix(A,B,blend),min(1,k)));
    });
  });
  return result;
}

// Contact at the feet persists between shadow refreshes. Pool one alpha
// quad per nearby grounded actor, reusing the world decal pass state.
const shadeSize=new THREE.Vector3();
let footShade;
function buildFootShade() {
  const g=new THREE.PlaneGeometry(1,1),mat=basicGPU({transparent:true,depthWrite:false});
  g.rotateX(-Math.PI/2);
  mat.outputNode=Fn(()=>{
    const q=uv().sub(.5).mul(2),r2=dot(q,q);
    const opacity=exp(r2.mul(-4.1)).mul(.54).mul(smoothstep(.69,1,r2).oneMinus());
    return vec4(0,0,0,opacity);
  })();
  const m=footShade=new THREE.InstancedMesh(g,mat,128);
  m.name='foot-shade';m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=1;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);
}
const shadePose=new THREE.Matrix4();
function updateFootShade() {
  const m=footShade;if(!m)return;
  let n=0;
  for(const z of ZOMBIES){
    if(n===128)break;
    const floor=z.floor||0,d2=(PLAYER.x-z.x)**2+(PLAYER.z-z.z)**2;
    if(z.sink>.05||Math.abs(z.y-floor)>.14||d2>38**2)continue;
    const r=z.scale*(1-Math.max(0,Math.sqrt(d2)-31)/7);
    const lift=floor<.01?.046:.013;
    if(z.dead&&z.dieT>.72){
      shadePose.makeRotationY(z.yaw).scale(shadeSize.set(r*1.21,1,r*1.98)).setPosition(z.b[0],floor+lift,z.b[2]);
      m.setMatrixAt(n++,shadePose);continue;
    }
    if(!z.dead&&d2<100&&n<125&&z.rig&&!z.crawl){
      for(const k of LEG_SIDES){
        const f=k==='L'?z.ftL:z.ftR,step=z.motion?.[k];
        const y=step?.locked&&step.ready?step.anchor.y:floor;
        const contact=1-zEase((f[1]-y)/z.scale,.025,.185);
        if(contact<.04)continue;
        const yaw=step?.yaw??z.yaw,offset=.047*r;
        shadePose.makeRotationY(yaw).scale(shadeSize.set(r*.345*contact,1,r*.58*contact))
          .setPosition(f[0]+offset*Math.sin(yaw),y+lift+.001,f[2]+offset*Math.cos(yaw));
        m.setMatrixAt(n++,shadePose);
      }
    }
    shadePose.makeScale(r*1.33,1,r*(z.crawl?1.62:.98)).setPosition(z.x,floor+lift,z.z);
    m.setMatrixAt(n++,shadePose);
  }
  if(ARCHER.active && PLAYER.grounded && !PLAYER.wading){
    for(const f of ARCHER.feet){
      if(n>=128)break;
      const strength=1-zEase(f.sole[1]-f.surface,.017,.194);
      if(strength<=.055)continue;
      const r=.077;
      shadePose.makeRotationY(f.yaw).scale(shadeSize.set(.272*strength,1,.55*strength))
        .setPosition(f.sole[0]-r*Math.sin(f.yaw),f.surface+(f.surface<.01?.042:.015),f.sole[2]-r*Math.cos(f.yaw));
      m.setMatrixAt(n++,shadePose);
    }
  }
  if(R3.warming&&!n)m.setMatrixAt(n++,shadePose.makeScale(0,0,0));
  m.visible=n>0;m.count=n;
  if(n)upRange(m.instanceMatrix,n*16);
}
