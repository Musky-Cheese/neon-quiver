/* ============================================================
   three.js scene graph + frame pipeline
   world pass (MSAA, baked occlusion) -> viewmodel pass -> bloom -> grade
   ============================================================ */
const R3 = { W: 0, H: 0, quality: -1, tick: 0, mirrorRigs: 100 };   // mirrorRigs: infected farther than this (m) are left out of the wet-street mirror
var ENV_DIRTY = true;
scene.matrixAutoUpdate = false;   // the root stays at the origin: don't force a full-scene matrix refresh every render
let SIGNS_DIRTY = true;   // the sign buffers are repacked only when a sign's visibility or the Look changes
function onThemeChanged() {
  ENV_DIRTY = SIGNS_DIRTY = true;
  REFL_CACHE.valid=false;
  SHADOW_CACHE.sunX=Infinity;
}

/* ---------------- instanced draw batches (world + viewmodel) ---------------- */
const BATCHES = [new Map(), new Map()];
function batchFor(geo, vm) {
  if (vm && geo === MESH.box) geo = MESH.vmBox;
  if (vm && geo === MESH.metal) geo = MESH.vmMetal;
  const map = BATCHES[vm ? 1 : 0];
  let b = map.get(geo);
  if (!b) { b = { geo, vm, cap: 0, im: null, n: 0 }; map.set(geo, b); }
  return b;
}
function streamedInstances(geo,cap) {
  // Interleaved columns keep the layout inside eight WebGPU vertex buffers.
  // Instance count is draw state. Program identity only depends on layout.
  const g=new THREE.InstancedBufferGeometry();
  const matrix=new THREE.InstancedInterleavedBuffer(new Float32Array(cap*16),16,1);
  matrix.setUsage(THREE.DynamicDrawUsage);
  for(const [j,id] of ['iX','iY','iZ','iOrigin'].entries())
    g.setAttribute(id,new THREE.InterleavedBufferAttribute(matrix,4,4*j));
  for(const k of ['position','normal','color','nqm'])g.setAttribute(k,geo.attributes[k]);
  g.setIndex(geo.index);g.instanceCount=0;
  return g;
}
function growBatch(b, need) {
  if (b.cap >= need) return;
  const cap = Math.max(need, b.cap * 2, 8);
  const g=streamedInstances(b.geo,cap);
  b.matrix=g.attributes.iX.data;
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  g.setAttribute('iTint', mk(4)); g.setAttribute('iEmit', mk(3)); g.setAttribute('iSkin', mk(3));
  const projected=b.geo===MESH.holoRing||b.geo===MESH.holoCore||b.geo===MESH.holoFan;
  const im = new THREE.Mesh(g,projected?projectorGPU():b.vm?MAT.vm:MAT.inst);
  if(projected)im.renderOrder=4;
  g.instanceCount=0;
  im.frustumCulled = false; im.castShadow = !b.vm&&!projected; im.receiveShadow=!projected; im.matrixAutoUpdate = false;   // identity, never moves
  // nqView opts in only for identity meshes with no per-object uniforms.
  // Transforms, colour and motion arrive with the instance attributes.
  if(!projected)im.nqView=im.material;
  if (b.vm) {
    im.layers.set(LAYER_VM);
    // The depth-only scene borrows the colour geometry and the same
    // streamed attributes. Growth replaces both references together.
    if(b.caster)ARCHER_LIGHT.world.remove(b.caster);
    const caster=b.caster=new THREE.Mesh(g,ARCHER_LIGHT.material);
    caster.matrixAutoUpdate=false;caster.frustumCulled=false;
    // The depth pass has the same identity transform as the colour
    // pass. Share its camera bindings within each light view as well.
    caster.receiveShadow=true;caster.nqView=caster.material;
    ARCHER_LIGHT.world.add(caster);
  }
  if (b.im) { scene.remove(b.im); b.im.geometry.dispose(); }
  scene.add(im); b.im = im; b.cap = cap;
}
function upRange(a, count) { a.clearUpdateRanges(); a.addUpdateRange(0, count); a.needsUpdate = true; }
function flushList(list, vm) {
  const map = BATCHES[vm ? 1 : 0];
  for (const b of map.values()) b.n = 0;
  for (let i = 0; i < list.n; i++) list.a[i].b = batchFor(list.a[i].mesh, vm), list.a[i].b.n++;
  for (const b of map.values()) { if (b.n) growBatch(b, b.n); b.fill = 0; }
  for (let i = 0; i < list.n; i++) {
    const it = list.a[i], b = it.b, k = b.fill++, g = b.im.geometry;
    b.matrix.array.set(it.m, k * 16);
    const t = g.attributes.iTint.array, e = g.attributes.iEmit.array, s = g.attributes.iSkin.array;
    t[k * 4] = it.col[0]; t[k * 4 + 1] = it.col[1]; t[k * 4 + 2] = it.col[2]; t[k * 4 + 3] = it.flash;
    e[k * 3] = it.emit[0]; e[k * 3 + 1] = it.emit[1]; e[k * 3 + 2] = it.emit[2];
    s[k * 3] = it.skin[0]; s[k * 3 + 1] = it.skin[1]; s[k * 3 + 2] = it.skin[2];
  }
  for (const b of map.values()) {
    if (!b.im) continue;
    b.im.geometry.instanceCount = b.n; b.im.visible = b.n > 0;
    if(b.caster)b.caster.visible=b.im.visible||R3.warming||R3.primeBatches;
    if (b.n) {   // upload only the instances in use, not the whole (up to 2x) capacity
      const g = b.im.geometry, n = b.n;
      upRange(b.matrix, n * 16); upRange(g.attributes.iTint, n * 4); upRange(g.attributes.iEmit, n * 3); upRange(g.attributes.iSkin, n * 3);
    } else if (R3.warming || R3.primeBatches) {
      // warm-up frame: one all-zero instance (every vertex at the origin, no pixels) so each pass builds and compiles
      // this batch's render state now rather than the first time an arrow, pickup or flame appears in it
      const g = b.im.geometry;
      b.matrix.array.fill(0, 0, 16); g.attributes.iTint.array.fill(0, 0, 4); g.attributes.iEmit.array.fill(0, 0, 3); g.attributes.iSkin.array.fill(0, 0, 3);
      upRange(b.matrix, 16); upRange(g.attributes.iTint, 4); upRange(g.attributes.iEmit, 3); upRange(g.attributes.iSkin, 3);
      b.im.geometry.instanceCount = 1; b.im.visible = true;
    }
  }
}

/* ---------------- sky dome ---------------- */
const SKY_U = { uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uDiscCol: { value: new THREE.Color() }, uDiscDir: { value: new THREE.Vector3() }, uStars: { value: 1 } };
SKY_U.uAurora = { value: 0 };
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24),
  skyMaterialGPU(SKY_U)
);
// drawn after every other opaque surface, at the far plane (gpu.js skyMaterialGPU): only the pixels the city leaves open run the
// sky shader, where before the whole screen did and was then painted over
skyMesh.frustumCulled = false; skyMesh.renderOrder = 1000; skyMesh.matrixAutoUpdate = true;
const auroraMesh = auroraGPU(SKY_U);
scene.add(skyMesh, auroraMesh);

/* ---------------- signs + decals (textured quads) ---------------- */
const PLANE = new THREE.PlaneGeometry(1, 1);
// Signs are drawn in batches: one instanced draw per texture size and blend mode instead of one per sign. Each
// batch keeps its signs' canvases as the layers of a texture array (gpu.js signArrayGPU), and the per-sign uniforms
// become per-instance attributes.
const SIGNS = [];          // { s: WORLD.signs entry, b: its batch, layer, vis }
const SIGN_BATCHES = [];   // { mesh, list }
// The light is emitted at the front edge of each solid letter. Ordinary
// signs retain the artwork, distance culling and clustered light budget.
function buildFasciaLights(){
  const faces=[];
  for(const s of WORLD.signs)if(s.letters){
    faces.push(s.letters);
    s.letters=null;
  }
  if(!faces.length)return;
  const tex=signArrayGPU(faces.map(f=>f.tex));
  tex.onUpdate=releaseStaticPixels;
  const geo=new THREE.BufferGeometry();
  geo.index=PLANE.index;
  for(const k of ['position','normal','uv'])geo.setAttribute(k,PLANE.attributes[k]);
  const data=new THREE.InstancedBufferAttribute(new Float32Array(2*faces.length),2);
  geo.setAttribute('channel',data);
  const m=new THREE.InstancedMesh(geo,fasciaLight(tex),faces.length);
  for(const [j,l] of faces.entries()){
    m.instanceMatrix.array.set(l.m,j*16);
    data.setXY(j,j,l.power);
  }
  m.name='letter-faces';m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=5;
  scene.add(m);
}
function buildSigns() {
  buildFasciaLights();
  const groups = new Map();
  for (const s of WORLD.signs) {
    const k = s.tex.image.width + 'x' + s.tex.image.height + (s.add ? '+' : '');
    let g = groups.get(k); if (!g) groups.set(k, g = { add: s.add, list: [], texs: [], layer: new Map() });
    if (!g.layer.has(s.tex)) { g.layer.set(s.tex, g.texs.length); g.texs.push(s.tex); }
    g.list.push(s);
  }
  for (const g of groups.values()) {
    const n = g.list.length;
    const arr = signArrayGPU(g.texs), mat = signMaterialGPU(arr, g.add);
    // Only sponsor slots can receive a late image and request a layer update.
    if(!ADS.slots.some(slot=>g.layer.has(slot.sign?.tex)))arr.onUpdate=releaseStaticPixels;
    const geo = new THREE.BufferGeometry(); geo.index = PLANE.index;   // WebGPU reads an InstancedBufferGeometry's own instanceCount, not the mesh's count
    for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, PLANE.attributes[k]);
    const col = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), sg = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    col.setUsage(THREE.DynamicDrawUsage); sg.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iCol', col); geo.setAttribute('iSign', sg);
    const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.visible = false;
    mesh.frustumCulled = false; mesh.renderOrder = g.add ? 5 : 0; mesh.name = g.add ? 'signsAdd' : 'signs'; mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    const b = { mesh, list: [], arr, texs: g.texs }; SIGN_BATCHES.push(b);
    for (const s of g.list) { const q = { s, b, layer: g.layer.get(s.tex), vis: false }; b.list.push(q); SIGNS.push(q); }
  }
}
// a sign's canvas was redrawn after its batch was built: re-upload just that layer
function signLayerRefresh(tex) { for (const b of SIGN_BATCHES) { const L = b.texs.indexOf(tex); if (L >= 0) signArrayLayer(b.arr, tex, L); } }
// the visible signs of each batch, packed in their original order. Everything here is fixed between events (a sign's
// placement, seed and mode, which ones are resident, the Look's sign level), so it only runs when one of those changed
function syncSigns(time, T) {
  if (!SIGNS_DIRTY) return;
  SIGNS_DIRTY = false;
  for (const b of SIGN_BATCHES) {
    const m = b.mesh, g = m.geometry, M = m.instanceMatrix.array, C = g.attributes.iCol.array, S = g.attributes.iSign.array; let n = 0;
    for (const { s, layer, vis } of b.list) {   // dead city: some signs are out; the rest hold steady (the sputtering third read as flicker)
      if (!vis || (s.tank && !s.tank.alive)) continue;
      const f = s.seed % 1, k = (f < 0.08 ? 0.06 : 1)*shopGain(T,s,'sign');
      M.set(s.m, n * 16);
      C[n * 3] = s.col[0] * T.sign * k; C[n * 3 + 1] = s.col[1] * T.sign * k; C[n * 3 + 2] = s.col[2] * T.sign * k;
      S[n * 3] = s.seed; S[n * 3 + 1] = s.mode; S[n * 3 + 2] = layer; n++;
    }
    m.count = n; m.visible = n > 0;
    if (n) { upRange(m.instanceMatrix, n * 16); upRange(g.attributes.iCol, n * 3); upRange(g.attributes.iSign, n * 3); }
  }
}
const DECAL_POOL = [];
function buildDecalPool() {
  for (let v = 0; v < DECAL_TEX.length; v++) {
    const g = PLANE.clone(); const alpha = new THREE.InstancedBufferAttribute(new Float32Array(DECAL_CAP), 1); alpha.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAlpha', alpha);
    const mat = decalMaterialGPU(DECAL_TEX[v]);
    const m = new THREE.InstancedMesh(g, mat, DECAL_CAP); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.renderOrder = 2; m.receiveShadow = false; m.matrixAutoUpdate = false;
    scene.add(m); DECAL_POOL.push(m);
  }
}
// A decal never moves (its matrix is built once in addDecal), so each pool's matrix buffer is re-uploaded only when
// the decals in its slots change (one added, one gone, one crossing the 150 m cut), and the alpha buffer only while
// one of them is still fading in or out. _decalPrev remembers which decal sat in each slot last frame.
let _decalCounts = null, _decalDirtyM = null, _decalDirtyA = null; const _decalPrev = [];
function syncDecals() {
  if (!_decalCounts || _decalCounts.length !== DECAL_POOL.length) { _decalCounts = new Uint16Array(DECAL_POOL.length); _decalDirtyM = new Uint8Array(DECAL_POOL.length); _decalDirtyA = new Uint8Array(DECAL_POOL.length); }
  const counts = _decalCounts; counts.fill(0); _decalDirtyM.fill(0); _decalDirtyA.fill(0);
  for (let v = _decalPrev.length; v < DECAL_POOL.length; v++) _decalPrev.push([]);
  for (const d of DECALS) {
    const dd2 = (d.x - PLAYER.x) ** 2 + (d.z - PLAYER.z) ** 2;
    if (dd2 > 150 * 150) continue;
    const v = d.v, m = DECAL_POOL[v], i = counts[v]++, prev = _decalPrev[v];
    const fadeAt = DECAL_LIFE - 9;
    const a = (1-(d.wash||0))*Math.min(1, d.t * 6) * (d.t > fadeAt ? Math.max(0, 1 - (d.t - fadeAt) / 9) : 1) * 0.92;
    if (prev[i] !== d||d.grow) {
      prev[i]=d;const dst=m.instanceMatrix.array;dst.set(d.m,i*16);
      if(d.grow){
        const size=.26+.74*zEase(d.t,0,4);
        for(let j=0;j<8;j++)dst[i*16+j]*=size;
        if(d.t>=4)d.grow=false;
      }
      _decalDirtyM[v]=1;
    }
    const A = m.geometry.attributes.iAlpha.array; if (A[i] !== a) { A[i] = a; _decalDirtyA[v] = 1; }
  }
  for (let v = 0; v < DECAL_POOL.length; v++) {
    const m = DECAL_POOL[v], n = counts[v]; m.count = n; m.visible = n > 0; _decalPrev[v].length = n;
    if (n) { if (_decalDirtyM[v]) upRange(m.instanceMatrix, n * 16); if (_decalDirtyA[v]) upRange(m.geometry.attributes.iAlpha, n); }
    else if (R3.warming) {   // as for the batches: one invisible decal per pool, so the first blood on the street compiles nothing
      m.instanceMatrix.array.fill(0, 0, 16); m.geometry.attributes.iAlpha.array[0] = 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iAlpha.needsUpdate = true;
      m.count = 1; m.visible = true;
    }
  }
}

/* ---------------- particles + rain ---------------- */
const partPoints = particlesGPU(PART.data), partBuf = partPoints.userData.buf, partGeo = partPoints.geometry, partMat = partPoints.material;
partPoints.frustumCulled = false; partPoints.renderOrder = 10; partPoints.matrixAutoUpdate = false; scene.add(partPoints);

const rainLines=rainGPU(),rainMat=rainLines.material;
rainLines.frustumCulled=false;rainLines.renderOrder=11;rainLines.matrixAutoUpdate=false;
scene.add(rainLines);
const snowPts=snowGPU(2600),snowMat=snowPts.material;
let snowDriftT = 0;   // last frame time, for adding up the snow's wind drift
snowPts.frustumCulled = false; snowPts.renderOrder = 11; snowPts.matrixAutoUpdate = false; scene.add(snowPts);
const motesPts=motesGPU(720),motesMat=motesPts.material;
motesPts.frustumCulled = false; motesPts.renderOrder = 11; motesPts.matrixAutoUpdate = false; scene.add(motesPts);

