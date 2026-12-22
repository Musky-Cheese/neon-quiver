/* Sakura's three basins. Surface vertices carry depth in metres and an
   obstruction weight for small eddies. One optical model and one reflection
   target serve all three, independent of the wet-street material. */
const SAKURA_WATER = { level: .035, meshes: [], surfaces: new Map(), stones:[], pads:[] };
function sakuraWaterTri(kind, a, b, c) {
  const area = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
  if (Math.abs(area) < 1e-9) return;
  let g = SAKURA_WATER.surfaces.get(kind);
  if (!g) {
    g = { id: { pond: 0, river: 1, lake: 2 }[kind], indices: new Map(), positions: [], basin: [], triangles: [] };
    SAKURA_WATER.surfaces.set(kind, g);
  }
  for (const p of area > 0 ? [a, b, c] : [a, c, b]) {
    if (!g.indices.has(p)) {
      g.indices.set(p, g.positions.length / 3);
      g.positions.push(p[0], SAKURA_WATER.level, p[1]);
      g.basin.push(p[2], p[3] || 0, g.id);
    }
    g.triangles.push(g.indices.get(p));
  }
}

// Generate a tileable 512x512 linear optical map at load. RG stores signed
// slopes of a 48-component directional wave spectrum. B stores crisp optical
// caustic filaments and A stores multi-scale rounded river pebbles and fine
// stream gravel. Mipmaps filter high frequencies at grazing incidence.
function sakuraWaterTile() {
  const n = 512, px = new Uint8Array(n * n * 4);
  const dx = new Float32Array(n * n), dz = new Float32Array(n * n);
  const sx = new Float32Array(n), cx = new Float32Array(n);
  let seed = 7731;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i = 0; i < 48; i++) {
    const k = 4 + 34 * (rand() * rand()), angle = (rand() - .5) * 2.75;
    const u = Math.round(k * Math.cos(angle)), v = Math.round(k * Math.sin(angle));
    if (!u && !v) continue;
    const mag = Math.hypot(u, v), amp = 1 / Math.pow(mag, .88);
    const phase = rand() * Math.PI * 2, w = 2 * Math.PI / n;
    for (let x = 0; x < n; x++) {
      sx[x] = Math.sin(w * u * x + phase);
      cx[x] = Math.cos(w * u * x + phase);
    }
    for (let z = 0; z < n; z++) {
      const sz = Math.sin(w * v * z) * amp, cz = Math.cos(w * v * z) * amp;
      for (let x = 0; x < n; x++) {
        const d = cx[x] * cz - sx[x] * sz, j = z * n + x;
        dx[j] += u * d;
        dz[j] += v * d;
      }
    }
  }
  const makeSites = m => Array.from({ length: m * m }, () => [.08 + rand() * .84, .08 + rand() * .84, rand(), .78 + rand() * .44]);
  const m1 = 20, s1 = makeSites(m1);
  const m2 = 44, s2 = makeSites(m2);
  const cellEval = (sites, m, u, v) => {
    let d1 = 9, d2 = 9, lift = 0, tone = .5;
    for (let b = Math.floor(v) - 1; b <= Math.floor(v) + 1; b++) {
      for (let a = Math.floor(u) - 1; a <= Math.floor(u) + 1; a++) {
        const p = sites[((b + m) % m) * m + (a + m) % m];
        const du = (u - a - p[0]) * p[3], dv = (v - b - p[1]) / p[3], d = du * du + dv * dv;
        if (d < d1) { d2 = d1; d1 = d; lift = p[2] * .44 + (dv - du) * .22; tone = p[2]; }
        else if (d < d2) d2 = d;
      }
    }
    return [d1, d2, lift, tone];
  };
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x;
    const [d1, d2, lift1] = cellEval(s1, m1, x * m1 / n, z * m1 / n);
    const [e1, e2, lift2] = cellEval(s2, m2, x * m2 / n, z * m2 / n);
    // Organic refracted caustic ribbons with soft optical falloff
    const edge1 = Math.max(0, 1 - (Math.sqrt(d2) - Math.sqrt(d1)) * 4.4);
    const edge2 = Math.max(0, 1 - (Math.sqrt(e2) - Math.sqrt(e1)) * 3.8);
    const caus = clamp(Math.pow(edge1, 2.35) * .68 + Math.pow(edge2, 2.1) * .36, 0, 1);
    // Blend large river cobbles with finer interstitial gravel and sand grain
    const seam1 = Math.max(0, 1 - (d2 - d1) * 5.2);
    const cobble = clamp(.40 + lift1 - .74 * d1 - .22 * seam1, 0, 1);
    const pebble = clamp(.36 + lift2 - .68 * e1, 0, 1);
    const bed = clamp(cobble * .68 + pebble * .32 + (rand() - .5) * .065, 0, 1);
    px[4*i] = clamp(128 + dx[i] * 7.8, 0, 255);
    px[4*i+1] = clamp(128 + dz[i] * 7.8, 0, 255);
    px[4*i+2] = Math.round(255 * caus);
    px[4*i+3] = Math.round(255 * bed);
  }
  const tile = new THREE.DataTexture(px, n, n);
  tile.name = 'Sakura water gradients';
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.anisotropy = 8;
  tile.needsUpdate = true;
  return tile;
}

