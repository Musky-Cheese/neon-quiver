/* ============================================================
   Draw submission: static world chunks skip three.js's per-object refresh when nothing they read has changed

   Every draw goes through Renderer._renderObjectDirect, and because the game's materials are node materials three gives
   every object a FULL refresh in every pass, every frame: about 110 node updates and 40 binding checks per chunk, for a
   chunk that never moves and whose uniforms are the same as its neighbour's. This file keeps that path for one chunk of
   each family per render call (the leader) and lets the others (the followers) go straight to the draw call while the
   leader shows that nothing they depend on has changed.

   What is the same, by construction: the render list, its order, every draw call and its arguments, every pipeline, every
   bind group's contents. What is skipped: work whose result is already in place.

   A family is the set of registered meshes that share a node builder state (one compiled program), a material, a render
   context, a lights node and a pass id. Its members differ only in geometry: registered meshes are plain Meshes whose
   world matrix is the identity and never changes. So after a full refresh, a member's own uniform buffer and its own
   texture, sampler and storage bindings hold what the leader's hold. Each render call the leader's are read back after
   its refresh (the signature: the buffer's bits, and for each texture, sampler and storage buffer the object and its GPU
   handle). A follower skips its refresh only when:
     - a leader has already had its full refresh in this render call (so every per-render node, shared uniform buffer,
       shadow map and texture upload has run, exactly when it ran before),
     - the signature has not changed since the follower's own last full refresh,
     - the follower's render object is the one three would still hand back (same material version, same dynamic cache
       key, same geometry and clipping context, not disposed),
     - its shared bindings are the very objects the leader's are.
   Anything else falls through to three's own path, which is also what ?fastdraw=0 does for every draw.
   Families whose program has per-object before/after nodes (velocity for temporal AA, say) are never fast.
   ============================================================ */
const FASTDRAW = { on: true, serial: 0, cur: 0, fast: 0, full: 0, lead: 0, bump: 0, groups: 0, installed: false, why: null };
try { if (new URLSearchParams(location.search).get('fastdraw') === '0') FASTDRAW.on = false; } catch (e) { }
/* The same meshes keep a second copy of their vertices and indices in JavaScript after the upload (about 180 MB across
   the city) that nothing reads again: the game reads chunk geometry only while it builds it, three.js only re-reads an
   attribute whose version moves, and a lost device ends in a page reload. Once three has uploaded an attribute marked
   here, its array is swapped for an empty one of the same type, which is all three still asks of it (the element type,
   for vertex formats and the index format). Counts, bounds and draw ranges are stored on their own. ?keepgeo=1 keeps
   the copies. */
