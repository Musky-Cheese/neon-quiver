/* ============================================================
   Clustered lighting (WebGPU): every point light in reach, not just the nearest sixteen
   Forward+ clustered shading after three r186's ClusteredLightsNode (examples/jsm/tsl/lighting), changed for this game:
   - the cluster grid is a fixed 40 x 22 x 36 in screen fractions, not pixel tiles, so one grid serves every target the
     scene draws into (the MSAA world pass, the bow, the puddle mirror, the 128 px env cube faces) and the material shaders
     never change when the target size does (a pixel grid rebuilt its shader on every size change: a compile per pass);
   - 36 slices concentrate depth precision on the lit streets. The first extends to the eye and the last to the far plane;
   - each cluster lists its nearest lights first, so a crowded far cluster drops distant lights, never close ones;
   - a light with userData.src (the neon, r3.js buildNeonLights) is a small glowing body of that radius, lit with
     1 / (d^2 + src^2): bright along the wall it hangs on, without the hot point a bare 1 / d^2 burns into the bricks.
     The ordinary point lights all use unit decay. Lamps and shadows keep their own three.js path.
   Lights with intensity 0 are skipped, so a pool can be parked by zeroing it, without changing the scene's light list
   (which would rebuild every material). Shadow-casting lights stay on three's own path.
   ============================================================ */