/* ---------------- lights ---------------- */
const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, Math.PI); hemi.layers.enableAll(); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, Math.PI); sun.layers.enableAll(); scene.add(sun); scene.add(sun.target);
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 260 }); sun.shadow.bias = -.00024; sun.shadow.normalBias = .032;
// Project a 3x3 tent at a continuous light-space coordinate. Pair
// neighbouring comparisons into hardware PCF taps. The filter moves with
// the light, so a pan cannot rotate a screen-space pattern over a wall.
const fixedSunFilter=Fn(({depthTexture,shadowCoord,shadow})=>{
  const size=THREE.TSL.reference('mapSize','vec2',shadow).setGroup(THREE.TSL.renderGroup);
  const px=shadowCoord.xy.mul(size).sub(.5).toVar(),u=fract(px).toVar();
  const w0=vec2(3).sub(u.mul(2)).toVar(),w1=vec2(4).sub(w0).toVar();
  const centre=floor(px).add(.5).toVar();
  const lo=centre.add(u.sub(1).div(w0)).div(size).toVar();
  const hi=centre.add(u.div(w1).add(1)).div(size).toVar();
  const tap=(x,y)=>texture(depthTexture,vec2(x,y)).compare(shadowCoord.z);
  const a=tap(lo.x,lo.y).mul(w0.x).add(tap(hi.x,lo.y).mul(w1.x));
  const b=tap(lo.x,hi.y).mul(w0.x).add(tap(hi.x,hi.y).mul(w1.x));
  return a.mul(w0.y).add(b.mul(w1.y)).mul(.0625);
});
sun.shadow.filterNode=fixedSunFilter;
const PL = [];
for (let i = 0; i < MAX_PL; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1); l.userData.nqPool=true; l.layers.enableAll(); scene.add(l); PL.push(l); }
const SPOTS = [];      // pool of spot lights parked on the nearest street lamps / floodlights
const N_SPOTS = 6, N_SHADOW_SPOTS = 4;
const SHADOW_CACHE = { sunX: Infinity, sunZ: Infinity, frame: -1, high: false, lamps: 0 };
const PL_K = Math.PI * 0.142;   // matches the old (1-d/r)^2 falloff with decay=1 lights
function setPL(l, p, c, r, source=0) {
  l.userData.emitterRadius2=source*source;
  l.position.set(p[0], p[1], p[2]); l.color.setRGB(c[0], c[1], c[2]); l.distance = r; l.intensity = PL_K * r;
}
function buildLights() {
  for (let i = 0; i < N_SPOTS; i++) {
    const s = new THREE.SpotLight(0xffffff, 0, 28, 1.2, 0.55, 1); s.layers.enableAll();
    s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = 0.5; s.shadow.camera.far = 30; s.shadow.bias = -0.0008; s.shadow.normalBias = 0.03; s.shadow.radius = 3;
    s.shadow.autoUpdate = false;   // refreshed by updateLights3: half of them per frame, or at once when moved
    // Shadow nodes are cached with the original light. Flipping castShadow
    // on that light disposes a node that a cached pass may still reference.
    // Keep two stable identities per slot, with only one in the scene.
    const fill = new THREE.SpotLight(0xffffff, 0, 28, 1.2, 0.55, 1);
    fill.layers.enableAll(); fill.target = s.target; s.castShadow = true;
    const active = i < N_SHADOW_SPOTS ? s : fill;
    scene.add(active); scene.add(s.target);
    SPOTS.push({ s: active, caster: s, fill, lamp: null });
    GPU_PROF.shadowCams.add(s.shadow.camera);
  }
  sun.shadow.camera.layers.enable(STREET_CAST.layer);
  for(const {caster} of SPOTS)caster.shadow.camera.layers.enable(STREET_CAST.layer);
  GPU_PROF.shadowCams.add(sun.shadow.camera);
}
const _dyn = [], _stat = [], _lampsNear = [];
// dynamic light candidates come from a reused pool (no per-frame objects); p is either the source's own
// position array (flashes, the Warden's core) or the entry's own scratch array
const _dynPool = []; let _dynN = 0;
function dynE() { let e = _dynPool[_dynN]; if (!e) e = _dynPool[_dynN] = { p: null, own: [0, 0, 0], r: 0, c: [0, 0, 0], d: 0 }; _dynN++; e.source=0; return e; }
function dynL(p, r, cr, cg, cb) { const e = dynE(); e.p = p; e.r = r; e.c[0] = cr; e.c[1] = cg; e.c[2] = cb; }
function dynP(x, y, z, r, cr, cg, cb, source=0) { const e = dynE(); e.source=source; e.p = e.own; e.own[0] = x; e.own[1] = y; e.own[2] = z; e.r = r; e.c[0] = cr; e.c[1] = cg; e.c[2] = cb; }
const byD = (a, b) => a.d - b.d;
const d2c = (p, cam) => (p[0] - cam[0]) * (p[0] - cam[0]) + (p[2] - cam[2]) * (p[2] - cam[2]);
// Static lights (shops, rooms, doorways) outnumber the pool indoors. Picking the N nearest every frame made rooms
// swap their light on every step, so each one carries a fade weight (fw): the chosen set eases in/out, and a lit
// light keeps its slot until an unlit one is clearly closer (STAT_STICK on d²). The static budget is fixed, so arrows
// and pickups coming and going never push a room light out.
const _emergency=new THREE.Color(1,.086,.026);
const STAT_PL = 11, DYN_MIN = 2, STAT_FADE = 4, STAT_STICK = 0.6;
const _statLit = []; let _statT = 0;
const byFD = (a, b) => a.fd - b.fd, byLD = (a, b) => a.ld - b.ld;
function updateLights3(cam) {
  updateLamp(cam);
  const T = THEME;
  ROOM_LIGHT.ambient.value.set(...T.ambHi,T===THEMES.blackout?.032:T.pr?.37:T===THEMES.neon?.228:.246);
  const m=camera.matrixWorld.elements, beam=DREAD.on&&GAME.state!=='title';
  DREAD.beam.value.set(-m[8],-m[9],-m[10],beam?1:0);
  const inside=T.pr?0:ADAPT.inside;
  DREAD.inside.value=inside;
  const fl = (1 + WX.flash * (5.3-3*inside))*(1-.42*inside); hemi.color.setRGB(T.ambHi[0] * fl, T.ambHi[1] * fl, T.ambHi[2] * fl * 1.1); hemi.groundColor.setRGB(T.ambLo[0], T.ambLo[1], T.ambLo[2]);
  // the sun's shadow box follows the player (snapped so the shadow texels don't swim)
  // Quantize the transverse axes of the sun camera, not world X/Z. The
  // shadow grid then stays registered to the street when the player walks.
  const sd=norm3(T.sunDir), w=sun.shadow.camera.right, texel=2*w/sun.shadow.mapSize.x;
  const bx=sd[2]/Math.hypot(sd[0],sd[2]), bz=-sd[0]/Math.hypot(sd[0],sd[2]);
  const cell=Math.max(1,Math.round(1.4/texel))*texel;
  const u=Math.round((bx*cam[0]+bz*cam[2])/cell)*cell;
  const v=Math.round((-bz*cam[0]+bx*cam[2])*sd[1]/cell)*cell/sd[1];
  const ox=bx*u-bz*v, oz=bz*u+bx*v;
  sun.color.setRGB(T.sun[0], T.sun[1], T.sun[2]); sun.position.set(ox + sd[0] * 120, sd[1] * 120, oz + sd[2] * 120); sun.target.position.set(ox, 0, oz);
  sun.shadow.autoUpdate = false;
  // lamps: nearest ones get the spot pool (the first few cast shadows); the same tile query also yields the static lights below
  R3.tick = (R3.tick + 1) | 0;
  _lampsNear.length = 0; _stat.length = 0;
  for (const l of nearbyWorld('lights', cam[0], cam[2], 72)) {
    const d = d2c(l.p, cam);
    if (l.kind === 'lamp') { if (d < 70 * 70) { l.ld = d; _lampsNear.push(l); } }
    else if (d < 55 * 55) { l.fd = l.fw > 0 ? d * STAT_STICK : d; l.ftick = R3.tick; _stat.push(l); }
  }
  _lampsNear.sort(byLD);   // by the d² just measured
  // Keep the under-load cadence while Auto restores native resolution.
  // It can then pay for full-rate shadows and mirrors in a separate step.
  const sunCadence = SETTINGS.quality >= 3 ? (PERF.reduced ? 3 : 1) : PERF.pressure > 0.55 || ZOMBIES.length >= 24 ? 3 : 2;
  if (SHADOW_CACHE.sunX !== ox || SHADOW_CACHE.sunZ !== oz || R3.tick - SHADOW_CACHE.frame >= sunCadence) {
    sun.shadow.needsUpdate = true; SHADOW_CACHE.sunX = ox; SHADOW_CACHE.sunZ = oz; SHADOW_CACHE.frame = R3.tick;
  }
  SHADOW_CACHE.lamps = 0;
  const sweep=gantryFrame(cam,T);
  for (let i = 0; i < SPOTS.length; i++) {
    const sp = SPOTS[i], s = sp.s;
    if(i===GANTRY.slot){
      if(sweep){gantrySpot(sp,i);continue}
      if(s.userData.gantry)resetGantrySlot(sp);
    }
    const l=_lampsNear[i-(beam?1:0)-(sweep&&i>GANTRY.slot?1:0)];
    if(i===0){
      if(beam){handLight(sp,cam);continue}
      s.angle=1.2;s.penumbra=.55;s.decay=1;
      s.shadow.camera.near=.5;s.shadow.normalBias=.03;s.shadow.bias=-.0008;
    }
    // Resizing is deferred until a shadow update. Issue a single
    // small pass on downgrade to release the large backing textures.
    if (sp.idle) s.shadow.needsUpdate = (s.shadow.map?.width||4)>4;
    if (T.pr) { sp.lamp = null; s.intensity = 0; continue; }   // Photorealism: daylight, the lamps are off and their shadow maps idle
    if (sp.idle) sp.lamp = l;
    else if (sp.lamp !== l) { sp.lamp = l; s.shadow.needsUpdate = true; }
    // Ultra keeps shadows fresh (half the lamps refresh on each frame) without forcing every shadow map to redraw
    // in the same frame every frame — that all-at-once cost was compounding with heavy single-frame spikes (e.g. a
    // multi-kill AOE hit) into visible stalls. High refreshes each lamp every third frame (every fourth under load).
    else if (l && s.castShadow) {
      const cadence = SETTINGS.quality >= 3 ? (PERF.reduced ? 4 : 2) : PERF.pressure > .55 ? 4 : 3;
      if ((i + R3.tick) % cadence === 0) SHADOW_CACHE.lamps |= 1 << i;
    }
    if (!l) { s.intensity = 0; continue; }
    s.position.set(l.p[0], l.p[1], l.p[2]); s.target.position.set(l.p[0] + 0.01, 0, l.p[2] + 0.01);
    s.color.setRGB(T.lamp[0], T.lamp[1], T.lamp[2]); const fault=Math.sin(l.p[0]*5+l.p[2]*3);
    const sag=fault>.51?Math.pow(Math.max(0,Math.sin(GAME.time*.71+fault*19)),56)*(.36+.18*Math.sin(GAME.time*29)):0;
    s.intensity = PL_K * l.r * 1.35 * circuitGain(l.p)*(1-sag); s.distance = l.r + 6;
  }
  // static point lights: the nearest shops, fountain and doorways; then dynamic flashes, arrows, fires...
  const now = performance.now(), fdt = Math.min(0.1, Math.max(0, (now - _statT) / 1000)); _statT = now;
  // _stat holds this frame's in-range static lights (gathered with the lamps above, tagged with this tick)
  for (const l of _statLit) if (l.ftick !== R3.tick) { l.fd = Infinity; l.ftick = R3.tick; _stat.push(l); }   // out of range: fade out
  _stat.sort(byFD);
  _statLit.length = 0;
  for (let i = 0; i < _stat.length; i++) {
    const l = _stat[i], on = i < STAT_PL && l.fd !== Infinity;
    l.fw = Math.min(1, Math.max(0, (l.fw || 0) + (on ? fdt : -fdt) * STAT_FADE));
    if (l.fw > 0) _statLit.push(l);
  }
  _dyn.length = 0; _dynN = 0;
  warningBars(GAME.time);
  if(inside>.2 && cam[0]<-77&&cam[0]>-131&&cam[2]>91&&cam[2]<141){
    dynL([-105.62,3.08,96.25],8,3.1,.077,.021);
    dynL([-102.38,3.08,96.25],8,2.65,.09,.04);
  }
  for (const d of DLIGHTS) { const k = d.life / d.max; dynL(d.p, d.r, d.c[0] * k, d.c[1] * k, d.c[2] * k); }
  for (const a of PROJ) if (!a.stuck && a.type !== 0) {
    const g = ARROWS[a.type].glow, k = a.type===AT.SCATTER && !a.split ? .14 : .5;
    dynP(a.x,a.y,a.z,7,g[0]*k,g[1]*k,g[2]*k);
  }
  // A flame spreads its haze over a wider source than a bare lamp.
  // Keep the effective emitter width separate from its lighting range.
  for (const f of FIRES) {
    const k = Math.min(1,f.t*1.5) * (.72+.12*Math.sin(f.x+f.t*9.7)+.07*Math.sin(f.t*25+f.z));
    dynP(f.x,.52,f.z,5.5,2.1*k,.69*k,.134*k,.82);
  }
  for (const t of WORLD.tanks) if (!t.alive && t.burnT>0) {
    const k = Math.min(1,t.burnT/6) * (.87+.12*Math.sin(t.burnT*13.1+t.z));
    dynP(t.x,2.26,t.z,11,2.9*k,.98*k,.15*k,1.59);
  }
  for (const f of nearbyWorld('fires', cam[0], cam[2], 42)) if ((f.x - cam[0]) * (f.x - cam[0]) + (f.z - cam[2]) * (f.z - cam[2]) < 40 * 40) { const tt = NQU.uTime.value, fl = 0.72 + 0.18 * Math.sin(tt * 17 + f.x) * Math.sin(tt * 7.3 + f.z) + 0.1 * Math.sin(tt * 31 + f.z * 3); dynP(f.x, f.y + 0.6, f.z, 9, 2.2 * fl, 0.95 * fl, 0.25 * fl, .805); }
  for (const z of ZOMBIES) if (z.burn > 0) dynP(z.x, z.y + 1.2 * z.scale, z.z, 5, 1.55, .54, .106,.562);
  if(OBJ.cur?.type==='nest'&&(OBJ.cur.x-cam[0])**2+(OBJ.cur.z-cam[2])**2<43**2){
    const o=OBJ.cur,lit=broodOpen(o),k=.65+.13*Math.sin(3.1*o.t)+o.flash;
    for(const port of BROOD_PORTS){
      const r=1.49;
      const x=o.x+port.s*r,z=o.z+port.c*r;
      if((x-cam[0])*port.s+(z-cam[2])*port.c>2.3)continue;
      if(o.chill)dynP(x,o.base+port.y,z,3.8,.084*k,.458*k,.91*k);
      else if(lit)dynP(x,o.base+port.y,z,3.9,1.06*k,.296*k,.053*k);
      else dynP(x,o.base+.68,z,3.3,.424*k,.016*k,.109*k);
    }
  }
  if (GAME.boss && !GAME.boss.dead) dynL(GAME.boss.core, 9, 2.4, 0.4, 2.2);
  for (const p of PICKUPS) {
    const g = p.kind === 'health' ? MED_GLOW : ARROWS[p.at].glow;
    dynP(p.x, p.lightY ?? (p.floor || 0)+.31, p.z, 2.35, g[0]*.19, g[1]*.19, g[2]*.19);
  }
  for (let i = 0; i < _dynN; i++) { const e = _dynPool[i]; e.d = d2c(e.p, cam); _dyn.push(e); }
  _dyn.sort(byD);
  let n = 0;
  const lightCap = MAX_PL;
  if (GAME.state !== 'title') { const g = ARROWS[BOW.type].glow; const hl = PL[n++]; setPL(hl, [BOW.handWorld[0] || cam[0], (BOW.handWorld[1] || cam[1]) + 0.25, BOW.handWorld[2] || cam[2]], [g[0] * 0.15 + 0.12, g[1] * 0.15 + 0.1, g[2] * 0.15 + 0.18], 2.2); hl.intensity *= 0.3; }
  // lit static lights first (chosen ones, then any still fading out); a fade-out that doesn't fit is dropped
  const statCap = lightCap - DYN_MIN;
  for (const l of _statLit) {
    if (n >= statCap) { l.fw = 0; continue; }
    const c = fixtureColour(T,l);
    const pl = PL[n++]; setPL(pl, l.p, c, l.r);
    // Fixtures with a daylight setting already account for the sun in fixtureColour.
    const daylight = l.daylight==null && !l.room ? .12 : 1;
    pl.intensity *= T.pr ? l.fw*daylight : l.fw*circuitGain(l.p)*(1-(l.room?.085:.31)*inside);
    if(inside>.05 && !l.room && Math.sin(l.p[0]*3+l.p[2])>.56){
      pl.color.lerp(_emergency,inside*.89);pl.intensity+=l.fw*inside*2.3;
    }
  }
  for (const d of _dyn) { if (n >= lightCap) break; setPL(PL[n++], d.p, d.c, d.r, d.source); }
  for (; n < MAX_PL; n++) PL[n].intensity = 0;
  let count=0;
  for(const l of PL){
    const k=l.intensity;
    if(k<=0)continue;
    AIR.pos[count].set(l.position.x,l.position.y,l.position.z,l.distance);
    AIR.col[count].set(l.color.r*k,l.color.g*k,l.color.b*k,l.userData.emitterRadius2);
    count++;
  }
  AIR.count.value=count;
  updateNeonLights(cam, fdt);
}

/* ---------------- the neon lights the street (cluster.js) ----------------
   Every glowing tube, trim, awning strip and sign becomes light: the corner strips wash the walls and the wet ground
   in their colour, a sign tints the pavement under it. A long tube is cut into pieces a few metres long, each a soft
   glowing body (cluster.js: 1 / (d^2 + r^2)) as wide as its piece, held off the wall it hangs on so the light spreads
   across the bricks. Shop and room lights past the sixteen-light pool keep shining too, so a street no longer goes
   dark 55 m out. All of it fades in and out with distance: nothing pops. */
// kNeon / kSign: light per m^2 of glowing surface (the city's lamps and shop lights are far brighter than a physical tube
// would be, so the neon is scaled to sit among them); a light's reach ends where it falls under eps
const NEON_L = { src: [], grid: new Map(), cell: 16, pool: [], N: 640, near: [], kNeon: 14, kSign: 12, eps: 0.012, rMax: 18 };
const NEON_SEG = 3.5, NEON_TOP = 28;   // m of tube per light; no lights higher than this
const _nk = (i, j) => i * 73856093 ^ j * 19349663;
function neonPush(x, y, z, c, area, rad, kind, ref) {
  if (y > NEON_TOP) return;   // up a tower: lights nothing you see from the street (the facade's own glow covers it)
  // held off the facade it hangs on: a light inside or on a wall lights the wall edge-on, i.e. barely at all
  for (const b of WORLD.boxes) {
    if (x < b.x0 - 0.4 || x > b.x1 + 0.4 || z < b.z0 - 0.4 || z > b.z1 + 0.4 || y > b.y1 + 0.4 || (b.y0 !== undefined && y < b.y0 - 0.4)) continue;
    const dx0 = x - b.x0, dx1 = b.x1 - x, dz0 = z - b.z0, dz1 = b.z1 - z, m = Math.min(dx0, dx1, dz0, dz1);
    if (m === dx0) x = b.x0 - 0.7; else if (m === dx1) x = b.x1 + 0.7; else if (m === dz0) z = b.z0 - 0.7; else z = b.z1 + 0.7;
    break;
  }
  const lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; if (lum * area < 0.02) return;
  const s = { p: [x, y, z], c: [c[0] * area, c[1] * area, c[2] * area], lum: lum * area, rad, r: 16, kind, ref };
  NEON_L.src.push(s);
  const k = _nk(Math.floor(x / NEON_L.cell), Math.floor(z / NEON_L.cell)); let a = NEON_L.grid.get(k); if (!a) NEON_L.grid.set(k, a = []); a.push(s);
}
function buildNeonLights() {
  if(CLUSTERED)for(let i=0;i<NEON_L.N;i++){
    const l=new THREE.PointLight(0xffffff,0,1,1);
    l.layers.enableAll();l.castShadow=false;l.matrixAutoUpdate=false;
    scene.add(l);NEON_L.pool.push(l);
  }
  for (const e of WORLD.emit || []) {
    const m = e.m, ax = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]], L = ax.map(v => Math.hypot(v[0], v[1], v[2]));
    const o = [0, 1, 2].sort((a, b) => L[b] - L[a]), long = L[o[0]], wide = L[o[1]];
    if (long < 0.3) continue;
    const n = Math.min(24, Math.max(1, Math.round(long / NEON_SEG))), seg = long / n, d = ax[o[0]];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5, y = m[13] + d[1] * t;
      // a slab glowing on two long sides (a roof trim, a lit window) shows its light along a band, not its whole face
      neonPush(m[12] + d[0] * t, y, m[14] + d[2] * t, e.c, seg * Math.min(1, Math.max(wide, 0.15)), Math.max(0.35, Math.min(1.6, seg * 0.45)), 'neon', e.room || e.canopy ? e : null);
    }
  }
  // signs: each canvas's mean colour, once per texture
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 4; const cx = cv.getContext('2d', { willReadFrequently: true }); const mean = new Map();
  for (const q of SIGNS) {
    const s = q.s, img = s.tex.image; if (!img || !img.width || s.range) continue;
    let mc = s.radiance || mean.get(s.tex);
    if (!mc) {
      cx.clearRect(0, 0, 16, 4); cx.drawImage(img, 0, 0, 16, 4); const D = cx.getImageData(0, 0, 16, 4).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < D.length; i += 4) { const a = D[i + 3] / 255; r += (D[i] / 255) ** 2.2 * a; g += (D[i + 1] / 255) ** 2.2 * a; b += (D[i + 2] / 255) ** 2.2 * a; }
      mc = [r / 64, g / 64, b / 64]; mean.set(s.tex, mc);
    }
    const m = s.m, w = Math.hypot(m[0], m[1], m[2]), h = Math.hypot(m[4], m[5], m[6]), nz = Math.hypot(m[8], m[9], m[10]) || 1;
    const nx = m[8] / nz, ny = m[9] / nz, nzz = m[10] / nz, off = 0.6;
    const n = Math.min(4, Math.max(1, Math.round(w / 4))), ux = m[0] / w, uy = m[1] / w, uz = m[2] / w;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * w;
      neonPush(m[12] + ux * t + nx * off, m[13] + uy * t + ny * off, m[14] + uz * t + nzz * off, [mc[0] * s.col[0], mc[1] * s.col[1], mc[2] * s.col[2]], w * h / n, Math.max(0.4, Math.min(1.8, Math.min(w / n, h) * 0.5)), 'sign', q);
    }
  }
}
const byNW = (a, b) => b.pri - a.pri;
const stripGrid=new Array(4096);
function updateNeonLights(cam, fdt) {
  const T = THEME, U = SETTINGS.quality >= 3, R = U ? 90 : 60, near = NEON_L.near; near.length = 0;
  const S = NEON_L.cell, i0 = Math.floor((cam[0] - R) / S), i1 = Math.floor((cam[0] + R) / S), j0 = Math.floor((cam[2] - R) / S), j1 = Math.floor((cam[2] + R) / S);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const a = NEON_L.grid.get(_nk(i, j)); if (!a) continue;
    for (const s of a) {
      const dx = s.p[0] - cam[0], dy = s.p[1] - cam[1], dz = s.p[2] - cam[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > R + NEON_L.rMax) continue;
      let k = s.kind === 'sign' ? (s.ref.vis && (s.ref.s.seed % 1) >= 0.08 ? T.sign * NEON_L.kSign : 0) : T.neon * NEON_L.kNeon;
      if (s.ref) k *= s.kind==='sign' ? shopGain(T,s.ref.s,'spill') : shopGain(T,s.ref,'bounce');
      if (k <= 0) continue;
      s.r = Math.min(NEON_L.rMax, Math.max(2, Math.sqrt(s.lum * k / NEON_L.eps)));   // reach: where it falls under eps (a dim Look's neon reaches less far)
      // A rack or fluorescent tube cannot illuminate through the party wall
      // of the next shop. Long 18 m bounds used to saturate the cluster list
      // and make square holes in the light on the white OPEN 25H ceiling.
      if (T===THEMES.neon && s.ref?.room) s.r=Math.min(s.r,5.6);
      if (d > R + s.r) continue;
      s.k = k * Math.min(1, Math.max(0, (R + s.r - d) / 12)); s.pri = s.k * (s.c[0] + s.c[1] + s.c[2]) / Math.max(1, d * d) * s.r; near.push(s);
    }
  }
  // the shop, room and doorway lights the sixteen-light pool has no slot for (or is fading out of): the complement of its fade
  for (const l of nearbyWorld('lights', cam[0], cam[2], R)) {
    if (l.kind === 'lamp') continue;
    const w = 1 - (l.fw || 0); if (w <= 0.001) continue;
    const dx = l.p[0] - cam[0], dz = l.p[2] - cam[2], d = Math.sqrt(dx * dx + dz * dz); if (d > R) continue;
    const c = fixtureColour(T,l);
    const e = l._nq || (l._nq = { p: l.p, c: [0, 0, 0], rad: 0, r: l.r, kind: 'stat' });
    e.c[0] = c[0]; e.c[1] = c[1]; e.c[2] = c[2]; e.k = w * Math.min(1, (R - d) / 12) * PL_K * l.r *
      (T.pr ? (l.daylight==null && !l.room ? .12 : 1) : circuitGain(l.p)*(1-(l.room?.085:.31)*DREAD.inside.value)); e.pri = 1e3 / Math.max(1, d * d); near.push(e);
  }
  if (near.length > NEON_L.N) { near.sort(byNW); near.length = NEON_L.N; }
  if(!CLUSTERED){gridFill(cam,near);return}
  let n = 0;
  stripGrid.fill(null);
  for (const s of near) {
    // Some paired signs resolve to exactly the same spot on the
    // facade. Combine only their radiance after selection and fade,
    // with identical reach, shape and location in every camera.
    if(s.k<=0)continue;
    let slot=-1;
    const p=s.p;
    if(s.rad){
      slot=((p[0]*1973|0)^(p[1]*269|0)^(p[2]*421|0))&4095;
      const q=stripGrid[slot];
      if(q&&q.distance===s.r&&q.userData.src===s.rad&&
         q.position.x===p[0]&&q.position.y===p[1]&&q.position.z===p[2]){
        q.color.r+=s.c[0]*s.k;q.color.g+=s.c[1]*s.k;q.color.b+=s.c[2]*s.k;
        continue;
      }
    }
    const l = NEON_L.pool[n++];
    if(slot!==-1)stripGrid[slot]=l;
    l.position.set(p[0],p[1],p[2]);l.updateMatrix();l.matrixWorld.copy(l.matrix);
    l.color.setRGB(s.c[0]*s.k,s.c[1]*s.k,s.c[2]*s.k);
    l.intensity=1;l.distance=s.r;l.decay=1;l.userData.src=s.rad||0;
  }
  for (; n < NEON_L.N; n++) NEON_L.pool[n].intensity = 0;
}