// A damped, expanding packet of capillary waves. Only the radial slope
// affects the reflection. Windowing at cell edges prevents square seams.
function sakuraDrop(q, t) {
  const id = floor(q), f = fract(q).sub(.5);
  const a = h21(id.add(7.37)), b = h21(id.add(41.2));
  const clock = t.mul(b.mul(.7).add(.84)).add(h21(id)), age = fract(clock);
  const mass = h21(id.add(floor(clock).mul(.617)));
  const offset = f.sub(vec2(a, b).sub(.5).mul(.53)), d = length(offset);
  const x = d.sub(sqrt(age).mul(mass.mul(.21).add(.17)));
  const gain = age.oneMinus().mul(smoothstep(0, .065, age)).mul(smoothstep(.09, .64, mass))
    .mul(smoothstep(.36, .5, max(abs(f.x), abs(f.y))).oneMinus());
  const front = smoothstep(0, .041, abs(x)).oneMinus();
  const back = smoothstep(0, .046, abs(x.add(.052))).oneMinus();
  return offset.div(max(d, .006)).mul(front.sub(back.mul(.57))).mul(gain);
}

// A few 30–45 cm koi viewed through refracting water. The body tapers to
// a flexible tail. The two fish travel tangentially around different ellipses.
function sakuraKoi(p, t, rx, rz, size, pigment, aa) {
  const c = cos(t), s = sin(t), centre = vec2(c.mul(rx), s.mul(rz));
  const dir = normalize(vec2(s.mul(-rx), c.mul(rz))), q = p.sub(centre);
  const x = dot(q, dir).div(size);
  const z = dot(q, vec2(dir.y, dir.x.negate())).div(size)
    .add(sin(t.mul(51).add(x.mul(3))).mul(.13).mul(smoothstep(0, .95, x.negate())));
  const body = length(vec2(x.sub(.17).mul(1.42), z.mul(4.6).mul(clampT(x.mul(-.54).add(1.1), .8, 1.6)))).sub(1).mul(.2);
  const tail = max(abs(z).sub(x.mul(-.23).sub(.05)), abs(x.add(.674)).sub(.32));
  const fins = length(vec2(x.sub(.26).add(abs(z).mul(.53)).mul(8), z.mul(3.1))).sub(1).mul(.14);
  const mask = smoothstep(aa.negate(), aa, min(min(body, tail), fins)).oneMinus();
  const red = smoothstep(.44, .6, vn(vec2(x.mul(4.1), z.mul(6)).add(rx)));
  return vec4(mix(vec3(.18, .20, .17), pigment, red), mask);
}

