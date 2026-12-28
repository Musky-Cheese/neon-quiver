/* ============================================================
   NEON QUIVER â€” every shader in the game, in TSL
   Node materials for WebGPURenderer (WebGPU, or its WebGL2 backend): the shared surface material (windows, puddles,
   surface detail, vertex-mask tinting for the infected and the gauntlets), the sky dome, light cones, signs, decals,
   particles, rain, snow, halos, glass, and the post chain (MSAA, GTAO, bloom, colour grade) on a RenderPipeline.
   r3.js drives it (renderGPU).
   ============================================================ */
const { Fn, If, Loop, Discard, float, int, vec2, vec3, vec4, uniform, uniformArray, reference, attribute, texture, property, varyingProperty,
  positionLocal, positionWorld, positionView, positionViewDirection, normalWorldGeometry, normalView, materialNormal, materialReference, cameraPosition,
  cameraViewMatrix, cameraWorldMatrix, screenUV, uv, diffuseColor, mrt, output, mix, smoothstep, step: stepT, fract, floor, abs, min, max, clamp: clampT, sin, cos, pow, exp, sqrt,
  atan, length, normalize, dot, cross, sign, dFdx, dFdy, fwidth, select, pass, convertToTexture, cameraProjectionMatrix, varying, modelViewMatrix, renderGroup, velocity } = THREE.TSL;

/* ---- the shared uniforms (NQU, engine.js) as nodes: each one reads its NQU entry at every render call ---- */
const NQN = {};
// A cool return from the shop signs separates moving shoulders from the
// warm canopy. Fade across the entrances instead of switching at a border.
const marketEdge = uniform(0).setGroup(renderGroup).onRenderUpdate(() => {
  if (THEME !== THEMES.noir && THEME !== THEMES.neon) return 0;
  const edge = Math.max(Math.abs(PLAYER.x-106)-32, Math.abs(PLAYER.z)-32);
  return .37 * (1-zEase(edge,-4,8));
});
const KIT_WEATHER=uniform(new THREE.Vector2()),KIT_BIAS=uniform(new THREE.Vector3());
for (const [k, t] of Object.entries({ uTime: 'float', uFogCol: 'color', uFogDen: 'float', uNeon: 'float', uWin: 'float', uWinWarm: 'float', uGrid: 'float', uDyn: 'float',
  uDynVM: 'float', uWet: 'float', uRimCol: 'color', uEnvK: 'float', uAirK: 'float', uZFill: 'float', uZRim: 'float', uWind: 'float', uReflOn: 'float', uRain: 'float',
  uOccB: 'vec4', uPaper: 'float', uWindowTile:'float', uTexOn: 'float', uSnowCov: 'float', uUpCol: 'color', uSunDir: 'vec3', uSunCol: 'color' })) NQN[k] = uniform(NQU[k].value, t).setGroup(renderGroup).onRenderUpdate(() => NQU[k].value);
// shared by every draw: uploaded once per render pass, not once per object (the per-object path cost ~25 uniforms x every draw)
NQN.uTexM = uniformArray(NQU.uTexM.value, 'vec4').setGroup(renderGroup); NQN.uTexS = uniformArray(NQU.uTexS.value, 'vec2').setGroup(renderGroup);
// textures: one node each, pointed at whatever NQU holds (gpuSyncTextures, every frame)
const GPU_BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); GPU_BLACK.needsUpdate = true;
// Initial texture identity and filter state determine the compiled shader.
// Each streamed layer needs its own binding even before loading finishes.
function surfaceStandIn(){
  const t=new THREE.DataArrayTexture(new Uint8Array(4*16).fill(128),1,1,16);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function filteredPlaceholder(t){
  t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
// The mirror can't sample itself. A nearest-filtered black binding made
// WebGPU compile separate textureLoad variants for the exact same surfaces.
const GPU_MIRROR=filteredPlaceholder(GPU_BLACK.clone());
const GPU_ALBEDO=surfaceStandIn(),GPU_NORMAL=surfaceStandIn();
const GPU_CITY=filteredPlaceholder(new THREE.DataArrayTexture(new Uint8Array([255,0,0,0,0,0,0,0]),1,1,2));
// Samples of these uploaded maps use explicit, pre-oriented UVs.
// Their data can be replaced, but the transforms are always identity.
// A TextureNode clone normally registers an object update per sample to
// write the UV matrix and vertical flip. Keep render targets on that path.
class CityMapNode extends THREE.TextureNode {
  constructor(...args){super(...args);this.setUpdateMatrix(false)}
  setupUV(builder,coord){return builder.isFlipY()?coord.toVar():coord}
}
const cityMap=source=>THREE.TSL.nodeObject(new CityMapNode(source));
const TEXN = { occ: cityMap(GPU_CITY), indoor: cityMap(GPU_BLACK), refl: texture(GPU_MIRROR), texA: cityMap(GPU_ALBEDO), texN: cityMap(GPU_NORMAL) };
function gpuSyncTextures() {
  TEXN.occ.value = NQU.uOcc.value || GPU_CITY; TEXN.indoor.value = NQU.uIndoor.value || GPU_BLACK;
  TEXN.texA.value = NQU.uTexA.value || GPU_ALBEDO; TEXN.texN.value = NQU.uTexN.value || GPU_NORMAL;
}
// point lights for the glowing air (world position + range, colour x intensity): r3.js updateLights3 fills them
const AIR = { pos: Array.from({ length: MAX_PL }, () => new THREE.Vector4()), col: Array.from({ length: MAX_PL }, () => new THREE.Vector4()) };
// RGB holds colour times intensity. W holds the squared emitter radius.
AIR.fog=uniform(1).setGroup(renderGroup);
AIR.count = uniform(0, 'int').setGroup(renderGroup);
// Performance, cube views and wet reflections have no depth-aware
// atmosphere pass. Only the main High/Ultra camera defers scattering.
AIR.deferred=uniform(0).setGroup(renderGroup)
  .onRenderUpdate(frame=>frame.camera===camera&&GPOST.shaft?1:0);
AIR.posN = uniformArray(AIR.pos, 'vec4').setGroup(renderGroup); AIR.colN = uniformArray(AIR.col, 'vec4').setGroup(renderGroup);

/* ---- noise: real shader functions, not inlined at each of the ~60 call sites ---- */
const h21 = Fn(([q]) => { const p = fract(q.mul(vec2(123.34, 456.21))).toVar(); p.addAssign(dot(p, p.add(45.32))); return fract(p.x.mul(p.y)); })
  .setLayout({ name: 'nqH21', type: 'float', inputs: [{ name: 'q', type: 'vec2' }] });
const vn = Fn(([p]) => {
  const i = floor(p).toVar(), f = fract(p).toVar(); f.assign(f.mul(f).mul(f.mul(-2).add(3)));
  return mix(mix(h21(i), h21(i.add(vec2(1, 0))), f.x), mix(h21(i.add(vec2(0, 1))), h21(i.add(vec2(1, 1))), f.x), f.y);
}).setLayout({ name: 'nqVN', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
// Value and both partial derivatives of the same smooth-interpolated
// world noise. The cell boundaries have zero slope along their normal.
const vnSlope=Fn(([p])=>{
  const i=floor(p).toVar(),f=fract(p).toVar(),u=f.mul(f).mul(f.mul(-2).add(3)).toVar();
  const a=h21(i).toVar(),b=h21(i.add(vec2(1,0))).toVar();
  const c=h21(i.add(vec2(0,1))).toVar(),d=h21(i.add(vec2(1,1))).toVar();
  const lo=mix(a,b,u.x).toVar(),hi=mix(c,d,u.x).toVar();
  const slope=vec2(mix(b.sub(a),d.sub(c),u.y),hi.sub(lo)).mul(f).mul(f.oneMinus()).mul(6);
  return vec3(mix(lo,hi,u.y),slope);
}).setLayout({name:'vnSlope',type:'vec3',inputs:[{name:'p',type:'vec2'}]});
// Mask and analytic slope of a filtered rectangle. Bay, jamb and
// glass coordinates remain continuous across neighbouring fragment quads.
const windowProfile=Fn(([at,lo,hi,w])=>{
  const a=clampT(at.sub(lo).div(w),vec2(-1),vec2(1)).toVar();
  const b=clampT(hi.sub(at).div(w),vec2(-1),vec2(1)).toVar();
  const edge=t=>t.mul(t.mul(t).mul(-.25).add(.75)).add(.5);
  const l=edge(a).toVar(),r=edge(b).toVar(),mask=l.mul(r).toVar();
  const slope=a.mul(a).oneMinus().mul(r).sub(b.mul(b).oneMinus().mul(l)).mul(.75).div(w);
  return vec3(mask.x.mul(mask.y),slope.mul(mask.yx));
}).setLayout({name:'nqWindowProfile',type:'vec3',
  inputs:['at','lo','hi','w'].map(name=>({name,type:'vec2'}))});
// Fine world-space grain can land tens of thousands of cells from
// the origin. Large products then round to integers in the GPU's floats.
// Evaluate every corner independently so shared edges always agree.
// Keeping the four corner samples inside nqGrainValue also keeps the
// generated function order identical for the first and later camera passes.
const stoneCell = q=>{
  const k=vec2(.33961,.21036);
  const h=fract(q.mul(k)).toVar();
  h.addAssign(dot(h,h.add(45.32)));
  return fract(h.x.mul(h.y));
};
const grainValue = Fn(([p]) => {
  const i = floor(p).toVar(), f = fract(p).toVar(); f.assign(f.mul(f).mul(f.mul(-2).add(3)));
  return mix(mix(stoneCell(i), stoneCell(i.add(vec2(1, 0))), f.x), mix(stoneCell(i.add(vec2(0, 1))), stoneCell(i.add(vec2(1, 1))), f.x), f.y);
}).setLayout({ name: 'nqGrainValue', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
const gmod = (x, y) => x.sub(floor(x.div(y)).mul(y));   // GLSL mod (WGSL % truncates toward zero)
// Fallen litter under the trees: every petal or leaf drawn on its own, not noise blobs. Two offset layers of jittered cells,
// at most one piece per cell, each turned and sized at random. A cherry petal is narrow at the stalk with a notched round
// tip; a leaf is pointed at both ends with a darker midrib. Edges are antialiased by their pixel footprint, and once a
// piece shrinks to a few pixels the layer fades to its average colour, so the ground never shimmers in the distance.
// p: ground position in cells, dens: 0..1 how many cells hold a piece, leaf: 0 petals, 1 leaves. Returns colour + coverage.
const nqLitter = Fn(([p, dens, leaf]) => {
  const col = vec3(0).toVar(), cov = float(0).toVar();
  const avg = mix(vec3(0.92, 0.55, 0.7), vec3(0.52, 0.3, 0.1), leaf);
  for (let L = 0; L < 2; L++) {
    const q = p.add(vec2(L * 0.37, L * 0.71)), id = floor(q), f = fract(q).sub(0.5);
    const h1 = h21(id.add(L * 17.3)), h2 = h21(id.add(5.17 + L)), h3 = h21(id.add(9.71 + L * 3.1)), h4 = h21(id.add(3.3 + L * 7.7));
    const on = stepT(h1, dens.mul(L === 0 ? 1 : 0.75));
    const a = h2.mul(6.2831), cs = cos(a), sn = sin(a);
    const d = f.sub(vec2(h3, h4).sub(0.5).mul(0.22));
    const lp = vec2(d.x.mul(cs).add(d.y.mul(sn)), d.y.mul(cs).sub(d.x.mul(sn))).div(mix(0.24, 0.34, h3)).toVar();
    const x = lp.x, ax = abs(lp.y), t = clampT(x.mul(0.5).add(0.5), 0, 1);
    const sPet = max(ax.sub(sqrt(max(x.mul(x).oneMinus(), 0)).mul(t.mul(0.32).add(0.2))), x.sub(ax.mul(1.6)).sub(0.74));
    const sLeaf = ax.sub(x.mul(x).oneMinus().mul(0.3));
    const s = mix(sPet, sLeaf, leaf), aa = max(length(fwidth(lp)), 1e-4);
    const m = smoothstep(aa, aa.negate(), s).mul(on);
    // petals: white to deep pink, a few browning; leaves: olive, amber, rust and dead brown, with a darker midrib
    const pc = mix(vec3(1, 0.74, 0.84), vec3(0.95, 0.36, 0.58), h4).mul(t.mul(0.25).add(0.75));
    const pcA = mix(pc, vec3(0.42, 0.27, 0.22), stepT(0.86, h2).mul(0.65));
    const lc0 = mix(vec3(0.42, 0.4, 0.12), vec3(0.8, 0.46, 0.1), smoothstep(0.2, 0.55, h4));
    const lc = mix(lc0, vec3(0.62, 0.17, 0.07), smoothstep(0.6, 0.8, h4)).mul(mix(1, 0.6, stepT(0.82, h4))).mul(smoothstep(0, 0.05, ax).mul(0.3).add(0.7));
    col.assign(mix(col, mix(pcA, lc, leaf), m)); cov.assign(max(cov, m));
  }
  const fp = fwidth(p), far = smoothstep(0.12, 0.35, max(fp.x, fp.y));
  col.assign(mix(col, avg, far)); cov.assign(mix(cov, dens.mul(mix(0.32, 0.28, leaf)), far));
  return vec4(col, cov);
}).setLayout({ name: 'nqLitter', type: 'vec4', inputs: [{ name: 'p', type: 'vec2' }, { name: 'dens', type: 'float' }, { name: 'leaf', type: 'float' }] });
// rain rings on standing water: two drops per 0.45 m cell, each an expanding, fading ring
const nqRipple = Fn(([p, t]) => {
  const id = floor(p).toVar(), f = fract(p).sub(0.5).toVar(), h = float(0).toVar();
  for (let k = 0; k < 2; k++) {
    const o = vec2(h21(id.add(k * 7.1)), h21(id.add(13.7 + k))).sub(0.5);
    const ph = fract(t.mul(h21(id.add(k * 2.3)).mul(0.4).add(0.8)).add(h21(id.mul(1.7).add(k * 3.3)))).toVar();
    const d = length(f.sub(o.mul(0.5))), r = sqrt(ph).mul(0.39);
    const delta=d.sub(r), envelope=smoothstep(.093,0,abs(delta)).mul(ph.oneMinus().pow2());
    h.addAssign(sin(delta.mul(83)).mul(envelope).mul(smoothstep(.5,.37,max(abs(f.x),abs(f.y)))));
  }
  return h;
}).setLayout({ name: 'nqRipple', type: 'float', inputs: [{ name: 'p', type: 'vec2' }, { name: 't', type: 'float' }] });
// Both the ray leaving a drop and the wave it starts use the same
// spatial offset and clock. The two axes are horizontal in world metres.
const rainClock=Fn(([cell,t])=>{
  const site=vec2(h21(cell.add(34.91)),h21(cell.add(91.3))).sub(.5).mul(.296);
  const rate=h21(cell.add(19.75)).mul(.67).add(.92);
  const age=fract(t.mul(rate).add(h21(cell.mul(1.63).add(7.39))));
  return vec4(site,rate,age);
}).setLayout({name:'rainClock',type:'vec4',inputs:[
  {name:'cell',type:'vec2'},{name:'t',type:'float'}
]});
// Profile of a raindrop on shallow water. Return a physical slope
// and the short upward burst at impact, not a colour painted on the
// ground. Project each pixel onto the radial direction before filtering
// the two waves. This keeps the near edge of an ellipse even when
// the far edge has already shrunk below a pixel.
const streetDrop=Fn(([p,t,dx,dy])=>{
  const cell=floor(p).toVar(),uv=fract(p).sub(.5).toVar();
  const phase=rainClock(cell,t).toVar();
  const delta=uv.sub(phase.xy).toVar();
  const d=max(.0008,length(delta)).toVar(),dir=delta.div(d).toVar();
  const age=phase.w;
  const radius=sqrt(age.add(.002)).mul(.362);
  const pix=abs(dot(dir,dx)).add(abs(dot(dir,dy))).toVar();
  const span=pix.mul(.72).add(.029).toVar();
  const u=d.sub(radius).div(span).toVar();
  const decay=age.oneMinus().pow2().mul(smoothstep(0,.048,age))
    .mul(smoothstep(.055,.215,pix).oneMinus()).mul(float(.029).div(span));
  const wall=v=>v.mul(max(0,v.pow2().mul(-.25).add(1)).pow2());
  const ridge=wall(u).sub(wall(u.add(1.86)).mul(.52));
  const crown=smoothstep(.024,.084,d).oneMinus().mul(smoothstep(.006,.114,age).oneMinus());
  return vec3(dir.mul(ridge).mul(decay).mul(.189),crown);
}).setLayout({name:'streetDrop',type:'vec3',inputs:[
  {name:'p',type:'vec2'},{name:'time',type:'float'},{name:'dx',type:'vec2'},{name:'dy',type:'vec2'}
]});
// Height gradient of a displaced patch of water. The footprint is
// longest along the sole or the incoming shaft. As the leading wave
// spreads it rounds off and leaves two much slower capillary crests.
// Filter each crest by the pixel width projected onto its local normal.
const contactWave=Fn(([delta,t,drive,dx,dy])=>{
  const arrow=stepT(drive.w,0),axis=drive.xy;
  const drift=arrow.mul(.104).add(.022).mul(smoothstep(0,.36,t));
  const p=delta.sub(axis.mul(drift)).toVar();
  const stretch=drive.z.mul(smoothstep(.022,.529,t).oneMinus()).toVar();
  const grad=p.sub(axis.mul(dot(p,axis)).mul(stretch)).toVar();
  const r=sqrt(max(.000001,dot(p,grad))).toVar(),dir=grad.div(r).toVar();
  const width=abs(dot(dir,dx)).add(abs(dot(dir,dy))).toVar();
  const span=width.mul(.68).add(t.mul(.019)).add(.016).toVar();
  const front=t.mul(t.mul(-.39).add(.94)).add(.081).sub(arrow.mul(.062));
  const u=r.sub(front).div(span).toVar();
  const ridge=x=>x.mul(max(0,x.pow2().mul(-.25).add(1)).pow2());
  const wall=ridge(u).sub(ridge(u.add(2.29)).mul(.51))
    .add(ridge(u.add(4.3)).mul(.217));
  const decay=smoothstep(.008,.641,t).oneMinus().mul(smoothstep(0,.033,r))
    .mul(smoothstep(.039,.143,width).oneMinus()).mul(abs(drive.w)).mul(float(.019).div(span));
  return dir.mul(decay).mul(wall).mul(.234);
}).setLayout({name:'contactWave',type:'vec2',inputs:[
  {name:'delta',type:'vec2'},{name:'age',type:'float'},{name:'drive',type:'vec4'},
  {name:'dx',type:'vec2'},{name:'dy',type:'vec2'}
]});
// bricks in facade space: colour variation + mortar mask
const nqBrick = Fn(([fc]) => {
  const b = fc.div(vec2(0.62, 0.24)).toVar(); b.x.addAssign(stepT(1, gmod(floor(b.y), float(2))).mul(0.5));
  const f = fract(b), fw = max(fwidth(b), vec2(1e-3)).mul(1.5);
  const m = smoothstep(0.06, fw.x.add(0.06), min(f.x, f.x.oneMinus())).mul(smoothstep(0.1, fw.y.add(0.1), min(f.y, f.y.oneMinus()))).oneMinus();
  return vec2(h21(floor(b)), m);
}).setLayout({ name: 'nqBrick', type: 'vec2', inputs: [{ name: 'fc', type: 'vec2' }] });
// triplanar Ultra texture layer: colour (rgb) + AO/roughness, and a whiteout-blended world normal
const nqTri = (L, W, N, sc, ddx, ddy) => {
  const w = pow(abs(N), vec3(4)).toVar(); w.divAssign(w.x.add(w.y).add(w.z));
  const ux = W.zy.mul(sc), uy = W.xz.mul(sc), uz = W.xy.mul(sc);
  const a = vec3(0).toVar(), ro = vec3(0).toVar(), nx = vec3(0).toVar(), ny = vec3(0).toVar(), nz = vec3(0).toVar();
  for (const [wk, u, n, uv] of [[w.x, ux, nx,"zy"], [w.y, uy, ny,"xz"], [w.z, uz, nz,"xy"]]) If(wk.greaterThan(0.02), () => {
    const dx=ddx[uv].mul(sc).toVar(),dy=ddy[uv].mul(sc).toVar();
    const color=TEXN.texA.sample(u).grad(dx,dy).depth(L).toVar();
    const packed=TEXN.texN.sample(u).grad(dx,dy).depth(L).toVar();
    const xy=packed.xy.mul(2).sub(1);
    a.addAssign(color.rgb.mul(wk));ro.addAssign(vec3(packed.zw,color.a).mul(wk));
    n.assign(vec3(xy,sqrt(max(.0001,float(1).sub(dot(xy,xy))))));
  });
  a.divAssign(max(w.x.mul(stepT(0.02, w.x)).add(w.y.mul(stepT(0.02, w.y))).add(w.z.mul(stepT(0.02, w.z))), 1e-3));
  nx.assign(vec3(nx.xy.add(N.zy), abs(nx.z).mul(N.x))); ny.assign(vec3(ny.xy.add(N.xz), abs(ny.z).mul(N.y))); nz.assign(vec3(nz.xy.add(N.xy), abs(nz.z).mul(N.z)));
  return { a, ro, n: normalize(nx.zyx.mul(w.x).add(ny.xzy.mul(w.y)).add(nz.xyz.mul(w.z))) };
};

/* ---- one physically based material family for everything solid ----
   Values the surface code works out and the later stages need (bump height, emission, rim, wet mirror, sky
   visibility...) travel as shader-wide properties. */
const NQP = {
  cast: property('vec2','nqArcherShade'), coat: property('vec2','nqRainCoat'),
  filmSlope: property('vec2','nqFilmSlope'), streetPool: property('float','nqStreetPool'),flesh:property('float','nqFlesh'),
  nap: property('float', 'nqNap'),skyGain:property('float','nqSkyGain'),
  base: property('vec3', 'nqBase'), emis: property('vec3', 'nqEmis'), rough: property('float', 'nqRough'), metal: property('float', 'nqMetal'),
  rimK: property('float', 'nqRimK'), envK: property('float', 'nqEnvK'), bump: property('float', 'nqBump'), wetRefl: property('float', 'nqWetRefl'),
  occ: property('float', 'nqOcc'), gi: property('vec3', 'nqGI'), texN: property('vec3', 'nqTexN'), texK: property('float', 'nqTexK'), flash: property('float', 'nqFlash'), N0: property('vec3', 'nqN0'),
};
/* ---- Baked daylight. Uniforms switch the lighting model at runtime,
   so choosing a different Look does not rebuild the city and character
   pipelines. The hall's chart material alone consumes the extra uv1. ---- */
const PR_PROBE0 = new THREE.Data3DTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1); PR_PROBE0.needsUpdate = true;
const PRT = { lm: cityMap(filteredPlaceholder(GPU_BLACK.clone())), probe: THREE.TSL.texture3D(filteredPlaceholder(PR_PROBE0)) };
const PRU = {
  day: uniform(0),
  on: uniform(0),                                         // 0: sun + sky only; 1: baked light inside the section
  box: uniform(new THREE.Vector4(0, 0, 1, 1)),            // the baked section: x0, z0, x1, z1
  ambHi: uniform(new THREE.Color()), ambLo: uniform(new THREE.Color()),   // sky and ground-bounce irradiance for everything unbaked
  lmRange: uniform(1), pRange: uniform(1),
  gB: uniform(new THREE.Vector4(0, 0, 1, 0)),             // ground map: x0, z0, 1 / size
  pInv: uniform(new THREE.Vector3(1, 1, 1)),              // 1 / the probe texture's width, height, depth
  eO: uniform(new THREE.Vector3()), eC: uniform(new THREE.Vector3(1, 1, 1)), eD: uniform(new THREE.Vector3(1, 1, 1)),   // exterior grid: origin, 1 / cell, counts (x, y, z)
  iO: uniform(new THREE.Vector3()), iC: uniform(new THREE.Vector3(1, 1, 1)), iD: uniform(new THREE.Vector3(1, 1, 1)), iRow: uniform(0),
};
for (const k in PRU) PRU[k].setGroup(renderGroup);
// irradiance from the probe grid at P for a surface facing N: the three cube faces N points into, weighted by N squared
const prCube = (P, N, inK) => {
  const o = mix(PRU.eO, PRU.iO, inK), ic = mix(PRU.eC, PRU.iC, inK), dm = mix(PRU.eD, PRU.iD, inK);
  const q = clampT(P.sub(o).mul(ic), vec3(0), dm.sub(1)).toVar();
  const v = q.z.add(PRU.iRow.mul(inK)).add(0.5).mul(PRU.pInv.y), w = q.y.add(0.5).mul(PRU.pInv.z);
  const face = f => { const t = PRT.probe.sample(vec3(q.x.add(0.5).add(dm.x.mul(f)).mul(PRU.pInv.x), v, w)).level(0).rgb; return t.mul(t); };
  const n2 = N.mul(N);
  return face(select(N.x.greaterThanEqual(0), float(0), float(1))).mul(n2.x).add(face(select(N.y.greaterThanEqual(0), float(2), float(3))).mul(n2.y))
    .add(face(select(N.z.greaterThanEqual(0), float(4), float(5))).mul(n2.z)).mul(PRU.pRange);
};
// A short luminous strip can reflect at one end while its centre is still
// outside the specular lobe. Project the reflection ray onto the emitter,
// clamp it to the actual span and integrate the broad diffuse term at its
// centre. Output is diffuse and specular weight, in linear light.
const nqStrip=Fn(([delta,halfSpan,N,R,rough])=>{
  const d2=dot(delta,delta).toVar();
  const along=clampT(dot(delta,R),0,100);
  const offset=clampT(R.x.mul(along).sub(delta.x),halfSpan.negate(),halfSpan);
  const point=delta.add(vec3(offset,0,0)).toVar();
  const NL=dot(N,delta).mul(THREE.TSL.inverseSqrt(d2.add(.04)));
  const width=rough.mul(rough).mul(.49).add(float(.52).div(d2.add(5))).add(.014);
  const lobe=dot(R,point).mul(THREE.TSL.inverseSqrt(dot(point,point).add(.001)));
  const wedge=max(lobe.oneMinus(),0).div(width);
  const spec=float(1).div(wedge.add(1).pow2()).mul(smoothstep(-.26,.14,NL));
  const wrap=max(NL.mul(.765).add(.235),0);
  return vec2(wrap,spec).mul(float(1).div(d2.mul(.087).add(1)));
}).setLayout({name:'nqStrip',type:'vec2',inputs:[
  {name:'delta',type:'vec3'},{name:'halfSpan',type:'float'},{name:'N',type:'vec3'},
  {name:'R',type:'vec3'},{name:'rough',type:'float'}
]});
function streetReturn(tot,N,ndv,vm,inner){
  const W=positionWorld,q=NQP.rough,skin=NQP.base;
  const nw=normalize(cameraWorldMatrix.mul(vec4(N,0)).xyz).toVar();
  const R=normalize(cameraWorldMatrix.mul(vec4(THREE.TSL.reflect(positionViewDirection.negate(),N),0)).xyz).toVar();
  const opening=clampT(NQP.skyGain,0,1).mul(.72).add(.28);
  const wet=clampT(vm?KIT_WEATHER.x:zRef('uDamp','float'),0,1);
  const occlusion=NQP.occ.mul(inner).mul(opening);
  const fres=ndv.oneMinus().pow2().toVar();
  const cloth=smoothstep(.48,.803,q).mul(NQP.metal.oneMinus());
  // Grazing coat on damp fibres, broad dry response on cloth. The return
  // follows the sky opening, so the wrist rolls out of light under a roof.
  const sky=R.y.mul(.68).add(.32).clamp().pow2();
  const nap=cloth.mul(fres).mul(.31).add(sky.mul(wet.mul(.226).add(.068)));
  const diffuse=smoothstep(-.55,.82,nw.y).mul(vm?.97:.43);
  tot.addAssign(PRU.ambHi.mul(occlusion).mul(PRU.day.mul(-.73).add(1))
    .mul(skin.mul(diffuse).add(nap.mul(.49))));
  const district=smoothstep(26,41,max(abs(W.x),abs(W.z))).oneMinus()
    .mul(smoothstep(6,12,W.y).oneMinus()).mul(clampT(NQN.uNeon.mul(3.6),0,1.3));
  If(district.greaterThan(.002),()=>{
    // A3 and 07 shelter soffits, the cyan fountain and the long row of
    // suspended lamps at each approach. No screen-space highlight follows
    // the player when they turn away.
    const south=smoothstep(-3,3,W.z),signZ=south.mul(2).sub(1);
    const warm=mix(vec3(.397,.785,1),vec3(1,.446,.182),south);
    const cool=vec3(.327,.74,1);
    const lacquer=q.oneMinus().pow2().mul(.57).add(.022)
      .mul(wet.mul(.88).add(.8)).add(NQP.metal.mul(.14)).add(fres.mul(.139));
    const albedo=skin.mul(NQP.metal.mul(-.45).add(1)).mul(vm?.91:.64);
    const glossy=vm?float(0):NQP.coat.x;
    const lens=vm?float(0):NQP.coat.y;
    const clear=mix(q,min(q,.138),glossy.mul(.73));
    const specular=lacquer.add(glossy.mul(.221)).add(lens.mul(.598));
    const sample=(p,span,colour)=>{
      const w=nqStrip(p.sub(W),float(span),nw,R,clear).toVar();
      const beam=albedo.mul(w.x).add(w.y.mul(specular)).mul(colour);
      const dir=vm?ARCHER_LIGHT.axis:zRef('uCastDir','vec3');
      const stop=smoothstep(.324,.887,dot(normalize(p.sub(W)),dir)).mul(NQP.cast.y);
      return beam.mul(stop.mul(-.88).add(1));
    };
    const canopy=signZ.mul(13.38);
    const key=sample(vec3(-3.4,2.74,canopy),1.43,warm);
    const fill=sample(vec3(3.4,2.74,canopy),1.43,cool);
    const back=sample(vec3(0,3.65,0),2.17,vec3(.223,.734,1.17));
    const top=sample(vec3(0,9.65,signZ.mul(17)),13.7,vec3(1.55,1.516,1.394));
    let returnLight=key.add(fill).add(back).add(top);
    if(!vm){
      // Broad shop fronts at the four boundaries of the square. Include
      // their solid angle in the falloff. A thin film on damp canvas and
      // leather has a tighter lobe than the substrate. East/west rows
      // run along Z so evaluate them in a frame with X and Z exchanged.
      const absorb=smoothstep(.473,.792,q).mul(NQP.metal.oneMinus());
      const coating=mix(clear,clear.mul(.57),wet.mul(absorb.mul(-.56).add(1)));
      const sheen=wet.mul(.126).add(specular.mul(1.12)).mul(absorb.mul(-.49).add(1));
      const shop=(p,c,side=false)=>{
        const v=p.sub(W).mul(.265);
        const sample=side?nqStrip(v.zyx,float(4.4),nw.zyx,R.zyx,coating)
          :nqStrip(v,float(4.4),nw,R,coating);
        const w=sample.toVar();
        return albedo.mul(w.x).add(sheen.mul(w.y)).mul(c);
      };
      const fronts=shop(vec3(-6,6.2,42),vec3(1.252,.969,.748))
        .add(shop(vec3(-7,5.5,-42),vec3(.483,1.05,1.47)))
        .add(shop(vec3(-42,7.1,6),vec3(.458,.845,1.25),true))
        .add(shop(vec3(42,5.4,4),vec3(1.395,.531,.342),true));
      returnLight=returnLight.add(fronts.mul(1.257));
    }
    tot.addAssign(returnLight.mul(district).mul(occlusion));
  });
}
// Three's 16 x 16 GGX table fits at the end of row zero. The game
// submits at most 640 neon lights and sixteen nearby points. Each
// entry includes its right neighbour for two-fetch bilinear sampling.
// The source entries are half floats. Conversion to float32 is exact.
function sharedDFG(q,dotNV,table){
  const g=GL_BINS,T=THREE.TSL;
  if(!g.dfg){
    if(table.length!==512)throw Error('Unexpected GGX table');
    for(let j=0;j<256;j++){
      const k=(768+j)*4,h=(j&15)===15?j:j+1;
      for(let b=0;b<2;b++){
        g.data[k+b]=THREE.DataUtils.fromHalfFloat(table[2*j+b]);
        g.data[k+b+2]=THREE.DataUtils.fromHalfFloat(table[2*h+b]);
      }
    }
    g.dfg=true;g.tex.needsUpdate=true;
  }
  const p=T.clamp(T.vec2(q,dotNV).mul(16).sub(.5),0,15).toVar();
  const i=T.ivec2(T.floor(p)),f=T.fract(p).toVar();
  const tap=y=>g.map.load(T.ivec2(i.x.add(y.mul(16)).add(768),0));
  const value=T.mix(tap(i.y),tap(T.min(i.y.add(1),T.int(15))),f.y).toVar();
  return T.mix(value.xy,value.zw,f.x);
}
function fleshScatter({lightDirection,lightColor,reflectedLight}){
  const facing=dot(normalView,lightDirection);
  const reach=vec3(.25,.115,.085).mul(NQP.flesh).toVar();
  const spread=clampT(facing.add(reach).div(reach.add(1)),vec3(0),vec3(1)).sub(clampT(facing,0,1));
  reflectedLight.directDiffuse.addAssign(max(spread,vec3(0)).mul(lightColor).mul(NQP.base).mul(1/Math.PI));
}
class NQLighting extends THREE.PhysicalLightingModel {
  direct(data,builder) {
    // The active light list is fixed so cameras and presets can share
    // pipelines. A large part of a street still lies outside each lamp's
    // finite cone. Reject zero-contribution pixels before shadow filtering
    // and the physical lighting model, including the forward WebGL path.
    const n=data.lightNode,l=n.light;
    if(builder.material.nqKind==='vm'){
      const blocked=l?.isDirectionalLight?NQP.cast.x:
        NQP.cast.y.mul(smoothstep(.293,.891,dot(data.lightDirection,cameraViewMatrix.mul(vec4(ARCHER_LIGHT.axis,0)).xyz)));
      data={...data,lightColor:data.lightColor.mul(blocked.mul(-.94).add(1))};
    }
    if(builder.material.defines.NQ_ZTEX){
      const local=cameraViewMatrix.mul(vec4(zRef('uCastDir','vec3'),0)).xyz;
      const blocked=l?.isDirectionalLight?NQP.cast.x:
        NQP.cast.y.mul(smoothstep(.425,.925,dot(data.lightDirection,local)));
      data={...data,lightColor:data.lightColor.mul(blocked.mul(-.865).add(1))};
      // Light enters skin and leaves past the terminator, red furthest.
      // It is this lamp's own shadowed light on this skin's own colour,
      // so a face in the shade stays in the shade.
      if(!l?.isSpotLight&&!l?.isPointLight)fleshScatter(data);
    }
    if(!l?.isSpotLight&&!l?.isPointLight)return super.direct(data,builder);
    const v=n.getLightVector(builder),range=n.cutoffDistanceNode;
    const skin=builder.material.defines.NQ_ZTEX;
    let inside=dot(v,normalView).greaterThan(skin?length(v).mul(-.2):0)
      .and(range.lessThanEqual(0).or(dot(v,v).lessThan(range.mul(range))));
    if(l.isSpotLight)inside=inside.and(dot(data.lightDirection,THREE.TSL.lightTargetDirection(l)).greaterThan(n.coneCosNode));
    If(inside,()=>{super.direct(data,builder);if(skin)fleshScatter(data)});
  }
  indirect(builder) {   // sky visibility and envK scale the ambient and the env map
    const c = builder.context, mat=builder.material;
    // Rough, occluded surfaces should never inherit a bright sky from across a wall.
    const cavity=smoothstep(.03,.81,NQP.occ).mul(.86).add(.14);
    if ((!mat.map && (mat.nqKind==='static'||mat.nqKind==='vm'))||mat.defines.NQ_STREET||mat.defines.NQ_ZTEX) {
      const ray=normalize(cameraWorldMatrix.mul(vec4(THREE.TSL.reflect(positionViewDirection.negate(),normalView),0)).xyz);
      if(mat.defines.NQ_ZTEX){
        const coat=NQP.coat;
        const lobe=mix(NQP.rough,min(.187,NQP.rough),coat.x.mul(.66));
        const place=localRadiance(positionWorld,ray,lobe,c.radiance).toVar();
        c.radiance.assign(place);
        const f=clampT(dot(positionViewDirection,normalView),0,1).oneMinus();
        const fres=f.pow2().mul(f.pow2()).mul(.327).add(.036);
        const gloss=coat.x.mul(1.86).add(coat.y.mul(3.21));
        c.reflectedLight.indirectSpecular.addAssign(place.mul(cavity).mul(fres).mul(gloss));
      }else c.radiance.assign(localRadiance(positionWorld,ray,NQP.rough,c.radiance));
    }
    c.radiance.mulAssign(cavity);
    If(PRU.day.greaterThan(.5),()=>{
      const lum=dot(NQP.gi,vec3(.3,.59,.11)),sky=dot(PRU.ambHi,vec3(.3,.59,.11));
      c.irradiance.assign(NQP.gi);
      c.iblIrradiance.assign(vec3(0));
      c.radiance.mulAssign(NQP.envK.mul(clampT(lum.div(max(sky,.0001)),.018,1)));
    }).Else(()=>{
      c.iblIrradiance.mulAssign(NQP.envK.mul(.25).mul(NQP.occ));
      c.radiance.mulAssign(NQP.envK.mul(mix(1,NQP.occ,.6)));
      c.irradiance.mulAssign(NQP.occ.mul(NQP.skyGain));
    });
    super.indirect(builder);
    if(mat.nqKind==='turf'||mat.defines.NQ_CARDS||(!mat.map&&mat.nqKind==='static')){
      // Thousands of tiny, randomly oriented leaves occlude one another
      // at grazing angles. Suppress the continuous white sheet that the
      // ground plane's specular lobe would otherwise lay across a lawn.
      const light=c.reflectedLight;
      const fiber=mat.nqKind==='turf'?float(.62):mat.defines.NQ_CARDS?float(.26):NQP.nap;
      const glint=fiber.mul(NQP.wetRefl.mul(-.71).add(1)).oneMinus();
      light.directSpecular.mulAssign(glint);
      light.indirectSpecular.mulAssign(glint);
    }
  }
}
// per-body values of the infected live on the mesh (rig.js), so one compiled pipeline serves every zombie, shadow pass included.
// The arrays need a fixed name: WGSL names an unnamed array uniform after a fresh node id, which made each body's shader unique.
const Z_ARRAYS = new Set(['uPT', 'uPS', 'uPE', 'uHide', 'uMarks']);
const zRef = (k, t) => { const r = reference('userData.u.' + k + '.value', t); return Z_ARRAYS.has(k) ? r.setName('z_' + k) : r; };
// The same goes for three's skinning, which reads each skeleton's bones through an unnamed buffer: every body compiled its own
// vertex program for every pass it entered (world, mirror, each shadow-casting lamp), a ~30 ms stall mid-wave each time. With a
// fixed name all bodies share one program per pass; each mesh still binds its own bone matrices.
{ const set = THREE.ReferenceNode.prototype.setNodeType;
  THREE.ReferenceNode.prototype.setNodeType = function (t) { if (this.name === null && this.property === 'skeleton.boneMatrices') this.name = 'boneMatrices'; return set.call(this, t); }; }
const GRASS_RANGE = uniform(33);
// Vertex columns live on the geometry, so all dynamic batches can share a
// graph regardless of their instance count. This is the same affine transform
// for viewmodels, world objects, shadows, normals and the plaza projector.
const batchPosition=Fn(()=>{
  const t=THREE.TSL;
  const m=t.mat4(attribute('iX','vec4'),attribute('iY','vec4'),attribute('iZ','vec4'),attribute('iOrigin','vec4'));
  t.normalLocal.assign(t.transformNormal(t.normalLocal,m));
  return m.mul(vec4(positionLocal,1)).xyz;
})();
// World instances carry affine matrices. Use the spare last row to
// bend a shaft in both colour and shadow passes. Its displacement
// and first derivative vanish together at the entry point. The row
// is (0,0,0,1) on rigid objects. The viewmodel stays on batchPosition.
const worldBatchPosition=Fn(()=>{
  const bend=vec3(attribute('iX','vec4').w,attribute('iY','vec4').w,attribute('iZ','vec4').w);
  const free=max(0,attribute('iOrigin','vec4').w.sub(positionLocal.y));
  return batchPosition.add(bend.mul(free.mul(free)));
})();

// A separate pair of light views for the near-field rig. The world shadow
// map covers a whole block. Here a texel spans 1.9 millimetres.
const ARM_TILE=1024, ARM_SPAN=1.94;
function makeArcherLight(){
  const size=ARM_TILE*2;
  const depth=new THREE.DepthTexture(size,ARM_TILE,THREE.UnsignedIntType);
  depth.compareFunction=THREE.LessEqualCompare;
  depth.minFilter=depth.magFilter=THREE.LinearFilter;
  const target=new THREE.RenderTarget(size,ARM_TILE,{depthTexture:depth,format:THREE.RedFormat});
  target.texture.name='Archer occlusion';
  const material=new THREE.MeshBasicNodeMaterial({colorWrite:false,side:THREE.DoubleSide,fog:false});
  material.positionNode=batchPosition;
  const half=ARM_SPAN*.5;
  const light=new THREE.OrthographicCamera(-half,half,half,-half,.1,4.1);
  light.coordinateSystem=renderer.coordinateSystem;light.updateProjectionMatrix();
  const world=new THREE.Scene();
  world.matrixWorldAutoUpdate=false;
  return {world,depth,light,target,material,
    solar:uniform(new THREE.Matrix4()),local:uniform(new THREE.Matrix4()),
    axis:uniform(new THREE.Vector3()),sky:uniform(new THREE.Vector3()),
    center:new THREE.Vector3(),scratch:new THREE.Vector3(),
    pole:new THREE.Vector3(0,1,0),turn:new THREE.Quaternion(),
    gain:uniform(new THREE.Vector2(0,0)),casts:0};
}
const ARCHER_LIGHT=makeArcherLight();
function archerOcclusion(W,N){
  const texel=vec2(.5/ARM_TILE,1/ARM_TILE);
  const cast=(matrix,dir,right)=>{
    const ndl=clampT(dot(dir,N),0,1).toVar();
    const bias=N.mul(ndl.oneMinus().mul(.00236).add(.0008)).add(dir.mul(.00143));
    const clip=matrix.mul(vec4(W.add(bias),1)).xyz.toVar();
    const uv=clip.xy.mul(vec2(.25,-.5)).add(vec2(right ? .75 : .25,.5));
    const d=NQ_BACKEND==='webgpu'?clip.z:clip.z.mul(.5).add(.5);
    // Move each PCF tap along the tangent plane. Otherwise a neighbouring
    // texel on a curved knuckle can shadow its own lit surface. Depth
    // spans four metres, and texture rows run opposite camera Y.
    const normal=matrix.mul(vec4(N,0)).xy;
    const slope=normal.mul(vec2(1,-1)).mul((ARM_SPAN*ARM_SPAN)/(8*ARM_TILE)).div(max(.28,ndl)).toVar();
    const tap=(x,y)=>texture(ARCHER_LIGHT.depth,uv.add(texel.mul(vec2(x,y)))).compare(d.add(dot(slope,vec2(x,y))));
    const span=right ? 1.03 : .668;
    const sum=tap(-span,-span).add(tap(-span,span)).add(tap(span,-span)).add(tap(span,span));
    const border=smoothstep(.914,.99,max(abs(clip.x),abs(clip.y))).oneMinus();
    const penumbra=sum.mul(.25).oneMinus();
    return smoothstep(.033,.963,penumbra).mul(border);
  };
  NQP.cast.assign(vec2(0));
  If(ARCHER_LIGHT.gain.x.greaterThan(0),()=>{
    NQP.cast.assign(vec2(cast(ARCHER_LIGHT.solar,ARCHER_LIGHT.sky,false),cast(ARCHER_LIGHT.local,ARCHER_LIGHT.axis,true)).mul(ARCHER_LIGHT.gain));
  });
  NQP.occ.mulAssign(dot(NQP.cast,vec2(-.128,-.189)).add(1));
}
let ZOMBIE_POSITION = null;
function facadeProgram(m){
  const d=m.defines;
  return m.nqKind==='static'&&!m.map&&!d.NQ_TREE&&!d.NQ_CARDS&&!d.NQ_STONE&&!d.NQ_STREET&&!d.NQ_CAR;
}
function roadProgram(m){
  return facadeProgram(m)&&!m.defines.NQ_LM&&!m.defines.NQ_PARK;
}
class NQMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(kind) {
    super({ roughness: 0.7, metalness: 0 });
    this.nqKind = kind; this.defines = {}; this.fog = false; this.lights = true;
    this.roughnessNode = NQP.rough; this.metalnessNode = NQP.metal;
    const zp = kind === 'zombie', inst = kind === 'inst' || kind === 'vm';
    if(inst)this.positionNode=kind==='vm'?batchPosition:worldBatchPosition;
    // One position node for every infected body (rig.js makes a material per body). The shadow pass borrows each object's
    // positionNode onto its one shared depth material and keys that material's program on the borrowed node, so a node built
    // per material gave every zombie its own shadow program per light: compiled when it first stepped into a lamp, mid-wave.
    if (zp) this.positionNode = ZOMBIE_POSITION || (ZOMBIE_POSITION = Fn(() => {   // a lost head, jaw or helmet: its triangles collapse to a point
      const pi = int(attribute('part', 'float').add(0.5));
      const tag=attribute('color','vec4').w,drive=zRef('uPE','vec3');
      const sway=max(0,tag.negate());
      const motion=drive.element(int(6)).mul(sway).toVar();
      const st=attribute('uv','vec2');
      If(tag.equal(5),()=>{
        const lift=select(st.y.lessThan(0),drive.element(int(8)),drive.element(int(9)));
        motion.addAssign(lift.mul(st.x));
        // Advance the margins over the high point of the convex cornea.
        const forward=THREE.TSL.normalLocal;
        motion.addAssign(forward.mul(abs(st.x)).mul(.19).mul(length(lift)));
      });
      If(tag.greaterThan(5.5).and(tag.lessThan(7.125)),()=>{
        motion.addAssign(drive.element(int(6)).mul(st.y.mul(st.y)).mul(.72));
      });
      return select(zRef('uHide', 'float').element(pi).greaterThan(0.5), vec3(0), positionLocal.add(motion));
    })());
    else if(kind==='turf'){
      // Only a blade's flexible length moves. The six species carry
      // the same height and wind attributes, at different densities.
      this.positionNode=Fn(()=>{
        const p=batchPosition.toVar(), nqm=attribute('nqm','vec2'), t=NQN.uTime;
        const a=nqm.x, wind=NQN.uWind, d=length(p.xz.sub(cameraPosition.xz));
        const gust=sin(dot(p.xz,vec2(.912,.44)).sub(t.mul(2.36)));
        const bend=wind.mul(gust.mul(.59).add(.76)).add(.047);
        const tip=sin(p.z.mul(12).add(t.mul(4.113))).mul(.196).mul(wind.add(.13));
        const lift=smoothstep(GRASS_RANGE.mul(.664),GRASS_RANGE,d).oneMinus();
        p.x.addAssign(bend.add(tip).mul(a).mul(.215).mul(lift));
        p.z.addAssign(gust.mul(.056).mul(wind).mul(a).mul(lift));
        p.y.assign(mix(-.05,p.y.sub(bend.mul(bend).mul(.033).mul(a)),lift));
        return p;
      })();
    }
    else if (!inst) this.positionNode = Fn(() => {   // foliage (and the blossom cards): a slow lean downwind plus a quick leaf flutter
      const p = positionLocal.toVar(), nqm = attribute('nqm', 'vec2');
      const D0 = this.defines, on = D0.NQ_CARDS ? float(1) : D0.NQ_TREE ? nqm.x : stepT(13.5, nqm.y).mul(stepT(nqm.y, 14.5));   // NQ_TREE: nqm.x is the leaf mask
      const t=NQN.uTime;
      // The lower edge of a cherry spray is on the twig. Only the outer
      // edge can flex. Preserve the separate wind weighting of lake trees.
      const flex=D0.NQ_CARDS?select(nqm.y.greaterThan(35.5),float(1),nqm.y.mul(-.249)):on;
      const hk=smoothstep(1.2,4.5,p.y).mul(flex);
      if(D0.NQ_TREE) {
        // Give the entire connected branch the same bend. Faster flutter
        // is weighted from the stem outwards so every leaf stays attached.
        const flex=smoothstep(26.081,26.307,nqm.y);
        const root=smoothstep(.32,4.61,p.y).mul(NQN.uWind.add(.128));
        const sway=sin(t.mul(1.456).add(p.x.mul(.456)).add(p.z.mul(.61)));
        const pulse=sin(t.mul(3.923).add(p.x.mul(5.22)).add(p.y.mul(3.868)));
        const drift=root.mul(flex).mul(pulse);
        const bent=vec3(sway.mul(.062).mul(root).add(drift.mul(.017)),
          drift.mul(.022),root.mul(.021).mul(sway).add(drift.mul(.008)));
        const branch=stepT(26.035,nqm.y);
        p.addAssign(bent.mul(branch));
        // Retain the original short sway for clipped shrubs.
        return p.add(vec3(sin(t.add(p.z)).mul(.044),0,sway.mul(.026))
          .mul(hk).mul(branch.oneMinus()).mul(NQN.uWind));
      }
      // Material 35 stores cloth slack in nqm.x. Seams at mast fittings stay pinned.
      if (this.nqKind === 'static' && !this.map && !D0.NQ_PARK && !D0.NQ_LM) {
        If(nqm.y.equal(23).and(p.x.greaterThan(228)).and(p.y.lessThan(-.51)),()=>{
          p.y.addAssign(basinWaves(p.xz,t));
        });
        const cloth = stepT(34.5, nqm.y).mul(stepT(nqm.y, 35.5)).mul(nqm.x);
        const billow = sin(t.mul(1.95).add(p.z.mul(1.53)).add(p.x.mul(2.1)));
        p.y.addAssign(billow.mul(NQN.uWind.add(0.28)).mul(cloth).mul(0.085));
        // The top of a noren has zero slack. Its lower edge trails the gust.
        const drift=sin(t.mul(1.3).add(p.z.mul(.81))).mul(.052).add(.059);
        p.z.addAssign(drift.mul(NQN.uWind).mul(cloth));
        p.x.addAssign(billow.mul(.036).mul(NQN.uWind).mul(cloth));
        return p;
      }
      const lean = NQN.uWind.mul(sin(t.mul(0.8).add(p.x.mul(0.11)).add(p.z.mul(0.09))).mul(0.45).add(0.55));
      return p.add(vec3(lean.mul(0.16).mul(hk), 0, 0)).add(vec3(sin(t.mul(6.3).add(p.y.mul(4.1)).add(p.x.mul(2.7))), sin(t.mul(5.1).add(p.z.mul(3.3))).mul(0.5), cos(t.mul(5.7).add(p.x.mul(3.9))))
        .mul(0.014).mul(NQN.uWind.add(0.35)).mul(hk));
    })();
    this.normalNode = Fn(() => {   // derivative bump from the procedural height (view space), then the Ultra photo normals
      // Grass lighting uses the same authored canopy normal on either side.
      if(kind==='turf')return THREE.TSL.normalViewGeometry;
      const n=materialNormal.toVar(),sp=positionView,dpx=dFdx(sp),dpy=dFdy(sp);
      if(zp&&this.defines.NQ_ZTEX){
        n.assign(select(attribute('color','vec4').w.greaterThan(6.5),THREE.TSL.normalViewGeometry,n));
      }
      const coated=kind==='vm'||zp&&this.defines.NQ_ZTEX||facadeProgram(this);
      const dhx=coated?dFdx(NQP.bump).add(NQP.filmSlope.x):dFdx(NQP.bump);
      const dhy=coated?dFdy(NQP.bump).add(NQP.filmSlope.y):dFdy(NQP.bump);
      const r1 = cross(dpy, n), r2 = cross(n, dpx), det = dot(dpx, r1);
      If(abs(det).greaterThan(1e-9), () => { n.assign(normalize(abs(det).mul(n).sub(sign(det).mul(dhx.mul(r1).add(dhy.mul(r2)))))); });
      if (zp && this.defines.NQ_ZTEX) {
        // The oral and eye patches have their own analytic normals.
        const tag=attribute('color','vec4').w;
        n.assign(select(tag.greaterThan(1.5).and(tag.lessThan(6.5)),THREE.TSL.normalViewGeometry,n));
      }
      if (!zp && kind !== 'vm') If(NQP.texK.greaterThan(0), () => { n.assign(normalize(n.add(cameraViewMatrix.mul(vec4(NQP.texN.sub(NQP.N0), 0)).xyz.mul(NQP.texK)))); });
      return n;
    })();
    this.emissiveNode = Fn(() => {
      const N = normalView, ndv = clampT(dot(N, positionViewDirection), 0, 1);
      const rim = pow(ndv.oneMinus(), 3).mul(kind === 'vm' ? 0.25 : 1);
      const inner=zp&&this.defines.NQ_ZTEX?select(abs(attribute('color','vec4').w.sub(2.5)).lessThan(.65),float(.12),float(1)):float(1);
      const tot = NQP.emis.add(NQN.uRimCol.mul(rim).mul(inner).mul(0.35).add(NQP.base.mul(NQN.uRimCol).mul(1.6).mul(rim).mul(0.6)).mul(NQP.rimK)).toVar();
      if(kind==='vm'||zp)streetReturn(tot,N,ndv,kind==='vm',inner);
      if(kind==='vm'){
        // Light returned by the chest and the open side of the weapon.
        // Bias rough cloth at grazing angles, keeping the metalwork dark
        // between its specular highlights. The contact pass follows this.
        const side=dot(N,vec3(.659,.671,.338)).mul(.46).add(.563);
        const fiber=smoothstep(.47,.78,NQP.rough).mul(NQP.metal.oneMinus());
        const wrap=mix(1,NQP.skyGain,.567).mul(side.mul(.78).add(.545));
        const reflected=mix(PRU.ambLo,PRU.ambHi,side);
        const bounce=reflected.mul(PRU.day.mul(-.784).add(1.063)).add(vec3(.028,.025,.019));
        const sheen=ndv.oneMinus().mul(ndv.oneMinus()).mul(fiber).mul(.031);
        tot.addAssign(bounce.mul(wrap).mul(NQP.base.add(sheen)).mul(NQP.occ));
      }
      if (zp) {   // readability: a soft camera-side fill that fades with distance, and the city's neon edging the silhouette
        const zd = length(positionWorld.sub(cameraPosition));
        const near=smoothstep(1.9,7,zd).oneMinus();
        const fill=ndv.mul(.56).add(.44).mul(NQP.occ).mul(smoothstep(8,38,zd).oneMinus());
        const direction=dot(N,vec3(-.414,.697,.586)).mul(.48).add(.53);
        // Soft bounce on the cheek and temple. Anchor the reflected lobe
        // to the sky opening behind the actor as well as the observer.
        const skin=zp&&this.defines.NQ_ZTEX?clampT(attribute('color','vec4').w,0,1):float(0);
        const wrap=mix(1,NQP.skyGain,.49).mul(skin.mul(.57).add(1));
        const fillTone=mix(vec3(1),vec3(1.1,.978,.906),skin);
        tot.addAssign(NQP.base.mul(NQN.uZFill).mul(fillTone).mul(fill).mul(wrap).mul(direction.mul(1.938).add(.826)));
        // Continuous reflected colour follows the silhouette. At arm's length
        // favour real lights, preserving the long-range cue in darker Looks.
        const rz=pow(ndv.oneMinus(),3.4).mul(smoothstep(-.58,.26,N.y))
          .mul(near.mul(-.48).add(.79)).mul(NQP.occ);
        const ref=mix(vec3(.82,.425,.52),vec3(.35,.717,.837),smoothstep(-.75,.75,N.x));
        tot.addAssign(ref.mul(rz).mul(NQN.uZRim).mul(inner));
        // Keep the face, recessed details and distant silhouettes subdued.
        // No separate outline pass or change to the street's bloom.
        const edge=ndv.oneMinus().pow2().mul(smoothstep(-.45,.35,N.y))
          .mul(near.oneMinus()).mul(smoothstep(18,30,zd).oneMinus());
        tot.addAssign(vec3(.29,.78,1).mul(marketEdge).mul(edge).mul(inner).mul(NQP.occ));
      }
      if (kind !== 'vm'&&!zp) If(NQP.wetRefl.greaterThan(0).and(NQN.uReflOn.greaterThan(0.5)), () => {
        // the street mirrored (r3.js renderReflection), rippled by the bumped normal; rows run top-down here, so v offsets flip
        const wn = normalize(cameraWorldMatrix.mul(vec4(N, 0)).xyz);
        // Reproject the actual world point through the last mirror pose.
        const clip = REFLECT.mirror.mul(vec4(positionWorld.x,0,positionWorld.z,1));
        const basin=stepT(228.1,positionWorld.x).mul(stepT(positionWorld.y,-.68));
        const distortion=mix(vec2(.012,.021),vec2(.074,.129),basin);
        const uv=clip.xy.div(max(clip.w,.01)).mul(vec2(.5,-.5)).add(.5).toVar();
        const suv=uv.add(wn.xz.mul(distortion)).toVar();
        const coat=float(0).toVar();
        if(this.defines.NQ_PAVERS)If(NQP.streetPool.greaterThanEqual(0),()=>{
          const water=NQP.streetPool;
          // Both the old and new ray must use the last rendered mirror
          // pose. World-axis UV offsets made the ripples turn with us.
          const eye=normalize(positionWorld.sub(cameraPosition));
          const R=THREE.TSL.reflect(eye,wn).toVar();
          const flat=vec3(eye.x,eye.y.negate(),eye.z);
          const bend=REFLECT.mirror.mul(vec4(R.sub(flat),0)).toVar();
          const shift=bend.xy.sub(bend.w.mul(uv.sub(.5)).mul(vec2(2,-2))).mul(vec2(.5,-.5));
          const slope=shift.div(length(shift).mul(5.7).add(1));
          suv.assign(uv.add(slope.mul(water.mul(.189).add(.057))));
          coat.assign(smoothstep(.048,.81,NQP.wetRefl));
          canopyLight(tot,positionWorld,wn,R,water,NQP.wetRefl);
        });
        const border=min(suv,suv.oneMinus());
        const visible=smoothstep(.003,.046,min(border.x,border.y)).mul(stepT(.01,clip.w));
        const fres = pow(ndv.oneMinus(), 5).mul(0.96).add(0.04);
        const str = clampT(NQP.wetRefl, 0, 1).oneMinus().mul(0.026).add(0.003).mul(coat.mul(-.44).add(1));   // wet asphalt stretches lights into streaks
        const tap = at => TEXN.refl.sample(at).setUpdateMatrix(false).rgb;
        const rc = tap(suv).mul(0.34).add(tap(suv.sub(vec2(0, str))).mul(0.26))
          .add(tap(suv.sub(vec2(0, str.mul(2.2)))).mul(0.22)).add(tap(suv.add(vec2(0, str))).mul(0.18));
        // kept faint, and the mirrored lights capped below the lens streak threshold: the street should hint at what stands
        // on it, not lay a second row of lamps across the floor
        const shoulder=rc.div(max(max(rc.r,max(rc.g,rc.b)).sub(.48),0).mul(.62).add(1));
        const contact=smoothstep(.02,.58,NQP.occ).mul(.78).add(.22);
        const energy=mix(mix(.135,.61,fres),mix(.233,.824,fres),coat);
        tot.addAssign(shoulder.mul(visible).mul(contact).mul(NQP.wetRefl).mul(energy));
      });
      return tot;
    })();
  }
  customProgramCacheKey() { const d = this.defines; return 'nqg-' + this.nqKind + (d.NQ_WALL ? '-wall' : d.NQ_PAVERS ? '-pavers' : d.NQ_STREET ? '-street' : '') + (d.NQ_TRANSIT ? '-atlas' : '') + (d.NQ_ZTEX ? '-tex' : '') + (d.NQ_CARDS ? '-cards' : '') + (d.NQ_TREE ? '-tree' : '') + (d.NQ_STONE ? '-stone' : '') + (d.NQ_CAR ? '-car' : '') + (d.NQ_MAPGLOW ? '-glow' + d.NQ_MAPGLOW : '') + (d.NQ_LM ? '-lm' : d.NQ_PARK ? '-park' : ''); }
  setupLightingModel() {
    const model=new NQLighting();
    if(GL_BINS)model.sharedDFG=sharedDFG;
    return model;
  }
  setupDiffuseColor(builder) { nqSurface(this, builder); }
  setupOutput(builder, out) { return super.setupOutput(builder, nqFog(this, out)); }
}

/* ---- the surface: material id -> albedo, roughness, metal, emission, bump ---- */
// A set is shared by the renderer and the geometry audit. The direct
// finish controls for bows and pickups live outside the city switch.
const SURFACE_IDS={
  pavers:[2,3],wall:[1,9],
  wreck:[4,10,15,25],
  park:[0,4,8,11,12,13,14,15,16,17,19,20,28,30],
  stalls:[0,4,8,10,11,13,15,30,35,43,46,47,48,49,50,51],
  city:[0,4,8,10,11,12,13,15,16,17,19,20,21,22,23,24,28,29,30,35,36,37,38,39,41,42,43,44,45,49,52,54],
  inst:[0,4,6,7,47,48,49,57,58,59,60],
  vm:[0,4,7,40,41,42,43,44,45,46,50,51,53,54,55,56]
};
function surfaceIDs(material,object){
  const D=material.defines;
  if(D.NQ_PAVERS)return SURFACE_IDS.pavers;
  if(D.NQ_WALL)return SURFACE_IDS.wall;
  if(D.NQ_CAR)return SURFACE_IDS.wreck;
  if(D.NQ_LM||D.NQ_PARK)return SURFACE_IDS.park;
  if(material.nqKind==='vm'||material.nqKind==='inst')return SURFACE_IDS[material.nqKind];
  if(material.nqKind==='static'&&!material.map&&!D.NQ_TREE&&!D.NQ_STREET&&!D.NQ_CARDS&&!D.NQ_STONE)
    return object.isBatchedMesh?SURFACE_IDS.stalls:SURFACE_IDS.city;
  return null;
}
function nqSurface(material, builder) {
  const kind = material.nqKind, D = material.defines, zp = kind === 'zombie', vm = kind === 'vm', inst = kind === 'inst' || vm, city = !zp && !vm;
  // A scan uses exactly one finish. The untextured wrecks only use
  // four. Skip impossible graph branches at build time, before the driver
  // compiles the world, mirror, and cube variants of each material.
  const fixed = zp ? (D.NQ_ZTEX ? 25 : 6) : D.NQ_TREE ? 26 : D.NQ_STONE ? 27 :
    D.NQ_STREET || D.NQ_CARDS || kind==='turf' ? 0 : null;
  const facadeOn=facadeProgram(material);
  const geo = builder.geometry, ca = geo.getAttribute('color');
  const col = ca ? (ca.itemSize === 4 ? attribute('color', 'vec4') : vec4(attribute('color', 'vec3'), 1)) : vec4(0, 0, 0, 1);
  const W = positionWorld, N0 = NQP.N0, T = NQN.uTime;
  N0.assign(normalWorldGeometry);NQP.nap.assign(0);
  const bodyTint=zp?zRef('uPT','vec3'):null,bodySkin=zp?zRef('uPS','vec3'):null;
  const tint = vec3(1).toVar(), skin = vec3(0.5).toVar(), iemit = vec3(0).toVar(), flash = NQP.flash; flash.assign(0);
  const C = vec4(col.rgb, 1).toVar(), mat = float(0).toVar(), mx = float(0).toVar(); let part = float(0);
  const roomUV=vec3(-1).toVar();
  if (zp) {
    NQP.coat.assign(vec2(0));
    part = attribute('part', 'float');
    const pi = int(part.add(0.5));
    C.assign(col); mx.assign(col.a); mat.assign(D.NQ_ZTEX ? 25 : 6);
    tint.assign(bodyTint.element(pi)); skin.assign(bodySkin.element(pi)); if(!D.NQ_ZTEX)iemit.assign(zRef('uPE', 'vec3').element(pi)); flash.assign(zRef('uFlash', 'float'));
  } else {
    const nqm = attribute('nqm', 'vec2'); mx.assign(nqm.x); mat.assign(nqm.y);
    if(facadeOn)If(mx.lessThan(-3.99),()=>{
      const packed=mx.negate().sub(4).toVar();
      roomUV.assign(vec3(fract(packed),fract(mat).mul(4),floor(packed).add(2)));
      mat.assign(floor(mat));mx.assign(0);
    });
    // car paint and tree tone only: the colour three carries per instance (InstancedMesh) or per batched object (BatchedMesh: the wrecks, the trees)
    if (builder.object.instanceColor) If(mat.greaterThan(24.5).and(mat.lessThan(26.5)), () => { C.rgb.mulAssign(varyingProperty('vec3', 'vInstanceColor')); });
    else if (builder.object.isBatchedMesh && builder.object._colorsTexture) If(mat.greaterThan(24.5).and(mat.lessThan(26.5)), () => { C.rgb.mulAssign(varyingProperty('vec4', 'vBatchColor').rgb); });
  }
  if (inst) { const t = attribute('iTint', 'vec4'); tint.assign(t.rgb); flash.assign(t.a); iemit.assign(attribute('iEmit', 'vec3')); skin.assign(attribute('iSkin', 'vec3')); }
  const dynK = vm ? NQN.uDynVM : NQN.uDyn;
  const base = NQP.base; base.assign(C.rgb.mul(tint));
  const hasMap = !!material.map, mapS = hasMap ? materialReference('map', 'texture') : null, nqTex = hasMap ? mapS.rgb : vec3(1);
  if (hasMap) base.mulAssign(nqTex);
  const emis = NQP.emis; emis.assign(base.mul(mx).mul(NQN.uNeon).add(iemit.mul(dynK)));
  if (D.NQ_MAPGLOW) {   // the model's painted neon (saturated cyan/teal texels) lights up like the city's signs
    const cy = smoothstep(0.06, 0.22, min(nqTex.g, nqTex.b).sub(nqTex.r)).mul(smoothstep(0.12, 0.35, max(nqTex.g, nqTex.b)));
    emis.addAssign(nqTex.mul(cy).mul(+D.NQ_MAPGLOW).mul(NQN.uNeon));
  }
  const rough = NQP.rough, metal = NQP.metal, rimK = NQP.rimK, envK = NQP.envK, bumpH = NQP.bump, wetRefl = NQP.wetRefl, nqOcc = NQP.occ;
  rough.assign(0.72); metal.assign(0); rimK.assign(0); envK.assign(NQN.uEnvK); bumpH.assign(0); wetRefl.assign(0); nqOcc.assign(1);
  if(facadeOn)NQP.filmSlope.assign(vec2(0));
  if(D.NQ_PAVERS)NQP.streetPool.assign(-1);
  const nqTL = float(-1).toVar(), nqTS = float(0).toVar(), nqIn = float(0).toVar();
  const footprints=vec2(0).toVar(),snowWear=float(0).toVar();
  const lit = vec4(0).toVar();   // fallen litter density here: x cherry petals, y leaves (r3.js buildOcclusion bakes it)
  if (city) {   // baked occlusion: how much open sky this spot sees; inside a walk-in room it is dry and evenly lit
    const B = NQN.uOccB;
    If(B.z.greaterThan(0), () => {
      const field=TEXN.occ.sample(W.xz.add(N0.xz.mul(.4)).sub(B.xy).mul(B.zw)).depth(int(0)).toVar();
      const a=field.r.toVar();
      footprints.assign(field.ba.mul(smoothstep(.09,.74,W.y).oneMinus()));
      a.assign(mix(a, 1, smoothstep(0, 14, W.y).mul(a)));
      nqOcc.assign(mix(a, 1, stepT(0.5, N0.y).mul(stepT(1.2, W.y))));
      const roof = TEXN.occ.sample(W.xz.add(N0.xz.mul(0.3)).sub(B.xy).mul(B.zw)).depth(int(0)).g.mul(25.5);
      nqIn.assign(stepT(max(W.y.add(.05),float(.1)), roof));
      // A ceiling alone says little about a corner. Modulate covered fill by
      // distance from the shoji, the sill and the floor-to-wall joint.
      const hallEdge=min(float(7.5).sub(abs(W.x)),float(4).sub(abs(W.z.sub(219))));
      const edgeAO=smoothstep(-.12,.012,hallEdge).mul(smoothstep(.012,.66,hallEdge).oneMinus())
        .mul(smoothstep(1.14,1.92,W.y).oneMinus()).mul(smoothstep(1,1.16,W.y));
      nqOcc.assign(mix(nqOcc,edgeAO.mul(-.39).add(.82),nqIn));
      nqOcc.mulAssign(footprints.x.mul(-.31).add(1));
      lit.assign(TEXN.occ.sample(W.xz.sub(B.xy).mul(B.zw)).depth(int(1)));
    });
  }
  NQP.gi.assign(vec3(0));
  If(PRU.day.greaterThan(.5),()=>{
    // Open-sky diffuse plus an indirect floor from the surrounding masonry.
    // Even the shaded side of a street receives light from its opposite wall.
    const sky=mix(PRU.ambLo,PRU.ambHi,N0.y.mul(.5).add(.5));
    const ambient=sky.mul(nqOcc.mul(.77).add(.23))
      .add(PRU.ambLo.mul(smoothstep(.7,16,W.y).oneMinus()).mul(nqOcc.mul(-.37).add(.62)));
    NQP.gi.assign(ambient);
    const B=PRU.box,edge=smoothstep(0,5,min(min(W.x.sub(B.x),B.z.sub(W.x)),min(W.z.sub(B.y),B.w.sub(W.z))));
    const weight=edge.mul(PRU.on).toVar();
    If(weight.greaterThan(0),()=>{
      // The diffuse field already holds the exact rain mask in layer
      // zero. Sample at cell centres for the same nearest roof without
      // binding a seventeenth fragment texture on the Ultra rig pass.
      const cell=floor(W.xz.sub(NQN.uOccB.xy).mul(2)).add(.5).mul(.5).mul(NQN.uOccB.zw);
      const roof=TEXN.occ.sample(cell).depth(int(0)).level(0).g.mul(25.5);
      const inK=city?nqIn:stepT(max(W.y,float(.1)),roof),P=vm?cameraPosition:W;
      const baked=prCube(P.add(N0.mul(.3)),N0,inK).toVar();
      if(facadeOn){
        If(N0.y.greaterThan(.6).and(W.y.lessThan(.12)).and(nqIn.lessThan(.5)),()=>{
          const t=PRT.lm.sample(W.xz.sub(PRU.gB.xy).mul(PRU.gB.z).mul(.5)).level(0).rgb;
          baked.assign(t.mul(t).mul(PRU.lmRange));
        });
        if(D.NQ_LM){
          const u1=attribute('uv1','vec2');
          If(u1.x.greaterThanEqual(0),()=>{
            const t=PRT.lm.sample(u1).level(0).rgb;
            baked.assign(t.mul(t).mul(PRU.lmRange));
          });
        }
      }
      NQP.gi.assign(mix(ambient,baked,weight));
    });
  });
  // Material branches share this clamped value. Hoist its assignment
  // before the first branch so later materials never read a zero temporary.
  const wetK = (zp?zRef('uDamp','float'):NQN.uWet.mul(nqIn.oneMinus())).toVar(), wet1 = clampT(wetK, 0, 1).toVar();
  const fcW = select(abs(N0.x).greaterThan(0.5), vec2(W.z, W.y), vec2(W.x, W.y)).toVar();
  const M = (a, b) => mat.greaterThan(a).and(mat.lessThan(b));
  const streak = float(0).toVar();   // rain streaks down walls: only facades, corrugated, glass, car paint and cast concrete pay for them
  if(fixed===null) If(M(0.5, 1.5).or(M(7.5, 11.5)).or(M(15.5, 16.5)), () => { streak.assign(vn(vec2(fcW.x.mul(3.1), fcW.y.mul(0.08).sub(T.mul(0.02)))).mul(vn(vec2(fcW.x.mul(11.7), fcW.y.mul(0.3)))).mul(nqIn.oneMinus())); });
  const pud2 = (s, k, wide) => max(smoothstep(...wide, vn(W.xz.mul(s))), smoothstep(0.8, 0.5, nqOcc).mul(k));
  // petals and leaves lying where the trees dropped them, in drifts; pb: a light scatter of petals everywhere (the gardens)
  const litter = (pb = 0) => {
    const pk = lit.x.add(pb), leafK = stepT(pk, lit.y.sub(1e-3)), dens = clampT(max(pk, lit.y).mul(smoothstep(0.15, 0.85, vn(W.xz.mul(0.45).add(vn(W.xz.mul(1.7)).mul(0.6)))).mul(1.1).add(0.25)), 0, 0.95);   // swept into drifts
    If(dens.greaterThan(0.015).and(N0.y.greaterThan(0.5)), () => {
      const lc = nqLitter(W.xz.mul(mix(10, 6, leafK)), dens, leafK).toVar();
      base.assign(mix(base, lc.rgb, lc.a)); rough.assign(mix(rough, 0.62, lc.a)); wetRefl.mulAssign(lc.a.mul(-0.7).add(1)); bumpH.addAssign(lc.a.mul(0.002)); nqTS.mulAssign(lc.a.oneMinus());   // the photo detail stays on the ground beneath
      emis.addAssign(lc.rgb.mul(lc.a).mul(leafK.oneMinus()).mul(NQN.uNeon.mul(0.06).add(0.03)));   // petals glow faintly, like the canopy
    });
  };
  // Cull impossible branches at graph construction. UV lightmaps belong to
  // the garden only. Batched facades are the separate shop/market kit.
  // Fractional variants share the enclosing integer finish.
  const ids=surfaceIDs(material,builder.object);
  // Keep a runtime material switch only on batches of mixed surfaces.
  let branches=null, matched=false;
  function surface(a,b,fn){
    if(fixed!==null){
      if(fixed>a && fixed<b){matched=true;fn();}
      return;
    }
    if(ids && !ids.some(id=>id>a && id<b))return;
    const test=M(a,b);
    branches=branches?branches.ElseIf(test,fn):If(test,fn);
  }
  if(kind==='turf'){
    const variation=vn(W.xz.mul(1.23)).mul(.642).add(.73);
    const green=smoothstep(.017,.089,base.g.sub(base.r));
    base.mulAssign(mix(vec3(.813,.974,.867),vec3(1.194,1,.837),vn(W.xz.mul(.411))));
    base.mulAssign(variation.mul(wet1.mul(-.172).add(1)));
    const scatter=mx.mul(2.71).add(.14).mul(green.mul(.599).add(.52));
    const V=normalize(cameraPosition.sub(W));
    const backlit=pow(max(0,dot(V.negate(),NQN.uSunDir)),3.4);
    const sunSSS=NQN.uSunCol.mul(vec3(.92,1.16,.44)).mul(backlit.mul(.42).add(.07)).mul(smoothstep(.02,.18,NQN.uSunDir.y));
    const sky=mix(PRU.ambHi.mul(.58).add(vec3(.022,.026,.024)),vec3(.44,.52,.30),PRU.day);
    const high=smoothstep(.007,.058,W.y);
    const colour=mix(vec3(.436,.35,.216),vec3(1.072,1.02,.781),high);
    base.mulAssign(colour);
    // Light transmitted by the thin leaf tip carries its pigment even
    // when a blade points away from the sun and the centre is in shadow.
    emis.assign(base.mul(scatter.mul(.745).add(high.mul(.29))).mul(sky.add(sunSSS)).mul(nqOcc.mul(.68).add(.32)));
    rough.assign(mix(wet1.mul(-.26).add(.76), .36, high.mul(wet1.mul(.55).add(.18))));rimK.assign(.09);
  }
  if(facadeOn&&ids.includes(1))branches=If(M(0.5, 1.5).or(M(8.5, 9.5)), () => {   // facades with windows (concrete panels or brick)
    If(abs(N0.y).lessThan(0.5), () => {
      const fc = fcW, cell = fc.div(vec2(2.4, 3.3)), id = floor(cell).toVar(), f = fract(cell).toVar();
      // Far windows span a few pixels, so hard window edges, mullions, blinds and the room parallax resolved to a different
      // value every time the camera moved: whole windows seemed to light up and go out as you walked. The edges are now
      // antialiased by their pixel footprint, and the fine detail fades to its average below ~22 px per window (det);
      // up close nothing changes.
      const fw = fwidth(cell).toVar(), px = float(1).div(max(fw.x, fw.y).add(1e-5)).toVar(), det = smoothstep(5, 22, px).toVar();
      const edge = (e, v, w) => smoothstep(e.sub(w), e.add(w), v);
      // Each building picks a facade style, carried in the tenths of its material id (city.js facadeStyle), so no new shader
      // variant: 0 punched windows, 1 office curtain wall, 2 ribbon windows, 3 paired narrow windows, 4 tall slots between piers.
      // The window opening per style, in cell units (style 3 splits the 2.4 m bay into two half-bays).
      const brk = mat.greaterThan(8.5), sty = floor(mat.sub(select(brk, float(9), float(1))).mul(10).add(0.5)).toVar();
      const S = (a, b, c, d, e) => select(sty.lessThan(0.5), float(a), select(sty.lessThan(1.5), float(b), select(sty.lessThan(2.5), float(c), select(sty.lessThan(3.5), float(d), float(e)))));
      const twin = sty.greaterThan(2.5).and(sty.lessThan(3.5)), offc = sty.greaterThan(0.5).and(sty.lessThan(1.5)).and(brk.not());
      const wx = select(twin, fract(f.x.mul(2)), f.x).toVar(), fwx = select(twin, fw.x.mul(2), fw.x).toVar();
      const x0 = S(0.16, 0.04, -1, 0.22, 0.24).toVar(), x1 = S(0.84, 0.96, 2, 0.78, 0.76).toVar(), y0 = S(0.22, 0.12, 0.3, 0.16, 0.06).toVar(), y1 = S(0.78, 0.92, 0.74, 0.82, 0.94).toVar();
      const at=vec2(wx,f.y),halfPx=max(vec2(fwx,fw.y),vec2(.00001));
      const rect=inset=>windowProfile(at,vec2(x0,y0).add(inset),vec2(x1,y1).sub(inset),halfPx);
      const outer=rect(vec2(0)).toVar(),win=outer.x;
      const pane=mix(outer,rect(vec2(select(twin,.04,.022),.016)),det).toVar();
      const glass=pane.x,frame=win.sub(glass).toVar();
      // The building seed used to hash the raw normal. three derives the world normal from the view-space one through the
      // camera matrix, so it carried rounding noise that changed with every turn of the head, and the hash turned that
      // noise into a different set of lit windows each frame. Rounded, the normal's contribution is exact per facade.
      // Hash the centre of the bay. A 37 m block boundary can run
      // through a 2.4 m opening, which must still contain one room.
      const midBay=id.x.add(.5).mul(2.4);
      const tower=select(abs(N0.x).greaterThan(.5),vec2(W.x,midBay),vec2(midBay,W.z));
      const bseed=h21(floor(tower.div(37)).add(floor(N0.xz.mul(3.1).add(.5)))).toVar();
      const seed = h21(id.mul(1.37).add(bseed.mul(91))).toVar();
      const floorLit = stepT(select(offc, float(0.94), float(0.968)), h21(vec2(id.y.mul(1.7).add(0.3), bseed.mul(53.1)))).mul(stepT(4.5, W.y)).toVar();   // an office floor someone left on
      // dead city: most rooms still dark, and they went dark in whole wings rather than one by one (a slow noise over the window
      // grid switches blocks of a few bays by several floors off; the rest light up more often, so the facade's lit share, and
      // its far average below, stay the same), with now and then a stairwell lit straight up the building
      const wing = smoothstep(0.32, 0.5, vn(id.mul(vec2(0.22, 0.12)).add(bseed.mul(37))));
      const stair = stepT(0.972, h21(vec2(id.x.mul(2.3).add(bseed.mul(17)), 4.1))).mul(stepT(0.3, h21(id.add(2.9)))).mul(stepT(4.5, W.y));
      const lit = max(max(stepT(bseed.mul(-0.16).add(0.7), seed).mul(wing), floorLit), stair).mul(stepT(1.2, W.y));
      const wc = select(seed.greaterThan(0.93), vec3(1.0, 0.25, 0.6), select(seed.greaterThan(0.84), vec3(0.25, 0.85, 1.0), vec3(1.0, 0.68, 0.38))).toVar();
      wc.assign(mix(wc, vec3(1.0, 0.66, 0.36).mul(h21(id.add(3.7)).mul(0.6).add(0.7)), NQN.uWinWarm));
      const tv = stepT(0.78, h21(id.add(8.8))).mul(floorLit.oneMinus());   // a TV still playing to an empty room
      wc.assign(mix(wc, vec3(0.36, 0.6, 1.0).mul(vn(vec2(T.mul(4.7).add(seed.mul(40)), seed.mul(9))).mul(0.55).add(0.45)), tv));
      wc.assign(mix(wc, vec3(0.8, 0.9, 1.0), floorLit));
      // inside the glass: a room gradient, mullions, and some blinds half drawn
      // (the ribbon windows also break at every bay; the narrow and slot windows have no centre mullion, only a transom)
      const mxd = select(sty.lessThan(1.5), abs(f.x.sub(0.5)), select(sty.lessThan(2.5), min(abs(f.x.sub(0.5)), min(f.x, f.x.oneMinus())), float(1)));
      const mull = max(smoothstep(0, 0.012, mxd).oneMinus(), smoothstep(0, 0.015, abs(f.y.sub(S(0.62, 0.84, -1, 0.66, 0.7)))).oneMinus()).mul(det);
      // The blind unrolls from its headrail, and slats fade well before the
      // opening itself. A fabric curtain gathers on one side of older windows.
      const drawn = smoothstep(-.016,.016,f.y.sub(h21(id.add(9.1)).mul(.8).add(.1)));
      const fabric = h21(id.add(5.3)).toVar(), hasBlind = fabric.lessThan(select(offc,float(.65),float(.25)));
      const pleat = sin(wx.mul(45).add(seed)).mul(.085).add(.59);
      const edgeCloth = wx.sub(seed.mul(.23).add(.23)).add(sin(f.y.mul(4)).mul(.055));
      const drape = select(offc.or(fabric.lessThan(.62)),float(0),smoothstep(-.02,.02,edgeCloth).oneMinus().mul(pleat));
      const slats = sin(f.y.mul(113.1)).mul(.35).mul(smoothstep(22,65,px)).add(.57);
      const blind = select(hasBlind,slats.mul(drawn),drape.mul(det)).toVar();
      const room = smoothstep(0.2, 0.8, f.y).mul(0.55).add(0.45).mul(h21(id.add(1.9)).mul(0.6).add(0.4)).toVar();
      // Interior mapping. Trace the transmitted ray to the exit face of a
      // virtual room, then project that point through the baker's pinhole.
      // Bedrooms and offices have different depths, fixtures and colours.
      const dayRoom=vec3(.012,.014,.017).toVar(),glassTilt=vec3(0).toVar();
      const access=smoothstep(.11,.85,abs(dot(normalize(cameraPosition.sub(W)),N0))).mul(.79).add(.21);
      If(win.greaterThan(.06).and(px.greaterThan(5)).and(NQN.uWindowTile.greaterThan(0)),()=>{
        const V=normalize(W.sub(cameraPosition));
        const d=vec3(select(abs(N0.x).greaterThan(.5),V.z,V.x),V.y,max(dot(V,N0).negate(),.038)).toVar();
        const rs=vec2(select(twin,float(1.2),float(2.4)),3.3);
        const dep=h21(id.add(2.3)).mul(1.48).add(2.32);
        const p=vec2(wx,f.y).mul(rs);
        const target=select(d.xy.greaterThanEqual(vec2(0)),rs,vec2(0));
        const dist=abs(target.sub(p)).div(max(abs(d.xy),vec2(.0001)));
        const hit=vec3(p,0).add(d.mul(min(dep.div(d.z),min(dist.x,dist.y))));
        const local=hit.xy.div(rs).sub(.5).div(hit.z.div(dep).add(1)).toVar();
        const variant=h21(id.add(bseed.mul(18)).add(12.41));
        const business=offc.or(brk.not().and(h21(vec2(id.y,bseed)).greaterThan(.48)));
        const roomId=floor(variant.mul(8)).add(select(business,float(0),float(8))).toVar();
        const cellId=vec2(fract(roomId.mul(.25)).mul(4),floor(roomId.mul(.25)).oneMinus().add(2));
        const mirrored=vec2(select(seed.greaterThan(.48),local.x,local.x.negate()),local.y);
        const address=cellId.add(clampT(mirrored,vec2(-.5),vec2(.5)).mul(.953125).add(.5)).mul(.25).toVar();
        // Explicit LOD avoids derivatives that jump to another room at a
        // mullion. The six-pixel rim protects the projection at grazing angles.
        const lod=clampT(THREE.TSL.log2(NQN.uWindowTile.div(max(1,px)).mul(.61)),0,4);
        const channel=i=>TEXN.texA.sample(address).depth(int(i)).level(lod).a.toVar();
        const sky=channel(4),litBay=channel(5),tint=channel(6);
        const tone=mix(vec3(.64,.86,1.26),vec3(1.27,.986,.613),tint);
        const bounce=sky.mul(sky).mul(tone).mul(fabric.mul(.67).add(.56));
        dayRoom.assign(mix(dayRoom,bounce.mul(.242).add(.003),det));
        const live=litBay.mul(litBay).mul(1.42).mul(seed.mul(.39).add(.86)).add(.021);
        room.assign(mix(room,live,det));
        wc.mulAssign(mix(vec3(1),tone,det));
        // Small deviations in the reflected image at each slab edge.
        const warp=vec2(wx,f.y).sub(.5);
        const tilt=vec2(seed.sub(.5),fabric.sub(.5)).mul(.022);
        const bow=seed.add(.48).mul(.049);
        glassTilt.assign(vec3(dot(warp,warp).sub(.153).mul(bow).add(dot(warp,tilt)),
          warp.mul(bow.mul(2)).add(tilt)).mul(det));
      });
      // lit windows hold steady (the random quarter-second blackouts read as flicker, not as a failing grid)
      const reveal = min(min(wx.sub(x0),x1.sub(wx)),min(f.y.sub(y0),y1.sub(f.y)));
      const lintel = smoothstep(.005,.15,y1.sub(f.y)).mul(.32).add(.68);
      const bevelShade=mix(1,smoothstep(.012,.082,reveal).mul(.56).add(.44).mul(lintel),det);
      const wk = glass.mul(lit).mul(access.mul(.52).add(.48)).mul(mull.mul(0.85).oneMinus()).mul(blind.mul(.88).oneMinus()).mul(room).mul(bevelShade);
      // Below ~3 px per window the lit cells are sub-pixel sparkle: every step moved the pixel grid onto different random
      // cells, so distant windows twinkled on and off. There the per-cell lights blend into the facade's mean window glow
      // (the lit share Ã— window area Ã— mean room brightness Ã— mean colour), the way a mipmap would average them.
      const far = smoothstep(1.5, 3.5, px), pLit = clampT(bseed.mul(-0.1).add(0.82).oneMinus(), 0, 1).add(stepT(4.5, W.y).mul(0.03)).mul(stepT(1.2, W.y));
      const area = min(x1, 1).sub(max(x0, 0)).mul(y1.sub(y0)).div(0.3808);   // window share of the wall, relative to the punched grid's
      const avg = pLit.mul(0.17).mul(area).mul(vec3(0.92, 0.66, 0.45));
      emis.addAssign(mix(avg, wk.mul(wc), far).mul(NQN.uWin).mul(select(mat.greaterThan(8.5), float(0.7), float(1))));
      const wall = vec3(0).toVar(), spd = float(0).toVar();   // spd: the curtain wall's glazed spandrel panels
      const fine = smoothstep(60, 160, px).toVar();             // centimetre detail (plank marks, tie holes, cracks): only right up close
      If(brk, () => {   // brick tenements: a stone lintel over every opening and a stone sill under it
        const br = select(NQN.uTexOn.greaterThan(0.5), vec2(0.5, 0), nqBrick(fc));
        wall.assign(base.mul(br.x.mul(0.5).add(0.75)).mul(br.y.mul(-0.55).add(1))); bumpH.assign(br.y.mul(-0.012));
        const jamb = edge(x0.sub(0.05), wx, fwx).mul(edge(x1.add(0.05), wx, fwx).oneMinus());
        const lin = jamb.mul(edge(y1, f.y, fw.y).mul(edge(y1.add(0.07), f.y, fw.y).oneMinus()).add(edge(y0.sub(0.04), f.y, fw.y).mul(edge(y0, f.y, fw.y).oneMinus()))).mul(smoothstep(3, 8, px));
        wall.assign(mix(wall, vec3(0.19, 0.18, 0.165).mul(vn(fc.mul(6)).mul(0.25).add(0.75)), lin)); bumpH.addAssign(lin.mul(0.012));
      }).ElseIf(sty.lessThan(0.5), () => {   // precast panels: seams every floor and bay, blotchy weathering
        const seam = max(smoothstep(0, 0.035, abs(f.y.sub(0.02))).oneMinus(), smoothstep(0, 0.02, abs(f.x.sub(0.02))).oneMinus());
        const panel = vn(fc.mul(vec2(0.9, 0.35)).add(bseed.mul(17))).mul(0.25).add(0.8).add(vn(fc.mul(4.3)).mul(0.1));
        wall.assign(base.mul(panel).mul(seam.mul(-0.45).add(1))); bumpH.assign(seam.mul(-0.01));
      }).ElseIf(sty.lessThan(1.5), () => {   // curtain wall: dark glazed spandrels between the floors, a joint at every mullion line
        const seam = max(smoothstep(0, 0.035, abs(f.y.sub(0.02))).oneMinus(), smoothstep(0, 0.012, min(abs(f.x.sub(0.5)), min(f.x, f.x.oneMinus()))).oneMinus().mul(det));
        const pane = vn(fc.mul(vec2(0.9, 0.35)).add(bseed.mul(17))).mul(0.2).add(0.8);
        wall.assign(base.mul(vec3(0.55, 0.62, 0.75)).mul(pane).mul(seam.mul(-0.5).add(1))); bumpH.assign(seam.mul(-0.006)); spd.assign(1);
      }).ElseIf(sty.lessThan(2.5), () => {   // ribbon windows: long smooth painted bands, one joint per floor
        const seam = smoothstep(0, 0.035, abs(f.y.sub(0.02))).oneMinus();
        const band = vn(fc.mul(vec2(0.25, 1.2)).add(bseed.mul(17))).mul(0.18).add(0.9).add(vn(fc.mul(5.1)).mul(0.06));
        wall.assign(base.mul(band).mul(seam.mul(-0.4).add(1)).mul(1.08)); bumpH.assign(seam.mul(-0.008));
      }).ElseIf(sty.lessThan(3.5), () => {   // render (stucco): fine grain, patches painted over in a lighter coat, hairline cracks
        const grain = vn(fc.mul(11)).mul(0.14).add(0.86);
        const patch = smoothstep(0.55, 0.62, vn(fc.mul(0.5).add(bseed.mul(23))));
        const crack = smoothstep(0.012, 0, abs(vn(fc.mul(vec2(1.3, 0.8)).add(7.1)).sub(0.5))).mul(smoothstep(0.45, 0.7, vn(fc.mul(0.7)))).mul(fine);
        wall.assign(base.mul(grain).mul(mix(1, 1.18, patch)).mul(crack.mul(-0.6).add(1)).mul(1.05)); bumpH.assign(grain.mul(0.004).sub(crack.mul(0.006)));
      }).Else(() => {                        // board-formed concrete: plank marks, form-tie holes, piers standing proud between the slots
        const pier = max(smoothstep(0.2, 0.17, f.x), smoothstep(0.8, 0.83, f.x));
        const panel = vn(fc.mul(vec2(0.9, 0.35)).add(bseed.mul(17))).mul(0.25).add(0.8);
        const board = smoothstep(0.86, 0.96, fract(fc.y.div(0.3))).mul(fine);
        const tie = smoothstep(0.065, 0.045, length(fract(fc.div(vec2(0.6, 0.9))).sub(0.5))).mul(fine);
        wall.assign(base.mul(panel).mul(mix(0.82, 1.12, pier)).mul(board.mul(-0.18).add(1)).mul(tie.mul(-0.5).add(1))); bumpH.assign(pier.mul(0.02).sub(board.mul(0.003)).sub(tie.mul(0.004)));
      });
      // dirty water runs down from every sill; sheltered walls collect more soot (less of it sticks to the glazed spandrels)
      const sill = stepT(x0, wx).mul(stepT(wx, x1)).mul(stepT(f.y, y0)).mul(smoothstep(0, y0, f.y)).mul(vn(vec2(fc.x.mul(14), id.y.mul(3.1))).mul(0.7).add(0.3));
      const ledgeAO = smoothstep(0, 0.13, f.y).mul(0.14).add(0.86);
      const bTone = mix(vec3(0.92, 0.94, 0.99), vec3(1.06, 1.01, 0.94), bseed);
      const grime = smoothstep(4, 0, fc.y).mul(0.35).add(streak.mul(0.54)).add(sill.mul(0.62)).add(nqOcc.oneMinus().mul(0.45));
      wall.mulAssign(bTone.mul(ledgeAO).mul(clampT(grime, 0, 1.45).mul(spd.mul(-0.5).add(1)).mul(-0.52).add(1)));
      // the faces of a block turned toward the moon's side of the sky (theme discDir) catch a little more of its light than the
      // ones turned away, so two sides of a tower part at the corner instead of reading as one flat grey cut-out
      wall.mulAssign(dot(N0.xz, vec2(-0.6, -0.8)).mul(0.24).add(1));
      // the street's glow (neon and lamplight off the wet road) climbing the wall: it warms the lowest floors and dies away with
      // height, so a tower stands in light at its foot and goes dark against the sky above, the way a tall building reads
      emis.addAssign(wall.mul(NQN.uUpCol).mul(exp(W.y.mul(-0.05)).mul(nqOcc.mul(0.4).add(0.6))).mul(glass.oneMinus()).mul(2.2));
      // dark glass: every pane a slightly different tint and polish, so the reflections break up pane by pane, and behind some
      // of the dark ones a curtain is drawn; the frame round it is painted timber on the brick, dark metal elsewhere
      const gh = h21(id.add(6.6)).toVar(), cur = select(h21(id.add(7.7)).lessThan(0.3), drawn, float(0)).mul(lit.oneMinus()).mul(det);
      const gcol = mix(vec3(0.012, 0.018, 0.036), vec3(0.018, 0.028, 0.03), gh).mul(gh.mul(0.7).add(0.65));
      // a dark pane still mirrors the glow over the city: a faint cool sheen, brighter toward the top, each pane at its own tilt
      const sheen = smoothstep(y0, y1, f.y.add(wx.sub(0.5).mul(gh.sub(0.5)).mul(0.6))).mul(1.1).add(0.15).mul(gh.mul(0.8).add(0.4));
      const unlit=mix(1,lit.oneMinus(),.71);
      const through=glass.mul(mull.mul(-.96).add(1)).mul(bevelShade).mul(blind.mul(-.83).add(1)).mul(cur.mul(-.81).add(1));
      const diffuse=mix(NQN.uFogCol.mul(.195).add(.043),vec3(.839,.96,1),PRU.day);
      const transmittance=access.mul(nqOcc.mul(.44).add(.53)).mul(mix(.42,1.15,wing));
      emis.addAssign(dayRoom.mul(diffuse).mul(through).mul(unlit.add(PRU.day.mul(.34))).mul(transmittance));
      emis.addAssign(NQN.uFogCol.mul(sheen).mul(through).mul(unlit).mul(NQN.uEnvK).mul(.157));
      // Fabric catches skylight even when its room is unpowered.
      const shade=cur.mul(.48).add(blind.mul(.37));
      emis.addAssign(vec3(.061,.056,.049).mul(shade).mul(glass).mul(PRU.day.mul(.81).add(.143)));
      base.assign(mix(mix(wall, select(brk, vec3(0.13, 0.12, 0.105), vec3(0.075, 0.08, 0.09)), frame), mix(gcol, vec3(0.05, 0.04, 0.034).mul(gh.add(0.5)), cur.mul(0.7)), glass));
      // Laminated panes carry a second, broader specular lobe.
      const plateau=max(abs(W.x),abs(W.z));
      // Midground and skyline towers catch sky gradient & solar glint across tilted panes.
      const Vwin=normalize(cameraPosition.sub(W));
      const paneN=normalize(N0.add(vec3(glassTilt.y,glassTilt.z,glassTilt.y).mul(.55).add(vec3(gh.sub(.5),fabric.sub(.5),gh.sub(.5)).mul(.035))));
      const Rwin=THREE.TSL.reflect(Vwin.negate(),paneN);
      const fresWin=pow(clampT(abs(dot(paneN,Vwin)),0,1).oneMinus(),3.1).mul(.76).add(.14);
      const skyRefl=mix(NQN.uFogCol.mul(.78),PRU.ambHi.mul(1.18).add(vec3(.07,.11,.17).mul(PRU.day)),smoothstep(-.08,.55,Rwin.y));
      const sunGlint=NQN.uSunCol.mul(pow(max(0,dot(Rwin,NQN.uSunDir)),52)).mul(.58);
      const outsideRing=mix(float(.28),float(1),smoothstep(64,82,plateau).max(smoothstep(95,132,W.y)));
      const glassBoost=glass.mul(bevelShade).mul(mull.mul(-.92).add(1)).mul(unlit.mul(.65).add(.35));
      emis.addAssign(skyRefl.mul(fresWin).mul(.32).add(sunGlint.mul(fresWin.mul(.5).add(.5)))
        .mul(glassBoost).mul(mix(1,1.35,spd)).mul(outsideRing).mul(NQN.uEnvK.mul(.65).add(.35)));
      If(REFLECT.gain.greaterThan(.001).and(NQN.uEnvK.greaterThan(0))
        .and(plateau.greaterThan(40.91))
        .and(plateau.lessThan(79)).and(W.y.greaterThan(6.47)).and(W.y.lessThan(137))
        .and(glass.greaterThan(.017)),()=>{
        const film=glassTilt.yz.mul(.471).negate();
        const fp=max(fw.x.mul(2.4),fw.y.mul(3.3));
        const polish=gh.mul(.058).add(.043);
        const image=windowReturn(W,N0,film,fp,polish);
        const clear=glass.mul(bevelShade).mul(mull.mul(-.931).add(1)).mul(lit.mul(-.37).add(1));
        const coverage=smoothstep(6.47,9,W.y).mul(smoothstep(62,79,plateau).oneMinus())
          .mul(smoothstep(97,137,W.y).oneMinus());
        const wear=mix(.69,1.19,gh).mul(mix(.93,1.084,wing));
        const strength=mix(1,1.36,spd).mul(coverage).mul(clear).mul(mix(1,wear,det));
        const tint=mix(vec3(.792,.961,1.044),vec3(1.037,.988,.926),fabric);
        emis.addAssign(image.mul(strength).mul(tint));
      });
      // Differentiate the recess and the shallow bow in the reflector
      // before wrapping to a new window. A ribbon has no vertical jamb.
      const slope=outer.yz.mul(.011).add(pane.yz.mul(glassTilt.x.add(.017)))
        .add(glassTilt.yz.mul(glass)).negate().toVar();
      const grid=cell.mul(vec2(select(twin,2,1),1));
      NQP.filmSlope.assign(vec2(dot(slope,dFdx(grid)),dot(slope,dFdy(grid))));
      rough.assign(mix(mix(mix(mix(0.85, 0.45, streak.mul(wetK)), 0.3, spd), 0.4, frame), gh.mul(0.1).add(0.04), glass));
      metal.assign(mix(mix(spd.mul(0.3), 0.45, frame), 0.2, glass)); envK.assign(NQN.uEnvK.mul(mix(mix(mix(streak.add(0.6), 1.4, spd), 1, frame), 1.6, glass)));
      nqTL.assign(select(brk, float(2), float(1))); nqTS.assign(win.oneMinus().mul(mix(0.9, 0.3, spd)));
    }).ElseIf(mat.greaterThan(8.5), () => { base.mulAssign(0.8); });
  });
  surface(1.5,3.5,()=>{
    if(facadeOn)streetMaterial(mat,W,N0,footprints,wet1,T,nqTL,nqTS,snowWear);
  });
  surface(3.5, 4.5, () => {      // brushed metal
    if(facadeOn)If(abs(mat.sub(4.1875)).lessThan(.002),()=>{
      // Diffusers on the viaduct remain lit under the concrete in daylight.
      emis.assign(base.mul(mx).mul(max(NQN.uNeon,PRU.day.mul(.86).add(.245))));
    });
    const p=fcW.mul(vec2(60,1.5)),grain=vnSlope(p).toVar();
    // A pixel across the grain can span several machining grooves.
    // Integrate their roughness and normal together in the far field.
    const cell=fwidth(p).toVar();
    const unresolved=smoothstep(0.31,1.32,max(cell.x,cell.y)).toVar();
    const br=mix(grain.x,0.55,unresolved);
    rough.assign(br.mul(.174).add(.268).sub(wet1.mul(.052))); metal.assign(.72); rimK.assign(1);
    if(facadeOn){
      const g=grain.yz.mul(smoothstep(.57,2.7,cell).oneMinus()).mul(unresolved.mul(-0.8).add(1)).mul(.0015).toVar();
      NQP.filmSlope.assign(vec2(dot(g,dFdx(p)),dot(g,dFdy(p))));
    }else bumpH.assign(br.mul(.0015));
    base.mulAssign(vn(W.xz.mul(2.1).add(W.y)).mul(0.2).add(0.9));
    if(facadeOn)If(abs(mat.sub(4.25)).lessThan(.002),()=>{
      // Two tubes behind fluted polycarbonate, clipped together
      // every 429 mm. Average away the fluting before it aliases.
      const back=stepT(2.763,W.y);
      const offset=abs(W.z).sub(12.5).sub(mix(.995,-.89,back));
      const x=abs(W.x).sub(3.4),u=x.div(.429),arc=fract(u.add(.5)).sub(.5);
      const ribs=abs(arc).mul(.429);
      const edge=smoothstep(.005,.085,ribs).mul(smoothstep(1.308,1.424,abs(x)).oneMinus()).toVar();
      const vertical=stepT(.5,abs(N0.z));
      const v=mix(offset,W.y.sub(mix(2.73,2.81,back)),vertical);
      const depth=mix(mix(.08,.0375,back),mix(.0275,.037,back),vertical);
      const pitch=v.div(depth).toVar();
      const focus=abs(pitch).sub(mix(.46,.18,max(back,vertical)));
      const lamp=exp(focus.pow2().mul(-17));
      const flange=smoothstep(.74,1,abs(pitch));
      const q=x.mul(267).add(pitch.mul(7)).toVar(),fine=smoothstep(.91,3.31,fwidth(q)).oneMinus();
      const mould=cos(q).mul(fine);
      const ripple=cos(pitch.mul(38)).mul(smoothstep(.88,3.12,fwidth(pitch).mul(38)).oneMinus());
      const piece=h21(vec2(floor(u.add(.5)),sign(W.x).add(back.mul(3))));
      const aging=vn(vec2(W.x.mul(17),v.mul(68))).mul(.081).add(.823).add(piece.mul(.205));
      const trim=smoothstep(.23,.88,abs(N0.x)).oneMinus().mul(edge.mul(.659).add(.334));
      const lines=mould.mul(.037).add(ripple.mul(.104)).add(1);
      const falloff=trim.mul(aging).mul(lines).mul(lamp.mul(1.05).add(.933).sub(flange.mul(.38)));
      const daylight=max(NQN.uNeon,PRU.day.mul(.993).add(.187));
      const tint=mix(C.rgb,vec3(1,.94,.861),lamp.mul(.273));
      emis.assign(tint.mul(mx).mul(daylight).mul(falloff).mul(vertical.mul(-.205).add(1)));
      base.assign(tint.mul(.39).mul(trim.mul(.89).add(.11)));
      metal.assign(.061);rough.assign(.244);rimK.assign(.089);
      NQP.filmSlope.assign(vec2(0));
    });
  });
  surface(7.5, 8.5, () => {      // corrugated / painted steel: ribs, rust, scratches
    if (!city) return;
    const along = select(abs(N0.y).greaterThan(0.5), W.x, fcW.x), rib = sin(along.mul(25.1));
    const rust = smoothstep(0.55, 0.8, vn(fcW.mul(1.3).add(N0.xz.mul(5))).add(streak.mul(0.4)));
    const oxidation = smoothstep(0,1.5,W.y).oneMinus().mul(vn(fcW.mul(2.8)));
    const brushed = vn(fcW.mul(vec2(19,4))).mul(.095).add(.91);
    base.assign(mix(base.mul(rib.mul(.085).add(.915)).mul(brushed),vec3(.16,.07,.03),rust.mul(.56)).mul(oxidation.mul(-.25).add(1)));
    if(facadeOn){
      const grade=cos(along.mul(25.1)).mul(.0753).mul(smoothstep(.05,.185,fwidth(along)).oneMinus());
      NQP.filmSlope.assign(vec2(dFdx(along),dFdy(along)).mul(grade));
    }else bumpH.assign(rib.mul(.003));
    rough.assign(mix(.56,.86,rust)); metal.assign(rust.oneMinus().mul(.29)); rimK.assign(.6);
  });
  surface(9.5, 10.5, () => {     // glass: dark, glossy, streaked with rain
    if (!city) return;
    base.mulAssign(0.35); rough.assign(streak.mul(0.14).mul(wetK).add(0.04)); metal.assign(0); envK.assign(NQN.uEnvK.mul(2.4)); rimK.assign(0.6); bumpH.assign(streak.mul(0.0015));
  });
  surface(10.5, 11.5, () => {    // car paint: clear coat, fine scratches, road grime low down
    if (!city) return;
    const scr = smoothstep(0.93, 1.0, vn(vec2(fcW.x.mul(38), fcW.y.mul(2.5).add(N0.y.mul(7)))));
    const dirt = smoothstep(0.95, 0.15, W.y).mul(vn(W.xz.mul(3).add(W.y.mul(2))).mul(0.55).add(0.45));
    base.assign(mix(base, vec3(0.05, 0.045, 0.04), dirt.mul(0.65)).add(scr.mul(0.1)));
    rough.assign(mix(0.24, 0.75, dirt).add(streak.mul(0.05).mul(wetK))); metal.assign(mix(0.3, 0.05, dirt)); envK.assign(NQN.uEnvK.mul(mix(1.8, 0.6, dirt))); rimK.assign(1); bumpH.assign(scr.mul(-0.0008));
  });
  surface(11.5, 12.5, () => {    // bark: plated pine/cedar/maple fissures, lichen, damp moss and wet sheen
    if (!city) return;
    const bCoord = vec2(W.x.mul(.82).add(W.z.mul(.57)).mul(6.8), W.y.mul(2.8)).toVar();
    const bWarp = vn(bCoord.mul(.48)).sub(.5).mul(.45);
    const furrow = abs(vn(bCoord.add(vec2(bWarp, bWarp.mul(.4))).mul(vec2(2.6, 1.35))).sub(0.5)).mul(2).toVar();
    const plates = vn(bCoord.mul(vec2(6.4, 3.8)).add(bWarp));
    const fineG = grainValue(bCoord.mul(vec2(22, 13)));
    const bRes = smoothstep(.04, .18, max(fwidth(bCoord.x), fwidth(bCoord.y))).oneMinus();
    const fissure = smoothstep(.08, .62, furrow.mul(.68).add(plates.mul(.32))).toVar();
    const flake = smoothstep(.62, .90, plates.mul(.55).add(fineG.mul(.45))).mul(bRes);
    const north = clampT(N0.z.negate().mul(.4).add(.5), 0, 1);
    const moss = smoothstep(1.9, 0.2, W.y).mul(smoothstep(.32, .80, vn(W.xz.mul(4.5).add(W.y.mul(3.6))).add(north.mul(.22))));
    const lichen = smoothstep(.68, .89, vn(W.xz.mul(14).add(W.y.mul(8.5)))).mul(smoothstep(.35, 1.6, W.y)).mul(bRes);
    const barkBase = base.mul(mix(vec3(.48, .42, .40), vec3(1.12, 1.03, .95), fissure))
      .add(vec3(.075, .064, .054).mul(flake).mul(.32));
    const withMoss = mix(mix(barkBase, vec3(.14, .165, .12), lichen.mul(.28)), vec3(0.045, 0.088, 0.030), moss.mul(0.74));
    base.assign(withMoss.mul(wet1.mul(-.26).add(1)));
    bumpH.assign(fissure.mul(.0082).add(plates.mul(.0032)).add(fineG.mul(.0014).mul(bRes)));
    rough.assign(mix(0.92, 0.48, wet1.mul(moss.mul(-.45).add(1)))); rimK.assign(0.22);
    // Cherry bark has horizontal lenticels across the longer longitudinal
    // cracks. The UV follows each tube so it also turns around bent limbs.
    If(mx.lessThan(-.04),()=>{
      emis.assign(vec3(0));
      const q=vec2(mat.sub(12.019).div(.403),mx.add(.051).div(-.39)).toVar();
      const p=q.mul(vec2(9.8,4.86)),wet=wet1.mul(.68);
      const knot=vn(p).toVar(),twist=vn(p.mul(1.67).add(.312)).toVar();
      const warp=vec2(knot.mul(.034).add(twist.mul(.015)),knot.mul(.023));
      const ripple=grainValue(q.mul(vec2(99,84))).toVar();
      const coord=q.add(warp).add(ripple.mul(.00415)).toVar();
      const ribs=grainValue(coord.mul(vec2(67,16))).toVar();
      const small=grainValue(coord.mul(vec2(154,47))).toVar();
      const splits=smoothstep(.577,.763,ribs.mul(.78).add(small.mul(.22)));
      const stripe=grainValue(coord.mul(vec2(38,216))).toVar();
      const speck=grainValue(coord.mul(vec2(374,291))).toVar();
      const pores=smoothstep(.713,.872,stripe.mul(.863).add(speck.mul(.137)));
      const resol=smoothstep(.005,.022,fwidth(q.x).add(fwidth(q.y))).oneMinus();
      const silver=smoothstep(.57,.864,knot.mul(.61).add(small.mul(.39)));
      const growth=smoothstep(.97,.079,W.y).mul(smoothstep(.149,.64,twist.mul(.45).add(speck.mul(.55))));
      const dyed=base.mul(mix(vec3(.619,.409,.396),vec3(1.55,1.04,.911),knot));
      const flakes=pores.mul(.081).add(silver.mul(.069)).mul(resol);
      base.assign(mix(dyed.mul(splits.mul(resol).mul(-.76).add(1)).add(vec3(1,.897,.789).mul(flakes)),vec3(.065,.097,.022),growth.mul(.682)));
      base.mulAssign(mix(1,twist.mul(.452).add(speck.mul(.576)).add(.511),resol).mul(wet.mul(-.32).add(1)));
      bumpH.assign(speck.mul(.00036).add(ribs.mul(.00192)).add(stripe.mul(.00041))
        .sub(splits.mul(.00272)).add(pores.mul(.00065)).mul(resol));
      If(NQN.uTexOn.greaterThan(1.5),()=>{nqTL.assign(15);nqTS.assign(.497)});
      rough.assign(wet.mul(-.421).add(.852));rimK.assign(.11);
    });
  });
  surface(12.5, 13.5, () => {    // cedar/cypress wood slats: plank joints, flowing grain fibers, damp base splash, wet satin sheen
    if (!city) return;
    const horiz = abs(N0.y).greaterThan(0.5);
    const along = select(horiz, W.x, W.y), across = select(horiz, W.z, fcW.x);
    const plank = across.mul(6.2), plankId = floor(plank), pf = fract(plank);
    const pWidth = max(0.015, fwidth(plank).mul(0.65));
    const seam = smoothstep(0.008, pWidth.add(0.055), min(pf, pf.oneMinus())).oneMinus();
    const plankTone = h21(vec2(plankId, floor(along.mul(0.35)))).mul(0.24).add(0.88);
    const warp = vn(vec2(along.mul(1.2), across.mul(4.5).add(plankId.mul(3.7)))).mul(2.6);
    const ring = vn(vec2(along.mul(2.8), across.mul(36).add(warp))).mul(0.55)
      .add(vn(vec2(along.mul(9.5), across.mul(78).add(warp.mul(1.4)))).mul(0.45));
    const splash = smoothstep(0.0, 0.58, W.y).oneMinus().mul(vn(vec2(across.mul(4.2), W.y.mul(3.5)))).mul(0.36);
    const up = wetK.mul(stepT(0.5, N0.y));
    base.mulAssign(plankTone.mul(ring.mul(0.42).add(0.74)).mul(seam.mul(-0.46).add(1)).mul(splash.oneMinus()).mul(mix(1, 0.68, up)));
    bumpH.assign(ring.mul(0.0024).sub(seam.mul(0.0042)));
    rough.assign(mix(ring.mul(-0.14).add(0.72), ring.mul(-0.10).add(0.28), max(up, wet1.mul(0.45))));
    envK.mulAssign(mix(1, 1.45, up)); rimK.assign(0.48);
  });
  surface(13.5, 14.5, () => {    // foliage: mottled leaves, light glowing through the canopy
    if (!city) return;
    const pinkF = base.r.greaterThan(base.g.mul(1.35)).toVar();
    const an = abs(N0), lp = select(an.y.greaterThan(max(an.x, an.z)), W.xz, select(an.x.greaterThan(an.z), W.zy, W.xy)).toVar();
    lp.assign(lp.mul(select(pinkF, float(13), float(9))).add(vec2(vn(W.xz.mul(2.1)), vn(W.zy.mul(2.3))).mul(1.5)));
    const li = floor(lp).toVar(), lf = fract(lp).toVar(), F1 = float(9).toVar(), F2 = float(9).toVar(), cid = li.toVar();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {   // individual leaves / petals: a cellular pattern
      const o = vec2(i, j), lo = li.add(o), pc = o.add(vec2(h21(lo), h21(lo.add(7.1))).mul(0.85)).add(0.075), dd = length(pc.sub(lf)).toVar();
      If(dd.lessThan(F1), () => { F2.assign(F1); F1.assign(dd); cid.assign(lo); }).ElseIf(dd.lessThan(F2), () => { F2.assign(dd); });
    }
    const edgeL = smoothstep(0, 0.14, F2.sub(F1)), hv = h21(cid.mul(1.31)), dome = clampT(F1.mul(1.6), 0, 1).oneMinus();
    // ragged silhouette: leaves at grazing angles fall away between the gaps
    const ndv = abs(dot(N0, normalize(cameraPosition.sub(W)))).toVar();
    Discard(F2.sub(F1).lessThan(ndv.oneMinus().mul(0.25).add(0.1)).and(ndv.lessThan(0.45)).and(vn(W.xz.mul(3.3).add(W.y.mul(2.9))).greaterThan(0.3)));
    const clump = vn(W.xz.mul(1.4).add(W.y.mul(1.7))).toVar();
    If(pinkF, () => { base.assign(mix(base, mix(vec3(1, 0.78, 0.86), vec3(0.86, 0.36, 0.55), hv), 0.65).mul(clump.mul(0.45).add(0.62))); })   // white to deep pink petals
      .Else(() => { base.mulAssign(mix(vec3(0.62, 0.72, 0.5), vec3(1.25, 1.12, 0.62), hv).mul(clump.mul(0.6).add(0.55))); });                   // dark to sunlit, yellowing leaves
    base.mulAssign(mix(clump.mul(0.3).add(0.62), 1, edgeL).mul(dome.mul(0.3).add(0.8)));
    If(pinkF, () => { base.mulAssign(vec3(1.12, 0.95, 1.02)); emis.addAssign(base.mul(dome.mul(0.16).add(0.1)).mul(clump.mul(0.4).add(0.6))); });   // petals glow softly, as if lit through
    emis.addAssign(base.mul(NQN.uNeon).mul(0.3)); rough.assign(mix(0.7, 0.4, dome)); rimK.assign(1.4);
    emis.addAssign(base.mul(ndv.oneMinus()).mul(ndv.oneMinus()).mul(NQN.uNeon.mul(0.6).add(0.25)).mul(select(pinkF, float(1.3), float(0.8))));   // thin leaves let the city light through at the edges
    bumpH.assign(dome.mul(0.012).sub(edgeL.oneMinus().mul(0.006)));
  });
  surface(14.5, 15.5, () => {    // moulded plastic / rubber
    if (!city) return;
    base.mulAssign(vn(W.xz.mul(4).add(W.y.mul(3))).mul(0.22).add(0.88)); rough.assign(0.55); metal.assign(0); rimK.assign(0.7);
  });
  surface(28.5, 29.5, () => {    // flooded station platform, damp even in the covered section
    if (!city) return;
    const p = W.xz.mul(vec2(1.25, 1.67)), cell = floor(p);
    const joint = abs(fract(p).sub(.5));
    const seam = smoothstep(.46,.495,max(joint.x,joint.y));
    const grain = vn(W.xz.mul(15)), dirt = vn(W.xz.mul(1.3));
    const edge = smoothstep(4,8,abs(W.x.add(113)));
    const water = smoothstep(.45,.62,vn(W.xz.mul(.49)).mul(.67).add(dirt.mul(.26)).add(edge.mul(.21)));
    const stain = grain.mul(.21).add(dirt.mul(.23)).add(h21(cell).mul(.26)).add(.57);
    base.mulAssign(stain.mul(seam.mul(-.58).add(1)).mul(water.mul(-.53).add(1)));
    rough.assign(mix(.69,.36,water));
    wetRefl.assign(water.mul(.59));
    bumpH.assign(seam.mul(-.004).add(grain.mul(.002)).mul(water.mul(-.8).add(1)));
    nqTL.assign(7); nqTS.assign(water.mul(-.48).add(.76));
  });
  surface(15.5, 16.5, () => {    // cast concrete: aggregate, pits, wet tops
    if (!city) return;
    const ag = vn(W.xz.mul(1.7).add(W.y.mul(1.3))).mul(0.25).add(vn(W.xz.mul(9).add(W.y.mul(7))).mul(0.12));
    const face=W.xz.add(W.y.mul(vec2(.941,.363)));
    const area=max(fwidth(face).x,fwidth(face).y);
    const pore=smoothstep(.765,.974,vn(face.mul(46))).mul(smoothstep(.009,.032,area).oneMinus());
    const pit=pore.mul(stepT(159,W.z).oneMinus()),top=stepT(.5,N0.y);
    base.mulAssign(ag.add(0.78).mul(pit.mul(-0.35).add(1)).mul(streak.mul(0.2).mul(top.oneMinus()).oneMinus()).mul(mix(1, 0.7, wetK.mul(top))));
    bumpH.assign(pit.mul(-.00072).add(ag.mul(.00375))); rough.assign(mix(0.92, 0.4, wetK.mul(top).mul(0.8))); rimK.assign(0.3);
    // Drip marks on exposed concrete and splashback along the base course.
    const tide = smoothstep(.12,.71,W.y).oneMinus().mul(vn(fcW.mul(vec2(5,1))));
    const seep = smoothstep(.52,.87,vn(fcW.mul(vec2(7,.49))).add(streak.mul(.23)));
    base.mulAssign(tide.mul(.39).add(seep.mul(.23)).mul(top.oneMinus()).oneMinus());
    nqTL.assign(7); nqTS.assign(0.85);
    if(facadeOn)If(W.y.greaterThan(.029).and(W.y.lessThan(.031)).and(W.z.greaterThan(99))
      .and(W.z.lessThan(157)).and(abs(W.x).lessThan(62)).and(N0.y.greaterThan(.92)),()=>{
      // The two cross streets meet the North Avenue sidewalk. Saw cuts
      // follow each pavement, with salt and grass settling along the seam.
      const along=abs(W.x).lessThan(8.407);
      const uv=select(along,W.zx,W.xz).toVar();
      const centre=select(along,float(7.2),min(abs(W.z.sub(116)),abs(W.z.sub(142))));
      const lane=select(along,abs(W.x).sub(centre),centre.sub(6.2));
      const u=uv.x.mul(.67).add(.323);
      const edge=abs(fract(u).sub(.5)).mul(1.493);
      const grit=vn(uv.mul(33)).sub(.5);
      const nick=edge.add(grit.mul(.022));
      const saw=smoothstep(.004,.023,nick).oneMinus().mul(smoothstep(.021,.102,area).oneMinus());
      const flush=smoothstep(.95,1.2,abs(lane).add(grit.mul(.158)));
      const slab=vn(vec2(floor(u),floor(uv.y.mul(.13)))).mul(.268).add(.733);
      base.mulAssign(slab.mul(saw.mul(-.626).add(1)).mul(flush.mul(-.38).add(1)));
      base.assign(mix(base,vec3(.083,.091,.034),flush.mul(grit.add(.47)).mul(.379)));
      bumpH.subAssign(saw.mul(.0032));
      rough.addAssign(saw.mul(.13));
    });
    // Garden flagstones (16.25). Water catches in the worn depressions, leaving
    // the high grain matte. Sample the existing rain reflection only on wet tops.
    If(facadeOn?mat.greaterThan(16.32):float(0).greaterThan(1),()=>{
      if(facadeOn)forecourtFinish(W,top,ag,snowWear);
    }).ElseIf(mat.greaterThan(16.1), () => {
      const film = smoothstep(0.155, 0.33, ag).oneMinus().mul(wet1).mul(top);
      base.mulAssign(film.mul(-0.18).add(1.15));
      rough.assign(mix(0.58, 0.36, film));
      wetRefl.assign(film.mul(0.69).add(wet1.mul(top).mul(0.22)));
      bumpH.mulAssign(film.mul(-0.58).add(1));
      nqTS.assign(film.mul(-0.6).add(0.78));
    });
  });
  surface(16.5, 17.5, () => {    // moss lawn, alpine forest slopes & stratified mossy rock ledges
    if (!city) return;
    NQP.nap.assign(.956);
    const patch=vnSlope(W.xz.mul(7.3)).toVar(),fine=vnSlope(W.xz.mul(31)).toVar();
    const n1=vn(W.xz.mul(0.9)),n2=patch.x,n3=fine.x;
    base.mulAssign(n1.mul(0.5).add(0.6).add(n2.mul(0.25)).sub(n3.mul(0.15)));
    const bare = smoothstep(.45,.83,n1.mul(.61).add(n2.mul(.36)).add(n3.mul(.16)));
    base.assign(mix(base,vec3(.113,.077,.043).mul(n3.add(.36)),bare.mul(.54)));
    // Sloped hills & mountain ridges: blend stratified mossy basalt/granite outcrops and woodland pine-needle duff
    const slopeK = smoothstep(.955, .64, N0.y).toVar();
    const elevK = smoothstep(.55, 4.8, W.y).toVar();
    const macroR = vn(W.xz.mul(.24).add(vec2(W.y.mul(.18), 3.1)));
    const rockK = smoothstep(.16, .58, slopeK.mul(1.15).add(elevK.mul(.28)).add(macroR.sub(.5).mul(.42))).toVar();
    const duffK = elevK.mul(rockK.oneMinus()).mul(smoothstep(.28, .78, vn(W.xz.mul(.52).add(1.7))));
    const strata = vn(vec2(W.x.mul(.38).add(W.z.mul(.31)), W.y.mul(2.35).add(macroR.mul(2.1))));
    const crag = abs(vn(W.xz.mul(1.85).add(W.y.mul(1.45))).sub(.5)).mul(2);
    const granite = vn(W.xz.mul(13.5).add(W.y.mul(11.2)));
    const rockCol = mix(vec3(.095,.102,.108), vec3(.225,.218,.205), strata.mul(.62).add(granite.mul(.38)))
      .mul(smoothstep(.04,.55,crag).mul(.56).add(.44));
    const ledgeMoss = smoothstep(.56,.88,N0.y).mul(smoothstep(.34,.74,vn(W.xz.mul(1.35).add(W.y.mul(.75)))));
    const cliff = mix(rockCol, vec3(.062,.108,.044).mul(n2.mul(.4).add(.75)), ledgeMoss.mul(.72));
    const duffCol = mix(vec3(.095,.072,.042), vec3(.142,.105,.058), n2).mul(n3.mul(.36).add(.78));
    base.assign(mix(base, duffCol, duffK.mul(.62)));
    base.assign(mix(base, cliff.mul(wet1.mul(-.26).add(1)), rockK));
    const width=max(fwidth(W.xz).x,fwidth(W.xz).y);
    const slope=fine.yz.mul(.124).mul(smoothstep(.013,.074,width).oneMinus())
      .add(patch.yz.mul(.0438).mul(smoothstep(.064,.228,width).oneMinus())).toVar();
    NQP.filmSlope.assign(vec2(dot(slope,dFdx(W.xz)),dot(slope,dFdy(W.xz))));
    bumpH.assign(rockK.mul(strata.mul(.014).add(crag.mul(.009)).sub(.01)));
    rough.assign(mix(mix(0.9, 0.55, wet1.mul(0.6)), mix(0.84, 0.36, wet1), rockK)); rimK.assign(0.2);
  });
  surface(18.5, 19.5, () => {    // overgrown lawn & forested mountain ridges: weeds, mud, mossy cliff strata
    if (!city) return;
    NQP.nap.assign(.929);
    const patch=vnSlope(W.xz.mul(6.1)).toVar(),fine=vnSlope(W.xz.mul(27)).toVar();
    const n1=vn(W.xz.mul(0.7)),n2=patch.x,n3=fine.x;
    base.mulAssign(n1.mul(0.6).add(0.5).add(n2.mul(0.3)).sub(n3.mul(0.15)));
    base.assign(mix(base, vec3(0.05, 0.04, 0.03), smoothstep(0.55, 0.75, vn(W.xz.mul(0.35).add(4.2))).mul(0.8)));
    const slopeK = smoothstep(.95, .62, N0.y).toVar();
    const elevK = smoothstep(.7, 5.2, W.y).toVar();
    const macroR = vn(W.xz.mul(.22).add(vec2(W.y.mul(.16), 7.3)));
    const rockK = smoothstep(.18, .60, slopeK.mul(1.15).add(elevK.mul(.24)).add(macroR.sub(.5).mul(.4))).toVar();
    const strata = vn(vec2(W.x.mul(.34).add(W.z.mul(.29)), W.y.mul(2.1).add(macroR.mul(1.9))));
    const crag = abs(vn(W.xz.mul(1.7).add(W.y.mul(1.35))).sub(.5)).mul(2);
    const rockCol = mix(vec3(.088,.094,.102), vec3(.21,.204,.192), strata.mul(.65).add(n3.mul(.35)))
      .mul(smoothstep(.04,.55,crag).mul(.56).add(.44));
    const ledgeMoss = smoothstep(.54,.86,N0.y).mul(smoothstep(.35,.75,vn(W.xz.mul(1.25).add(W.y.mul(.7)))));
    const cliff = mix(rockCol, vec3(.058,.098,.042).mul(n2.mul(.38).add(.78)), ledgeMoss.mul(.74));
    base.assign(mix(base, cliff.mul(wet1.mul(-.26).add(1)), rockK));
    const width=max(fwidth(W.xz).x,fwidth(W.xz).y);
    const slope=fine.yz.mul(.135).mul(smoothstep(.013,.074,width).oneMinus())
      .add(patch.yz.mul(.0366).mul(smoothstep(.064,.228,width).oneMinus())).toVar();
    NQP.filmSlope.assign(vec2(dot(slope,dFdx(W.xz)),dot(slope,dFdy(W.xz))));
    bumpH.assign(rockK.mul(strata.mul(.014).add(crag.mul(.009)).sub(.01)));
    rough.assign(mix(mix(0.92, 0.6, wet1.mul(0.5)), mix(0.84, 0.36, wet1), rockK)); rimK.assign(0.2);
  });
  surface(22.5, 23.5, () => {    // harbour: black oily water, long swell, rain rings, a rainbow fuel sheen
    if (!city) return;
    If(W.x.greaterThan(228).and(W.y.lessThan(-.51)),()=>{
      harbourFinish(W,T);
    }).Else(()=>{
      const sw = sin(W.x.mul(0.35).add(T.mul(0.7))).mul(0.5).add(sin(W.z.mul(0.23).sub(T.mul(0.5))).mul(0.5));
      const oil = smoothstep(0.55, 0.8, vn(W.xz.mul(0.08).add(vec2(T.mul(0.01), 0))));
      base.assign(vec3(0.008, 0.014, 0.016).add(cos(vec3(0, 0.33, 0.67).add(vn(W.xz.mul(0.4))).mul(6.2831)).mul(0.5).add(0.5).mul(0.03).mul(oil)));
      bumpH.assign(nqRipple(W.xz.mul(1.6), T).mul(0.003).mul(max(NQN.uRain, 0.2)).add(sw.mul(0.03)).add(vn(W.xz.mul(0.9).add(T.mul(0.15))).sub(0.5).mul(0.02)));
      rough.assign(0.05); metal.assign(0); envK.assign(NQN.uEnvK.mul(1.8)); rimK.assign(0); wetRefl.assign(0.9);
    });
  });
  surface(24.5, 25.5, () => {
    if (zp && D.NQ_ZTEX) {   // Meshy-scanned zombie: the texture carries skin, clothes and gore (uPT tone, uPS.x Cryo frost: rig.js)
      // Anchor everything to the bind pose. The scan already has individual
      // scars, lips and fabric. Its luminance carries the intact fine detail.
      const L=attribute('position','vec3'), q=L.mul(7).add(zRef('uSeed','float'));
      const tissue=materialReference('dermis','texture').toVar();
      const signals=zRef('uPE','vec3'),focus=signals.element(int(3)),eye=signals.element(int(4));
      const face=clampT(C.w,0,1);
      // Skin, hardware and textile blend through the same mip levels
      // as the scan. A change in roughness, a wound or a bright shirt
      // button cannot turn an exposed hand into woven fabric.
      const finish=tissue.a.sub(.75).mul(4);
      const cloth=clampT(finish.negate(),0,1).mul(face.oneMinus()).toVar();
      const neutral=smoothstep(.115,.367,max(nqTex.r,nqTex.g));
      const unsoiled=cloth.mul(smoothstep(.18,.54,tissue.b).oneMinus());
      const dyeMask=unsoiled.mul(neutral.mul(-.94).add(1));
      // No two of them dressed alike. Dark cloth takes one dye above the
      // waist and another below, light cloth a third. Complexion and hair
      // are products over the scan too, so its own detail survives.
      const garb=zRef('uGarb','vec3');
      const legs=smoothstep(-3,3,C.y.sub(garb.x)).oneMinus().mul(smoothstep(24,31,abs(C.x)).oneMinus());
      const crown=clampT(abs(finish),0,1).oneMinus().mul(smoothstep(-31,-23,C.y));
      const bare=max(face,clampT(finish,0,1)).mul(crown.oneMinus());
      const dye=mix(zRef('uDye','vec3'),zRef('uDye2','vec3'),legs);
      const person=mix(vec3(1),dye,dyeMask)
        .mul(mix(vec3(1),zRef('uShirt','vec3'),unsoiled.mul(neutral)))
        .mul(mix(vec3(1),zRef('uFlesh','vec3'),bare)).mul(mix(vec3(1),zRef('uHair','vec3'),crown));
      const tx=nqTex.mul(person).toVar();
      // Black cloth has nothing to multiply. A lighter dye also lifts it a little.
      tx.addAssign(max(dye.sub(1),vec3(0)).mul(dyeMask.mul(.02)));
      // Old blood, from before it turned: where this one was held, and
      // what it has eaten since. The lip line is measured per scan.
      const blots=zRef('uMarks','vec3'),reach=zRef('uStainR','vec3');
      const ragged=sin(L.y.mul(83).add(L.x.mul(57))).mul(sin(L.z.mul(71).sub(L.y.mul(29)))).mul(.021);
      const blot=(i,r)=>smoothstep(.5,1,length(L.sub(blots.element(int(i)))).add(ragged).div(max(r,1e-4))).oneMinus();
      const soiled=max(blot(0,reach.x),max(blot(1,reach.y),blot(2,reach.z))).mul(garb.y);
      const lip=C.y.add(bodyTint.element(int(9)).z);
      const spill=abs(C.x).sub(lip.mul(-.21));
      const run=sin(C.x.mul(4.7).add(zRef('uSeed','float').mul(7))).mul(.5).add(.5);
      const chin=smoothstep(-.7,1.2,lip).oneMinus().mul(smoothstep(-8.5,-5.5,lip)).mul(smoothstep(1.5,3.4,spill).oneMinus()).mul(face);
      const bib=smoothstep(-8,-5,lip).oneMinus().mul(smoothstep(-23,-17,lip.add(run.mul(17))))
        .mul(smoothstep(2.6,6.2,spill.sub(run)).oneMinus()).mul(smoothstep(-7,-2,C.z));
      const gore=max(soiled,max(chin,bib.mul(.8)).mul(garb.z));
      tx.assign(mix(tx,vec3(.098,.014,.01).mul(dot(tx,vec3(.299,.587,.114)).mul(1.5).add(.3)),gore.mul(.86)));
      NQP.flesh.assign(0);
      const lum=dot(tx,vec3(.299,.587,.114));
      // Upward-facing cloth and faces pick up sky even when backlit.
      const skyFill=smoothstep(-.72,.59,N0.y).mul(.277).add(.412);
      NQP.gi.mulAssign(skyFill.add(1));
      const stain=tissue.b, cavity=clampT(tissue.r.mul(1.35).sub(.23),.23,1);
      const weave=vec2(L.x.add(L.z.mul(.61)),L.y).mul(1540);
      // Resolve both diagonal frequencies of the product. Use an
      // analytic gradient for the weave so the specular lobe moves with
      // the cloth instead of the screen's finite-difference grid.
      const wx=dFdx(weave).toVar(),wy=dFdy(weave).toVar();
      const span=max(abs(wx.x).add(abs(wx.y)),abs(wy.x).add(abs(wy.y)));
      const visible=smoothstep(.712,2.04,span).oneMinus();
      NQP.filmSlope.assign(vec2(0));
      // Same pipeline and texture bindings across a transition. A draw-
      // uniform branch drops the subpixel layers on distant silhouettes.
      If(bodyTint.element(int(9)).y.greaterThan(.5),()=>{
        const wet=clampT(zRef('uDamp','float'),0,1);
        const radius=length(vec2(abs(C.x).sub(3.1),C.y.mul(1.8)));
        const eyes=smoothstep(.39,1.19,radius).oneMinus().mul(face);
        base.assign(tx.mul(tint).mul(wet.mul(-.09).add(1)));
        rough.assign(clampT(tissue.g.sub(wet.mul(.115)),.27,.94));
        nqOcc.assign(cavity);metal.assign(0);rimK.assign(.105);
        bumpH.assign(0);
        flash.mulAssign(.117);
        emis.assign(signals.element(int(5)).mul(eyes).mul(focus.z));
      }).Else(()=>{
        const mottled=vn(q.zy.mul(2.65).add(q.x.mul(1.1))).sub(.5);
        // Compute the height derivative at this point in the scan.
        // A difference across two adjacent fragments changes phase on
        // alternating pixel pairs as a sheen crosses a fold.
        const layer=(st,k)=>{
          const x=dFdx(st).toVar(),y=dFdy(st).toVar();
          const field=vnSlope(st).toVar();
          const da=max(abs(x),abs(y));
          const keep=smoothstep(.413,1.196,max(da.x,da.y)).oneMinus();
          const gradient=vec2(dot(field.yz,x),dot(field.yz,y)).mul(keep).mul(k).toVar();
          return {sample:field.x,variation:field.x.sub(.5).mul(keep),gradient};
        };
        const pits=layer(q.xy.mul(7.8).add(q.z.mul(4.1)),.00059+.33*.00058);
        const grain=layer(q.xy.mul(37).add(q.z.mul(21)),.00034);
        const clothFold=layer(q.xy.mul(5.9).add(q.z.mul(3)),.63*.00058);
        const pigment=pits.variation,micro=grain.variation;
        const close=smoothstep(1.35,4.8,length(W.sub(cameraPosition))).oneMinus();
        const fleck=micro.mul(close);
        const mud=smoothstep(.05,.75,L.y).oneMinus().mul(vn(q.xz.add(2.7))).mul(.35);
        const exposed=max(face,clampT(finish,0,1)).toVar();
        const fibre=visible.mul(cloth).toVar();
        const thread=sin(weave.x).mul(sin(weave.y)).mul(fibre);
        const slope=vec2(cos(weave.x).mul(sin(weave.y)),cos(weave.y).mul(sin(weave.x)))
          .mul(fibre).mul(.000048);
        NQP.filmSlope.assign(vec2(dot(slope,wx),dot(slope,wy)));
        // A little capillary colour on exposed cheeks. Desaturate the cold
        // cast of the lights in deep tissue without colouring teeth or cloth.
        const tissueTint=mix(vec3(.96,1.015,1.04),vec3(1.085,.98,.921),skin.z);
        const clothTint=mix(vec3(.78,.86,.96),vec3(1.11,1,.87),skin.z);
        const variation=mottled.mul(.119).add(pigment.mul(.126)).add(fleck.mul(.185)).add(thread.mul(.034));
        base.assign(tx.mul(tint).mul(mix(tissueTint,clothTint,cloth)).mul(variation.add(1)));
        base.mulAssign(mix(vec3(1),vec3(1.03,.985,.965),face.mul(mottled.add(.66))));
        base.assign(mix(base,vec3(.082,.067,.048),mud));
        // Fresh trauma has a dark centre, a damp broken margin, and retains
        // the local colour contrast of the surface underneath it.
        const cut=i=>length(W.sub(signals.element(int(i))));
        const d0=cut(0),d1=cut(1),d2=cut(2),age=signals.element(int(7));
        const nearest=min(d0,min(d1,d2));
        const stamp=select(d0.lessThanEqual(min(d1,d2)),age.x,select(d1.lessThan(d2),age.y,age.z));
        const plate=stamp.lessThan(0);
        const seconds=select(plate,stamp.negate().sub(1),stamp);
        // Confine the momentary highlight to the entry point and the
        // fabric it disturbs. Multiple hits keep their individual ages.
        const pulse=smoothstep(.031,.128,seconds).oneMinus()
          .mul(smoothstep(.036,.213,nearest).oneMinus());
        flash.mulAssign(pulse.mul(.942).add(.008));
        const dry=smoothstep(2.5,23,seconds);
        const spread=smoothstep(0,2.3,seconds);
        const hit=nearest.add(pigment.mul(.023)).add(fleck.mul(.012)).sub(spread.mul(.014));
        const blood=select(plate,float(0),smoothstep(.012,.059,hit).oneMinus()), puncture=smoothstep(.002,.018,hit).oneMinus();
        const red=mix(vec3(.246,.012,.007),vec3(.061,.012,.008),dry).mul(lum.mul(1.6).add(.32)).mul(pigment.add(.73));
        // A wound goes on bleeding. Cloth wicks it outward and skin lets
        // it run, measured in the bind pose so it stays with the body.
        const facing=attribute('normal','vec3');
        const seep=float(0).toVar(),fresh=float(0).toVar();
        // Most bodies are whole: one test on the draw's own values skips all three.
        If(blots.element(int(12)).y.add(blots.element(int(13)).y).add(blots.element(int(14)).y).greaterThan(0),()=>{
          for(let i=0;i<3;i++){
            const K=blots.element(int(12+i)),down=blots.element(int(6+i)),side=blots.element(int(9+i));
            const p=L.sub(blots.element(int(3+i))).toVar();
            const outward=cross(side,down);
            const along=dot(p,down),travel=max(K.x,1e-4),t=clampT(along.div(travel),0,1);
            const soak=smoothstep(.42,1,length(p).add(pigment.mul(.05)).add(ragged.mul(.7)).add(fleck.mul(.008)).div(max(K.y,1e-4))).oneMinus();
            const wander=sin(along.mul(47).add(K.y.mul(900))).mul(.0045).add(sin(along.mul(19).add(K.x.mul(77))).mul(.007)).mul(t);
            const across=dot(p,side).add(wander).toVar();
            const width=mix(.019,.008,t).add(pigment.mul(.005));
            const bead=smoothstep(.45,1,abs(across).div(width)).oneMinus().mul(smoothstep(.86,1,along.div(travel)).oneMinus());
            // A second, shorter thread leaves the wound to one side of the first.
            const thread=smoothstep(.45,1,abs(across.add(.021).add(along.mul(.09))).div(width.mul(.55))).oneMinus()
              .mul(smoothstep(.5,.62,along.div(travel)).oneMinus());
            const trail=max(bead,thread.mul(.85)).mul(smoothstep(-.004,.006,along))
              .mul(smoothstep(.05,.11,abs(dot(p,outward))).oneMinus()).mul(smoothstep(-.2,.3,dot(facing,outward)))
              .mul(stepT(.002,K.x));
            const mark=max(soak.mul(.88),trail);
            seep.assign(max(seep,mark));fresh.assign(max(fresh,mark.mul(K.z)));
          }
        });
        const shed=mix(vec3(.058,.012,.008),vec3(.25,.012,.007),fresh.div(max(seep,1e-3)))
          .mul(lum.mul(1.6).add(.32)).mul(pigment.add(.73));
        base.assign(mix(base,shed,seep.mul(mix(.9,.86,cloth))));
        base.assign(mix(base,red,blood.mul(.92)));
        base.mulAssign(puncture.mul(-.79).add(1));
        base.mulAssign(mix(vec3(1),vec3(1.08,.69,.61),stain.mul(skin.y).mul(.68)));
        base.assign(mix(base,lum.mul(1.5).add(.06).mul(vec3(.42,.62,.8)),skin.x.mul(.42)));
        // Keep the clamp local. Sharing wet1 with a disjoint pavement branch
        // can leave its temporary uninitialized on the WebGL backend.
        const rain=clampT(zRef('uDamp','float'),0,1).mul(mix(.68,1,smoothstep(-.48,.43,N0.y)));
        const trickle=layer(vec2(q.x.mul(16).add(q.z.mul(11)),q.y.mul(4).add(T.mul(1.55))),.00051);
        const run=rain.mul(close).mul(cloth.oneMinus());
        const bead=clampT(trickle.sample.sub(.77).div(.17),0,1).toVar();
        const beads=bead.pow2().mul(bead.mul(-2).add(3)).mul(run);
        const flow=bead.mul(bead.oneMinus()).mul(6/.17).mul(run);
        const wetCut=max(max(blood.mul(dry.mul(-.85).add(1)),stain.mul(.59)),fresh.mul(.8));
        // Damp cloth scatters between the raised threads. A soft return
        // keeps the folds in the near-black vest visible under the gantry.
        const nap=smoothstep(.006,.054,lum).mul(smoothstep(.054,.25,lum).oneMinus()).mul(cloth);
        base.addAssign(vec3(.021,.024,.028).mul(nap).mul(cavity));
        const fray=smoothstep(.002,.009,abs(hit.sub(.015))).oneMinus().mul(cloth);
        base.mulAssign(fray.mul(thread.mul(.38).sub(.25)).add(1));
        const slick=smoothstep(.295,.67,lum.add(.16).add(mottled.mul(.34))).mul(mix(exposed,face,.78)).mul(rain).mul(.55);
        const seam=clothFold.sample.mul(.63).add(pigment.mul(.33));
        const dark=smoothstep(.19,.57,seam).mul(cloth).mul(rain);
        // Deepen cloth fold crevices so suits, shirts and vests gain real textile depth
        const foldCrease=smoothstep(.22,.64,seam).mul(cloth).mul(cavity);
        base.mulAssign(dark.mul(-.218).add(1).mul(foldCrease.mul(-.18).add(1)));
        // Material separation: keep dry woven cloth truly matte (0.85..0.96) while skin stays waxy-damp and wounds stay glossy
        const clothRough=mix(tissue.g,max(tissue.g,float(.88)),cloth.mul(rain.mul(-.38).add(1)));
        // One pixel can cover a whole wrinkle. Widen its highlight by the
        // spread of slopes inside it, or wet skin glitters as it moves.
        const leaning=materialNormal.toVar(),lx=dFdx(leaning),ly=dFdy(leaning);
        const spreadN=min(dot(lx,lx).add(dot(ly,ly)).mul(.45),.3);
        rough.assign(clampT(clothRough.add(exposed.mul(.11)).add(spreadN).sub(rain.mul(mix(.1,.11,cloth))).add(fleck.mul(.092))
          .sub(beads.mul(.153)).sub(wetCut.mul(.265)).sub(slick.mul(.195)),.14,.96));
        base.mulAssign(rain.mul(cloth.mul(-.12).sub(.049)).add(1));
        const sculpt=pits.gradient.add(grain.gradient.mul(close))
          .add(clothFold.gradient).add(trickle.gradient.mul(flow));
        // Measure the cavity and wound relief about the pixel centre,
        // using the same footprint as the material texture. The wet lobe
        // magnifies even a single moving texel at the bridge of the nose.
        const st=attribute('uv','vec2');
        const ax=dFdx(st).mul(.5).toVar(),ay=dFdy(st).mul(.5).toVar();
        const height=coord=>{
          const t=materialReference('dermis','texture').context({getUV:()=>coord}).rgb;
          return t.x.mul(.00215).sub(t.z.mul(.00083));
        };
        const skinDx=height(st.add(ax)).sub(height(st.sub(ax)));
        const skinDy=height(st.add(ay)).sub(height(st.sub(ay)));
        NQP.filmSlope.addAssign(sculpt.add(vec2(skinDx,skinDy)));
        bumpH.assign(puncture.mul(-.0033));
        const chip=select(plate,smoothstep(.006,.024,abs(hit.sub(.027))).oneMinus(),float(0));
        base.assign(mix(base,vec3(.387,.342,.287),chip.mul(.72)));
        metal.assign(chip.mul(.83));rimK.assign(.105);
        rough.assign(mix(rough,.268,chip));
        nqOcc.assign(cavity);
        // Shade the eyes in continuous head space, constrained by each painted
        // eyelid. Iris, cloudy cornea and catchlight have different angular sizes.
        const x=abs(C.x).sub(3.1),y=C.y.sub(x.mul(.095));
        const lid=length(vec2(x.div(1.1),y.div(.54))).div(eye.x);
        const shape=bodyTint.element(int(9));
        const socket=stepT(.05,shape.x).mul(smoothstep(.67,1.13,lid).oneMinus().mul(smoothstep(1.6,2.5,abs(C.z)).oneMinus()));
        const lateral=sign(C.x),drive=bodySkin.element(int(9));
        // Match the open cavity after the high-detail index drops out.
        // Use a filtered aggregate enamel band as the crowns become
        // subpixel, with the jaw already deforming the underlying scan.
        If(shape.x.greaterThan(.35).and(C.w.greaterThan(.08)).and(C.w.lessThan(1.1)).and(C.y.lessThan(-2.4)),()=>{
          const mx=C.x.mul(.342),my=C.y.add(shape.z).add(mx.mul(mx).mul(.29)).div(shape.x);
          const d=length(vec2(mx,my.mul(1.12)));
          const cavity=smoothstep(.68,1.07,d).oneMinus().mul(face);
          const teeth=smoothstep(.066,.29,abs(my)).mul(smoothstep(.47,.83,abs(my)).oneMinus())
            .mul(smoothstep(.48,.82,abs(mx)).oneMinus()).mul(pigment.add(.54));
          const band=vec3(.013,.002,.001).add(vec3(.205,.16,.117).mul(teeth));
          base.assign(mix(base,band,cavity));nqOcc.mulAssign(cavity.mul(-.41).add(1));
          rough.assign(mix(rough,.68,cavity));
        });
        const dx=x.sub(focus.x.mul(lateral)).sub(drive.x),dy=y.sub(focus.y).add(lateral.mul(drive.y));
        const rr=length(vec2(dx,dy));
        const iris=smoothstep(.451,.584,rr).oneMinus();
        const radius=rr.add(drive.z.mul(.034)).add(DREAD.beam.w.mul(.049));
        const pupil=smoothstep(.219,.285,radius.add(PRU.day.mul(.061))).oneMinus();
        const haze=mix(.12,eye.y,smoothstep(-.5,.5,C.x));
        const shade=smoothstep(-.38,.44,y).mul(-.55).add(.96);
        const eyeTint=clampT(signals.element(int(5)),vec3(0),vec3(1));
        const irisCol=mix(vec3(.074,.086,.072),vec3(.253,.302,.259),haze).add(eyeTint.mul(.023));
        const sclera=vec3(.405,.382,.352).mul(shade);
        const cornea=mix(sclera,irisCol.mul(shade),iris).mul(pupil.mul(haze.mul(.6).sub(.951)).add(1));
        const detail=smoothstep(3.2,9.8,length(W.sub(cameraPosition))).oneMinus();
        const glint=smoothstep(.032,.147,length(vec2(dx.add(sign(C.x).mul(.18)),dy.sub(.151))))
          .oneMinus().mul(detail).mul(eye.z);
        const eyeball=mix(vec3(.32,.3,.259),cornea,detail);
        const eyeZone=smoothstep(1,1.57,lid).oneMinus().mul(smoothstep(1.6,2.5,abs(C.z)).oneMinus());
        // Sunken orbital shadow and gaunt cheek/jaw hollows break up smooth scanned head contours
        const orbitalAO=smoothstep(.95,2.15,lid).oneMinus().mul(socket.oneMinus()).mul(smoothstep(1.5,2.6,abs(C.z)).oneMinus());
        const gaunt=smoothstep(-1.9,-5.2,C.y).mul(smoothstep(1.15,3.5,abs(C.x))).mul(face).mul(socket.oneMinus());
        base.assign(mix(base,vec3(lum).mul(vec3(.78,.71,.64)),eyeZone.mul(.82)));
        base.mulAssign(orbitalAO.mul(-.36).add(1).mul(gaunt.mul(-.24).add(1)));
        nqOcc.mulAssign(orbitalAO.mul(-.32).add(1).mul(gaunt.mul(-.18).add(1)));
        base.assign(mix(base,eyeball,socket));
        rough.assign(mix(rough,.165,socket));
        bumpH.addAssign(socket.mul(.00084));
        const edge=abs(dot(N0,normalize(cameraPosition.sub(W)))).oneMinus();
        emis.assign(vec3(.029,.008,.004).mul(edge).mul(face).mul(cavity).mul(skin.x.oneMinus()));
        const reflect=vec3(.82,.91,1).mul(glint).mul(.91);
        // Moisture accumulates on the brow and cheekbone. Use broad highlights
        // from the same sky and shop light directions as the silhouette fill.
        const V=normalize(cameraPosition.sub(W)),R=THREE.TSL.reflect(V.negate(),N0);
        const key=pow(max(0,dot(R,vec3(-.413,.805,.426))),13);
        const side=pow(max(0,dot(R,vec3(.845,.343,.409))),17);
        const sheen=vec3(.19,.22,.255).mul(key).add(vec3(.144,.099,.075).mul(side));
        emis.addAssign(sheen.mul(slick.add(.25).mul(mix(exposed,face,.32))).mul(cavity).mul(NQN.uZRim).mul(1.4));
        // Grazing cotton/wool microfiber sheen on matte cloth (replaces plastic specular)
        const clothRim=pow(clampT(abs(dot(N0,V)),0,1).oneMinus(),3.1).mul(cloth).mul(cavity).mul(rain.mul(-.45).add(1));
        emis.addAssign(PRU.ambHi.mul(.75).add(NQN.uSunCol.mul(.18)).add(vec3(.02)).mul(clothRim).mul(.13));
        // Anisotropic shine on scanned scalp hair (above brow, dark low-lum crown)
        const scalp=smoothstep(1.35,2.65,C.y).mul(crown).mul(smoothstep(.09,.24,lum).oneMinus()).mul(socket.oneMinus());
        // The 2K scan draws the strands. What is added is their shine, in
        // the hair's own colour: black hair does not turn white in the sun.
        const Hhair=normalize(V.add(NQN.uSunDir));
        const upH=select(abs(N0.y).greaterThan(.92),vec3(0,0,1),vec3(0,1,0));
        const Thair=normalize(upH.sub(N0.mul(dot(upH,N0))));
        const sinTH=sqrt(max(.001,float(1).sub(pow(dot(Hhair,Thair),2))));
        // Soaked hair clumps and stays rough. A smooth cap of it shone like a helmet.
        rough.assign(mix(rough,max(rough,float(.88)),scalp));
        const hairSpec=pow(sinTH,24).mul(scalp).mul(base);
        emis.addAssign(NQN.uSunCol.mul(.45).add(PRU.ambHi.mul(.55)).mul(hairSpec).mul(.42).mul(cavity));
        NQP.flesh.assign(mix(exposed,face,.52).mul(cavity).mul(skin.x.oneMinus()).mul(scalp.oneMinus()).mul(socket.oneMinus()));
        const sunEye=NQN.uSunCol.mul(pow(max(0,dot(R,NQN.uSunDir)),72)).mul(.62).mul(detail);
        emis.addAssign(eyeTint.mul(focus.z).mul(iris.mul(.72).add(.28)).mul(pupil.mul(-.66).add(1))
          .add(reflect).add(sunEye).mul(socket));
        // Bind-space mottling, tiny branching vessels and folded creases at
        // close range. Restrict these to estimated bare skin, never the mask.
        const bare=exposed.mul(smoothstep(.54,.76,tissue.g).oneMinus()).mul(close);
        const vessel=abs(pigment.add(mottled.mul(.28)).add(fleck.mul(.07)));
        const vein=smoothstep(.012,.061,vessel).oneMinus().mul(smoothstep(.08,.37,mottled)).mul(bare);
        const fold=sin(C.y.mul(13).add(pigment.mul(2.2)).add(x.mul(x).mul(.6)));
        const crease=smoothstep(.75,.99,fold).mul(smoothstep(.45,1.31,abs(C.y)))
          .mul(smoothstep(1.1,2.85,abs(C.y)).oneMinus()).mul(bare).mul(drive.z.mul(.66).add(.34));
        base.mulAssign(mix(vec3(1),vec3(.68,.36,.45),vein.mul(.67).add(crease.mul(.36))));
        bumpH.subAssign(crease.mul(.00047));
        // Skin landmarks are continuous across albedo charts. Fill in the
        // bridge, nose wings, under-eye bags and tense brow at inspection
        // range. Derivative thresholds keep pores stable when moving away.
        const poresUV=vec2(C.x.add(C.z.mul(.35)),C.y.add(C.z.mul(.29))).mul(7.86);
        const footprint=fwidth(poresUV);
        const resolve=smoothstep(.43,1.34,max(footprint.x,footprint.y)).oneMinus();
        If(C.w.greaterThan(.03).and(C.w.lessThan(1.3)).and(close.greaterThan(0)),()=>{
          const nasal=length(vec2(abs(C.x).sub(.824),C.y.add(3.631).sub(abs(C.x).mul(.166))).mul(vec2(1.08,2.162)));
          const nostril=smoothstep(.13,.55,nasal.add(pigment.mul(.08))).oneMinus()
            .mul(smoothstep(.74,1.63,C.z)).mul(smoothstep(1.55,2.67,abs(C.x)).oneMinus());
          const fold=abs(abs(C.x).sub(1.46).add(C.y.add(3.32).mul(.518)).add(pigment.mul(.12)));
          const crease=smoothstep(.014,.137,fold).oneMinus().mul(smoothstep(-6.51,-5.76,C.y))
            .mul(smoothstep(-4.39,-3.27,C.y).oneMinus());
          const trough=length(vec2(x.mul(.59),C.y.add(.018)));
          const bag=smoothstep(.085,.33,abs(trough.add(pigment.mul(.15)).sub(.892))).oneMinus()
            .mul(smoothstep(-.43,.01,C.y).oneMinus());
          const inflamed=bag.mul(.44).add(crease.mul(.63)).add(nostril.mul(.952));
          const pore=vn(poresUV.add(zRef('uSeed','float'))).sub(.5).mul(resolve);
          const dotPore=smoothstep(.17,.37,pore).mul(.69).add(pore.mul(.311));
          const zone=bare.mul(socket.oneMinus());
          const freckles=smoothstep(.24,.39,pigment.add(micro.mul(.31))).mul(zone);
          base.mulAssign(mix(vec3(1),vec3(.66,.484,.357),freckles.mul(.402)));
          base.mulAssign(mix(vec3(1),vec3(.59,.28,.32),zone.mul(inflamed).mul(.79)));
          base.mulAssign(zone.mul(nostril).mul(-.82).add(1));
          base.mulAssign(dotPore.mul(zone).mul(-.088).add(1));
          bumpH.subAssign(zone.mul(bag.mul(.00036).add(nostril.mul(.0011)).add(crease.mul(.000245)).add(dotPore.mul(.000032))));
          rough.assign(clampT(rough.add(zone.mul(dotPore.mul(.049).add(nostril.mul(.21)).sub(bag.mul(.075)))),.224,.93));
        });
        If(C.w.greaterThan(1.5),()=>{
          NQP.flesh.assign(select(C.w.lessThan(2.5),float(.25),float(0)));
          NQP.filmSlope.assign(vec2(0));
          const tag=C.w,enamel=abs(tag.sub(3)).lessThan(.25),organic=tag.lessThan(3.5);
          const hard=abs(tag.sub(8)).lessThan(.25),matte=tag.greaterThan(5.5);
          base.assign(C.rgb.mul(tint).mul(fleck.mul(.21).add(pigment.mul(.25)).add(1)));
          rough.assign(select(matte,float(.684),select(enamel,float(.37),float(.415))).sub(rain.mul(.11)));
          rough.assign(select(hard,float(.352).add(fleck.mul(.112)),rough));
          metal.assign(select(hard,float(.639),float(0)));
          nqOcc.assign(select(organic,float(.63),float(.87)));
          bumpH.assign(0);
          NQP.filmSlope.assign(grain.gradient.mul(.4118).mul(close));
          emis.assign(vec3(0));rimK.assign(.022);
          const st=attribute('uv','vec2');
          If(tag.lessThan(2.5),()=>{
            // Recessed palate and inner cheeks are in shadow. Dampen
            // reflected light deep in the mouth, retain the wet lip rim.
            const depth=smoothstep(.24,.73,st.y.negate());
            const film=smoothstep(.09,.25,st.y.negate()).mul(depth.oneMinus());
            const groove=sin(st.x.mul(131).add(mottled.mul(6))).mul(.5).add(.5);
            base.mulAssign(1.1).mulAssign(depth.mul(-.65).add(1)).mulAssign(film.mul(groove).mul(.169).add(.942));
            // The turned-out edge is a dead lip: drained, dark and cracked, not painted.
            const rim=smoothstep(.04,.3,st.y.negate()).oneMinus();
            const dead=vec3(.84,.66,.66).mul(dot(base,vec3(.4,.4,.2))).mul(groove.mul(.3).add(.62));
            base.assign(mix(base,dead,rim.mul(.92)));
            rough.assign(depth.mul(.50).add(.367).add(rim.mul(.12)).sub(film.mul(.113)));
            metal.assign(depth.mul(.66));nqOcc.assign(depth.mul(-.512).add(.65));
          });
          If(enamel,()=>{
            const neck=smoothstep(.09,.67,st.y.add(fleck.mul(.152))).oneMinus();
            const thin=smoothstep(.65,.89,st.y.add(pigment.mul(.081)));
            base.mulAssign(mix(vec3(1),vec3(.826,.675,.583),neck));
            base.mulAssign(mix(vec3(1),vec3(1.05,1.066,1.136),thin));
            rough.assign(clampT(neck.mul(.18).add(.299).add(fleck.mul(.109)),.23,.545));
            nqOcc.assign(neck.mul(-.41).add(.875));
          });
          If(abs(tag.sub(5)).lessThan(.25),()=>{
            const meniscus=smoothstep(1.06,1.31,abs(st.y)).oneMinus();
            const dark=smoothstep(1.24,1.58,abs(st.y));
            base.mulAssign(mix(vec3(1.157,.932,.838),vec3(.67,.612,.585),dark));
            rough.assign(mix(.612,.199,meniscus));nqOcc.assign(.594);
            emis.assign(sheen.mul(meniscus).mul(eye.z).mul(NQN.uZRim).mul(1.27));
          });
          If(abs(tag.sub(6)).lessThan(.25),()=>{
            // Anisotropic Kajiya-Kay strand shading on procedural hair tufts
            const lock6=st.x.mul(72).add(vn(st.mul(14)).mul(4.5)).toVar();
            const strand6=sin(lock6).mul(smoothstep(.7,2.2,fwidth(lock6)).oneMinus()).mul(close);
            base.mulAssign(strand6.mul(.18).add(.96));base.mulAssign(zRef('uHair','vec3'));
            // A white highlight on a black strand under a close lamp turns it to straw.
            rough.assign(.95);
            emis.addAssign(NQN.uSunCol.mul(.42).add(PRU.ambHi.mul(.58)).mul(pow(sinTH,22)).mul(strand6.mul(.35).add(.68)).mul(base).mul(.5));
          });
          If(tag.greaterThan(7.5).or(tag.greaterThan(6.5).and(part.greaterThan(7.5))),()=>{
            const tape=abs(tag.sub(9)).lessThan(.25);
            const glint=tag.greaterThan(9.5);
            const returnLight=max(0,dot(V,N0));
            // Retroreflective strips brighten only when the light source
            // follows the observer. Other surfaces receive the sky reflection.
            const beam=smoothstep(.904,.99,dot(V.negate(),DREAD.beam.xyz)).mul(DREAD.beam.w);
            const backscatter=pow(returnLight,6).mul(beam).mul(2.67);
            const highlight=smoothstep(-.12,.48,R.y).mul(.237).add(key.mul(.621)).add(side.mul(.28));
            const scuff=smoothstep(-.31,.197,pigment.add(fleck.mul(.23)));
            const rivulet=smoothstep(.37,.84,vn(q.xz.mul(vec2(17,4.2)).add(q.y.mul(.47)).add(pigment.mul(.19))));
            const coat=rain.mul(rivulet.mul(.583).add(.417));
            rough.assign(select(glint,float(.16),max(.151,rough.add(scuff.mul(.084)).sub(coat.mul(.394)))));
            metal.assign(mix(metal,.068,coat.mul(.67)));
            base.mulAssign(coat.mul(-.129).add(1));
            emis.assign(select(tape,C.rgb.mul(backscatter),vec3(.228,.248,.27).mul(highlight)
              .mul(select(glint,float(1),float(.307))).mul(scuff.mul(-.52).add(1))
              .mul(PRU.day.mul(.654).add(.384))));
            If(tag.greaterThan(10.5),()=>{emis.addAssign(lampGlass(W,N0))});
          });
          // Reinforced knuckles.
          // Shade the glove in panel coordinates so seams stay put under
          // skinning. Fade out detail finer than the pixel footprint.
          If(tag.greaterThan(7.125).and(tag.lessThan(7.5)),()=>{
            const sd=st.sub(.5).abs().toVar();
            const along=select(sd.x.greaterThan(sd.y),st.y,st.x);
            const edge=select(tag.lessThan(7.224),float(.46),max(sd.x,sd.y).oneMinus().sub(.5));
            const px=max(abs(ax).add(abs(ay)).x,abs(ax).add(abs(ay)).y).mul(2);
            const k=smoothstep(.014,.042,px).oneMinus().mul(close);
            const bead=smoothstep(.008,.021,abs(edge.sub(.118))).oneMinus();
            const stitch=smoothstep(-.42,.48,sin(along.mul(51).add(.52))).mul(bead).mul(k);
            const rim=smoothstep(.021,.053,abs(edge.sub(.124))).oneMinus();
            const pitch=vec2(33,37);
            const pebble=vnSlope(st.mul(pitch).add(q.x)).toVar();
            const worn=pebble.x.sub(.5).mul(k);
            const wear=smoothstep(.16,.39,fleck.add(pigment.mul(.56)).add(worn.mul(.67))).mul(k);
            const cut=sin(st.y.mul(9*TAU).add(st.x.mul(1.47)));
            const pad=smoothstep(.082,.192,edge);
            const ribbed=stepT(7.3,tag);
            const groove=smoothstep(.36,.86,cut).mul(pad).mul(k).mul(ribbed);
            const hard=stepT(7.38,tag);
            const baseCol=C.rgb.mul(tint);
            const tex=clampT(fleck.mul(1.07).add(pigment.mul(.958)).add(.956).add(worn.mul(.291)),.366,1.81);
            const add=wear.mul(rim.mul(.65).add(.147)).add(stitch.mul(.524));
            base.assign(baseCol.mul(tex).mul(groove.mul(-.43).add(1)).mul(rim.mul(-.43).add(1)));
            base.addAssign(vec3(.189,.144,.079).mul(add));
            const stripe=smoothstep(.033,.057,abs(abs(st.y.sub(.52)).sub(.092))).oneMinus()
              .mul(stepT(7.456,tag)).mul(rim.mul(-.704).add(1));
            const paint=mix(vec3(.378,.113,.033),vec3(.353,.301,.221),stepT(.5,st.y));
            base.assign(mix(base,paint.mul(tex),stripe.mul(wear.mul(-.641).add(.819))));
            base.mulAssign(rain.mul(-.123).add(1));
            metal.assign(hard.mul(.143).add(.023));
            rough.assign(clampT(float(.726).sub(hard.mul(.091)).sub(rain.mul(.156))
              .add(fleck.mul(.287)).add(pigment.mul(.208)).add(groove.mul(.147)).add(worn.mul(.087)),.209,.832));
            const relief=pebble.yz.mul(pitch).mul(.000127).add(vec2(1.47,9*TAU)
              .mul(cos(st.y.mul(9*TAU).add(st.x.mul(1.47))))
              .mul(ribbed).mul(pad).mul(-.000219));
            NQP.filmSlope.assign(vec2(dot(relief,ax),dot(relief,ay)).mul(k).add(grain.gradient.mul(1.09).mul(close)));
            nqOcc.assign(rim.mul(-.34).add(.788));rimK.assign(.066);emis.assign(vec3(0));
          });
          If(abs(tag.sub(4)).lessThan(.25),()=>{
            // Radial fibres converge at the pupil. Capillaries enter
            // from the canthi rather than running across the iris.
            const canthus=smoothstep(.39,1.21,abs(x));
            const filaments=abs(sin(C.y.mul(24).add(vn(C.xy.mul(5.3)).mul(5.4)).add(x.mul(2.31))));
            const vascular=smoothstep(.032,.268,filaments).oneMinus().mul(canthus);
            const rim=smoothstep(.26,.58,abs(C.y)).mul(.68).add(canthus.mul(.44));
            const limbus=smoothstep(.39,.53,rr).mul(smoothstep(.5,.64,rr).oneMinus());
            const clouds=max(haze.mul(.66),C.z.mul(.94));
            const fibres=vn(normalize(vec2(dx.add(.001),dy)).mul(25)).mul(.55).add(.63);
            const core=irisCol.mul(fibres).mul(pupil.mul(-.954).add(1));
            const white=mix(vec3(.311,.288,.264),vec3(.227,.062,.037),min(1,vascular.mul(.71).add(rim.mul(.36))));
            const globe=mix(white,core,iris).mul(limbus.mul(-.50).add(1));
            const occult=smoothstep(.18,.54,abs(C.y)).mul(-.57).add(.96)
              .mul(smoothstep(.68,1.31,abs(x)).mul(-.64).add(1));
            base.assign(mix(globe,vec3(.226,.252,.253),clouds.mul(iris)).mul(shade).mul(occult));
            rough.assign(.147);nqOcc.assign(.86);bumpH.assign(0);
            // Highlights are reflected by the bulge of the globe, not
            // painted on the pupil. Small secondary glints fade in shade.
            const sky=smoothstep(.14,.51,R.y).mul(PRU.day.mul(.37).add(.116));
            const strip=smoothstep(.012,.138,abs(R.y.sub(.32))).oneMinus().mul(smoothstep(.17,.32,abs(R.x)));
            const catchLight=pow(max(0,dot(R,vec3(-.367,.639,-.676))),117)
              .add(pow(max(0,dot(R,vec3(.488,.744,.456))),98));
            const cast=vec3(.218,.264,.304).mul(sky.add(strip.mul(.196)))
              .add(vec3(1,.972,.904).mul(catchLight).mul(.68)).add(reflect.mul(.57));
            emis.assign(eyeTint.mul(focus.z).mul(iris).mul(.54)
              .add(cast.mul(occult).mul(eye.z).mul(detail)));
          });
        });
        rigFilm(L,C,rain,cloth,close);
      });
    } else {                  // wreck paint (Meshy cars): faded on top, rusting at the arches and sills (nqm.x is the baked wear mask)
      const wear = mx; emis.assign(iemit.mul(dynK));
      const n1 = vn(W.xz.mul(2.3).add(W.y.mul(1.7))), n2 = vn(fcW.mul(7.3).add(N0.xz.mul(3.1)));
      const oxid = smoothstep(0.5, 0.95, N0.y).mul(n1.mul(0.4).add(0.6));
      base.assign(mix(base, vec3(dot(base, vec3(0.333))).mul(1.1).add(0.01), oxid.mul(0.3)));
      const rustM = wear.mul(smoothstep(0.3, 0.75, n1.add(n2.sub(0.5).mul(0.3)))).mul(0.8);
      base.assign(mix(base, mix(vec3(0.15, 0.06, 0.025), vec3(0.3, 0.12, 0.04), n2), rustM));
      const dirt = smoothstep(0.7, 0.1, W.y).mul(n1.mul(0.4).add(0.6));
      base.assign(mix(base, vec3(0.045, 0.04, 0.035), dirt.mul(0.5)));
      const scr = smoothstep(0.93, 1.0, vn(vec2(fcW.x.mul(38), fcW.y.mul(2.5).add(N0.y.mul(7)))));
      base.addAssign(scr.mul(0.05).mul(rustM.oneMinus()));
      rough.assign(mix(mix(0.28, 0.55, oxid), 0.92, max(rustM, dirt.mul(0.8))).add(streak.mul(0.05).mul(wetK)));
      metal.assign(rustM.oneMinus().mul(0.22)); envK.assign(NQN.uEnvK.mul(mix(1.5, 0.25, max(rustM, dirt)))); rimK.assign(0.9);
      bumpH.assign(scr.mul(-0.0008).add(rustM.mul(n2).mul(0.003)));
      if(D.NQ_CAR)wreckFinish(mat.greaterThan(25.1),wet1);
    }
  });
  surface(5.5, 7.5, () => {      // sculpted characters / armour: rgb = (ao, cloth mask, blood mask)
    const ao = C.r, clm = C.g, bl = C.b.toVar();
    base.assign(mix(skin, tint, clm));
    if (zp) { bl.assign(smoothstep(0.3, 0.95, bl)); base.assign(mix(base, vec3(0.085, 0.01, 0.007), bl.mul(0.85))); }   // blood in stains and runs
    else if (vm) base.assign(mix(base, vec3(.62, .245, .072), bl)); // gloves reserve blue for anodized copper
    else base.assign(mix(base, vec3(0.13, 0.008, 0.006), bl.mul(0.92)));
    base.mulAssign(ao);
    emis.assign(iemit.mul(mx).mul(dynK));
    const armour = zp ? stepT(6.5, part).mul(stepT(part, 8.5)) : stepT(6.5, mat);
    rough.assign(mix(mix(mix(0.62, 0.88, clm), 0.25, bl), 0.55, armour)); metal.assign(armour.mul(0.08)); rimK.assign(0.6);
    if (vm) {
      rough.assign(mix(mix(.76,.31,clm),.23,bl));
      metal.assign(mix(clm.mul(.46),.79,bl));
      rimK.assign(clm.mul(.48).add(.35));
    }
    if (zp) {   // decay: mottled skin, dark veins, wet wounds; grimy clothes torn open to the skin beneath
      const L = attribute('position', 'vec3'), q = L.mul(7).add(zRef('uSeed', 'float')).toVar(), skinM = clm.oneMinus().mul(armour.oneMinus());
      const mott = vn(q.xy.mul(1.3).add(q.z.mul(0.7)));
      const vein = smoothstep(0.03, 0, abs(vn(q.xz.mul(2.1).add(q.y.mul(0.6))).sub(0.5))).mul(skinM).mul(smoothstep(0.4, 0.7, vn(q.xy.mul(0.7).add(3.3))));
      const wound = smoothstep(0.68, 0.78, vn(q.yz.mul(0.8).add(7.3))).mul(armour.oneMinus());
      const tear = smoothstep(0.8, 0.86, vn(q.xy.mul(1.6).add(3.1))).mul(clm).mul(armour.oneMinus());
      const face = stepT(4.5, part).mul(stepT(part, 6.5));
      base.mulAssign(mix(1, ao.mul(ao), face.mul(0.85)));                              // deep sockets, mouth and nostrils read as holes
      const lum = dot(base, vec3(0.3, 0.55, 0.15)).toVar();
      base.assign(mix(base, lum.mul(vec3(0.86, 0.97, 0.8)), skinM.mul(0.4)));         // grey-green pallor
      base.assign(mix(base, base.mul(vec3(0.78, 0.72, 0.82)).mul(mott.mul(0.6).add(0.65)), skinM.mul(0.85)));
      base.assign(mix(base, base.mul(vec3(0.38, 0.3, 0.45)), vein.mul(0.8)));
      base.assign(mix(base, lum.mul(vec3(0.9, 1.0, 0.85)), clm.mul(0.26).mul(armour.oneMinus())));   // clothes: faded, filthy
      base.assign(mix(base, mix(skin.mul(ao).mul(0.45), vec3(0.09, 0.012, 0.008).mul(ao), 0.35), tear));   // rips show dark, bloodied skin
      base.mulAssign(clm.mul(tear.oneMinus()).mul(0.4).mul(vn(q.xz.mul(3).add(1.7))).oneMinus());
      base.assign(mix(base, vec3(0.16, 0.015, 0.012).mul(ao), wound.mul(0.9)));
      const dry = smoothstep(0.25, 0.6, vn(q.xy.mul(2.3).add(5.1)));                 // old blood dries brown-black; fresh stays wet and red
      base.assign(mix(base, vec3(0.07, 0.025, 0.018).mul(ao), bl.mul(dry).mul(0.65)));
      const mud = smoothstep(0.05, 0.8, L.y).oneMinus().mul(vn(q.xz.mul(0.9).add(2.7)).mul(0.55).add(0.45));   // street grime up the legs
      base.assign(mix(base.mul(mud.mul(-0.35).add(1)), vec3(0.075, 0.06, 0.045).mul(ao), mud.mul(0.4).mul(clm.mul(0.6).add(0.4))));
      base.assign(mix(base, base.mul(vec3(0.72, 0.6, 0.78)), skinM.mul(smoothstep(0.7, 1.3, L.y).oneMinus()).mul(0.35)));   // livor mortis
      rough.assign(mix(rough, 0.12, max(wound, bl.mul(dry.oneMinus()))));
      rough.assign(mix(rough, rough.mul(0.72), wet1.mul(skinM)));                      // rain: a thin sheen on skin, cloth dark and heavy
      rough.assign(mix(rough, 0.16, wet1.mul(skinM).mul(smoothstep(0.35, 0.9, N0.y))));
      base.mulAssign(wet1.mul(clm).mul(armour.oneMinus()).mul(-0.2).add(1));
      bumpH.assign(mott.sub(0.5).mul(0.004).mul(skinM).sub(wound.mul(0.008)).add(vein.mul(0.003)).add(vn(q.xy.mul(6)).sub(0.5).mul(0.0015).mul(clm)));
      const eye = stepT(0.97, mx).mul(stepT(4.5, part)).mul(stepT(part, 5.5));          // milky, bloodshot eyes with burning pupils
      base.assign(mix(base, vec3(0.3, 0.1, 0.07).mul(mix(1, vn(q.xy.mul(9)).mul(0.4).add(0.7), 0.5)), eye));
      rough.assign(mix(rough, 0.08, eye)); rimK.assign(mix(rimK, 0, eye));
      emis.addAssign(iemit.mul(eye).mul(3.2));
      const tooth = stepT(0.2, mx).mul(stepT(mx, 0.35)).mul(stepT(4.5, part)).mul(stepT(part, 6.5));   // stained, cracked enamel
      base.assign(mix(base, vec3(0.3, 0.25, 0.15).mul(ao).mul(vn(q.xy.mul(20)).mul(0.25).add(0.75)), tooth)); rough.assign(mix(rough, 0.3, tooth)); emis.mulAssign(tooth.oneMinus());
      emis.addAssign(vec3(0.5, 0.07, 0.045).mul(bl.mul(bl).mul(tooth.oneMinus())).mul(vn(q.xy.mul(5).add(q.z)).mul(0.25).add(0.55)));   // open wounds glow faintly
      rimK.assign(mix(rimK, 1.35, bl));
    }
  });
  surface(19.5, 20.5, () => {    // painted plaster: soft mottling, scuffed low down, faint roller texture
    if (!city) return;
    const n1 = vn(fcW.mul(1.3).add(N0.xz.mul(3))), n2 = vn(fcW.mul(9)), n3 = vn(vec2(fcW.x.mul(40), fcW.y.mul(2)));
    base.mulAssign(n1.mul(0.14).add(0.9).sub(n2.mul(0.05)).sub(n3.mul(0.03)).mul(smoothstep(0.45, 0, W.y).mul(0.3).mul(stepT(0.5, abs(N0.y)).oneMinus()).oneMinus()));
    rough.assign(n2.mul(-0.08).add(0.85)); rimK.assign(0.15); bumpH.assign(n2.mul(0.0006).add(n3.mul(0.0003)));
    nqTL.assign(6); nqTS.assign(0.7);
  });
  surface(25.5, 26.5, () => {    // broadleaf trees and shrubs. Red vertex channel separates foliage from bark.
    if (!city) return;
    const leaf = mx, clump = vn(W.xz.mul(1.7).add(W.y.mul(1.3))).toVar();
    const micro = vn(W.xz.mul(19).add(W.y.mul(15)));
    const veins = smoothstep(.006,.19,base.g).mul(.76).add(.24);
    const fine = stepT(26.04,mat);
    const V = normalize(cameraPosition.sub(W));
    const sunDir = NQN.uSunDir;
    const density = smoothstep(.14,.83,clump.add(N0.y.mul(.14))).toVar();
    // Subtle warm sunlit crown vs deeper emerald-blue inner canopy tint
    const leafVar = mix(vec3(.78,.88,.82), vec3(1.16,1.10,.86), density);
    base.mulAssign(mix(vec3(1), leafVar.mul(micro.mul(.12).add(.94)), leaf));
    const jade = mix(vec3(.026,.105,.081),vec3(.14,.30,.088),clump).mul(fine.mul(-.72).add(1));
    base.addAssign(jade.mul(veins).mul(leaf).mul(density.mul(.68).add(.26)));
    // Physically motivated backlit sun subsurface scattering through thin leaf blades
    const backlit = pow(max(0, dot(V.negate(), sunDir)), 3.2);
    const wrapSun = clampT(dot(N0, sunDir).mul(.45).add(.55), 0, 1);
    const sss = NQN.uSunCol.mul(vec3(.88, 1.18, .38)).mul(backlit.mul(.52).add(wrapSun.mul(.14))).mul(density.mul(.58).add(.42));
    const skyBounce = PRU.ambHi.mul(smoothstep(-.3, .85, N0.y).mul(.45).add(.18));
    emis.assign(jade.mul(veins).mul(leaf).mul(density).mul(NQN.uNeon.mul(.18).add(.08)));
    emis.addAssign(base.mul(sss.mul(veins.mul(.65).add(.35)).add(skyBounce.mul(.32))).mul(leaf).mul(nqOcc.mul(.68).add(.32)));
    const wetBark = wet1.mul(leaf.oneMinus());
    base.mulAssign(wetBark.mul(-0.28).add(1));
    // Waxy leaf cuticle catches grazing sun/sky reflections and slicks up in rain
    const leafRough = mix(0.46, 0.20, wet1).add(micro.sub(.5).mul(.08));
    rough.assign(mix(mix(0.84, 0.46, wetBark), leafRough, leaf));
    envK.assign(NQN.uEnvK.mul(mix(.65, wet1.mul(.65).add(1.18), leaf)));
    bumpH.assign(micro.sub(.5).mul(.0016).mul(leaf));
    rimK.assign(mix(.24, .34, leaf).mul(fine.mul(-.55).add(1)));
  });
  surface(26.5, 27.5, () => {    // Meshy stone lantern (nqm.x: its paper fire box): weathered granite, darker in the rain, the paper lit from inside
    if (!city) return;
    const glow = mx, fl = sin(T.mul(7.3).add(W.x.mul(3.1))).mul(0.035).add(sin(T.mul(12.7).add(W.z.mul(2.3))).mul(0.025)).add(0.94);
    base.mulAssign(wet1.mul(-0.3).add(1).mul(glow.mul(-0.4).add(1)));
    emis.assign(vec3(1.78, 0.85, 0.29).mul(glow).mul(fl).mul(NQN.uNeon.mul(0.55).add(0.48)));
    rough.assign(mix(mix(0.9, 0.48, wet1), 0.75, glow)); rimK.assign(0.2);
  });
  if(facadeOn)surface(51.5,54.5,()=>{
    courtFinish(W,N0,mat,wet1);
  });
  if(facadeOn)surface(45.5,51.5,()=>{
    marketFinish(W,N0,mat);
  });
  if(facadeOn)surface(44.5,45.5,()=>{
    clinicFinish(W,N0);
  });
  if(facadeOn)surface(40.5,44.5,()=>{
    stationFinish(W,N0,mat,mx,T);
  });
  if(facadeOn)surface(36.5,39.5, () => {
    residentialSurfaces(W,N0,fcW,T,wet1,mat,mx,C.rgb,nqTL,nqTS);
  });
  if(facadeOn)surface(35.5, 36.5, () => {
    // Catch basin. The city mirror lies at street level, a metre below
    // the water. Use local light and sky reflection at this surface.
    const r=length(W.xz), edge=smoothstep(3.12,3.52,r);
    const swell=sin(r.mul(18).sub(T.mul(4.8)).add(vn(W.xz.mul(2)).mul(3.8)));
    const cross=sin(dot(W.xz,vec2(14.6,23.3)).add(swell).add(T.mul(2.6)));
    const rain=nqRipple(W.xz.mul(2.2),T).mul(max(.16,NQN.uRain));
    bumpH.assign(swell.mul(.0031).add(cross.mul(.0016)).add(rain.mul(.0038)));
    const caustic=smoothstep(1.27,2,swell.add(cross)).mul(.24).add(.066);
    base.mulAssign(caustic.mul(2).add(.64));
    emis.assign(vec3(.014,.32,.512).mul(caustic.add(edge.mul(.19))).mul(NQN.uNeon));
    rough.assign(rain.mul(.047).add(.083));metal.assign(.014);
    envK.assign(NQN.uEnvK.mul(1.76)); rimK.assign(0); wetRefl.assign(0);
  });
  if(facadeOn)surface(34.5, 35.5, () => {
    const weave = vn(W.xz.add(W.y).mul(145)), dye = vn(W.xz.mul(2.2).add(W.y));
    base.mulAssign(weave.mul(0.23).add(dye.mul(0.26)).add(0.75));
    emis.assign(base.mul(0.18).mul(NQN.uNeon)); rough.assign(0.87);
    bumpH.assign(weave.mul(0.00062)); envK.assign(0.18);
  });
  if(facadeOn)surface(29.5, 30.5, () => {   // garden and market paper lanterns
    // The bulb is behind a diffusely transmitting skin. More layers overlap at
    // grazing angles and the top and bottom hoops block some of the light.
    const h = mx.sub(0.5).mul(2).toVar(), facing = abs(dot(N0, normalize(cameraPosition.sub(W)))).toVar();
    const bulb = exp(h.add(0.065).mul(h.add(0.065)).mul(-2.8)).mul(facing.mul(0.8).add(0.2)).toVar();
    const trim = smoothstep(0.82, 1, abs(h)).mul(-0.82).add(1);
    const paper = W.xz.add(W.y.mul(vec2(0.7, -1.3)));
    const pulp = vn(paper.mul(16)).mul(0.18).add(vn(paper.mul(vec2(95, 43))).mul(0.15)).add(0.835);
    // Fade fine rib shadows to their average coverage before they alias down the path.
    const rib = mx.mul(19), fw = fwidth(rib).toVar(), dist = abs(fract(rib.add(0.5)).sub(0.5));
    const bamboo = smoothstep(0.018, fw.mul(0.65).add(0.082), dist).oneMinus();
    const ribs = mix(bamboo, 0.14, smoothstep(0.18, 0.57, fw)).mul(-0.62).add(1);
    const seam = smoothstep(0.008, 0.05, abs(N0.z)).mul(0.29).add(0.71);
    const transmission = trim.mul(pulp).mul(ribs).mul(seam).toVar();
    const rose = base.b.greaterThan(0.1);
    // Five-petal ink crest on the two broad faces of each rose shade.
    const p = vec2(N0.x, h.mul(1.18)), r = length(p), aa = max(0.006, fwidth(r).mul(0.6));
    const petal = cos(atan(p.x, p.y.add(1e-5)).mul(5)).mul(0.5).add(0.5);
    const edge = sqrt(max(petal, 0)).mul(0.265).add(0.069).sub(smoothstep(0.96, 1, petal).mul(0.05));
    const flower = smoothstep(aa.negate(), aa, edge.sub(r)).mul(smoothstep(0.025, aa.add(0.046), r));
    const ring = smoothstep(0.009, aa.add(0.018), abs(r.sub(0.397))).oneMinus();
    const ink = max(ring, flower).mul(smoothstep(0.035, 0.12, aa).oneMinus()).mul(select(rose, float(0.82), float(0)));
    transmission.mulAssign(ink.oneMinus());
    const hot = select(rose, vec3(1, 0.255, 0.17), vec3(1, 0.55, 0.16));
    const power = NQN.uNeon.mul(0.29).add(0.96);
    emis.assign(mix(base, hot, bulb).mul(bulb.mul(1.7).add(0.22)).mul(power).mul(transmission));
    base.mulAssign(transmission.mul(0.16)); rough.assign(0.93); envK.assign(0.05);
  });
  if(facadeOn)surface(27.5, 28.5, () => {    // kawara roof tiles: round cover tiles over concave pans in overlapping courses, smoke-fired silver grey
    // u runs along the eave (across the tile rows), v up the slope in courses; on near-vertical faces (the ridge's stacked
    // noshi tiles) the courses close up to thin layers. The relief fades to its average where a tile is under ~4 px.
    const sl = length(N0.xz).toVar(), tA = select(sl.greaterThan(0.08), N0.xz.div(max(sl, 1e-4)), vec2(0, 1));
    const crs = mix(0.27, 0.085, smoothstep(0.85, 0.97, sl));
    const u = dot(W.xz, vec2(tA.y.negate(), tA.x)).div(0.3).toVar(), v = W.y.div(max(sl, 0.25)).div(crs).toVar();
    const det = smoothstep(0.32, 0.1, max(fwidth(u), fwidth(v))).toVar();
    const crest=det.mul(stepT(sl,.85)).toVar(),pan=stepT(.22,abs(fract(u).sub(.5))).toVar();
    const tile=x=>{
      const p=abs(fract(x).sub(.5)).toVar(),q=p.div(.22),r=float(.5).sub(p).div(.28);
      return select(q.lessThan(1),sqrt(max(q.mul(q).oneMinus(),0)).mul(.6),r.mul(r).oneMinus().mul(-.4));
    };
    const roll=tile(u).mul(crest);
    const fv = fract(v), lipSh = smoothstep(0.72, 1.0, fv).mul(det);   // the shadow each course's lip throws on the one below
    const id = vec2(floor(u.add(select(pan.greaterThan(0.5), float(0.5), float(0)))), floor(v));
    const toneT = mix(1, h21(id).mul(0.32).add(0.84), det);
    const moss = smoothstep(0.62, 0.85, vn(W.xz.mul(0.8).add(W.y.mul(0.6)))).mul(pan.mul(0.6).add(0.4)).mul(smoothstep(0.85, 0.5, sl)).mul(0.55);
    base.assign(mix(base.mul(toneT).mul(roll.mul(0.75).add(0.95)).mul(lipSh.mul(-0.3).add(1)), vec3(0.035, 0.045, 0.022), moss));
    // Average each rolled tile over the pixel footprint. Use a
    // softened lip where the next course rises above its neighbour.
    const du=max(.012,fwidth(u).mul(.46)).toVar(),dv=max(.025,fwidth(v).mul(.69)).toVar();
    const across=tile(u.add(du)).sub(tile(u.sub(du))).mul(.025).div(du).mul(crest);
    const lip=smoothstep(0,dv,min(fv,fv.oneMinus())).oneMinus().div(dv);
    const slope=vec2(across,lip.sub(1).mul(.008).mul(det)).toVar();
    const grid=vec2(u,v);
    NQP.filmSlope.assign(vec2(dot(slope,dFdx(grid)),dot(slope,dFdy(grid))));
    const wp = wet1.mul(pan.mul(0.5).add(0.5));   // rain runs in the pans
    base.mulAssign(wp.mul(-0.3).add(1));
    rough.assign(mix(0.5, 0.16, wp)); metal.assign(0.18); envK.assign(NQN.uEnvK.mul(mix(1.1, 2.0, wet1))); rimK.assign(0.5);
  });
  surface(20.5, 22.5, () => {    // indoor floor tiles (22: checkerboard): grout, per-tile tone, polished but scuffed
    if (!city) return;
    const q = W.xz.div(select(mat.greaterThan(21.5), float(0.33), float(0.6))), gd = abs(fract(q).sub(0.5)), fw = max(fwidth(q), vec2(1e-4));
    const grout = smoothstep(fw.x.mul(-1.2).add(0.482), 0.494, max(gd.x, gd.y));
    const tv = h21(floor(q)).mul(0.2).add(0.88), scuff = vn(W.xz.mul(2.7)).mul(vn(W.xz.mul(13)));
    If(mat.greaterThan(21.5), () => { base.assign(mix(base, vec3(0.025, 0.025, 0.03), gmod(floor(q.x).add(floor(q.y)), float(2)))); });
    base.assign(mix(base.mul(tv).mul(scuff.mul(-0.25).add(1)), vec3(0.06, 0.055, 0.05), grout.mul(0.8)));
    rough.assign(mix(mix(0.18, 0.55, scuff), 0.95, grout)); envK.assign(NQN.uEnvK.mul(1.6)); rimK.assign(0.1); bumpH.assign(grout.mul(-0.002));
  });
  surface(23.5, 24.5, () => {    // beacons and hazard lights: a short flash on each light's own beat
    if (!city) return;
    const ph = h21(floor(W.xz.mul(0.5)).add(floor(W.y.mul(0.25)))), cyc = fract(T.mul(ph.mul(0.35).add(0.5)).add(ph));
    emis.mulAssign(smoothstep(0, 0.04, cyc).mul(smoothstep(0.16, 0.34, cyc).oneMinus()).mul(1.7).add(0.06)); rimK.assign(0);
  });
  surface(4.5, 5.5, () => {      // hologram
    if (!city) return;
    const sl = sin(W.y.mul(60).add(T.mul(8))).mul(0.35).add(0.65);
    emis.addAssign(base.mul(sl).mul(1.6)); base.assign(vec3(0));
  });
  function uncoated(){
    // The green canopy uses soft, upward normals on both sides of the
    // folded sprays. A full grazing rim would light entire back faces.
    if (D.NQ_CARDS) {
      const foliage = mat.greaterThan(35.5);
      // Vary canopy density in world space, keeping leaf clusters stable in motion.
      const crown = vn(W.xz.mul(.73).add(W.y.mul(.58))).mul(.65).add(vn(W.xz.mul(2.4).add(W.y.mul(1.55))).mul(.35));
      const sunlit = smoothstep(.21,.84,crown.add(N0.y.mul(.11))).toVar();
      const V = normalize(cameraPosition.sub(W));
      const sunDir = NQN.uSunDir;
      const backlit = pow(max(0, dot(V.negate(), sunDir)), 3.5).toVar();
      const wrapSun = clampT(dot(N0, sunDir).mul(.45).add(.55), 0, 1);
      // Sunlit outer crowns lean warm; deep inner boughs cool into rich botanical shadow
      const deepTint = select(foliage, vec3(.44,.52,.58), vec3(.66,.60,.68));
      const warmTint = select(foliage, vec3(1.06,1.02,.84), vec3(1.10,1.06,1.04));
      base.mulAssign(mix(deepTint, warmTint, sunlit));
      emis.mulAssign(sunlit.mul(.56).add(.44));
      // Subsurface transmission: pine/cedar/maple needles transmit subtle warm
      // olive-gold sunlight when backlit; cherry petals scatter delicate rose-ivory.
      const sssTint = select(foliage, vec3(.84, .94, .36), vec3(1.08, .90, .96));
      const sssAmt = select(foliage, backlit.mul(.42).add(wrapSun.mul(.09)), backlit.mul(.48).add(wrapSun.mul(.20)));
      const skyFill = PRU.ambHi.mul(select(foliage, float(.22), float(.46))).mul(sunlit.mul(.55).add(.45));
      const sss = NQN.uSunCol.mul(sssTint).mul(sssAmt).mul(sunlit.mul(.55).add(.45));
      emis.addAssign(base.mul(sss.add(skyFill)).mul(nqOcc.mul(.66).add(.34)));
      emis.addAssign(base.mul(select(foliage, float(0), float(0.068))).mul(PRU.day));
      rimK.assign(select(foliage, float(.09), float(.22)));
      // Waxy pine needles and delicate petals catch sky/sun glints and slick up in rain
      rough.assign(select(foliage, mix(.56, .24, wet1), mix(.64, .30, wet1)));
      envK.assign(NQN.uEnvK.mul(select(foliage, wet1.mul(.62).add(.86), wet1.mul(.55).add(.85))));
    } else rimK.assign(1);
    if(ids===SURFACE_IDS.city)If(abs(mat.sub(.125)).lessThan(.002),()=>{emis.mulAssign(fasciaMix().oneMinus())});
  }
  if(branches)branches.Else(uncoated);
  else if(!matched && kind!=='turf')uncoated();
  if (D.NQ_STREET) {
    // glTF roughness is green, metallic blue. Rain polishes exposed surfaces.
    const mr = materialReference('roughnessMap', 'texture').rgb;
    const film = wet1.mul(smoothstep(-0.35, 0.9, N0.y));
    rough.assign(clampT(mr.g.mul(film.mul(-0.27).add(1)), 0.24, 0.96));
    metal.assign(mr.b.mul(0.87)); rimK.assign(0.18); envK.mulAssign(1.23);
    if(D.NQ_TRANSIT) {
      // Slot 9 contains two rows of luminous lenses. Reading the row in
      // the shader saves another texture binding on 16-texture devices.
      const lens=abs(mx.sub(9)).lessThan(.3);
      const glass=abs(mx.sub(4)).lessThan(.3);
      const paint=mx.lessThan(.5);
      const vehicle=mat.lessThan(33.5);
      const powered=select(uv().y.lessThan(.625),vec3(.084,.692,1),vec3(1,.037,.006));
      emis.assign(select(lens,powered.mul(NQN.uNeon.mul(1.127).add(.286)),vec3(0)));
      nqOcc.mulAssign(mr.r.mul(.29).add(.71));
      If(vehicle,()=>{
        const uvW=vec2(W.x.add(W.z.mul(.649)),W.y);
        const grain=vn(W.xz.mul(3.29).add(W.y.mul(4.11))).toVar();
        const run=vn(uvW.mul(vec2(19.7,1.651))).toVar();
        const spray=smoothstep(.731,.111,W.y.add(run.sub(.5).mul(.176)))
          .mul(vn(uvW.mul(41.14)).mul(.49).add(.28));
        const dirt=mix(vec3(.053,.043,.032),vec3(.104,.091,.079),grain);
        // A roof scan treats a vehicle as occupied space right up to its
        // edges. Restore sky at shoulder level using the baked vertex shade.
        nqOcc.assign(mix(nqOcc,float(1),smoothstep(.044,.761,W.y).mul(.68)));
        envK.mulAssign(1.673);
        const truck=mat.lessThan(32.5);
        const south=truck.and(W.z.greaterThan(60));
        If(paint,()=>{
          const clear=grain.mul(.177).add(.218);
          const enamel=mix(base,C.rgb.mul(.763),.69);
          // A second paint finish for the west-side saloon, leaving the
          // window seals, trim and bare primer in their original colour.
          const cool=mat.greaterThan(32.5).and(W.x.lessThan(0));
          base.assign(select(cool,enamel.bgr.mul(vec3(1.189,1.426,.483)),enamel));
          // The southern ambulance has teal tape over the rescue stripe
          // and cool zinc primer below the body paint.
          const band=south.and(C.r.greaterThan(C.g.mul(1.44)));
          base.assign(select(band,vec3(.027,.209,.216),select(south,base.mul(vec3(.77,.876,.884)),base)));
          base.mulAssign(run.mul(.078).add(.952));
          rough.assign(clear.mul(film.mul(-.29).add(1)));
          metal.assign(.184);envK.mulAssign(2.139);
        });
        If(glass,()=>{
          const V=normalize(cameraPosition.sub(W));
          const ray=THREE.TSL.reflect(V.negate(),N0);
          const sky=smoothstep(-.21,.38,ray.y);
          const L=attribute('position','vec3'); // unbatched vehicle metres
          const axis=vec2(L.x.add(L.y.mul(.023)).add(L.z.mul(.039)),L.y);
          const glint=vn(axis.mul(vec2(34,2.68))).toVar();
          const swept=vec2(L.x,L.y.sub(1.24).mul(1.176)).toVar();
          // Each blade describes an annular sector, with a different
          // far stop and an unwiped heel. Their sweeps overlap slightly.
          const front=truck.and(L.z.greaterThan(1.47)).and(L.y.greaterThan(1.22)).and(abs(L.x).lessThan(.88));
          const pass=(pivot,limit,r)=>{
            const x=swept.x.sub(pivot),y=swept.y;
            const d=length(vec2(x,y)).add(glint.sub(.5).mul(.018)).toVar();
            const edge=smoothstep(r-.016,r+.028,d).oneMinus();
            const toe=smoothstep(.139,.193,d).mul(smoothstep(.106,.186,y.sub(x.mul(.059))));
            return edge.mul(toe).mul(smoothstep(-.023,.021,y.mul(limit).sub(x)));
          };
          const sweep=select(front,max(pass(-.232,.266,.795),pass(.545,.129,.741)),0).toVar();
          const scale=vn(axis.mul(vec2(103,22.9))).toVar();
          const line=sweep.mul(sweep.oneMinus());
          const dust=scale.mul(.034).add(glint.mul(.057)).mul(sweep.mul(-.79).add(1)).add(line.mul(.079));
          base.assign(mix(base.mul(.625),vec3(.317,.319,.287),dust));metal.assign(.061);
          rough.assign(dust.mul(2.24).add(.096));envK.mulAssign(sweep.mul(.49).add(1.981));
          const fres=pow(abs(dot(N0,V)).oneMinus().max(0),3).mul(.74).add(.103);
          emis.addAssign(vec3(.273,.365,.426).mul(sky).mul(fres).mul(PRU.day.mul(.726).add(.072)));
        });
        const grainScale=smoothstep(10,3,length(cameraPosition.sub(W)));
        const beads=smoothstep(.767,.91,vn(uvW.mul(vec2(257,151)))).mul(grainScale).mul(wet1);
        bumpH.assign(beads.mul(.0014).add(run.mul(.00036)));
        base.assign(mix(base,dirt,spray.mul(.619)));
        rough.assign(mix(rough,.819,spray.mul(.543)));
        rimK.assign(.071);
      });
    } else {
      const light = mx.mul(NQN.uNeon.mul(0.85).add(0.22));
      emis.assign(base.mul(light));
    }
  }
  if(kind==='inst')If(mat.greaterThan(59.5),()=>{
    // Volume tint gathers at the thinnest edge of the curved film.
    // Cell structure follows the turning body, including in the mirror.
    const p=attribute('position','vec3');
    const st=p.xy.add(p.z.mul(vec2(.53,.315))).toVar();
    const width=max(fwidth(st).x,fwidth(st).y).toVar();
    const shape=vn(st.mul(6.7)).toVar();
    const grain=vn(st.mul(18.3).add(shape.mul(2.82))).toVar();
    const film=shape.mul(.54).add(grain.mul(.46)).toVar();
    const bubble=smoothstep(.565,.726,film).mul(smoothstep(.018,.144,width).oneMinus());
    const V=normalize(cameraPosition.sub(W));
    const rim=clampT(dot(V,N0),0,1).oneMinus().toVar();
    const pass=mx.mul(rim.mul(.99).add(.21)).add(bubble.mul(.85));
    const hot=clampT(pass,0,1).mul(film.mul(.93).add(.35));
    base.mulAssign(shape.mul(.61).add(.329));
    emis.assign(iemit.mul(hot.add(.037)).mul(dynK.mul(.67).add(.37)));
    rough.assign(film.mul(.102).add(.062));
    envK.mulAssign(1.86);rimK.assign(.12);
    bumpH.assign(grain.sub(.5).mul(.00089));
  }).ElseIf(mat.greaterThan(56.5),()=>{
    // A dry keratin rind wraps the elastic inner sacs. Keep every
    // texture in mesh coordinates so it follows the flexing shutters.
    const p=attribute('position','vec3'),shell=mat.greaterThan(57.5).and(mat.lessThan(58.5));
    const uv=vec2(p.x.add(p.z.mul(.451)),p.y.add(p.z.mul(.789))).toVar();
    const width=max(fwidth(uv).x,fwidth(uv).y).toVar();
    const broad=vn(uv.mul(vec2(13,7))).toVar();
    const f=uv.add(vec2(broad,vn(uv.mul(24))).sub(.5).mul(vec2(.048,.017))).toVar();
    const fibre=vn(f.mul(vec2(79,28))).toVar();
    const mist=vn(uv.mul(219)).toVar();
    const detail=smoothstep(.002,.012,width).oneMinus();
    const crack=abs(fibre.sub(.5));
    const line=smoothstep(.013,.084,crack).oneMinus().mul(detail).toVar();
    const grain=mist.sub(.5).mul(smoothstep(.001,.006,width).oneMinus());
    const damage=fibre.sub(.5).mul(detail).add(grain.mul(.53)).toVar();
    const lap=abs(sin(p.y.mul(141).add(p.x.mul(41)).add(broad.mul(8)).add(fibre.mul(2.3))));
    const strata=smoothstep(.062,.473,lap).oneMinus().mul(detail);
    const flakes=smoothstep(.53,.88,fibre.add(grain.mul(.31))).mul(detail);
    const local=select(shell,strata.mul(.36),line.mul(.44));
    base.mulAssign(clampT(damage.mul(.98).add(broad.mul(.548)).add(.77).sub(local),.24,1.53));
    const salt=vec3(.18,.094,.055).mul(flakes).mul(strata.add(.046));
    base.addAssign(select(shell,salt,vec3(.028,.005,.003).mul(line)));
    rough.assign(clampT(mix(select(shell,.429,.23),.211,broad.mul(.84)).add(damage.mul(.296)).add(local.mul(.41)),.12,.614));
    metal.assign(.012);rimK.assign(select(shell,.175,.326));
    bumpH.assign(damage.mul(.00253).sub(local.mul(.00311)).add(grain.mul(.00137)));
    // Unlit plates occlude the internal glow. Only the vascular
    // membrane and veins have positive transmission weights.
    const through=clampT(mx,0,1).mul(dynK.add(.117)).mul(damage.mul(.66).add(.98)).mul(line.mul(-.56).add(1));
    emis.assign(iemit.mul(through).mul(mix(vec3(1),vec3(1.04,.78,.51),broad)));
    If(mat.greaterThan(58.5),()=>{
      const core=smoothstep(.057,.159,p.z);
      const curl=vn(f.mul(21.4).add(broad.mul(2.42))).toVar();
      const tissue=clampT(curl.mul(.78).add(damage.mul(.55)).add(.58),.19,1.61);
      base.mulAssign(mix(vec3(.22,.076,.057),vec3(.91,.711,.55),core).mul(tissue));
      emis.mulAssign(tissue.mul(.64).add(.48).mul(core.mul(1.74).add(1.09)));
      rough.assign(clampT(curl.mul(.21).add(.114),.14,.289));
    });
  }).ElseIf(mat.greaterThan(46.5),()=>{
    // Archer's fatigues. A small local fabric weave is filtered out before
    // it can alias. Moisture collects first on the toe and shin hardware.
    const loc=attribute('position','vec3'),point=vec2(loc.x.add(loc.z.mul(.617)),loc.y.add(loc.z.mul(.54))).toVar();
    const cloth=mat.lessThan(47.5),metallic=mat.greaterThan(48.5);
    const k=smoothstep(.0008,.0024,max(fwidth(point).x,fwidth(point).y)).oneMinus();
    const twill=sin(point.x.add(point.y).mul(1375)).mul(cos(point.y.sub(point.x).mul(1180))).mul(k);
    const scuff=vn(point.mul(181)).sub(.5).toVar(), grain=vn(point.mul(53)).sub(.5).toVar();
    const damp=clampT(NQN.uWet,0,1).mul(select(cloth,.27,.91));
    base.mulAssign(grain.mul(.24).add(scuff.mul(.33)).add(twill.mul(.25)).add(1).sub(damp.mul(.13)));
    rough.assign(select(metallic,.34,select(cloth,.83,.61)).add(scuff.mul(.14)).sub(damp.mul(.226)));
    metal.assign(select(metallic,.57,.01));rimK.assign(.31);
    bumpH.assign(grain.mul(.00052).add(scuff.mul(.00039)).add(twill.mul(.00013)));
    If(mx.lessThan(-5.5),()=>{
      const sky=smoothstep(-.46,.33,THREE.TSL.reflect(normalize(W.sub(cameraPosition)),N0).y);
      const rim=pow(clampT(dot(normalize(cameraPosition.sub(W)),N0),0,1).oneMinus(),3);
      emis.assign(vec3(.127,.142,.176).mul(sky.mul(.184).add(rim.mul(.17)).add(.058)).mul(PRU.day.mul(.7).add(.46)));
    });
    If(mx.greaterThan(10.5),()=>{emis.assign(lampGlass(W,N0))});
    // Snow kicked up beneath the moving boot only clings around the welt.
    const welt=smoothstep(.012,.092,W.y).oneMinus().mul(NQN.uSnowCov).mul(nqIn.oneMinus());
    base.assign(mix(base,vec3(.392,.422,.471),welt.mul(smoothstep(-.24,.23,scuff.add(grain.mul(.65))))));
  });
  if (vm) {
    archerOcclusion(W,N0);
    // Satin grain on the first-person composites. Local coordinates keep the finish fixed during movement.
    const p = attribute('position', 'vec3');
    // A narrow worn edge on the rounded unit boxes in the first-person batch.
    If(M(-.1,.1).or(M(3.5,4.5)), () => {
      const a = abs(p), second = max(min(a.x,a.y),min(max(a.x,a.y),a.z));
      const polish = smoothstep(.445,.486,second).mul(.72);
      rough.assign(mix(rough,.23,polish));
      base.addAssign(vec3(.075,.068,.055).mul(polish));
    });
    // The sleeve has a joint-normalised frame. Bring its coordinates back
    // into metres to shade the straps at the same scale as the safety leads.
    const cuff=stepT(49.5,mat),finish=mat.sub(cuff.mul(10)).toVar();
    const L=p.mul(mix(vec3(1),vec3(.085,.55,.08),cuff));
    const patch=vec2(L.x.add(L.z.mul(.57)),L.y.sub(L.z.mul(.49))).toVar();
    const footprint=max(fwidth(patch).x,fwidth(patch).y).toVar();
    const roll=floor(mx.negate().add(.2)).toVar(),curved=roll.greaterThan(.5);
    const sleeve=roll.equal(1);
    const along=select(roll.equal(4),L.z,select(roll.equal(3),L.y.mul(.68),L.y));
    const uv=select(curved,vec2(mx.negate().sub(roll),along),patch).toVar();
    const dx=dFdx(uv).toVar(),dy=dFdy(uv).toVar();
    const uwidth=sqrt(dx.mul(dx).add(dy.mul(dy))).toVar();
    const px=max(uwidth.x,uwidth.y).toVar();
    const resolved=smoothstep(.00046,.00142,px).oneMinus().toVar();
    const fine=smoothstep(.00019,.000448,px).oneMinus().toVar();
    NQP.filmSlope.assign(vec2(0));
    If(mat.greaterThan(39.5),()=>{
      const alloy=finish.greaterThan(40.5).and(finish.lessThan(41.5));
      const fibre=finish.greaterThan(41.5).and(finish.lessThan(42.5));
      const soft=finish.greaterThan(42.5).and(finish.lessThan(43.5));
      const fabric=finish.greaterThan(44.5);
      const scales=vec2(147,110),lines=vec2(88,1140);
      const patina=vnSlope(uv.mul(scales)).toVar(),oxid=patina.x.sub(.5);
      const smooth=vn(patch.mul(vec2(12,22))).toVar();
      const cut=vnSlope(uv.mul(lines)).toVar(),tooth=cut.x.sub(.5).mul(resolved);
      emis.assign(iemit.mul(max(0,mx)).mul(dynK));
      envK.mulAssign(1.29);
      rough.assign(select(alloy,float(.26),select(soft.or(fabric),float(.766),float(.426))));
      metal.assign(select(alloy,float(.77),select(soft.or(fabric),float(0),float(.19))));
      rimK.assign(.31);
      base.mulAssign(oxid.mul(.203).add(smooth.mul(.14)).add(.94));
      rough.addAssign(oxid.mul(.14).add(tooth.mul(.17)));
      const slope=patina.yz.mul(scales).mul(.000091).add(cut.yz.mul(lines).mul(select(fabric,.000016,.000048)).mul(resolved)).toVar();
      If(fabric,()=>{
        // Two yarn directions, a coarser twill, and a ripstop grid on the
        // rain shell. Fade the yarns first as the hand moves away.
        const a=uv.x.add(uv.y).mul(3926.99).toVar(),b=uv.x.sub(uv.y).mul(4487.99).toVar();
        const warp=sin(a).mul(cos(b)).mul(fine);
        const sa=cos(a).mul(cos(b)).mul(.047);
        const sb=sin(a).mul(sin(b)).mul(.054);
        const t=uv.x.sub(uv.y.mul(.88)).mul(2243.995).add(oxid.mul(1.73)).toVar();
        const twill=sin(t).mul(resolved);
        const nap=vnSlope(uv.mul(1160)).toVar();
        const fuzz=nap.x.sub(.5).mul(resolved);
        base.mulAssign(warp.mul(.094).add(twill.mul(.074)).add(fuzz.mul(.278)).add(.983));
        slope.addAssign(vec2(sa.sub(sb),sa.add(sb)).mul(fine)
          .add(vec2(.025,-.022).mul(cos(t)).add(nap.yz.mul(.084)).mul(resolved)));
        rough.addAssign(twill.mul(.068).add(fuzz.mul(.227)));
        If(sleeve,()=>{
          // Spreading each reinforcement over the pixel footprint preserves
          // the dye and damps the normal as the square becomes sub-pixel.
          const d=fract(uv.div(.0056).add(.5)).sub(.5).toVar();
          const aa=uwidth.mul(59.5).pow2().toVar();
          const vis=smoothstep(.0013,.00287,uwidth).oneMinus();
          const band=sigma=>{
            const width=aa.add(sigma*sigma).toVar();
            const yarn=exp(d.mul(d).negate().div(width)).mul(sigma).div(sqrt(width)).mul(vis).toVar();
            return [yarn,yarn.mul(d).div(width).mul(-2/.0056)];
          };
          const [ridge,dr]=band(.049),[press,dp]=band(.091);
          const line=ridge.mul(.336).sub(press.mul(.205));
          base.mulAssign(line.x.add(line.y).add(1));
          rough.subAssign(ridge.x.add(ridge.y).mul(.106));
          slope.addAssign(dr.mul(.000051).sub(dp.mul(.000031)));
        });
      }).ElseIf(fibre,()=>{
        // Two-over-two carbon tows at 45 degrees. A rounded crown on
        // each crossing returns the highlight to alternating ribbons.
        const u=uv.x.add(uv.y).mul(302),v=uv.y.sub(uv.x).mul(302);
        const cell=vec2(u,v).toVar(),phase=fract(cell).mul(Math.PI);
        const g=sin(phase).pow2().toVar(),r=exp(g.mul(-6)).toVar();
        const mask=r.oneMinus().toVar(),crossing=mask.x.mul(mask.y);
        const top=stepT(.5,fract(floor(u).add(floor(v)).mul(.25))).toVar();
        const stripe=select(top.greaterThan(.5),g.x,g.y).toVar();
        const k=smoothstep(.00058,.00163,px).oneMinus();
        base.mulAssign(crossing.mul(top.mul(.54).add(.072)).sub(.21).mul(k).add(1));
        rough.addAssign(crossing.mul(top.mul(-.185).add(.082)).add(stripe.mul(-.062)).mul(k));
        envK.mulAssign(top.mul(.38).add(1.06));
        const grd=sin(phase.mul(2)).mul(302*Math.PI).toVar();
        const tangent=grd.mul(r.mul(6).mul(mask.yx).mul(stripe.mul(.000027).add(.000017))
          .add(vec2(top,top.oneMinus()).mul(.000027).mul(crossing))).mul(k).toVar();
        slope.addAssign(vec2(tangent.x.sub(tangent.y),tangent.y.add(tangent.x)));
      }).ElseIf(soft,()=>{
        const tread=vnSlope(uv.mul(811)).toVar();
        const grit=tread.x.sub(.5).mul(resolved);
        base.mulAssign(grit.mul(.233).add(1));
        rough.addAssign(grit.mul(.25));
        slope.addAssign(tread.yz.mul(resolved).mul(.041));
      });
      // Tactile micro-sheen: crisp grazing reflection on machined alloy & carbon, soft microfiber rim on fabric/gloves
      const Vvm=normalize(cameraPosition.sub(W));
      const fresVM=pow(clampT(abs(dot(N0,Vvm)),0,1).oneMinus(),3.1);
      const Rvm=THREE.TSL.reflect(Vvm.negate(),N0);
      const sunVM=NQN.uSunCol.mul(pow(max(0,dot(Rvm,NQN.uSunDir)),select(alloy,float(42),float(24))));
      const hardVM=select(alloy,float(1),select(fibre,float(.55),float(0)));
      const clothVM=select(fabric.or(soft),float(1),float(0));
      emis.addAssign(sunVM.mul(hardVM).mul(.18).add(PRU.ambHi.add(vec3(.04,.045,.05)).mul(fresVM).mul(clothVM.mul(.13).add(hardVM.mul(.09)))));
      NQP.filmSlope.assign(vec2(dot(slope,dx),dot(slope,dy)));
      If(finish.lessThan(41.5),()=>{
        const nick=smoothstep(.79,.95,vn(vec2(patch.x.add(patch.y.mul(.62)).mul(880),patch.y.mul(60))));
        const mark=nick.mul(resolved).mul(smoothstep(.23,.613,smooth));
        base.addAssign(vec3(.19,.175,.155).mul(mark));
        rough.subAssign(mark.mul(.17));
      });
    }).ElseIf(M(5.5,7.5),()=>{
      const thread=sin(p.y.add(p.x).mul(217)).mul(cos(p.y.sub(p.z).mul(206)));
      const amount=thread.mul(smoothstep(.006,.018,footprint).oneMinus());
      base.mulAssign(amount.mul(.071).add(vn(p.xy.mul(57)).mul(.207)).add(.885));
      bumpH.addAssign(amount.mul(.000062));
      rough.addAssign(amount.mul(.059).add(.105));
    });
    // Work in object-space metres, including instanced unit cylinders and
    // the deforming cuff. Rain stays on the surface through the draw cycle.
    const scale=axis=>length(attribute(axis,'vec4').xyz);
    const coord=varying(p.mul(vec3(scale('iX'),scale('iY'),scale('iZ'))),'kitMetric');
    const at=select(curved,uv,vec2(coord.x.add(coord.z.mul(.713)),coord.y.sub(coord.z.mul(.634)))).toVar();
    const aa=max(fwidth(at).x,fwidth(at).y).toVar();
    const ax=dFdx(at).toVar(),ay=dFdy(at).toVar();
    If(KIT_WEATHER.x.add(KIT_WEATHER.y).greaterThan(.003),()=>{
      const top=smoothstep(-.49,.86,N0.y),upper=smoothstep(.13,.88,N0.y);
      const nylon=select(M(5.5,7.5).or(finish.greaterThan(44.5)),float(1),float(0));
      const film=KIT_WEATHER.x.mul(top.mul(.74).add(.26));
      const blot=vn(at.mul(77)).mul(.547).add(vn(at.mul(22)).mul(.453)).toVar();
      const patchy=film.mul(smoothstep(.07,.54,blot.add(film.mul(.31))));
      base.mulAssign(patchy.mul(nylon.mul(-.206).sub(.078)).add(1));
      rough.assign(mix(rough,min(rough,nylon.mul(.274).add(.22)),patchy.mul(.76)));
      // Each cell grows a lens from the centre. Both radius and film vary,
      // leaving isolated droplets in the clear spaces between damp patches.
      const cell=at.mul(vec2(129,111)),id=floor(cell),jitter=vec2(h21(id),h21(id.add(3.718)));
      const r=fract(cell).sub(.5).sub(jitter.sub(.5).mul(.42));
      const seed=h21(id.sub(7.312));
      const size=seed.mul(seed).mul(.207).add(.091);
      const beaded=smoothstep(.432,.584,seed.add(patchy.mul(.365)));
      const k=dot(r,r).div(size.mul(size));
      // Use the analytic derivative of the lens profile. Adjacent fragments
      // in a 2×2 quad may straddle a droplet, in which case dFdx(height)
      // creates a square, blinking highlight on both sides of the boundary.
      const coverage=beaded.mul(smoothstep(.00069,.00224,aa).oneMinus())
        .mul(patchy).mul(nylon.mul(-.39).add(1)).toVar();
      const t=clampT(k,0,1).toVar(), bead=t.oneMinus().pow2().mul(coverage);
      const slope=r.mul(vec2(129,111)).mul(t.oneMinus()).mul(coverage).mul(-.00214).div(size.pow2());
      NQP.filmSlope.addAssign(vec2(dot(slope,ax),dot(slope,ay)));
      rough.assign(mix(rough,.107,max(bead,coverage.mul(t.oneMinus()).mul(.84))));
      metal.mulAssign(bead.mul(-.58).add(1));
      // Break up the leading edge with sub-centimetre granules. Filter the
      // finest layer across the limbs and keep faceted panels under the snow.
      const fine=vn(at.mul(547)).sub(.5).mul(smoothstep(.00072,.0021,aa).oneMinus());
      const crystals=vn(at.mul(201)).sub(.5).mul(.38).add(fine.mul(.53));
      const depth=blot.mul(.71).add(crystals).add(KIT_WEATHER.y.mul(.26)).add(upper.mul(.152));
      const ice=KIT_WEATHER.y.mul(upper).mul(smoothstep(.692,.895,depth));
      const cover=ice.mul(smoothstep(.19,.42,blot)).mul(.927);
      base.assign(mix(base,vec3(.514,.571,.614).mul(crystals.mul(.48).add(1)),cover));
      rough.assign(mix(rough,.716,cover));
      bumpH.addAssign(cover.mul(.00099));
      metal.mulAssign(cover.oneMinus());emis.mulAssign(cover.oneMinus());
    });
    rough.assign(clampT(rough,.139,.924));
  }
  // Material detail shared by all Looks. Only merged geometry needs these rules.
  if (facadeOn&&!D.NQ_PAVERS) {
    surfacePatina(W,N0,fcW,nqIn,wet1,mat,M,mx);
    // Exposed sheet metal keeps its original colour under corrugation and oxidation.
    If(M(7.5,8.5),()=>{nqTL.assign(4);nqTS.assign(.37)});
    If(M(3.5,4.5).and(mx.lessThan(.02)),()=>{nqTL.assign(3);nqTS.assign(.163)});
    // The garden starts south of the channel. Include the retaining
    // blocks, talus and soil on the residential side as well.
    const river=W.z.greaterThan(155.49).and(W.z.lessThan(161.77)).and(abs(W.x).lessThan(62.4));
    const garden=W.z.greaterThan(159).and(W.z.lessThan(315)).and(abs(W.x).lessThan(64))
      .or(river.and(M(15.5,17.5)));
    const surfaces = NQN.uTexOn.greaterThan(1.5).toVar();
    if(ids.includes(0))If(M(.31,.395),()=>{
      // The two coordinates belong to the blade. Midrib, fine veins
      // and dry margins travel with its twist and taper.
      const t=clampT(mat.sub(.318).div(.069),0,1);
      const cross=mx.sub(.5).mul(2);
      const pitch=abs(cross);
      const aa=max(.006,fwidth(cross)).toVar();
      const rib=smoothstep(0,aa.add(.118),pitch).oneMinus().mul(smoothstep(.06,.48,aa).oneMinus());
      const warp=cross.mul(19.2).add(t.mul(1.19)).add(sin(t.mul(7)).mul(.134));
      const thread=smoothstep(.014,.077,aa).oneMinus().mul(sin(warp.mul(3.14159)).mul(.541)
        .add(sin(warp.mul(5.79)).mul(.36)));
      const dry=smoothstep(.794,1,pitch).mul(.73).add(smoothstep(.888,1,t).mul(.61));
      base.mulAssign(vec3(1,.979,.931).add(vec3(.119,.032,-.093).mul(dry))
        .mul(thread.mul(0.141).add(rib.mul(0.246)).add(1)));
      // Light passing through a leaf is tinted, even on its shaded side.
      const V=normalize(cameraPosition.sub(W));
      const backlit=pow(max(0,dot(V.negate(),NQN.uSunDir)),3.2);
      const sunSSS=NQN.uSunCol.mul(vec3(.92,1.18,.42)).mul(backlit.mul(.48).add(.08));
      const sky=mix(PRU.ambHi.mul(.52).add(vec3(.018,.024,.028)),vec3(.419,.461,.27),PRU.day);
      emis.assign(base.mul(sky.add(sunSSS)).mul(t.mul(.88).add(0.493)).mul(nqOcc.mul(.69).add(.31)));
      rough.assign(mix(wet1.mul(-.26).add(.58), .28, wet1));rimK.assign(.18);
    });
    if(ids.includes(0))If(M(.24,.26), () => {
      const fibres = vn(fcW.mul(vec2(31,78))).mul(.12).add(.94);
      const sunward = smoothstep(0,1,abs(N0.x)).mul(.55).add(.77);
      emis.addAssign(base.mul(NQN.uPaper).mul(sunward).mul(fibres));
    });
    if(ids.includes(13))If(M(12.5,13.5), () => {
      const board = abs(N0.y).greaterThan(.8);
      If(surfaces, () => { nqTL.assign(select(board,float(9),float(8))); nqTS.assign(.8); });
      If(garden, () => {
        const grain = vn(vec2(fcW.x.mul(24), W.y.mul(.65)));
        const foot = smoothstep(.02,.52,W.y).oneMinus().mul(grain);
        base.mulAssign(foot.mul(-.4).add(1));
        // Vertical runoff just under exposed ties and screen sills.
        const yBand = min(abs(W.y.sub(1.51)),abs(W.y.sub(4.13)));
        const rain = smoothstep(.02,.23,yBand).oneMinus().mul(grain).mul(nqIn.oneMinus());
        base.mulAssign(rain.mul(-.26).add(1));
        // Bronze collars on the four hearth posts. Track runoff only below them.
        const post = max(abs(abs(W.x).sub(3.75)),abs(abs(W.z.sub(219)).sub(2.27)));
        const runoff = smoothstep(.12,.14,post).oneMinus().mul(smoothstep(3.52,3.88,W.y)).mul(stepT(W.y,3.88)).mul(grain);
        base.assign(mix(base,vec3(.052,.116,.089),runoff.mul(.66)));
        const sheen = smoothstep(.8,1,abs(N0.y)).mul(smoothstep(.01,.08,abs(W.y.sub(1.16))).oneMinus());
        rough.assign(mix(rough,.321,sheen.mul(.91)));
        envK.mulAssign(sheen.mul(.48).add(1));
      });
    });
    if(ids.some(n=>[16,17,20,28].includes(n)))If(garden, () => {
      If(M(19.5,20.5), () => {
        const drip = vn(vec2(fcW.x.mul(6.7),W.y.mul(.41))).mul(.69).add(vn(fcW.mul(vec2(32,1.6))).mul(.31));
        const roof = select(W.y.lessThan(3),float(2.09),float(5.8));
        const stain = smoothstep(.39,.83,drip).mul(smoothstep(.05,1.56,roof.sub(W.y)).oneMinus());
        base.mulAssign(stain.mul(-.38).add(1));
        If(surfaces, () => { nqTL.assign(10); nqTS.assign(.84); });
      }).ElseIf(M(27.5,28.5).and(surfaces), () => { nqTL.assign(11); nqTS.assign(.44); })
      .ElseIf(M(16.5,17.5).and(surfaces), () => {
        If(mat.greaterThan(17.047).and(mat.lessThan(17.409)),()=>{
          // Eroded silt, aggregate and grass. The lateral gradient follows
          // the bank vertices and is broken by metre-scale drainage and grit.
          const edge=mat.sub(17.064).div(.328);
          const uv=W.xz.add(W.y.mul(.73));
          const roll=vn(uv.mul(2.23)).mul(.58).add(grainValue(uv.mul(15.7)).mul(.269))
            .add(grainValue(uv.mul(57.33)).mul(.151));
          const mask=edge.add(roll.sub(.49).mul(1.65));
          const green=smoothstep(0.47,0.821,mask).toVar();
          const stone=grainValue(uv.mul(87.62)).toVar();
          const low=smoothstep(.05,.142,W.y.add(roll.sub(.5).mul(.069))).oneMinus();
          const tint=mix(vec3(.938,.868,.786),vec3(.599,1.264,.593),green);
          const wet=max(wet1.mul(.59),low);
          const distance=max(fwidth(uv).x,fwidth(uv).y);
          const fine=smoothstep(.002,.017,distance).oneMinus().mul(stone.sub(.5));
          base.mulAssign(tint.mul(fine.mul(.6).add(roll.mul(.77)).add(.638)).mul(wet.mul(-.432).add(1.064)));
          rough.assign(wet.mul(-.361).add(.913));
          NQP.filmSlope.assign(vec2(0));
          bumpH.assign(roll.mul(.0032).add(fine.mul(.00109)));
          nqTL.assign(13);nqTS.assign(0.824);
        }).Else(()=>{nqTL.assign(select(C.g.greaterThan(C.r),float(14),float(13))); nqTS.assign(.73);});
      }).ElseIf(M(15.5,16.5), () => {
        const path = mat.greaterThan(16.1);
        const quarried=mat.greaterThan(16.03).and(mat.lessThan(16.1));
        // The geometry already supplies grout and edge gaps. Cut the top
        // faces from solid stone instead of projecting mortar over a joint.
        If(surfaces,()=>{
          nqTL.assign(select(path.or(quarried),float(15),float(14)));
          nqTS.assign(select(path,float(0.796),select(quarried,float(0.889),float(.812))));
        });
        If(path, () => {
          const centre=sin(W.z.mul(.29)).mul(.21);
          const worn=smoothstep(.21,1.07,abs(W.x.sub(centre))).oneMinus();
          base.mulAssign(worn.mul(-.232).add(.903));
          const cut=vec2(W.x.add(W.z.mul(.67)),W.z.sub(W.x.mul(.67)));
          // Resolve the tool marks only across a few nearby pixels. At a
          // distance the unresolved pits contribute their mean pigment.
          const uv=cut.mul(53.8);
          const detail=smoothstep(.23,.94,max(fwidth(uv).x,fwidth(uv).y)).oneMinus();
          const jag=grainValue(uv).toVar();
          const vein=vn(cut.mul(vec2(.9,4.2)).add(vn(cut.mul(4)).mul(.436))).toVar();
          base.mulAssign(mix(vec3(.647,.697,.742),vec3(1.083,1.12,1.069),vein));
          const fleck=mix(.183,smoothstep(.547,.931,jag),detail).mul(smoothstep(.14,.62,vein));
          base.mulAssign(fleck.mul(-.233).add(1));
          bumpH.assign(vein.mul(.0022).add(jag.sub(.5).mul(detail).mul(0.0007938)).sub(fleck.mul(0.00039)));
        }).Else(() => {
          const shade=clampT(nqOcc.oneMinus().add(N0.z.mul(-.32)).add(.32),0,1);
          const pool=length(W.xz.sub(vec2(-11,192)).div(vec2(11.14,7.81)));
          const near=select(river,float(1),smoothstep(.9,1.11,pool).oneMinus());
          const foot=vn(W.xz.mul(9.6).add(W.y.mul(16))).toVar();
          const tide=smoothstep(.056,.146,W.y.sub(foot.mul(.033))).oneMinus().mul(near);
          const moss=smoothstep(.394,.824,vn(W.xz.mul(2.9).add(W.y.mul(4))).add(shade.mul(.2)).add(foot.mul(.133)))
            .mul(smoothstep(.03,.68,W.y).oneMinus()).mul(shade.add(tide.mul(.33)));
          // A wet mineral speck is a subtle colour change and a fraction of
          // a millimetre of relief. Fade the relief before a cell is subpixel.
          const uv=vec2(W.x.add(W.z.mul(.72)),W.y.add(W.z.mul(.817)).sub(W.x.mul(.42))).mul(183.28);
          const detail=smoothstep(.24,1,max(fwidth(uv).x,fwidth(uv).y)).oneMinus();
          const grit=grainValue(uv);
          const salt=mix(.108,smoothstep(.612,.927,grit),detail).mul(foot);
          base.assign(mix(base,vec3(.044,.068,.022),clampT(moss.mul(.793),0,1)));
          base.mulAssign(tide.mul(-.535).add(.914).add(salt.mul(.397)));
          // Only the rim near the waterline takes a thin clear film.
          // Distance variation breaks the line where capillary action
          // climbs the face of the damper stone.
          const lip=W.y.sub(foot.mul(.0048)).sub(.035);
          const aa=fwidth(W.y).add(.001);
          const glaze=smoothstep(.0007,aa.add(.0042),lip).oneMinus().mul(near)
            .mul(smoothstep(.006,.041,aa).oneMinus());
          base.mulAssign(glaze.mul(-.13).add(1));
          rough.assign(mix(mix(rough,.447,tide),.216,glaze));
          rimK.assign(glaze.mul(.26).add(.27));
          bumpH.addAssign(salt.mul(0.000106));
        });
      });
    });
  }
  if(facadeOn&&(ids.includes(17)||ids.includes(19)))If(NQN.uTexOn.greaterThan(2.1).and(N0.y.greaterThan(.88)).and(W.y.lessThan(.084))
    .and(M(16.5,17.5).and(C.g.greaterThan(C.r)).or(M(18.5,19.5))),()=>{
      const scatter=vn(W.xz.mul(.441).add(vn(W.xz.mul(.713)))).toVar();
      const dryGround=mat.greaterThan(18.5);
      rimK.assign(.048);envK.mulAssign(.52);
      rough.assign(wet1.mul(-.11).add(.963));
      // Layer 16 is crushed leaf cover. Fallen twigs and exposed earth
      // surface where the turf thins. The gravel loop keeps its own layer.
      const shade=smoothstep(.472,.831,scatter).mul(select(dryGround,float(.881),float(.47)));
      const loose=TEXN.texA.sample(W.xz.mul(vec2(-.488,.488))).depth(int(17)).rgb;
      const bark=pow(loose,vec3(2.2)).div(max(NQN.uTexM.element(int(17)).rgb,vec3(.019)));
      base.assign(mix(base.mul(vec3(1.011,1.41,.934)),clampT(bark,0,3).mul(vec3(.112,.076,.042)),shade));
      nqTL.assign(16);nqTS.assign(shade.mul(-.647).add(.88));
    });
  // petals and leaves on whatever ground lies under the trees (lawns, moss, paths, tiles, road), never on water
  if (city) If(W.y.lessThan(.4).and(M(11.5,12.5).not().or(N0.y.greaterThan(.884).and(W.y.lessThan(.171)))).and(M(22.5, 23.5).not()).and(M(4.5, 5.5).not()), () => { litter(select(M(16.5, 17.5), float(0.06), float(0))); });
  const texN = NQP.texN, texK = NQP.texK; texN.assign(N0); texK.assign(0);
  if (city) {
    // High and Ultra: CC0 photo detail, triplanar. Never compiled into the textured Meshy models (trees, bushes, lanterns): none
    // of their material ids picks a layer, and its three texture arrays took the batched trees to 17 samplers on Ultra, one past
    // WebGPU's per-stage limit, so their pipeline failed and the trees went missing
    // Preserve the pixel footprint even where adjacent fragments skip an
    // axis or use a different layer. Interpolate UVs at the selected
    // frequency, with gradients computed before material selection.
    const dx=dFdx(W).toVar(),dy=dFdy(W).toVar();
    if (!hasMap && fixed===null && !D.NQ_CAR) If(NQN.uTexOn.greaterThan(0.5).and(nqTL.greaterThan(-0.5)).and(nqTS.greaterThan(0.01)), () => {
      const li = int(nqTL.add(0.5)), sc = NQN.uTexS.element(li), mean = NQN.uTexM.element(li);
      const flagstone=nqTL.equal(15).and(mat.greaterThan(16.1)).and(mat.lessThan(16.32)).toVar();
      const frequency=facadeOn?sc.x.mul(select(flagstone,2.057,select(nqTL.equal(15),2.78,1))).toVar():sc.x;
      const tr=nqTri(li,W,N0,frequency,dx,dy);
      const det = pow(tr.a, vec3(2.2)).div(max(mean.rgb, vec3(0.02)));          // photo detail relative to the layer's average colour
      base.mulAssign(mix(vec3(1), clampT(det, 0, 3), nqTS));
      nqOcc.mulAssign(mix(1,tr.ro.x,nqTS.mul(.38)));
      base.mulAssign(mix(1, tr.ro.x, nqTS.mul(0.59)));                              // baked cavity occlusion
      rough.assign(clampT(mix(rough, rough.mul(tr.ro.y).div(max(mean.a, 0.05)), nqTS.mul(0.7)), 0.03, 1));
      texN.assign(tr.n); texK.assign(nqTS.mul(sc.y));
      if(facadeOn&&ids.includes(16)) If(nqTL.equal(15).and(mat.greaterThan(16.03)).and(mat.lessThan(16.32)),()=>{
        // Keep the broad fracture map on the rock. Its smaller grains
        // scatter the sun at the shoreline, down to the texture mip.
        const px=abs(dx).add(abs(dy)).toVar();
        const clear=smoothstep(.00124,.0106,max(px.y,max(px.x,px.z))).oneMinus();
        If(clear.greaterThan(.001),()=>{
          // Assign the repeat rate before nqTri's three conditional reads.
          // Otherwise a face skipping the X projection can sample the Y
          // and Z textures at zero frequency in the generated shader.
          const grainScale=select(flagstone,3.73,5.716).toVar();
          const fine=nqTri(int(15),W,N0,grainScale,dx,dy);
          const shell=clampT(fine.a.g.div(max(.1,pow(mean.g,.455))),.47,1.67);
          const contrast=shell.sub(1).mul(0.958).add(fine.ro.x.sub(.82).mul(0.5)).add(1);
          const grit=clear.toVar();
          base.mulAssign(mix(1,contrast,grit));
          rough.assign(clampT(rough.add(fine.ro.y.sub(mean.a).mul(grit).mul(0.643)),.18,.991));
          texN.assign(normalize(tr.n.add(fine.n.sub(N0).mul(grit).mul(0.796))));
        });
      });
      if (facadeOn&&ids.includes(16)) If(flagstone, () => {
        // Low areas collect rain. Read the original slate displacement
        // separately so the cracks in the cobbles stay out of the albedo.
        const slate=wearSample(W.xz.mul(.473),12);
        const basin = vn(W.xz.mul(.83).add(vn(W.xz.mul(2.6)).mul(.59))).mul(.55)
          .add(slate.mul(.36)).add(nqOcc.mul(.09));
        const water = smoothstep(.45,.535,basin).oneMinus().mul(wet1).mul(smoothstep(.8,.98,N0.y));
        wetRefl.assign(water.mul(.91));
        rough.assign(mix(max(.59,rough),.36,water));
        base.mulAssign(water.mul(-.45).add(1)); texK.mulAssign(water.mul(-.93).add(1));
        bumpH.mulAssign(water.oneMinus());
      });
    });
    // floors never go glossier than this: at mirror roughness every lamp and shop light printed a pin-sharp hot spot on the
    // wet ground that the lens then streaked, so the street read as a second row of lights; a soft sheen is all they leave now
    rough.assign(max(rough, smoothstep(0.5, 0.8, N0.y).mul(0.36)));
    // Powder catches on windward ridges, leaving wet slush in tyre paths.
    // A carried object cannot acquire the same depth as a stationary roof.
    if(!inst)If(NQN.uSnowCov.greaterThan(.01).and(M(22.5,23.5).not()).and(M(9.5,10.5).not()).and(M(4.5,5.5).not()),()=>{
      const up=smoothstep(.49,.932,N0.y),sc=NQN.uSnowCov,pt=W.xz;
      const drift=vn(pt.mul(.48).add(W.y.mul(.38))).toVar();
      const gust=vn(vec2(pt.x.add(pt.y.mul(.64)),pt.y.mul(3.7)).mul(2.1)).toVar();
      // Rotate the finer octaves away from the axes of the street grid.
      // On paving, mix in filtered grains from the weathering texture.
      const cross=vec2(pt.x.mul(.8).sub(pt.y.mul(.6)),pt.y.mul(.8).add(pt.x.mul(.6))).toVar();
      const granule=vn(cross.mul(18.45)).mul(.49).add(vn(pt.mul(55.6)).mul(.28)).add(.115).toVar();
      if(facadeOn)If(NQN.uTexOn.greaterThan(.5),()=>{
        const grain=wearSample(cross.mul(.721),0).mul(.79).add(wearSample(pt.mul(.417),3).mul(.34));
        granule.assign(mix(granule,grain,.59));
      });
      const mass=drift.mul(.51).add(gust.mul(.25)).add(granule.mul(.14)).add(sc.mul(.503))
        .add(footprints.x.mul(.23)).sub(snowWear.mul(.536)).toVar();
      const packed=smoothstep(.353,.908,mass).mul(up).mul(nqIn.oneMinus())
        .mul(clampT(nqOcc.mul(1.72).sub(.172),.26,1)).mul(smoothstep(0,1,sc)).toVar();
      const shade=drift.mul(.091).add(gust.mul(.127)).add(granule.mul(.22)).add(.72);
      const slush=smoothstep(.23,.799,mass).oneMinus().mul(packed).toVar();
      const powder=vec3(.555,.586,.642).mul(shade).mul(slush.mul(-.69).add(1));
      base.assign(mix(base,powder,packed));
      rough.assign(mix(rough,granule.mul(.079).add(.726).sub(slush.mul(.582)),packed));
      metal.mulAssign(packed.oneMinus());
      wetRefl.mulAssign(packed.mul(-.99).add(1));emis.mulAssign(packed.mul(-.85).add(1));
      texK.mulAssign(packed.mul(-.86).add(1));
      const rise=packed.mul(.0076).add(gust.mul(.0023)).add(granule.mul(.00121));
      bumpH.assign(mix(bumpH,rise,packed));
      if(facadeOn)NQP.filmSlope.mulAssign(packed.oneMinus());
    });
  }
  if (city) {
    // Preserve the colour of concrete, cloth and metal under the bounced light.
    const spill = vec3(.98,.41,.135).mul(lit.b).add(vec3(.14,.66,1).mul(lit.a));
    if(roadProgram(material)){
      const dx=dFdx(W.xz).toVar(),dy=dFdy(W.xz).toVar();
      If(wetRefl.greaterThan(.08).and(N0.y.greaterThan(.85)),()=>{
        const slope=vec2(0).toVar();
        for(const {origin,drive} of stepRings){
          const t=T.sub(origin.z),delta=W.xz.sub(origin.xy);
          If(t.lessThan(.641).and(t.greaterThanEqual(0))
             .and(abs(W.y.sub(origin.w)).lessThan(.102)).and(dot(delta,delta).lessThan(.653)),()=>{
            slope.addAssign(contactWave(delta,t,drive,dx,dy));
          });
        }
        const film=smoothstep(.07,.7,wetRefl);
        NQP.filmSlope.addAssign(vec2(dot(slope,dx),dot(slope,dy)).mul(film));
      });
    }
    const mains=circuitNode(W);
    if (D.NQ_STREET || D.NQ_CAR) {
      // Diffuse sky bounce on vehicles and fittings above the local
      // contact zone. Retain the district and circuit colour at night.
      const fill=mix(PRU.ambLo,PRU.ambHi,clampT(N0.y.mul(.51).add(.61),0,1));
      const gain=smoothstep(.054,.724,W.y).mul(nqIn.mul(-.88).add(1));
      const daylight=PRU.day.mul(-.46).add(.84);
      const k=fill.mul(gain).mul(daylight).mul(nqOcc.mul(.59).add(.51));
      emis.addAssign(base.mul(k));
    }
    if(facadeOn||D.NQ_STREET||D.NQ_CAR)outdoorBounce(W,N0,nqIn,roomUV);
    const publicHall=roomUV.z.greaterThan(1.5+ROOM_LIGHT.layers+STREET_LIGHT.layers);
    const display=roomUV.z.greaterThan(1.5+ROOM_LIGHT.layers+STREET_LIGHT.layers+PUBLIC_LIGHT.layers);
    const court=roomUV.z.greaterThan(1.5+chartBase(COURT_LIGHT));
    const lightReady=select(court,COURT_LIGHT.ready,select(display,STALL_LIGHT.ready,
      select(publicHall,PUBLIC_LIGHT.ready,ROOM_LIGHT.ready)));
    if(facadeOn)If(roomUV.z.greaterThan(1).and(lightReady.greaterThan(.5)),()=>{
      // A floor or wall sees a different part of the window at each point.
      // Keep moving lamps, flashlight, weather and the sun in the live pass.
      const chart=TEXN.occ.sample(roomUV.xy).depth(int(roomUV.z.add(.5))).level(0).toVar();
      const contact=clampT(chart.r,.026,1);
      const sky=chart.g.mul(chart.g);
      const lamp=chart.b.mul(chart.b);
      const tint=mix(vec3(.372,.76,1.32),vec3(1.61,.827,.298),clampT(chart.a.sub(.28).div(.72),0,1));
      const daylight=ROOM_LIGHT.ambient.xyz.mul(sky).mul(1.19);
      const practical=tint.mul(lamp).mul(ROOM_LIGHT.ambient.w).mul(select(publicHall,float(3.25),float(1)));
      nqOcc.mulAssign(contact.mul(.827).add(.173));
      base.mulAssign(contact.mul(.63).add(.369));
      NQP.gi.mulAssign(sky.mul(1.45).add(.498).mul(contact));
      emis.addAssign(base.mul(practical.add(daylight)).mul(contact.mul(.58).add(.42)));
    });
    emis.mulAssign(mix(mains,1,.19).mul(nqIn.mul(-.24).add(1)));
    nqOcc.mulAssign(nqIn.mul(-.19).add(1));
    const gain = smoothstep(0,5,W.y).oneMinus().mul(nqOcc).mul(nqIn.mul(-.6).add(1));
    emis.addAssign(spill.mul(base.add(.029)).mul(mains).mul(gain).mul(NQN.uNeon.mul(.82).add(.22)));
  }
  if (zp) {
    const ice=zRef('uFrost','float');
    If(ice.greaterThan(.004), () => {
      // In bind space so the ice stays attached through a walk or flinch.
      // Crevices remain dark as the rough whitish crust spreads over them.
      const L=attribute('position','vec3'), q=L.xy.add(L.z.mul(vec2(.71,-.53)));
      const grain=vn(q.mul(61)), ridge=vn(q.mul(11)).add(grain.mul(.18));
      const fissure=smoothstep(.007,.043,abs(ridge.sub(.57))).oneMinus();
      const coat=smoothstep(.89,1.38,ice.add(ridge.mul(.57))).mul(ice).mul(.83);
      const tint=vec3(.68,.84,.95).mul(grain.mul(.43).add(.73)).mul(fissure.mul(-.58).add(1));
      base.assign(mix(base,tint,coat));
      rough.assign(mix(rough,grain.mul(.48).add(.11),coat));
      bumpH.addAssign(coat.mul(grain.sub(fissure)).mul(.006));
      rimK.addAssign(coat.mul(.55));
      emis.addAssign(vec3(.064,.136,.19).mul(coat));
    });
  }
  NQP.skyGain.assign(1);
  if(zp||vm||inst||D.NQ_STREET||D.NQ_CAR||(facadeOn&&!D.NQ_PARK&&!D.NQ_LM))
    skyVolume(W,N0,roomUV,zp,vm);
  if(zp&&D.NQ_ZTEX)rigVisibility(W,N0);
  else if(zp)NQP.cast.assign(vec2(0));
  // alpha: the blossom cards cut their flowers out of the atlas (alpha test, or alpha-to-coverage under MSAA)
  let a = hasMap ? mapS.a : float(1);
  const at = material.nqAlphaTest || material.alphaTest;
  if (at > 0) {
    const samples=builder.renderer.currentSamples;
    if(material.alphaToCoverage&&samples>1){
      // The atlas is already filtered at the projected footprint.
      // fwidth(alpha) would change the cutoff on both sides of a twig
      // every other pixel. Request whole sample counts for MSAA instead.
      const cover=smoothstep(at,at+.36,a);
      a=floor(cover.mul(samples).add(.5)).div(samples).toVar();
      Discard(a.lessThanEqual(0));
    }else Discard(a.lessThanEqual(at));
  }
  if (builder.isOpaque()) a = float(1);
  diffuseColor.assign(vec4(base.mul(mix(1, nqOcc, 0.55)), a));
}

/* ---- after lighting: fog (thinner high up), the glowing air round nearby lights, the hit flash ---- */
function nqFog(material, out) {
  const W = positionWorld, d = length(W.sub(cameraPosition)), c = out.rgb.toVar();
  const fog = exp(d.mul(smoothstep(.36,8.7,d).mul(.64).add(.36)).mul(NQN.uFogDen).negate()).oneMinus().mul(mix(1, 0.55, clampT(W.y.div(180), 0, 1)));
  if(facadeProgram(material)){
    // Exponential height fog. The upper blocks catch less scatter
    // than the avenue below, while haze collects below the cloud base.
    const air=NQN.uFogCol.toVar(),density=fog.toVar();
    If(W.y.greaterThan(8),()=>{
      const ray=normalize(W.sub(cameraPosition)).toVar(),k=smoothstep(8,42,W.y);
      const high=smoothstep(58,249,W.y);
      const solar=pow(max(0,dot(ray,SHAFT.direction)),7);
      const expDepth=mix(1,.293,high);
      const wet=max(NQN.uRain,float(.12));
      const humid=vn(W.xz.mul(.0157).add(W.y.mul(.018)).sub(vec2(NQN.uTime.mul(.013),0))).toVar();
      const layer=exp(humid.mul(.54).sub(.272).mul(wet)).mul(expDepth);
      const path=d.mul(NQN.uFogDen).mul(layer).mul(mix(.718,.778,PRU.day));
      const veil=exp(path.negate()).oneMinus();
      density.assign(mix(fog,veil,k));
      const skyTint=mix(vec3(.86,.917,1),vec3(.931,.896,.903),PRU.day);
      const fore=SHAFT.colour.mul(solar).mul(SHAFT.mist.z).mul(.703);
      const amb=NQN.uFogCol.mul(skyTint).mul(high.mul(-.214).add(1.054));
      air.assign(mix(air,amb.add(fore),k));
    });
    c.assign(mix(c,air,clampT(density,0,1)));
  }else c.assign(mix(c, NQN.uFogCol, clampT(fog, 0, 1)));
  // A shallow illuminated layer in the street canyons. Approximate the path through
  // it with two height samples, fading for elevated cameras and nearby surfaces.
  if (material.nqKind !== 'vm') {
    const low = smoothstep(0, 8, max(W.y, cameraPosition.y)).oneMinus();
    const mist=SHAFT.mist;
    const drift=sin(W.x.mul(.163).add(W.z.mul(.071)).add(NQN.uTime.mul(.17))).mul(.24).add(.82);
    const haze=low.mul(smoothstep(2.6,42,d)).mul(mist.x).mul(mist.y).mul(drift);
    const direction=normalize(W.sub(cameraPosition));
    const torch=DREAD.beam;
    const beam=smoothstep(.904,.99,dot(direction,torch.xyz)).mul(torch.w);
    // Integrated optical depth of a drifting inversion. Fade into the first
    // opaque surface so a beam never overlays a target with a solid cone.
    const depth=exp(d.mul(-.117)).oneMinus();
    c.mulAssign(mix(vec3(1),vec3(.70,.74,.81),DREAD.inside.mul(beam.mul(.84).oneMinus())));
    if(material.defines?.NQ_ZTEX){
      // Within arm's reach the beam was bleaching away all surface colour.
      // Compress the near-field highlights in linear space, preserving hue.
      const nearBeam=beam.mul(smoothstep(.52,2.62,d).oneMinus());
      const peak=max(c.x,max(c.y,c.z));
      const shoulder=float(1).div(peak.mul(.48).add(1)).mul(.63);
      c.mulAssign(mix(1,shoulder,nearBeam));
    }else c.mulAssign(beam.mul(.18).add(1));
    const bank=sin(W.z.mul(.51).add(NQN.uTime.mul(.22))).mul(.21).add(.72);
    const layer=smoothstep(.1,1.97,W.y).oneMinus().mul(bank).mul(mist.y).mul(low)
      .mul(smoothstep(3,25,d)).mul(NQN.uRain.mul(.057).add(.114));
    c.assign(mix(c,NQN.uFogCol.mul(1.18),layer.mul(.69)));
    c.addAssign(vec3(1,.92,.73).mul(beam).mul(depth).mul(NQN.uRain.mul(.019).add(.017).add(layer.mul(.15))));
    const forward=pow(max(0,dot(direction,SHAFT.direction)),6).mul(mist.z);
    c.assign(mix(c,NQN.uFogCol.mul(1.39).add(SHAFT.colour.mul(forward)),haze));
  }
  // the low cloud: the tallest towers climb into it and fade into its glow, which is what gives them their height
  if(facadeProgram(material)){
    const bank=smoothstep(126,402,W.y).mul(NQN.uRain.mul(.157).add(.137));
    c.assign(mix(c,NQN.uFogCol.mul(.867),bank));
  }else c.assign(mix(c, NQN.uFogCol.mul(1.3), smoothstep(120, 320, W.y).mul(0.6)));
  if (material.nqKind!=='vm') If(AIR.deferred.lessThan(.5).and(NQN.uAirK.greaterThan(.0001)),()=>{
    const P=W.sub(cameraPosition).toVar(),t=length(P).toVar();
    c.addAssign(streetScatter(cameraPosition,P.div(max(t,1e-4)),t));
  });
  if (material.nqKind==='zombie') {
    // Preserve the response of the lit material during an impact. The
    // HUD hit marker remains independent of clothing, lighting and LOD.
    const view=normalize(cameraPosition.sub(W));
    const edge=pow(clampT(abs(dot(NQP.N0,view)).oneMinus(),0,1),2);
    c.mulAssign(NQP.flash.mul(.41).add(1));
    c.addAssign(vec3(.92,.782,.667).mul(NQP.flash).mul(edge.mul(.194).add(.072)));
  } else c.assign(mix(c, vec3(1.0, 0.95, 0.9).mul(1.5), NQP.flash));
  return vec4(c, out.a);
}
// an alpha-tested cutout (the blossom cards) without material.alphaTest: three copies that onto the one shared shadow /
// AO-prepass override material per draw, and every flip across 0 bumps its version, which makes every later draw in
// the pass rebuild its cache key. The test runs in nqSurface instead, and the shadow keeps the flower shape via a mask.
function gpuCutout(m, at) { m.nqAlphaTest = at; m.maskShadowNode = texture(m.map).a.greaterThan(at); }
function nqMaterial(kind) {   // kind: 'static' | 'inst' | 'vm' | 'zombie'
  const m = new NQMaterial(kind); m.vertexColors = true;
  // Tufts share vertices and a single index buffer for both faces.
  if(kind==='turf')m.side=THREE.DoubleSide;
  // Clear the coarse arm proxy in the sunlight before testing the receiver.
  if(kind==='vm')m.receivedShadowPositionNode=positionWorld.add(KIT_BIAS);
  m.userData.u = kind === 'zombie' ? {
    uCastInfo:{value:new THREE.Vector4(0,1,0,0)}, uCastDir:{value:new THREE.Vector3(0,1,0)},
    uCastA:{value:new THREE.Matrix4()}, uCastB:{value:new THREE.Matrix4()},
    uPT:{value:Array.from({length:ZPARTS},()=>new THREE.Vector3())},
    uPS:{value:Array.from({length:ZPARTS},()=>new THREE.Vector3())},
    uPE:{value:Array.from({length:ZPARTS},()=>new THREE.Vector3())},
    uHide:{value:new Array(ZPARTS).fill(0)},uFlash:{value:0},uSeed:{value:0},
    uDye:{value:new THREE.Vector3(1,1,1)},uDamp:{value:0},uFrost:{value:0},
    // One scan, many people (infected-look.js): the second garment, light cloth, complexion and hair
    // are products over the scan; uGarb is the waist line, old blood and blood at the mouth.
    uDye2:{value:new THREE.Vector3(1,1,1)},uShirt:{value:new THREE.Vector3(1,1,1)},
    uFlesh:{value:new THREE.Vector3(1,1,1)},uHair:{value:new THREE.Vector3(1,1,1)},
    uGarb:{value:new THREE.Vector3(-80,0,0)},uStainR:{value:new THREE.Vector3()},
    // Marks in the bind pose, three of each. An array is a uniform buffer of its own and a stage may bind twelve,
    // so they share one: old blood [0-2], then per wound (traces.js) where it is [3-5], which way it runs [6-8],
    // the direction across that [9-11] and how far it has got, how wide and how wet [12-14].
    uMarks:{value:Array.from({length:15},(_,i)=>new THREE.Vector3(i>8&&i<12?1:0,i>2&&i<6?-200:i>5&&i<9?-1:0,0))}
  } : {};
  return m;
}
const MAT = { static: nqMaterial('static'), park:nqMaterial('static'), turf: nqMaterial('turf'), inst: nqMaterial('inst'), vm: nqMaterial('vm') };
MAT.park.defines.NQ_PARK=1;
// The paving can cover most of the view. Keep the full street finish,
// including its texture array, and prune unrelated city branches.
// The depth fill uses the same vertex shader as the rest of the block.
MAT.pavers=nqMaterial('static');
MAT.pavers.defines.NQ_PAVERS=1;
MAT.pavers.positionNode=MAT.static.positionNode;
// Only the broad window faces need the interior and glazing branches.
MAT.wall=nqMaterial('static');
MAT.wall.defines.NQ_WALL=1;
MAT.wall.positionNode=MAT.static.positionNode;
/* ---------------- sky dome (r3.js SKY_U drives it) ---------------- */
function skyMaterialGPU(U) {
  const R = (u, t) => reference('value', t, u);
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true }); m.fog = false;
  // the dome sits at the far plane (depth just under 1, where the buffer is still clear), so with the depth test on it only
  // shades the pixels no geometry covers; the result is the same picture as drawing it first and painting the city over it
  m.vertexNode = Fn(() => { const c = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionLocal, 1)).toVar(); return vec4(c.xy, c.w.mul(0.9999998), c.w); })();
  m.outputNode = Fn(() => {
    const d = normalize(positionWorld.sub(cameraPosition)).toVar(), h = d.y, T = NQN.uTime, glow = R(U.uGlow, 'color'), disc = R(U.uDiscCol, 'color');
    const c = mix(NQN.uFogCol.mul(1.25), R(U.uMid, 'color'), smoothstep(0, 0.18, h)).toVar();
    c.assign(mix(c, R(U.uZen, 'color'), smoothstep(0.15, 0.7, h)));
    c.addAssign(glow.mul(exp(max(h, 0).mul(-14))).mul(0.5));
    const q = d.xz.div(max(h.add(0.08), 0.02));
    const cl = vn(q.mul(0.9).add(vec2(T.mul(0.01), 0))).mul(vn(q.mul(2.3).sub(vec2(T.mul(0.02), T.mul(0.01))))).toVar();
    cl.assign(smoothstep(0.15, 0.6, cl).mul(smoothstep(0.02, 0.25, h)).mul(smoothstep(0.5, 0.9, h).oneMinus()));
    // Keep luminous clouds near the horizon and leave the upper sky clear
    // for the ribbons. In a storm they fill in again as the aurora dims.
    const mode = R(U.uAurora, 'float');
    If(mode.greaterThan(0), () => {
      const air = vn(q.mul(5.3).add(vec2(T.mul(.032), 1))).mul(.55)
        .add(vn(q.mul(12.7).add(vec2(T.mul(.073), .5))).mul(.3))
        .add(vn(q.mul(31).add(vec2(T.mul(.18), 2))).mul(.15));
      cl.mulAssign(mix(1, smoothstep(.15, .54, h).oneMinus().mul(air.mul(.78).add(.23)), mode));
      c.mulAssign(mix(vec3(1), vec3(.48,.68,.89), smoothstep(.1, .55, h).mul(mode)));
    });
    const md=normalize(R(U.uDiscDir,'vec3')), mm=clampT(dot(d,md),0,1);
    const cloud=cloudLight(c,d,md,h,R(U.uCloud,'color'),glow,cl,mode);
    c.assign(cloud.colour);
    const through=cloud.through.toVar();
    const stars=R(U.uStars,'float').mul(through).toVar();
    If(stars.greaterThan(.002), () => {
      // Resolve a star as a small distribution of light, fading from a
      // white core into a warmer or cooler halo. Grid cells never draw
      // their own silhouettes, even during camera rotation.
      const st=d.xz.div(max(h,0).add(1)).mul(174).toVar();
      const cell=floor(st), seed=h21(cell).toVar();
      const delta=fract(st).sub(vec2(h21(cell.add(14)),h21(cell.sub(7))).mul(.64).add(.18));
      const r2=dot(delta,delta).toVar();
      const bright=h21(cell.add(vec2(8.47,29.83)));
      const sparkle=sin(T.mul(.74).add(seed.mul(175))).mul(.094).add(.91);
      const size=bright.mul(.57).add(.77);
      const light=exp(r2.mul(-249).div(size)).add(exp(r2.mul(-54)).mul(.086))
        .mul(smoothstep(.962,1,seed)).mul(smoothstep(.129,.517,h));
      const star=mix(vec3(.56,.691,1),vec3(1,.868,.704),h21(cell.add(7)));
      c.addAssign(star.mul(light).mul(stars).mul(sparkle));
    });
    const phase=CLOUDS.frame.w;
    const core=smoothstep(.999972,.99999,mm).mul(through).mul(3.4).toVar();
    If(phase.greaterThan(0),()=>{
      core.assign(0);
      If(mm.greaterThan(.9998),()=>{
        const right=normalize(cross(md,vec3(0,1,0)));
        const up=cross(right,md);
        const p=vec2(dot(d,right),dot(d,up)).mul(100).toVar();
        const r2=dot(p,p).toVar(),z=sqrt(max(0,r2.oneMinus()));
        const lit=max(.042,z.mul(phase).add(p.x.mul(sqrt(max(0,phase.mul(phase).oneMinus())))));
        const mare=vn(p.mul(2.67).add(vec2(7,9))).mul(.62).add(vn(p.mul(6.3)).mul(.38));
        const disk=smoothstep(.788,1.152,r2).oneMinus().mul(mare.mul(.719).add(.61));
        core.assign(lit.mul(disk).mul(1.795).mul(through));
      });
    });
    const mie=pow(mm,1450).mul(.54).add(pow(mm,79).mul(.114)).add(pow(mm,9).mul(.043));
    c.addAssign(disc.mul(core.add(mie.mul(through.mul(.71).add(.29)).mul(select(phase.greaterThan(0),float(.33),float(1))))));
    return vec4(c, 1);
  })();
  return m;
}
// Two curtains wrap around the horizon. The strip coordinates are angle along
// the curtain, height above its lower edge, and layer. As the strip doubles
// back, several folds share a bearing and their light adds up.
function auroraGPU(U) {
  const segments = 1536, vertices = [], indices = [];
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i <= segments; i++) {
      const angle = i * TAU / segments, j = vertices.length / 3;
      vertices.push(angle, -.28, layer, angle, 1.65, layer);
      if (i < segments) indices.push(j, j+1, j+2, j+1, j+3, j+2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  const mat = basicGPU({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  mat.forceSinglePass = true;
  mat.vertexNode = Fn(() => {
    const a = positionLocal.x, y = positionLocal.y, layer = positionLocal.z;
    const t = NQN.uTime.mul(mix(.8, -.56, layer)).toVar();
    // Integer spatial harmonics close the loop. The broad folds and the
    // smaller ripples along their edges travel in opposite directions.
    const u = a.add(layer.mul(1.83)).toVar();
    const swell = u.mul(3).add(t.mul(.076)).toVar();
    const fold = u.mul(7).sub(t.mul(.098)).add(sin(swell).mul(1.28)).add(sin(u.add(t.mul(.04))).mul(2.2)).toVar();
    const ripple = u.mul(19).add(t.mul(.16)).add(sin(fold).mul(1.24)).toVar();
    const az = a.add(sin(swell).mul(.135)).add(sin(fold).mul(.111))
      .add(sin(ripple).mul(.016)).add(sin(t.mul(.046)).mul(.055)).toVar();
    const radius = float(2.52).add(layer.mul(1.58)).add(sin(u.mul(2).sub(t.mul(.042)).add(.74)).mul(.69))
      .add(cos(fold).mul(.37)).add(cos(ripple).mul(.071)).add(sin(u.sub(.26).add(t.mul(.063))).mul(.49)).toVar();
    const foot = float(.99).add(cos(swell).mul(.085)).add(sin(fold).mul(.054)).add(sin(ripple).mul(.016));
    // Near-parallel rays lean towards a magnetic pole. Only camera rotation
    // affects the view. Place the light at the sky's depth behind the city.
    const ray = vec3(sin(az).mul(radius), foot, cos(az).mul(radius)).add(vec3(.18, 1, -.09).mul(y));
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(ray, 0))).toVar();
    return vec4(clip.xy, clip.w.mul(.9999998), clip.w);
  })();
  mat.outputNode = Fn(() => {
    const v = varying(positionLocal), layer = v.z, t = NQN.uTime;
    const a = v.x.add(layer.mul(1.83)).toVar();
    const u = a.add(t.mul(.005)).add(sin(a.mul(7).sub(t.mul(.13))).mul(.021)).toVar();
    const p = vec2(sin(u), cos(u)).toVar();
    // Average filaments that would alias at a tight fold or low resolution.
    const footprint = fwidth(u).toVar();
    const rayNoise = (scale, drift) => mix(vn(p.mul(scale).add(drift)), .5, smoothstep(.37, 1.5, footprint.mul(scale)));
    const soft = vn(p.mul(5).add(vec2(t.mul(.074), 3))).toVar();
    const tuft = vn(p.mul(17).add(vec2(t.mul(.052), 5))).toVar();
    const grain = rayNoise(63, vec2(0, t.mul(-.204))).toVar();
    const fine = rayNoise(258, vec2(t.mul(.19), 2)).toVar();
    const y = v.y.add(grain.sub(.5).mul(.018)).add(tuft.sub(.5).mul(.049)).toVar();
    const rayLength = soft.mul(.7).add(grain.mul(.38)).add(tuft.mul(.55)).add(.3);
    const height = max(y, 0).div(rayLength).toVar();
    const streak = grain.mul(.43).add(fine.mul(.68)).add(.18);
    const veil = smoothstep(-.046, .065, y).mul(exp(height.mul(-3.27)))
      .mul(smoothstep(1, 1.64, y).oneMinus()).mul(streak);
    const hem = exp(y.mul(y).mul(-235)).mul(grain.mul(.27).add(.47));
    const halo = exp(y.mul(y).mul(-32)).mul(.24).mul(smoothstep(-.28, -.14, y));
    const activity = smoothstep(.155, .79, soft).mul(.88).add(.095)
      .mul(sin(a.mul(4).add(t.mul(.12))).mul(.21).add(.79)).mul(tuft.mul(.67).add(.57));
    const green = mix(vec3(.04, .19, .38), vec3(.07, .59, .345), soft);
    const edge = mix(green, vec3(.26, .077, .51), layer);
    const colour = mix(edge, vec3(.125, .095, .52), smoothstep(.018, .23, height))
      .add(vec3(.46, .015, .014).mul(smoothstep(.16, .52, height)));
    const light = colour.mul(veil).add(edge.mul(hem)).add(vec3(.12, .18, .32).mul(halo));
    const brightness = reference('value', 'float', U.uAurora).mul(mix(1, .74, layer));
    return vec4(light.mul(activity).mul(brightness), 1);
  })();
  const mesh = new THREE.Mesh(geo, mat);
  // Behind the glass, weather and other transparent objects.
  mesh.name = 'aurora'; mesh.frustumCulled = false; mesh.renderOrder = -1;
  return mesh;
}
/* ---------------- light cones under the lamps (additive, order-free) ---------------- */
function coneMaterialGPU(U) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  m.fog = false;
  m.outputNode = Fn(() => {
    const W = positionWorld, Nn = normalWorldGeometry, d = length(W.sub(cameraPosition));
    const facing = pow(abs(dot(Nn, normalize(cameraPosition.sub(W)))), 1.6);
    const h = clampT(uv().y, 0, 1);   // MSAA samples can land just outside the triangle: pow() of a negative is NaN
    const fall = pow(h, 1.8).mul(smoothstep(0, 0.25, h).mul(0.75).add(0.25));
    const streaks = vn(vec2(atan(Nn.z, Nn.x.add(1e-5)).mul(9), W.y.mul(1.4).add(NQN.uTime.mul(9)))).mul(0.35).add(0.65);
    const fogD = d.mul(NQN.uFogDen);
    const c = reference('value', 'color', U.uLamp).mul(circuitNode(W)).mul(facing).mul(fall).mul(streaks).mul(0.1).mul(reference('value', 'float', U.uVolK)).mul(smoothstep(0.5, 3, d)).mul(exp(fogD.mul(-0.5)));
    return vec4(c, 0);
  })();
  return m;
}

/* ---------------- the effects (r3.js builds the objects, these give them TSL shading) ----------------
   Fog for these: 1 - exp(-d * density), at 80% strength. */
const fogD = (d) => d.mul(NQN.uFogDen);
const fogMix = (c, d) => mix(c, NQN.uFogCol, clampT(exp(fogD(d).negate()).oneMinus().mul(0.8), 0, 1));
// The effect materials set outputNode, not fragmentNode: the same pixels, but it goes through three's MRT path, so in the
// Ultra world pass (TAA) they also fill the motion and reactive targets (a fragmentNode writes only the first target).
// Such a material's own lighting and environment are never shown (its outputNode replaces them), so it builds none: left in,
// the scene's env map was compiled into every one of them, half-declared, and the pipelines failed.
for (const C of [THREE.NodeMaterial, THREE.MeshBasicNodeMaterial]) {
  const env = C.prototype.setupEnvironment;
  C.prototype.setupEnvironment = function (builder) { return this.outputNode !== null ? null : env.call(this, builder); };
}
function basicGPU(o) { const m = new THREE.MeshBasicNodeMaterial(o); m.fog = false; m.lights = false; return m; }
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
// signs: one instanced draw per texture size and blend mode, their canvases as the layers of one texture array
// rows bottom-up, as the GL upload (flipY) leaves them, so the sign shader's uv maths is unchanged
function signLayerFill(d, t, L, cx) {
  const w = cx.canvas.width, h = cx.canvas.height, row = w * 4;
  cx.clearRect(0, 0, w, h); cx.drawImage(t.image, 0, 0); const src = cx.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) d.set(src.subarray(y * row, (y + 1) * row), (L * h + (h - 1 - y)) * row);
}
function signArrayGPU(texs) {
  const t0 = texs[0], w = t0.image.width, h = t0.image.height, row = w * 4, d = new Uint8Array(row * h * texs.length);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true });
  texs.forEach((t, L) => signLayerFill(d, t, L, cx));
  const arr = new THREE.DataArrayTexture(d, w, h, texs.length);
  Object.assign(arr, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: t0.colorSpace, generateMipmaps: true, minFilter: t0.minFilter, magFilter: t0.magFilter,
    anisotropy: t0.anisotropy, wrapS: t0.wrapS, wrapT: t0.wrapT, premultiplyAlpha: t0.premultiplyAlpha });
  arr.needsUpdate = true; return arr;
}
// redraw one sign's layer from its canvas (ads.js: a sponsor's art landed after the batches were built)
function signArrayLayer(arr, t, L) {
  const cv = document.createElement('canvas'); cv.width = arr.image.width; cv.height = arr.image.height;
  signLayerFill(arr.image.data, t, L, cv.getContext('2d', { willReadFrequently: true }));
  arr.addLayerUpdate(L); arr.needsUpdate = true;
}
// Glass over backlit print. A nearby sign catches the bright street
// behind the observer and the long lamp across its top edge.
function platformGlow(u,print,T,W){
  const outgoing=normalize(cameraPosition.sub(W)),dist=length(W.sub(cameraPosition));
  const fade=smoothstep(12,26,dist).oneMinus();
  const film=glazingFilm(W.xy,T,NQN.uRain.mul(.54)).toVar();
  const facing=sign(outgoing.z);
  const dent=vnSlope(W.xy.mul(vec2(5.1,2.37))).toVar();
  const roll=u.sub(.5).mul(vec2(.018,.06)).add(dent.yz.mul(.005));
  const n=normalize(vec3(roll.add(film.yz.mul(2.19)),facing));
  const ray=THREE.TSL.reflect(outgoing.negate(),n);
  const sky=NQN.uFogCol.mul(1.26).add(NQN.uRimCol.mul(.17)).add(.013);
  const coating=localRadiance(W,ray,film.x.mul(-.065).add(.168),sky);
  const glint=smoothstep(.047,.128,abs(film.z.add(film.y.mul(.3))));
  const fres=pow(clampT(dot(n,outgoing),0,1).oneMinus(),5);
  const reflectance=fres.mul(.49).add(.056).add(film.x.mul(.086));
  const top=smoothstep(.728,1,u.y);
  const leak=mix(vec3(1,.336,.111),vec3(.35,.76,1.19),stepT(0,W.x));
  const wrap=top.mul(.078).add(.011).add(glint.mul(.182));
  const cover=leak.mul(wrap).mul(NQN.uNeon.mul(2.3)).mul(u.x.mul(2).sub(1).pow2().mul(-.46).add(1));
  const lamp=PRU.day.mul(1.46).add(1);
  const reflection=coating.mul(reflectance).mul(lamp);
  const transmission=reflectance.mul(-.71).add(1.03).mul(PRU.day.mul(.64).add(1));
  return mix(print,print.mul(transmission).add(reflection).add(cover),fade);
}
// Cross-fade the light, never the silhouette or surface. A fixed world
// radius would soften the sign sooner on a high-resolution image.
function fasciaMix(){
  const scale=cameraProjectionMatrix.element(1).element(1).mul(THREE.TSL.viewportSize.y);
  return smoothstep(.009,.021,positionView.z.mul(-2).div(scale));
}
function fasciaLight(arr){
  const m=basicGPU({transparent:true,depthWrite:false,side:THREE.FrontSide,blending:THREE.AdditiveBlending});
  m.outputNode=Fn(()=>{
    const W=positionWorld,u=uv(),a=attribute('channel','vec2');
    const tex=texture(arr,u).grad(dFdx(u).mul(.599),dFdy(u).mul(.599)).depth(int(a.x.add(.5)));
    const d=length(W.sub(cameraPosition));
    const fog=exp(d.mul(NQN.uFogDen).negate()).oneMinus();
    const air=fog.mul(mix(1,.55,clampT(W.y.div(180),0,1))).oneMinus();
    const power=NQN.uNeon.mul(mix(circuitNode(W),1,.19)).mul(air).mul(a.y);
    return vec4(tex.rgb.mul(fasciaMix()).mul(power),1);
  })();
  return m;
}
function signMaterialGPU(arr, add) {
  const m = basicGPU({ transparent: add, depthWrite: !add, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NoBlending });   // additive signs weigh by alpha
  m.uA = uniform(1);
  m.outputNode = Fn(() => {
    const S = attribute('iSign', 'vec3'), col = attribute('iCol', 'vec3'), T = NQN.uTime, u = uv().toVar(), flick = float(1).toVar();
    if(add){
      const size=fwidth(u).mul(vec2(16,8)).toVar();
      If(S.y.greaterThan(.5),()=>{
        // Subpanels vary slightly in output. Fade seams as they become
        // subpixel. A rolling dark band catches the camera only briefly.
        const grid=u.mul(vec2(16,8)),cell=floor(grid);
        const edge=abs(fract(grid).sub(.5)),fw=max(size,vec2(.0001));
        const seam=clampT(edge.sub(.493).div(fw).add(.5),0,1).mul(min(vec2(1),vec2(.017).div(fw)));
        const roll=fract(u.y.mul(.29).sub(T.mul(.473)).add(S.x));
        const scan=smoothstep(0,.054,abs(roll.sub(.5))).oneMinus();
        const tear=stepT(.993,h21(vec2(cell.y,floor(T.mul(3.28)).add(S.x))));
        u.x.addAssign(tear.mul(.008).mul(sin(T.mul(13))));
        flick.assign(h21(cell.add(S.x)).mul(.088).add(.893).sub(scan.mul(.081)).sub(max(seam.x,seam.y).mul(.48)));
      });
    }
    // Preserve printed strokes near mip transitions. Scale both derivatives
    // together to retain the anisotropic footprint on edge-on shop fronts.
    const grad=add?.88:.72;
    const t = texture(arr, u).grad(dFdx(u).mul(grad),dFdy(u).mul(grad)).depth(int(S.z.add(0.5)));
    const pulse=pow(max(0,sin(T.mul(.49).add(S.x.mul(46)))),92);
    // Paper maps and physical labels are independent of the power grid.
    flick.mulAssign(select(S.y.lessThan(-.5),float(1),circuitNode(positionWorld).mul(pulse.mul(-.21).add(1))));
    const print=t.rgb.mul(col).mul(flick).toVar();
    if(!add&&arr.image.width===1024&&arr.image.height===256)If(S.y.greaterThan(1.5),()=>{
      print.assign(platformGlow(u,print,T,positionWorld));
    });
    const c=fogMix(print,length(positionWorld.sub(cameraPosition)));
    return vec4(c, t.a.mul(m.uA));
  })();
  return m;
}
function decalMaterialGPU(tex) {
  const m = basicGPU({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.outputNode = Fn(() => { const t = texture(tex, uv()); return vec4(fogMix(t.rgb, length(positionWorld.sub(cameraPosition))), t.a.mul(attribute('iAlpha', 'float'))); })();
  return m;
}
// screen-facing quads standing in for GL points (WebGPU points are always one pixel): corner -> clip-space offset in pixels
const SPRITE_QUAD = (() => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();
const spriteClip = (mv, px) => { const clip = cameraProjectionMatrix.mul(mv).toVar(); return clip.add(vec4(attribute('position', 'vec3').xy.mul(px).div(GRADE_U.uRes).mul(clip.w), 0, 0)); };
// One instanced draw. Range 0 retains the original spark path. The
// fourth attribute holds mode, phase, normalized age (or wind) and height.
const FX_HEAT = uniform(new THREE.Vector4());
const fxTemperature = t => {
  const a = mix(vec3(.22,.011,.002),vec3(1.61,.192,.009),smoothstep(.01,.34,t));
  const b = mix(a,vec3(3.85,1.22,.085),smoothstep(.31,.74,t));
  return mix(b,vec3(5.2,4.07,1.62),smoothstep(.66,1.12,t));
};
// Advect two fields at different rates and displace their domain. Thin folds of hot
// gas detach in the updraft. Premultiplied absorption keeps stacked sheets from
// summing into a white disc. Only the fast-moving fringe is mostly additive.
function fxFlameNode(p,seed,alpha) {
  const h = p.y.mul(.5).add(.5), t = NQN.uTime;
  const x = p.x, flow = vec2(x.mul(2.2).add(seed), h.mul(5).sub(t.mul(3.42)));
  const curl = vn(flow.mul(.78).add(vec2(t.mul(.23),0))).sub(.5);
  const warped = flow.add(vec2(curl.mul(1.7),vn(flow.add(4.9)).mul(1.4)));
  const n = vn(warped.mul(vec2(1.42,.84))).mul(.55)
    .add(vn(warped.mul(vec2(2.7,1.64)).sub(vec2(.2,t.mul(1.28)))).mul(.29))
    .add(vn(warped.mul(5.33)).mul(.16));
  const spine = x.add(curl.mul(h.mul(.7).add(.23))).add(sin(h.mul(7).sub(t.mul(4)).add(seed)).mul(h).mul(.17));
  const r = abs(spine), fuel = float(1.015).sub(h.mul(1.19)).sub(r.mul(1.57)).add(n.sub(.5).mul(1.92));
  const edge = smoothstep(.79,.99,abs(x)).oneMinus().mul(smoothstep(.84,1,h).oneMinus()).mul(smoothstep(0,.076,h));
  const cover = smoothstep(-.04,.32,fuel).mul(edge).mul(alpha);
  return vec4(fxTemperature(max(fuel,.01).mul(.8)).mul(cover).mul(.83), cover.mul(.94));
}
function fxCloudNode(p,s,c,explosive) {
  const age=s.z, core=age.oneMinus(), phase=s.y;
  const v=p.mul(2.28).add(vec2(phase,age.mul(-2.4)));
  const q=v.add(vec2(vn(v.add(age)),vn(v.sub(age).add(5.4))).mul(1.12));
  const n=vn(q).mul(.53).add(vn(q.mul(2.17)).mul(.31)).add(vn(q.mul(4.5)).mul(.16));
  const body=length(p).add(n.sub(.5).mul(.69)), mask=smoothstep(.8,1,length(p)).oneMinus();
  if (explosive) {
    const temp=core.mul(1.23).sub(body.mul(1.13)).sub(.094).add(n.sub(.5).mul(1.78));
    const a=mask.mul(smoothstep(.51,.96,body).oneMinus()).mul(c.a);
    const col=mix(vec3(.033,.024,.031),fxTemperature(temp).mul(.81),smoothstep(-.18,.11,temp));
    return vec4(col.mul(a),a.mul(.91));
  }
  const vapour=stepT(94,phase),eddy=smoothstep(.31,.76,n).mul(.76).add(.24);
  const a=smoothstep(.09,.99,body).oneMinus().mul(mask).mul(c.a).mul(mix(1,eddy,vapour));
  const illumination=smoothstep(.08,.47,age).oneMinus().mul(smoothstep(.1,.95,p.y.negate().add(.52)));
  const soot=smoothstep(.06,.19,c.b).oneMinus().mul(vapour.oneMinus());
  const ambient=c.rgb.mul(n.mul(.96).add(.56)).add(NQN.uFogCol.mul(.48)).add(NQN.uRimCol.mul(.024));
  const scatter=vec3(.24,.054,.008).mul(illumination).mul(soot);
  const spray=stepT(197,phase);
  const dye=c.rgb.mul(n.mul(.45).add(PRU.day.mul(.46)).add(.381));
  const coat=mix(ambient.add(scatter),dye,spray);
  return vec4(coat.mul(a),a);
}
// The sheet lies in world XZ, so perspective foreshortens it like the water.
function fxIceNode(p,s,c) {
  const q=p.mul(5.4).add(s.y).toVar(), r=length(p), dust=vn(q.mul(19)).toVar();
  const field=q.add(dust.mul(.026)), cell=floor(field), frac=fract(field);
  // Distance to the two closest sites. A thin band of crushed white ice
  // forms where the plates meet. The order of both assignments is important.
  const a=float(9).toVar(), b=float(9).toVar();
  Loop(9,({i})=>{
    const off=vec2(gmod(float(i),float(3)),floor(float(i).div(3))).sub(1);
    const v=cell.add(off);
    const site=vec2(h21(v),h21(v.add(17.42))).mul(.76).add(.12);
    const delta=off.add(site).sub(frac), d=dot(delta,delta);
    b.assign(min(b,max(a,d)));
    a.assign(min(a,d));
  });
  const line=smoothstep(.006,.035,b.sub(a)).oneMinus().mul(dust.mul(.58).add(.35));
  const edge=r.add(vn(q.mul(4.3)).mul(.058));
  const frost=smoothstep(.68,1.26,edge).mul(.79).add(vn(q.mul(2.5)).mul(.44)).add(dust.mul(.29));
  const bank=min(min(p.x.sub(c.r),c.g.sub(p.x)),min(p.y.negate().sub(c.b),c.a.add(p.y)));
  const alpha=smoothstep(.91,1,edge).oneMinus().mul(smoothstep(0,.18,s.z.sub(r).add(.18))).mul(smoothstep(0,.012,bank)).mul(.84);
  const col=mix(vec3(.019,.058,.092),vec3(.21,.31,.36),frost).add(vec3(.33,.47,.49).mul(line));
  return vec4(col.mul(alpha),alpha);
}
function particlesGPU(data) {
  const g = new THREE.InstancedBufferGeometry(); g.index = SPRITE_QUAD.index; g.setAttribute('position', SPRITE_QUAD.attributes.position);
  const buf = new THREE.InstancedInterleavedBuffer(data, FX_STRIDE); buf.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('pfx', new THREE.InterleavedBufferAttribute(buf, 4, 8));
  g.setAttribute('ppos', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('pcol', new THREE.InterleavedBufferAttribute(buf, 4, 3)); g.setAttribute('psize', new THREE.InterleavedBufferAttribute(buf, 1, 7));
  g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = basicGPU({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.uH = uniform(500);
  const ps = attribute('psize', 'float'), channel = attribute('pfx','vec4');
  m.vertexNode = Fn(() => {
    const origin=attribute('ppos','vec3'), corner=attribute('position','vec3').xy;
    // Hoist the shared position. Otherwise the node builder can assign it
    // only inside the beam branch and reuse it for smoke without a value.
    const mv=modelViewMatrix.mul(vec4(origin,1)).toVar();
    const clip=vec4(0).toVar();
    If(channel.x.greaterThan(8.5),()=>{
      // Flatten the short exposure to the head's view plane. An incoming
      // drop still has physical width when there is no transverse motion.
      const tail=modelViewMatrix.mul(vec4(origin.add(channel.yzw),1));
      const drift=tail.xy.mul(mv.z.div(min(tail.z,-.038))).sub(mv.xy);
      const len=length(drift).toVar();
      const axis=select(len.greaterThan(1e-5),drift.div(max(len,1e-5)),vec2(0,1));
      const side=vec2(axis.y,axis.x.negate());
      const width=max(ps,mv.z.negate().mul(.87).div(m.uH));
      const h=corner.y.add(1).mul(.5);
      const local=side.mul(width.mul(.5).mul(corner.x))
        .add(axis.mul(h.mul(min(len,.148)).add(corner.y.mul(width).mul(.7))));
      clip.assign(cameraProjectionMatrix.mul(mv.add(vec4(local,0,0))));
    }).ElseIf(channel.x.greaterThan(5.5).and(channel.x.lessThan(6.5)), () => {
      // Project both ends before computing the perpendicular. A ribbon sweeping
      // toward the eye can have nearly zero projected length, so guard the norm.
      const tip=modelViewMatrix.mul(vec4(origin.add(channel.yzw),1));
      const delta=tip.xy.mul(mv.z).sub(mv.xy.mul(tip.z));
      const side=vec2(delta.y.negate(),delta.x).div(max(length(delta),1e-5));
      const at=mix(mv,tip,corner.y.add(1).mul(.5));
      const width=max(ps,at.z.negate().mul(1.8).div(m.uH));
      clip.assign(cameraProjectionMatrix.mul(at.add(vec4(side.mul(width).mul(corner.x).mul(.5),0,0))));
    }).ElseIf(channel.x.greaterThan(3.5).and(channel.x.lessThan(5.5)), () => {
      const wp=origin.add(vec3(corner.x,0,corner.y.negate()).mul(ps.mul(.5)));
      clip.assign(cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(wp,1))));
    }).ElseIf(channel.x.greaterThan(1.5).and(channel.x.lessThan(2.5)), () => {
      const h=corner.y.add(1).mul(.5).mul(channel.w);
      const foot=origin.add(vec3(channel.z.mul(h),h,attribute('pcol','vec4').r.mul(h)));
      const view=modelViewMatrix.mul(vec4(foot,1)).add(vec4(corner.x.mul(ps).mul(.5),0,0,0));
      clip.assign(cameraProjectionMatrix.mul(view));
    }).Else(() => {
      const px=abs(ps).mul(m.uH).div(max(mv.z.negate(),.05));
      clip.assign(spriteClip(mv,clampT(px,1,channel.x.lessThan(.5).select(float(256),GRADE_U.uRes.y.mul(1.35)))));
    });
    return clip;
  })();
  m.fragmentNode = taaReactive(Fn(() => {
    const C = varying(attribute('pcol', 'vec4')), blend = varying(ps.lessThan(0).select(float(1), float(0))), d = length(attribute('position', 'vec3').xy).mul(0.5);
    const out = vec4(0).toVar();
    const f=varying(channel), p=attribute('position','vec3').xy;
    If(f.x.greaterThan(8.5),()=>{
      const r=length(vec2(p.x.mul(p.y.mul(.52).add(1.14)),p.y));
      const density=smoothstep(.46,1,r).oneMinus().mul(p.y.mul(-.31).add(.72));
      const a=density.mul(C.a);
      const sheen=smoothstep(.12,.436,length(p.add(vec2(.244,.455)))).oneMinus();
      const tint=C.rgb.mul(r.mul(-.35).add(.94).add(PRU.day.mul(.574)))
        .add(vec3(.111,.073,.057).mul(sheen));
      out.assign(vec4(tint.mul(a),a));
    }).ElseIf(f.x.greaterThan(7.5),()=>{
      // Flat splinters rotate about two axes. Their projected area falls
      // as the edge catches the light. A few cuts have a clipped corner.
      const angle=f.y.add(f.z.mul(7.94)),turn=abs(sin(f.y.mul(3.34).add(f.z.mul(14.81))));
      const x=p.x.mul(cos(angle)).add(p.y.mul(sin(angle))).div(turn.mul(.81).add(.163));
      const y=p.y.mul(cos(angle)).sub(p.x.mul(sin(angle)));
      const sweep=sin(f.y.mul(7.71)),cut=sin(f.y.mul(2.36));
      const facet=max(abs(x.add(y.mul(sweep.mul(.281)))).add(y.mul(.312)).sub(.319),
        max(y.sub(cut.mul(.24).add(.615)),y.negate().add(x.mul(cut.mul(.727))).sub(.512)));
      const mask=smoothstep(-.045,.023,facet).oneMinus().mul(C.a);
      const bevel=smoothstep(-.097,-.032,facet);
      const flare=smoothstep(.76,.945,sin(angle.mul(3.1)));
      const spec=bevel.mul(turn.mul(.55).add(.157)).add(flare.mul(.687)).add(.189);
      out.assign(vec4(C.rgb.mul(mask).mul(spec),mask.mul(.39).add(mask.mul(bevel).mul(.513))));
    }).ElseIf(f.x.greaterThan(6.5), () => {
      const angle=f.y.add(f.z.mul(9)), q=abs(p.x.mul(cos(angle)).add(p.y.mul(sin(angle))));
      const mask=smoothstep(.73,.98,length(p).add(q.mul(1.44))).oneMinus().mul(C.a);
      out.assign(vec4(C.rgb.mul(mask),mask));
    }).ElseIf(f.x.greaterThan(5.5), () => {
      const m=abs(p.x), halo=smoothstep(0,1,m).oneMinus();
      const line=halo.mul(.36).add(smoothstep(.11,.46,m).oneMinus());
      // A ribbon from the drain has fragmented highlights and a soft
      // shutter tail. Combat tracers retain their full length and energy.
      const drop=stepT(6.125,f.x);
      const glint=sin(p.y.mul(17.3).add(f.z.mul(109))).mul(.17).add(.73);
      const shutter=smoothstep(.34,1,abs(p.y)).oneMinus().mul(glint);
      const luminance=mix(float(1),shutter,drop);
      out.assign(vec4(C.rgb.mul(C.a).mul(line).mul(luminance),0));
    }).ElseIf(f.x.greaterThan(4.5), () => { out.assign(fxIceNode(p,f,C)); })
      .ElseIf(f.x.greaterThan(3.5), () => {
        const n=vn(p.mul(16)), r=length(p).add(n.mul(.027));
        const front=smoothstep(.92,.959,r).mul(smoothstep(.961,.992,r).oneMinus());
        out.assign(vec4(C.rgb.mul(C.a).mul(front).mul(n.mul(.79).add(.23)),0));
      })
      .ElseIf(f.x.greaterThan(2.5), () => { out.assign(fxCloudNode(p,f,C,true)); })
      .ElseIf(f.x.greaterThan(1.5), () => { out.assign(fxFlameNode(p,f.y,C.a)); })
      .ElseIf(f.x.greaterThan(.5), () => { out.assign(fxCloudNode(p,f,C,false)); })
      .ElseIf(blend.greaterThan(0.5), () => { const s = smoothstep(0.5, 0.3, d).mul(C.a); out.assign(vec4(C.rgb.mul(s), s)); })
      .Else(() => { const a = smoothstep(0.5, 0, d); out.assign(vec4(C.rgb.mul(a.mul(a)).mul(C.a), 0)); });
    return out;
  })(), 8);   // TAA: sparks and blood fly too fast for the history
  m.uniforms = { uH: m.uH };   // r3.js sets it through .uniforms, like the other effect materials
  const mesh = new THREE.Mesh(g, m); mesh.userData.buf = buf; return mesh;
}
// halos round bulbs: camera-facing quads pushed toward the eye, faded with distance and fog
function haloMaterialGPU(VU) {
  const m = basicGPU({ transparent: true, depthWrite: false, ...ADD });
  const hp = attribute('hp', 'vec4'), hc = attribute('hc', 'vec4'), c = cameraViewMatrix.mul(vec4(hp.xyz, 1)), vD = varying(c.z.negate());
  m.vertexNode = cameraProjectionMatrix.mul(vec4(c.xy.add(attribute('position', 'vec3').xy.mul(hp.w)), c.z.add(hp.w.mul(hc.w)), c.w));
  m.outputNode = Fn(() => {
    const r = length(uv().sub(0.5)).mul(2), a = exp(r.mul(r).mul(-5)).mul(r.oneMinus()).mul(smoothstep(0.3, 2.5, vD));
    const col = varying(hc.x.lessThan(0).select(reference('value', 'color', VU.uLamp).mul(0.35), hc.rgb));
    return vec4(col.mul(max(a, 0)).mul(0.35).mul(reference('value', 'float', VU.uVolK)).mul(exp(fogD(vD).mul(-0.4))), 0);
  })();
  return m;
}
// shopfront glass: see-through, fresnel-bright at grazing angles, rain-beaded and grimy low down
function glassMaterialGPU() {
  const m = basicGPU({ transparent: true, depthWrite: false });
  m.outputNode = Fn(() => {
    const W = positionWorld, V = normalize(cameraPosition.sub(W)), N = normalize(normalWorldGeometry), ndv = abs(dot(N, V)), T = NQN.uTime;
    const R=NQN.uRain.mul(attribute('nqm','vec2').x.oneMinus());
    const fr = pow(ndv.oneMinus(), 5).mul(0.96).add(0.04), fc = select(abs(N.x).greaterThan(0.5), W.zy, W.xy);
    const wet=glazingFilm(fc,T,R).toVar();
    const beads=wet.x;
    const shift=select(abs(N.x).greaterThan(.5),vec3(0,wet.z,wet.y),vec3(wet.y,wet.z,0));
    const normal=normalize(N.add(shift.mul(1.36)));
    const runs = smoothstep(0.6, 0.95, vn(vec2(fc.x.mul(11), fc.y.mul(0.6).add(T.mul(0.25))))).mul(R);
    const grime = smoothstep(1.1, 0, W.y).mul(0.5).add(smoothstep(0.55, 0.8, vn(fc.mul(1.3))).mul(0.25));
    const baseSky=NQN.uFogCol.mul(1.26).add(NQN.uRimCol.mul(.15)).add(.011);
    const refl=localRadiance(W,THREE.TSL.reflect(V.negate(),normal),runs.mul(.105).add(.105),baseSky);
    const spec=clampT(wet.z.mul(3.5).add(beads.mul(.47)),0,1);
    const col=attribute('color','vec3').mul(.054).add(refl.mul(fr.mul(.71).add(.263)).mul(spec.mul(1.76).add(1)))
      .add(baseSky.mul(spec.mul(.7).add(runs.mul(.068)))).add(vec3(.077,.064,.051).mul(grime));
    const a=clampT(fr.mul(.775).add(.145).add(grime.mul(.245)).add(beads.mul(.235)).add(runs.mul(.065)),0,.91);
    // Two broken amber lines mark safety glass. They belong to the pane
    // itself, so neither line hangs in the air when the panel gives way.
    const mark=attribute('nqm','vec2').y;
    const stripes=smoothstep(.007,.014,min(abs(W.y.sub(1.104)),abs(W.y.sub(1.047)))).oneMinus();
    const slash=stepT(.27,fract(fc.x.sub(W.y.mul(.65)).mul(6.74)));
    const ink=stepT(.55,mark).mul(stepT(mark,1.45)).mul(stripes).mul(slash);
    const shard=stepT(1.5,mark),edge=stepT(2.5,mark);
    const colour=mix(col,vec3(.769,.414,.099),ink.mul(.87)).add(shard.mul(vec3(.052,.089,.104)))
      .add(edge.mul(vec3(.241,.366,.401)));
    const density=max(a,max(ink.mul(.793),shard.mul(.53).add(edge.mul(.22))));
    return vec4(fogMix(colour,length(W.sub(cameraPosition))),density);
  })();
  return m;
}

/* ---------------- post: world (MSAA) -> GTAO (Ultra) -> bow -> bloom -> grade, one RenderPipeline ----------------
   The bow is its own pass over a transparent clear; its alpha lays it over the world (the sky writes alpha 1 there). */
const GRADE_U = { uVig:uniform(.835),uTime: uniform(0), uDmg: uniform(0), uHurt:uniform(new THREE.Vector2()), uLow: uniform(0), uExpo: uniform(1), uSharp: uniform(0.3), uSat: uniform(1), uGrade: uniform(new THREE.Vector3(1, 1, 1)),
  uLift: uniform(new THREE.Vector3()), uDisplay:uniform(new THREE.Vector2(1,1)), uRes: uniform(new THREE.Vector2(1, 1)),
  uStreak: uniform(0), uStreakThr: uniform(1.8), uHal: uniform(0), uWhite: uniform(0) };   // the lens and film: anamorphic streaks, halation, highlights burning to white
// weather on the lens (r3.js updateLens): beads of water, drops running down, a damp film, frost creeping in from the edges
Object.assign(GRADE_U, { uLensDrop: uniform(0), uLensRun: uniform(0), uLensFog: uniform(0), uLensFrost: uniform(0), uLensWind:uniform(0) });
// blood on the lens after a bite or a heavy blow (game.js hitReel): how much, then the struck side of the frame and a seed
Object.assign(GRADE_U, { uGore: uniform(0), uGoreAt: uniform(new THREE.Vector3()) });
// Camera, composite and contact passes can change viewport without
// retiring their attachments. Clamp bilinear footprints to the last
// active texel so an old bright edge cannot leak in on a smaller frame.
// Half-size passes have their own rounding at odd resolutions.
const VIEW_CROP=uniform(new THREE.Vector4(1,1,1,1));
const EFFECT_CROP=uniform(new THREE.Vector4(1,1,1,1));
const cameraUV=st=>min(st,VIEW_CROP.zw).mul(VIEW_CROP.xy);
const effectUV=st=>min(st,EFFECT_CROP.zw).mul(EFFECT_CROP.xy);
const passUV=THREE.TSL.viewportUV;

function sizePostTargets(k){
  const g=GPOST,p=g.world;
  // Stay within the native allocation over the first three Auto cuts.
  // A deeper cut frees it. Fixed, Performance and Ultra always allocate
  // at the selected scale, including any supersampling and AA history.
  const reuse=SETTINGS.quality===2&&SETTINGS.res==='auto'&&k>=.76&&k<=1;
  const {W,H,outW,outH}=R3,old=p.nqExtent;
  if(old&&old.k===k&&old.reuse===reuse&&old.outW===outW&&old.outH===outH)return;
  p.nqExtent={k,reuse,outW,outH};
  const scale=reuse?1:k,fullW=reuse?outW:W,fullH=reuse?outH:H;
  const cropped=W!==fullW||H!==fullH;
  for(const pass of [p,g.vm]){
    pass.setResolutionScale(scale);
    pass.renderTarget.nqCrop=cropped;
    if(cropped)pass.setViewport(0,0,W,H);
    else{
      pass.setViewport(null);
      pass.renderTarget.viewport.set(0,0,W,H);
    }
  }
  g.pre?.setResolutionScale(k);
  g.san?.setResolutionScale(k);
  // Keep the glow pyramid at half output size between adjacent cuts.
  // Its eleven textures would otherwise still be rebuilt on every step.
  g.bloom.setResolutionScale(scale*.5);
  const half=v=>Math.max(1,Math.floor(v*.5));
  const w=half(W),h=half(H),fw=half(fullW),fh=half(fullH);
  VIEW_CROP.value.set(W/fullW,H/fullH,cropped?1-.5/W:1,cropped?1-.5/H:1);
  EFFECT_CROP.value.set(w/fw,h/fh,cropped?1-.5/w:1,cropped?1-.5/h:1);
  // RTTNode normally follows the drawing buffer. Resize before setting
  // its viewport since a later change in allocation resets that rectangle.
  const fit=(pass,ratio,width,height,viewW,viewH)=>{
    pass.setResolutionScale(scale*ratio);
    pass.renderTarget.setSize(width,height);
    pass.renderTarget.viewport.set(0,0,viewW,viewH);
  };
  fit(g.comb,1,fullW,fullH,W,H);
  if(g.contact)fit(g.contact.raw,.5,fw,fh,w,h);
  for(const band of g.streak)fit(band,.5,fw,fh,w,h);
}
const GPOST = { pipe: null, key: '', world: null, vm: null, bloom: null, ao: null, pre: null, comb: null, streak: null, taa: null, san: null };
// Temporal AA (Ultra): the world pass drops its 4x MSAA and instead draws every frame from a slightly different sub-pixel
// offset; three's TRAA (vendor/addons, patched for a reactive mask) blends each pixel with its history, found again by the
// pixel's motion. Every edge, every window grid, every wet highlight and every shader-made detail gets a few dozen samples
// instead of four, and stops crawling when you move. The bow keeps its own MSAA pass, laid over afterwards, razor sharp.
// ?aa=msaa keeps Ultra on MSAA (for comparing).
// ANGLE on some desktop GPUs stalls for over a minute on the Ultra
// velocity MRT. Use four hardware samples on WebGL2, keeping supersampling
// and GTAO. The query override deliberately retains both paths for A/B.
const AA_METHOD=new URLSearchParams(location.search).get('aa');
function temporalAA(q){
  return q>=3&&!GPOST.noTAA&&AA_METHOD!=='msaa'&&(NQ_BACKEND==='webgpu'||AA_METHOD==='taa');
}
// What each material writes into the world pass's motion and reactive targets, decided once per material at build time:
// solid surfaces write their motion; a blended one writes nothing to it (zero with zero alpha, which every blend mode in
// the game leaves untouched), so rain, glass, halos and signs keep the motion of the surface behind them. Moving things
// with no depth of their own (rain, snow, sparks: taaReactive) mark the reactive mask instead, by how bright they
// are, so TAA takes them from the current frame and they neither smear nor fade.
// Ultra temporal AA consumes only XY of its RGBA16F motion target.
// Octahedral coordinates store the geometric normal in ZW. The opaque
// fragment therefore supplies GTAO exactly the same wind, skinning,
// depth and foliage cutouts as the visible surface.
const foldOct = p => abs(p.yx).oneMinus().mul(vec2(select(p.x.lessThan(0),-1,1),select(p.y.lessThan(0),-1,1)));
const taaVelocity = Fn((_, b) => {
  if (b.material?.transparent) return vec4(0);
  if (NQ_BACKEND!=='webgpu') return vec4(velocity,0,1);
  const n=THREE.TSL.normalViewGeometry.mul(THREE.TSL.faceDirection).toVar();
  const p=n.xy.div(max(.0001,dot(abs(n),vec3(1)))).toVar();
  return vec4(velocity,select(n.z.lessThan(0),foldOct(p),p));
})();
function motionNormals(motion) {
  return THREE.TSL.sample(uv=>{
    const p=motion.sample(uv).zw.toVar();
    const z=abs(p.x).add(abs(p.y)).oneMinus().toVar();
    return vec3(select(z.lessThan(0),foldOct(p),p),z);
  });
}
// They write all three targets themselves (fragmentNode as an MRT; rain and snow never draw in the mirror or the env cube,
// and the MSAA world pass simply has no targets for the other two). Not outputNode: their vertex-stage indoor lookup
// leaks a half-declared texture into the fragment stage on that path and the pipeline fails.
function taaReactive(c, k) {
  return mrt({ output: c, velocity: vec4(0), reactive: vec4(vec3(clampT(max(dot(c.rgb, vec3(0.3, 0.59, 0.11)), c.a.mul(0.25)).mul(k), 0, 1)), 1) });
}
const aces = (x) => clampT(x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)), 0, 1);
// Reuse the world sample, before compositing the viewmodel. Only a visible hot
// source enables displacement. Performance mode skips this code at graph build.
const fxHeatUV = Fn(() => {
  const coord = passUV.toVar(), h = FX_HEAT;
  If(h.w.greaterThan(0), () => {
    const q = passUV.sub(h.xy).div(max(h.zw,vec2(.0001))), r = dot(q,q);
    If(r.lessThan(1), () => {
      const t = GRADE_U.uTime, field = q.mul(vec2(4,6)).add(vec2(t.mul(.52),t.mul(3.9)));
      const jitter = vec2(vn(field),vn(field.mul(1.39).add(12.7))).sub(.5);
      const envelope = smoothstep(.03,1,r).oneMinus().mul(smoothstep(.012,.06,h.w));
      coord.addAssign(jitter.mul(vec2(2.7,1.33)).mul(envelope).div(GRADE_U.uRes));
    });
  });
  return coord;
});
// Resolve the emitter before reducing the footprint. A lone hot pixel
// must survive downsampling at every phase. The first band uses adjacent
// Gaussian taps folded into hardware-linear reads. Each subsequent band
// starts with a low-pass signal so its integration step can grow with sigma.
function streakBand(input,spacing) {
  const initial=spacing===1;
  const scale=uniform(spacing);
  const band=Fn(()=>{
    const step=vec2(scale.div(THREE.TSL.viewportSize.x),0).toVar();
    const tap=p=>input.sample(effectUV(p)).setUpdateMatrix(false).rgb;
    const sigma=23/3,sum=tap(passUV).toVar();
    const kernel=k=>Math.exp(-.5*(k/sigma)**2);
    let norm=1;
    for(let i=initial?1:2.75;i<23;i+=initial?2:2.75){
      const a=kernel(i),b=initial?kernel(i+1):0;
      const weight=a+b, offset=step.mul(i+b/weight);
      sum.addAssign(tap(passUV.add(offset)).add(tap(passUV.sub(offset))).mul(weight));
      norm+=2*weight;
    }
    return vec4(sum.div(norm),1);
  })();
  return convertToTexture(band,null,null,{resolutionScale:.5,depthBuffer:false});
}
// Only quality changes require a new post graph. Each Look drives the same grade uniforms.
const postKey = q => q;
// Three keys each render context (and its object / shader caches) by the
// identity of the MRT layout. Own the two layouts for the renderer's
// lifetime. The much larger attachments and history still retire on swap.
const BOW_TARGETS=mrt({output}).setClearColor('output',0x000000,0);
let temporalTargets=null;
function motionTargets(){
  if(temporalTargets)return temporalTargets;
  const m = mrt({ output, velocity: taaVelocity, reactive: vec4(0) });
  m.setBlendMode('velocity',new THREE.BlendMode(THREE.MaterialBlending));
  const add=new THREE.BlendMode(THREE.CustomBlending);
  Object.assign(add,{blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor});
  m.setBlendMode('reactive',add);
  m.setClearColor('velocity',0x000000,0);
  m.setClearColor('reactive',0x000000,0);
  return temporalTargets=m;
}
// The bow and city draw in separate, cleared passes at the same size.
// Only resolved colour survives a pass. WebGL2 also resolves depth before
// switching framebuffer. WebGPU retains two independent depth textures
// for contact shadows. Let the two passes share the temporary 4x storage.
// Resizing either target retires the old pair one owner at a time.
function shareCameraSamples(world,vm){
  const a=world.renderTarget,b=vm.renderTarget;
  if(a.samples!==4||b.samples!==4)return;
  let pool;
  const claim=(owner,width,height,samples,format,usage)=>{
    if(!pool||!pool.users||pool.width!==width||pool.height!==height||
       pool.owner!==owner||pool.samples!==samples||pool.format!==format||pool.usage!==usage)
      pool={owner,width,height,samples,format,usage,users:0};
    pool.users++;
    return pool;
  };
  a.storeMultisampledColorBuffer=b.storeMultisampledColorBuffer=false;
  a.nqSamples=b.nqSamples=claim;
}

function buildPostGPU(q) {
  // A resolve leaves the previous MSAA source in WebGL's separate read cache.
  // Release it before retiring those targets or the next copy restores a dead FBO.
  if (GPOST.pipe && renderer.backend.gl) {
    const {gl,state}=renderer.backend;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  }
  GPOST.contact?.raw.dispose(); GPOST.shaft?.light.dispose(); GPOST.meter?.dispose(); GPOST.denoise?.dispose();
  if (GPOST.pipe) { GPOST.pipe.dispose(); for (const k of ['world', 'vm', 'bloom', 'ao', 'pre', 'comb', 'taa', 'san']) if (GPOST[k]) GPOST[k].dispose(); if (GPOST.streak) for (const n of GPOST.streak) n.dispose(); }
  const useTAA = temporalAA(q);   // (GPOST.noTAA + GPOST.key = -1 swaps at runtime, for A/B)
  const world = pass(scene, camera, { samples: useTAA || q === 1 ? 0 : 4 }), vmP = pass(scene, vmCamera, { samples: 4 });
  world.name = 'world'; vmP.name = 'bow';
  shareCameraSamples(world,vmP);
  if (useTAA) {
    world.setMRT(motionTargets());
    world.getTexture('reactive').type = THREE.UnsignedByteType;
  }
  vmP.setMRT(BOW_TARGETS);   // transparent wherever the bow isn't, whoever triggers the pass
  const worldColour = world.getTextureNode('output');
  let col = q > 1 && !useTAA ? worldColour.sample(cameraUV(fxHeatUV())).rgb : worldColour.rgb;
  let aoN = null, pre = null, aoFilter = null;
  if (q >= 3) {   // Ultra: real-time GTAO for contact shadows at feet, corners, under cars and between bodies
    let pd,pn;
    if(useTAA&&NQ_BACKEND==='webgpu'){
      pd=world.getTextureNode('depth');
      // Interpolating across the fold can point an edge normal into
      // the opposite hemisphere. Match the point-sampled depth. TRAA
      // already reads exact texels from the XY channels.
      const motion=world.getTexture('velocity');
      motion.minFilter=motion.magFilter=THREE.NearestFilter;
      pn=motionNormals(world.getTextureNode('velocity'));
    }else if(NQ_BACKEND==='webgl2'&&!useTAA){
      // The MSAA resolve on WebGL2 already supplies scene depth for
      // atmospheric scattering. Reconstruct once per pixel and share
      // that normal between ambient occlusion and its denoiser.
      pd=world.getTextureNode('depth');
      const v=THREE.TSL.getNormalFromDepth(screenUV,pd.value,SHAFT.inverse);
      pre=convertToTexture(vec4(v.mul(.5).add(.5),1),null,null,{depthBuffer:false});
      pre.name='Surface from depth';
      pre.renderTarget.texture.type=THREE.UnsignedByteType;
      pn=THREE.TSL.sample(uv=>pre.sample(uv).rgb.mul(2).sub(1));
    }else{
      // Antialiasing overrides without a matching depth or motion path.
      pre=pass(scene,camera);pre.name='aoPrepass';pre.transparent=false;
      const nm=new THREE.NodeMaterial();
      nm.fragmentNode=vec4(normalView,1);nm.side=THREE.DoubleSide;pre.overrideMaterial=nm;
      pd=pre.getTextureNode('depth');pn=pre.getTextureNode('output');
    }
    aoN = ao(pd, pn, camera);
    aoN.sceneSize=GRADE_U.uRes.value;
    aoN.radius.value = 1.1; aoN.distanceExponent.value = 1.4; aoN.thickness.value = 1.2; aoN.scale.value = 1.1; aoN.samples.value = 16; aoN.distanceFallOff.value = 1;
    const aoT = aoFilter = denoise(aoN.getTextureNode(), pd, pn, camera);
    aoT.lumaPhi.value = 10; aoT.depthPhi.value = 2; aoT.normalPhi.value = 3; aoT.radius.value = 6;
    // The world colour already includes air between the surface and
    // camera. Contact shadows belong on the surface contribution.
    const dist=sceneViewDepth(pd,screenUV);
    const opacity=dist.mul(NQN.uFogDen).negate().exp().oneMinus();
    const air=NQN.uFogCol.mul(opacity);
    col=col.sub(max(col.sub(air),vec3(0)).mul(aoT.r.oneMinus().mul(.85)));
  }
  const contact=q===2 ? contactShadow(world) : null;
  if(contact){
    // Let light sources remain bright in an otherwise occluded corner.
    const hot=smoothstep(.65,1.8,max(col.r,max(col.g,col.b)));
    col=col.mul(mix(contact.factor,1,hot));
  }
  let taaN = null, san = null;
  if (useTAA) {   // the history must never take in a NaN or Inf pixel (it would stay forever), nor a sun-hot glint
    const lit = col;   // (the Fn runs at build time, when col is already the TAA output: take it now)
    san = convertToTexture(Fn(() => {
      const c = lit.toVar(), ok = c.r.greaterThanEqual(0).and(c.r.lessThan(6e4)).and(c.g.greaterThanEqual(0)).and(c.g.lessThan(6e4)).and(c.b.greaterThanEqual(0)).and(c.b.lessThan(6e4));
      const v = select(ok, c, vec3(0)), m = max(max(v.r, v.g), v.b);
      return vec4(v.mul(min(float(1), float(24).div(max(m, 1e-4)))), 1);
    })());
    san.renderTarget.depthBuffer=false;
    san.name = 'taaInput';
    taaN = traa(san, world.getTextureNode('depth'), world.getTextureNode('velocity'), camera);
    taaN.reactiveNode = world.getTextureNode('reactive');
    taaN.sceneSize=GRADE_U.uRes.value;
    col = taaN.getTextureNode().sample(fxHeatUV()).rgb;
  }
  const shaft=q>=2 ? buildShafts(world,q) : null;
  if(shaft)col=col.add(shaft.composite);
  const meter=makeMeter(world,shaft);
  const vm = vmP.getTextureNode('output').sample(cameraUV(passUV));
  // Shoulder rolloff for the close-up composite. Retain the hue of the LEDs.
  const peak = max(vm.r,max(vm.g,vm.b));
  const coverage=clampT(vm.a,0,1);
  const occlusion=q>1?gloveShadow(vmP,coverage):float(1);
  // MSAA has already premultiplied the gear against transparent black.
  // Multiplying it by coverage twice darkens the cable and shaft edges.
  const gear = vm.rgb.mul(occlusion).div(max(peak.sub(.12),0).mul(.85).add(1));
  col = col.mul(coverage.oneMinus()).add(gear);
  // Reject invalid samples before filtering. Roll high peaks smoothly toward 6 in
  // linear light, with one gain for all channels so a glint keeps its hue.
  const comb = convertToTexture(Fn(() => {
    const c = col.toVar(), ok = c.r.greaterThanEqual(0).and(c.r.lessThan(6e4)).and(c.g.greaterThanEqual(0)).and(c.g.lessThan(6e4)).and(c.b.greaterThanEqual(0)).and(c.b.lessThan(6e4));
    const v = select(ok, c, vec3(0)), m = max(max(v.r, v.g), v.b);
    const excess = max(m.sub(1.25), 0);
    const level = min(m, 1.25).add(excess.mul(4.75).div(excess.add(4.75)));
    return vec4(v.mul(level.div(max(m, 1e-5))), 1);
  })());
  comb.renderTarget.depthBuffer=false;
  comb.name = 'composite';
  const bl = bloom(comb.sample(cameraUV(screenUV)), 0.6, 0.55, 1.0);
  const blT = bl.getTextureNode();
  const S = (u) => comb.sample(cameraUV(u)).rgb.add(blT.sample(u).rgb);
  const U = GRADE_U;
  // Apply the threshold to all four HDR samples before pooling so that
  // narrow tubes give the same response as the original full-size pass.
  const sSrc=Fn(()=>{
    const step=vec2(.5).div(U.uRes);
    const hot=(x,y)=>{
      const c=comb.sample(cameraUV(passUV.add(step.mul(vec2(x,y))))).rgb.toVar();
      return c.mul(smoothstep(U.uStreakThr,U.uStreakThr.mul(4),max(c.r,max(c.g,c.b))));
    };
    return vec4(hot(-1,-1).add(hot(1,-1)).add(hot(-1,1)).add(hot(1,1)).mul(.25),1);
  })();
  const hotStreak=convertToTexture(sSrc,null,null,{resolutionScale:.5,depthBuffer:false});
  const st1T=streakBand(hotStreak,1), st2T=streakBand(st1T,4), stT=streakBand(st2T,16);
  const grade = Fn(() => {
    // Damage, rain and the always-on edge falloff all use radius².
    // Emit it outside all three branches, including a clear, dry lens.
    const u0=screenUV,cc=u0.sub(.5).toVar(),r2=dot(cc,cc).toVar();
    // Water on the lens. Beads land, sit and slowly evaporate; in steady rain some grow heavy and run down the glass, leaving
    // a trail of tiny beads. Each drop is a little lens: it shows the scene behind it upside down and shrunk, dark at the rim
    // with a glint on top. In snow, frost grows in from the frame's edges and flakes melt into small beads. Worked out in
    // screen units one frame tall (p), so drops keep their shape at any aspect; none of it runs when the lens is dry.
    const lOff = vec2(0).toVar(), lM = float(0).toVar(), lSh = float(0).toVar(), lFr = float(0).toVar(), lClr = float(0).toVar(), lGore = float(0).toVar();
    If(U.uLensDrop.add(U.uLensFrost).add(U.uGore).greaterThan(0.002), () => {
      const asp = OPTICS.lens.y.div(OPTICS.lens.z).sqrt(), p = vec2(u0.x.mul(asp), u0.y).toVar(), T = U.uTime;
      const ctr = smoothstep(.008,.12,r2);
      const drop = (d,r,mask) => {
        // Blend overlapping slopes. A raised contact line bends the image
        // mostly at the edges, leaving a soft, transparent centre.
        const m=mask.mul(ctr);
        If(m.greaterThan(.001),()=>{
          const n=d.div(max(r,.0001)), ln=length(n);
          const wt=m.div(lM.add(m).max(.001)), bend=smoothstep(.16,.94,ln).mul(-.68).sub(.26);
          lOff.assign(mix(lOff,d.mul(bend).mul(m),wt));
          const edge=smoothstep(.58,.93,ln).mul(n.y.mul(.09).sub(.041));
          const glint=smoothstep(.35,0,length(n.sub(vec2(-.19,-.67)).mul(vec2(.65,1.65)))).mul(.19);
          lSh.assign(mix(lSh,edge.add(glint).mul(m),wt));
          lM.assign(lM.add(m.mul(lM.oneMinus())));
        });
      };
      for (const [sc, k] of [[13, .88], [29, 1.1]]) {
        const q = p.mul(sc).add(sc * 0.37), id = floor(q), f = fract(q).sub(0.5);
        const h1 = h21(id), h2 = h21(id.add(3.7)), h3 = h21(id.add(7.3)), h4 = h21(id.add(11.1));
        const ph = fract(T.mul(mix(0.03, 0.09, h4)).add(h2.mul(7.1)));
        const pres = smoothstep(h3, h3.add(0.12), U.uLensDrop.mul(0.42 * k).mul(ctr));
        const r = mix(.067,.184,h4).mul(smoothstep(0,.06,ph)).mul(smoothstep(1,.56,ph)).mul(pres);
        const fall=smoothstep(.22,.94,ph).mul(h4).mul(.14);
        const qd=f.sub(vec2(h1,h2).sub(.5).mul(.49)).sub(vec2(fall.mul(U.uLensWind).mul(.27),fall));
        const taper=clampT(qd.y.mul(-1.85).add(1),.83,1.42);
        const d=vec2(qd.x.add(qd.y.mul(h3.sub(.5)).mul(.37)).mul(taper),qd.y.mul(mix(.73,1.21,h1)));
        const aa = fwidth(q.x).mul(1.5);
        drop(d.div(sc), r.div(sc), smoothstep(r.add(aa), r.mul(0.7), length(d)).mul(stepT(0.02, r)));
      }
      If(U.uLensRun.greaterThan(0.01), () => {   // runners: one lane every ~0.14 of the frame height, a drop sliding down now and then
        const cs = 7, lane = floor(p.x.mul(cs)), hc = h21(vec2(lane, 3.1)), on = stepT(hc, U.uLensRun.mul(0.45));
        const ph = fract(T.mul(mix(0.07, 0.16, h21(vec2(lane, 8.3)))).add(hc.mul(9.7)));
        const y0 = ph.mul(1.5).sub(0.25), wob = (y) => sin(y.mul(23).add(hc.mul(9))).mul(0.006).add(sin(y.mul(7).add(hc.mul(3))).mul(0.014));
        const drift=y=>wob(y).add(y.sub(.5).mul(U.uLensWind).mul(.042));
        const dx = p.x.sub(lane.add(0.5).div(cs)).sub(drift(p.y)), r = mix(.005,.011,hc).mul(on);
        const dy=p.y.sub(y0),d=vec2(dx.mul(clampT(dy.mul(-37).add(1),.84,2)),dy.mul(.56));
        drop(d, r, smoothstep(r.add(0.002), r.mul(0.8), length(d)).mul(stepT(0.001, r)));
        const tt = y0.sub(p.y).div(0.32), inT = stepT(0, tt).mul(stepT(tt, 1)).mul(on);   // the trail it leaves above it
        const ty = floor(p.y.mul(45)), tyc = ty.add(0.5).div(45), hb = h21(vec2(lane, ty));
        const rt = float(0.0055).mul(tt.oneMinus()).mul(stepT(0.45, hb)).mul(inT);
        const dt = vec2(p.x.sub(lane.add(0.5).div(cs)).sub(drift(tyc)), p.y.sub(tyc));
        drop(dt, rt, smoothstep(rt.add(0.0015), rt.mul(0.75), length(dt)).mul(stepT(0.0005, rt)));
        lClr.assign(smoothstep(0.012, 0.004, abs(dx)).mul(inT).mul(tt.oneMinus()));   // the run wipes the damp film behind it
      });
      If(U.uLensFrost.greaterThan(0.005), () => {   // frost: feathery crystals growing in from the edges, heaviest in the corners
        const k = sqrt(u0.x.mul(u0.x.oneMinus()).mul(4).mul(u0.y.mul(u0.y.oneMinus()).mul(4)));   // 0 at the frame's edge, 1 in the middle: deepest in the corners
        const cr = vn(p.mul(3.1)).mul(0.5).add(vn(p.mul(9.3)).mul(0.3)).add(vn(p.mul(27)).mul(0.2));
        const field = k.add(cr.sub(0.5).mul(0.3)), fr = U.uLensFrost, edge = fr.mul(0.42);
        lFr.assign(smoothstep(edge, edge.sub(0.07), field).mul(min(fr.mul(3), float(1))));
        lOff.addAssign(vec2(vn(p.mul(30)), vn(p.mul(30).add(5.3))).sub(0.5).mul(0.003).mul(lFr));
      });
      If(U.uGore.greaterThan(.004), () => {   // blood from a bite or a heavy hand: beads on the struck side of the glass, the same optics as the rain
        // Each bead bends the street behind it like a water drop and passes only red. The big ones sag and keep a denser
        // rim where they have started to dry. They thin out towards the aim point and shrink away one by one.
        const lean=smoothstep(-.52,.4,dot(cc,U.uGoreAt.xy)).mul(.8).add(.2);
        const cover=U.uGore.mul(lean).mul(smoothstep(.16,.52,sqrt(r2)).mul(.88).add(.12));
        for (const [sc, size, key, share] of [[4.7, .27, 3.1, 1], [9.9, .24, 7.7, .8], [23, .17, 1.3, .42]]) {
          const q=p.mul(sc).add(U.uGoreAt.z.mul(key)), id=floor(q), f=fract(q).sub(.5);
          const h1=h21(id.add(key)), h2=h21(id.add(11.7)), h3=h21(id.add(47.3));
          const r=clampT(cover.mul(share).sub(h1).mul(1.6),0,1).mul(size).mul(mix(.55,1,h2));
          const qd=f.sub(vec2(h2,h3).sub(.5).mul(.44));
          // An uneven outline, pulled a little long by its own weight.
          const lobe=vn(q.mul(2.9).add(key)).sub(.5).mul(.46).add(1);
          const d=vec2(qd.x.add(qd.y.mul(h1.sub(.5)).mul(.3)),qd.y.mul(mix(.66,1,h3))).mul(lobe);
          const aa=fwidth(q.x).mul(1.5), ln=length(d).div(max(r,.0001));
          const m=smoothstep(r.add(aa),r.mul(.72),length(d)).mul(stepT(.02,r));
          drop(d.div(sc),r.div(sc),m);
          lGore.assign(max(lGore,m.mul(ctr).mul(smoothstep(.25,.95,ln).mul(.3).add(.7))));
        }
      });
      lOff.assign(vec2(lOff.x.div(asp), lOff.y));
    });
    const lens = OPTICS.lens, radius=dot(cc.mul(cc),lens.yz).toVar();
    const u = lensUV(u0.add(lOff)).toVar();
    // Keep the projected position fixed. Five bilinear reads give the
    // interpolated centre and the second difference on each axis. A
    // separable cubic adds half a second difference times f*(1-f).
    // Correct the loss of detail where the lens lands between pixels.
    const px=vec2(1).div(U.uRes).toVar(), phase=fract(u.mul(U.uRes).sub(.5)).toVar();
    const image=pt=>comb.sample(cameraUV(pt)).rgb.toVar();
    const c=image(u);
    {
      const y=rgb=>dot(rgb,vec3(.2126,.7152,.0722)).toVar();
      const dx=vec2(px.x,0),dy=vec2(0,px.y);
      const a=y(c),n=y(image(u.add(dy))),s=y(image(u.sub(dy))),
        e=y(image(u.add(dx))),w=y(image(u.sub(dx)));
      const lo=min(a,min(min(n,s),min(e,w))).toVar();
      const hi=max(a,max(max(n,s),max(e,w))).toVar();
      const range=hi.sub(lo).toVar(),edge=range.div(hi.add(.006));
      const bend=vec2(a.sub(e).add(a.sub(w)),a.sub(n).add(a.sub(s))).toVar();
      const weights=phase.mul(phase.oneMinus()).mul(1.87).add(0.18);
      const detail=dot(bend,weights);
      // Protect isolated peaks and valleys. Preserve the local RGB
      // ratio before bloom, so a fine coloured edge stays neutral.
      const level=a.sub(lo).div(range.add(.000075)).toVar();
      const response=level.mul(level.oneMinus()).mul(1.84).add(0.54);
      const gain=U.uSharp.mul(response).mul(smoothstep(.00035,.004,a))
        .mul(smoothstep(.38,1,edge).mul(-0.23).add(1));
      const bound=min(range.mul(0.24),a.mul(0.34)).toVar();
      const delta=clampT(detail.mul(gain),bound.negate(),bound);
      c.mulAssign(delta.div(max(.0002,a)).add(1));
    }
    const glow=blT.sample(u).rgb.toVar();
    c.assign(max(c,vec3(0)).add(glow));
    If(lM.add(lFr).add(U.uLensFog).greaterThan(0.002), () => {
      // Scatter the lamp image in the thin water film. Only ice needs
      // a diffuse disc. Rain formerly cost 16 reads across the screen.
      const film=U.uLensFog.mul(lM.oneMinus()).mul(lClr.oneMinus()).mul(smoothstep(.02,.42,radius));
      c.addAssign(glow.mul(film.mul(4)));
      If(lFr.greaterThan(.002), () => {
        const o = vec2(1).div(U.uRes).mul(mix(2.5, 5, lFr)), bl = vec3(0).toVar();
        for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39, rr = k % 2 ? 1 : 1.9; bl.addAssign(S(u.add(o.mul(vec2(Math.cos(a) * rr, Math.sin(a) * rr))))); }   // a soft disc, not a doubled image
        bl.mulAssign(0.125);
        c.assign(mix(c, bl, lFr.mul(.85)));
        {   // frost: pale ice that catches the light behind it, feathered with crystal ridges
          const asp = OPTICS.lens.y.div(OPTICS.lens.z).sqrt(), p = vec2(u0.x.mul(asp), u0.y);
          const facet = (q) => {   // ice crystals: cellular facets, each catching the light its own way, bright along the seams
            const qi = floor(q).toVar(), qf = fract(q).toVar(), F1 = float(9).toVar(), F2 = float(9).toVar(), id = qi.toVar();
            for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
              const o = vec2(i, j), lo = qi.add(o), dd = length(o.add(vec2(h21(lo), h21(lo.add(5.3)))).sub(qf)).toVar();
              If(dd.lessThan(F1), () => { F2.assign(F1); F1.assign(dd); id.assign(lo); }).ElseIf(dd.lessThan(F2), () => { F2.assign(dd); });
            }
            return h21(id.mul(1.7)).mul(0.5).add(smoothstep(0.07, 0, F2.sub(F1)).mul(0.7));
          };
          const fea = facet(p.mul(26)).mul(0.6).add(facet(p.mul(71).add(3.3)).mul(0.4)).mul(smoothstep(0, 0.6, lFr));
          const lum = dot(bl, vec3(0.3, 0.59, 0.11));
          const ice = bl.mul(0.62).add(vec3(0.62, 0.7, 0.8).mul(lum.mul(0.55).add(0.05))).add(vec3(0.75, 0.82, 0.92).mul(fea).mul(lum.mul(0.5).add(0.025)));
          c.assign(mix(c, ice, lFr.mul(0.85)));
        }
      });
      c.mulAssign(lSh.add(1));
    });
    // Light through a film of blood: red passes, green and blue are absorbed.
    If(lGore.greaterThan(.002), () => { c.mulAssign(mix(vec3(1), vec3(.5, .034, .03), lGore)); });
    {   // the lens: streaks (a long faint tail over a short bright core, cooled the way anamorphic coatings tint them) and film
      // halation, the red-orange fringe light scatters into round bright things off the film base
      // a short bright core and a tail that fades out well before the frame edge: every lamp head used to draw a line across the whole screen
      const sk = st1T.sample(effectUV(u)).rgb.mul(1.5).add(st2T.sample(effectUV(u)).rgb).add(stT.sample(effectUV(u)).rgb.mul(0.45)), sl = dot(sk, vec3(0.3, 0.59, 0.11));
      c.addAssign(mix(sk, vec3(sl).mul(vec3(0.55, 0.8, 1.3)), 0.45).mul(U.uStreak));
      c.addAssign(glow.mul(vec3(1.0, 0.38, 0.16)).mul(U.uHal));
    }
    // Gradual falloff from the entrance pupil occurs *before* exposure.
    // A specular glint remains white even near the edge of the sensor.
    const edgeEV=radius.mul(lens.w).mul(.36);
    c.mulAssign(U.uExpo.mul(meter.gain).div(edgeEV.add(1).pow(2)));
    {   // highlights burn toward white the way film and the eye see a hot neon tube: the colour stays in the glow round it
      const mc = max(max(c.r, c.g), c.b);
      c.assign(mix(c, vec3(mc).mul(0.92).add(c.mul(0.08)), smoothstep(1.4, 9, mc).mul(U.uWhite)));
    }
    const lum = dot(c, vec3(0.3, 0.59, 0.11));
    c.assign(mix(c, vec3(lum).mul(vec3(1.1, 0.9, 0.9)), U.uLow.mul(0.55)));
    // A soft toe keeps penumbrae legible. The luminance shoulder preserves
    // saturated light sources, easing only their brightest cores toward white.
    const high=max(c.r,max(c.g,c.b)).toVar();
    const toe=c.mul(.92).add(sqrt(max(c,vec3(0))).mul(PRU.day.mul(.039).add(.019)));
    const hue=toe.div(max(.0001,high)).mul(aces(high));
    c.assign(mix(aces(toe),hue,smoothstep(.21,2.6,high).mul(.42)));
    c.mulAssign(U.uGrade);
    const grey=dot(c,vec3(.25,.66,.09)).toVar();
    // A separate low-light response for each Look keeps the dark of the
    // subway neutral, while lamps and late daylight still have colour.
    const sensor=OPTICS.sensor;
    const tint=smoothstep(.008,.095,grey).mul(.09).add(.91);
    const white=smoothstep(.48,1.02,grey).mul(sensor.y);
    c.assign(mix(vec3(grey),c,U.uSat.mul(tint).mul(white.oneMinus())));
    c.mulAssign(float(1).add(smoothstep(.009,.56,grey).sub(.34).mul(sensor.x)));
    c.addAssign(U.uLift.mul(c.oneMinus()));
    c.assign(pow(clampT(c,0,1),vec3(1/2.2)));
    const vig=smoothstep(.34,1.11,radius);
    c.mulAssign(mix(1,U.uVig,vig));
    const black=smoothstep(.18,.008,grey).mul(sensor.z);
    c.assign(max(c.sub(black),vec3(0)));
    const edge = smoothstep(0.25, 0.75, sqrt(r2).mul(1.4));
    // A short compression of green and blue on the struck edge.
    // Keep the figure and lettering registered during the return shot.
    const side=smoothstep(-.31,.435,dot(cc,U.uHurt)).mul(.756).add(.244);
    const hit=smoothstep(.268,.568,sqrt(r2)).mul(side).mul(U.uDmg);
    c.addAssign(vec3(.49,.018,.062).sub(c.mul(vec3(.31,.7,.657))).mul(hit));
    c.assign(mix(c, vec3(0.5, 0, 0.05), edge.mul(U.uLow).mul(sin(U.uTime.mul(6)).mul(0.2).add(0.25))));
    {   // Sensor noise stays with the image plane through pan, tilt and refraction.
      const gp=floor(u0.mul(U.uDisplay)).add(fract(U.uTime).mul(137)), gl=dot(c,vec3(.2126,.7152,.0722));
      const readNoise=h21(gp).add(h21(gp.add(vec2(17.31,5.73)))).sub(1);
      c.addAssign(readNoise.mul(gl.mul(gl.oneMinus()).mul(.88).add(.29)).mul(sensor.w));
    }
    return vec4(c, 1);
  });
  const pipe = new THREE.RenderPipeline(renderer, grade());
  pipe.outputColorTransform = false;   // the grade does its own tone curve + gamma
  Object.assign(GPOST, { pipe, world, meter, shaft, contact, vm: vmP, bloom: bl, ao: aoN, denoise:aoFilter, pre, comb, streak: [hotStreak, st1T, st2T, stT], key: postKey(q), taa: taaN, san });
}

/* ---------------- GPU timing per pass (?prof=1): WebGPU timestamp queries, one per render call ----------------
   A custom inspector names each render by what it draws; after the queries resolve, their times are summed by name. */
const GPU_PROF = { names: new Map(), acc: {}, shadowCams: new Set(), busy: false, ok: false, tag: null };   // tag: r3.js names whole jobs (env capture, mirror)
class GPUProfInspector extends THREE.InspectorBase {
  beginRender(uid, scn, cam, rt) {
    let n;
    if (GPU_PROF.shadowCams.has(cam)) n = 'shadows'; else if (GPU_PROF.tag) n = GPU_PROF.tag; else if (cam === camera) n = GPOST.pre && rt === GPOST.pre.renderTarget ? 'ao prepass' : 'world'; else if (cam === vmCamera) n = 'bow';
    else { const s = (scn && scn.name) || ''; n = /Bloom/.test(s) ? 'bloom' : /AO|Denoise/.test(s) ? 'gtao' : /Render Pipeline/.test(s) ? 'grade' : 'post'; }
    GPU_PROF.names.set(uid, n);
  }
}
function gpuProfPoll() {
  if (!renderer.backend.trackTimestamp || GPU_PROF.busy) return;
  GPU_PROF.busy = true;
  renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER).then(() => {
    const pool = renderer.backend.timestampQueryPool.render; if (!pool) return;
    const frames = {};   // per-frame sums by pass name, then averaged over the frames resolved
    for (const [uid, ms] of pool.timestamps) {
      const n = GPU_PROF.names.get(uid) || 'post', f = uid.slice(uid.lastIndexOf(':f') + 2);
      const fr = frames[f] || (frames[f] = {}); fr[n] = (fr[n] || 0) + ms; GPU_PROF.names.delete(uid);
    }
    for (const fr of Object.values(frames)) for (const n in fr) { const a = GPU_PROF.acc[n] || (GPU_PROF.acc[n] = { s: 0, n: 0 }); a.s += fr[n]; a.n++; }
    if (GPU_PROF.names.size > 4096) GPU_PROF.names.clear();
    GPU_PROF.ok = true;
  }).catch(() => { }).finally(() => { GPU_PROF.busy = false; });
}