/* ---------------- world meshes ---------------- */
const WORLD_CHUNK_SIZE = 56;
let WORLD_FAR_CHUNK = 168;   // ?farchunk=56 to try the original skyline (see addWorldChunks)
try { const v = +new URLSearchParams(location.search).get('farchunk'); if (v >= WORLD_CHUNK_SIZE && v <= 448) WORLD_FAR_CHUNK = v; } catch (e) { }
const WORLD_MESHES = [];
const WORLD_STREAM = { x: Infinity, z: Infinity, active: 0 };

// Split a city.js mesh into spatial buckets by triangle centroid. Each bucket gets its own compact vertex
// buffers and a tight bounding sphere + box, so the main camera, mirror camera and every shadow camera can
// reject whole parts of the city before issuing a draw. Lossless clean-up on the way (the picture is identical):
//  - vertices whose attributes are bit-identical are welded (the vertex shader would compute the same thing twice)
//  - triangles with two coincident corners are dropped (zero area: they never produce a fragment in any pass)
//  - a bucket with fewer than 65535 vertices gets 16-bit indices
// The bounding sphere is taken over the original triangle set, exactly as before, because streaming and the
// opaque draw order are keyed on it.
function weldVerts(geo) {
  const A = Object.values(geo.attributes), n = geo.attributes.position.count;
  let K = 0; for (const a of A) K += a.itemSize;
  const R = new Uint32Array(n * K);   // every vertex's attribute bits in one row
  for (let o = 0, a = 0; a < A.length; a++) {
    const s = A[a].itemSize, src = A[a].array, u = new Uint32Array(src.buffer, src.byteOffset, src.length);
    for (let v = 0; v < n; v++) for (let j = 0; j < s; j++) R[v * K + o + j] = u[v * s + j];
    o += s;
  }
  let cap = 1; while (cap < n * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), canon = new Int32Array(n);
  for (let v = 0; v < n; v++) {
    const r = v * K; let h = 0x811c9dc5;
    for (let j = 0; j < K; j++) h = Math.imul(h ^ R[r + j], 0x01000193);
    let k = (h >>> 0) & (cap - 1);
    for (;;) {
      const w = table[k];
      if (w < 0) { table[k] = v; canon[v] = v; break; }
      let j = 0; const q = w * K; while (j < K && R[r + j] === R[q + j]) j++;
      if (j === K) { canon[v] = w; break; }
      k = (k + 1) & (cap - 1);
    }
  }
  return canon;
}
function spatialChunks(geo, size, splitLeaves) {
  for (const k in geo.attributes) { const a = geo.attributes[k].array; if (a.BYTES_PER_ELEMENT !== 4) throw new Error('spatialChunks: 32-bit attributes only'); }
  const pos = geo.attributes.position, xyz=pos.array, src = geo.index.array, buckets = new Map(), leaf = splitLeaves && geo.attributes.nqm.array;
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i], b = src[i + 1], c = src[i + 2];
    const cx = (xyz[3*a] + xyz[3*b] + xyz[3*c]) / 3;
    const cz = (xyz[3*a+2] + xyz[3*b+2] + xyz[3*c+2]) / 3;
    // Signed 16-bit grid coordinates. Avoid a string allocation per triangle.
    // Leaves cut holes at glancing angles. Keep discard out of every
    // opaque city shader so the GPU can reject covered walls early.
    let key = (Math.floor(cx / size) << 16) | (Math.floor(cz / size) & 65535);
    const tag=leaf?leaf[2*a+1]:0;
    if(tag===14)key+=4294967296;
    // Broad, sparse surfaces share one draw per source geometry.
    // Keep the material variants (including the painted stencils) in
    // the original vertex data. Mixed triangles stay in the city.
    else if(tag>.5&&tag<9.5&&tag===leaf[2*b+1]&&tag===leaf[2*c+1]){
      if(tag>1.5&&tag<3.5)key=2**33;
      else if(tag<1.5||tag>8.5)key=2**34;
    }
    let out = buckets.get(key); if (!out) { out = []; buckets.set(key, out); }
    out.push(a, b, c);
  }
  const canon = weldVerts(geo), P = new Uint32Array(pos.array.buffer, pos.array.byteOffset, pos.array.length);
  const same = (a, b) => P[a * 3] === P[b * 3] && P[a * 3 + 1] === P[b * 3 + 1] && P[a * 3 + 2] === P[b * 3 + 2];
  const local = new Int32Array(pos.count).fill(-1), attrs = Object.entries(geo.attributes);
  const chunks = [];
  for (const [key, I] of buckets) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < I.length; i++) {
      const k = I[i]*3, x = xyz[k], y = xyz[k+1], z = xyz[k+2];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const mx=(x0+x1)*.5,my=(y0+y1)*.5,mz=(z0+z1)*.5;
    let r2 = 0;
    for (let i = 0; i < I.length; i++) {
      const k = I[i]*3, dx = xyz[k]-mx, dy = xyz[k+1]-my, dz = xyz[k+2]-mz;
      r2 = Math.max(r2, dx * dx + dy * dy + dz * dz);
    }
    // welded, non-degenerate triangles in their original order, re-indexed into a compact local vertex list
    const triAll = new Uint32Array(I.length), vertsAll = new Int32Array(I.length); let nt = 0, nv = 0;
    for (let i = 0; i < I.length; i += 3) {
      const a = canon[I[i]], b = canon[I[i + 1]], c = canon[I[i + 2]];
      if (same(a, b) || same(b, c) || same(a, c)) continue;
      if (local[a] < 0) vertsAll[local[a] = nv++] = a; triAll[nt++] = local[a];
      if (local[b] < 0) vertsAll[local[b] = nv++] = b; triAll[nt++] = local[b];
      if (local[c] < 0) vertsAll[local[c] = nv++] = c; triAll[nt++] = local[c];
    }
    const verts = vertsAll.subarray(0, nv), tri = triAll.subarray(0, nt);
    for (const v of verts) local[v] = -1;
    if (!nt) continue;
    const attributes = {};
    for (const [name, attr] of attrs) {
      const s = attr.itemSize, from = attr.array, to = new from.constructor(verts.length * s);
      for (let j = 0; j < verts.length; j++) for (let q = 0, o = verts[j] * s; q < s; q++) to[j * s + q] = from[o + q];
      attributes[name]={array:to,itemSize:s,normalized:attr.normalized};
    }
    const index=nv<65535 ? new Uint16Array(tri) : tri.slice();
    chunks.push({attributes,index,key,bounds:[x0,y0,z0,x1,y1,z1],radius:Math.sqrt(r2)});
  }
  return chunks;
}
function unpackWorldCell({attributes,index,key,bounds,radius}){
  const g=new THREE.BufferGeometry();
  for(const [name,a] of Object.entries(attributes))
    g.setAttribute(name,new THREE.BufferAttribute(a.array,a.itemSize,a.normalized));
  g.setIndex(new THREE.BufferAttribute(index,1));
  g.boundingBox=new THREE.Box3(new THREE.Vector3().fromArray(bounds),new THREE.Vector3().fromArray(bounds,3));
  g.boundingSphere=new THREE.Sphere(g.boundingBox.getCenter(new THREE.Vector3()),radius);
  g.userData.cullBox=g.boundingBox;
  g.userData.pavers=key===2**33;
  g.userData.facade=key===2**34;
  g.userData.leaves=!g.userData.facade&&!g.userData.pavers&&key>2147483647;
  g.userData.chunkX=key>>16; g.userData.chunkZ=(key<<16)>>16;
  return g;
}
function worldCellSize(name){
  return name==='props'?36:name==='far'?WORLD_FAR_CHUNK:WORLD_CHUNK_SIZE;
}
// Keep this function and the two numerical kernels independent of Three.
// The worker owns its compact outputs and transfers them without another copy.
function packWorldJob({data}){
  const cells=spatialChunks(...data), buffers=[];
  for(const c of cells){
    buffers.push(c.index.buffer);
    for(const a of Object.values(c.attributes))buffers.push(a.array.buffer);
  }
  self.postMessage(cells,buffers);
}
// One queue per group. Keep the originals on the main thread until we
// have compact buffers, so even a partial failure loses no triangles.
// Restrict concurrent copies to desktop-class memory and core counts.
async function prepareWorldCells(meshes){
  const result=new Map();
  if(typeof Worker!=='function'||navigator.hardwareConcurrency<6||navigator.deviceMemory<8)return result;
  let worker,url,timer;
  try{
    const code=[weldVerts,spatialChunks,packWorldJob].map(fn=>fn.toString()).join('\n')+'\nself.onmessage=packWorldJob;';
    url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    worker=new Worker(url);
    const packets=[];
    for(const [name,g] of Object.entries(meshes)){
      if(!g?.index||!g.attributes.position)continue;
      const attributes={};
      for(const [key,{array,count,itemSize,normalized}] of Object.entries(g.attributes))
        attributes[key]={array,count,itemSize,normalized};
      const packet={attributes,index:{array:g.index.array}};
      packets.push({g,job:[packet,worldCellSize(name),name!=='garden'&&name!=='forest']});
    }
    if(packets.length)await new Promise(resolve=>{
      let j=0;
      worker.onmessage=({data})=>{
        if(!Array.isArray(data))return resolve();
        result.set(packets[j++].g,data);
        if(j===packets.length)resolve();
      };
      worker.onerror=e=>{e.preventDefault();resolve()};
      worker.onmessageerror=()=>resolve();
      timer=setTimeout(resolve,4100);
      for(const {job} of packets)worker.postMessage(job);
    });
  }catch{ /* The same kernel runs on the main thread for any missing groups. */ }
  finally{
    clearTimeout(timer); worker?.terminate();
    if(url)URL.revokeObjectURL(url);
  }
  return result;
}
// The same lossless clean-up for a geometry that stays whole (the car models): bit-identical vertices welded, zero-area
// triangles dropped, 16-bit indices when they fit. carParts gives every triangle its own corners so material ids never blend
// across an edge; where two corners are identical in every attribute they interpolate identically, so one vertex serves both.
function weldGeometry(geo) {
  const canon = weldVerts(geo), pos = geo.attributes.position, n = pos.count, src = geo.index ? geo.index.array : null, nt = src ? src.length / 3 : n / 3;
  const P = new Uint32Array(pos.array.buffer, pos.array.byteOffset, pos.array.length);
  const same = (a, b) => P[a * 3] === P[b * 3] && P[a * 3 + 1] === P[b * 3 + 1] && P[a * 3 + 2] === P[b * 3 + 2];
  const local = new Int32Array(n).fill(-1), verts = new Int32Array(n), tri = new Uint32Array(nt * 3); let nv = 0, k = 0;
  for (let t = 0; t < nt; t++) {
    const a = canon[src ? src[t * 3] : t * 3], b = canon[src ? src[t * 3 + 1] : t * 3 + 1], c = canon[src ? src[t * 3 + 2] : t * 3 + 2];
    if (same(a, b) || same(b, c) || same(a, c)) continue;
    if (local[a] < 0) verts[local[a] = nv++] = a; tri[k++] = local[a];
    if (local[b] < 0) verts[local[b] = nv++] = b; tri[k++] = local[b];
    if (local[c] < 0) verts[local[c] = nv++] = c; tri[k++] = local[c];
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const s = attr.itemSize, from = attr.array, to = new from.constructor(nv * s);
    for (let j = 0; j < nv; j++) for (let q = 0, o = verts[j] * s; q < s; q++) to[j * s + q] = from[o + q];
    out.setAttribute(name, new THREE.BufferAttribute(to, s, attr.normalized));
  }
  out.setIndex(new THREE.BufferAttribute(nv < 65535 ? new Uint16Array(tri.subarray(0, k)) : tri.slice(0, k), 1));
  return out;
}
// Frustum test for anything that carries a bounding box (world chunks): the sphere test first, as three.js does,
// then the box. A tall city block's sphere is mostly empty air; its box is not. Only ever rejects a chunk none of
// whose triangles is inside the frustum, so nothing that was drawn can go missing.
const _cullBoxW = new THREE.Box3();
{
  const F = THREE.Frustum.prototype, sphereTest = F.intersectsObject;
  // A long ground cell can touch both side planes at opposite ends
  // while missing their common edge by an entire block. Form additional
  // half spaces along those edges. Both weights are positive, so every
  // point inside the original six planes is inside these as well.
  const setProjection=F.setFromProjectionMatrix;
  const identity=new THREE.Matrix4();
  F.setFromProjectionMatrix=function(m,system,rev){
    setProjection.call(this,m,system,rev);
    const edges=this.cityEdges??=new Float64Array(120);
    const p=this.planes;
    let n=0;
    for(let i=0;i<5;i++){
      const a=p[i],u=a.normal;
      for(let j=i+1;j<6;j++){
        const b=p[j],v=b.normal;
        if((i^1)===j)continue;
        for(let k=0;k<2;k++){
          const s=k?u.z:u.x,t=k?v.z:v.x;
          if(s*t>=-1e-9)continue;
          const A=Math.abs(t),B=Math.abs(s);
          edges[n++]=A*u.x+B*v.x;
          edges[n++]=A*u.y+B*v.y;
          edges[n++]=A*u.z+B*v.z;
          // Allow another metre for wind-driven cloth and foliage.
          edges[n++]=A*a.constant+B*b.constant+A+B;
        }
      }
    }
    this.edgeN=n;
    return this;
  };
  for(const key of ['set','copy']){
    const assign=F[key];
    F[key]=function(...args){
      this.edgeN=0;
      return assign.apply(this,args);
    };
  }
  function outsideCorner(f,b){
    const e=f.cityEdges,l=b.min,h=b.max;
    for(let i=0;i<f.edgeN;i+=4){
      const x=e[i],y=e[i+1],z=e[i+2];
      if(x*(x<0?l.x:h.x)+y*(y<0?l.y:h.y)+z*(z<0?l.z:h.z)+e[i+3]<-.021)return true;
    }
    return false;
  }
  F.intersectsObject = function (object) {
    // A registered static chunk sits at the identity: test its world-space bounds directly.
    if (object.userData.nqFast !== undefined) {
      const g = object.geometry, c = g.userData.cullBox;
      if (g.boundingSphere !== null && c) return this.intersectsSphere(g.boundingSphere) && this.intersectsBox(c) && !outsideCorner(this, c);
    }
    if (!sphereTest.call(this, object)) return false;
    const b = object.geometry && object.geometry.userData.cullBox;
    if(!b)return true;
    const box=object.matrixWorld.equals(identity)?b:_cullBoxW.copy(b).applyMatrix4(object.matrixWorld);
    return this.intersectsBox(box)&&!outsideCorner(this,box);
  };
}

// The full-height skyline is integrated into the diffuse sky field.
// Keep local, hard-edged shadows for bridge decks, shop entrances,
// platforms and the first storeys of walls. These share their source
// vertices with the actual street geometry and never enter a colour pass.
const STREET_CAST={layer:7,meshes:[],triangles:0,material:null};
function shadowStreetShell(mesh){
  const source=mesh.geometry,positions=source.attributes.position,indices=source.index.array;
  const P=positions.array,maxY=12.426,used=new Map(),V=[],I=[];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const y0=Math.min(P[a+1],P[b+1],P[c+1]),y1=Math.max(P[a+1],P[b+1],P[c+1]);
    if(y1<.19||y0>maxY)continue;
    const w=Math.max(P[a],P[b],P[c])-Math.min(P[a],P[b],P[c]);
    const d=Math.max(P[a+2],P[b+2],P[c+2])-Math.min(P[a+2],P[b+2],P[c+2]);
    const h=Math.min(maxY,y1)-y0;
    if(w*d+(w+d)*h<.034)continue;
    for(let k=i;k<i+3;k++){
      const j=indices[k]*3;
      if(!used.has(j)){
        used.set(j,V.length/3);
        V.push(P[j],Math.min(P[j+1],maxY),P[j+2]);
      }
      I.push(used.get(j));
    }
  }
  if(!I.length)return;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));
  g.setIndex(I);g.computeBoundingSphere();
  g.computeBoundingBox();g.userData.cullBox=g.boundingBox;
  const S=STREET_CAST;
  if(!S.material)S.material=new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide});
  const proxy=new THREE.Mesh(g,S.material);
  proxy.name='occluder-'+mesh.name;proxy.layers.set(S.layer);
  proxy.castShadow=true;proxy.matrixAutoUpdate=false;
  scene.add(proxy);S.meshes.push(proxy);S.triangles+=I.length/3;
}
// The same opaque shells hide much of the detailed city from both the
// main view and the wet-street mirror. Fill depth before either shades
// hidden facades. The coarse index prefix is present at every street LOD.
// Reuse the actual buffers, winding and vertex motion, including cloth.
// These children follow the source chunk out of view and cast no shadows.
const streetDepthMaterial=new THREE.MeshBasicNodeMaterial({colorWrite:false,fog:false});
streetDepthMaterial.positionNode=MAT.static.positionNode;
function fillStreetDepth(mesh,props=false){
  const count=props?mesh.geometry.index.count:mesh.userData.coarseCount;
  if(!count||(mesh.material!==MAT.static&&mesh.material!==MAT.pavers&&mesh.material!==MAT.wall))return;
  const src=mesh.geometry,g=new THREE.BufferGeometry();
  for(const key of ['position','nqm','normal'])g.setAttribute(key,src.getAttribute(key));
  g.setIndex(src.index);g.setDrawRange(0,count);
  g.boundingSphere=src.boundingSphere;g.boundingBox=src.boundingBox;
  g.userData.cullBox=src.userData.cullBox;
  const fill=new THREE.Mesh(g,streetDepthMaterial);
  fill.name='fill-'+mesh.name;fill.renderOrder=-10;fill.matrixAutoUpdate=false;
  // World-space vertices, no per-chunk uniforms. The parent supplies
  // visibility only. The mirror keeps its own set of view bindings.
  fill.receiveShadow=true;fill.nqView=streetDepthMaterial;
  mesh.add(fill);
  if(props)mesh.nqLocalDepth=fill;
}
function addWorldChunks(geo, castShadow, receiveShadow, name, packed) {
  if(!geo)return;
  // Keep tower shells against the horizon. Dense ground details disappear
  // beyond the rain haze, with a whole chunk radius of overlap for streaming.
  const streamRadius = name === 'far' ? 900 : name === 'near' ? 420 :
    name === 'forest' ? 240 : name === 'garden' ? 175 : 150;
  // The coarser skyline saves draw calls. Its triangles
  // reach the depth test in a different order, and where skyline faces overlap that moves a few distant pixels (0.03% of
  // the Sakura Gardens view). Use ?farchunk=56 to compare the previous grouping.
  const park=name==='garden'||name==='forest';
  const chunks=geo.index && geo.attributes.position
    ? (packed.get(geo)||spatialChunks(geo,worldCellSize(name),!park)).map(unpackWorldCell)
    : [geo];
  packed.delete(geo);
  // Chunks own compact copies. Keep the source count for build statistics,
  // not a second copy of every triangle in the city.
  if(chunks[0]!==geo){
    if(geo.index)geo.index.array=null;
    for (const k of Object.keys(geo.attributes))geo.deleteAttribute(k);
  }
  for (let i = 0; i < chunks.length; i++) {
    const g=chunks[i],{leaves,pavers,facade}=g.userData;
    const mesh=new THREE.Mesh(g,park||leaves?MAT.park:pavers?MAT.pavers:facade?MAT.wall:MAT.static);
    // As with the streamed instances, all positions are already in
    // world space. A material override must still get its own bindings.
    if(receiveShadow)mesh.nqView=mesh.material;
    if(name==='near')prepareStreetRange(mesh);
    // Opaque skyline last, after nearby geometry has populated the depth buffer.
    if (name === 'far') mesh.renderOrder = 1;
    mesh.name = name + '-' + i; mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
    if(name==='near'){
      shadowStreetShell(mesh);
      fillStreetDepth(mesh);
    }else if(name==='props')fillStreetDepth(mesh,true);
    mesh.userData.streamRadius = streamRadius;
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = true; scene.add(mesh); WORLD_MESHES.push(mesh);
    // Keep garden chunks mutable for prLayout() geometry hashing and prApply() material/uv1 swaps.
    if (name !== 'garden') fastDrawRegister(mesh);
  }
}

