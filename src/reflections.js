// Each Look shares a set of room and street cameras. The first 96 have
// 64 px faces. Smaller captures for peripheral streets start at mip 1.
// A world-space lookup field keeps the chosen pair stable as the eye moves.
const REF_CENTRES=REF_SITES.map(site=>site.slice(1,4));
const REF_BOXES=REF_SITES.map(site=>site.slice(4,7));
const REF_W=1536,REF_H=3456;
// A 64px PMREM only uses the lower LEFT of its tile for the three
// rougher mip levels. The empty 96x128 rectangle beside them holds a
// complete 32px capture. The last 48 captures use three short rows.
// Bake and runtime both read these offsets, relative to the 64px band.
function reflectionTile(i){
  if(i<96)return [i%8*192,Math.floor(i/8)*256];
  if(i<192)return [i%8*192+96,Math.floor((i-96)/8)*256];
  return [(i-192)%16*96,2944+Math.floor((i-192)/16)*128];
}
const REFLECT={
  centres:uniformArray(REF_CENTRES.map((v,i)=>new THREE.Vector4(...v,reflectionTile(i)[0])),'vec4').setGroup(renderGroup),
  boxes:uniformArray(REF_BOXES.map((v,i)=>new THREE.Vector4(...v,reflectionTile(i)[1])),'vec4').setGroup(renderGroup),
  tex:cityMap(filteredPlaceholder(GPU_BLACK.clone())),gain:uniform(0),layer:uniform(0),
  key:'',ready:false,cache:new Map(),sources:new Map(),serial:0,fade:0,field:false,
  mirror:uniform(new THREE.Matrix4(),'mat4').setGroup(renderGroup)
};
async function loadReflectionField(tex,layer){
  if(!ROOM_LIGHT.plots.length)return;
  const {data,width,height}=tex.image,p=REFLECT;
  try{
    const im=new Image();im.src='baked/reflections/field.webp?v='+REF_VER;await im.decode();
    if(im.width!==width||im.height!==2*height)throw Error('field size');
    const c=document.createElement('canvas');c.width=width;c.height=2*height;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(im,0,0);
    const cells=ctx.getImageData(0,0,width,2*height).data,page=width*height*4;
    const start=page*layer;
    data.set(cells.subarray(0,page),start);
    for(let i=0;i<page;i+=4){
      if(cells[i]>=REF_SITES.length||cells[i+1]>=REF_SITES.length)throw Error('capture index');
      data[start+i+3]=cells[page+i];
    }
    p.layer.value=layer;p.field=true;tex.needsUpdate=true;
  }catch(err){console.warn('Using district reflections',err.message)}
}
async function fetchProbes(k,serial){
  const p=REFLECT;
  if(!p.cache.has(k)){
    if(!p.sources.has(k))p.sources.set(k,fetch('baked/reflections/'+k+'.webp?v='+REF_VER).then(r=>{
      if(!r.ok)throw Error('HTTP '+r.status);
      return r.blob();
    }));
    const blob=await p.sources.get(k);
    if(p.serial!==serial)return;
    const bmp=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
    if(p.serial!==serial){bmp.close();return}
    if(bmp.width!==REF_W||bmp.height!==REF_H){bmp.close();throw Error('atlas size')}
    // Inactive post and shadow variants can retain a texture binding until
    // they are next drawn. Recycle the two textures in place so those
    // bindings never point at a disposed texture with a closed ImageBitmap.
    let t,previous;
    if(p.cache.size===2){
      const [retired,slot]=p.cache.entries().next().value;
      p.cache.delete(retired);
      t=slot;previous=t.image;t.image=bmp;
    }else{
      t=new THREE.Texture(bmp);t.flipY=false;t.generateMipmaps=false;
      t.minFilter=t.magFilter=THREE.LinearFilter;
    }
    t.needsUpdate=true;renderer.initTexture(t);
    previous?.close();p.cache.set(k,t);
  }
  if(p.serial!==serial)return;
  // Keep two recently used Looks resident. Retain just the compressed
  // file for the others, so cycling Looks doesn't leave seven GPU atlases.
  const tex=p.cache.get(k);
  p.cache.delete(k);p.cache.set(k,tex);p.tex.value=tex;p.ready=true;
}
function syncProbes(){
  const p=REFLECT;
  if(!p.field||WORLD.labGround||window.probeTools){p.gain.value=0;return}
  const k=THEME_ORDER.find(id=>THEMES[id]===THEME);
  if(p.key!==k){
    p.key=k;p.ready=false;p.fade=0;p.gain.value=0;
    fetchProbes(k,++p.serial).catch(e=>{
      p.sources.delete(k);console.warn('Using district reflections',k,e.message);
    });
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
  const origin=vec2(c.w,REFLECT.boxes.element(i).w);
  const mip=clampT(rough.mul(7.6).sub(.7),stepT(95.5,index),3),lo=floor(mip);
  const band=m=>{
    const s=select(m.lessThan(1),float(64),select(m.lessThan(2),float(32),float(16)));
    const y=select(m.greaterThanEqual(3),float(224),float(256).sub(s.mul(4)));
    const at=origin.add(face.mul(s)).add(q.mul(s.sub(2))).add(vec2(1,y.add(1))).div(vec2(REF_W,REF_H));
    const v=REFLECT.tex.sample(at).level(0).rgb.toVar();
    return v.mul(v).mul(v).mul(6);
  };
  return mix(band(lo),band(lo.add(1)),fract(mip));
}
// Read the indices at the nearest cell centre and the two weights at
// continuous street coordinates. Sorting by influence lets the blend
// cross a nearest-camera boundary at 50 percent without a visible step.
function localRadiance(W,ray,rough,fallback){
  const p=REFLECT,result=fallback.toVar(),x=W.x,z=W.z,ax=abs(x),az=abs(z);
  If(p.gain.greaterThan(.001).and(NQN.uEnvK.greaterThan(0)).and(rough.lessThan(.6)),()=>{
    const first=float(0).toVar(),second=float(0).toVar(),weight=float(0).toVar(),gain=float(0).toVar();
    If(W.y.lessThan(13),()=>{
      const field=NQN.uOccB,local=W.xz.sub(field.xy),uv=local.mul(field.zw).toVar();
      const centre=floor(local.mul(2)).add(.5).mul(.5).mul(field.zw);
      const read=q=>TEXN.occ.sample(q).depth(int(p.layer)).level(0);
      const ids=floor(read(centre).xy.mul(255).add(.5)).toVar(),f=read(uv).zw.toVar();
      first.assign(ids.x);second.assign(ids.y);weight.assign(f.x.mul(.5));
      const i=int(first),height=p.centres.element(i).y.add(p.boxes.element(i).y);
      const fade=smoothstep(min(9,height),min(13,height.add(1.96)),W.y).oneMinus();
      gain.assign(f.y.mul(fade));
    }).ElseIf(az.lessThan(55).and(ax.lessThan(141)),()=>{
      const west=x.lessThan(-49),east=x.greaterThan(49);
      first.assign(58);second.assign(59);
      weight.assign(smoothstep(33,74,W.y));
      gain.assign(smoothstep(13,21,W.y).mul(smoothstep(43,55,az).oneMinus())
        .mul(smoothstep(94,114,W.y).oneMinus()).mul(.74));
      If(west.or(east),()=>{
        first.assign(select(west,float(60),float(61)));weight.assign(0);
        gain.mulAssign(smoothstep(49,73,ax).mul(smoothstep(117,141,ax).oneMinus()).mul(smoothstep(35,54,W.y).oneMinus()));
      });
    });
    If(gain.greaterThan(.006),()=>{
      const radiance=probeSample(first,ray,W,rough).toVar();
      If(weight.greaterThan(.008),()=>{
        radiance.assign(mix(radiance,probeSample(second,ray,W,rough),weight));
      });
      const k=gain.mul(p.gain).mul(smoothstep(.36,.6,rough).oneMinus());
      result.assign(mix(result,radiance,min(1,k)));
    });
  });
  return result;
}

// Filtered captures of the four elevations share the unused lower
// right 48x64 rectangle of each local probe. Every tile has its own
// bilinear border, including the one beside a horizontal skyline.
function elevationTile(face,uv,lod){
  const m=pow(2,lod.negate());
  const nx=m.mul(8),size=floor(vec2(352,300).mul(m).add(.001));
  const p=clampT(uv.mul(size),vec2(.5),size.sub(.5)).toVar();
  const tile=vec2(44,60),grid=floor(p.div(tile));
  const skip=select(lod.lessThan(.5),float(0),select(lod.lessThan(1.5),float(40),select(lod.lessThan(2.5),float(52),float(56))));
  const slot=face.mul(57).add(skip).add(grid.y.mul(nx)).add(grid.x).toVar();
  const j=floor(slot.div(16)),i=slot.sub(j.mul(16));
  const row=select(j.lessThan(12),j.mul(256).add(192),j.sub(12).mul(128).add(3136));
  const origin=vec2(i.mul(96).add(48),row);
  const at=origin.add(p.sub(grid.mul(tile))).add(2).div(vec2(REF_W,REF_H));
  const v=REFLECT.tex.sample(at).level(0).rgb.toVar();
  return v.mul(v).mul(v).mul(6);
}
function windowReturn(W,n,bend,footprint,polish){
  // Reflect against the inside of the four actual building lines.
  // Clamp the origin just behind the pane so it cannot hit itself.
  const eye=W.sub(cameraPosition).toVar(),incoming=normalize(eye).toVar();
  const turned=select(abs(n.x).greaterThan(.5),vec3(0,bend.y,bend.x),vec3(bend,0));
  const normal=normalize(n.add(turned)).toVar();
  const ray=THREE.TSL.reflect(incoming,normal).toVar();
  const p=vec3(clampT(W.x,-42.493,42.493),W.y,clampT(W.z,-42.493,42.493));
  const ext=select(ray.xz.greaterThanEqual(vec2(0)),vec2(42.5),vec2(-42.5));
  const t=abs(ext.sub(p.xz)).div(max(abs(ray.xz),vec2(.0001))).toVar();
  const travel=min(t.x,t.y),hit=p.add(ray.mul(travel)).toVar();
  const side=t.x.lessThan(t.y);
  const face=select(side,select(hit.x.greaterThan(0),float(1),float(3)),
    select(hit.z.greaterThan(0),float(2),float(0)));
  const across=select(side,hit.z.mul(sign(hit.x)),hit.x.mul(sign(hit.z).negate()));
  const local=vec2(across.div(86).add(.5),hit.y.div(-121).add(1));
  // Derivatives of an unwrapped bay remain continuous across mullions.
  const span=footprint.mul(travel.div(max(length(eye),.03)).add(1));
  const cone=polish.pow2().mul(travel).mul(.66);
  const q=clampT(THREE.TSL.log2(max(1,max(cone,span).mul(3.42))),0,3);
  const lo=floor(q).toVar();
  const a=elevationTile(face,local,lo),b=elevationTile(face,local,min(lo.add(1),3));
  const sample=mix(a,b,fract(q));
  // The reflected ray can escape above the opposite roof, travel down
  // a side street, or hit a distant setback. Continue into the same
  // moving sky without reflecting the player's local cube back at them.
  const high=smoothstep(.19,.77,ray.y);
  const horizon=reference('value','color',SKY_U.uMid);
  const zenith=reference('value','color',SKY_U.uZen);
  const air=reference('value','color',SKY_U.uCloud);
  const c=ray.xz.div(ray.y.add(.08).max(.13));
  const vapor=vn(c.mul(2.3).sub(vec2(NQN.uTime.mul(.02),NQN.uTime.mul(.01))))
    .mul(vn(c.mul(.9).add(vec2(NQN.uTime.mul(.01),0))));
  const overcast=smoothstep(.159,.544,vapor).mul(.82);
  const sky=mix(mix(horizon,zenith,high),air,overcast);
  const roof=smoothstep(22,67,W.y.add(ray.y.mul(24)));
  const distant=mix(NQN.uFogCol.mul(.315),sky,roof.mul(high.mul(.42).add(.58)));
  const valid=smoothstep(.8,5,travel).mul(smoothstep(.3,4,hit.y))
    .mul(smoothstep(101,120,hit.y).oneMinus()).mul(smoothstep(40,42.5,abs(across)).oneMinus())
    .mul(smoothstep(42.6,47,max(abs(W.x),abs(W.z))).oneMinus());
  const glancing=pow(clampT(dot(normal,incoming).negate(),0,1).oneMinus(),5);
  const bright=smoothstep(.075,.433,max(horizon.r,horizon.g));
  const fresnel=glancing.mul(.327).add(mix(.517,.16,bright));
  return mix(distant,sample,valid).mul(fresnel).mul(REFLECT.gain);
}
// Ground and ledge contact between shadow refreshes. Pool soft
// occlusion quads and submit them in a single transparent draw.
const shadeSize=new THREE.Vector3();
let footShade;
function buildFootShade() {
  const g=new THREE.PlaneGeometry(1,1),mat=basicGPU({transparent:true,depthWrite:false});
  g.rotateX(-Math.PI/2);
  g.setAttribute('iContact',new THREE.InstancedBufferAttribute(new Float32Array(128),1).setUsage(THREE.DynamicDrawUsage));
  mat.outputNode=Fn(()=>{
    const q=uv().sub(.5).mul(2),r2=dot(q,q);
    // Tight contact sole core + soft ambient skirt, slightly stronger in bright daylight so shoes plant with real weight
    const core=exp(r2.mul(-9.5)).mul(.46);
    const skirt=exp(r2.mul(-3.2)).mul(.42);
    const dayBoost=PRU.day.mul(.26).add(.94);
    const opacity=clampT(core.add(skirt).mul(dayBoost),0,.88).mul(smoothstep(.69,1,r2).oneMinus()).mul(attribute('iContact','float'));
    return vec4(0,0,0,opacity);
  })();
  const m=footShade=new THREE.InstancedMesh(g,mat,128);
  m.name='foot-shade';m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=1;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);
}
const shadePose=new THREE.Matrix4();
function updateFootShade() {
  const m=footShade;if(!m)return;
  const opacity=m.geometry.attributes.iContact;
  opacity.array.fill(1);
  let n=0;
  for(const z of ZOMBIES){
    if(n===128)break;
    const floor=z.floor||0,d2=(PLAYER.x-z.x)**2+(PLAYER.z-z.z)**2;
    const v=z.vault;
    if(v&&!z.dead&&z.rig?.mz&&d2<14**2&&n<124){
      const y=v.gripY??v.top, s=z.scale;
      const yaw=Math.atan2(v.dx,v.dz);
      for(const profile of z.rig.mz.hands){
        const k=profile.k,side=k==='R'?1:-1;
        if(v.fast&&side!==v.hand)continue;
        const wrist=z.rig.B['wrist'+k].matrixWorld.elements;
        const gap=Math.max(0,(wrist[13]-y)/s-profile.pad);
        const width=side*(v.fast?.304:.235)*s;
        const x=v.x+width*v.dz,w=v.z-width*v.dx;
        const dist=Math.hypot(wrist[12]-x,wrist[14]-w)/s;
        const press=(1-zEase(gap,.008,.193))*(1-zEase(dist,.03,.21));
        if(press<.012)continue;
        // Hold the contact still relative to the surface as the elbow
        // passes over the wrist. Soften as the hand lifts off.
        const size=s*(1.232-.232*press),reach=.088*s;
        const length=Math.min(.419*size,2*(reach+(v.fast?.201*s:.088)));
        shadePose.makeRotationY(yaw).scale(shadeSize.set(.319*size,1,length))
          .setPosition(x+reach*v.dx,y+.0017,w+reach*v.dz);
        opacity.setX(n,press*1.47);
        m.setMatrixAt(n++,shadePose);
      }
    }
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
        shadePose.makeRotationY(yaw).scale(shadeSize.set(r*.37*contact,1,r*.62*contact))
          .setPosition(f[0]+offset*Math.sin(yaw),y+lift+.001,f[2]+offset*Math.cos(yaw));
        opacity.setX(n,0.92+0.26*contact);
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
  // Contact follows the sole of the case, independently of the LED or
  // of the low-frequency refresh of the street lights.
  for (const p of PICKUPS) {
    if (n>=128) break;
    if (p.surface===undefined || p.lift>.14 || (p.x-PLAYER.x)**2+(p.z-PLAYER.z)**2>22*22) continue;
    const r=1-zEase(p.lift,.012,.14);
    shadePose.makeRotationY(p.angle).scale(shadeSize.set((p.kind==='health'?.83:.69)*r,1,(p.at?.61:.51)*r))
      .setPosition(p.x,p.surface+.009,p.z);
    m.setMatrixAt(n++,shadePose);
  }
  if(R3.warming&&!n)m.setMatrixAt(n++,shadePose.makeScale(0,0,0));
  m.visible=n>0;m.count=n;
  if(n){upRange(m.instanceMatrix,n*16);upRange(opacity,n)}
}
