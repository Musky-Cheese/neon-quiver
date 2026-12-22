// Per-look atmosphere. Colour the same optical data with the sky, the
// illuminated edge of the cloud and light coming up from the street.
const CLOUDS={
  tex:texture(filteredPlaceholder(GPU_BLACK.clone())), state:'idle',
  params:uniform(new THREE.Vector4()), sunlight:uniform(new THREE.Color()),
  frame:uniform(new THREE.Vector4()),drift:uniform(new THREE.Vector2()),
  active:'',want:'',generation:0,sources:new Map(),tick:-1, x:0, z:0, strength:0
};
const CLOUD_PROFILE={
  // base opacity, diffuse component, warm/light-facing silver-lining component
  photo:[.91,.62, [1.56,1.38,1.22]],
  dawn:[.94,.66,[1.92,1.12,.72]],
  smog:[.92,.72,[.34,.32,.25]],
  amber:[.96,.48,[1.85,.82,.26]],
  neon:[.76,.52,[.16,.13,.31]],
  noir:[.96,.52,[.11,.15,.22]],
  blackout:[.82,.38,[.10,.15,.26]]
};
// The optical field is shared by day and night, with different strata for
// unsettled skies and for the much higher, thinner dawn cloud deck.
// Panorama azimuth in degrees, handedness, angular stretch and moon phase.
const CLOUD_DECK={
  photo:   ['field',  18, 1,1,   0],
  dawn:    ['high',  -2, 1,1,   0],
  amber:   ['high',   8,-1,1,   0],
  smog:    ['front',-42,-1,.87, 0],
  noir:    ['front',  6, 1,1,   .83],
  neon:    ['field', 29,-1,.89, .62],
  blackout:['high', -17, 1,1,   .91]
};
function loadClouds(key=THEME_ORDER.find(k=>THEMES[k]===THEME)){
  const a=CLOUDS, name=CLOUD_DECK[key][0];
  if(name===a.want)return;
  const generation=++a.generation;
  a.want=name;
  if(a.active===name){a.state='ready';return}
  a.state='loading';
  // Keep only compressed bytes for inactive decks. Use a single texture
  // object so queued rendering and quality switches keep a live binding.
  const load=async()=>{
    if(!a.sources.has(name)){
      a.sources.set(name,fetch('textures/cloud-'+name+'.webp?v='+CLOUD_VER).then(r=>{
        if(!r.ok)throw Error('HTTP '+r.status);
        return r.blob();
      }));
    }
    const blob=await a.sources.get(name);
    if(generation!==a.generation)return;
    const image=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
    if(generation!==a.generation){image.close();return}
    if(image.width!==4096||image.height!==1024){image.close();throw Error('Invalid cloud dimensions')}
    let t=a.tex.value,old=null;
    if(!a.active){
      t=new THREE.Texture(image);
      t.flipY=false;t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;
      t.colorSpace=THREE.NoColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;
      t.magFilter=THREE.LinearFilter;a.tex.value=t;
    }else{old=t.image;t.image=image}
    t.needsUpdate=true;
    old?.close();
    a.active=name;a.state='ready';ENV_DIRTY=true;
  };
  a.job=load().catch(e=>{
    a.sources.delete(name);
    if(generation===a.generation){
      a.state='unavailable';
      console.warn('Using fallback cloud layer',e.message);
    }
  });
}
function setClouds(T,time,H){
  const key=THEME_ORDER.find(k=>THEMES[k]===T), c=CLOUDS, profile=CLOUD_PROFILE[key];
  if(!R3.prime)loadClouds(key);
  const dt=c.tick<0?0:clamp(time-c.tick,0,.125);c.tick=time;
  const deck=CLOUD_DECK[key];
  c.frame.value.set(deck[1]/360,deck[2],deck[3],deck[4]);
  // Advection in the same world coordinates as the falling rain. The
  // cloud base is far above the smoke so its angular motion is slower.
  const speed=deck[0]==='front'?.0108:deck[0]==='field'?.0055:.0039;
  c.x+=dt*WX.flowX*speed;c.z+=dt*WX.flowZ*speed;
  c.drift.value.set(Math.sin(c.x)*.746,Math.sin(c.z)*.746);
  const storm=WX.storm*.77+wxRainK()*.17;
  c.params.value.set(c.active?profile[0]:0,profile[1],storm,Math.max(0,Math.log2(1024/H)));
  c.sunlight.value.setRGB(...profile[2]);
}
function cloudLight(sky,d,md,h,cloudTint,glow,legacyOpacity,aurora){
  const params=CLOUDS.params, storm=params.z;
  const alpha=legacyOpacity.toVar(), c=sky.toVar();
  If(params.x.greaterThan(0),()=>{
    // Elevation and bearing in the moving cloud's frame. Explicit mip level
    // avoids the vertical derivative seam at the far side of the panorama.
    const wind=CLOUDS.drift,frame=CLOUDS.frame;
    const q=normalize(vec3(d.xz.sub(wind.mul(max(0,h))),h)).toVar();
    const az=atan(q.y,q.x).sub(atan(md.z,md.x)).mul(frame.y).mul(1/(2*Math.PI)).add(.5).add(frame.x);
    const el=THREE.TSL.asin(clampT(q.z,0,1)).mul(2/Math.PI).mul(frame.z);
    const st=vec2(az,el);
    const low=CLOUDS.tex.sample(st).level(params.w).rgb.toVar();
    const high=CLOUDS.tex.sample(vec2(az.add(.31).sub(wind.y.mul(.5)),el.mul(.67).add(.14))).level(params.w.add(1)).rgb;
    const bank=smoothstep(.063,.286,h);
    const A=low.r.mul(params.x).mul(bank).mul(aurora.mul(smoothstep(.13,.54,h)).mul(-.8).add(1));
    const cosSun=max(0,dot(d,md)).toVar();
    // Optical-depth channels G and B are integrated, premultiplied scattering.
    const light=clampT(low.g.div(max(.022,low.r)),0,1), bounce=clampT(low.b.div(max(.022,low.r)),0,1);
    const indirect=cloudTint.mul(bounce.mul(1.06).add(.31)).mul(params.y);
    // Silver-lining forward scatter peaks along thin cloud rims facing the sun or moon.
    const rimThin=low.r.oneMinus().mul(.65).add(.35);
    const phase=pow(cosSun,38).mul(2.15).mul(rimThin).add(pow(cosSun,11).mul(1.45)).add(.76);
    const edge=CLOUDS.sunlight.mul(light).mul(phase).mul(storm.oneMinus());
    const base=indirect.add(edge).add(glow.mul(smoothstep(.05,.38,h).oneMinus()).mul(.24));
    const cirrus=high.r.mul(.105).add(high.g.mul(.18)).mul(bank).mul(aurora.mul(-.82).add(1));
    c.assign(mix(c,cloudTint.mul(1.25).add(CLOUDS.sunlight.mul(pow(cosSun,9).mul(.35))),cirrus));
    c.assign(mix(c,base,A));
    c.assign(mix(c,cloudTint.mul(high.b.mul(.54).add(.36)),high.r.mul(storm).mul(.77).mul(bank)));
    alpha.assign(clampT(A.add(cirrus).add(storm.mul(.34)),0,1));
  }).Else(()=>{
    c.assign(mix(c,cloudTint.add(glow.mul(smoothstep(.03,.45,h).oneMinus())),alpha.mul(.75)));
  });
  // Retain a small sharp solar core, with forward scatter through thin cloud.
  return {colour:c,through:alpha.oneMinus()};
}