/* ---------------- sakura flower cards ----------------
   The canopies are thousands of small alpha-tested cards, each painted with a little bunch of five-petal flowers
   (a canvas atlas of nine variants drawn at load), lit by the world shader with the blossom's own soft glow and
   swaying with the foliage wind. Shadows come out flower-shaped too (three.js alpha-tests the shadow pass). */
function blossomAtlas(){
  const S=1536,H=256,canvas=document.createElement('canvas');
  canvas.width=canvas.height=S;
  const c=canvas.getContext('2d'),random=mulberry(68931),r=(a,b)=>a+(b-a)*random();
  c.scale(2,2);
  const point=(p,a,d)=>[p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d];
  const tint=(v,m)=>'rgb('+v.map(t=>Math.max(0,Math.min(255,t*m|0))).join(',')+')';
  c.lineCap='round';c.lineJoin='round';
  function line(a,b,w,col,curl=0){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...a);
    c.quadraticCurveTo(.47*a[0]+.53*b[0]+curl,.53*a[1]+.47*b[1]-curl*.7,...b);
    c.stroke();
  }
  function oval(x,y,a,b,rot,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,rot,0,TAU);c.fill();
  }
  // Tender emergent spring cherry leaves tucked beneath select flower clusters
  function youngLeaf(p,a,size){
    c.save();c.translate(...p);c.rotate(a);c.scale(size,size);
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(.28,-.26,.72,-.22,1.08,0);
    c.bezierCurveTo(.72,.22,.28,.26,0,0);
    const g=c.createLinearGradient(0,0,1.08,0);
    g.addColorStop(0,'#4f6628');g.addColorStop(.55,'#76923c');g.addColorStop(1,'#9b6b46');
    c.fillStyle=g;c.fill();
    line([.05,0],[.95,0],.035,'rgba(225,240,170,.42)');
    c.restore();
  }
  // A cluster starts just above the bud scales on last year's wood.
  function flower({p,a,size,slant,brightness,pale,bud}){
    c.save();c.translate(...p);c.rotate(a);c.scale(size,size);
    if(bud){
      oval(0,-.21,.217,.356,.02,'#793337');
      oval(.01,-.29,.191,.327,-.08,'#c05975');
      oval(.067,-.348,.108,.261,.2,'#f7a2be');
      oval(.116,-.466,.048,.082,.2,'#ffede7');
      c.restore();return;
    }
    c.scale(1,slant);
    const spin=r(0,TAU),warm=pale<.184?[254,186,206]:pale<.495?[255,224,232]:[255,240,247];
    // Petal plates overlap in a shallow bowl. The base is coloured by
    // anthocyanin and the outer part catches the sky through a thin rim.
    for(let j=0;j<5;j++){
      const angle=spin+TAU*j/5+r(-.082,.082);
      c.save();c.rotate(angle);c.scale(r(.876,1.074),r(.83,1.111));
      const key=brightness*(.958+.12*Math.cos(angle+a+.4)+r(-.058,.062));
      c.beginPath();c.moveTo(0,.011);
      c.bezierCurveTo(.216,-.244,.374,-.497,.674,-.432);
      c.bezierCurveTo(.891,-.385,1.127,-.22,.987,-.066);
      c.lineTo(.887,.018);c.lineTo(.993,.082);
      c.bezierCurveTo(1.078,.171,.986,.381,.774,.419);
      c.bezierCurveTo(.467,.507,.331,.227,0,.011);
      const tone=c.createRadialGradient(0,-.023,.02,.146,.057,.94);
      tone.addColorStop(0,tint([132,34,58],key));
      tone.addColorStop(.25,tint([240,126,162],key));
      tone.addColorStop(.54,tint(warm,key*.975));
      tone.addColorStop(.88,tint(warm,key*1.11));
      tone.addColorStop(1,tint([255,246,250],key*.94));
      c.fillStyle=tone;c.fill();
      c.strokeStyle='rgba(116,44,54,.36)';c.lineWidth=.012;c.stroke();
      // Fold and branching veins follow the arc, tapering into the tip.
      for(let k=-2;k<=2;k++){
        const v=k*r(.10,.145);
        line([.14,v*.24],[.85,v],k===0?.022:.013,'rgba(175,42,92,.145)',v*.38);
      }
      line([.30,.105],[.89,.052],.036,'rgba(255,248,236,.34)',.048);
      c.restore();
    }
    oval(0,0,.155,.141,0,'#9b3a3e');
    for(let j=0;j<14;j++){
      const angle=spin+TAU*j/14+r(-.14,.14);
      const d=r(.23,.415),u=Math.cos(angle),w=Math.sin(angle);
      line([u*.05,w*.05],[u*d,w*d],.019,'rgba(255,226,198,.84)',r(-.024,.024));
      oval(u*d,w*d,.038,.026,angle,'#ffd478');
    }
    oval(.01,0,.074,.075,0,'#ecd096');
    c.restore();
  }
  for(let k=0;k<9;k++){
    c.save();c.translate((k%3)*H,Math.floor(k/3)*H);
    const arch=r(-9,9),edge=r(-2,1),trunk=[128,246],crotch=[r(101,156),r(97,146)];
    line(trunk,crotch,9.2,'#4d3028',arch);
    line([128+edge,246],crotch,2.9,'#936050',arch);
    const flowers=[],spin=r(0,TAU);
    for(let j=0;j<4;j++){
      const angle=spin+j*TAU/4+r(-.326,.326);
      const end=point([128+(k%2?21:-20),128+(k%3?27:-32)],angle,r(27,53));
      line(crotch,end,4.7,'#653a30',-3);
      if(j%2===0)youngLeaf(end,angle+r(-.65,.65),r(18,27));
      for(let n=0;n<6;n++){
        const a=spin+j+n*2.405+r(-.39,.39),size=r(16.9,29.2);
        const p=point(end,a,n===0?0:r(16,37));
        const bound=Math.max(Math.abs(p[0]-128),Math.abs(p[1]-128));
        const bud=bound+size*1.19>116||random()<.121;
        line(end,p,2.95,bud?'#b46c5d':'#923c37',3);
        flowers.push({p,a:a+1.57,size,brightness:r(.836,1.126),slant:r(.512,1.031),pale:random(),bud});
      }
    }
    flowers.sort((a,b)=>a.brightness-b.brightness);
    for(const f of flowers)flower(f);
    c.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  tex.minFilter=THREE.LinearMipmapLinearFilter;return tex;
}
function canopyMaterial(atlas) {
  const mat = nqMaterial('static'); mat.map = atlas; gpuCutout(mat, 0.42); mat.alphaToCoverage = true; mat.side = THREE.DoubleSide;
  mat.defines.NQ_CARDS = 1; mat.needsUpdate = true;
  return mat;
}
function buildBlossoms() {
  const B = WORLD.blossoms, N = B.length / 12; if (!N) return;
  const mat = canopyMaterial(blossomAtlas());
  const cells = new Map(), CELL = 64;
  for (let i = 0; i < N; i++) { const k = Math.floor(B[i * 12] / CELL) + ',' + Math.floor(B[i * 12 + 2] / CELL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  const t = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3();
  for (const list of cells.values()) {
    const m = list.length, P = new Float32Array(m * 12), Nn = new Float32Array(m * 12), UV = new Float32Array(m * 8), C = new Float32Array(m * 12), Q = new Float32Array(m * 8), I = new Uint32Array(m * 6);
    list.forEach((ci, j) => {
      // The base of every atlas stem sits at (128,246) in its own 256
      // pixel square. The two bottom corners straddle the branch centre.
      const o=ci*12,h=B[o+6];
      b.set(B[o+3],B[o+4],B[o+5]);
      up.set(0,1,0);if(Math.abs(b.y)>.96)up.set(0,0,1);
      t.crossVectors(b,up).normalize();
      const angle=B[o]*12.9898+B[o+2]*78.233+ci*1.433;
      t.applyAxisAngle(b,Math.sin(angle)*1.351);
      n.crossVectors(t,b);
      const v=(B[o+11]+ci*7)%9,u0=v%3,v0=Math.floor(v/3);
      for(let k=0;k<4;k++){
        const side=(k===0||k===3)?-1:1,len=k<2?0:1,q=j*4+k;
        const span=h*side*(len?0.64496:0.46704);
        const roll=span*len*Math.sin(angle*3.87)*0.357;
        const tip=h*len*(1+side*0.084*Math.sin(angle));
        P[q*3]=B[o]+t.x*span+b.x*tip+n.x*roll;
        P[q*3+1]=B[o+1]+t.y*span+b.y*tip+n.y*roll;
        P[q*3+2]=B[o+2]+t.z*span+b.z*tip+n.z*roll;
        const nx=n.x+t.x*side*.227,nz=n.z+t.z*side*.227,ny=n.y+t.y*side*.227+0.436;
        const norm=1/Math.hypot(nx,ny,nz);
        Nn[q*3]=nx*norm;Nn[q*3+1]=ny*norm;Nn[q*3+2]=nz*norm;
        UV[q*2]=(u0+.5+side*.48)/3;
        UV[q*2+1]=(v0+(len?.98:10/256))/3;
        const light=len?1.08:.672;
        C[q*3]=Math.min(1,B[o+7]*light);C[q*3+1]=Math.min(1,B[o+8]*light);
        C[q*3+2]=Math.min(1,B[o+9]*light);
        // y carries the wind weight. Lake foliage uses the positive material slot.
        Q[q*2]=B[o+10]*.55*light;Q[q*2+1]=-len;
      }
      I.set([j * 4, j * 4 + 1, j * 4 + 2, j * 4, j * 4 + 2, j * 4 + 3], j * 6);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('nqm', new THREE.BufferAttribute(Q, 2));
    geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'blossoms'; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = true; mesh.userData.streamRadius = 300;
    scene.add(mesh); WORLD_MESHES.push(mesh); fastDrawRegister(mesh);
  }
}

/* ---------------- Meshy wrecked cars ----------------
   Two downloaded models (sedan, van), geometry only, one instanced draw each, split into parts by carParts(). Every
   car gets its own paint colour through instanceColor (paint only); glass, tyres, chrome and lamps keep their own. */
/* Meshy cars arrive as one grey shell (simplified offline by tools/qem.cpp, which keeps panels flat). carParts() gives it
   crease-aware normals and splits it per triangle into parts by where they sit on the car: tyres, hubs,
   glass, bumpers, lamps, dark trim and paint. Every triangle gets its own vertices so material ids never blend across
   an edge (blended ids were the jagged bright seam along the sills). Paint is material 25, the aged-wreck paint; its
   nqm.x carries a baked wear mask (wheel arches, sills) that the shader turns into rust. Units: metres, model frame. */
const CAR_LAYOUT = {
  sedan: { wx: [-1.54, 1.21], wy: 0.38, wr: 0.37, glass: [-1.02, 1.68, 1.03, 1.43], top: 1.47,
    bumpF: [-2.12, 0.2, 0.56], bumpR: [2.08, 0.2, 0.53], chrome: true,
    head: [-2.1, 0.56, 0.86, 0.42], tail: [2.12, 0.55, 0.85, 0.42] },
  van: { wx: [-1.69, 1.62], wy: 0.4, wr: 0.4, glass: [-2.62, -0.78, 1.28, 2.25], top: 9,
    bumpF: [-2.42, 0.2, 0.72], bumpR: [2.48, 0.2, 0.6], chrome: false,
    head: [-2.38, 0.74, 1.05, 0.45], tail: [2.55, 0.65, 1.5, 0.82] },
};
function carParts(src, kind) {
  const L = CAR_LAYOUT[kind], idx = src.index.array, P = src.attributes.position.array, nv = P.length / 3, nt = idx.length / 3;
  // per-vertex face lists (CSR), then crease-aware normals below: a corner averages only the faces around its vertex
  // that bend less than ~38 degrees from its own face, so panels shade smooth and their edges stay crisp
  const deg = new Uint32Array(nv + 1);
  for (let t = 0; t < nt * 3; t++) deg[idx[t] + 1]++;
  for (let i = 0; i < nv; i++) deg[i + 1] += deg[i];
  const vfl = new Uint32Array(nt * 3), fill = deg.slice(0, nv);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) vfl[fill[idx[t * 3 + k]]++] = t;
  const FN = new Float32Array(nt * 3);   // area-weighted face normals
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    FN[t * 3] = uy * vz - uz * vy; FN[t * 3 + 1] = uz * vx - ux * vz; FN[t * 3 + 2] = ux * vy - uy * vx;
  }
  const CREASE = Math.cos(38 * Math.PI / 180);
  const cornerN = (t, v, out) => {
    const fl = Math.hypot(FN[t * 3], FN[t * 3 + 1], FN[t * 3 + 2]) || 1, fx = FN[t * 3] / fl, fy = FN[t * 3 + 1] / fl, fz = FN[t * 3 + 2] / fl;
    let x = 0, y = 0, z = 0;
    for (let j = deg[v]; j < deg[v + 1]; j++) { const u = vfl[j] * 3, l = Math.hypot(FN[u], FN[u + 1], FN[u + 2]) || 1;
      if ((FN[u] * fx + FN[u + 1] * fy + FN[u + 2] * fz) / l >= CREASE) { x += FN[u]; y += FN[u + 1]; z += FN[u + 2]; } }
    const l = Math.hypot(x, y, z) || 1; out[0] = x / l; out[1] = y / l; out[2] = z / l;
  };
  let hw = 0; for (let i = 0; i < nv; i++) hw = Math.max(hw, Math.abs(P[i * 3 + 2]));
  const wheelD = (x, y) => Math.min(Math.hypot(x - L.wx[0], y - L.wy), Math.hypot(x - L.wx[1], y - L.wy));
  // part table: [r, g, b, material id]
  const PAINT = [1, 1, 1, 25], TYRE = [0.035, 0.035, 0.037, 15], HUB = [0.3, 0.3, 0.29, 4], GLASS = [0.24, 0.29, 0.32, 10],
    CHROME = [0.48, 0.47, 0.45, 4], TRIM = [0.055, 0.055, 0.06, 15], HEAD = [0.75, 0.72, 0.62, 10], TAIL = [0.6, 0.05, 0.035, 10], RACK = [0.12, 0.12, 0.13, 4];
  const part = (cx, cy, cz, fx, fy, fz) => {
    const az = Math.abs(cz), d = wheelD(cx, cy);
    if (d < L.wr * 1.03 && cy < L.wy + L.wr) return (d < L.wr * 0.56 && az > hw - 0.3 && Math.abs(fz) > 0.45) ? HUB : TYRE;
    if (cy > L.top) return RACK;
    const G = L.glass; if (cx > G[0] && cx < G[1] && cy > G[2] && cy < G[3] && fy < 0.9) return GLASS;
    const H = L.head; if (cx < H[0] && cy > H[1] && cy < H[2] && az > H[3] && fx < -0.3) return HEAD;
    const T = L.tail; if (cx > T[0] && cy > T[1] && cy < T[2] && az > T[3] && fx > 0.3) return TAIL;
    const bF = L.bumpF, bR = L.bumpR;
    if ((cx < bF[0] && cy > bF[1] && cy < bF[2]) || (cx > bR[0] && cy > bR[1] && cy < bR[2])) return L.chrome ? CHROME : TRIM;
    if (cy < 0.3 || (fy < -0.6 && cy < 0.9)) return TRIM;   // rockers and the undertray facing the road
    return PAINT;
  };
  const cn = [0, 0, 0], n3 = nt * 3, oP = new Float32Array(n3 * 3), oN = new Float32Array(n3 * 3), oC = new Float32Array(n3 * 3), oQ = new Float32Array(n3 * 2);
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    const q = part((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, fx, fy, fz);
    for (let k = 0; k < 3; k++) {
      const v = idx[t * 3 + k] * 3, o = t * 3 + k;
      oP[o * 3] = P[v]; oP[o * 3 + 1] = P[v + 1]; oP[o * 3 + 2] = P[v + 2]; cornerN(t, idx[t * 3 + k], cn); oN[o * 3] = cn[0]; oN[o * 3 + 1] = cn[1]; oN[o * 3 + 2] = cn[2];
      oC[o * 3] = q[0]; oC[o * 3 + 1] = q[1]; oC[o * 3 + 2] = q[2]; oQ[o * 2 + 1] = q[3];
      if (q === PAINT) {   // wear: rust gathers around the wheel arches and along the sills
        const arch = Math.max(0, Math.min(1, (L.wr + 0.32 - wheelD(P[v], P[v + 1])) / 0.28)), sill = Math.max(0, Math.min(1, (0.62 - P[v + 1]) / 0.3));
        oQ[o * 2] = Math.max(arch, sill * 0.8);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(oP, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(oN, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(oC, 3)); geo.setAttribute('nqm', new THREE.BufferAttribute(oQ, 2));
  return geo;
}
async function loadMeshyCars() {
  const spots = WORLD.carSpots || []; if (!spots.length) return;
  const loader = new GLBLoader(), geos = {};
  // both models download at once; geos is filled in a fixed order afterwards so the batch's layout never depends on which landed first
  // Only two checkpoint wrecks become cruisers. Keep the original carSpots
  // for collision, navigation, ambient occlusion and the rest of the fleet.
  const originals = spots.filter(s => {
    if (isCheckpoint(s)) return !placeStreetAsset('police', s.x, s.z, s.ry);
    const kind = transitVehicle(s);
    return !kind || !placeTransit(kind, s.x, s.z, s.ry + Math.PI);
  });
  const kinds = ['sedan', 'van'].filter(kind => originals.some(s => s.kind === kind));
  const built = await Promise.all(kinds.map(async (kind) => {
    try {
      const gltf = await loader.loadAsync('models/car_' + kind + '.glb?v=' + (MODEL_VER['car_' + kind] || '0'));
      let src = null; gltf.scene.traverse(o => { if (!src && o.isMesh) src = o.geometry; });
      const geo = dressWreck(weldGeometry(carParts(src, kind)),kind); geo.rotateY(-Math.PI / 2); geo.computeBoundingSphere();   // modelled along +x (front at -x); the game's cars run along z
      return geo;
    } catch (err) { console.warn('car load failed', kind, err); return null; }
  }));
  kinds.forEach((kind, i) => { if (built[i]) geos[kind] = built[i]; });
  const list = originals.filter(s => geos[s.kind]); if (!list.length) return;
  // The 23 wrecks were one instanced draw per model whose bounding sphere spanned the whole city, so every pass (the world,
  // the mirror, each shadow map) drew all of them, about a million triangles, wherever the camera looked. In one BatchedMesh
  // three culls them car by car for every camera, and the lot is one program with a per-car paint colour.
  let nv = 0, ni = 0; for (const g of Object.values(geos)) { nv += g.attributes.position.count; ni += g.index.count; }
  const batch = new THREE.BatchedMesh(list.length, nv, ni, nqMaterial('static')), gid = {};
  batch.material.defines.NQ_CAR = 1;
  for (const [kind, g] of Object.entries(geos)) gid[kind] = batch.addGeometry(g);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const s of list) {
    const id = batch.addInstance(gid[s.kind]);
    q.setFromEuler(e.set(s.roll || 0, s.ry, (s.roll || 0) * 0.6, 'YXZ'));
    m.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3(1, 1, 1)); batch.setMatrixAt(id, m);
    batch.setColorAt(id, c.setRGB(s.paint[0], s.paint[1], s.paint[2]));
  }
  batch.computeBoundingSphere();
  batch.userData.wrecks=list;
  batch.name = 'meshy-cars'; batch.castShadow = true; batch.receiveShadow = true; batch.userData.streamRadius = 1e5; batch.matrixAutoUpdate = false;
  scene.add(batch); WORLD_MESHES.push(batch);
  updateWorldStreaming([PLAYER.x, PLAYER.y, PLAYER.z], true); REFL_CACHE.valid = false;
}

/* ---------------- Meshy trees ----------------
   The plain (non-blossom) trees: the suburbs' yards, the dark woods along its edges and round the refinery fence
   (WORLD.treeSpots, placed by props.js propTreeSpot: x, z, height, yaw, tint). One folded-leaf tree
   (models/tree.glb from tools/photoreal/deciduous.cjs: bark, veins and wind weights) in one BatchedMesh,
   culled tree by tree, each a shade lighter or darker. */
// Reuse the original vertex attributes and material. Indices are keyed by
// the GLB content hash so replacing an asset automatically falls back to full detail.
const sceneryBatches = [];
function sceneryBatch(geo, mat, spots, version, range) {
  const level = SCENERY_LOD[version];
  const batch = new THREE.BatchedMesh(spots.length, geo.attributes.position.count * (level ? 2 : 1),
    geo.index.count + (level ? level[0] : 0), mat);
  const gid = batch.addGeometry(geo);
  if (level) {
    const [count, encoded] = level, index = new Uint32Array(count);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 4, Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
    const coarse = new THREE.BufferGeometry();
    for (const [k, attr] of Object.entries(geo.attributes)) coarse.setAttribute(k, attr);
    coarse.setIndex(new THREE.BufferAttribute(index, 1));
    batch.nqSource = geo;
    sceneryBatches.push({batch, spots, gid, far:batch.addGeometry(coarse), range, state:new Uint8Array(spots.length)});
  }
  return {batch,gid};
}
// A 12 m streaming step is long enough to walk past a low hedge before
// its individual leaves appear. Check the hedge row every ~1.4 m, staggering
// neighbours slightly so a whole sightline cannot change in the same frame.
const hedgeStream={x:Infinity,z:Infinity};
function updateSceneryLODs(x,z,hedgeOnly=false) {
  hedgeStream.x=x;hedgeStream.z=z;
  const quality=SETTINGS.quality,ultra=quality>=3;
  for (const {batch,spots,gid,far,range,state} of sceneryBatches) {
    const hedge=batch.name==='meshy-hedge',tree=batch.name==='meshy-trees';
    if(hedgeOnly&&!hedge)continue;
    const band=hedge?2:7;
    const base=range+(hedge?(ultra?14:quality===1?-7:0):tree&&ultra?41:0);
    for (let i=0; i<spots.length; i++) {
      const s=spots[i],d2=(s.x-x)**2+(s.z-z)**2;
      const offset=hedge?((i*7%13)-6)*.18:0;
      const reach=base+(state[i]?-band:band)+offset;
      const next=(!ultra||tree||hedge)&&d2>reach*reach?1:0;
      if (next !== state[i]) { batch.setGeometryIdAt(i,next ? far : gid); state[i]=next; }
    }
  }
}
async function loadMeshyTrees() {
  const spots = (WORLD.treeSpots || []).filter(s => !s.lakeMaple); if (!spots.length) return;
  try {
    const gltf = await new GLBLoader().loadAsync('models/tree.glb?v=' + (typeof TREE_VER === 'string' ? TREE_VER : '0'));
    let srcMesh = null; gltf.scene.traverse(o => { if (!srcMesh && o.isMesh) srcMesh = o; });
    if (!srcMesh || !srcMesh.geometry.attributes.position) throw new Error('missing geometry');
    gltf.scene.updateMatrixWorld(true);
    const geo = srcMesh.geometry.clone(); geo.applyMatrix4(srcMesh.matrixWorld);
    if (!geo.index) { const n0 = geo.attributes.position.count, ix = new Uint32Array(n0); for (let i = 0; i < n0; i++) ix[i] = i; geo.setIndex(new THREE.BufferAttribute(ix, 1)); }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const pos = geo.attributes.position, n = pos.count, ca = geo.attributes.color;
    // Red marks leaf surfaces. Green is the sky visibility of each spray.
    // Blue marks the flexible length from the stalk to the leaf tip.
    const avenue=gltf.parser.json.asset.generator==='Neon Quiver / Deciduous';
    const nqm = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1);
    for (let i=0;i<n;i++) {
      nqm[i*2]=ca?ca.getX(i):1;
      nqm[i*2+1]=26;
      if(avenue&&ca){
        nqm[i*2+1]=26.08+.234*ca.getZ(i);
        const light=ca.getY(i);
        col[i*3]=col[i*3+1]=col[i*3+2]=light;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('nqm', new THREE.BufferAttribute(nqm, 2));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'nqm'].includes(k)) geo.deleteAttribute(k);
    // stand the model on its trunk base at the origin, 1 unit tall: the per-tree height is the scale
    geo.computeBoundingBox(); const bb = geo.boundingBox, H = Math.max(1e-3, bb.max.y - bb.min.y); let cx = 0, cz = 0, cn = 0;
    for (let i = 0; i < n; i++) if (pos.getY(i) < bb.min.y + H * 0.05) { cx += pos.getX(i); cz += pos.getZ(i); cn++; }
    cx = cn ? cx / cn : (bb.min.x + bb.max.x) / 2; cz = cn ? cz / cn : (bb.min.z + bb.max.z) / 2;
    geo.translate(-cx, -bb.min.y, -cz); geo.scale(1 / H, 1 / H, 1 / H); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const sm = srcMesh.material || {}, tex = sm.map || null, mat = nqMaterial('static');
    if (tex) { mat.map = tex; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
    if (sm.normalMap) { mat.normalMap = sm.normalMap; mat.normalScale.set(1, 1); }
    mat.defines.NQ_TREE = 1; mat.needsUpdate = true;
    const {batch,gid} = sceneryBatch(geo,mat,spots,TREE_VER,54);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (const s of spots) {
      const id = batch.addInstance(gid);
      m.compose(new THREE.Vector3(s.x, -0.04, s.z), q.setFromAxisAngle(Y, s.ry), new THREE.Vector3(s.h, s.h, s.h)); batch.setMatrixAt(id, m);
      batch.setColorAt(id, c.setRGB(s.tint, s.tint, s.tint));
    }
    batch.computeBoundingSphere();
    batch.nqFixedBatch = true; batch.name = 'meshy-trees'; batch.castShadow = true; batch.receiveShadow = true; batch.userData.streamRadius = 1e5; batch.matrixAutoUpdate = false;
    scene.add(batch); WORLD_MESHES.push(batch);
    updateWorldStreaming([PLAYER.x, PLAYER.y, PLAYER.z], true); REFL_CACHE.valid = false;
  } catch (e) { console.warn('tree load failed', e); }
}

/* ---------------- Garden props: bushes, hedges, stone lanterns ---------------
   WORLD.propSpots (props.js propSpot: kind, x, z, yaw, height h, hedge length len, tint), one textured model per kind
   (tools/photoreal/privet.cjs or tools/meshy_prop.py: colour and normal maps, COLOR_0.r the mask) and one BatchedMesh per
   model, culled spot by spot. Bushes shade like the trees' leaves (mat 26, NQ_TREE: the mask marks the foliage over the
   stems), each a shade lighter or darker; lanterns are mat 27, the mask lighting their paper fire boxes. */
const PROP_MAT = { kasuga: 27, yukimi: 27, onigawara: 27, komainu: 27, tsukubai: 27 };
async function loadMeshyProps() {
  const spots = WORLD.propSpots || [], have = typeof PROP_MODELS !== 'undefined' ? PROP_MODELS : [];
  const kinds = [...new Set(spots.map(s => s.kind))].filter(k => have.includes(k)); if (!kinds.length) return;
  const loader = new GLBLoader();
  await Promise.all(kinds.map(async (kind) => {
    try {
      const gltf = await loader.loadAsync('models/prop_' + kind + '.glb?v=' + (MODEL_VER['prop_' + kind] || '0'));
      let srcMesh = null; gltf.scene.traverse(o => { if (!srcMesh && o.isMesh) srcMesh = o; });
      if (!srcMesh || !srcMesh.geometry.attributes.position) throw new Error('missing geometry');
      gltf.scene.updateMatrixWorld(true);
      const geo = srcMesh.geometry.clone(); geo.applyMatrix4(srcMesh.matrixWorld);
      if (!geo.index) { const n0 = geo.attributes.position.count, ix = new Uint32Array(n0); for (let i = 0; i < n0; i++) ix[i] = i; geo.setIndex(new THREE.BufferAttribute(ix, 1)); }
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const pos = geo.attributes.position, n = pos.count, ca = geo.attributes.color, mid = PROP_MAT[kind] || 26;
      const nqm = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1);
      const hedge=gltf.parser.json.asset.generator==='Neon Quiver / Privet'&&ca;
      for (let i = 0; i < n; i++) {
        nqm[i * 2] = ca ? ca.getX(i) : (mid === 26 ? 1 : 0);
        nqm[i * 2 + 1] = hedge ? 26.08+.234*ca.getZ(i) : mid;
        if(hedge)col[i*3]=col[i*3+1]=col[i*3+2]=ca.getY(i);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('nqm', new THREE.BufferAttribute(nqm, 2));
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'nqm'].includes(k)) geo.deleteAttribute(k);
      geo.computeBoundingBox(); let bb = geo.boundingBox;
      if (mid === 26 && bb.max.z - bb.min.z > (bb.max.x - bb.min.x) * 1.15) { geo.rotateY(Math.PI / 2); geo.computeBoundingBox(); bb = geo.boundingBox; }   // a hedge's length runs along local x
      // stand it on its base at the origin, 1 unit tall: the spot's height is the scale
      const H = Math.max(1e-3, bb.max.y - bb.min.y); let cx = 0, cz = 0, cn = 0;
      for (let i = 0; i < n; i++) if (pos.getY(i) < bb.min.y + H * 0.05) { cx += pos.getX(i); cz += pos.getZ(i); cn++; }
      cx = cn ? cx / cn : (bb.min.x + bb.max.x) / 2; cz = cn ? cz / cn : (bb.min.z + bb.max.z) / 2;
      if (mid === 26) { cx = (bb.min.x + bb.max.x) / 2; cz = (bb.min.z + bb.max.z) / 2; }   // a bush's stems can sit off centre
      geo.translate(-cx, -bb.min.y, -cz); geo.scale(1 / H, 1 / H, 1 / H); geo.computeBoundingBox(); geo.computeBoundingSphere();
      const xLen = Math.max(1e-3, geo.boundingBox.max.x - geo.boundingBox.min.x);
      const sm = srcMesh.material || {}, tex = sm.map || null, mat = nqMaterial('static');
      if (tex) { mat.map = tex; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
      if (sm.normalMap) { mat.normalMap = sm.normalMap; mat.normalScale.set(1, 1); }
      if(hedge)mat.side=THREE.DoubleSide;
      if (mid === 26) mat.defines.NQ_TREE = 1;
      else mat.defines.NQ_STONE = 1;
      mat.needsUpdate = true;
      const list = spots.filter(s => s.kind === kind);
      const {batch,gid} = sceneryBatch(geo,mat,list,MODEL_VER['prop_' + kind],hedge ? 20 : mid === 26 ? 39 : 48);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
      for (const s of list) {
        const id = batch.addInstance(gid);
        const yaw=hedge?s.ry+.057*(pHash(s.x,s.z,88)-.5):s.ry;
        const depth=hedge?s.h*(.86+.113*pHash(s.x,s.z,89)):s.h;
        const tone=hedge?.233*(pHash(s.x,s.z,90)-.5):0;
        m.compose(new THREE.Vector3(s.x,(s.y||0)-.02,s.z),q.setFromAxisAngle(Y,yaw),
          new THREE.Vector3(s.len?s.len/xLen:s.h,s.h,depth));
        batch.setMatrixAt(id,m);
        batch.setColorAt(id,c.setRGB(s.tint*(1+tone),s.tint,s.tint*(1-tone)));
      }
      batch.computeBoundingSphere();
      batch.nqFixedBatch = true; batch.name = 'meshy-' + kind; batch.castShadow = true; batch.receiveShadow = true; batch.userData.streamRadius = 1e5; batch.matrixAutoUpdate = false;
      scene.add(batch); WORLD_MESHES.push(batch);
    } catch (e) { console.warn('prop load failed', kind, e); }
  }));
  updateWorldStreaming([PLAYER.x, PLAYER.y, PLAYER.z], true); REFL_CACHE.valid = false;
}

function updateWorldStreaming(cam, force = false) {
  const x = cam[0], z = cam[2];
  if (!force && WORLD_STREAM.quality === SETTINGS.quality && (x - WORLD_STREAM.x) ** 2 + (z - WORLD_STREAM.z) ** 2 < 12 * 12) {
    if((x-hedgeStream.x)**2+(z-hedgeStream.z)**2>=1.96)updateSceneryLODs(x,z,true);
    return;
  }
  WORLD_STREAM.quality = SETTINGS.quality; updateSceneryLODs(x,z);
  WORLD_STREAM.x = x; WORLD_STREAM.z = z; let active = 0;
  for (const m of WORLD_MESHES) {
    if(m.userData.wrecks){
      const list=m.userData.wrecks;
      for(let j=0;j<list.length;j++){
        const v=list[j];
        m.setVisibleAt(j,SETTINGS.quality>=3||(v.x-x)**2+(v.z-z)**2<165*165);
      }
    }
    if(m.userData.coarseCount!==undefined){
      const b=m.geometry.boundingBox;
      const d2=Math.max(0,b.min.x-x,x-b.max.x)**2+Math.max(0,b.min.z-z,z-b.max.z)**2;
      const cut=SETTINGS.quality===1?92:141;
      m.userData.coarse=SETTINGS.quality<3&&d2>(cut+(m.userData.coarse?-9:9))**2;
      const count=m.userData.coarse?m.userData.coarseCount:m.geometry.index.count;
      m.geometry.setDrawRange(0,count);
      // Detail-only chunks have no distant silhouette. Skip the empty draw
      // until the ordinary stream check brings back the full index range.
      if(!count){m.visible=false;continue;}
    }
    const s = m.geometry.boundingSphere; if (!s) { m.visible = true; active++; continue; } const r = detailRange(m, m.userData.streamRadius);
    const d2 = (s.center.x - x) ** 2 + (s.center.z - z) ** 2;
    m.visible = d2 <= (r + s.radius) ** 2;
    if(m.visible&&m.nqLocalDepth){
      // Up close, the fronts of dense racks and furniture hide a
      // substantial part of the pavement. Skip this extra draw when
      // the whole block is distant, even if its colour pass is live.
      const b=m.geometry.boundingBox;
      const dx=Math.max(0,b.min.x-x,x-b.max.x),dz=Math.max(0,b.min.z-z,z-b.max.z);
      m.nqLocalDepth.visible=dx*dx+dz*dz<30*30;
    }
    if (m.visible) active++;
  }
  streamDressing(x,z);
  WORLD_STREAM.active = active;
  const sr = 260;
  for (const q of SIGNS) { const e = q.s.m, r = q.s.range || sr; q.vis = (e[12] - x) ** 2 + (e[14] - z) ** 2 < r * r; }
  SIGNS_DIRTY = true;
  REFL_CACHE.valid = false;   // newly resident geometry must appear in the next mirror refresh
}

async function buildWorld3(sky,packed) {
  R3.packed=packed.size;
  const t0 = performance.now();
  addWorldChunks(WORLD.meshProps, true, true, 'props', packed);
  addWorldChunks(WORLD.mesh, false, true, 'near', packed);
  await bootStep('Assembling the districts',.378,.55);
  addWorldChunks(WORLD.meshFar, false, true, 'far', packed);
  addWorldChunks(WORLD.meshGarden, true, true, 'garden', packed);
  addWorldChunks(WORLD.meshForest, false, true, 'forest', packed);
  addWorldChunks(WORLD.meshSub, true, true, 'suburbs', packed);
  buildProjection();
  if (!WORLD.labGround) installDressing();
  installSakuraWater();
  prepareStalls(COMMERCE);
  buildCommerceBatches();
  buildBlossoms();
  buildLakeFoliage();
  if (window.DBG_OCC) console.log('world chunks ms', (performance.now() - t0).toFixed(0));
  await bootStep('Lighting streets and interiors',.407,.85);
  buildSigns(); buildDecalPool(); buildImprints(); buildFootShade(); buildCaseLamps(); buildLights(); buildNeonLights(); buildVolumes();
  buildOcclusion(await sky); buildGlass();
  updateWorldStreaming([PLAYER.x, PLAYER.y, PLAYER.z], true);
}

/* ---------------- shopfront glass: see-through, fresnel-bright at grazing angles, rain-beaded and grimy low down ---------------- */
function buildGlass() {
  if (!WORLD.glass.length) return;
  // Keep a whole pane in its cell even where it straddles a chunk edge.
  // Vertex order is stable so fracture updates only touch a short index range.
  const cells=new Map(),size=WORLD_CHUNK_SIZE;
  for(const q of WORLD.glass){
    const x=Math.floor(q.m[12]/size),z=Math.floor(q.m[14]/size);
    const key=(x<<16)|(z&65535);
    if(!cells.has(key))cells.set(key,{g:new Geo(),bays:[],x,z});
    const {g,bays}=cells.get(key);
    if(!q.pane)g.box(q.m,q.c,q.inside?1:0,0);
    else{
      const b=GLASS_BAYS[q.pane-1];
      glassIndices(g,b);
      bays.push(b);
    }
  }
  const mat = glassMaterialGPU();
  let seq=0;
  for(const {g,bays,x,z} of cells.values()){
    const geometry=g.build();
    geometry.computeBoundingBox();
    geometry.userData.cullBox=geometry.boundingBox;
    geometry.userData.chunkX=x;geometry.userData.chunkZ=z;
    if(bays.length){
      // The WebGPU backend widens Uint16 indices at first upload. Start
      // with the final array so indexContacts retains the live indices.
      if(!(geometry.index.array instanceof Uint32Array))
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(geometry.index.array),1));
      geometry.index.setUsage(THREE.DynamicDrawUsage);
      for(const b of bays){b.range.index=geometry.index;syncGlass(b,false)}
    }
    const m = new THREE.Mesh(geometry, mat); m.name = 'glass-' + seq++; m.matrixAutoUpdate = false; m.renderOrder = 3; m.frustumCulled = true; m.userData.streamRadius = 185;
    scene.add(m); WORLD_MESHES.push(m);
  }
}

/* ---------------- baked occlusion: sky visibility of every half-metre of street ----------------
   The city's collision boxes become a top-down height map. For each open cell we march 16 jittered directions
   and keep the steepest skyline, so alleys, wall bases, corners and the ground under props darken.
   Calculate while the city is being assembled. Only the height grid crosses the worker boundary. */
async function prepareSkyline() {
  const C = 0.5, X0 = WORLD_BOUNDS.x0 - 14, Z0 = WORLD_BOUNDS.z0 - 14;
  const W = Math.ceil((WORLD_BOUNDS.x1 + 14 - X0) / C), H = Math.ceil((WORLD_BOUNDS.z1 + 14 - Z0) / C);
  const hgt = new Float32Array(W * H);
  for (const b of WORLD.boxes) {
    if (b.y1 < 0.35 || b.overhead) continue;
    const i0 = Math.max(0, Math.ceil((b.x0 - X0) / C - 0.5)), i1 = Math.min(W - 1, Math.floor((b.x1 - X0) / C - 0.5));
    const j0 = Math.max(0, Math.ceil((b.z0 - Z0) / C - 0.5)), j1 = Math.min(H - 1, Math.floor((b.z1 - Z0) / C - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i; if (b.y1 > hgt[k]) hgt[k] = b.y1; }
  }
  const px=await streetSkyWorker(W,H,C,hgt) || streetSky(W,H,C,hgt);
  return {px,W,H,C,X0,Z0};
}

// Keep the original map on this thread for restricted browsers and worker
// failures. A delayed worker must never hold the title screen indefinitely.
async function streetSkyWorker(W,H,C,hgt) {
  if (typeof Worker!=='function') return null;
  let url,worker,timer;
  try {
    const source=streetSky.toString()+'\nself.onmessage=({data})=>{const px=streetSky(...data);self.postMessage(px,[px.buffer])}';
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    worker=new Worker(url);
    return await new Promise(resolve=>{
      worker.onmessage=({data})=>resolve(data instanceof Uint8Array && data.length===W*H ? data : null);
      worker.onerror=e=>{e.preventDefault();resolve(null);};
      worker.onmessageerror=()=>resolve(null);
      timer=setTimeout(()=>resolve(null),12000);
      worker.postMessage([W,H,C,hgt]);
    });
  } catch { return null; }
  finally {
    clearTimeout(timer);
    worker?.terminate();
    if(url)URL.revokeObjectURL(url);
  }
}

// Self-contained: the identical function is also used without a worker.
function streetSky(W,H,C,hgt) {
  const D = [1, 2, 3, 4.5, 6.5, 9, 13, 18, 25, 34, 46, 62];   // march distances, in cells
  const ND = 16, occ = new Float32Array(W * H).fill(-1);
  // One thousand possible jitter angles. Build their integer step offsets
  // once. The empty border lets a ray continue out of town without wrapping.
  const count=D.length, margin=D[count-1], stride=W+margin*2;
  const grid=new Float32Array(stride*(H+2*margin));
  for(let j=0;j<H;j++)grid.set(hgt.subarray(j*W,j*W+W),(margin+j)*stride+margin);
  const offset=new Int32Array(1000*ND*count);
  for(let r=0;r<1000;r++)for(let a=0;a<ND;a++){
    const angle=(a+r/1000)*Math.PI*2/ND, dx=Math.cos(angle),dz=Math.sin(angle);
    for(let d=0;d<count;d++)offset[(r*ND+a)*count+d]=Math.round(dx*D[d])+Math.round(dz*D[d])*stride;
  }
  for (let j=0;j<H;j++) for (let i=0;i<W;i++) {
    const k=j*W+i;
    if(hgt[k]>0)continue;
    const at=(j+margin)*stride+i+margin, jit=((i*73856093 ^ j*19349663)>>>0)%1000;
    let blocked=0,ray=jit*ND*count;
    for(let a=0;a<ND;a++) {
      let s=0;
      for(let d=0;d<count;d++){
        const h=grid[at+offset[ray++]];
        if(h>0)s=Math.max(s,(h-.2)/(D[d]*C));
      }
      blocked+=s*s/(1+s*s);
    }
    occ[k]=1-blocked/ND;
  }
  // spread open-cell values into the solid cells, so filtering at a wall's foot never blends in a rooftop
  for (let pass = 0; pass < 4; pass++) {
    const src = occ.slice();
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i; if (src[k] >= 0) continue;
      let s = 0, n = 0; for (const o of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) if (src[k + o] >= 0) { s += src[k + o]; n++; }
      if (n) occ[k] = s / n;
    }
  }
  for (let k = 0; k < W * H; k++) if (occ[k] < 0) occ[k] = 1;
  const tmp = new Float32Array(W * H);
  for (let pass = 0; pass < 2; pass++) {          // separable 5-tap box blur, twice: smooths the jitter into soft gradients
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let d = -2; d <= 2; d++) { const x = i + d; if (x >= 0 && x < W) { s += occ[j * W + x]; n++; } } tmp[j * W + i] = s / n; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let d = -2; d <= 2; d++) { const z = j + d; if (z >= 0 && z < H) { s += tmp[z * W + i]; n++; } } occ[j * W + i] = s / n; }
  }
  const px = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) px[k] = Math.round(Math.min(1, occ[k]) * 255);
  return px;
}

