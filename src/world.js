/* ============================================================
   Open city: navigation flow field, spawning around the player,
   supply caches + armory terminals, ambient emitters, minimap
   ============================================================ */
const NAV = { cell: 1.5, x0: -142, z0: -142, w: 0, h: 0, block: null, dist: null, queue: null, t: 0, ready: false };
const NAV_INF = 65535;

/* ---------------- scalable static-world queries ----------------
   The authored collision arrays stay the source of truth, while this coarse
   grid makes runtime queries depend on nearby streets instead of total map
   size. It is deliberately independent of render chunks: gameplay remains
   deterministic even when a visual district is streamed out. */
const WORLD_INDEX = { cell: 16, boxes: new Map(), circles: new Map(), roofs: new Map(), stamp: 1, ready: false };
const _worldQB = [], _worldQC = [];
const WORLD_TILES = { cell: 56, maps: {}, out: {} };
const worldCellKey = (i, j) => i * 2097152 + j;   // numeric key, unique for |j| < 2^20 cells (no string building per lookup)
function buildWorldSpatialIndex() {
  const S = WORLD_INDEX.cell; WORLD_INDEX.boxes.clear(); WORLD_INDEX.circles.clear(); WORLD_INDEX.roofs.clear();
  const add = (map, o, x0, x1, z0, z1) => {
    for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) {
      const k = worldCellKey(i, j); let a = map.get(k); if (!a) map.set(k, a = []); a.push(o);
    }
  };
  for (const b of WORLD.boxes) add(WORLD_INDEX.boxes, b, b.x0, b.x1, b.z0, b.z1);
  for (const c of WORLD.circles) add(WORLD_INDEX.circles, c, c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r);
  for(const q of WORLD.roofs||WORLD.indoor||[])add(WORLD_INDEX.roofs,q,q.x0,q.x1,q.z0,q.z1);
  const tiled = {
    lights: [WORLD.lights, o => o.p[0], o => o.p[2]], fires: [WORLD.fires, o => o.x, o => o.z],
    steam: [WORLD.steam, o => o[0], o => o[2]], petals: [WORLD.petals, o => o[0], o => o[2]], supplies: [WORLD.supplies, o => o.x, o => o.z],
  };
  WORLD_TILES.maps = {}; WORLD_TILES.out = {};
  for (const [kind, [list, getX, getZ]] of Object.entries(tiled)) {
    const map = WORLD_TILES.maps[kind] = new Map(); WORLD_TILES.out[kind] = [];
    for (const o of list) { const k = worldCellKey(Math.floor(getX(o) / WORLD_TILES.cell), Math.floor(getZ(o) / WORLD_TILES.cell)); let a = map.get(k); if (!a) map.set(k, a = []); a.push(o); }
  }
  WORLD_INDEX.ready = true;
}
function nearbyWorld(kind, x, z, radius) {
  const map = WORLD_TILES.maps[kind], out = WORLD_TILES.out[kind]; if (!map || !out) return WORLD[kind] || [];
  out.length = 0; const S = WORLD_TILES.cell;
  const i0 = Math.floor((x - radius) / S), i1 = Math.floor((x + radius) / S), j1 = Math.floor((z + radius) / S);
  for (let j = Math.floor((z - radius) / S); j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = map.get(worldCellKey(i, j)); if (a) for (let n = 0; n < a.length; n++) out.push(a[n]); }
  return out;
}
const _worldQ = [_worldQB, _worldQC];   // callers destructure the pair straight away
function worldCollect(map, out, x0, x1, z0, z1, stamp) {
  const S = WORLD_INDEX.cell, i0 = Math.floor(x0 / S), i1 = Math.floor(x1 / S), j1 = Math.floor(z1 / S);
  for (let j = Math.floor(z0 / S); j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const a = map.get(worldCellKey(i, j)); if (!a) continue;
    for (let n = 0; n < a.length; n++) { const o = a[n]; if (o._wq !== stamp) { o._wq = stamp; out.push(o); } }
  }
}
function worldCandidates(x0, x1, z0, z1, out=_worldQ) {
  if (!WORLD_INDEX.ready) return [WORLD.boxes, WORLD.circles];
  out[0].length = 0; out[1].length = 0;
  const stamp = ++WORLD_INDEX.stamp;
  worldCollect(WORLD_INDEX.boxes,out[0],x0,x1,z0,z1,stamp);
  worldCollect(WORLD_INDEX.circles,out[1],x0,x1,z0,z1,stamp);
  return out;
}

function navIdx(x, z) { const i = Math.floor((x - NAV.x0) / NAV.cell), j = Math.floor((z - NAV.z0) / NAV.cell); return (i < 0 || j < 0 || i >= NAV.w || j >= NAV.h) ? -1 : j * NAV.w + i; }
function navCenter(k, out) { out[0] = NAV.halls?.get(k) ?? NAV.x0 + (k % NAV.w + 0.5) * NAV.cell; out[1] = NAV.z0 + (Math.floor(k / NAV.w) + 0.5) * NAV.cell; return out; }

