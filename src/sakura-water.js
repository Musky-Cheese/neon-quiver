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

// Generate one small, tileable linear texture at load. RG stores signed
// slopes of a directional wave spectrum. B stores a network of caustic arcs
// and A stores the rounded pebbles of the stream bed. Mipmaps filter high
// frequencies as the view approaches grazing incidence.
function sakuraWaterTile() {
  const n = 256, px = new Uint8Array(n * n * 4);
  const dx = new Float32Array(n * n), dz = new Float32Array(n * n);
  const sx = new Float32Array(n), cx = new Float32Array(n);
  let seed = 7731;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i = 0; i < 32; i++) {
    const k = 5 + 19 * rand(), angle = (rand() - .5) * 2.5;
    const u = Math.round(k * Math.cos(angle)), v = Math.round(k * Math.sin(angle));
    const phase = rand() * Math.PI * 2, w = 2 * Math.PI / n;
    for (let x = 0; x < n; x++) {
      sx[x] = Math.sin(w * u * x + phase);
      cx[x] = Math.cos(w * u * x + phase);
    }
    for (let z = 0; z < n; z++) {
      const sz = Math.sin(w * v * z) / k, cz = Math.cos(w * v * z) / k;
      for (let x = 0; x < n; x++) {
        const d = cx[x] * cz - sx[x] * sz, j = z * n + x;
        dx[j] += u * d;
        dz[j] += v * d;
      }
    }
  }
  const m = 16, sites = Array.from({ length: m * m }, () => [.06 + rand() * .88, .06 + rand() * .88, rand()]);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x, u = x * m / n, v = z * m / n;
    let d1 = 9, d2 = 9, lift = 0;
    for (let b = Math.floor(v) - 1; b <= Math.floor(v) + 1; b++) {
      for (let a = Math.floor(u) - 1; a <= Math.floor(u) + 1; a++) {
        const p = sites[((b + m) % m) * m + (a + m) % m];
        const du = u - a - p[0], dv = v - b - p[1], d = du * du + dv * dv;
        if (d < d1) { d2 = d1; d1 = d; lift = p[2] * .43 + (dv - du) * .24; }
        else if (d < d2) d2 = d;
      }
    }
    const seam = Math.max(0, 1 - (d2 - d1) * 5);
    px[4*i] = clamp(128 + dx[i] * 13, 0, 255);
    px[4*i+1] = clamp(128 + dz[i] * 13, 0, 255);
    px[4*i+2] = 255 * seam * seam;
    px[4*i+3] = 255 * clamp(.39 + lift - .76 * d1 - .18 * seam + .09 * rand(), 0, 1);
  }
  const tile = new THREE.DataTexture(px, n, n);
  tile.name = 'Sakura water gradients';
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.anisotropy = 2;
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
    const bent = v.xz.mul(-.75).add(slope.mul(1.7));
    const bed = p.add(bent.mul(min(path, 2)));
    const gravel = wave(bed.mul(.54).add(main.rg.mul(.009))).a;
    const grit = wave(bed.mul(1.74)).a;
    const caustic = wave(bed.mul(.24).add(crosswind.rg.mul(.054)).add(t.mul(.013))).b;
    // A deeper blue below the lake's wooded shelf. Directional scattering
    // keeps the wave faces legible even looking steeply down into deep water.
    const shelf = exp(path.mul(-.37));
    const basinBlue = mix(vec3(.004, .014, .044), vec3(.01, .061, .098), shelf);
    const tint = mix(mix(vec3(.009, .041, .056), vec3(.011, .04, .045), river), basinBlue, lake);
    const lightSlope = clampT(dot(normal.xz, discDir.xz).mul(7), -.27, .31);
    const scatter = lightSlope.mul(lake.mul(.65).add(.49)).add(1);
    const contact = smoothstep(.02, .27, depth.add(gravel.sub(.5).mul(.085)));
    const shale=wave(bed.mul(.163).add(grit.mul(.012))).a;
    const rock = mix(vec3(.057, .086, .087), vec3(.20, .247, .227), gravel)
      .mul(grit.mul(.66).add(.61)).mul(caustic.mul(.56).add(.85)).mul(contact.mul(.46).add(.49));
    const trans = exp(path.mul(vec3(-3.7, -2.48, -2.08)));
    const body = mix(tint.mul(scatter), rock, trans).toVar();
    If(pond.greaterThan(.5),()=>{
      const silt=shale.mul(.49).add(gravel.mul(.21)).add(.623);
      const green=mix(vec3(.643,.848,.607),vec3(.973,.941,.849),shale);
      const rockColour=mix(vec3(.061,.072,.047),vec3(.232,.191,.113),gravel);
      const sandy=rockColour.mul(silt).mul(caustic.mul(.62).add(.638)).mul(contact);
      const depthTint=vec3(.012,.04,.038).mul(scatter).mul(green).mul(grit.mul(.24).add(.829));
      body.assign(mix(depthTint,sandy,exp(path.mul(vec3(-2.89,-2.17,-1.945)))));
      body.mulAssign(boundary.g.mul(-.447).add(1).mul(shade.mul(-.74).add(1)));
    });
    If(pond.greaterThan(.5).and(close.greaterThan(.01)), () => {
      const q = p.add(bent.mul(.31)).sub(vec2(-11, 192)), aa = fp.mul(3.1).add(.023);
      const k1 = sakuraKoi(q, t.mul(.116).add(.7), 4.5, 3.2, .233, vec3(.38, .083, .018), aa);
      const k2 = sakuraKoi(q, t.mul(.146).add(2.14), 3.75, 2.64, .19, vec3(.28, .044, .033), aa);
      const vis = close.mul(.69).mul(smoothstep(.26, .59, depth));
      body.assign(mix(mix(body, k1.rgb, k1.a.mul(vis)), k2.rgb, k2.a.mul(vis)));
    });
    const ambient = NQN.uFogCol.mul(1.55).add(NQN.uRimCol.mul(.35)).add(vec3(.26, .348, .424).mul(NQN.uNeon.mul(.83).add(.9)));
    const indirect = vec3(.058, .026, .013).mul(light.b).add(vec3(.006, .03, .07).mul(light.a));
    body.mulAssign(ambient.mul(sky.mul(.59).add(.41)).mul(open.mul(.55).add(.45)));
    body.addAssign(indirect.mul(bank.mul(.44).add(.32)));

    // The tilt is expressed along the screen axes of the cached mirror.
    // Limit the highlight shoulder without bleaching a lantern's hue.
    const clip = mirrorVP.mul(vec4(p.x, 0, p.y, 1));
    const at = clip.xy.div(max(clip.w, .01)).mul(vec2(.5, -.5)).add(.5);
    const tilt = mirrorVP.mul(vec4(slope.x, 0, slope.y, 0));
    const bend = vec2(tilt.x.mul(.14), tilt.w.mul(-.37)).mul(bank.mul(-.32).add(1));
    const coord = at.add(bend);
    const spread = vec2(.00052, .0011).mul(fresnel.mul(.8).add(.62));
    const reflected = mirror(coord).mul(.66).add(mirror(coord.add(spread)).add(mirror(coord.sub(spread))).mul(.17));
    const peak = max(max(reflected.r, reflected.g), reflected.b);
    const rc = reflected.div(max(peak.sub(.18), 0).mul(.45).add(1));
    const margin = min(coord, coord.oneMinus());
    const valid = smoothstep(0, .02, min(margin.x, margin.y)).mul(stepT(.01, clip.w)).mul(NQN.uReflOn);
    const horizon=localRadiance(w,normal.mul(ndv.mul(2)).sub(v),float(.24),NQN.uFogCol.mul(.78));
    const reflection = mix(horizon,rc,valid.mul(.93));
    const sunlight = max(0, dot(normal.mul(ndv.mul(2)).sub(v), normalize(discDir)));
    const glint = disc.mul(pow(sunlight, 325)).mul(.24).mul(open).mul(sky);
    const amount = fresnel.mul(.69).add(.105).mul(bank.mul(-.22).add(1))
      .mul(boundary.r.mul(-.548).add(1));
    const glimmer = max(0, dot(rings, vec2(.73, -.64))).add(length(rings).mul(.34));
    const colour = mix(body, reflection.mul(vec3(.86, .95, 1)), amount)
      .add(glint).add(vec3(.044, .078, .104).mul(glimmer)).mul(boundary.r.mul(-.407).add(1)).toVar();

    // Narrow curl where water meets a rock. The contact blur covers a
    // few centimetres, with the brightest sliver on the water-facing side.
    const line=smoothstep(.147,.392,boundary.x).mul(smoothstep(.41,.551,boundary.x).oneMinus()).mul(close);
    const rimLight=sky.mul(.71).add(.13).mul(line).mul(normal.y).mul(caustic.mul(.66).add(.373));
    colour.addAssign(reflection.mul(0.192).add(ambient.mul(0.031)).mul(rimLight));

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