function buildOcclusion({px,W,H,C,X0,Z0}) {
  const tmp=new Float32Array(W*H);
  // Sky and roof in RG, ground contact and a broader shelter field in BA.
  // Derive from footprints rather than roof heights: no soot pools below a
  // skybridge and no contact shadow above a parked vehicle.
  const layers=2+(ROOM_LIGHT.plots.length ? ROOM_LIGHT.layers+STREET_LIGHT.layers+PUBLIC_LIGHT.layers+STALL_LIGHT.layers+COURT_LIGHT.layers+2 : 0);
  const packed=new Uint8Array(W*H*layers*4); // litter, bounced colour and charted interiors
  function touch(x0,z0,x1,z1,h,r=0){
    const d=2.8+r,loX=Math.max(0,Math.floor((x0-d-X0)/C)),hiX=Math.min(W-1,Math.ceil((x1+d-X0)/C));
    const loZ=Math.max(0,Math.floor((z0-d-Z0)/C)),hiZ=Math.min(H-1,Math.ceil((z1+d-Z0)/C));
    const power=Math.min(1,.44+h*.39),shelter=Math.min(1,h*.21);
    for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
      const x=X0+(i+.5)*C,z=Z0+(j+.5)*C,dx=Math.max(0,x0-x,x-x1),dz=Math.max(0,z0-z,z-z1);
      const distance=Math.max(0,Math.sqrt(dx*dx+dz*dz)-r);
      if(distance>2.8)continue;
      const k=(j*W+i)*4,shade=Math.max(0,1-distance/1.18);
      packed[k+2]=Math.max(packed[k+2],Math.round(255*power*shade*shade));
      packed[k+3]=Math.max(packed[k+3],Math.round(255*shelter*(1-distance/2.8)**1.7));
    }
  }
  for(const b of WORLD.boxes){
    if(b.y0>.32||b.y1<.21||b.y1<=b.y0)continue;
    touch(b.x0,b.z0,b.x1,b.z1,b.y1);
  }
  for(const c of WORLD.circles)if(c.h>.23&&(c.y0||0)<=.32)touch(c.x,c.z,c.x,c.z,c.h,c.r);
  const tex = new THREE.DataArrayTexture(packed,W,H,layers);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  // Each lighting job completes before the first frame. Authoring tools
  // inspect the decoded field directly, so retain its bytes in capture mode.
  if(!window.__NQ_CAPTURE&&!window.probeTools)tex.onUpdate=releaseStaticPixels;
  ROOM_LIGHT.job=roomLighting(tex);
  STREET_LIGHT.job=streetLighting(tex);
  PUBLIC_LIGHT.job=publicLighting(tex);
  STALL_LIGHT.job=stallLighting(tex);
  COURT_LIGHT.job=publicLighting(tex,COURT_LIGHT);
  SKY_VOLUME.job=loadSkyVolume(tex,layers-2);
  REFLECT.job=loadReflectionField(tex,layers-1);
  NQU.uOcc.value = tex; NQU.uOccB.value.set(X0, Z0, 1 / (W * C), 1 / (H * C));
  const inn = new Uint8Array(W * H);
  for (const q of weatherRoofs()) {
    const i0 = Math.max(0, Math.ceil((q.x0 - X0) / C - 0.5)), i1 = Math.min(W - 1, Math.floor((q.x1 - X0) / C - 0.5));
    const j0 = Math.max(0, Math.ceil((q.z0 - Z0) / C - 0.5)), j1 = Math.min(H - 1, Math.floor((q.z1 - Z0) / C - 0.5));
    // Store roof elevation at 10 cm precision. Overlapping canopies take
    // the higher roof and leave exposed decks at the top in the rain.
    const roof=Math.min(255, Math.ceil(q.y1*10));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) inn[j * W + i] = Math.max(inn[j * W + i],roof);
  }
  const tin = new THREE.DataTexture(inn, W, H, THREE.RedFormat, THREE.UnsignedByteType); tin.magFilter = tin.minFilter = THREE.NearestFilter; tin.needsUpdate = true;
  NQU.uIndoor.value = tin;
  // fallen litter (gpu.js nqLitter): petals pile up under the blossom cards (red), leaves under the plain trees out to their
  // drip line (green). Blurred into drifts that thin out past the canopy edge.
  const pet = new Float32Array(W * H), leaf = new Float32Array(W * H), Bl = WORLD.blossoms;
  for (let k = 0; k < Bl.length; k += 12) {
    const i = Math.round((Bl[k] - X0) / C - 0.5), j = Math.round((Bl[k + 2] - Z0) / C - 0.5);
    if (i >= 0 && i < W && j >= 0 && j < H) pet[j * W + i] += 1;
  }
  for (const t of WORLD.treeSpots) {
    const R = 0.42 * t.h, ci = (t.x - X0) / C - 0.5, cj = (t.z - Z0) / C - 0.5, rc = R / C;
    for (let j = Math.max(0, Math.floor(cj - rc)); j <= Math.min(H - 1, Math.ceil(cj + rc)); j++)
      for (let i = Math.max(0, Math.floor(ci - rc)); i <= Math.min(W - 1, Math.ceil(ci + rc)); i++) {
        const d2 = ((i - ci) ** 2 + (j - cj) ** 2) / (rc * rc); if (d2 < 1) leaf[j * W + i] = Math.max(leaf[j * W + i], 1 - d2);
      }
  }
  const blur = (a, r, passes) => {
    for (let pass = 0; pass < passes; pass++) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let d = -r; d <= r; d++) { const x = i + d; if (x >= 0 && x < W) s += a[j * W + x]; } tmp[j * W + i] = s / (2 * r + 1); }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let d = -r; d <= r; d++) { const z = j + d; if (z >= 0 && z < H) s += tmp[z * W + i]; } a[j * W + i] = s / (2 * r + 1); }
    }
  };
  blur(pet, 2, 3); blur(leaf, 1, 1);
  let pmax = 0; for (let k = 0; k < W * H; k++) if (pet[k] > pmax) pmax = pet[k];
  // Static indirect light. Splat a broad, low-frequency footprint for each local
  // fixture. Store warm/cool irradiance in the unused channels of the litter map.
  // Contact masks are computed from objects touching the ground only.
  const warm = new Float32Array(W*H), cool = new Float32Array(W*H);
  const contact = new Float32Array(W*H);
  function stamp(x,z,hx,hz,angle,feather,shade,r,b) {
    const c=Math.cos(angle), s=Math.sin(angle), extent=Math.hypot(hx,hz)+feather;
    const ix=Math.max(0,Math.floor((x-X0-extent)/C)), iz=Math.max(0,Math.floor((z-Z0-extent)/C));
    const ex=Math.min(W,Math.ceil((x-X0+extent)/C)), ez=Math.min(H,Math.ceil((z-Z0+extent)/C));
    for(let j=iz;j<ez;j++)for(let i=ix;i<ex;i++){
      const dx=X0+(i+.5)*C-x, dz=Z0+(j+.5)*C-z;
      const u=Math.max(0,Math.abs(c*dx-s*dz)-hx), v=Math.max(0,Math.abs(s*dx+c*dz)-hz);
      const w=Math.max(0,1-(u*u+v*v)/(feather*feather))**3,k=j*W+i;
      if(shade)contact[k]=Math.max(contact[k],w*shade);
      else { warm[k]+=w*r; cool[k]+=w*b; }
    }
  }
  for(const l of WORLD.lights){
    if(!l.c || l.p[1]>15)continue;
    const k = (l.shop ? .33 : .55) / (1 + l.p[1] * .12);
    stamp(l.p[0],l.p[2],0,0,0,Math.min(14,l.r*.87),0,k*l.c[0],k*l.c[2]);
  }
  for(const b of WORLD.boxes){
    const dx=b.x1-b.x0,dz=b.z1-b.z0;
    if(b.y0>.35 || b.y1<.6 || dx*dz>130)continue;
    stamp((b.x0+b.x1)/2,(b.z0+b.z1)/2,dx*.45,dz*.45,0,1.05,.74,0,0);
  }
  for(const contact of DRESS.contacts)stamp(...contact);
  for(const t of WORLD.carSpots)stamp(t.x,t.z,.94,t.kind==='van'?2.26:1.94,t.ry,1.12,.95,0,0);
  for(const o of WORLD.circles)if(o.h>.6&&o.r<2)stamp(o.x,o.z,0,0,0,o.r+1,.88,0,0);
  const lpx = packed.subarray(W * H * 4);
  for (let k = 0; k < W * H; k++) {
    lpx[k * 4] = Math.round(Math.min(1, pmax > 0 ? pet[k] / (0.3 * pmax) : 0) * 255);
    lpx[k * 4 + 2] = Math.round(255 * Math.min(1,warm[k]));
    lpx[k * 4 + 3] = Math.round(255 * Math.min(1,cool[k]));
    px[k] = Math.round(px[k] * (1 - contact[k]));
    lpx[k * 4 + 1] = Math.round(Math.min(1, leaf[k] * 1.1) * 255);
  }
  for(let i=0;i<px.length;i++){packed[i*4]=px[i];packed[i*4+1]=inn[i]}
  tex.needsUpdate=true;
}

