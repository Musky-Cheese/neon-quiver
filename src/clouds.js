// Per-look atmosphere. Colour the same optical data with the sky, the
// illuminated edge of the cloud and light coming up from the street.
const CLOUDS={
  tex:texture(filteredPlaceholder(GPU_BLACK.clone())), state:'idle',
  params:uniform(new THREE.Vector4()), sunlight:uniform(new THREE.Color()),
  drift:uniform(new THREE.Vector2()), tick:-1, x:0, z:0, strength:0
};
const CLOUD_PROFILE={
  // base opacity, diffuse component, warm/light-facing component
  photo:[.896,.646, [1.37,1.24,1.14]], dawn:[.98,.74,[1.65,1.01,.61]],
  smog:[.86,.79,[.23,.215,.177]], amber:[.96,.62,[1.38,.531,.17]],
  neon:[.74,.56,[.115,.098,.21]], noir:[1,.57,[.074,.098,.132]],
  blackout:[.86,.46,[.067,.094,.16]]
};
function loadClouds(){
  const a=CLOUDS;
  if(a.state!=='idle')return;
  a.state='loading';
  new THREE.TextureLoader().load('textures/cloud-field.webp?v='+CLOUD_VER,t=>{
    t.flipY=false; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping;
    t.colorSpace=THREE.NoColorSpace; t.minFilter=THREE.LinearMipmapLinearFilter;
    t.magFilter=THREE.LinearFilter; t.needsUpdate=true;
    a.tex.value=t;a.state='ready';ENV_DIRTY=true;
  },undefined,()=>{a.state='unavailable'});
}
function setClouds(T,time,H){
  const key=THEME_ORDER.find(k=>THEMES[k]===T), c=CLOUDS, profile=CLOUD_PROFILE[key];
  const dt=c.tick<0?0:clamp(time-c.tick,0,.125);c.tick=time;
  const speed=.00056+WX.wind*.00078+WX.gust*.0013;
  c.x+=dt*speed;c.z+=dt*speed*.43;
  c.drift.value.set(Math.sin(c.x)*.87,Math.sin(c.z)*.42);
  const storm=WX.storm*.77+wxRainK()*.17;
  c.params.value.set(c.state==='ready'?profile[0]:0,profile[1],storm,
    Math.max(0,Math.log2(1024/H)));
  c.sunlight.value.setRGB(...profile[2]);
}
function cloudLight(sky,d,md,h,cloudTint,glow,legacyOpacity,aurora){
  const params=CLOUDS.params, storm=params.z;
  const alpha=legacyOpacity.toVar(), c=sky.toVar();
  If(params.x.greaterThan(0),()=>{
    // Elevation and bearing in the moving cloud's frame. Explicit mip level
    // avoids the vertical derivative seam at the far side of the panorama.
    const wind=CLOUDS.drift;
    const q=normalize(vec3(d.xz.add(wind.mul(max(0,h))),h)).toVar();
    const az=atan(q.y,q.x).sub(atan(md.z,md.x)).mul(1/(2*Math.PI)).add(.5);
    const el=THREE.TSL.asin(clampT(q.z,0,1)).mul(2/Math.PI);
    const st=vec2(az,el);
    const low=CLOUDS.tex.sample(st).level(params.w).rgb.toVar();
    const high=CLOUDS.tex.sample(vec2(az.add(.31).sub(wind.y.mul(.5)),el.mul(.67).add(.14))).level(params.w.add(1)).rgb;
    const bank=smoothstep(.063,.286,h);
    const A=low.r.mul(params.x).mul(bank).mul(aurora.mul(smoothstep(.13,.54,h)).mul(-.8).add(1));
    const cosSun=max(0,dot(d,md)).toVar();
    // Optical-depth channels G and B are integrated, premultiplied scattering.
    const light=clampT(low.g.div(max(.022,low.r)),0,1), bounce=clampT(low.b.div(max(.022,low.r)),0,1);
    const indirect=cloudTint.mul(bounce.mul(.95).add(.39)).mul(params.y);
    const edge=CLOUDS.sunlight.mul(light).mul(pow(cosSun,13).mul(1.7).add(.81)).mul(storm.oneMinus());
    const base=indirect.add(edge).add(glow.mul(smoothstep(.08,.65,h).oneMinus()).mul(.47));
    const cirrus=high.r.mul(.098).add(high.g.mul(.16)).mul(bank).mul(aurora.mul(-.82).add(1));
    c.assign(mix(c,cloudTint.mul(1.27),cirrus));
    c.assign(mix(c,base,A));
    c.assign(mix(c,cloudTint.mul(high.b.mul(.54).add(.36)),high.r.mul(storm).mul(.77).mul(bank)));
    alpha.assign(clampT(A.add(cirrus).add(storm.mul(.34)),0,1));
  }).Else(()=>{
    c.assign(mix(c,cloudTint.add(glow.mul(smoothstep(.03,.45,h).oneMinus())),alpha.mul(.75)));
  });
  // Retain a small sharp solar core, with forward scatter through thin cloud.
  return {colour:c,through:alpha.oneMinus()};
}