const CL = { NX: 40, NY: 22, NZ: 36, PER: 96, MAX: 1024, ZN: 2.1, ZF: 120 };
// Keep the 96 entries in light order. Two lights per group shorten the
// fragment program without changing the grid size or the compute budget.
CL.CHUNKS = CL.PER / 2;
const _clV = new THREE.Vector3(), _clSize = new THREE.Vector2();
// A stable radix sort on the same Float32 depths used for the grid.
// Positive view Z comes first, in descending order. Behind the sign
// bit, negative depths already sort from nearest to farthest.
function clusterOrder(node,n){
  const words=node._bits,keys=node._keys,order=node._order,counts=node._counts,aux=node._aux;
  for(let i=0;i<n;i++){
    const b=words[i]===0x80000000?0:words[i]; // tie both signs of zero
    keys[i]=b&0x80000000?b:b^0x7fffffff;
  }
  for(let pass=0;pass<4;pass++){
    const inOrder=pass%2?aux:order,output=pass%2?order:aux,shift=pass*8;
    counts.fill(0);
    for(let i=0;i<n;i++)counts[(keys[i]>>>shift)&255]++;
    for(let i=0,k=0;i<256;i++){
      const step=counts[i];counts[i]=k;k+=step;
    }
    for(let i=0;i<n;i++){
      const id=inOrder[i];
      output[counts[(keys[id]>>>shift)&255]++]=id;
    }
  }
}
class NQClusterNode extends THREE.LightsNode {
  static get type() { return 'NQClusterNode'; }
  constructor() {
    super();
    this.materialLights = []; this.clusteredLights = [];
    const T = THREE.TSL;
    const data = new Float32Array(CL.MAX * 4 * 2);
    this._lightsTexture = new THREE.DataTexture(data, CL.MAX, 2, THREE.RGBAFormat, THREE.FloatType);
    this._zData = new Float32Array(CL.NZ * 4);
    this._zTexture = new THREE.DataTexture(this._zData, CL.NZ, 1, THREE.RGBAFormat, THREE.FloatType);
    this._positions = new Float32Array(CL.MAX*3);
    this._start = new Float64Array(CL.MAX);
    this._end = new Float64Array(CL.MAX);
    this._edge = new Float64Array(CL.NZ);
    for(let z=0;z<CL.NZ;z++)this._edge[z]=this._sliceNear(z);
    this._viewZ = new Float32Array(CL.MAX); this._order = []; this._active = [];
    this._bits=new Uint32Array(this._viewZ.buffer);
    this._keys=new Uint32Array(CL.MAX);this._aux=new Uint16Array(CL.MAX);
    this._counts=new Uint16Array(256);
    this._count = T.uniform(0, 'int');
    const G = (n, v, t) => T.uniform(v, t).setName(n).setGroup(T.renderGroup);
    this._zn = G('clZn', CL.ZN); this._zf = G('clZf', CL.ZF); this._far = G('clFar', 1000);
    this._proj = G('clProj', new THREE.Matrix4(), 'mat4');
    this._target = G('clTarget', new THREE.Vector2(1, 1));
    this._build();
    this.updateBeforeType = THREE.NodeUpdateType.RENDER;
  }
  customCacheKey() { return this._compute.getCacheKey() + super.customCacheKey(); }
  // the depth slice a view distance falls in (the same formula on the CPU and in both shaders)
  _sliceNear(z) { return z === 0 ? 0 : CL.ZN * Math.pow(CL.ZF / CL.ZN, z / CL.NZ); }
  _sliceFar(z, far) { return z === CL.NZ - 1 ? far : CL.ZN * Math.pow(CL.ZF / CL.ZN, (z + 1) / CL.NZ); }
  updateLightsTexture(camera) {
    const data = this._lightsTexture.image.data, line = CL.MAX * 4, act = this._active; act.length = 0;
    for (const l of this.clusteredLights) if (l.intensity > 0 && l.visible && act.length < CL.MAX) act.push(l);
    const n = act.length, vz = this._viewZ, ord = this._order; ord.length = n;
    this._count.value = n;
    // Transform once per emitter and view. The grid builder and fragment
    // shader can both read the same camera-space positions directly.
    const xyz=this._positions,first=this._start,last=this._end,far=camera.far;
    for (let i=0;i<n;i++) {
      _clV.setFromMatrixPosition(act[i].matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      _clV.toArray(xyz,3*i); vz[i]=_clV.z; ord[i]=i;
    }
    if(n>160)clusterOrder(this,n);
    else ord.sort((a, b) => vz[b] - vz[a]);   // nearest first (view z is negative in front)
    for (let i = 0; i < n; i++) {
      const l = act[ord[i]], o = i * 4, k = l.intensity, s = l.userData.src;
      const j=ord[i]*3;
      const d=-vz[ord[i]],radius=l.distance||far;
      first[i]=d-radius;last[i]=d+radius;
      data[o]=xyz[j];data[o+1]=xyz[j+1];data[o+2]=xyz[j+2];data[o+3]=l.distance;
      data[line + o] = l.color.r * k; data[line + o + 1] = l.color.g * k; data[line + o + 2] = l.color.b * k; data[line + o + 3] = s ? -s : l.decay;
    }
    this._lightsTexture.needsUpdate = true;
    // Find the first and last overlapping light in each depth slice.
    // Sweep toward the far plane, retiring a prefix only when it cannot
    // reach any later slice. Do the symmetric pass for the suffix. A
    // large radius may reach across a gap in centre order.
    const zr=this._zData,edge=this._edge;
    let lo=0,hi=n-1,prev=Infinity;
    for(let z=0;z<CL.NZ;z++){
      const a=edge[z],b=z===CL.NZ-1?far:edge[z+1];
      while(lo<n&&last[lo]<a)lo++;
      let i=lo;
      while(i<n&&(first[i]>b||last[i]<a))i++;
      zr[z*4]=i;
    }
    for(let z=CL.NZ-1;z>=0;z--){
      const a=edge[z],b=z===CL.NZ-1?far:edge[z+1];
      // Short-range cameras may clip before the last fixed slice.
      if(b>prev)hi=n-1;
      prev=b;
      while(hi>=0&&first[hi]>b)hi--;
      if(zr[z*4]===n){zr[z*4]=zr[z*4+1]=0;continue}
      let i=hi;
      while(i>=0&&(last[i]<a||first[i]>b))i--;
      zr[z*4+1]=i+1;
    }
    this._zTexture.needsUpdate = true;
  }
  updateBefore(frame) {
    const { renderer, camera } = frame, rt = renderer.getRenderTarget();
    if (rt?.nqCrop) this._target.value.set(rt.viewport.z,rt.viewport.w);
    else if (rt) this._target.value.set(rt.width, rt.height); else { renderer.getDrawingBufferSize(_clSize); this._target.value.copy(_clSize); }
    this.updateLightsTexture(camera);
    this._far.value = camera.far;
    this._proj.value = camera.projectionMatrix;
    renderer.compute(this._compute);
    if(CL.inspect)CL.inspect(this,camera,this._grid);
  }
  setLights(lights) {
    const C = this.clusteredLights, M = this.materialLights; let m = 0, c = 0;
    for (const l of lights) { if (l.isPointLight === true && l.castShadow !== true) C[c++] = l; else M[m++] = l; }
    M.length = m; C.length = c;
    return super.setLights(lights);
  }
  getBuiltinLights() { return this.materialLights; }
  _light(index) {
    const T = THREE.TSL, a = T.textureLoad(this._lightsTexture, T.ivec2(index, 0)), b = T.textureLoad(this._lightsTexture, T.ivec2(index, 1));
    return { viewPosition: a.xyz, distance: a.w, color: b.rgb, decay: b.w };
  }
  _build() {
    const T = THREE.TSL, { Fn, If, Loop, Break, int, float, vec3, ivec2, min, max, log, clamp, dot, instanceIndex } = T;
    const { NX, NY, NZ, CHUNKS, PER } = CL, count = NX * NY * NZ;
    const idx = T.attributeArray(new Int32Array(count * PER), 'ivec2').setName('nqClusterLights');
    this._grid=idx.value;
    const slot = (base, s) => { s = int(s); return idx.element(base.mul(CHUNKS).add(s.div(2))).element(s.mod(2)); };
    const lnZ = log(float(CL.ZF / CL.ZN));
    this._compute = Fn(() => {
      const ifx = float(1).div(this._proj.element(0).element(0)), ify = float(1).div(this._proj.element(1).element(1));
      const cx = instanceIndex.mod(NX), cy = instanceIndex.div(NX).mod(NY), cz = instanceIndex.div(NX * NY);
      // Invert the actual perspective projection, including the subpixel
      // translation used by temporal AA or an off-axis capture.
      const ox = this._proj.element(2).element(0), oy = this._proj.element(2).element(1);
      const x0 = float(cx).mul(2 / NX).sub(1).add(ox), x1 = float(cx.add(1)).mul(2 / NX).sub(1).add(ox);
      const y1 = float(1).sub(float(cy).mul(2 / NY)).add(oy), y0 = float(1).sub(float(cy.add(1)).mul(2 / NY)).add(oy);
      // slice 0 reaches back to the eye and the last one out to the far plane, so nothing falls outside the grid
      const zn = cz.equal(0).select(float(0), this._zn.mul(T.exp(float(cz).mul(lnZ.div(NZ))))).negate();
      const zf = cz.equal(NZ - 1).select(this._far, this._zn.mul(T.exp(float(cz.add(1)).mul(lnZ.div(NZ))))).negate();
      const sxn = zn.negate().mul(ifx), sxf = zf.negate().mul(ifx), syn = zn.negate().mul(ify), syf = zf.negate().mul(ify);
      const bmin = vec3(min(x0.mul(sxn), x0.mul(sxf)), min(y0.mul(syn), y0.mul(syf)), zf), bmax = vec3(max(x1.mul(sxn), x1.mul(sxf)), max(y1.mul(syn), y1.mul(syf)), zn);
      // The box includes empty corners on oblique tiles and grows
      // especially wide in the last slice. Reject spheres outside a side
      // plane too. Its normal length is constant through the entire loop.
      const side=T.vec4(x0.mul(ifx).negate(), x1.mul(ifx),
        y0.mul(ify).negate(), y1.mul(ify)).toVar();
      const norm=T.sqrt(side.mul(side).add(1)).toVar();
      const n = int(0).toVar(), zr = T.textureLoad(this._zTexture, ivec2(cz, 0)), a = int(zr.x), b = int(zr.y);
      Loop(CL.MAX, ({ i }) => {
        const li = a.add(i);
        If(n.greaterThanEqual(PER).or(li.greaterThanEqual(b)), () => { Break(); });
        const { viewPosition, distance } = this._light(li);
        const d = viewPosition.sub(max(bmin, min(viewPosition, bmax)));
        const plane=T.vec4(viewPosition.x.negate(),viewPosition.x,viewPosition.y.negate(),viewPosition.y)
          .add(side.mul(viewPosition.z)).sub(norm.mul(distance)).toVar();
        const outside=max(max(plane.x,plane.y),max(plane.z,plane.w));
        If(dot(d,d).lessThanEqual(distance.mul(distance)).and(outside.lessThanEqual(0)),()=>{
          slot(instanceIndex,n).assign(li.add(1)); n.addAssign(1);
        });
      });
      // The fragment loop stops at its first zero. Write one terminator
      // instead of clearing almost 12 MB per pass, even in empty cells.
      If(n.lessThan(PER),()=>{slot(instanceIndex,n).assign(int(0));});
    })().compute(count).setName('NQ clustered lights');
    // fragment -> its cluster, in fractions of whatever target is being drawn
    this._cluster = Fn(() => {
      const t = T.screenCoordinate.div(this._target), tx = clamp(T.floor(t.x.mul(NX)), 0, NX - 1), ty = clamp(T.floor(t.y.mul(NY)), 0, NY - 1);
      const zs = clamp(T.floor(log(max(T.positionView.z.negate(), CL.ZN).div(this._zn)).div(lnZ).mul(NZ)), 0, NZ - 1);
      return int(tx).add(int(ty).mul(NX)).add(int(zs).mul(NX * NY));
    })().toVar();
    this._pair = i => idx.element(i);
  }
  setupLights(builder, lightNodes) {
    const T = THREE.TSL, { Fn, If, Loop, Break, int, float, max, dot } = T;
    const lm = builder.context.reflectedLight; lm.directDiffuse.toStack(); lm.directSpecular.toStack();
    const pbr = builder.material && builder.material.isMeshStandardMaterial === true;
    super.setupLights(builder, lightNodes);
    lampLight(builder,this);
    Fn(() => {
      const base=this._cluster.mul(CL.CHUNKS).toVar();
      Loop(CL.CHUNKS, ({ i }) => {
        const chunk=this._pair(base.add(i)).toVar();
        If(chunk.x.equal(int(0)),()=>{Break()});
        // Fetch the pair together. The last valid light can share a pair
        // with the terminator. Clamp the unused address and stop before
        // accumulating its colour, including after a crowded frame.
        const group=['x','y'].map(swizzle=>{
          const li=chunk[swizzle],index=max(li.sub(1),int(0));
          const a=T.textureLoad(this._lightsTexture,T.ivec2(index,0)).toVar();
          const b=T.textureLoad(this._lightsTexture,T.ivec2(index,1)).toVar();
          return {li,color:b.rgb,decay:b.w,viewPosition:a.xyz,distance:a.w};
        });
        const shade=({li,color,decay,viewPosition,distance},lane)=>{
          if(lane)If(li.equal(int(0)), () => { Break(); });
          const lv = viewPosition.sub(T.positionView), d2 = dot(lv, lv);
          const inRange=d2.lessThanEqual(distance.mul(distance));
          // The standard direct lobe is zero behind the shading normal.
          If(pbr?inRange.and(dot(T.normalView,lv).greaterThan(0)):inRange, () => {
            // three's window (Frostbite eq. 26) on both kinds; a glowing body (neon, decay < 0 holds its radius) falls off as
            // 1 / (d^2 + r^2), point flashes as 1 / max(d, 0.01).
            const w = d2.div(distance.mul(distance)), win = w.mul(w).oneMinus().clamp().pow2();
            const att = T.select(decay.lessThan(0), float(1).div(d2.add(decay.mul(decay))), T.inverseSqrt(d2.max(.0001)));
            if (!pbr) { builder.lightsNode.setupDirectLight(builder, this, { lightDirection: lv.normalize(), lightColor: color.mul(att.mul(win)) }); return; }
            // A glowing body's highlight on a near-mirror (wet glass, polished paint) is the tube's own shape, which the mirror
            // and env map already draw; as a point it burned a pin-sharp star the streaks smeared across the frame. Karis's
            // sphere-light normalisation scales its specular by (a / a')^2, a' = a + radius / (2 d): the energy a highlight as
            // wide as the tube would spread out. Plain point lights (radius 0) are untouched.
            const sp0 = lm.directSpecular.toVar(), a = T.roughness.mul(T.roughness).max(0.002);
            const a2 = a.add(max(decay.negate(), 0).mul(T.inverseSqrt(d2.max(1e-4))).mul(0.5)).min(1), norm = a.div(a2).pow2();
            builder.lightsNode.setupDirectLight(builder, this, { lightDirection: lv.normalize(), lightColor: color.mul(att.mul(win)) });
            lm.directSpecular.assign(sp0.add(lm.directSpecular.sub(sp0).mul(norm)));
          });
        };
        group.forEach(shade);
      });
    }, 'void')();
  }
  dispose() { this._compute.dispose(); this._lightsTexture.dispose(); this._zTexture.dispose(); super.dispose(); }
}
class NQClusterLighting extends THREE.Lighting {
  createNode(lights = []) { return new NQClusterNode().setLights(lights); }
}

// WebGL2 has no storage buffers. Keep one grid in world space for
// the street, reflections, bow, cube cameras and dynamic actors.
// Each row of 1024 cells is a 32 by 32 slice through the city.
// The first and last cells include the exterior on every axis.
function newLampGrid(){
  // Rows 0 / 1 hold the 656 position and radiance records.
  // Rows 2..7 are the grid. Rows 8..31 contain lists of indices.
  const cells=32*32*6;
  const data=new Float32Array(1024*32*4);
  // The last 82 texels of the radiance row are a dense identity
  // list for a pathological crowd. All cells use the same decoder.
  for(let i=0;i<656;i+=2)data[1966*4+i/2]=i+(i+1)*1024;
  return {data,slots:new Uint16Array(cells*224),
    indices:new Int16Array(4096),counts:new Uint16Array(cells),x:0,z:0,packed:0,overflow:0};
}
function fillLampGrid(grid,cam,air,near,reach){
  const {data,counts,slots}=grid;
  grid.x=(Math.floor(cam[0]/6)-16)*6;
  grid.z=(Math.floor(cam[2]/6)-16)*6;
  counts.fill(0);
  const live=air.count.value;
  if(live+near.length>656)throw Error('Lamp grid capacity exceeded');
  let n=0;
  const seen=grid.indices;
  seen.fill(-1);
  for(let src=0;src<live+near.length;src++){
    const i=n,a=i*4,b=a+4096;
    if(src<live){
      const p=air.pos[i],c=air.col[i];
      data[a]=p.x;data[a+1]=p.y;data[a+2]=p.z;data[a+3]=p.w;
      data[b]=c.x;data[b+1]=c.y;data[b+2]=c.z;data[b+3]=1;
    }else{
      const s=near[src-live],p=s.p,c=s.c,k=s.k;
      data[a]=p[0];data[a+1]=p[1];data[a+2]=p[2];data[a+3]=s.rad?s.r*reach:s.r;
      data[b]=c[0]*k;data[b+1]=c[1]*k;data[b+2]=c[2]*k;data[b+3]=s.rad?-s.rad:1;
      // Co-located strips can share one lobe if both radii match.
      // Hash collisions only miss an optimisation.
      if(s.rad){
        const key=((data[a]*1973|0)^(data[a+1]*269|0)^(data[a+2]*421|0))&4095;
        const h=seen[key],u=h+4096;
        if(h>=0&&data[h]===data[a]&&data[h+1]===data[a+1]&&data[h+2]===data[a+2]&&
            data[h+3]===data[a+3]&&data[u+3]===data[b+3]){
          data[u]+=data[b];data[u+1]+=data[b+1];data[u+2]+=data[b+2];
          continue;
        }
        seen[key]=a;
      }
    }
    n++;
    // Bin the actual float32 sphere seen by the shader. The radius
    // includes a millimetre for rounding on a cell edge. Split
    // just above curb height, so the road doesn't test lamps that
    // only reach the walls and ceilings of the storey above it.
    const x=(data[a]-grid.x)/6,y=(data[a+1]-.1875)/6+1,z=(data[a+2]-grid.z)/6,r=(data[a+3]+.001)/6;
    const low=Math.max(0,Math.min(5,Math.floor(y-r)));
    const high=Math.max(0,Math.min(5,Math.floor(y+r)));
    for(let j=low;j<=high;j++){
      const dy=Math.max(j?j-y:0,j<5?y-j-1:0,0);
      const r2=r*r-dy*dy;
      if(r2<=0)continue;
      const rz=Math.sqrt(r2);
      const start=Math.max(0,Math.min(31,Math.floor(z-rz)));
      const end=Math.max(0,Math.min(31,Math.floor(z+rz)));
      for(let k=start;k<=end;k++){
        const dz=Math.max(k?k-z:0,k<31?z-k-1:0,0);
        const r3=r2-dz*dz;
        if(r3<=0)continue;
        const rx=Math.sqrt(r3);
        const row=j*1024+k*32;
        const left=row+Math.max(0,Math.min(31,Math.floor(x-rx)));
        const right=row+Math.max(0,Math.min(31,Math.floor(x+rx)));
        for(let p=left;p<=right;p++){
          const h=counts[p]++;
          if(h<224)slots[p*224+h]=i;
        }
      }
    }
  }
  // Store two ten-bit indices per lane, eight per fetch. Counts are
  // authoritative. The last fetch can include unused entries. A cell
  // over budget falls back to testing the full bounded list.
  let w=8*4096,overflow=0;
  for(let j=0;j<counts.length;j++){
    const p=8192+4*j,c=counts[j];
    data[p]=w/4;
    if(c>224||w+((c+7)>>3)*4>data.length){
      data[p]=1966;data[p+1]=n;overflow++;
      continue;
    }
    data[p+1]=c;
    const end=j*224+c;
    for(let k=j*224;k<end;k+=2)data[w++]=slots[k]+1024*slots[k+1];
    w=(w+3)&~3;
  }
  grid.active=n;
  grid.overflow=overflow;
  grid.packed=w/4;
}
const GL_BINS=NQ_BACKEND==='webgpu'?null:(()=>{
  const g=newLampGrid();
  g.tex=new THREE.DataTexture(g.data,1024,32,THREE.RGBAFormat,THREE.FloatType);
  g.tex.needsUpdate=true;
  g.map=cityMap(g.tex);
  g.origin=THREE.TSL.uniform(new THREE.Vector3()).setGroup(THREE.TSL.renderGroup);
  return g;
})();
function gridFill(cam,near){
  const g=GL_BINS;
  // Only shorten glowing strips. Match the full falloff for fixtures,
  // arrows, flashes and Ultra. The third component selects the shoulder.
  const q=SETTINGS.quality;
  fillLampGrid(g,cam,AIR,near,q===3 ? 1 : q===2 ? .72 : .64);
  g.origin.value.set(g.x,g.z,q===3?0:1);
  g.tex.needsUpdate=true;
}
// The direct BRDF and source width match the clustered pass. Test in
// world space, then transform the surviving rays for the current pass.
// A puddle reads exactly the same lights as its surroundings.
function shadeLampGrid(builder,node,lm,pbr){
  const T=THREE.TSL,{Fn,If,Loop,dot,int,ivec2,ivec4,float,max,clamp,bitAnd,shiftRight}=T;
  const g=GL_BINS;
  const load=(x,y)=>g.map.load(ivec2(x,y)).toVar();
  Fn(()=>{
    const W=T.positionWorld;
    const surface=pbr?T.cameraWorldMatrix.mul(T.vec4(T.normalView,0)).xyz.toVar():null;
    const p=T.ivec2(clamp(T.floor(W.xz.sub(g.origin.xy).div(6)),0,31));
    const deck=int(clamp(T.floor(W.y.sub(.1875).div(6)).add(1),0,5));
    const header=load(p.x.add(p.y.mul(32)),deck.add(2));
    const start=int(header.x).toVar(),count=int(header.y).toVar();
    const rough=pbr?T.roughness.pow2().max(.002).toVar():null;
    const packed=ivec4(0).toVar();
    const pairs=shiftRight(count.add(1),1);
    Loop({start:int(0),end:pairs,type:'int',condition:'<'},({i})=>{
      const x=i.mul(int(2)).toVar();
      If(bitAnd(i,3).equal(0),()=>{
        const addr=start.add(shiftRight(i,2)).toVar();
        packed.assign(ivec4(load(bitAnd(addr,1023),shiftRight(addr,10))));
      });
      const pair=packed.x.toVar();
      const links=ivec2(bitAnd(pair,1023),shiftRight(pair,10)).toVar();
      packed.assign(ivec4(packed.yzw,pair));
      const one=load(links.x,0),two=load(links.y,0);
      const radiance1=load(links.x,1),radiance2=load(links.y,1);
      const light=(a,b)=>{
        const v=a.xyz.sub(W).toVar(),d2=dot(v,v).toVar(),r2=a.w.mul(a.w);
        const inside=d2.lessThan(r2);
        If(pbr?inside.and(dot(surface,v).greaterThan(0)):inside,()=>{
          const lv=T.cameraViewMatrix.mul(T.vec4(v,0)).xyz.toVar();
          const u=d2.div(r2).pow2().toVar();
          // Keep inverse-square decay at the source. An eighth-power
          // shoulder retains the spill at midrange and has zero value
          // and slope at the shortened boundary.
          const tube=u.pow2().oneMinus().pow2().mul(float(1).add(u.mul(g.origin.z)));
          const win=T.select(b.w.lessThan(0).and(g.origin.z.greaterThan(0)),tube,u.oneMinus().pow2());
          const inv=T.inverseSqrt(d2.max(.0001));
          const gain=T.select(b.w.lessThan(0),float(1).div(d2.add(b.w.mul(b.w))),inv);
          const spec=pbr?lm.directSpecular.toVar():null;
          builder.lightsNode.setupDirectLight(builder,node,{
            lightDirection:lv.normalize(),lightColor:b.rgb.mul(win.mul(gain))
          });
          if(pbr){
            const width=rough.add(max(b.w.negate(),0).mul(inv).mul(.5)).min(1);
            lm.directSpecular.assign(spec.add(lm.directSpecular.sub(spec).mul(rough.div(width).pow2())));
          }
        });
      };
      light(one,radiance1);
      If(x.add(1).greaterThanEqual(count),()=>{T.Break()});
      light(two,radiance2);
    });
  },'void')();
}
// Keep shadow casters on the ordinary path. Only pool the unshadowed
// points that also feed the air pass. Other scenes can omit the pool.
class NQForwardNode extends THREE.LightsNode {
  static get type(){return 'NQForwardNode'}
  constructor(){
    super();this.fixed=[];this.pooled=false;
  }
  setLights(list){
    const fixed=this.fixed;
    let j=0;
    this.pooled=false;
    for(const l of list){
      if(l.isPointLight&&l.userData.nqPool===true&&!l.castShadow)this.pooled=true;
      else fixed[j++]=l;
    }
    fixed.length=j;
    return super.setLights(list);
  }
  getBuiltinLights(){return this.fixed}
  setupLights(builder, nodes){
    if(!this.pooled)return super.setupLights(builder,nodes);
    const lm=builder.context.reflectedLight;
    lm.directDiffuse.toStack();lm.directSpecular.toStack();
    const pbr=!!builder.material?.isMeshStandardMaterial;
    super.setupLights(builder,nodes);
    lampLight(builder,this);
    shadeLampGrid(builder,this,lm,pbr);
  }
}
class NQForwardLighting extends THREE.Lighting {
  createNode(lights=[]){return new NQForwardNode().setLights(lights)}
}
const CLUSTERED = NQ_BACKEND === 'webgpu';
renderer.lighting = CLUSTERED ? new NQClusterLighting() : new NQForwardLighting();