function buildNav() {
  NAV.x0 = WORLD_BOUNDS.x0 - 2; NAV.z0 = WORLD_BOUNDS.z0 - 2;
  const c = NAV.cell; NAV.w = Math.ceil((WORLD_BOUNDS.x1 + 2 - NAV.x0) / c); NAV.h = Math.ceil((WORLD_BOUNDS.z1 + 2 - NAV.z0) / c);
  const N = NAV.w * NAV.h, B = new Uint8Array(N);
  const mark = (x0, x1, z0, z1) => {
    const i0 = Math.max(0, Math.floor((x0 - NAV.x0) / c)), i1 = Math.min(NAV.w - 1, Math.floor((x1 - NAV.x0) / c));
    const j0 = Math.max(0, Math.floor((z0 - NAV.z0) / c)), j1 = Math.min(NAV.h - 1, Math.floor((z1 - NAV.z0) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) B[j * NAV.w + i] = 1;
  };
  const pad = 0.35;
  for (const b of WORLD.boxes) if (b.y0 < 1.2 && b.y1 > 0.5) mark(b.x0 - pad, b.x1 + pad, b.z0 - pad, b.z1 + pad);
  for (const q of WORLD.circles) if (q.h > 0.5) mark(q.x - q.r - pad, q.x + q.r + pad, q.z - q.r - pad, q.z + q.r + pad);
  for (const q of WORLD.navBlocks) mark(q.x0, q.x1, q.z0, q.z1);   // off-limits ground (the forest round the grove)
  blockSakuraDeep(B);
  // A 1.5 m grid padded for a whole actor can fill a real doorway.
  // Route the column through the centre of each verified clear hallway.
  // Include the door approaches so a flanking runner can turn in time.
  NAV.halls=new Map();
  for(const {x,z} of WORLD.cottageHalls||[]){
    const start=navIdx(x,z-5.49),end=navIdx(x,z+5.49);
    for(let k=start;k<=end;k+=NAV.w){
      const cz=navCenter(k,[])[1],r=.476;
      const [boxes,circles]=worldCandidates(x-r,x+r,cz-r,cz+r);
      if(boxes.some(q=>q.y0<2.24&&q.y1>.38&&x>q.x0-r&&x<q.x1+r&&cz>q.z0-r&&cz<q.z1+r))continue;
      if(circles.some(q=>q.h>.38&&(q.x-x)**2+(q.z-cz)**2<(q.r+r)**2))continue;
      B[k]=0;NAV.halls.set(k,x);
    }
  }
  // keep only cells reachable from the plaza
  const reach = new Uint8Array(N), Q = new Int32Array(N); let qh = 0, qt = 0;
  const s0 = navIdx(0, 14); reach[s0] = 1; Q[qt++] = s0;
  while (qh < qt) { const k = Q[qh++], i = k % NAV.w, j = (k / NAV.w) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NAV.w || b >= NAV.h) continue; const n = b * NAV.w + a; if (!reach[n] && !B[n]) { reach[n] = 1; Q[qt++] = n; } } }
  for (let k = 0; k < N; k++) if (!reach[k]) B[k] = 1;
  NAV.block = B; NAV.dist = new Uint16Array(N).fill(NAV_INF); NAV.touched = []; NAV.lastS = -1; NAV.gen = 1;
  NAV.hd = new Int32Array(8 * N + 8); NAV.hn = new Int32Array(8 * N + 8);   // the flood's binary heap: at most one push per relaxed edge
  NAV.tgt = new Int32Array(N); NAV.tgtGen = new Uint32Array(N);             // navTarget per start cell, valid for one flood (gen)
  // nearest free cell of every blocked one, looked up once here instead of a 285-cell scan per zombie per frame
  NAV.free = new Int32Array(N); for (let k = 0; k < N; k++) NAV.free[k] = B[k] ? navNearestFreeScan(k) : k;
  NAV.walk = []; for (let k = 0; k < N; k++) if (!B[k]) NAV.walk.push(k);
  NAV.ready = true;
  buildFloorNav();
  buildMinimap();
}
// shortest-path distances (in cells, 8-connected without corner cutting, octile costs 10 / 14) from the player.
// Dijkstra with a binary heap settles every cell once; the old label-correcting FIFO re-expanded cells many times
// and gave the same field. Cells at or past maxCost are never expanded, so the field is identical either way.
const NB_DI = new Int32Array([1, -1, 0, 0, 1, 1, -1, -1]), NB_DJ = new Int32Array([0, 0, 1, -1, 1, -1, 1, -1]), NB_C = new Int32Array([10, 10, 10, 10, 14, 14, 14, 14]);
// Sight lines can clear a bench or bollard the shoulders
// cannot. Sweep a body over the walkable step, including its width.
function walkLane(x,z,y,tx,tz,r) {
  const dx=tx-x,dz=tz-z,l2=dx*dx+dz*dz;
  if(l2<.0001)return true;
  const x0=Math.min(x,tx)-r,x1=Math.max(x,tx)+r;
  const z0=Math.min(z,tz)-r,z1=Math.max(z,tz)+r;
  const [boxes,circles]=worldCandidates(x0,x1,z0,z1);
  for(const b of boxes){
    if(b.y1-y<.45||b.y0>y+2.2||x1<=b.x0||x0>=b.x1||z1<=b.z0||z0>=b.z1)continue;
    let lo=0,hi=1;
    if(dx){
      const t=(b.x0-r-x)/dx,u=(b.x1+r-x)/dx;
      lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
    }
    if(dz){
      const t=(b.z0-r-z)/dz,u=(b.z1+r-z)/dz;
      lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
    }
    if(hi>lo+.00001)return false;
  }
  for(const b of circles){
    if(y>b.h-.02)continue;
    const ox=b.x-x,oz=b.z-z;
    const t=clamp((ox*dx+oz*dz)/l2,0,1);
    if((ox-t*dx)**2+(oz-t*dz)**2<(b.r+r)**2)return false;
  }
  return true;
}
// A nearest cell picked in scan order can be on the far side of a
// fence. End the shared street route on the accessible side.
function approachCell(x,z,y) {
  const k=navIdx(x,z);
  const saved=navSource(x,z);
  if(k<0||!NAV.block[k]||y>.46||z>220)return saved;
  if(saved>=0){
    const px=NAV.halls.get(saved)??NAV.x0+(saved%NAV.w+.5)*NAV.cell;
    const pz=NAV.z0+(Math.floor(saved/NAV.w)+.5)*NAV.cell;
    if(walkLane(x,z,y,px,pz,.29))return saved;
  }
  const col=k%NAV.w,row=Math.floor(k/NAV.w);
  let best=-1,cost=8*8;
  for(let j=Math.max(0,row-5);j<=Math.min(NAV.h-1,row+5);j++){
    for(let i=Math.max(0,col-5);i<=Math.min(NAV.w-1,col+5);i++){
      const u=j*NAV.w+i;
      if(NAV.block[u])continue;
      const px=NAV.halls.get(u)??NAV.x0+(i+.5)*NAV.cell,pz=NAV.z0+(j+.5)*NAV.cell;
      const d=(px-x)**2+(pz-z)**2;
      if(d<cost&&walkLane(x,z,y,px,pz,.301)){best=u;cost=d}
    }
  }
  return best<0?saved:best;
}