// Store the intersections of actual stone rings with the water level.
// The profile folds into an inexpensive 2.5 cm contact field, with
// separate widths for occlusion beneath a pad and capillarity at a rim.
function pondContour(rings){
  const line=[],y=SAKURA_WATER.level;
  for(const p of rings){
    let i=1;
    while(i<p.length&&p[i][1]<y)i++;
    if(i===p.length||p[0][1]>y)return;
    const a=p[i-1],b=p[i],k=(y-a[1])/(b[1]-a[1]);
    line.push([lerp(a[0],b[0],k),lerp(a[2],b[2],k)]);
  }
  SAKURA_WATER.stones.push(line);
}
// The rotated outcrops and loose stones can enter the pond on just
// one corner. Collect the actual triangle crossings, including the
// closing meridian. The contact field only needs the outer silhouette.
function pondRock(g,start){
  const y=SAKURA_WATER.level,line=[],v=g.v,I=g.i;
  let cx=0,cz=0;
  for(let j=start;j<I.length;j+=3)for(let k=0;k<3;k++){
    const a=I[j+k]*11,b=I[j+(k+1)%3]*11;
    if(v[a+1]>=y||v[b+1]<y)continue;
    const t=(y-v[a+1])/(v[b+1]-v[a+1]);
    const x=lerp(v[a],v[b],t),z=lerp(v[a+2],v[b+2],t);
    cx+=x;cz+=z;line.push([x,z]);
  }
  if(line.length<3)return;
  cx/=line.length;cz/=line.length;
  line.sort((a,b)=>Math.atan2(a[1]-cz,a[0]-cx)-Math.atan2(b[1]-cz,b[0]-cx));
  SAKURA_WATER.stones.push(line);
}
function pondContactMap(){
  const W=1024,H=768,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ink=cv.getContext('2d'),out=document.createElement('canvas');out.width=W;out.height=H;
  const ctx=out.getContext('2d',{willReadFrequently:true});
  ink.fillStyle='#fff';
  function stamp(line){
    ink.beginPath();
    for(const [x,z] of line)ink.lineTo((x+24)/26*W,(z-182)/20*H);
    ink.closePath();
  }
  // Land beyond the shoreline. Keep the receiving side transparent.
  if(SAKURA_POOL.length){
    stamp(SAKURA_POOL);ink.rect(0,0,W,H);ink.fill('evenodd');
  }
  for(const line of SAKURA_WATER.stones){stamp(line);ink.fill()}
  ink.globalAlpha=.63;
  for(const pad of SAKURA_WATER.pads){stamp(pad);ink.fill()}
  const blur=r=>{
    ctx.clearRect(0,0,W,H);ctx.filter='blur('+r+'px)';ctx.drawImage(cv,0,0);
    return ctx.getImageData(0,0,W,H).data;
  };
  const near=blur(1.41),broad=blur(6.67),raw=new Uint8Array(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=(j*W+i)*4;
    raw[k]=near[k+3];raw[k+1]=broad[k+3];
    raw[k+2]=clamp(128+near[k+(i===0?3:-1)]-near[k+(i===W-1?3:7)],0,255);
    raw[k+3]=clamp(128+near[k+3-(j?W*4:0)]-near[k+3+(j<H-1?W*4:0)],0,255);
  }
  const t=new THREE.DataTexture(raw,W,H,THREE.RGBAFormat);
  t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
  return t;
}
function sakuraWaterMaterial() {
  const m = basicGPU({ depthTest: true, depthWrite: true, side: THREE.FrontSide });
  m.name = 'Sakura water';
  const surface=sakuraWaterTile();
  if(!WORLD.labGround)installCascade(surface);
  const tile=texture(surface),rim=texture(pondContactMap());
  // World and projected coordinates are already final. Skip eleven identity
  // UV matrices while leaving the backend's render-target Y flip intact.
  const read = (source, st) => source.sample(st).setUpdateMatrix(false);
  const wave = st => read(tile, st), mirror = st => read(TEXN.refl, st).rgb;
  // Project through the mirror camera *as it was when refreshed*. A turn
  // between two lower-cadence updates must not drag the reflection sideways.
  const vp = new THREE.Matrix4();
  const mirrorVP = uniform(vp, 'mat4').setGroup(renderGroup)
    .onRenderUpdate(() => vp.multiplyMatrices(reflCam.projectionMatrix, reflCam.matrixWorldInverse));
  const disc = reference('value', 'color', SKY_U.uDiscCol);
  const discDir = reference('value', 'vec3', SKY_U.uDiscDir);
  m.outputNode = Fn(() => {
    const w = positionWorld, p = w.xz, t = NQN.uTime, wind = NQN.uWind;
    const basin = attribute('basin', 'vec3'), depth = basin.x, eddy = basin.y;
    const pond = stepT(.5, basin.z).oneMinus(), lake = stepT(1.5, basin.z), river = pond.add(lake).oneMinus();
    const eye = cameraPosition.sub(w), range = length(eye), v = normalize(eye);
    const fp = length(fwidth(p)), close = smoothstep(.017, .085, fp).oneMinus();
    const bank = smoothstep(.04, .65, depth).oneMinus();
    const B = NQN.uOccB, mapUV = p.sub(B.xy).mul(B.zw);
    const sky = read(TEXN.occ,mapUV).depth(int(0)).r, light = read(TEXN.occ,mapUV).depth(int(1));
    const open = float(1).sub(river.mul(smoothstep(1.75, 2, abs(p.x)).oneMinus()))
      .sub(lake.mul(smoothstep(6.65, 6.85, abs(p.x.sub(10))).oneMinus())
        .mul(smoothstep(4.4, 4.6, abs(p.y.sub(301))).oneMinus()));

    // Positive X is downstream. Flow changes transport speed, while wind
    // controls amplitude, so gusts never reset the phase. The middle octave
    // is sampled across the wind and its gradient rotated back to world XZ.
    const flow = river.mul(.186), drift = vec2(t.mul(flow), 0);
    const curl = vec2(sin(p.y.mul(7).add(t.mul(1.6))), cos(p.x.mul(8).sub(t.mul(1.8)))).mul(eddy);
    const stream = p.sub(drift).add(curl.mul(.061));
    const scale = pond.mul(.154).add(river.mul(.221)).add(lake.mul(.065));
    const main = wave(stream.sub(vec2(.18, .072).mul(t)).mul(scale));
    const crosswind = wave(vec2(stream.y.negate(), stream.x).add(vec2(.043, -.118).mul(t)).mul(scale.mul(2.31)));
    const fine = wave(stream.mul(vec2(.84, 1.03)).sub(vec2(.078, .031).mul(t)).add(main.rg.mul(.026)));
    const speed = pond.mul(.044).add(river.mul(.06)).add(lake.mul(.075))
      .mul(wind.mul(.46).add(.96)).mul(eddy.mul(.63).add(1));
    const slope = main.rg.sub(.5).add(vec2(crosswind.g.sub(.5), float(.5).sub(crosswind.r)).mul(.67))
      .add(fine.rg.sub(.5).mul(wind.mul(.34).add(.52))).mul(speed)
      .add(curl.mul(.009)).toVar();
    const rimUV=p.sub(vec2(-24,182)).div(vec2(26,20)).toVar();
    const boundary=vec2(0).toVar(),shade=float(0).toVar();
    If(pond.greaterThan(.5),()=>{
      const sample=read(rim,rimUV).level(0).toVar();
      boundary.assign(sample.xy);
      slope.addAssign(sample.zw.sub(128/255).mul(0.279).mul(close));
      // Refraction of direct sunlight shortens the offset under water.
      const shadow=read(rim,rimUV.add(discDir.xz.mul(vec2(.0097,.0125)))).level(0);
      shade.assign(shadow.g.mul(.82).add(sample.g.mul(.18)));
    });
    const rainfall = min(NQN.uRain, 1).mul(open).mul(close);
    const rings = vec2(0).toVar();
    If(rainfall.greaterThan(.004), () => {
      rings.assign(sakuraDrop(stream.mul(2.13), t).add(sakuraDrop(stream.mul(2.78).add(8.61), t)).mul(rainfall));
      slope.addAssign(rings.mul(.079));
    });
    const normal = normalize(vec3(slope.x, 1, slope.y)), ndv = clampT(dot(normal, v), 0, 1);
    const fresnel = pow(ndv.oneMinus(), 5).mul(.98).add(.02);

    // Snell's law for the path to the bed (relative index 0.75).
    // Absorption attenuates red first. Simulating the bottom in this
    // opaque pass avoids sampling a scene copy or sorting through the lawn.
    const path = depth.div(sqrt(v.y.mul(v.y).mul(.5625).add(.4375)));
    const bent = v.xz.mul(-.75).add(slope.mul(1.75));
    const bed = p.add(bent.mul(min(path, 2.2)));
    const bedRot = vec2(bed.x.mul(.78).sub(bed.y.mul(.62)), bed.x.mul(.62).add(bed.y.mul(.78)));
    const gravel = wave(bed.mul(.62).add(main.rg.mul(.009))).a.mul(.62)
      .add(wave(bedRot.mul(1.18)).a.mul(.38));
    const grit = wave(bed.mul(2.15)).a;
    // Dual-layer wave-warped optical caustics with subtle RGB chromatic
    // dispersion, driven by real direct sun/moon radiance and attenuated with depth.
    const sunDir = NQN.uSunDir, sunLum = dot(NQN.uSunCol, vec3(.25, .6, .15));
    const warp = main.rg.sub(.5).mul(.135).add(crosswind.rg.sub(.5).mul(.095));
    const cUvA = bed.mul(.29).add(warp).add(vec2(t.mul(.021), t.mul(-.014)));
    const cUvB = bedRot.mul(.47).sub(warp.mul(.85)).add(vec2(t.mul(-.017), t.mul(.019)));
    const disp = vec2(.006, -.004).mul(smoothstep(.04, .9, depth));
    const cR = wave(cUvA.add(disp)).b.mul(wave(cUvB.add(disp)).b.mul(1.25).add(.26));
    const cG = wave(cUvA).b.mul(wave(cUvB).b.mul(1.25).add(.26));
    const cB = wave(cUvA.sub(disp)).b.mul(wave(cUvB.sub(disp)).b.mul(1.25).add(.26));
    const causticRGB = vec3(cR, cG, cB).mul(exp(depth.mul(-.68))).mul(open).mul(sky.mul(.75).add(.25));
    const causticGain = clampT(sunLum.mul(.68), .03, 1.45);
    const caustic = cG;
    // A deeper blue-teal below the lake's wooded shelf. Directional scattering
    // keeps wave faces legible even looking steeply down into deep water.
    const shelf = exp(path.mul(-.36));
    const basinBlue = mix(vec3(.004, .015, .042), vec3(.011, .058, .086), shelf);
    const tint = mix(mix(vec3(.008, .038, .048), vec3(.011, .040, .042), river), basinBlue, lake);
    const lightSlope = clampT(dot(normal.xz, sunDir.xz).mul(7), -.27, .34);
    const scatter = lightSlope.mul(lake.mul(.65).add(.49)).add(1);
    const contact = smoothstep(.015, .24, depth.add(gravel.sub(.5).mul(.09)));
    const shale = wave(bed.mul(.19).add(grit.mul(.012))).a;
    const warmBed = mix(vec3(.058, .068, .062), vec3(.23, .225, .195), gravel)
      .mul(grit.mul(.56).add(.66)).mul(contact.mul(.44).add(.52));
    const sunLit = NQN.uSunCol.mul(max(0, sunDir.y).mul(.72).add(.18)).mul(open).mul(sky.mul(.72).add(.28));
    const skyBed = PRU.ambHi.mul(.72).add(PRU.ambLo.mul(.28)).add(NQN.uFogCol.mul(.38));
    const bedIllum = skyBed.add(sunLit.mul(.48)).add(NQN.uRimCol.mul(.14)).add(vec3(.02, .03, .04).mul(NQN.uNeon.mul(1.4).add(.25)));
    const litRock = warmBed.mul(bedIllum).add(warmBed.mul(causticRGB).mul(NQN.uSunCol.add(PRU.ambHi.mul(.35))).mul(causticGain).mul(1.15));
    const waterVolume = tint.mul(scatter).mul(skyBed.mul(.85).add(sunLit.mul(.36)).add(vec3(.012, .022, .032).mul(NQN.uNeon.add(.15))));
    const trans = exp(path.mul(vec3(-3.35, -2.28, -1.96)));
    const body = mix(waterVolume, litRock, trans).toVar();
    // Subsurface emerald-turquoise glow through sunlit wave crests facing the eye
    const waveBacklit = pow(max(0, dot(v.negate(), sunDir)), 4).mul(max(0, dot(normal.xz, v.xz.negate()).mul(6).add(.25)).clamp());
    body.addAssign(vec3(.014, .095, .088).mul(NQN.uSunCol).mul(waveBacklit).mul(open).mul(sky).mul(.38));
    If(pond.greaterThan(.5),()=>{
      const silt=shale.mul(.49).add(gravel.mul(.24)).add(.58);
      const green=mix(vec3(.62,.86,.58),vec3(.96,.93,.84),shale);
      const rockColour=mix(vec3(.062,.070,.048),vec3(.24,.198,.124),gravel);
      const sandy=rockColour.mul(silt).mul(contact).mul(bedIllum)
        .add(rockColour.mul(silt).mul(causticRGB).mul(NQN.uSunCol.add(PRU.ambHi.mul(.35))).mul(causticGain).mul(1.28));
      const depthTint=vec3(.011,.038,.034).mul(scatter).mul(green).mul(grit.mul(.22).add(.84))
        .mul(skyBed.mul(.92).add(sunLit.mul(.34)).add(vec3(.014,.024,.028).mul(NQN.uNeon.add(.15))));
      body.assign(mix(depthTint,sandy,exp(path.mul(vec3(-2.65,-1.98,-1.82)))));
      body.mulAssign(boundary.g.mul(-.447).add(1).mul(shade.mul(-.74).add(1)));
    });
    If(pond.greaterThan(.5).and(close.greaterThan(.01)), () => {
      const q = p.add(bent.mul(.31)).sub(vec2(-11, 192)), aa = fp.mul(3.1).add(.023);
      const k1 = sakuraKoi(q, t.mul(.116).add(.7), 4.5, 3.2, .233, vec3(.44, .095, .02), aa);
      const k2 = sakuraKoi(q, t.mul(.146).add(2.14), 3.75, 2.64, .19, vec3(.32, .052, .036), aa);
      const vis = close.mul(.76).mul(smoothstep(.24, .56, depth));
      body.assign(mix(mix(body, k1.rgb.mul(bedIllum.mul(1.35)), k1.a.mul(vis)), k2.rgb.mul(bedIllum.mul(1.35)), k2.a.mul(vis)));
    });
    const ambient = skyBed;
    const indirect = vec3(.068, .032, .015).mul(light.b).add(vec3(.008, .036, .082).mul(light.a));
    body.addAssign(indirect.mul(bank.mul(.48).add(.36)));
    // Soft wet-shoreline transition in the shallowest 10 cm so the polygonal
    // lake & river edges dissolve organically into damp shore pebbles and silt.
    const shoreBlend = smoothstep(.045, .145, depth).oneMinus().mul(pond.oneMinus());
    const dampShore = mix(vec3(.11, .098, .078), vec3(.19, .17, .135), gravel).mul(bedIllum).mul(.62);
    body.assign(mix(body, dampShore, shoreBlend.mul(.68)));

    // The tilt is expressed along the screen axes of the cached mirror.
    // Limit the highlight shoulder without bleaching a lantern's hue.
    const clip = mirrorVP.mul(vec4(p.x, 0, p.y, 1));
    const at = clip.xy.div(max(clip.w, .01)).mul(vec2(.5, -.5)).add(.5);
    const tilt = mirrorVP.mul(vec4(slope.x, 0, slope.y, 0));
    const bend = vec2(tilt.x.mul(.145), tilt.w.mul(-.38)).mul(bank.mul(-.34).add(1));
    const coord = at.add(bend);
    const spread = vec2(.00048, .00105).mul(fresnel.mul(.75).add(.55));
    const reflected = mirror(coord).mul(.68).add(mirror(coord.add(spread)).add(mirror(coord.sub(spread))).mul(.16));
    const peak = max(max(reflected.r, reflected.g), reflected.b);
    const rc = reflected.div(max(peak.sub(.24), 0).mul(.36).add(1));
    const margin = min(coord, coord.oneMinus());
    const valid = smoothstep(0, .02, min(margin.x, margin.y)).mul(stepT(.01, clip.w)).mul(NQN.uReflOn);
    const R = normal.mul(ndv.mul(2)).sub(v);
    const horizon = localRadiance(w, R, float(.2), NQN.uFogCol.mul(.78));
    const reflection = mix(horizon, rc, valid.mul(.95));
    // Dual-lobe sun/moon glitter path: crisp mirror sparkle + shimmering micro-facet sheen
    const specDir = normalize(discDir);
    const sunlight = max(0, dot(R, specDir));
    const specCol = disc.mul(.42).add(NQN.uSunCol.mul(.85));
    const sparkle = pow(sunlight, 520).mul(.78).add(pow(sunlight, 72).mul(.085));
    const glint = specCol.mul(sparkle).mul(open).mul(sky.mul(.75).add(.25));
    // True energy-conserving dielectric Fresnel: clear looking straight down,
    // vivid true-colour mirror reflections of sky, clouds, aurora and lanterns at grazing angles.
    const amount = clampT(fresnel.mul(.88).add(.045), 0, .96)
      .mul(shoreBlend.mul(-.72).add(1))
      .mul(boundary.r.mul(-.52).add(1));
    const glimmer = max(0, dot(rings, vec2(.73, -.64))).add(length(rings).mul(.34));
    const colour = mix(body, reflection.mul(vec3(.96, .985, 1)), amount)
      .add(glint).add(skyBed.mul(.38).add(vec3(.025, .042, .058)).mul(glimmer))
      .mul(boundary.r.mul(-.38).add(1)).toVar();
    // Delicate capillary foam where river currents eddy around rocks
    const eddyFoam = smoothstep(.42, .85, eddy.mul(fine.a.mul(.75).add(.42)).mul(river.add(lake.mul(.55)))).mul(close);
    colour.assign(mix(colour, skyBed.mul(.68).add(NQN.uSunCol.mul(.22)), eddyFoam.mul(.36)));

    // Narrow curl where water meets a rock. The contact blur covers a
    // few centimetres, with the brightest sliver on the water-facing side.
    const line=smoothstep(.147,.392,boundary.x).mul(smoothstep(.41,.551,boundary.x).oneMinus()).mul(close);
    const rimLight=sky.mul(.71).add(.13).mul(line).mul(normal.y).mul(caustic.mul(.66).add(.373));
    colour.addAssign(reflection.mul(0.22).add(ambient.mul(0.05)).mul(rimLight));

    // Sparse floating petals with pointed base and a small notch, advected
    // through a jittered field. The largest is 36 mm across its long axis.
    If(close.greaterThan(.01), () => {
      const driftP = p.sub(drift).sub(vec2(.016, .006).mul(t))
        .add(curl.mul(.036)).add(vec2(sin(p.y.add(t.mul(.39))), cos(p.x.add(t.mul(.31)))).mul(.021));
      const cells = driftP.mul(2.47), id = floor(cells);
      const a = h21(id.add(7.37)), b = h21(id.add(31.6)), c = h21(id.add(18.73));
      const r = a.mul(6.28).add(sin(t.mul(.46).add(c.mul(7))).mul(.48));
      const d = fract(cells).sub(.5).sub(vec2(b, c).sub(.5).mul(.8)).div(2.47);
      const x = dot(d, vec2(cos(r), sin(r))), z = abs(dot(d, vec2(sin(r), cos(r).negate())));
      const radius = b.mul(.007).add(.011), y = x.div(radius);
      const side = sqrt(max(0, y.mul(y).oneMinus())).mul(radius).mul(clampT(y.mul(.17).add(.51), .15, .68));
      const edge = max(max(z.sub(side), abs(x).sub(radius)), x.sub(z.mul(1.9)).sub(radius.mul(.7)));
      const aa = fp.mul(.34).add(.0005);
      const coverage = smoothstep(aa.negate(), aa, edge).oneMinus().mul(smoothstep(.009, .038, fp).oneMinus());
      const density = pond.mul(.25).add(river.mul(.086)).add(lake.mul(.013)).add(bank.mul(.075)).add(light.r.mul(.48));
      const petal = mix(vec3(.24, .065, .107), vec3(.52, .33, .41), c).mul(ambient);
      colour.assign(mix(colour, petal, coverage.mul(stepT(h21(id), density)).mul(smoothstep(.03, .1, depth))));
    });
    return vec4(mix(colour, NQN.uFogCol, exp(range.mul(NQN.uFogDen).mul(-.66)).oneMinus()), 1);
  })();
  return m;
}

function installSakuraWater() {
  // The mirror and district cube cameras see layer 0 only. The main camera
  // also sees layer 8, including in the Ultra normal/depth prepass.
  camera.layers.enable(8);
  const material = sakuraWaterMaterial();
  for (const [kind, g] of SAKURA_WATER.surfaces) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(g.positions, 3));
    geom.setAttribute('basin', new THREE.Float32BufferAttribute(g.basin, 3));
    const normals = new Float32Array(g.positions.length);
    for (let j = 1; j < normals.length; j += 3) normals[j] = 1;
    geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geom.setIndex(g.triangles);
    geom.computeBoundingSphere();
    const mesh = new THREE.Mesh(geom, material);
    mesh.name = 'sakura-water-' + kind;
    mesh.layers.set(8);
    mesh.matrixAutoUpdate = false;
    mesh.userData.streamRadius = 135;
    scene.add(mesh);
    WORLD_MESHES.push(mesh);
    SAKURA_WATER.meshes.push(mesh);
  }
  SAKURA_WATER.surfaces.clear();
}