const GEOFREE = { on: true, bytes: 0, n: 0 };
try { if (new URLSearchParams(location.search).get('keepgeo') === '1') GEOFREE.on = false; } catch (e) { }
// a static world mesh: its matrix is the identity for good, its geometry and material are never swapped
function fastDrawRegister(mesh) {
  if (!mesh.isMesh || mesh.isBatchedMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.morphTargetInfluences) return;
  mesh.updateMatrixWorld(true);
  const e = mesh.matrixWorld.elements;
  for (let i = 0; i < 16; i++) if (e[i] !== (i % 5 === 0 ? 1 : 0)) return;
  if (mesh.matrixAutoUpdate || mesh.parent !== scene) return;
  mesh.userData.nqFast = [];
  const g = mesh.geometry;
  if (GEOFREE.on && g.boundingSphere !== null && g.boundingBox !== null && !g.isInstancedBufferGeometry && Object.keys(g.morphAttributes).length === 0)
    for (const a of [g.index, ...Object.values(g.attributes)]) if (a && a.isBufferAttribute && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute && a.usage === THREE.StaticDrawUsage) a.nqFree = true;
}
function installFastDraw() {
  if (FASTDRAW.installed) return; FASTDRAW.installed = true;
  const R = renderer, direct = R._renderObjectDirect, renderScene = R._renderScene, B = R.backend;
  // three records an attribute's size right after its backend has created the GPU buffer: the copy can go at that point
  for (const k of ['createAttribute', 'createIndexAttribute']) {
    const made = R.info && R.info[k]; if (typeof made !== 'function') continue;
    R.info[k] = function (attribute) {
      made.call(this, attribute);
      if (attribute.nqFree === true && attribute.array && attribute.array.length) { attribute.nqFree = false; GEOFREE.bytes += attribute.array.byteLength; GEOFREE.n++; attribute.array = new attribute.array.constructor(0); }
    };
  }
  if (typeof direct !== 'function' || typeof renderScene !== 'function' || !R._objects || !R._pipelines) { FASTDRAW.on = false; return; }   // a different three.js: leave everything to it
  // one serial per render call, nested calls (shadow maps drawn from inside a pass) included; never reused
  R._renderScene = function (scene_, camera_, useFrameBufferTarget) {
    const prev = FASTDRAW.cur; FASTDRAW.cur = ++FASTDRAW.serial;
    try { return renderScene.call(this, scene_, camera_, useFrameBufferTarget); } finally { FASTDRAW.cur = prev; }
  };
  // ?fastdraw=why style debugging: set NQ.FASTDRAW.why = {} and it fills with what changed, per family
  const why = (G, b, what) => { const k = G.name + ' ' + (b.constructor ? b.constructor.name : '') + ':' + b.name + ' ' + what; FASTDRAW.why[k] = (FASTDRAW.why[k] || 0) + 1; };
  const shared = (b) => b.groupNode !== undefined && b.groupNode !== null && b.groupNode.shared === true;
  // the leader's own (non-shared) bindings, read back after its full refresh; true when anything differs from last time
  const readSignature = (G, ro) => {
    const sig = G.sig, bufs = G.bufs; let n = 0, k = 0, changed = false;
    const groups = ro.getBindings();
    for (let gi = 0; gi < groups.length; gi++) {
      const list = groups[gi].bindings;
      for (let bi = 0; bi < list.length; bi++) {
        const b = list[bi];
        if (shared(b)) continue;
        let a0, a1, a2 = null;
        if (b.isSampledTexture === true) { const t = b.texture, d = t ? B.get(t) : null; a0 = t; a1 = d ? (d.texture || d.textureGPU || null) : null; a2 = b.generation; }
        else if (b.isSampler === true) { a0 = b.texture || null; a1 = b.samplerKey; }
        else if (b.isStorageBuffer === true) { a0 = b.attribute; a1 = B.get(b.attribute).buffer || B.get(b.attribute).bufferGPU || null; }
        else if (b.isUniformsGroup === true || b.isUniformBuffer === true) {
          const f = b.buffer;
          if (!f || !f.buffer || f.byteLength > 16384 || f.byteLength % 4) { G.bad = true; return true; }
          const w = new Uint32Array(f.buffer, f.byteOffset, f.byteLength >> 2); let s = bufs[k];
          if (s === undefined || s.length !== w.length) { s = bufs[k] = new Uint32Array(w.length); s.fill(0xdeadbeef); changed = true; }
          for (let i = 0; i < w.length; i++) if (s[i] !== w[i]) { if (FASTDRAW.why) why(G, b, 'word' + i); s.set(w); changed = true; break; }
          k++; a0 = b; a1 = f.byteLength;
        } else { G.bad = true; return true; }   // a kind of binding this file does not know: never fast
        if (sig[n] !== a0 || sig[n + 1] !== a1 || sig[n + 2] !== a2) { if (FASTDRAW.why) why(G, b, sig[n] !== a0 ? 0 : sig[n + 1] !== a1 ? 1 : 2); sig[n] = a0; sig[n + 1] = a1; sig[n + 2] = a2; changed = true; }
        n += 3;
      }
    }
    if (sig.length !== n) { sig.length = n; changed = true; }
    const p = R._pipelines.get(ro).pipeline || null;   // the family's pipeline: a new one means material or target state moved
    if (G.pipeline !== p) { if (FASTDRAW.why) why(G, { name: 'pipeline' }, 0); G.pipeline = p; changed = true; }
    return changed;
  };
  // a member's shared bindings must be the leader's own objects: then the leader's refresh is the member's too
  const sharesWith = (ro, leader) => {
    if (ro === leader) return true;
    const a = ro.getBindings(), b = leader.getBindings();
    if (a.length !== b.length) return false;
    for (let gi = 0; gi < a.length; gi++) {
      const x = a[gi].bindings, y = b[gi].bindings;
      if (x.length !== y.length) return false;
      for (let bi = 0; bi < x.length; bi++) { const s = shared(x[bi]); if (s !== shared(y[bi]) || (s && x[bi] !== y[bi])) return false; }
    }
    return true;
  };
  const families = new WeakMap(); let lightIds = new WeakMap(), nextId = 1;
  const idOf = (o) => { if (o === null || o === undefined) return 0; let v = lightIds.get(o); if (v === undefined) lightIds.set(o, v = nextId++); return v; };
  const familyOf = (ro, material, ctx, lightsNode, passId) => {
    const st = ro.getNodeBuilderState();
    for (const nd of st.updateBeforeNodes) if (nd.updateBeforeType === 'object') return null;
    for (const nd of st.updateAfterNodes) if (nd.updateAfterType !== 'none') return null;
    let m = families.get(st); if (m === undefined) families.set(st, m = new Map());
    const key = idOf(material) + ':' + idOf(ctx) + ':' + idOf(lightsNode) + ':' + (passId === undefined ? '' : passId);
    let G = m.get(key);
    if (G === undefined) { m.set(key, G = { call: 0, epoch: 1, sig: [], bufs: [], pipeline: null, dynKey: 0, leader: null, bad: false, name: (ro.object.name || '').replace(/-\d+$/, '') + '/' + key }); FASTDRAW.groups++; }
    return G;
  };
  const fast = function (object, material, scene_, camera_, lightsNode, group, clippingContext, passId) {
    const list = object.userData.nqFast;
    if (list === undefined || FASTDRAW.on === false || this._currentRenderBundle !== null || FASTDRAW.cur === 0)
      return direct.call(this, object, material, scene_, camera_, lightsNode, group, clippingContext, passId);
    const ctx = this._currentRenderContext;
    let E = null;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.material === material && e.ctx === ctx && e.lightsNode === lightsNode && e.passId === passId) { E = e; break; } }
    if (E !== null) {
      const G = E.G, ro = E.ro;
      if (G !== null && G.call === FASTDRAW.cur && E.epoch === G.epoch && G.bad === false && ro.nqDead !== true
        && ro.version === material.version && ro.initialNodesCacheKey === G.dynKey && ro.geometry === object.geometry
        && ro.clippingContext === clippingContext && (clippingContext === null || clippingContext.cacheKey === ro.clippingContextCacheKey)) {
        // the tail of Renderer._renderObjectDirect, with a NONE refresh
        // (its pipeline needs no second look either: the pipeline is a function of the family's material and target
        // state and of this mesh's fixed vertex layout, and the leader's pipeline is part of the signature)
        ro.camera = camera_; ro.drawRange = object.geometry.drawRange; ro.group = group;
        if (this._pipelines.isReady(ro)) this.backend.draw(ro, this.info);
        FASTDRAW.fast++; return;
      }
    }
    direct.call(this, object, material, scene_, camera_, lightsNode, group, clippingContext, passId);
    FASTDRAW.full++;
    // the render object three just used (this second look-up finds it; it was brought up to date a moment ago)
    const ro = this._objects.get(object, material, scene_, camera_, lightsNode, ctx, clippingContext, passId);
    if (E === null) { E = { material, ctx, lightsNode, passId, ro: null, G: null, epoch: 0 }; list.push(E); if (list.length > 48) list.shift(); }
    if (E.ro !== ro) {
      E.ro = ro; E.epoch = 0; E.G = familyOf(ro, material, ctx, lightsNode, passId);
      const od = ro.onDispose; ro.onDispose = function () { ro.nqDead = true; if (od) od.call(this); };
    }
    const G = E.G; if (G === null || G.bad) return;
    if (G.call !== FASTDRAW.cur) {   // first member of its family in this render call: the leader
      G.call = FASTDRAW.cur; G.leader = ro; G.dynKey = ro.getDynamicCacheKey(); FASTDRAW.lead++;
      if (readSignature(G, ro)) { G.epoch++; FASTDRAW.bump++; }
    }
    E.epoch = !G.bad && sharesWith(ro, G.leader) ? G.epoch : 0;
  };
  R._renderObjectDirect = fast;
  if (R._handleObjectFunction === direct) R._handleObjectFunction = fast;
}
installFastDraw();