// Some rooftops and interior pockets are wider than the five-cell
// steering search. Anchor a flood to the closest reachable street in
// those rare cases. Local turns normally use the precomputed lookup.
function navSource(px,pz){
  const k=navIdx(px,pz);
  if(k>=0&&NAV.free[k]>=0&&!NAV.block[NAV.free[k]])return NAV.free[k];
  const i=(px-NAV.x0)/NAV.cell-.5,j=(pz-NAV.z0)/NAV.cell-.5;
  let nearest=-1,best=Infinity;
  for(const cell of NAV.walk){
    const x=(cell%NAV.w)-i,z=Math.floor(cell/NAV.w)-j,d=x*x+z*z;
    if(d<best&&!NAV.block[cell]){nearest=cell;best=d}
  }
  return nearest;
}
function navUpdate(px, pz, py=0) {
  updateFloorNav(px,pz);
  const D = NAV.dist, B = NAV.block, W = NAV.w, H = NAV.h, touched = NAV.touched;
  const s=approachCell(px,pz,py);
  if (s === NAV.lastS && s >= 0) return;   // same start cell as the last flood over a static grid: the field is unchanged
  for (let i = 0; i < touched.length; i++) D[touched[i]] = NAV_INF;
  touched.length = 0; NAV.lastS = s; NAV.gen++;
  if (s < 0) return;
  // The path between opposite banks can be much longer than line of sight.
  const maxCost = Math.ceil((pz>195 ? 185 : 135) / NAV.cell) * 10;
  const hd = NAV.hd, hn = NAV.hn; let hs = 0;
  D[s] = 0; touched.push(s); hd[0] = 0; hn[0] = s; hs = 1;
  while (hs > 0) {
    const dk = hd[0], k = hn[0];
    // pop: move the last entry to the root and sift it down
    hs--; if (hs > 0) { const ld = hd[hs], ln = hn[hs]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hs) break; if (c + 1 < hs && hd[c + 1] < hd[c]) c++; if (hd[c] >= ld) break; hd[i] = hd[c]; hn[i] = hn[c]; i = c; } hd[i] = ld; hn[i] = ln; }
    if (dk !== D[k] || dk >= maxCost) continue;   // a stale entry (the cell was reached cheaper since), or past the cutoff
    const i = k % W, j = (k / W) | 0;
    for (let n = 0; n < 8; n++) {
      const a = i + NB_DI[n], b = j + NB_DJ[n]; if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const m = b * W + a; if (B[m]) continue;
      if (n >= 4 && (B[j * W + a] || B[b * W + i])) continue;
      const nd = dk + NB_C[n];
      if (nd < D[m]) {
        if (D[m] === NAV_INF) touched.push(m); D[m] = nd;
        let c = hs++; while (c > 0) { const p = (c - 1) >> 1; if (hd[p] <= nd) break; hd[c] = hd[p]; hn[c] = hn[p]; c = p; } hd[c] = nd; hn[c] = m;   // push: sift up
      }
    }
  }
}
function navNearestFree(k) { return NAV.free[k]; }
function navNearestFreeScan(k) {
  const W = NAV.w, i0 = k % W, j0 = (k / W) | 0;
  for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i0 + di, b = j0 + dj; if (a < 0 || b < 0 || a >= W || b >= NAV.h) continue; const m = b * W + a; if (!NAV.block[m]) return m; }
  return -1;
}
function navDistAt(x, z) { const k = navIdx(x, z); if (k < 0) return 1e9; const d = NAV.dist[Math.max(0, NAV.free[k])]; return d === NAV_INF ? 1e9 : d / 10 * NAV.cell; }
// steering target for a zombie: a point two cells down the distance field. It depends only on the zombie's cell and
// the current field, so each cell's answer is kept until the next flood (zombies share cells and stay in one for a while)
const _nc = [0, 0, 0];
function navTarget(x, z, out, sameSide=false) {
  const k0 = sameSide ? approachCell(x,z,0) : navIdx(x,z);
  if (k0 < 0) return false;
  const D = NAV.dist; let k;
  if (NAV.tgtGen[k0] === NAV.gen) k = NAV.tgt[k0];
  else {
    k = NAV.free[k0];
    if (k >= 0) {
      const W = NAV.w, B = NAV.block;
      for (let step = 0; step < 2; step++) {
        const i = k % W, j = (k / W) | 0; let best = k, bd = D[k];
        for (let n = 0; n < 8; n++) { const a = i + NB_DI[n], b = j + NB_DJ[n]; if (a < 0 || b < 0 || a >= W || b >= NAV.h) continue; const m = b * W + a; if (B[m]) continue; if (n >= 4 && (B[j * W + a] || B[b * W + i])) continue; if (D[m] < bd) { bd = D[m]; best = m; } }
        if (best === k) break;
        // Align on a threshold before targeting the next row inside.
        const entering=NAV.halls.has(best)&&!NAV.halls.has(k);
        k=best;
        if(entering)break;
      }
    }
    NAV.tgt[k0] = k; NAV.tgtGen[k0] = NAV.gen;
  }
  if (k < 0) return false;
  navCenter(k, out); out[2]=NAV.halls.has(k)?1:0; return D[k] !== NAV_INF;
}
function navNearestPoint(x,z){
  const k=navSource(x,z);
  return k<0?[0,14]:navCenter(k,[0,0]);
}
// a spawn point out of sight, 26–60 m of walking from the player
function navSpawnPoint(minD = 26, maxD = 62) {
  let best = null, bestScore = -1;
  for (let t = 0; t < 40; t++) {
    const k = NAV.walk[Math.floor(Math.random() * NAV.walk.length)], d = NAV.dist[k] / 10 * NAV.cell;
    if (NAV.dist[k] === NAV_INF || d < minD || d > maxD * (t > 30 ? 1.6 : 1)) continue;
    const p = navCenter(k, [0, 0]); const eu = Math.hypot(p[0] - PLAYER.x, p[1] - PLAYER.z); if (eu < 20) continue;
    const dx = p[0] - PLAYER.x, dy = 1.2 - (PLAYER.y + 1.62), dz = p[1] - PLAYER.z;
    const hit = rayWorld(PLAYER.x, PLAYER.y + 1.62, PLAYER.z, dx, dy, dz, eu);
    const score = (hit !== null && hit < eu - 1 ? 2 : 0) + Math.random();
    if (score > bestScore) { bestScore = score; best = p; }
    if (bestScore >= 2 && t > 8) break;
  }
  if (best) return best;
  // Choose from this flood rather than anywhere in the entire expanded city.
  for (let i=NAV.touched.length-1; i>=0; i--) {
    const k=NAV.touched[i], d=NAV.dist[k]*NAV.cell/10;
    if (d>=minD && d<=maxD*1.6) return navCenter(k,[0,0]);
  }
  return navCenter(NAV.touched.at(-1) ?? NAV.walk[0], [0,0]);
}