/* ---------------- environment: one cube capture per district, swapped as you walk ----------------
   scene.environment is set once and never swapped: WebGPURenderer rebuilds every object's render state, in every pass,
   when the scene's environment texture changes (well over a second on a fast desktop). Each district's capture is
   convolved once into its own PMREM target and copied into the one the scene points at when you walk in.
   Captures always draw through the same camera into the same cube target, so the renderer reuses its per-object
   state, and a new district renders one face per frame (PMREM on the seventh) while the old map stays up. */
let pmrem = null;
const ENV = { pm: {}, live: null, cur: null, want: null, job: null, vis: true, refl: 0 };   // pm: district id -> PMREM target of the current Look
const capRT = new THREE.CubeRenderTarget(128, { type: THREE.HalfFloatType });
const cubeCam = new THREE.CubeCamera(0.5, 1200, capRT); scene.add(cubeCam);
const faceCam = new THREE.PerspectiveCamera(90, 1, 0.5, 1200); faceCam.matrixAutoUpdate = false; faceCam.matrixWorldAutoUpdate = false;
// Hide what must not be baked into the cube (particles, rain, zombies, instanced batches) for one face render.
function envHide(on) {
  if (on) { ENV.vis = partPoints.visible; partPoints.visible = false; rainLines.visible = false; snowPts.visible = false; motesPts.visible = false; ENV.refl = NQU.uReflOn.value; NQU.uReflOn.value = 0; }
  else { partPoints.visible = ENV.vis; rainLines.visible = true; snowPts.visible = true; motesPts.visible = true; NQU.uReflOn.value = ENV.refl; }
  if(CONTACTS.mesh)CONTACTS.mesh.visible=!on&&CONTACTS.mesh.count>0;
  if(footShade)footShade.visible=!on&&footShade.count>0;
  for(const z of ZRIG.live)if(z.rig){
    const r=z.rig;
    if(on){r.envVisible=r.mesh.visible;r.mesh.visible=false}
    else r.mesh.visible=r.envVisible;
  }
  // Restore the exact state, including zero-area stand-ins for the jaw and
  // armour. Dropping these here forced a full graph build on the first hit.
  for (const b of BATCHES[0].values()) if (b.im) {
    if (on) { b.envVisible=b.im.visible; b.im.visible=false; }
    else b.im.visible=b.envVisible;
  }
}
function envFace(face) {   // one cube face, as CubeCamera.update renders it, through the shared face camera
  // no env map in its own capture: envK 0 drops the env term exactly as a null scene.environment would, without the rebuild
  const prevT = renderer.getRenderTarget(), ek = NQU.uEnvK.value; NQU.uEnvK.value = 0;
  if (cubeCam.coordinateSystem !== renderer.coordinateSystem) { cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem(); }
  cubeCam.updateMatrixWorld(true);
  const c = cubeCam.children[face]; faceCam.coordinateSystem = c.coordinateSystem;
  faceCam.matrixWorld.copy(c.matrixWorld); faceCam.matrixWorldInverse.copy(c.matrixWorldInverse); faceCam.projectionMatrix.copy(c.projectionMatrix); faceCam.projectionMatrixInverse.copy(c.projectionMatrixInverse);
  envHide(true); if (face === 0) renderer.shadowMap.needsUpdate = true;
  const gm = capRT.texture.generateMipmaps; if (face < 5) capRT.texture.generateMipmaps = false;   // mips build on the last face
  // autoClear is off. A previous district's depth would otherwise reject the
  // walls of a more distant room and stamp the old image into every new probe.
  renderer.setRenderTarget(capRT, face);
  renderer.clear(true, true, false);
  renderer.render(scene, faceCam);
  envHide(false); capRT.texture.generateMipmaps = gm; renderer.setRenderTarget(prevT); NQU.uEnvK.value = ek;
}
function envFinish(id) {
  ENV.pm[id] = pmrem.fromCubemap(capRT.texture, ENV.pm[id] || null);
}
function envShow(id) { if (ENV.cur === id) return; renderer.copyTextureToTexture(ENV.pm[id].texture, ENV.live.texture); ENV.cur = id; }
function updateEnv(cam) {
  if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
  if (ENV_DIRTY) { for (const k in ENV.pm) ENV.pm[k].dispose(); ENV.pm = {}; ENV.cur = null; ENV.job = null; ENV_DIRTY = false; }   // new Look: every capture is stale
  const d = districtAt(cam[0], cam[2]);
  if (ENV.pm[d.id]) { ENV.job = null; envShow(d.id); return; }
  if (!ENV.job || ENV.job.id !== d.id) { ENV.job = { id: d.id, face: 0 }; cubeCam.position.set(d.env[0], d.env[1], d.env[2]); }
  if (!ENV.live) {
    // Bind the permanent reflection target BEFORE visiting the city. Otherwise
    // every surface in the first six faces compiles a second program without
    // an environment map, one that is never used again after the title.
    // The PMREM generator needs an allocated cube, even in the dry traversal.
    const prev=renderer.getRenderTarget();
    renderer.setRenderTarget(capRT,0); renderer.clear(true,true,false);
    renderer.setRenderTarget(prev);
    ENV.live=pmrem.fromCubemap(capRT.texture);
    scene.environment=ENV.live.texture;
    if(canPrimeWorld())primeWorld(false);
    // Three creates the first set of shadow uniforms while building
    // the first lit surface. Let the smaller pavement shader carry
    // that one-off layout. The remaining cube and street programs
    // can then share the same linked GLSL. Only change the dry run.
    const start=R3.prime==='cube'&&NQ_BACKEND==='webgl2'?WORLD_MESHES.find(m=>m.material===MAT.pavers):null;
    if(start){
      const {visible,frustumCulled,renderOrder}=start;
      start.frustumCulled=false;start.visible=true;start.renderOrder=-20;
      try{envFace(0)}finally{Object.assign(start,{visible,frustumCulled,renderOrder})}
    }else envFace(0);
    for (let f=1;f<6;f++) envFace(f);
    ENV.job.face=6;
  }
  if (ENV.job.face < 6) { envFace(ENV.job.face++); return; }
  envFinish(d.id); ENV.job = null; ENV.cur = null; envShow(d.id);
}

// One camera-facing sheet per distant supply lamp. The narrow core
// disperses into the rain and fades away vertically. The view transform
// follows a world-space vertical line even when the camera is banked.
const PICKUP_LAMPS=96;
let caseLamps;
function buildCaseLamps() {
  const mat = basicGPU({transparent:true,depthWrite:false,...ADD});
  const site = attribute('supplySite','vec4'), glow = attribute('supplyGlow','vec4');
  mat.vertexNode = Fn(()=>{
    const y = uv().y.sub(.085).mul(site.w);
    const mv = cameraViewMatrix.mul(vec4(site.xyz.add(vec3(0,y,0)),1));
    return cameraProjectionMatrix.mul(vec4(mv.x.add(uv().x.sub(.5).mul(glow.w)),mv.yzw));
  })();
  mat.outputNode = Fn(()=>{
    const y=uv().y.sub(.085), x=uv().x.sub(.5).mul(2);
    const fall=smoothstep(.07,.915,y).oneMinus().mul(smoothstep(-.018,.002,y));
    const rise=max(y,0), r=x.div(rise.mul(.49).add(.081));
    const core=exp(r.mul(r).mul(-2)).mul(.94).add(exp(x.mul(x).mul(-8)).mul(.135));
    const bloom=exp(x.mul(x).mul(-7).sub(y.mul(y).mul(860)));
    const intensity=core.mul(fall).div(rise.mul(4).add(1)).add(bloom.mul(.69));
    return vec4(varying(glow.rgb).mul(intensity),0);
  })();
  const geo=new THREE.InstancedBufferGeometry(),plane=new THREE.PlaneGeometry(1,1);
  geo.index=plane.index;
  for (const k of ['position','uv']) geo.setAttribute(k,plane.attributes[k]);
  for (const k of ['supplySite','supplyGlow'])
    geo.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(4*(PICKUP_LAMPS+WORLD.supplies.length)),4).setUsage(THREE.DynamicDrawUsage));
  const mesh=caseLamps=new THREE.Mesh(geo,mat);
  mesh.name='case-lamps'; mesh.renderOrder=9; mesh.matrixAutoUpdate=false; mesh.frustumCulled=false;
  mesh.visible=false; scene.add(mesh);
}
// Static lamps need one ceiling query per world. Include shelters that
// only stop rain as well as solid floors, bridges and shop awnings.
function supplyBeamHeight(x,y,z,limit){
  let top=y+limit;
  const near=(a)=>x>a.x0&&x<a.x1&&z>a.z0&&z<a.z1;
  for(const b of weatherRoofs()){
    const h=b.y0??b.y1;
    if(h>y&&h<top&&near(b))top=h;
  }
  const [walls]=worldCandidates(x,x,z,z);
  for(const b of walls)if(b.y0>y&&b.y0<top&&near(b))top=b.y0;
  // The lamp strip ends at 91.5% of the plane. Leave room for its
  // soft tail below the cover and skip lamps wedged under a low lip.
  return top-y<.25?0:top-y;
}
function syncCaseLamps() {
  const m=caseLamps, g=m.geometry, {supplySite:site,supplyGlow:glow}=g.attributes;
  const mode=readoutMode();
  let n=0;
  for (const p of PICKUPS) {
    if(n===PICKUP_LAMPS)break;
    if(!p.beacon || mode==='minimal')continue;
    const d=Math.hypot(p.x-PLAYER.x,p.z-PLAYER.z);
    if(d>83)continue;
    const away=smooth((d-6)/18), pulse=p.t>20 ? .76+.24*Math.sin(GAME.time*13) : 1;
    const signal=mode==='full'?1:.51+.36*away;
    const strength=(THEME.pr?.81:.54)*signal*smooth(p.beacon)*pulse*(1-smooth((d-48)/35));
    const col=p.kind==='health'?MED_GLOW:ARROWS[p.at].glow;
    site.setXYZW(n,p.x,p.sourceY,p.z,mode==='full'?2.51:1.28+away);
    glow.setXYZW(n++,col[0]*strength,col[1]*strength,col[2]*strength,.423+Math.min(.49,d*.014));
  }
  // Reserve the previous 96 pickup slots. Static signals share the
  // transparent draw, with their feet on the actual amber or cyan lamp.
  for(const s of WORLD.supplies){
    if(n===site.count)break;
    const terminal=s.kind==='terminal';
    if(terminal ? !GAME.intermission : s.cd)continue;
    const dx=s.x-PLAYER.x,dz=s.z-PLAYER.z,far=Math.max(Math.abs(dx),Math.abs(dz));
    if(far>=90)continue;
    const d=Math.hypot(dx,dz);
    const fade=(1-smooth((far-76)/14))*smooth((d-4.5)/5);
    if(!fade)continue;
    const x=terminal?s.x:s.x+.555,z=terminal?s.z:s.z-.31,y=terminal?2.447:1.802;
    const height=s.beamHeight??=supplyBeamHeight(x,y,z,terminal?20.4:9.1);
    if(!height)continue;
    const gain=(THEME.pr?1.39:.93)*fade*(.92+.08*Math.sin(GAME.time*(terminal?5:3)+s.x));
    const w=.65+Math.min(.91,d*.019);
    site.setXYZW(n,x,y,z,height);
    if(terminal)glow.setXYZW(n++,.125*gain,1.16*gain,1.71*gain,w);
    else glow.setXYZW(n++,1.33*gain,.637*gain,.096*gain,w*.87);
  }
  if((R3.warming||R3.primeBatches)&&!n) {
    site.setXYZW(0,0,-40,0,.01);
    glow.setXYZW(0,0,0,0,.01);
    n=1;
  }
  g.instanceCount=n; m.visible=!!n;
  if(n){ upRange(site,4*n); upRange(glow,4*n); }
}

/* ---------------- light you can see: cones under lamps, halos round bulbs ---------------- */
const VOL_U = { uLamp: { value: new THREE.Color() }, uVolK: { value: 1 } };
const coneMat = coneMaterialGPU(VOL_U);
function buildVolumes() {
  // every lamp cone in one mesh: they share a material and blend additively (order-free), so one draw (two: back
  // faces, then front) replaces two per cone; the cones are baked in world space, their shading uses no model matrix
  const cones = [];
  for (const l of WORLD.lights) if (l.kind === 'lamp') {
    const h = l.p[1] - 0.2, rb = Math.min(6, l.r * 0.3);
    const g = new THREE.CylinderGeometry(0.35, rb, h, 24, 1, true); g.translate(0, -h / 2, 0); g.translate(l.p[0], l.p[1] - 0.1, l.p[2]);
    cones.push(g);
  }
  if (cones.length) {
    const g = cones.length > 1 ? mergeGeometries(cones) : cones[0]; g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.cullBox = g.boundingBox;
    const m = new THREE.Mesh(g, coneMat); m.name = 'cones'; m.renderOrder = 8; m.frustumCulled = true; m.matrixAutoUpdate = false;
    scene.add(m);
  }
  const mat = haloMaterialGPU(VOL_U);
  // all halos in one instanced draw: additive (order-free) camera-facing quads, a few hundred of them
  const quad = new THREE.PlaneGeometry(1, 1);
  for (const H of WORLD.halos.length ? [WORLD.halos] : []) {
    const n = H.length, geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
    // hc.w is the forward offset, in billboard widths. A halo inside a large
    // translucent shade stays centred and is occluded by its own hardware.
    const pos = new Float32Array(n * 4), col = new Float32Array(n * 4); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    H.forEach((h, i) => { pos.set([h.p[0], h.p[1], h.p[2], h.s], i * 4); col.set(h.c, i * 4); col[i * 4 + 3] = h.bias ?? 0.4; x0 = Math.min(x0, h.p[0] - h.s); x1 = Math.max(x1, h.p[0] + h.s); y0 = Math.min(y0, h.p[1] - h.s); y1 = Math.max(y1, h.p[1] + h.s); z0 = Math.min(z0, h.p[2] - h.s); z1 = Math.max(z1, h.p[2] + h.s); });
    geo.setAttribute('hp', new THREE.InstancedBufferAttribute(pos, 4)); geo.setAttribute('hc', new THREE.InstancedBufferAttribute(col, 4)); geo.instanceCount = n;
    const center = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); geo.boundingSphere = new THREE.Sphere(center, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2);
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = true; mesh.renderOrder = 9; mesh.matrixAutoUpdate = false; scene.add(mesh);
  }
}

/* ---------------- wet-street reflections: the scene mirrored in y, scaled per preset ---------------- */
const reflRT = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType });
const reflCam = new THREE.PerspectiveCamera(); reflCam.matrixAutoUpdate = false; reflCam.matrixWorldAutoUpdate = false;
reflCam.coordinateSystem = renderer.coordinateSystem;   // the projection is copied from the main camera: never rebuilt from reflCam's own fov
const _S = new THREE.Matrix4().makeScale(1, -1, 1);
const REFL_CACHE = { valid: false, frame: 0, matrix: new THREE.Matrix4(), quality: -1 };
const MIRROR_NEAR = 70, MIRROR_SMALL = /^(props|garden|forest|suburbs|glass|blossoms|street-detail)/, _mirrorOff = [];
function renderReflection(r) {
  const scale = (SETTINGS.quality === 1 ? 0.5 : SETTINGS.quality === 2 ? 0.8125 : 1)*(PERF.reduced?.77:1);
  const W = Math.max(4, Math.round(R3.W * scale)), H = Math.max(4, Math.round(R3.H * scale));
  const resized = reflRT.width !== W || reflRT.height !== H;
  if (resized) { reflRT.setSize(W, H); REFL_CACHE.valid = false; }
  const cm = camera.matrixWorld.elements, pm = REFL_CACHE.matrix.elements;
  const dx = cm[12] - pm[12], dy = cm[13] - pm[13], dz = cm[14] - pm[14];
  const movedFar = dx * dx + dy * dy + dz * dz > 16;
  const turnedFar = Math.abs(cm[0] - pm[0]) + Math.abs(cm[2] - pm[2]) + Math.abs(cm[8] - pm[8]) + Math.abs(cm[9] - pm[9]) + Math.abs(cm[10] - pm[10]) > 0.7;
  const cadence = SETTINGS.quality >= 3 ? (PERF.reduced ? 3 : 1) : SETTINGS.quality === 1 ? 4 : PERF.pressure > 0.55 || ZOMBIES.length >= 24 ? 3 : 2;
  // Offset throttled mirror refreshes from the sun pass. If the
  // schedules collide, defer once. Camera jumps and invalidations still win.
  const age = R3.tick - REFL_CACHE.frame;
  const overlap = SETTINGS.quality >= 2 && cadence > 1 && SHADOW_CACHE.frame === R3.tick;
  const stale = age >= cadence && (!overlap || age > cadence);
  const mode = SETTINGS.quality;
  const refresh = R3.warming || R3.primeBatches || !REFL_CACHE.valid || REFL_CACHE.quality !== mode || movedFar || turnedFar || stale;
  if (!refresh) { NQU.uReflOn.value = 1;
    TEXN.refl.value = reflRT.texture;
    return; }
  reflCam.projectionMatrix.copy(camera.projectionMatrix); reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  reflCam.matrixWorld.copy(_S).multiply(camera.matrixWorld).multiply(_S); reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
  REFLECT.mirror.value.multiplyMatrices(reflCam.projectionMatrix,reflCam.matrixWorldInverse);
  NQU.uReflOn.value = 0; TEXN.refl.value = GPU_MIRROR;   // a pass can't sample the target it draws into
  const f = THEME.fog; r.setRenderTarget(reflRT); r.setClearColor(new THREE.Color(f[0], f[1], f[2]), 1); r.clear(true, true, false);
  renderer.shadowMap.needsUpdate = false;
  partPoints.visible = false; rainLines.visible = false; snowPts.visible = false; motesPts.visible = false;
  const printVis=CONTACTS.mesh.visible;CONTACTS.mesh.visible=false;
  const decalVis = DECAL_POOL.map(m => m.visible); for (const m of DECAL_POOL) m.visible = false;
  const hiddenRigs = [];
  for (const z of ZRIG.live) if (z.rig && (z.dead || (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2 > R3.mirrorRigs ** 2)) { if (z.rig.mesh.visible) hiddenRigs.push(z.rig.mesh); z.rig.mesh.visible = false; }
  // WebGPU pays per draw on the CPU: small street props, trees and shopfront glass far from the eye can't be told
  // apart in a rippled puddle, so the mirror leaves those chunks out past MIRROR_NEAR (buildings,
  // signs, the skyline and anything nearby still reflect)
  const mirrorOff = _mirrorOff; mirrorOff.length = 0;
  for (const m of WORLD_MESHES) if (!R3.warming && m.visible && MIRROR_SMALL.test(m.name)) {
    const c = m.geometry.boundingSphere;
    if (!c) continue;
    // Keep the opposite tree line and its ridges together across the lake.
    const reach = m.userData.density && m.userData.density !== 'structure' ? 14 : PLAYER.z > 222 && /^(garden|forest)/.test(m.name) ? 118 : MIRROR_NEAR;
    if ((c.center.x-PLAYER.x)**2 + (c.center.z-PLAYER.z)**2 > (reach+c.radius)**2) {
      m.visible = false;
      mirrorOff.push(m);
    }
  }
  if(footShade?.visible){footShade.visible=false;mirrorOff.push(footShade)}
  for(const m of DRESS.groups)if(m.visible){m.visible=false;mirrorOff.push(m)}
  const localGain=REFLECT.gain.value;
  // The planar buffer should not contain a second order of local specular.
  REFLECT.gain.value=0;
  filmAside();
  r.render(scene, reflCam);
  filmBack();
  REFLECT.gain.value=localGain;
  for (const m of mirrorOff) m.visible = true;
  CONTACTS.mesh.visible=printVis;
  for (const m of hiddenRigs) m.visible = true; for (let i = 0; i < DECAL_POOL.length; i++) DECAL_POOL[i].visible = decalVis[i];
  partPoints.visible = true; rainLines.visible = true; snowPts.visible = true; motesPts.visible = true;
  NQU.uReflOn.value = 1;
  TEXN.refl.value = reflRT.texture;
  REFL_CACHE.valid = true; REFL_CACHE.frame = R3.tick; REFL_CACHE.matrix.copy(camera.matrixWorld);
  REFL_CACHE.quality = mode;
}

/* ---------------- post: passes ---------------- */
/* ---- GPU profiler (?prof=1): per-pass GPU time from timestamp queries (gpu.js GPUProfInspector), plus draw calls / triangles ---- */
const PROF = { on: false, ts: false, cpu: 0, n: 0, el: null, t: 0, calls: 0, tris: 0 };
try { PROF.on = new URLSearchParams(location.search).has('prof'); } catch (e) { }
if (PROF.on) {
  PROF.ts = renderer.backend.trackTimestamp && renderer.hasFeature('timestamp-query');   // WebGPU timestamp queries, or EXT_disjoint_timer_query on WebGL2
  if (PROF.ts) renderer.inspector = new GPUProfInspector();   // gpu.js: names each render call so the timestamp queries add up per pass
  renderer.info.autoReset = false;
  PROF.el = document.createElement('pre');
  Object.assign(PROF.el.style, { position: 'fixed', left: '8px', bottom: '8px', zIndex: 99, margin: 0, padding: '6px 9px', font: '11px/1.35 monospace', color: '#bff6ff', background: 'rgba(0,0,0,0.72)', pointerEvents: 'none', whiteSpace: 'pre' });
  document.body.appendChild(PROF.el);
}
function profFrame(cpuMs) {
  if (!PROF.on) return; PROF.cpu += cpuMs; PROF.n++;
  const inf = renderer.info.render; PROF.calls = inf.drawCalls; PROF.tris = inf.triangles; renderer.info.reset();   // per-frame totals across every pass
  if (performance.now() - PROF.t < 500) return; PROF.t = performance.now();
  let gpu = 0, lines = [];
  for (const [k, a] of Object.entries(GPU_PROF.acc)) { if (!a.n) continue; const m = a.s / a.n; gpu += m; lines.push(`  ${k.padEnd(14)} ${m.toFixed(2)} ms`); a.s = 0; a.n = 0; }
  const alive = ZOMBIES.filter(z => !z.dead).length;
  const gpuT = !PROF.ts ? 'timestamp queries unavailable' : GPU_PROF.ok ? gpu.toFixed(2) + ' ms' : 'waiting for timestamps';
  PROF.el.textContent = `${BACKEND_NAME()}  GPU ${gpuT}\n${lines.join('\n')}\nCPU frame ${(PROF.cpu / PROF.n).toFixed(2)} ms\ncalls ${PROF.calls}  tris ${(PROF.tris / 1e6).toFixed(2)}M\nzombies ${alive}  chunks ${WORLD_STREAM.active}/${WORLD_MESHES.length}  quality ${QUALITY_NAMES[SETTINGS.quality]}  res ${SETTINGS.res === 'auto' ? 'auto ' + Math.round(Math.sqrt(PERF.scale) * 100) : SETTINGS.res}%  ${R3.W}×${R3.H}  textures ${ULTRA.state}`;
  PROF.cpu = 0; PROF.n = 0;
}
const BACKEND_NAME = () => NQ_BACKEND === 'webgpu' ? 'WebGPU' : 'WebGL2 (compatibility)';
// Immutable uploads can release CPU staging storage after submission.
// Dimensions and texture identity survive. Both backends recreate the city
// on device loss. Never use for mutable buffers or streamed layers.
function releaseStaticPixels(t){
  t.image.data=null;
  t.onUpdate=null;
}
function applyQuality3(q) {
  GRASS_RANGE.value=q>=3?52:q===1?19:33;
  if(!R3.prime){
    loadUltraTextures(); loadClouds();
    if(q>1)loadSteam();
  }
  NQU.uTexOn.value = NQU.uTexA.value ? NQU.uTexA.value.image.depth / 8 : 0;
  // Preserve the archer and the thin silhouettes of poles over the local street.
  const U=q>=3,sm=U?4096:q===1?1024:NQ_BACKEND==='webgpu'?3072:2048,box=U?68:q===1?36:49;
  sun.shadow.normalBias=q===1?.037:sm>2048?.018:.024;
  // The renderer resizes its targets from mapSize on the next shadow update.
  sun.shadow.mapSize.set(sm, sm); sun.shadow.needsUpdate = true;
  Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box }); sun.shadow.camera.updateProjectionMatrix();
  sun.castShadow = true;
  selectSpotLights(q);
}
function selectSpotLights(q) {
  const U = q >= 3;
  // On a 16-texture WebGPU device the clustered light list, surfaces,
  // probes and sky leave space for the sun and five shadow maps. The last
  // lamp stays in the pool as an unshadowed fill. ANGLE on D3D11 can
  // lose its context on the first draw with five or six shadowed spots.
  // Keep the High shader there and increase map resolution on Ultra.
  const gpu=NQ_BACKEND==='webgpu';
  const compact=gpu && renderer.backend.device.limits.maxSampledTexturesPerShaderStage<17;
  // A change in the number of shadow lights rebuilds every lit material.
  // Keep the same light graph for High and Ultra. A Performance session
  // only pays for one shadow until the first upgrade.
  if (q > 1) SHADOW_CACHE.high = true;
  const full=gpu ? N_SPOTS - (compact ? 1 : 0) : N_SHADOW_SPOTS;
  const count=SHADOW_CACHE.high ? full : 1;
  const visible=U ? full : q===1 ? 1 : N_SHADOW_SPOTS;
  const ms = U ? 2048 : q === 1 ? 512 : 1024;
  SPOTS.forEach((sp, i) => {
    const active = i < count ? sp.caster : sp.fill;
    if (sp.s !== active) {
      scene.remove(sp.s); scene.add(active); sp.s = active; sp.lamp = null;
    }
    sp.idle = i>=visible && i<count;
    const shadow = sp.caster.shadow, size = sp.idle ? 4 : ms;
    shadow.intensity = sp.idle ? 0 : 1;
    shadow.mapSize.set(size, size);
    shadow.needsUpdate = !sp.idle;
  });
}

/* ---------------- shader warm-up: compile every program at load, not on first use in play ---------------- */
// every shadow map redraws in the warm-up frame, so the shadow-pass pipelines of the stand-ins are built too
function warmShadows() { sun.shadow.needsUpdate = true; for (const { s } of SPOTS) s.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }
function warmGarden(){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('nqm', new THREE.BufferAttribute(new Float32Array(6), 2));
  // Match the exact attribute set of the lightmapped garden chunks.
  // Three includes unused attributes in its node cache key. Extra instance
  // attributes here would rebuild the graph on the first turn toward the garden.
  g.setIndex(new THREE.BufferAttribute(new Uint32Array([0,1,2]),1));   // match the garden index type
  // Prime the UV chart path without fetching the
  // daylight texture for players who never select that Look.
  g.setAttribute('uv1',new THREE.BufferAttribute(new Float32Array(6).fill(-1),2));
  // The outer park uses the same material but has no lightmap chart.
  // Match its vertex layout in the shadow pass before the first approach.
  const park=g.clone();park.deleteAttribute('uv1');
  const stand=[new THREE.Mesh(g,prChartMaterial()),new THREE.Mesh(park,MAT.park)];
  for(const m of stand){m.receiveShadow=m.castShadow=true;m.frustumCulled=false;scene.add(m)}
  return stand;
}
function releaseGarden(stand){
  for(const m of stand){scene.remove(m);m.geometry.dispose()}
}
// Draw into targets with exactly the same layouts as the actual game.
// Keep throwaway meshes for materials that may have no object yet.
function warmShaders() {
  const t0 = performance.now(), progs = () => renderer.info.memory.programs, before = progs();
  const stand=warmGarden();
  // Every instanced batch the game can ever draw exists from here on, sized for a busy wave, and flushList draws each one as a
  // single invisible instance during the warm-up. Uploading even the rare batches here avoids first-use buffer allocation
  // during a fight. The bow's batches are built the same way by drawing it once now.
  // Reserve busy-wave capacity so a resize cannot invalidate the warmed passes.
  for (const [geo, cap] of [[MESH.box, 640], [MESH.cyl, 288], [MESH.sphere, 512], [MESH.acid,42], [MESH.cone, 96], [MESH.metal, 512], [MESH.ring, 48], [MESH.nqShaft, 128], [MESH.nqTail, 128], [MESH.windForm, 32], [MESH.windLeaf, 80], [MESH.medPouch, 24], [MESH.quiverBag, 40], [MESH.chargeCage, 24], [MESH.tankDial,20], [MESH.tankWreck,10], [MESH.tankScrap,80], [MESH.broodRoot,1], [MESH.broodPort,5], [MESH.broodSac,10], [MESH.broodLeaf,10], [MESH.holoRing, 3], [MESH.holoCore,1], [MESH.holoFan,1], [MODEL.jaw, 16], [MODEL.brute_helmet, 16], [MESH.breachShell, 16]]) if (geo) growBatch(batchFor(geo, false), cap);
  // Reserve for the most detailed special and the charge panel before the first swap.
  for (const [geo, cap] of [[MESH.box,96], [MESH.metal,80], [MESH.cyl,64], [MESH.cone,12], [MESH.ring,12], [MESH.sphere,8]]) growBatch(batchFor(geo, true), cap);
  growBatch(batchFor(MESH.nqFieldRiser,true),1);
  for(let i=0;i<REC_REST.length;i++)growBatch(batchFor(MESH['nqFieldLimb'+i],true),2);
  const showBow = GAME.showBowInTitle; GAME.showBowInTitle = true;
  // a stand-in Meshy zombie, so the textured-body program is built now and not on the first spawn
  const wz = typeof MZ !== 'undefined' && Object.keys(MZ).length ? { type: 'walker', seed: 0.5, warm: true } : null;
  if (wz) { makeRig(wz); wz.rig.mesh.position.set(0, -60, 0); wz.rig.mesh.frustumCulled = false; wz.rig.mesh.updateMatrixWorld(true); }
  const batches = WORLD_MESHES.filter(m => m.isBatchedMesh || m.layers.isEnabled(8));
  // Warm the masked Ultra normals pass even when the lake is out of view.
  if (GPOST.pre) {
    const ridge = WORLD_MESHES.find(m => m.name === 'forest-needles');
    if (ridge) batches.push(ridge);
  }
  const visibility = batches.map(b => b.visible);
  for (const b of batches) { b.visible = true; b.frustumCulled = false; b.perObjectFrustumCulled = false; }   // the trees stand far from the title camera: draw them once so their program exists before the suburbs come into view
  const prev = renderer.getRenderTarget();
  try {
    // the renderer builds a pipeline per pass (mirror, world, bow, shadows, AO prepass) the first time it draws a material:
    // draw one frame now with every stand-in in it, plus a spark and a smoke puff for the particle pipeline
    emit(0, -60, 0, 0, 0, 0, 0.05, [0, 0, 0], 0.1); emit(0, -60, 0, 0, 0, 0, 0.05, [0, 0, 0], -0.1); updateParticles(0.001);
    R3.warming = true; warmShadows(); render(GAME.time);
  } catch (e) { console.warn('shader warm-up', e); }
  finally { R3.warming = false; GAME.showBowInTitle = showBow; renderer.setRenderTarget(prev); releaseGarden(stand); if (wz) { wz.rig.mesh.frustumCulled = true; releaseRig(wz); } for (const [i,b] of batches.entries()) { b.visible = visibility[i]; b.frustumCulled = true; b.perObjectFrustumCulled = true; } }
  warmMeshyZombies();   // every breed and outfit that has landed so far
  R3.warm = { programs: progs() - before, ms: Math.round(performance.now() - t0) };
}