/* ---------------- supplies ---------------- */
// r: search radius; pass 0 to search the whole city (there are only a few dozen supplies)
function nearestSupply(kind, x, z, r = 12) {
  let best = null, bd = 1e9;
  for (const s of r ? nearbyWorld('supplies', x, z, r) : WORLD.supplies) { if (s.kind !== kind) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
  return best ? { s: best, d: bd } : null;
}
function updateSupplies(dt) {
  for (const s of WORLD.supplies) {
    s.cd = Math.max(0, (s.cd || 0) - dt);
    if (GAME.state !== 'playing' || PLAYER.dead) continue;
    const d = Math.hypot(s.x - PLAYER.x, s.z - PLAYER.z, PLAYER.y);
    if (s.kind === 'cache' && s.cd <= 0 && d < 1.9) {
      const before = PLAYER.hp;
      supplyRefill(); s.cd = 70; AUD.pickup('cache');
      const heal = Math.ceil(PLAYER.hp-before);
      GAME.toast('SUPPLY CACHE  +ARROWS'+(heal ? '  +'+heal+' HP' : ''), '#ffb52e');
      gearReceipt([2.4,1.6,.5]);
      burst(s.x,1,s.z,18,[2.4,1.6,.5],2.6,.5,.055,0,2,1);
    }
  }
  const t = nearestSupply('terminal', PLAYER.x, PLAYER.z);
  GAME.nearTerminal = GAME.intermission && GAME.wave > 0 && PLAYER.y < 2.2 && t && t.d < 2.6 ? t.s : null;
}
function drawSupplies(time) {
  for (const s of nearbyWorld('supplies', PLAYER.x, PLAYER.z, 92)) {
    if (Math.abs(s.x - PLAYER.x) > 90 || Math.abs(s.z - PLAYER.z) > 90) continue;
    if (s.kind === 'cache') {
      const on = !s.cd, k = on ? .71+.17*Math.sin(time*3+s.x) : .055;
      const d2 = (s.x-PLAYER.x)**2 + (s.z-PLAYER.z)**2;
      const amber = [1,.52,.103];
      drawItem(MESH.cyl,M4.trs(poolM(),s.x+.555,1.757,s.z-.31,0,0,0,.080,.148,.080),amber,[2.4*k,1.24*k,.24*k]);
      if (d2<324) {
        // The existing 70-second cooldown is the sole input to this gauge.
        const fill = on ? 5 : 5*(1-s.cd/70);
        for (let i=0;i<5;i++) {
          const intensity = on ? k : .025+.34*clamp(fill-i,0,1);
          for (const side of [-1,1])
            drawItem(MESH.box,M4.trs(poolM(),s.x+(i-2)*side*.086,.791,s.z+side*.516,0,0,0,.069,.043,.008),
                     on ? amber : KIT.coal,[2*intensity,1.1*intensity,.20*intensity]);
        }
      }
    } else {
      const on = GAME.intermission, k = on ? 0.7 + 0.3 * Math.sin(time * 5) : 0.2;
      const d2 = (s.x-PLAYER.x)**2 + (s.z-PLAYER.z)**2;
      const ry=s.ry||0;
      if (d2<324) {
        const y=1.539+.337*Math.sin(time*1.9+s.x);
        drawItem(MESH.box,M4.trs(poolM(),s.x+Math.sin(ry)*.455,y,s.z+Math.cos(ry)*.455,0,ry,0,.843,.009,.004),
                 NEON.cyan,[.18*k,1.35*k,1.92*k]);
      }
      if (on) {
        drawItem(MESH.ring,M4.trs(poolM(),s.x,2.86+.055*Math.sin(time*2),s.z,0,time,0,.569,.225,.569),NEON.cyan,[.18*k,1.35*k,1.92*k]);
        drawItem(MESH.cyl,M4.trs(poolM(),s.x,2.435,s.z,0,0,0,.133,.039,.133),NEON.cyan,[.18*k,1.35*k,1.92*k]);
      }
    }
  }
}

/* ---------------- ambient emitters: steam vents, burn barrels, rain splashes ---------------- */
function updateAmbient(dt) {
  const px = PLAYER.x, pz = PLAYER.z;
  const water=GAME.state!=='title'&&!WORLD.labGround&&Math.max(...THEME.fountain)>0;
  AUD.fountain(water?clamp((17-Math.hypot(px,pz))*.114,0,1):0,GAME.time);
  AUD.harbour(GAME.state === 'title' ? 0 : clamp((px - 150) / 30, 0, 1) * clamp((60 - Math.abs(pz + 4)) / 20, 0, 1), dt);   // water, horns, cranes near the Docks
  // steam vents breathe: a steady plume that swells in pulses, billows as it rises, leans with the wind,
  // takes the colour of the night air, and hangs thicker in the cold
  const wx = WX.flowX * 1.4, wz = WX.flowZ * 1.4, cold = 1 + 0.8 * WX.snow, fc = THEME.fog;
  const stc=fc.map((v,i)=>v*.63+THEME.ambHi[i]*.47+THEME.sun[i]*.055+.029);
  const steamNear = nearbyWorld('steam', px, pz, 52);
  for (let i = 0; i < steamNear.length; i++) {
    const s = steamNear[i];
    if (Math.abs(s[0] - px) > 50 || Math.abs(s[2] - pz) > 50) continue;
    const pulse = 0.55 + 0.9 * Math.max(0, Math.sin(GAME.time * 0.8 + i * 2.3)) ** 2;
    const counter=s[1]>.85,shaft=counter?.34:1;
    if(!counter&&SETTINGS.quality>1&&STEAM.state==='ready'){
      pushSteam(s,dt);
      continue;
    }
    if(fxRand()<dt*30*pulse*cold){
      const drift=Math.sin(GAME.time*1.61+s[0])*.16;
      fxVapour(s[0]+fxRange(-.23,.23)*shaft,s[1]+.065,s[2]+fxRange(-.15,.15)*shaft,
        (fxRange(-.28,.28)+(counter?0:wx*.47)+drift)*shaft,fxRange(1.19,2.11)*(.72+.37*pulse)*(counter?.61:1),
        (fxRange(-.19,.19)+(counter?0:wz*.47))*shaft,fxRange(1.6,3.08)*(counter?.68:1),fxRange(.29,.57)*shaft,
        1.12*cold*shaft,stc,(counter?.142:.209)*Math.min(cold,1.45),!counter);
    }
    if(fxRand()<dt*5*cold)fxVapour(s[0]+fxRange(-.74,.74)*shaft,s[1]+.086,s[2]+fxRange(-.73,.73)*shaft,
      (fxRange(-.35,.35)+(counter?0:wx*.67))*shaft,fxRange(.04,.25),(fxRange(-.25,.25)+(counter?0:wz*.67))*shaft,fxRange(2.1,3.7),fxRange(.68,1.16)*shaft,
      .49*shaft,stc,counter?.017:.084,false);
  }
  // Persistent combustion is drawn in fxCombustion. Airborne particles follow gusts.
  for (const f of nearbyWorld('fires', px, pz, 52)) fxFireAir(f.x, f.y, f.z, 1, dt);
  // cherry blossom petals drifting down from nearby canopies
  for (const t of nearbyWorld('petals', px, pz, 48)) {
    const dx = t[0] - px, dz = t[2] - pz; if (dx * dx + dz * dz > 45 * 45) continue;
    if (Math.random() < dt * 7) { const a = Math.random() * TAU, r = Math.random() * t[3];
      emit(t[0] + Math.cos(a) * r, t[1] + rand(-0.4, 0.3), t[2] + Math.sin(a) * r, rand(0.2, 0.7) + wx * 1.28, rand(-0.5, -0.2), rand(-0.3, 0.3) + wz * 1.28, rand(5, 8), [1.0, 0.5 + Math.random() * 0.15, 0.68], rand(0.04, 0.07), 0.25, 0.9, 0, 0.95); }
  }
  // wading through a pond: little splashes round the ankles
  if (PLAYER.y < 0.05 && inPond(px, pz) && Math.hypot(PLAYER.vx, PLAYER.vz) > 1 && Math.random() < dt * 24)
    emit(px + rand(-0.3, 0.3), 0.05, pz + rand(-0.3, 0.3), rand(-0.8, 0.8), rand(1, 2), rand(-0.8, 0.8), 0.35, [0.45, 0.55, 0.62], 0.04, 9, 0, 0, 0.7);
  // Keep the distant impacts on elevated decks. At street level the
  // near field and the ripple shader now share their impacts.
  const n = THEME.rain * wxRainK() * 1.4 * dt * 90;   // splashes follow the weather
  for (let i = 0; i < n; i++) {
    if (Math.random() > n - i) break;
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 14, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
    const rc = THEME.rainCol;
    const y=groundAt(x,z,PLAYER.y,.045);
    const covered=(r<8.2&&Math.abs(y)<.04)||shelteredAt(x,y,z);
    for (let k=0;k<2;k++){
      // Consume the same random draws for sheltered surfaces.
      const vx=rand(-.6,.6), vy=rand(.8,1.6), vz=rand(-.6,.6);
      if (!covered) emit(x,y+.028,z,vx+WX.flowX*.36,vy,vz+WX.flowZ*.36,.115+vy*.046,
        [rc[0]*.61,rc[1]*.64,rc[2]*.68],k?.024:.039,10,1.7,0,.75);
    }
  }
}

/* ---------------- minimap ---------------- */
const MINI = { cv: null, scale: 2 };
function buildMinimap() {
  const s = MINI.scale, W = Math.ceil((WORLD_BOUNDS.x1 + 2 - NAV.x0) * s), H = Math.ceil((WORLD_BOUNDS.z1 + 2 - NAV.z0) * s);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const img = x.createImageData(W, H), D = img.data;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const k = navIdx(NAV.x0 + (px + 0.5) / s, NAV.z0 + (py + 0.5) / s); if (k < 0 || NAV.block[k]) continue;
    const o = (py * W + px) * 4; D[o] = 46; D[o + 1] = 54; D[o + 2] = 66; D[o + 3] = 235;
  }
  x.putImageData(img, 0, 0);
  // building edges read better with a soft outline
  x.globalCompositeOperation = 'destination-over'; x.shadowColor = 'rgba(120,200,255,0.5)'; x.shadowBlur = 3; x.drawImage(cv, 0, 0);
  x.globalCompositeOperation='source-over'; x.shadowBlur=0;
  sakuraMap(x,s);
  MINI.cv = cv;
}
function drawMinimap(hx, W, H, time, compact=false) {
  if (!MINI.cv || GAME.state === 'title') return;
  const R=compact?clamp(Math.min(W,H)*.075,43,76):clamp(Math.min(W,H)*.11,58,92);
  const cx=24+R, cy=(compact?70:98)+R, scale=compact?.75:.9, s=MINI.scale*scale;
  hx.save();
  hx.beginPath(); hx.arc(cx, cy, R, 0, TAU); hx.fillStyle = 'rgba(6,8,14,0.72)'; hx.fill(); hx.clip();
  hx.save();
  hx.translate(cx, cy); hx.rotate(PLAYER.yaw); hx.scale(s / MINI.scale, s / MINI.scale);
  { // only the part of the map that can show inside the ring (the clip hides the rest): a crop with a wide margin, not the whole city
    const ms = MINI.scale, cv = MINI.cv, half = Math.ceil(R / scale) + 16, mx = (PLAYER.x - NAV.x0) * ms, mz = (PLAYER.z - NAV.z0) * ms;
    const sx = Math.max(0, Math.floor(mx - half)), sz = Math.max(0, Math.floor(mz - half)), sw = Math.min(cv.width, Math.ceil(mx + half)) - sx, sh = Math.min(cv.height, Math.ceil(mz + half)) - sz;
    if (sw > 0 && sh > 0) hx.drawImage(cv, sx, sz, sw, sh, (NAV.x0 - PLAYER.x) * ms + sx, (NAV.z0 - PLAYER.z) * ms + sz, sw, sh);
  }
  mapGlassBays(hx,MINI.scale);
  drawUpperMap(hx,MINI.scale);
  hx.restore(); // Return to the HUD transform for icons and the player marker.
  const cy_ = Math.cos(PLAYER.yaw), sy_ = Math.sin(PLAYER.yaw);
  const map = (x, z) => { const dx = (x - PLAYER.x) * s, dz = (z - PLAYER.z) * s; return [cx + dx * cy_ - dz * sy_, cy + dx * sy_ + dz * cy_]; };
  hx.beginPath(); hx.arc(cx, cy, R, 0, TAU); hx.clip();
  drawAlarmMap(hx,map,s,R);
  const cull = R / s + 6;   // past this (in metres) a dot can't reach the ring, so it isn't drawn at all
  for (const sp of WORLD.supplies) {
    if (Math.abs(sp.x - PLAYER.x) > cull || Math.abs(sp.z - PLAYER.z) > cull) continue;
    const [x, y] = map(sp.x, sp.z);
    if (sp.kind === 'terminal') { hx.fillStyle = GAME.intermission ? '#29e7ff' : 'rgba(41,231,255,0.45)'; hx.fillRect(x - 3.5, y - 3.5, 7, 7); }
    else { hx.fillStyle = sp.cd > 0 ? 'rgba(255,181,46,0.3)' : '#ffb52e'; hx.beginPath(); hx.moveTo(x, y - 4); hx.lineTo(x + 4, y); hx.lineTo(x, y + 4); hx.lineTo(x - 4, y); hx.fill(); }
  }
  mapSpent(hx,map);
  for (const p of PICKUPS) {
    const [x,y] = map(p.x,p.z);
    if (p.kind === 'health') {
      hx.fillStyle = '#6dff9a'; hx.fillRect(x-3,y-1,6,2); hx.fillRect(x-1,y-3,2,6);
    } else {
      hx.fillStyle = p.at ? rgbHex(ARROWS[p.at].color) : '#ffd23a'; hx.fillRect(x-1.5,y-1.5,3,3);
    }
  }
  for (const z of ZOMBIES) { if (z.dead || Math.abs(z.x - PLAYER.x) > cull || Math.abs(z.z - PLAYER.z) > cull) continue; const [x, y] = map(z.x, z.z); hx.fillStyle = z.signal?'#ffd086':z.type === 'boss' ? '#ff3df0' : z.type === 'brute' ? '#ff6b3d' : '#ff3040'; const r = z.type === 'boss' ? 4.5 : z.type === 'brute' ? 3 : 2.2; hx.beginPath(); hx.arc(x, y, r, 0, TAU); hx.fill(); }
  // Radio direction only at the rim. No aim markers through walls.
  if(GAME.finishPursuit)for(const z of ZOMBIES){
    if(z.dead||z.signal||z.sleep>0)continue;
    const [x,y]=map(z.x,z.z),dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy);
    if(r<13*s)continue;
    const pulse=(GAME.playT*.66)%1;
    hx.save();hx.translate(cx,cy);hx.rotate(Math.atan2(dy,dx));
    hx.strokeStyle='rgba(255,112,84,'+(1-.84*pulse)+')';hx.lineWidth=1.55;
    hx.beginPath();
    if(r<R-7)hx.arc(r,0,3.2+7*pulse,0,TAU);
    else {hx.moveTo(R-9,-4);hx.lineTo(R-3,0);hx.lineTo(R-9,4)}
    hx.stroke();hx.restore();
  }
  drawObjectiveMinimap(hx, map, cx, cy, R, time);
  hx.restore();
  // player + ring
  hx.fillStyle = '#ffffff'; hx.beginPath(); hx.moveTo(cx, cy - 6); hx.lineTo(cx + 4.5, cy + 5); hx.lineTo(cx, cy + 2.5); hx.lineTo(cx - 4.5, cy + 5); hx.fill();
  hx.save();
  hx.strokeStyle = '#8fc5d589'; hx.lineWidth = 1.5; hx.beginPath(); hx.arc(cx,cy,R,0,TAU); hx.stroke();
  hx.strokeStyle = '#d9eff9'; hx.lineWidth = 2; hx.beginPath();
  for (let i=0;i<4;i++) {
    const a = i*Math.PI/2;
    hx.moveTo(cx+Math.cos(a)*(R+1),cy+Math.sin(a)*(R+1));
    hx.lineTo(cx+Math.cos(a)*(R+5),cy+Math.sin(a)*(R+5));
  }
  hx.stroke();
  hx.font = '600 11px "IBM Plex Mono", monospace'; hx.textAlign = 'center'; hx.textBaseline = 'middle';
  const label = districtAt(PLAYER.x,PLAYER.z).name, width = Math.min(R*2+12, hx.measureText(label).width+14);
  hx.fillStyle = '#081526df'; hx.fillRect(cx-width/2,cy+R+9,width,19);
  hx.fillStyle = '#deefff'; hx.fillText(label,cx,cy+R+18.5,width-10);
  // N marker
  const nx = cx + Math.sin(PLAYER.yaw) * (R - 8), ny = cy - Math.cos(PLAYER.yaw) * (R - 8);
  hx.fillStyle = '#effaff'; hx.fillText('N', nx, ny);
  hx.restore();
}
// on-screen pointer to the nearest armory terminal during an intermission
function drawObjective(hx, W, H) {
  if (!GAME.intermission || GAME.state !== 'playing' || GAME.wave < 1) return;
  const t = nearestSupply('terminal', PLAYER.x, PLAYER.z, 0); if (!t) return;
  const cx = W / 2, cy = H / 2;
  const ang = Math.atan2(t.s.x - PLAYER.x, t.s.z - PLAYER.z), fwd = Math.atan2(-Math.sin(PLAYER.yaw), -Math.cos(PLAYER.yaw));
  let rel = ang - fwd; rel = ((rel + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const R = Math.min(W, H) * 0.3, a = -rel - Math.PI / 2;
  const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
  hx.save(); hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.font = '600 13px "IBM Plex Mono", monospace';
  if (!GAME.nearTerminal) {
    const upper = GAME.bannerT > 0 && y < H*.39 && Math.abs(x-cx) < W*.27;
    const py = upper ? Math.max(104,H*.15) : y;
    hx.save(); hx.translate(x,py); hx.rotate(a+Math.PI/2);
    hx.fillStyle = '#29e7ff'; hx.strokeStyle = '#0a2133'; hx.lineWidth = 2;
    hx.beginPath(); hx.moveTo(0,-12); hx.lineTo(9,6); hx.lineTo(0,1); hx.lineTo(-9,6); hx.closePath(); hx.stroke(); hx.fill(); hx.restore();
    const ly = upper ? py - 20 : py + 22;
    hx.fillStyle = '#081625da'; hx.fillRect(x-57,ly-10,114,20);
    hx.fillStyle = '#92ecff'; hx.fillText(`ARMORY ${Math.round(t.d)} m`, x, ly);
  }
  const prompt = GAME.nearTerminal ? 'E · OPEN ARMORY' : 'SPEND SCRAP AT AN ARMORY TERMINAL';
  const w = Math.min(W*.46,hx.measureText(prompt).width+26);
  hx.fillStyle = '#081625da'; hx.fillRect(cx-w/2,H-58,w,28);
  hx.fillStyle = GAME.nearTerminal ? '#71f4ff' : '#d9eefe'; hx.fillText(prompt,cx,H-44,w-20);
  hx.restore();
}