// The breeds that stream in after boot (and the walker outfits): draw one of each once, out of sight, as soon as they
// land, so the first wave that brings one doesn't upload its model and textures and build its render state mid-fight.
function warmMeshyZombies() {
  if (typeof MZ === 'undefined') return;
  const zs = [];
  for (const [b, l] of Object.entries(MZ_BY)) l.forEach((t, k) => {
    if (MZ[t].warmed) return; MZ[t].warmed = true;
    let seed = 0.5; for (let i = 0; i < 400; i++) { const s = (i + 0.5) / 400; if (Math.floor(((s * 9.173) % 1 + 1) % 1 * l.length) % l.length === k) { seed = s; break; } }   // a seed that picks this outfit (rig.js mzFor)
    const z = { type: b, seed, warm: true }; makeRig(z);
    if (z.rig) { z.rig.mesh.position.set(0, -60, 0); z.rig.mesh.frustumCulled = false; z.rig.mesh.updateMatrixWorld(true); zs.push(z); }
  });
  if (!zs.length) return;
  try {
    R3.warming = true; warmShadows(); render(GAME.time);
    // The dense bodies have vertex buffers of their own to send ahead.
    const dense = zs.filter(z => z.rig.mz?.film);
    for (const z of dense) z.rig.mesh.geometry = z.rig.mz.film;
    if (dense.length) { warmShadows(); render(GAME.time); }
  } catch (e) { console.warn('zombie warm-up', e); }
  finally { R3.warming = false; for (const z of zs) { z.rig.mesh.frustumCulled = true; releaseRig(z); } }
}

/* ---------------- per-frame sync + render ---------------- */
// RGB scattering coefficients and extinction relative to the selected Look.
// Blend near the edge of each neighbourhood so connected streets share a horizon.
const streetAir = {
  station: [0.71, 1.19, 1.31, 1.18], nexus: [0.51, 1.32, 1.19, 1.14],
  hub: [0.61, 1.14, 1.35, 0.97], yard: [1.48, 1.07, 0.68, 1.25],
  market: [1.58, 0.88, 0.77, 1.22], warrens: [0.94, 0.81, 1.54, 1.28],
  suburbs: [0.76, 1.19, 1.06, 1.13], garden: [0.78, 1.02, 1.44, 1.04],
  docks: [0.48, 1.12, 1.65, 1.45], freight: [1.18, 1.04, 0.85, 1.36],
  metro: [0.47, 1.49, 1.34, 1.48], refinery: [1.96, 0.89, 0.47, 1.41]
};
function colourStreetAir(x, z, T) {
  const d = districtAt(x, z), a = streetAir[d.id];
  const k = clamp(Math.min(x-d.x0, d.x1-x, z-d.z0, d.z1-z) / 14, 0, 1);
  NQU.uFogCol.value.setRGB(T.fog[0]*lerp(1,a[0],k), T.fog[1]*lerp(1,a[1],k), T.fog[2]*lerp(1,a[2],k));
  NQU.uFogDen.value = T.fogDen * lerp(1,a[3],k);
}
function reportRenderSize(W,H,viewW,viewH){
  const native=Math.abs(W-viewW)<=1&&Math.abs(H-viewH)<=1;
  const reduced=!native&&(W<viewW||H<viewH);
  const scale=Math.round(100*Math.min(W/Math.max(1,viewW),H/Math.max(1,viewH)));
  const caption=native?'Native':(scale===100?(reduced?'<100':'>100'):scale)+'% scale';
  const tip='Window at '+viewW+' × '+viewH+'. '+(native?'Rendered at the window’s full resolution.':
    reduced?'The scene is enlarged. For sharper detail, try High at 100% resolution. The game renders up to 4K.':
    'The scene is rendered larger, then reduced for smoother edges.');
  for(const tail of ['','2']){
    const label=$('pixels'+tail),info=$('renderInfo'+tail),ratio=$('renderScale'+tail);
    if(label)label.textContent='Rendering at '+W+' × '+H;
    if(info)info.title=tip;
    if(ratio){
      ratio.textContent=caption;
      ratio.toggleAttribute('data-reduced',reduced);
    }
  }
}
function render3(time,W,H,fov,cam,viewW,viewH) {
  if (R3.quality !== SETTINGS.quality) { R3.primeBatches=true; applyQuality3(SETTINGS.quality); R3.quality = SETTINGS.quality; }
  if(R3.W!==W||R3.H!==H||R3.viewW!==viewW||R3.viewH!==viewH){
    R3.W=W;R3.H=H;R3.viewW=viewW;R3.viewH=viewH;
    reportRenderSize(W,H,viewW,viewH);
  }
  if(canvas.width!==R3.outW||canvas.height!==R3.outH)renderer.setSize(R3.outW,R3.outH,false);
  // cameras
  camera.matrixWorld.fromArray(camM); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  camera.fov = fov; camera.aspect = FIELD_CAM.aspect; camera.updateProjectionMatrix();
  updateWorldStreaming(cam); streamGroundCover(cam); updateStreetLODs(cam); updateCommerceLODs(cam); syncTankModels();
  vmCamera.matrixWorld.copy(camera.matrixWorld); vmCamera.matrixWorldInverse.copy(camera.matrixWorldInverse);
  vmCamera.fov = cameraFov(VM_FOV); vmCamera.aspect = FIELD_CAM.aspect; vmCamera.updateProjectionMatrix();
  M4.mul(_vp, camera.projectionMatrix.elements, camera.matrixWorldInverse.elements);
  skyMesh.position.set(cam[0], cam[1], cam[2]);
  // theme + shared uniforms
  applyThemeUniforms(); colourStreetAir(cam[0], cam[2], THEME); NQU.uTime.value = time;
  if (THEME.pr || PR.on) prFrame();   // Photorealism only (photoreal.js)
  const T = THEME;
  setClouds(T,time,H);
  SKY_U.uZen.value.setRGB(...T.zen); SKY_U.uMid.value.setRGB(...T.mid); SKY_U.uGlow.value.setRGB(...T.glow); SKY_U.uCloud.value.setRGB(...T.cloud); SKY_U.uDiscCol.value.setRGB(...T.disc); SKY_U.uDiscDir.value.set(...T.discDir); SKY_U.uStars.value = T.stars;
  SKY_U.uAurora.value = (T.aurora || 0) * (1 - 0.68 * WX.storm - 0.16 * WX.precip);
  auroraMesh.visible = SKY_U.uAurora.value > 0;
  syncSigns(time, T);
  // weather (weather.js) on top of the Look: how much falls, rain or snow, wind, how wet or white the streets are, lightning
  const rk = wxRainK(), sk = wxSnowK(), wetK = T.rain > 0.2 ? 1 : 0.5;
  rainMat.uniforms.uAlpha.value = Math.max(0.35, T.rain) * (0.75 + 0.45 * rk); rainMat.uniforms.uRainCol.value.setRGB(...T.rainCol); rainMat.uniforms.uDens.value = rk * wetK; rainMat.uniforms.uWind.value.set(WX.flowX,WX.flowZ);
  RAIN_U.speed.value.set(PLAYER.vx,PLAYER.vy,PLAYER.vz).clampLength(0,12);
  RAIN_U.rate.value.set(FIELD_CAM.angular.x,-FIELD_CAM.angular.y).multiplyScalar(.582);
  snowMat.uniforms.uDens.value = sk;
  {
    const dt=Math.min(Math.max(time-snowDriftT,0),.1),v=snowMat.uniforms.uDrift.value;
    snowDriftT=time;
    v.set((v.x+WX.flowX*2.63*dt)%24,(v.y+WX.flowZ*2.63*dt)%24);
  }
  snowMat.uniforms.uPx.value = H / 1000;
  snowMat.uniforms.uCol.value.setRGB(T.rainCol[0] * 0.8 + 0.25, T.rainCol[1] * 0.8 + 0.25, T.rainCol[2] * 0.8 + 0.27);
  {
    const MU = motesMat.uniforms, calm = Math.max(0, 1 - rk * 1.4) * Math.max(0, 1 - sk * 1.6);
    const sunAmt = clamp((T.sun - 0.15) * 0.65, 0, 1);
    MU.uSunK.value = SETTINGS.quality === 1 ? 0 : calm * (sunAmt * 0.78 + (T.name === 'Toxic Smog' ? 0.22 : 0));
    MU.uPetalK.value = SETTINGS.quality === 1 ? 0 : (0.35 + sunAmt * 0.65) * Math.max(0.2, 1 - sk * 1.4);
    MU.uDrift.value.copy(snowMat.uniforms.uDrift.value);
    MU.uPx.value = H / 1000;
    const sc = T.sunCol || [1, 0.94, 0.82];
    MU.uDustCol.value.setRGB(sc[0] * 0.85 + 0.15, sc[1] * 0.85 + 0.12, sc[2] * 0.78 + 0.08);
    MU.uPetalCol.value.setRGB(0.95 + sc[0] * 0.15, 0.66 + sc[1] * 0.14, 0.76 + sc[2] * 0.12);
    motesPts.visible = MU.uSunK.value > 0.01 || MU.uPetalK.value > 0.01;
  }
  NQU.uWet.value = T.wet * WX.wet * (1 - WX.cover * 0.85); NQU.uSnowCov.value = WX.cover;
  NQU.uEnvK.value = T.envK !== undefined ? T.envK : 0.5; NQU.uRain.value = T.rain * rk * 1.4;
  NQU.uAirK.value = 0.0078 * (0.6 + T.rain * (0.3 + rk + sk * 1.2)) * (T.airK !== undefined ? T.airK : 1);
  VOL_U.uLamp.value.setRGB(T.lamp[0], T.lamp[1], T.lamp[2]); VOL_U.uVolK.value = 0.35 + T.rain * (0.3 + rk + sk * 0.8);
  if (WX.flash > 0) { const f = WX.flash * (.84+.16*Math.sin(time*44)); SKY_U.uCloud.value.setRGB(T.cloud[0] + f * 0.6, T.cloud[1] + f * 0.62, T.cloud[2] + f * 0.75); SKY_U.uMid.value.setRGB(T.mid[0] + f * 0.25, T.mid[1] + f * 0.26, T.mid[2] + f * 0.32); }
  syncProbes(); updateLights3(cam);
  // dynamic geometry
  flushList(WORLD_ITEMS, false); flushList(VM_ITEMS, true);
  const count = shelterRunoff(cam,time,fuelRunoff(cam,time,fxCombustion(time,cam,fov,FIELD_CAM.aspect)));
  partBuf.needsUpdate = true; partBuf.updateRanges.length = 0; partBuf.addUpdateRange(0, Math.max(1, count) * FX_STRIDE);
  partGeo.instanceCount = count;   // 0 skips the draw
  partMat.uniforms.uH.value = H / (2 * Math.tan(fov * Math.PI / 360));
  syncDecals(); syncImprints(); updateFootShade(); syncCaseLamps(); syncCascade(time);
  GPU_PROF.tag = 'env map';
  updateEnv(cam);
  GPU_PROF.tag = null;
  if (R3.prime !== 'cube') {
    renderGPU(T, W, H, time);
    R3.primeBatches=false;
  }
}
/* ---- weather on the lens (gpu.js grade): water builds up while rain or snow reaches the camera, dries off under cover ----
   Covered means indoors or under anything solid overhead (an awning, a bridge, a roof), checked a few times a second. Drops
   land faster looking up into the rain; frost takes its time to grow and melts quickly once you're inside. */
const LENS = { shell:0, powder:0, t: -1, chk: 0, cover: 0, wet: 0, run: 0, frost: 0 };
function updateLens(T, time) {
  const dt = LENS.t < 0 ? 0 : clamp(time - LENS.t, 0, 0.25); LENS.t = time;
  const m = camera.matrixWorld.elements, x = m[12], y = m[13], z = m[14];
  // Re-test while moving, including the fast approach on a grapple.
  // Only the current spatial tile is read. Never scan the whole city here.
  if((LENS.chk-=dt)<=0||Math.abs(LENS.x-x)+Math.abs(LENS.y-y)+Math.abs(LENS.z-z)>.137){
    LENS.x=x;LENS.y=y;LENS.z=z;LENS.chk=.16;
    LENS.cover=lensUnderRoof(x,y,z)?1:0;
  }
  const open = 1 - LENS.cover, rk = wxRainK() * (T.rain > 0.2 ? 1 : 0.6), sk = wxSnowK(), up = clamp(0.6 + Math.sin(PLAYER.pitch) * 0.8, 0.25, 1.3);
  const ease = (cur, want, up_, down) => cur + (want - cur) * (1 - Math.exp(-dt / (want > cur ? up_ : down)));
  LENS.wet = ease(LENS.wet, open * Math.min(1, rk * up + sk * 0.3), 3.5, LENS.cover ? 4 : 7);
  LENS.run = ease(LENS.run, open * clamp((rk - 0.35) * 1.6, 0, 1), 6, 2.5);
  LENS.frost = ease(LENS.frost, open * sk, 30, LENS.cover ? 7 : 18);
  // Cloth dries after the lens. Accumulated snow melts back into the film.
  const wasSnow=LENS.powder;
  LENS.powder=T.pr?0:ease(wasSnow,open*Math.min(1,sk*1.37),12,LENS.cover?7:17);
  LENS.shell=T.pr?0:ease(LENS.shell,open*Math.min(1,rk+sk*.26),2.2,LENS.cover?18:29);
  LENS.shell=Math.min(1,LENS.shell+Math.max(0,wasSnow-LENS.powder)*.65);
  // The bowstring's snap shakes powder off without turning it into water.
  const shakeOff=BOW.kick*3.27+BOW.sprintAmt*.24+BOW.walkAmt*.045;
  LENS.powder*=Math.exp(-dt*shakeOff);
  KIT_WEATHER.value.set(LENS.shell,LENS.powder);
  KIT_BIAS.value.set(...T.sunDir).normalize().multiplyScalar(.079);
  const U = GRADE_U;
  U.uLensWind.value = WX.flowX*Math.cos(PLAYER.yaw)-WX.flowZ*Math.sin(PLAYER.yaw);
  U.uLensDrop.value = LENS.wet; U.uLensRun.value = LENS.run * Math.min(1, LENS.wet * 1.5); U.uLensFog.value = LENS.wet * .025; U.uLensFrost.value = LENS.frost;
}
/* ---- the frame: wet-street mirror, then the RenderPipeline (gpu.js buildPostGPU) ---- */
const _clr = new THREE.Color();
// Project the actual deformed batches from the sun and a second
// direction weighted by nearby fixtures. The player's arrow light is
// deliberately omitted from that estimate. It moves with the nock.
function archerLight(T){
  const a=ARCHER_LIGHT;
  a.gain.value.set(0,0);
  if(SETTINGS.quality===1||!vmCamera.layers.isEnabled(LAYER_VM))return;
  const m=vmCamera.matrixWorld.elements;
  const c=a.center.set(m[12]-.45*m[8],m[13]-.45*m[9]-.12,m[14]-.45*m[10]);
  a.sky.value.set(...T.sunDir).normalize();
  const axis=a.axis.value;
  a.gain.value.set(1,nearLightAxis(c,axis,T,a.scratch,true));
  const target=a.target,r=renderer,current=r.getRenderTarget(),s=ARM_TILE;
  target.viewport.set(0,0,2*s,s);r.setRenderTarget(target);r.clear(false,true,false);
  try{
    for(let i=0;i<2;i++){
      const l=a.light,dir=i?axis:a.sky.value,mat=i?a.local.value:a.solar.value;
      l.up.set(0,0,1).applyQuaternion(a.turn.setFromUnitVectors(a.pole,dir));
      l.position.copy(c).addScaledVector(dir,2.1);l.lookAt(c);l.updateMatrixWorld(true);
      mat.multiplyMatrices(l.projectionMatrix,l.matrixWorldInverse);
      target.viewport.set(i*s,0,s,s);r.setRenderTarget(target);
      r.render(a.world,l);
      a.casts++;
    }
  }finally{
    target.viewport.set(0,0,2*s,s);
    r.setRenderTarget(current);
  }
}
function renderGPU(T, W, H, time) {
  if (!GPOST.pipe || GPOST.key !== postKey(SETTINGS.quality)) buildPostGPU(SETTINGS.quality);
  gpuSyncTextures();
  const nf = renderer._nodes.nodeFrame; nf.update(); renderer.info.frame = nf.frameId;   // one node frame per game frame: every pass redraws
  const U = GRADE_U;
  U.uTime.value = time; U.uDmg.value = PLAYER.dmgFlash; U.uLow.value = GAME.state === 'playing' || GAME.state === 'over' ? clamp(1 - PLAYER.hp / PLAYER.maxHp / 0.35, 0, 1) : 0;
  if(PLAYER.dmgFlash>0){
    let x=0,y=0,total=0;
    for(const h of PLAYER.hurtDirs){
      const w=Math.max(0,h.t-.62);
      x+=w*Math.sin(h.ang-PLAYER.yaw);
      y+=w*Math.cos(h.ang-PLAYER.yaw);
      total+=w;
    }
    U.uHurt.value.set(x,y).multiplyScalar(1/Math.max(.03,total));
  }
  U.uGore.value=GAME.state==='playing'||GAME.state==='paused'?PLAYER.gore:0;
  if(PLAYER.gore>0)U.uGoreAt.value.fromArray(PLAYER.goreAt);
  U.uVig.value=T.pr?.875:.824;
  U.uDisplay.value.set(R3.outW,R3.outH);
  OPTICS.sensor.value.set(...T.sensor);
  U.uExpo.value = T.expo * updateEye(T) * (1 + WX.flash * .64);
  adaptPasses();
  if(GPOST.shaft && sun.shadow.map)GPOST.shaft.map.value=sun.shadow.map.depthTexture;
  const projection=SPOTS[GANTRY.slot].caster.shadow.map;
  if(GPOST.shaft&&projection)GPOST.shaft.search.value=projection.depthTexture;
  U.uSat.value = T.sat; U.uGrade.value.set(...T.grade); U.uLift.value.set(...T.lift);
  U.uRes.value.set(W, H); U.uSharp.value = SETTINGS.sharpness;
  U.uStreak.value = T.streak; U.uStreakThr.value = T.streakThr;
  U.uHal.value = T.halation; U.uWhite.value = T.white;
  updateLens(T, time);
  const B = GPOST.bloom; B.strength.value = T.bloom * (T.bloomK || 0.32) * 1.2; B.threshold.value = T.thr; B.radius.value = T.bloomR || 0.3;
  vmCamera.layers.set((VM_ITEMS.n > 0 && !DBG.noVM) || R3.warming || R3.primeBatches ? LAYER_VM : 30);
  scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
  try {
    GPU_PROF.tag='archer';
    archerLight(T);
    GPU_PROF.tag='infected';
    drawRigLight(T);
    GPU_PROF.tag = 'reflection';
    const view=camera.matrixWorld.elements;
    const closedHall=Math.abs(view[12])<7.41&&view[14]>213.12&&view[14]<222.94&&view[13]<4.42&&view[10]<-.72;
    const enclosed=maskShopView();
    if(enclosed)REFL_CACHE.valid=false;
    if (THEME.wet > 0.2 && !enclosed && (!closedHall||R3.warming||R3.primeBatches)) renderReflection(renderer); else { NQU.uReflOn.value = 0; TEXN.refl.value = GPU_MIRROR; }
    GPU_PROF.tag = null; renderer.setRenderTarget(null);
    const f = T.fog; renderer.setClearColor(_clr.setRGB(f[0], f[1], f[2]), 0);   // alpha 0: the bow pass lays over the world by its alpha
    if (R3.prime !== 'mirror') {
      // A shadow node consumes its update in the first camera that uses it.
      // The mirror hides some casters. Refresh steady lamps in the world pass
      // so the reflection reads a consistent map on every frame. New lamps,
      // changed shadow sizes and the hand beam still refresh immediately.
      const lamps = SHADOW_CACHE.lamps;
      if (lamps) for (let i = 0; i < SPOTS.length; i++) {
        if (lamps & (1 << i)) SPOTS[i].s.shadow.needsUpdate = true;
      }
      GPOST.pipe.render();
      GPOST.meter.update(T,ADAPT.last);
    }
  } finally { restoreShopView(); scene.matrixWorldAutoUpdate = true; }
  if (PROF.ts) gpuProfPoll();
}
