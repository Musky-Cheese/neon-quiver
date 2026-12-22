/* ============================================================
   Walk-in shop interiors. Every ground-floor shop in the plaza ring is a real room:
   one shell (floor, walls, ceiling, glass shopfront) plus a kit of furniture and goods,
   laid out per shop type so what is inside matches the sign outside.
   Local frame: a runs along the facade (door at a = 0), dd runs into the room (0 = shopfront, D = back wall).
   ============================================================ */
const SHOP_DEFS = {
  ramen:    { sign: 'RAMEN', st: 'font', wall: [0.3, 0.16, 0.1], floor: [0.14, 0.1, 0.08], glow: [1, 0.55, 0.25], fmat: 13, wmat: 16, ceil: [0.06, 0.06, 0.07] },
  clinic:   { sign: 'CLONE CLINIC', st: 'font', wall: [0.55, 0.6, 0.62], floor: [0.3, 0.33, 0.34], glow: [0.4, 1, 0.95], fmat: 21, wmat: 20, ceil: [0.55, 0.57, 0.58] },
  pawn:     { sign: 'PAWN + CHIPS', st: 'panel', wall: [0.2, 0.17, 0.2], floor: [0.12, 0.11, 0.1], glow: [1, 0.75, 0.3], fmat: 16, wmat: 16, ceil: [0.06, 0.06, 0.07] },
  conbini:  { sign: 'OPEN 25H', st: 'seg', wall: [0.6, 0.61, 0.58], floor: [0.46, 0.47, 0.46], glow: [0.85, 0.95, 1], fmat: 21, wmat: 20, ceil: [0.55, 0.56, 0.57] },
  bar:      { sign: 'SYNTH BAR', st: 'font', wall: [0.09, 0.05, 0.07], floor: [0.13, 0.075, 0.05], glow: [1, 0.25, 0.65], fmat: 13, wmat: 13, ceil: [0.04, 0.03, 0.03] },
  lucky:    { sign: 'LUCKY 88', st: 'seg', wall: [0.2, 0.035, 0.03], floor: [0.12, 0.05, 0.04], glow: [1, 0.4, 0.15], fmat: 15, wmat: 20, ceil: [0.08, 0.02, 0.02] },
  cafe:     { sign: 'DATA CAFE', st: 'panel', wall: [0.34, 0.25, 0.18], floor: [0.22, 0.14, 0.08], glow: [1, 0.72, 0.42], fmat: 13, wmat: 20, ceil: [0.3, 0.25, 0.2] },
  volt:     { sign: 'VOLT', st: 'seg', wall: [0.13, 0.14, 0.17], floor: [0.24, 0.25, 0.27], glow: [0.35, 0.85, 1], fmat: 21, wmat: 20, ceil: [0.45, 0.46, 0.5] },
  memory:   { sign: 'MEMORY SHOP', st: 'panel', wall: [0.07, 0.07, 0.11], floor: [0.1, 0.1, 0.13], glow: [0.75, 0.4, 1], fmat: 15, wmat: 8, ceil: [0.05, 0.05, 0.07] },
  hotel:    { sign: 'HOTEL ORBIT', st: 'panel', wall: [0.42, 0.35, 0.26], floor: [0.9, 0.86, 0.8], glow: [1, 0.8, 0.5], fmat: 10, wmat: 20, ceil: [0.62, 0.58, 0.52] },
  karaoke:  { sign: 'KARAOKE', st: 'font', wall: [0.14, 0.05, 0.18], floor: [0.08, 0.05, 0.1], glow: [0.85, 0.3, 1], fmat: 15, wmat: 20, ceil: [0.05, 0.03, 0.06] },
  cyberdoc: { sign: 'CYBERDOC', st: 'seg', wall: [0.44, 0.48, 0.5], floor: [0.27, 0.29, 0.3], glow: [0.5, 1, 0.75], fmat: 21, wmat: 20, ceil: [0.5, 0.53, 0.55] },
  diner:    { sign: 'KAIJU NOODLE', st: 'font', wall: [0.5, 0.12, 0.1], floor: [0.4, 0.39, 0.36], glow: [1, 0.85, 0.6], fmat: 22, wmat: 20, ceil: [0.55, 0.55, 0.53] },
  grocer:   { sign: 'FRESH MARKET', st: 'font', wall: [0.45, 0.43, 0.38], floor: [0.35, 0.34, 0.32], glow: [0.6, 1, 0.4], fmat: 21, wmat: 20, ceil: [0.4, 0.4, 0.38] },
  herbal:   { sign: 'HERBALIST', st: 'font', wall: [0.28, 0.18, 0.1], floor: [0.16, 0.1, 0.06], glow: [1, 0.6, 0.2], fmat: 13, wmat: 13, ceil: [0.08, 0.05, 0.03] },
  hardware: { sign: 'HARDWARE', st: 'panel', wall: [0.5, 0.5, 0.48], floor: [0.3, 0.3, 0.29], glow: [1, 0.85, 0.4], fmat: 16, wmat: 20, ceil: [0.4, 0.4, 0.4] },
  kiosk:    { sign: 'MART', st: 'panel', wall: [.35,.39,.36], floor: [.26,.27,.25], glow: [.24,.6,.55], fmat: 21, wmat: 20, ceil: [.29,.32,.3] },
  tattoo:   { sign: 'INK + STEEL', st: 'font', wall: [0.09, 0.08, 0.08], floor: [0.13, 0.1, 0.09], glow: [1, 0.3, 0.2], fmat: 13, wmat: 13, ceil: [0.04, 0.04, 0.04] },
};
const SHOP_ORDER = ['ramen', 'conbini', 'bar', 'pawn', 'cafe', 'hotel', 'clinic', 'volt', 'karaoke', 'cyberdoc', 'diner', 'memory', 'tattoo', 'lucky'];
const MARKET_ORDER = ['grocer', 'diner', 'herbal', 'bar', 'ramen', 'lucky', 'cafe', 'karaoke', 'conbini', 'tattoo', 'grocer', 'herbal'];

/* a stand-alone walk-in room (for buildings outside the plaza ring): facade point fx,fz, th = rotation of the room frame */
function makeRoom(g, gCast, fx, fz, th, W, D, RH, type, seed, solidFn) {
  const ca = Math.cos(th), sa = Math.sin(th), ax = Math.abs(ca) > 0.5, Mm = M4.create();
  const wp = (a, dd) => [fx + a * ca + dd * sa, fz - a * sa + dd * ca];
  const bx = (G, a, dd, y, sA, sD, sy, c, e = 0, mat = 16) => { const [x, z] = wp(a, dd); G.box(M4.trs(Mm, x, y, z, 0, 0, 0, ax ? sA : sD, sy, ax ? sD : sA), c, e, mat); };
  const L = { g, W, D, RH, R: mulberry(seed), wp,
    Bl: (...q) => bx(g, ...q), BlP: (...q) => {bx(gCast,...q);return gCast;},
    Sl: (a0, a1, d0, d1, y0, y1) => { const [xa, za] = wp(a0, d0), [xb, zb] = wp(a1, d1); solidFn(Math.min(xa, xb), Math.max(xa, xb), y0, y1, Math.min(za, zb), Math.max(za, zb)); },
    M: (a, dd, y, ry = 0, rx = 0, rz = 0) => { const [x, z] = wp(a, dd); return M4.trs(Mm, x, y, z, rx, th + ry, rz, 1, 1, 1); },
    MS: (a, dd, y, ry, sx, sy, sz, rx = 0, rz = 0) => { const [x, z] = wp(a, dd); return M4.trs(Mm, x, y, z, rx, th + ry, rz, sx, sy, sz); },
    glass: (a, dd, y, sA, sD, sy, c) => { const [x, z] = wp(a, dd); WORLD.glass.push({ m: M4.trs(M4.create(), x, y, z, 0, th, 0, sA, sy, sD), c,inside:dd>.22 }); },
    halo: (a, dd, y, s, c) => { const [x, z] = wp(a, dd); WORLD.halos.push({ p: [x, y, z], s, c }); },
    light: (a, dd, y, r, c, daylight) => { const [x, z] = wp(a, dd); WORLD.lights.push({ p: [x, y, z], r, c, shop: true, room:type, daylight }); } };
  { const [xa, za] = wp(-W / 2, 0.3), [xb, zb] = wp(W / 2, D); WORLD.indoor.push({ x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb), y1: RH }); }
  const start = GEO_EMIT?.length;
  propShopInterior(L, type);
  if (GEO_EMIT) for (let j=start;j<GEO_EMIT.length;j++) GEO_EMIT[j].room=type;
}

/* shared shell detail + dispatch; the legacy ramen / clinic / pawn rooms still draw their own furniture in props.js */
function interiorKit(L, type) {
  const { g, Bl, Sl, W, D, RH, R, light, halo, M, MS } = L, T = SHOP_DEFS[type];
  const rr = (a, b) => a + R() * (b - a), pk = (a) => a[Math.floor(R() * a.length)];
  const K = {};
  const iron=[.043,.054,.069], chrome=[.38,.406,.424], brass=[.64,.379,.102],
    ivory=[.702,.707,.679], oak=[.167,.085,.036], rubber=[.021,.023,.032], both=[-1,1];
  K.finish={iron,chrome,brass,ivory,oak,rubber,both};
  // A sign with a physical surround. All depths below are measured to its front.
  K.print=(key,a,d,y,w,h,trim=iron,gain=1)=>{
    K.box(a,d+.046,y,w+.108,.08,h+.108,trim,0,4);
    roomFace(L,type,key,a,d,y,w,h,0,gain);
  };
  K.mount=(a,d,y,w,h,c=chrome)=>{
    K.cyl(a,d,.059,.22,.091,iron,0,4,10);
    K.cyl(a,d,y*.5,.034,y,c,0,4,7);
    K.box(a,d,y,w,.061,h,iron,0,4);
  };
  K.box = (a, dd, y, sa, sd, sy, c, e = 0, mat = 15, ry = 0, rx = 0, rz = 0) => g.box(MS(a, dd, y, ry, sa, sy, sd, rx, rz), c, e, mat);
  K.rb = (a, dd, y, sa, sd, sy, r, c, e = 0, mat = 15, ry = 0, rx = 0) => g.rbox(M(a, dd, y, ry, rx), sa, sy, sd, r, c, e, mat);
  K.cyl = (a, dd, y, rad, h, c, e = 0, mat = 4, seg = 10, rx = 0, ry = 0, rz = 0) => g.cyl(MS(a, dd, y, ry, rad * 2, h, rad * 2, rx, rz), c, e, mat, seg);
  K.lat = (a, dd, y, prof, c, e = 0, mat = 15, seg = 8) => g.lathe(M(a, dd, y, 0), prof, c, e, mat, seg);
  K.sph = (a, dd, y, r, c, e = 0, mat = 4, seg = 8) => g.sphere(MS(a, dd, y, 0, r * 2, r * 2, r * 2), c, e, mat, seg, 5);
  K.blob = (a, dd, y, rx, ry, rz, c, e = 0) => g.blob(M(a, dd, y, R() * 6), rx, ry, rz, 0.25, Math.floor(R() * 999), c, e, 14, 10, 7);
  const PK = [[0.8, 0.1, 0.08], [0.1, 0.32, 0.8], [0.95, 0.72, 0.1], [0.1, 0.52, 0.25], [0.88, 0.88, 0.84], [0.5, 0.1, 0.52], [0.95, 0.42, 0.1], [0.16, 0.16, 0.18], [0.25, 0.72, 0.85], [0.95, 0.5, 0.62]];
  const retail = type==='conbini' || type==='kiosk';
  K.ink=typeof shelfInk==='function'?shelfInk(L,type):null;
  K.pack = (a, dd, y, w, d, h, ry = 0) => { const c = pk(PK);
    if(K.ink&&ry===0){
      if(retail)return snackPack(K,a,dd,y,w,d,h);
      // Preserve the sequence of shelf placements and room lighting.
      if(h>.12&&R()<.7)pk(PK);
      return partCarton(K,a,dd,y,w,d,h);
    }
    if (retail) {
      const seam=[.73,.64,.47], ink=[.038,.032,.043];
      const finish=c.map(v=>v*.46);
      if (h>.21) {
        // Pinched snack pouches. Silhouettes are deliberately irregular
        // between the sealed edges. Extrude along the shelf's short axis.
        const a0=d*.41;
        g.extrude(M(a,dd,y,ry+Math.PI/2),[[-a0,0],[a0,0],[d*.52,h*.32],[a0,h*.84],[d*.49,h],[-d*.49,h],[-a0,h*.84],[-d*.52,h*.32]],w*.82,finish,0,15);
        K.box(a,dd,y+.96*h,w*.87,d,.036*h,seam,0,15,ry);
      } else {
        K.box(a,dd,y+h*.445,w*.84,d,h*.89,finish,0,15,ry);
        K.box(a,dd,y+h*.924,w*.62,d*.94,h*.145,finish,0,15,ry);
      }
      K.box(a,dd,y+h*.18,w*.89,d*.93,.066*h,seam,0,15,ry);
      // Contrasting seal and two offset strokes on the customer-facing sides.
      K.box(a,dd,y+h*.55,w*.88,d*.54,h*.33,seam,0,15,ry);
      K.box(a,dd,y+h*.56,w*.92,d*.33,h*.084,ink,0,15,ry);
      K.box(a,dd,y+h*.46,w*.92,d*.19,h*.034,ink,0,15,ry);
      return;
    }
    K.box(a, dd, y + h / 2, w, d, h, c, 0, 15, ry); if (h > 0.12 && R() < 0.7) K.box(a, dd, y + h * 0.62, w * 1.02, d * 1.02, h * 0.22, pk(PK), 0, 15, ry); };
  K.can = (a, dd, y, h = 0.12, c = pk(PK)) => {
    if (!retail) return K.cyl(a,dd,y+h/2,h*.28,h,c,0,4,7);
    if(K.ink){
      const r=.246*h;
      K.lat(a,dd,y,[[r*.9,0],[r,.036*h],[r,.87*h],[r*.821,h*.94],[r*.881,h]],K.finish.chrome,0,4,10);
      drinkBand(K,a,dd,y+.461*h,h*.8,r*1.061,dd>D-.9);
      return;
    }
    const r=h*.268, tin=[.47,.49,.52], lacquer=c.map(v=>v*.43);
    K.lat(a,dd,y,[[r*.89,0,tin],[r,h*.06,lacquer],[r,h*.4,lacquer],[r,h*.44,tin],[r,h*.56,tin],[r,h*.59,lacquer],[r,h*.87,lacquer],[r*.82,h*.93,tin],[r*.9,h,tin]],tin,0,4,7);
  };
  K.bottle = (a, dd, y, h, c, e = 0.25) => { const r = h * 0.13, n = h * 0.045; K.lat(a, dd, y, [[0, 0], [r, 0], [r, h * 0.6], [n * 1.15, h * 0.78], [n, h * 0.94], [n * 1.3, h * 0.95], [n * 1.3, h]], c, e, 10, 8); };
  // Shared glass-fronted cases. Leave the collision bounds to each store layout.
  K.coolers = (left, nf, fw) => {
    for (let i = 0; i < nf; i++) {
      const a = left + fw * (i + 0.5);
      const metal=[.087,.102,.116], face=D-.86;
      // The original front plate occluded both the stock and the shelves.
      K.box(a,D-.108,1.18,fw,.08,2.28,[.39,.55,.65],.43,15);
      for (const h of [.144,2.29]) K.box(a,D-.485,h,fw,.79,.152,metal,0,4);
      for(const s of [-1,1]){
        K.box(a+s*(fw/2-.023),D-.482,1.195,.043,.76,2.068,metal,0,4);
        K.box(a+s*(fw/2-.06),face+.08,1.195,.021,.032,2.028,[.56,.86,1],1.26,0);
      }
      K.box(a,face,2.29,fw-.11,.022,.034,i%2?[.12,.85,.67]:[.22,.63,.97],.72,0);
      K.cyl(a+fw*.39,face-.039,1.22,.019,.67,[.45,.51,.58],0,4,6);
      for(const y of [.92,1.51])K.box(a+fw*.39,face,y,.034,.11,.034,metal,0,4);
      for(let k=0;k<5;k++){
        const y=.281+.39*k;
        K.box(a,D-.508,y-.013,fw-.071,.619,.025,[.29,.32,.35],0,4);
        const c=PK[(i*3+k)%PK.length];
        for(let j=0;j<6;j++){
          if(R()<.11)continue;
          const pa=a+fw*((j+.5)/6-.5)*.89;
          if((i+k)%3!==1) K.bottle(pa,D-.65,y,.29,c,.095);
          else K.can(pa,D-.65,y,.172,c);
          if((i+k)%3!==1){
            if(K.ink)drinkBand(K,pa,D-.65,y+.114,.107,.0408,true);
            else K.cyl(pa,D-.65,y+.105,.041,.059,[.58,.54,.43],.06,15,7);
          }
        }
      }
      L.glass(a,face+.006,1.21,fw-.095,.014,1.95,[.22,.51,.6]);
    }
  };
  K.cup = (a, dd, y, h = 0.1, c = [0.85, 0.85, 0.82]) => K.lat(a, dd, y, [[0, 0], [h * 0.3, 0], [h * 0.42, h], [h * 0.38, h], [h * 0.26, h * 0.1]], c, 0, 15, 8);
  K.chair = (a,dd,ry,c) => {
    const q=new Site(0,0,0,0,'',g,M(a,dd,0,ry).slice());
    const seat=[.169,.069,.027],edge=[.211,.139,.087];
    q.round(0,.453,0,.446,.046,.432,.017,seat,13);
    q.round(0,.487,.014,.421,.031,.395,.012,c,15);
    for(const s of [-1,1]){
      const x=s*.184;
      q.wire([[x,.08,.192],[x,.409,.156],[x,.433,.129],[x,.433,-.162],
        [x,.398,-.171],[x,.081,-.209]],.017,iron,4,7);
      for(const z of [-.208,.192])q.post(x,.083,z,.021,.046,rubber,15,8);
      q.wire([[x,.351,-.18],[x,.51,-.187],[x,.807,-.211],[x,.882,-.218]],.015,chrome,4,7);
      q.post(x,.71,-.254,.014,.011,brass,4,7,Math.PI/2);
      q.post(x,.833,-.261,.014,.011,brass,4,7,Math.PI/2);
      q.box(0,.237,s*.19,.381,.024,.021,iron,4);
    }
    q.round(0,.773,-.221,.448,.193,.046,.014,seat,13,0,-.081);
    q.round(0,.774,-.189,.369,.157,.036,.017,c,15,0,-.081);
    q.box(0,.841,-.17,.32,.004,.007,edge,15);
  };
  K.stool = (a,dd,h,c) => {
    K.lat(a,dd,.061,[[.181,0],[.178,.027],[.149,.042],[.082,.048,chrome],
      [.042,.069],[.033,.092],[.029,h-.16,chrome],[.068,h-.111,iron],[.144,h-.085]],
    iron,0,4,12);
    K.lat(a,dd,h,[[.196,-.024,iron],[.201,-.008,chrome],[.211,.007,chrome],
      [.211,.015],[.208,.039],[.204,.047],[.211,.049],[.204,.057],[.188,.076],[.094,.083]],
      c,0,15,16);
  };
  K.table = (a,dd,r,h,top,legC=iron) => {
    K.lat(a,dd,h,[ [.846*r,-.055],[.947*r,-.054],[r,-.048],[r,-.022],
      [r,-.017,brass],[r,-.012],[.971*r,0] ],top,0,13,22);
    K.lat(a,dd,.06,[[r*.561,0],[r*.55,.018],[r*.456,.028],[.051,.039,chrome],[.036,.063],
      [.036,h-.159],[.056,h-.134],[r*.451,h-.111]],legC,0,4,14);
  };
  K.plant = (a,dd,s=1) => {
    K.lat(a,dd,.06,[[.151*s,0],[.164*s,.039],[.201*s,.341*s],[.224*s,.354*s],
      [.225*s,.398*s],[.203*s,.402*s],[.187*s,.362*s]], [.169,.132,.097],0,16,12);
    K.cyl(a,dd,.059+.364*s,.189*s,.013,[.062,.036,.016],0,17,12);
    // Keep both random draws from the old placeholder bush in the room seed.
    indoorLeaves(new Site(0,0,0,0,'',g,M(a,dd,.06,R()*6).slice()),s,mulberry(Math.floor(R()*999)));
    Sl(a-.25*s,a+.25*s,dd-.25*s,dd+.25*s,0,1.2*s);
  };
  K.screen = (a, dd, y, w, h, c, ry = 0, e = 1.6) => { K.box(a, dd, y, w + 0.06, 0.05, h + 0.06, [0.03, 0.03, 0.035], 0, 15, ry); K.box(a - 0.031 * Math.sin(ry), dd - 0.031 * Math.cos(ry), y, w, 0.01, h, c, e, 0, ry); };
  K.pendant = (a, dd, y, c) => { K.cyl(a, dd, (RH + y) / 2, 0.006, RH - y, [0.05, 0.05, 0.05], 0, 4, 4); K.lat(a, dd, y - 0.18, [[0.05, 0.19], [0.22, 0], [0.2, 0], [0.04, 0.17]], [0.08, 0.08, 0.09], 0, 4, 12); K.sph(a, dd, y - 0.12, 0.06, c, 4, 0, 6); halo(a, dd, y - 0.14, 0.9, [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4]); };
  K.tube = (a0, d0, y0, a1, d1, y1, r, c, e = 0) => { const p0 = L.wp(a0, d0), p1 = L.wp(a1, d1); g.tube([[p0[0], y0, p0[1]], [p1[0], y1, p1[1]]], [r, r], c, e, 4, 5, false); };
  K.booth = (a, dd, len, side, c) => {   // bench seat + back against a wall on 'side' (+1 = back toward +dd)
    K.rb(a, dd, 0.24, len, 0.55, 0.48, 0.05, [0.07, 0.06, 0.06], 0, 15); K.rb(a, dd, 0.5, len, 0.55, 0.12, 0.05, c, 0, 15);
    K.rb(a, dd + side * 0.24, 0.85, len, 0.14, 0.75, 0.06, c, 0, 15); Sl(a - len / 2, a + len / 2, dd - 0.28, dd + 0.28, 0, 0.55);
  };
  K.shelf = (ca, cd, len, dep, h, levels, axis, fill, twoSided = false, frame = [0.12, 0.12, 0.13]) => {
    const A = axis === 'a', sa = A ? len : dep, sd = A ? dep : len;
    for (const s of [-1, 1]) K.box(ca + (A ? s * len / 2 : 0), cd + (A ? 0 : s * len / 2), h / 2, A ? 0.04 : dep, A ? dep : 0.04, h, frame, 0, 4);
    if (twoSided) K.box(ca, cd, h / 2 + 0.05, A ? len : 0.03, A ? 0.03 : len, h - 0.1, frame, 0, 4);
    for (let i = 0; i < levels; i++) {
      const y = 0.1 + i * (h - 0.25) / Math.max(1, levels - 1) * (levels > 1 ? 1 : 0), clear = (h - 0.25) / Math.max(1, levels - 1) - 0.06;
      K.box(ca, cd, y, sa, sd, 0.025, frame, 0, 4);
      for (const side of twoSided ? [-1, 1] : [0]) {
        const off = side * dep / 4, n = Math.floor(len / 0.2);
        for (let k = 0; k < n; k++) { const t = -len / 2 + (k + 0.5) * len / n; fill(A ? ca + t : ca + off, A ? cd + off : cd + t, y + 0.013, Math.min(clear, 0.42), A ? 'a' : 'd', side, i); }
      }
    }
    Sl(ca - sa / 2, ca + sa / 2, cd - sd / 2, cd + sd / 2, 0, h);
  };
  K.scatter = (n,c=null) => {
    for(let i=0;i<n;i++){
      const a=rr(-W/2+.6,W/2-.6),dd=rr(.8,D-1),w=rr(.15,.3),h=rr(.2,.3),rot=rr(0,6);
      const q=new Site(0,0,0,0,'',g,M(a,dd,.064,rot).slice());
      const paper=c||[ivory,[.264,.225,.183],chrome][i%3];
      q.box(0,0,0,w,.004,h,paper,15);
      if(i%4===3)continue;
      q.box(-.043*w,.004,-.305*h,w*.664,.002,h*.119,i%2?iron:oak,15);
      for(let j=0;j<6;j++)q.box(-.069*w,.0035,h*(-.116+.066*j),
        w*(.58+.13*Math.sin(j*7.392+i)),.002,h*.023,iron,15);
    }
  };

  K.fluor = (a, dd, len, axis = 'd', c = [0.9, 0.97, 1]) => { K.box(a, dd, RH - 0.14, axis === 'a' ? len : 0.22, axis === 'a' ? 0.22 : len, 0.05, [0.2, 0.2, 0.22], 0, 4); K.box(a, dd, RH - 0.17, axis === 'a' ? len - 0.1 : 0.12, axis === 'a' ? 0.12 : len - 0.1, 0.02, c, SHOP_LIGHT[type] ? 1.33 : 3.2, 0); };

  /* ---- shell detail common to every room: baseboards, ceiling grid, exit sign, posters, vents, door frame, dust ---- */
  const trim = [T.wall[0] * 0.45, T.wall[1] * 0.45, T.wall[2] * 0.45];
  for (const s of [-1, 1]) K.box(s * (W / 2 - 0.07), D / 2, 0.06, 0.03, D - 0.1, 0.12, trim, 0, 15);
  K.box(0, D - 0.07, 0.06, W - 0.1, 0.03, 0.12, trim, 0, 15);
  for (let dd = 1.2; dd < D; dd += 1.2) K.box(0, dd, RH - 0.11, W - 0.1, 0.03, 0.02, [0.1, 0.1, 0.11], 0, 4);
  for (const s of [-1, 1]) K.box(s * 1.33, 0.08, 1.6, 0.1, 0.14, 3.2, [0.1, 0.1, 0.11], 0, 4);
  K.box(0, 0.08, 3.25, 2.76, 0.14, 0.1, [0.1, 0.1, 0.11], 0, 4);
  if (type!=='kiosk') K.box(0, 0.3, 3.05, 0.34, 0.03, 0.14, [0.1, 0.9, 0.3], 2.4, 0);  // exit sign over the door
  K.box(-W / 2 + 1.2, D - (type==='kiosk' ? .55 : .2), RH - 0.35, 0.7, 0.2, 0.3, [0.2, 0.2, 0.21], 0, 8);  // AC vent
  K.box(0, 0.5, 0.065, 1.4, 0.8, 0.008, [0.08, 0.07, 0.06], 0, 15);                        // entry mat
  if (type!=='kiosk' && R() < 0.8) K.box(-W / 2 + 0.035, rr(1.5, 2.5), 1.7, 0.012, 0.6, 0.85, pk(PK), 0.25, 15);   // faded poster
  K.scatter(3 + Math.floor(R() * 4));

  if(type==='clinic'){
    K.print('scan',0,D-.24,2.551,3.497,1.749,iron,1.04);
    const centre=D-1.6;
    K.cyl(0,centre,1.134,.221,1.821,[.059,.36,.372],.18,10,14);
    for(const side of both){
      K.box(side*.345,centre,1.146,.075,.703,1.856,chrome,0,4);
      K.box(side*.345,centre-.362,1.146,.051,.027,1.261,T.glow,.69,4);
      L.glass(0,centre+side*.36,1.133,.606,.022,1.762,[.12,.276,.327]);
      for(let j=0;j<6;j++){
        const a=side*(2.053+j*.426);
        K.box(a,D-.127,2.115,.366,.128,3.882,iron,0,4);
        K.box(a,D-.207,2.115,.243,.064,2.276,chrome,0,8);
        K.box(a,D-.253,2.727,.164,.05,.431,T.glow,.46,15);
      }
      for(const d of [3.63,5.37])for(const t of both)
        K.cyl(side*(W/2-1.2)+t*.361,d,.244,.047,.36,chrome);
    }
    for(let j=0;j<8;j++)K.cyl(0,centre,.348+j*.209,.253,.042,chrome,0,4,14);
  }
  const F = INTERIORS[type]; if (F) F(L, T, K, rr, pk, PK);
}

const INTERIORS = {
  /* ---- convenience store: fridges along the back, gondolas, a checkout by the door ---- */
  conbini(L, T, K, rr, pk, PK) {
    const { W, D, RH, Sl, light, halo, R } = L;
    const nf = Math.floor((W - 0.8) / 1.25), fw = (W - 0.8) / nf;
    K.coolers(-W / 2 + 0.4, nf, fw);
    Sl(-W / 2, W / 2, D - 0.9, D, 0, 2.4);
    const goods = (a, dd, y, clear, ax, side) => { if (R() < 0.1) return; const h = rr(0.12, Math.min(clear, 0.3)); if (R() < 0.3) { K.can(a, dd, y, 0.12); K.can(a + 0.07 * (ax === 'd'), dd + 0.07 * (ax === 'a'), y, 0.12); } else K.pack(a, dd, y, ax === 'a' ? 0.16 : 0.12, ax === 'a' ? 0.12 : 0.16, h); };
    const glen = D - 5;
    for (const s of [-1, 1]) K.shelf(s * 1.7, 3.0 + glen / 2, glen, 0.8, 1.55, 4, 'd', goods, true);
    K.shelf(-W / 2 + 0.3, 1.9 + (D - 3.2) / 2, D - 3.2, 0.5, 2.0, 5, 'd', goods);
    K.shelf(W / 2 - 0.3, 3.3 + (D - 4.6) / 2, D - 4.6, 0.5, 2.0, 5, 'd', goods);
    // checkout: counter, register, hot-food case, cigarettes behind
    const ca = W / 2 - 1.9;
    K.rb(ca, 1.9, 0.5, 0.75, 1.9, 1.0, 0.04, [0.8, 0.8, 0.78], 0, 15); K.box(ca, 1.9, 1.02, 0.85, 2.0, 0.04, [0.2, 0.2, 0.22], 0, 10); Sl(ca - 0.4, ca + 0.4, 0.95, 2.85, 0, 1.05);
    K.box(ca, 1.4, 1.14, 0.35, 0.3, 0.2, [0.12, 0.12, 0.13], 0, 15); K.screen(ca + 0.05, 1.45, 1.38, 0.28, 0.2, [0.3, 1, 0.6], -Math.PI / 2, 1.2);
    K.box(ca, 2.4, 1.28, 0.6, 0.55, 0.5, [1, 0.7, 0.35], 0.9, 10);
    for (let y = 1.2; y < 2.4; y += 0.28) for (let dd = 1.1; dd < 2.8; dd += 0.14) K.box(W / 2 - 0.2, dd, y, 0.12, 0.09, 0.14, pk(PK), 0.1, 15);
    K.box(W / 2 - 0.2, 1.95, 1.75, 0.3, 1.9, 1.35, [0.1, 0.1, 0.11], 0, 4); Sl(W / 2 - 0.4, W / 2, 1, 2.9, 0, 2.5);
    // magazine rack under the window
    K.box(-W / 2 + 2, 0.6, 0.45, 2.6, 0.35, 0.9, [0.15, 0.15, 0.16], 0, 4); Sl(-W / 2 + 0.7, -W / 2 + 3.3, 0.4, 0.8, 0, 0.9);
    for (let a = -W / 2 + 0.85; a < -W / 2 + 3.2; a += 0.24) K.box(a, 0.62, 0.95, 0.2, 0.02, 0.28, pk(PK), 0.15, 15, 0, -0.3);
    for (const a of [-2.6, 0, 2.6]) K.fluor(a, D / 2, D - 1.2);
    light(0, D * 0.35, RH - 0.5, 9, [1.5, 1.6, 1.7]); light(0, D * 0.8, RH - 0.5, 8, [1.2, 1.4, 1.6]);
    for (let i = 0; i < 6; i++) K.pack(rr(-1, 1), rr(1.5, D - 2), .062, 0.16, 0.12, 0.2, rr(0, 6));   // knocked off the shelves
    K.box(rr(-1, 1), rr(2, 4), 0.14, 0.45, 0.3, 0.28, [0.8, 0.1, 0.1], 0, 15, 0.4, 0, 1.4);            // dropped basket
  },

  /* ---- cocktail bar: long counter and back bar of bottles on the right, booths on the left ---- */
  bar(L, T, K, rr, pk, PK) {
    const { W, D, RH, Sl, light, halo, R } = L, ca = W / 2 - 2.2, d0 = 1.8, d1 = D - 0.7, len = d1 - d0, dm = (d0 + d1) / 2;
    const wood = [0.2, 0.09, 0.04], top = [0.32, 0.16, 0.07];
    K.rb(ca, dm, 0.52, 0.6, len, 1.04, 0.04, wood, 0, 13); K.rb(ca, dm, 1.07, 0.78, len + 0.1, 0.06, 0.02, top, 0, 13);
    K.box(ca - 0.31, dm, 0.1, 0.02, len, 0.04, T.glow, 2.2, 0);                                  // under-glow
    K.cyl(ca - 0.45, dm, 0.22, 0.02, len, [0.7, 0.6, 0.35], 0, 4, 6, Math.PI / 2);                // foot rail
    Sl(ca - 0.4, ca + 0.4, d0, d1, 0, 1.1);
    for (let dd = d0 + 0.5; dd < d1 - 0.3; dd += 0.95) K.stool(ca - 0.9, dd, 0.78, [0.5, 0.05, 0.12]);
    for (let dd = d0 + 0.4; dd < d1 - 0.2; dd += rr(0.4, 0.9)) R() < 0.5 ? K.cup(ca + rr(-0.15, 0.15), dd, 1.1, 0.12, [0.7, 0.8, 0.85]) : K.bottle(ca + rr(-0.1, 0.2), dd, 1.1, 0.3, pk(PK), 0.3);
    for (let i = 0; i < 3; i++) K.cyl(ca + 0.2, d0 + 0.8 + i * 0.25, 1.35, 0.025, 0.5, [0.75, 0.75, 0.78], 0, 4, 6);   // beer taps
    // back bar: cabinet, mirror, glass shelves of backlit bottles
    const ba = W / 2 - 0.25;
    K.box(ba, dm, 0.5, 0.45, len, 1.0, wood, 0, 13); K.box(ba + 0.2, dm, 1.95, 0.02, len - 0.2, 1.5, [0.5, 0.52, 0.55], 0, 10);
    for (const y of [1.3, 1.75, 2.2]) {
      K.box(ba, dm, y, 0.3, len - 0.3, 0.02, [0.6, 0.7, 0.75], 0.4, 10); K.box(ba + 0.12, dm, y + 0.02, 0.02, len - 0.3, 0.02, T.glow, 1.1, 0);
      for (let dd = d0 + 0.3; dd < d1 - 0.2; dd += rr(0.12, 0.18)) K.bottle(ba + rr(-0.06, 0.06), dd, y + 0.01, rr(0.26, 0.36), pk([[0.5, 0.25, 0.05], [0.1, 0.4, 0.15], [0.7, 0.7, 0.72], [0.35, 0.05, 0.05], [0.8, 0.6, 0.2], [0.1, 0.2, 0.5]]), 0.45);
    }
    Sl(ba - 0.25, W / 2, d0, d1, 0, 2.6);
    // booths along the left wall
    for (let dd = 2.2; dd < D - 1.2; dd += 2.3) {
      const a = -W / 2 + 0.95, bc = [0.35, 0.04, 0.08];
      K.booth(a, dd - 0.75, 1.5, -1, bc); K.booth(a, dd + 0.75, 1.5, 1, bc);
      K.box(a, dd, 0.72, 1.2, 0.7, 0.05, [0.08, 0.06, 0.05], 0, 13); K.box(a, dd, 0.36, 0.1, 0.1, 0.72, [0.1, 0.1, 0.1], 0, 4); Sl(a - 0.6, a + 0.6, dd - 0.35, dd + 0.35, 0, 0.75);
      K.cup(a + 0.2, dd, 0.745, 0.11, [0.7, 0.8, 0.85]); K.bottle(a - 0.2, dd + 0.1, 0.745, 0.28, [0.4, 0.2, 0.05]);
      K.pendant(a, dd, 1.9, [1, 0.6, 0.3]);
    }
    K.box(-.5,D-.065,2.4,2.69,.075,.74,[.05,.019,.045],0,4);
    shopBoard(L,-.5,D-.109,2.4,2.6,shopPanel('radio','SYNTH'),'bar');
    K.rb(-1.2,D-.5,.85,.9,.6,1.7,.12,[.21,.032,.065],.04,15);
    K.box(-1.2,D-.81,1.2,.71,.034,.63,[.038,.016,.034],0,4);
    for(let j=0;j<9;j++){
      const x=-1.49+j*.072, h=.16+.28*Math.pow(Math.sin(j*1.23),2);
      K.box(x,D-.836,1+h*.5,.045,.012,h,j<6?T.glow:[.26,.86,.91],.68,0);
      K.box(x,D-.811,.52,.028,.038,.55,[.13,.085,.055],0,4);
    }
    for(const y of [.9,1.5])K.box(-1.2,D-.84,y,.68,.018,.022,[1,.62,.2],.88,0);
    Sl(-1.65, -0.75, D - 0.8, D, 0, 1.7);   // jukebox
    for (let dd = d0 + 0.6; dd < d1; dd += 1.6) K.pendant(ca, dd, 2.1, [1, 0.7, 0.4]);
    light(ca, dm, 2.4, 9, [2.2, 1.2, 0.65]); light(-W / 2 + 1.5, D / 2, 2.2, 8, [T.glow[0] * 1.3, T.glow[1] * 1.3, T.glow[2] * 1.3]);
  },

  /* ---- slot parlour: rows of machines back to back, a cashier cage, red lanterns ---- */
  lucky(L, T, K, rr, pk, PK) {
    const {iron,brass,ivory,rubber}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L;
    const slot = (a, dd, fs) => {   // cabinet whose screen faces fs (+1 toward +a)
      K.rb(a, dd, 0.75, 0.6, 0.62, 1.5, 0.05, [0.5, 0.06, 0.08], 0, 11);
      K.box(a+fs*.302,dd,1.067,.042,.567,.48,rubber,0,4);
      roomFace(L,'lucky','reels',a+fs*.334,dd,1.082,.493,.333,-fs*Math.PI/2,.826);
      K.box(a,dd,1.59,.594,.61,.236,iron,0,4);
      for(const t of [-1,0,1])K.cyl(a+fs*.366,dd+t*.108,.764,.037,.036,t?brass:ivory,.34,4,7);
      K.box(a + fs * 0.31, dd, 1.62, 0.02, 0.55, 0.22, [1, 0.65, 0.18], .435, 4); K.box(a + fs * 0.36, dd, 0.72, 0.12, 0.56, 0.06, [0.15, 0.15, 0.16], 0, 4);
      K.stool(a + fs * 0.8, dd, 0.62, [0.5, 0.05, 0.05]); };
    for (let dd = 2.3; dd < D - 1.6; dd += 0.68) { slot(-0.32, dd, -1); slot(0.32, dd, 1); slot(-W / 2 + 0.35, dd, 1); }
    Sl(-0.62, 0.62, 1.95, D - 1.55, 0, 1.6); Sl(-W / 2, -W / 2 + 0.65, 1.95, D - 1.55, 0, 1.6);
    const ca = W / 2 - 1.2; K.box(ca, D - 1.4, 0.55, 1.6, 1.6, 1.1, [0.25, 0.2, 0.1], 0, 13);
    for (let k = 0; k < 7; k++) K.box(ca - 0.8 + k * 0.26, D - 2.21, 1.9, 0.02, 0.02, 1.6, [0.7, 0.6, 0.3], 0, 4);   // cage bars
    K.box(ca, D - 1.4, 2.72, 1.7, 1.7, 0.06, [0.3, 0.25, 0.12], 0, 4); Sl(ca - 0.85, ca + 0.85, D - 2.25, D - 0.5, 0, 2.7);
    for (let a = -W / 2 + 1; a < W / 2; a += 1.7) { K.cyl(a, D / 2, RH - 0.9, 0.24, 0.42, [1, 0.15, 0.1], 1.6, 15, 10); halo(a, D / 2, RH - 0.9, 1.2, [0.5, 0.08, 0.05]); }
    K.scatter(10, [0.8, 0.7, 0.3]);
    light(0, D * 0.4, RH - 0.6, 9, [1.8, 0.6, 0.3]); light(0, D * 0.8, RH - 0.6, 8, [1.5, 0.8, 0.3]);
  },

  /* ---- café: espresso counter across the back, pastry case, small tables with laptops ---- */
  cafe(L, T, K, rr, pk, PK) {
    const { W, D, RH, Sl, light, halo, R } = L, cd = D - 1.8, c0 = -W / 2 + 2.2, c1 = W / 2 - 0.5, cm = (c0 + c1) / 2, cl = c1 - c0;
    K.rb(cm, cd, 0.52, cl, 0.65, 1.04, 0.04, [0.25, 0.14, 0.07], 0, 13); K.box(cm, cd, 1.06, cl + 0.1, 0.75, 0.05, [0.72, 0.7, 0.66], 0, 16); Sl(c0, c1, cd - 0.38, cd + 0.38, 0, 1.1);
    K.rb(cm + 1, cd + 0.05, 1.3, 0.8, 0.45, 0.45, 0.05, [0.75, 0.75, 0.78], 0, 4); K.box(cm + 1, cd - 0.18, 1.35, 0.5, 0.02, 0.12, [1, 0.5, 0.2], 1.5, 0);   // espresso machine
    for (const o of [-0.2, 0.2]) K.cyl(cm + 1 + o, cd - 0.2, 1.15, 0.03, 0.08, [0.2, 0.2, 0.2], 0, 4, 6);
    K.cyl(cm + 1.7, cd, 1.25, 0.08, 0.35, [0.12, 0.12, 0.13], 0, 4, 10); K.lat(cm + 1.7, cd, 1.42, [[0.02, 0], [0.1, 0.18]], [0.3, 0.3, 0.32], 0, 10, 10);
    for (let k = 0; k < 4; k++) K.cup(cm + 0.1 + k * 0.08, cd + 0.1, 1.085 + k * 0.001, 0.09);
    L.glass(cm-.9,cd,1.3,1.3,.6,.45,[.425,.517,.464]); K.box(cm - 0.9, cd, 1.1, 1.25, 0.55, 0.03, [1, 0.85, 0.6], 1.2, 0);   // pastry case
    for (let k = 0; k < 6; k++) K.sph(cm - 1.4 + k * 0.2, cd + rr(-0.12, 0.12), 1.16, 0.06, pk([[0.7, 0.45, 0.2], [0.5, 0.25, 0.1], [0.9, 0.8, 0.6]]), 0, 15, 6);
    K.box(cm,D-.085,2.6,3.71,.075,.99,[.115,.072,.049],0,13);
    shopBoard(L,cm,D-.139,2.6,3.6,shopPanel('coffee','DATA'),'cafe');
    for(let i=0;i<15;i++)rr(.6,1); // retain the seed of the following shelf props
    for (let y = 1.2; y < 2.4; y += 0.45) { K.box(-W / 2 + 0.3, D - 1.3, y, 0.4, 1.8, 0.03, [0.3, 0.18, 0.08], 0, 13); for (let dd = D - 2.1; dd < D - 0.5; dd += 0.18) R() < 0.5 ? K.lat(-W / 2 + 0.3, dd, y + 0.015, [[0.05, 0], [0.05, 0.16], [0.03, 0.18], [0.035, 0.2]], pk([[0.6, 0.4, 0.2], [0.3, 0.2, 0.1], [0.5, 0.5, 0.5]]), 0, 10, 8) : K.pack(-W / 2 + 0.3, dd, y + 0.015, 0.13, 0.08, 0.2); }
    Sl(-W / 2, -W / 2 + 0.55, D - 2.3, D - 0.3, 0, 2.4);
    for (const [a, dd] of [[-2.3, 2.3], [2.3, 2.3], [-2.3, 4.3], [0.4, 3.4]]) {
      K.table(a, dd, 0.38, 0.74, [0.4, 0.26, 0.14]); Sl(a - 0.38, a + 0.38, dd - 0.38, dd + 0.38, 0, 0.75);
      K.chair(a - 0.62, dd, Math.PI / 2 * (R() < 0.3 ? 1.4 : 1), [0.1, 0.1, 0.11]); K.chair(a + 0.62, dd, -Math.PI / 2, [0.1, 0.1, 0.11]);
      if (R()<.7) coffeeNotebook(new Site(0,0,0,0,'',L.g,L.M(a,dd,.741,a<0?.256:-.213).slice()));
      K.cup(a + 0.2, dd - 0.1, 0.76, 0.09);
    }
    K.plant(-W / 2 + 0.5, 0.6, 1.2); K.plant(W / 2 - 0.5, 0.6, 1.1); K.plant(-W / 2 + 0.5, D - 2.6, 0.9);
    for (const [a, dd] of [[-2.3, 2.3], [2.3, 2.3], [-2.3, 4.3], [0.4, 3.4], [cm, cd]]) K.pendant(a, dd, 2.0, [1, 0.72, 0.4]);
    light(0, D * 0.35, 2.8, 8, [1.7, 1.1, 0.6]); light(cm, cd, 2.6, 7, [1.6, 1.05, 0.6]);
  },

  /* ---- electronics: a wall of screens, display tables of devices, pegboards of boxed gear ---- */
  volt(L, T, K, rr, pk, PK) {
    const {iron,rubber}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L;
    const hues = [[0.2, 0.7, 1], [1, 0.3, 0.6], [0.3, 1, 0.6], [1, 0.75, 0.25], [0.6, 0.4, 1], [0.9, 0.95, 1]];
    const nx = Math.floor((W - 1) / 1.2);
    for(let i=0;i<nx;i++)for(let j=0;j<3;j++){
      const a=-W/2+.5+(i+.5)*(W-1)/nx,y=.9+j*.85;
      K.box(a,D-.11,y,1.133,.079,.752,rubber,0,15);
      if((i+j)%5===0)K.box(a,D-.165,y,1.036,.039,.65,iron,0,10);
      else roomFace(L,'volt',(i+j)%3===0?'vitals':'sky',a,D-.169,y,1.038,.625,0,.896);
    }
    for (const s of [-1, 1]) {   // display tables
      const a = s * 1.6, dd = D / 2 - 0.3;
      K.rb(a, dd, 0.45, 1.1, 2.6, 0.9, 0.04, [0.85, 0.85, 0.86], 0, 15); K.box(a, dd, 0.91, 1.14, 2.64, 0.02, [0.05, 0.05, 0.06], 0, 10); Sl(a - 0.55, a + 0.55, dd - 1.3, dd + 1.3, 0, 0.92);
      for (let k = 0; k < 6; k++) { const pd = dd - 1.05 + k * 0.42; K.box(a - 0.2, pd, 0.93, 0.08, 0.16, 0.01, [0.05, 0.05, 0.06], 0, 4); K.box(a - 0.2, pd, 0.938, 0.07, 0.14, 0.004, pk(hues), 1.5, 0);
        K.box(a + 0.22, pd, 0.95, 0.24, 0.02, 0.17, [0.06, 0.06, 0.07], 0, 4, 0, -0.4); K.box(a + 0.22, pd - 0.012, 0.95, 0.21, 0.004, 0.14, pk(hues), 1.3, 0, 0, -0.4); }
    }
    for (const s of [-1, 1]) {   // pegboards of boxed gear and coiled cable
      const a = s * (W / 2 - 0.05); K.box(a, D / 2 - 0.5, 1.6, 0.03, D - 3, 2.2, [0.55, 0.5, 0.42], 0, 13);
      pegWall(K,a,D/2-.5,1.6,D-3,2.2,-s);
      for (let y = 0.8; y < 2.6; y += 0.4) for (let dd = 1.6; dd < D - 2; dd += 0.3) if (R() < 0.8) K.pack(a - s * 0.07, dd, y - 0.15, 0.1, 0.22, rr(0.2, 0.3));
      for (let k = 0; k < 3; k++) { const dd = 1.8 + k * 1.2; for (let t = 0; t < 3; t++) g_ring(K, a - s * 0.1, dd, 2.55 - t * 0.05); }
      Sl(a - 0.25, a + 0.25, 1.5, D - 2, 0, 2.7);
    }
    const ca = W / 2 - 1.5; K.rb(ca, 1.6, 0.5, 1.4, 0.7, 1.0, 0.04, [0.1, 0.1, 0.12], 0, 15); K.box(ca, 1.27, 0.2, 1.3, 0.02, 0.08, T.glow, 2, 0); Sl(ca - 0.7, ca + 0.7, 1.25, 1.95, 0, 1.05);
    K.screen(ca, 1.7, 1.25, 0.4, 0.28, [0.4, 0.9, 1], 0, 1.3);
    for (const a of [-2.5, 0, 2.5]) K.fluor(a, D / 2, D - 1.4, 'd', [0.85, 0.95, 1]);
    light(0, D * 0.4, RH - 0.5, 9, [1.2, 1.4, 1.8]); light(0, D - 1, 2, 7, [0.8, 1.1, 1.6]);
  },

  /* ---- memory shop: server racks with blinking LEDs, jars of glowing memory, a recliner rig ---- */
  memory(L, T, K, rr, pk, PK) {

    const { W, D, RH, Sl, light, halo, R } = L;
    const {iron,chrome,rubber,both}=K.finish;
    // The failed transfer runs from the chair into the server header.
    K.box(0,D-.498,2.315,W-.836,.847,.236,iron,0,4);
    K.box(0,D-.723,2.736,1.375,.51,.711,rubber,0,4);
    K.print('archive',0,D-.682,3.255,3.21,.804,chrome,.88);
    for(const s of both){
      K.box(s*1.208,D-.355,3.251,.108,.59,1.43,iron,0,4);
      K.box(s*.384,D/2+.036,.62,.113,1.213,.107,iron,0,4);
      K.box(s*.384,D/2+.351,.477,.102,.114,.314,chrome,0,4);
      K.box(s*(W/2-.118),D/2-.28,2.597,.21,D-3.34,.157,iron,0,4);
      for(const dd of [1.81,3.79,5.722])
        K.box(s*(W/2-.108),dd,1.674,.205,.076,1.86,iron,0,4);
      K.box(s*(W/2-.241),D/2-.28,2.587,.048,D-3.59,.066,T.glow,.76,4);
    }
    K.box(0,D/2-.08,.069,.893,2.01,.095,rubber,0,4);
    K.cyl(0,D/2-.2,.269,.17,.343,iron,0,4,10);
    const nr = Math.floor((W - 1) / 0.75);
    for (let i = 0; i < nr; i++) { const a = -W / 2 + 0.5 + (i + 0.5) * (W - 1) / nr;
      K.box(a, D - 0.5, 1.1, 0.66, 0.8, 2.2, [0.05, 0.05, 0.06], 0, 4);
      for (let y = 0.3; y < 2.1; y += 0.18) { K.box(a, D - 0.91, y, 0.58, 0.01, 0.12, [0.08, 0.08, 0.09], 0, 4); for (let k = 0; k < 3; k++) if (R() < 0.6) K.box(a - 0.2 + k * 0.06, D - 0.92, y, 0.02, 0.005, 0.02, pk([[0.3, 1, 0.4], [0.3, 0.7, 1], [1, 0.6, 0.2]]), 3, 0); } }
    Sl(-W / 2, W / 2, D - 0.95, D, 0, 2.3);
    for (const s of [-1, 1]) { const a = s * (W / 2 - 0.3);
      for (const y of [0.9, 1.5, 2.1]) { K.box(a, D / 2 - 0.3, y, 0.45, D - 3.6, 0.03, [0.3, 0.3, 0.33], 0, 4);
        for (let dd = 2; dd < D - 2; dd += 0.26) K.lat(a, dd, y + 0.015, [[0.07, 0], [0.07, 0.2], [0.05, 0.23], [0.05, 0.26]], pk([[0.75, 0.4, 1], [0.3, 0.9, 1], [1, 0.4, 0.7]]), R() < 0.8 ? 1.2 : 0.1, 10, 8); }
      Sl(a - 0.25, a + 0.25, 1.8, D - 2, 0, 2.3); }
    K.rb(0, D / 2 - 0.2, 0.55, 0.8, 1.9, 0.3, 0.1, [0.25, 0.25, 0.28], 0, 15, 0, 0.15); K.rb(0, D / 2 + 0.7, 0.9, 0.75, 0.4, 0.8, 0.1, [0.25, 0.25, 0.28], 0, 15, 0, -0.5);
    K.cyl(0, D / 2 - 0.2, 0.2, 0.08, 0.4, [0.5, 0.5, 0.52], 0, 4, 8); K.lat(0, D / 2 + 0.85, 1.35, [[0.22, 0], [0.24, 0.1], [0.16, 0.2]], [0.5, 0.5, 0.55], 0.3, 4, 12);
    K.tube(0, D / 2 + 0.9, 1.5, 0.4, D - 1, 2.6, 0.02, [0.1, 0.1, 0.1]); K.tube(0, D / 2 + 0.9, 1.5, -0.5, D - 1, 2.2, 0.02, [0.1, 0.1, 0.1]);
    Sl(-0.45, 0.45, D / 2 - 1.2, D / 2 + 1, 0, 0.9);
    K.mount(-1.4,D/2+.3,1.5,.67,.439);
    roomFace(L,'memory','scan',-1.4,D/2+.26,1.5,.605,.355);
    const ca = W / 2 - 1.5; K.rb(ca, 1.5, 0.5, 1.2, 0.6, 1.0, 0.03, [0.08, 0.08, 0.1], 0, 15); K.box(ca, 1.19, 0.5, 1.1, 0.02, 0.6, T.glow, 1.2, 0); Sl(ca - 0.6, ca + 0.6, 1.2, 1.8, 0, 1.05);
    light(0, D * 0.5, RH - 0.8, 8, [1.2, 0.8, 1.8]); light(0, D - 1.5, 2, 6, [0.6, 1, 1.4]);
  },

  /* ---- hotel lobby: reception and key wall, elevators, a lounge, a chandelier ---- */
  hotel(L, T, K, rr, pk, PK) {
    const {iron,chrome,brass,oak,rubber,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L, rd = D - 2.2, ra = -1.2;
    K.rb(ra, rd, 0.55, 3.2, 0.7, 1.1, 0.06, [0.25, 0.14, 0.07], 0, 13); K.box(ra, rd, 1.12, 3.3, 0.8, 0.04, [0.85, 0.82, 0.78], 0, 10); K.box(ra, rd - 0.36, 0.3, 3.1, 0.02, 0.05, T.glow, 2, 0); Sl(ra - 1.6, ra + 1.6, rd - 0.4, rd + 0.4, 0, 1.15);
    K.screen(ra - 0.8, rd + 0.1, 1.35, 0.4, 0.26, [0.5, 0.8, 1], 0, 1.2); K.sph(ra + 0.6, rd - 0.1, 1.16, 0.05, [0.8, 0.65, 0.3], 0, 4, 8);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { K.box(ra - 1.4 + i * 0.4, D - 0.12, 1.4 + j * 0.34, 0.36, 0.1, 0.3, [0.2, 0.11, 0.05], 0, 13); if (R() < 0.5) K.box(ra - 1.4 + i * 0.4, D - 0.18, 1.35 + j * 0.34, 0.03, 0.01, 0.1, [0.8, 0.65, 0.3], 0, 4); }
    K.print('orbit',ra,D-.184,3.22,3.156,.788,brass,1.24);
    // Ribbed walnut, inlaid kickplate, inset mail slots and two brass sconces.
    for(let i=-12;i<=12;i++)K.box(ra+i*.124,rd-.362,.702,.043,.052,.687,oak,0,13);
    K.box(ra,rd-.378,.19,3.118,.043,.123,brass,0,4);
    K.box(ra,rd-.405,1.092,3.278,.041,.041,brass,0,4);
    for(let j=0;j<5;j++)K.box(ra,D-.186,1.239+j*.34,3.221,.078,.036,brass,0,4);
    for(let j=0;j<=8;j++)K.box(ra-1.6+j*.4,D-.172,1.916,.037,.062,1.386,oak,0,13);
    for(const side of both){
      const a=ra+side*2.036;
      K.box(a,D-.118,2.159,.562,.108,4.169,oak,0,13);
      for(const dx of [-.217,.217])K.box(a+dx,D-.183,2.16,.041,.056,4.22,brass,0,4);
      K.cyl(a,D-.293,2.35,.095,1.087,[1,.755,.394],.757,15);
      for(const y of [1.787,2.922])K.box(a,D-.264,y,.234,.233,.078,brass,0,4);
    }
    K.cyl(ra-.8,rd+.1,1.19,.033,.147,iron);
    K.box(ra-.8,rd+.1,1.153,.317,.191,.026,chrome,0,4);
    for(const dd of [2.3,4.6]){
      for(const side of both)K.box(W/2-.17,dd+side*.82,1.387,.212,.129,2.68,brass,0,4);
      K.box(W/2-.175,dd,2.777,.208,1.778,.113,brass,0,4);
      K.box(W/2-.166,dd,.078,.268,1.621,.034,chrome,0,4);
    }
    for(const side of both){
      const a=side*(W/2-.094);
      for(const y of [.219,1.123,3.781])K.box(a,D/2,y,.134,D-.214,.083,brass,0,4);
      K.box(a,D/2,.645,.073,D-.166,.856,oak,0,13);
      for(let j=0;j<5;j++){
        const d=.662+j*1.553;
        if(side>0&&d<6)continue;
        K.box(a,d,2.461,.105,1.328,2.286,[.193,.125,.08],0,13);
        for(const t of both)K.box(a-side*.061,d+t*.641,2.46,.038,.03,2.3,brass,0,4);
      }
      for(const j of [0,1,2]){
        const x=side>0?1.686+j*1.208:-4.526+j*.257;
        if(side<0){
          K.box(x,D-.117,2.16,.126,.097,4.138,oak,0,13);
          continue;
        }
        K.box(x,D-.103,2.102,1.151,.079,3.741,[.208,.112,.066],0,13);
        K.box(x,D-.159,2.503,.916,.075,1.371,brass,0,4);
        K.box(x,D-.207,2.503,.828,.046,1.283,iron,0,10);
        for(let i=-2;i<=2;i++)K.box(x+i*.115,D-.251,2.515,.061,.029,.98-Math.abs(i-j+1)*.18,brass,0,4);
        K.box(x,D-.308,3.321,.859,.482,.089,brass,0,4);
        K.box(x,D-.481,3.257,.721,.101,.051,T.glow,.742,15);
      }
    }
    for(const a of [-1.178,1.178])K.box(a,2.748,.066,.026,3.54,.007,brass,0,4);
    for(let i=0;i<3;i++)K.box(.208,rd+.054,1.155+i*.025,.227,.26,.022,oak,0,13);
    const ea = W / 2 - 0.08;                                                                                 // elevators
    for (const dd of [2.3, 4.6]) { K.box(ea, dd, 1.3, 0.1, 1.5, 2.6, [0.3, 0.28, 0.24], 0, 4); for (const o of [-0.34, 0.34]) K.box(ea - 0.06, dd + o, 1.2, 0.02, 0.66, 2.3, [0.7, 0.68, 0.62], 0, 4); K.box(ea - 0.06, dd, 2.65, 0.02, 0.4, 0.1, [1, 0.6, 0.2], 2.2, 0); K.box(ea - 0.06, dd + 0.9, 1.2, 0.02, 0.08, 0.14, [0.8, 0.8, 0.8], 0.8, 0); }
    Sl(ea - 0.1, W / 2, 1.5, 5.4, 0, 2.7);
    const la = -W / 2 + 2, ld = 2.8;                                                                         // lounge
    K.box(la, ld, .068, 2.8, 2.4, .013, [0.35, 0.12, 0.1], 0, 15);
    K.rb(la - 1.1, ld, 0.25, 0.8, 1.9, 0.5, 0.08, [0.2, 0.18, 0.15], 0, 15); K.rb(la - 1.4, ld, 0.6, 0.25, 1.9, 0.7, 0.08, [0.2, 0.18, 0.15], 0, 15); Sl(la - 1.55, la - 0.7, ld - 0.95, ld + 0.95, 0, 0.6);
    for (const s of [-1, 1]) { K.rb(la + 0.8, ld + s * 0.8, 0.28, 0.75, 0.75, 0.55, 0.1, [0.5, 0.36, 0.2], 0, 15); K.rb(la + 1.1, ld + s * 0.8, 0.62, 0.2, 0.75, 0.6, 0.08, [0.5, 0.36, 0.2], 0, 15); Sl(la + 0.42, la + 1.2, ld + s * 0.8 - 0.4, ld + s * 0.8 + 0.4, 0, 0.6); }
    K.rb(la - 0.1, ld, 0.2, 0.7, 1.1, 0.4, 0.03, [0.6, 0.58, 0.55], 0, 10); Sl(la - 0.45, la + 0.25, ld - 0.55, ld + 0.55, 0, 0.4);
    K.box(la - 0.1, ld, 0.41, 0.3, 0.2, 0.03, pk(PK), 0, 15);
    K.plant(-W / 2 + 0.5, 0.7, 1.5); K.plant(W / 2 - 0.6, 0.7, 1.5); K.plant(-W / 2 + 0.5, D - 0.6, 1.3);
    K.cyl(la - 1.2, ld + 1.35, 0.8, 0.02, 1.6, [0.7, 0.6, 0.3], 0, 4, 6); K.lat(la - 1.2, ld + 1.35, 1.5, [[0.18, 0], [0.12, 0.3]], [1, 0.85, 0.6], 1.5, 15, 10);
    // A suspended brass ring with drop rods carrying the individual globes.
    for(let i=0;i<14;i++){
      const t=i/14*Math.PI*2,u=(i+1)/14*Math.PI*2;
      const x=.3+Math.cos(t)*.55,d=D/2+Math.sin(t)*.55,y=RH-.9-(i%2)*.15;
      if(i%2===0)K.tube(.3,D/2,RH-.2,x,d,RH-.684,.012,brass);
      K.tube(x,d,RH-.684,.3+Math.cos(u)*.55,D/2+Math.sin(u)*.55,RH-.684,.018,brass);
      K.tube(x,d,RH-.684,x,d,y,.011,brass);
      K.sph(x,d,y,.061,[1,.827,.531],1.477,15,7);
    }
    K.cyl(0.3, D / 2, RH - 0.145, 0.02, 0.21, [0.7, 0.6, 0.3], 0, 4, 4); halo(0.3, D / 2, RH - 0.95, 2.2, [0.5, 0.4, 0.25]);
    // luggage cart left mid-escape
    const ga = 0.8, gd = 1.6; K.box(ga, gd, 0.2, 0.6, 1.1, 0.05, [0.7, 0.6, 0.3], 0, 4); for (const s of [-1, 1]) K.tube(ga + s * 0.28, gd - 0.5, 0.2, ga + s * 0.28, gd - 0.5, 1.7, 0.02, [0.8, 0.65, 0.3]);
    K.tube(ga - 0.28, gd - 0.5, 1.7, ga + 0.28, gd - 0.5, 1.7, 0.02, [0.8, 0.65, 0.3]); K.rb(ga, gd + 0.1, 0.5, 0.45, 0.7, 0.55, 0.06, [0.15, 0.2, 0.35], 0, 15); K.rb(ga, gd + 0.1, 0.9, 0.35, 0.55, 0.3, 0.05, [0.4, 0.15, 0.1], 0, 15);
    for(const side of both){
      for(const t of both)K.cyl(ga+side*.235,gd+t*.431,.127,.071,.057,rubber,0,15,9,0,0,Math.PI/2);
      K.tube(ga+side*.28,gd+.49,.21,ga+side*.28,gd+.49,1.69,.022,brass);
      K.tube(ga+side*.28,gd+.49,1.69,ga+side*.28,gd-.49,1.69,.022,brass);
      K.box(ga+side*.137,gd+.1,.503,.044,.707,.552,oak,0,13);
    }
    Sl(ga - 0.3, ga + 0.3, gd - 0.55, gd + 0.55, 0, 1.1);
    light(0.3, D / 2, RH - 1.1, 10, [1.8, 1.4, 0.9]); light(ra, rd, 2.2, 6, [1.2, 0.9, 0.5]);
  },

  /* ---- karaoke lounge: a big screen, a U of sofas, mics on the table, a mirror ball ---- */
  karaoke(L, T, K, rr, pk, PK) {
    const {iron,chrome,brass,rubber,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L;
    K.box(0,D-.119,2.112,4.097,.103,2.515,rubber,0,15);
    K.print('song',0,D-.265,2.112,3.793,1.896,chrome,1.26);
    K.box(0,D-.212,.794,3.394,.19,.213,iron,0,4);
    for(const side of both){
      for(let i=0;i<9;i++){
        const x=side*(2.084+i*.331);
        K.box(x,D-.131,2.09,.254,.106,3.979,i%2?iron:rubber,0,15);
        K.box(x,D-.199,2.26,.043,.044,1.163+1.82*Math.abs(Math.sin(i*1.176)),i<5?[.905,.084,.389]:[.083,.554,1],.628,4);
      }
      for(const y of [.452,.885,1.719]){
        K.cyl(side*2.3,D-.656,y,.188,.054,iron,0,4,12,Math.PI/2);
        K.cyl(side*2.3,D-.692,y,.149,.028,rubber,0,15,12,Math.PI/2);
        K.sph(side*2.3,D-.708,y,.07,chrome,0,4,7);
      }
      for(let j=0;j<6;j++){
        const d=2.75+j*.694;
        K.rb(side*(W/2-.55),d,.608,.732,.651,.092,.033,[.248,.04,.161]);
        K.box(side*(W/2-.259),d,1.011,.189,.65,.449,[.198,.024,.109],0,15);
        K.box(side*(W/2-.175),d,2.235,.174,.616,1.495,iron,0,15);
      }
      for(const h of [1.401,3.074])K.box(side*(W/2-.176),4.46,h,.197,4.456,.051,T.glow,.727,4);
    }
    for (const s of [-1, 1]) { K.rb(s * 2.3, D - 0.4, 1, 0.5, 0.45, 2.0, 0.05, [0.06, 0.06, 0.07], 0, 15); K.cyl(s * 2.3, D - 0.64, 1.3, 0.14, 0.02, [0.2, 0.2, 0.22], 0, 4, 12, Math.PI / 2); Sl(s * 2.3 - 0.25, s * 2.3 + 0.25, D - 0.65, D, 0, 2); }
    const sc = [0.4, 0.08, 0.35], sd0 = 2.4, sd1 = D - 1.4;
    for (const s of [-1, 1]) { const a = s * (W / 2 - 0.55); K.rb(a, (sd0 + sd1) / 2, 0.25, 0.7, sd1 - sd0, 0.45, 0.08, [0.06, 0.05, 0.06], 0, 15); K.rb(a, (sd0 + sd1) / 2, 0.52, 0.72, sd1 - sd0, 0.14, 0.06, sc, 0, 15); K.rb(a + s * 0.3, (sd0 + sd1) / 2, 0.85, 0.16, sd1 - sd0, 0.75, 0.06, sc, 0, 15); Sl(a - 0.35, a + 0.35, sd0, sd1, 0, 0.6); }
    const fw = W - 3.6;
    K.rb(0, sd0 - 0.1, 0.25, fw, 0.7, 0.45, 0.08, [0.06, 0.05, 0.06], 0, 15); K.rb(0, sd0 - 0.1, 0.52, fw, 0.72, 0.14, 0.06, sc, 0, 15); K.rb(0, sd0 - 0.4, 0.72, fw, 0.16, 0.5, 0.06, sc, 0, 15); Sl(-fw / 2, fw / 2, sd0 - 0.5, sd0 + 0.25, 0, 0.6);
    K.rb(0, (sd0 + sd1) / 2 + 0.2, 0.22, 2.2, 1.2, 0.44, 0.04, [0.1, 0.1, 0.12], 0, 10); K.box(0, (sd0 + sd1) / 2 + 0.2, 0.45, 2.1, 1.1, 0.01, T.glow, 0.6, 10); Sl(-1.1, 1.1, (sd0 + sd1) / 2 - 0.4, (sd0 + sd1) / 2 + 0.8, 0, 0.45);
    for(const side of both){
      const a=side*.628, d=4.256;
      K.cyl(a,d,.481,.026,.231,iron,0,4,9,Math.PI/2);
      K.sph(a,d-.131,.499,.045,chrome,0,8,9);
      K.cyl(a,d-.074,.489,.034,.026,brass,0,4,9,Math.PI/2);
    }
    for (let k = 0; k < 5; k++) R() < 0.6 ? K.bottle(rr(-0.9, 0.9), (sd0 + sd1) / 2 + rr(-0.1, 0.6), 0.455, 0.26, pk([[0.1, 0.4, 0.15], [0.5, 0.3, 0.05]])) : K.cup(rr(-0.9, 0.9), (sd0 + sd1) / 2 + rr(-0.1, 0.6), 0.455, 0.1, [0.7, 0.8, 0.85]);
    K.sph(0, D / 2, RH - 0.7, 0.28, [0.8, 0.8, 0.85], 0.2, 4, 12); K.cyl(0, D / 2, RH - 0.2, 0.006, 0.4, [0.1, 0.1, 0.1], 0, 4, 4);
    for (const [a, c] of [[-2.5, [1, 0.2, 0.8]], [0, [0.3, 0.4, 1]], [2.5, [0.2, 1, 0.9]]]) { K.cyl(a, 1.2, RH - 0.225, 0.1, 0.26, [0.1, 0.1, 0.1], 0, 4, 8); halo(a, 1.3, RH - 0.4, 1.4, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5]); }
    light(-2, D / 2, 2.6, 7, [1.6, 0.3, 1.3]); light(2, D / 2, 2.6, 7, [0.4, 0.6, 1.8]); light(0, D - 1, 1.6, 6, [0.9, 0.5, 1.6]);
  },

  /* ---- black-market surgery: a reclined chair under robot arms, prosthetics on the wall, vials ---- */
  cyberdoc(L, T, K, rr, pk, PK) {
    const {iron,chrome,ivory,rubber,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L, cd = D / 2 + 0.3;
    K.cyl(0, cd, 0.3, 0.15, 0.6, [0.5, 0.5, 0.52], 0, 4, 10); K.rb(0, cd - 0.4, 0.75, 0.7, 1.1, 0.14, 0.06, [0.15, 0.15, 0.16], 0, 15, 0, 0.12); K.rb(0, cd + 0.55, 1.05, 0.66, 0.8, 0.14, 0.06, [0.15, 0.15, 0.16], 0, 15, 0, -0.9);
    K.rb(0, cd - 1.1, 0.5, 0.6, 0.5, 0.12, 0.05, [0.15, 0.15, 0.16], 0, 15, 0, 0.9); Sl(-0.45, 0.45, cd - 1.35, cd + 0.9, 0, 0.95);
    for (const s of [-1, 1]) {   // ceiling-hung robot arms reaching down to the chair
      const p0 = [s * 0.3, cd + 0.2, RH - 0.1], p1 = [s * 0.9, cd + 0.1, 2.6], p2 = [s * 0.55, cd - 0.3, 1.7], p3 = [s * 0.22, cd - 0.35, 1.25];
      K.tube(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.07, [0.7, 0.7, 0.72]); K.tube(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.055, [0.7, 0.7, 0.72]); K.tube(p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], 0.035, [0.3, 0.3, 0.32]);
      for (const p of [p1, p2]) K.sph(p[0], p[1], p[2], 0.09, [0.15, 0.15, 0.16], 0, 4, 8);
      K.sph(p3[0], p3[1], p3[2], 0.03, T.glow, 3, 0, 6);
    }
    K.cyl(0, cd + 0.2, RH - 0.05, 0.25, 0.1, [0.2, 0.2, 0.22], 0, 4, 12);
    K.lat(0, cd - 0.2, 2.5, [[0.3, 0], [0.26, 0.1], [0.08, 0.16]], [0.7, 0.72, 0.75], 0, 4, 14); K.cyl(0, cd - 0.2, 2.5, 0.25, 0.01, [0.9, 1, 0.95], 3, 0, 14);   // surgical lamp
    halo(0, cd - 0.2, 2.45, 1.2, [0.4, 0.5, 0.45]);
    K.cyl(1.1, cd - 0.6, 0.5, 0.02, 1.0, [0.6, 0.6, 0.62], 0, 4, 6); K.box(1.1, cd - 0.6, 1.0, 0.55, 0.38, 0.02, [0.7, 0.7, 0.72], 0, 4);   // instrument tray
    for (let k = 0; k < 6; k++) K.box(1.0 + (k % 3) * 0.1, cd - 0.7 + Math.floor(k / 3) * 0.2, 1.015, 0.012, 0.14, 0.01, [0.8, 0.82, 0.85], 0, 4, rr(-0.3, 0.3));
    K.mount(-1.2,cd-.2,1.699,.758,.437);
    roomFace(L,'cyberdoc','vitals',-1.2,cd-.24,1.699,.704,.373);
    K.cyl(1.1,cd-.6,.089,.178,.058,iron);
    K.cyl(0,cd,.1,.372,.069,iron);
    K.cyl(0,cd,.623,.115,.191,chrome);
    K.tube(0,cd-.2,2.65,0,cd-.2,RH-.146,.043,chrome);
    K.box(0,cd,RH-.161,.853,.718,.123,iron,0,4);
    for(const side of both){
      K.box(2.7*side,D-.143,1.787,3.845,.145,3.425,iron,0,4);
      for(let i=0;i<4;i++){
        const a=side*(1.314+i*.928);
        K.box(a,D-.231,1.68,.861,.096,3.021,[.317,.381,.373],0,11);
        K.box(a,D-.284,1.56,.7,.041,.056,T.glow,.535,4);
        K.box(a,D-.312,1.365,.338,.081,.062,chrome,0,4);
        for(let j=0;j<4;j++)K.box(a,D-.286,2.538+j*.085,.526,.062,.023,rubber);
      }
      K.print('vitals',side*2.643,D-.395,2.272,2.26,1.13,iron);
      K.box(side*.433,cd-.321,.87,.122,.651,.107,rubber);
      K.tube(side*.275,cd-.163,.646,side*.433,cd-.32,.83,.043,chrome);
    }
    const wa = -W / 2 + 0.2;                                                                                         // prosthetic arms hung on the left wall
    K.box(wa, D / 2, 1.8, 0.05, D - 2.5, 0.08, [0.3, 0.3, 0.32], 0, 4);
    for (let dd = 1.6; dd < D - 1.5; dd += 0.55) { const y = 1.75, c = pk([[0.75, 0.75, 0.78], [0.12, 0.12, 0.13], [0.6, 0.45, 0.35]]);
      K.tube(wa,dd,1.8,wa+.12,dd,y,.035,iron); K.tube(wa + 0.12, dd, y, wa + 0.14, dd, y - 0.45, 0.05, c); K.tube(wa + 0.14, dd, y - 0.45, wa + 0.14, dd, y - 0.85, 0.04, c); K.sph(wa + 0.14, dd, y - 0.45, 0.055, [0.2, 0.2, 0.22], 0, 4, 6); K.box(wa + 0.14, dd, y - 0.93, 0.06, 0.1, 0.12, c, 0, 4); }
    for (let dd = 1.6; dd < D - 1.5; dd += 0.7) { K.tube(wa + 0.15, dd, 0.5, wa + 0.2, dd + 0.1, 0.02, 0.07, [0.7, 0.7, 0.72]); }
    Sl(wa - 0.2, wa + 0.35, 1.4, D - 1.4, 0, 2);
    const va = W / 2 - 0.35;                                                                                         // cabinet of glowing vials
    K.box(va+.197,D/2,1.1,.105,2.8,2.2,iron,0,4);
    for(const side of both){
      K.box(va,D/2+side*1.354,1.1,.585,.087,2.2,chrome,0,4);
      K.box(va,D/2,1.1+side*1.027,.582,2.716,.138,ivory,0,15);
      L.glass(va-.287,D/2+side*.671,1.1,.021,1.309,1.963,[.12,.281,.276]);
    }
    K.box(va-.299,D/2,1.1,.08,.038,2.107,iron,0,4);
    for (let y = 0.4; y < 2.1; y += 0.4) { K.box(va, D / 2, y - 0.012, 0.5, 2.6, 0.024, [0.7, 0.7, 0.72], 0, 4); for (let dd = D / 2 - 1.2; dd < D / 2 + 1.2; dd += 0.14) K.cyl(va - 0.1, dd, y + 0.08, 0.03, 0.16, pk([[0.3, 1, 0.5], [1, 0.3, 0.3], [0.4, 0.7, 1]]), R() < 0.8 ? .377 : 0, 10, 6); }
    Sl(va - 0.3, W / 2, D / 2 - 1.4, D / 2 + 1.4, 0, 2.2);
    // Stamped linkages under both pivots. The footrest used to float.
    for(const side of both){
      const a=side*.247;
      K.tube(a,cd-.476,.629,a,cd-1.146,.445,.042,iron);
      K.tube(a,cd-.124,.61,a,cd+.658,1.06,.038,iron);
      K.tube(a,cd-.418,.655,side*.432,cd-.42,.846,.034,chrome);
      K.cyl(a,cd-.897,.549,.079,.079,chrome,0,4,9,0,0,Math.PI/2);
    }
    K.box(0,cd-.239,.633,.56,.71,.081,iron,0,4);
    K.rb(0,cd+.842,1.374,.442,.21,.18,.064,iron);
    K.box(0,cd-.988,.505,.416,.116,.073,chrome,0,4);
    // A rubber service mat, a caution border and a striped toe marker.
    K.rb(0,cd,.069,1.582,3.218,.016,.007,rubber);
    for(const side of both)K.box(side*.726,cd,.081,.027,3.136,.007,[.44,.385,.171]);
    for(let i=0;i<6;i++)K.box(.19+i*.065,cd-1.43,.081,.033,.198,.008,[.48,.343,.066],0,15,.3);
    for(const side of both){
      // Protect the two joints and carry a braided data lead down each arm.
      K.tube(side*.391,cd+.2,RH-.146,side*1.019,cd+.103,2.63,.022,iron);
      K.tube(side*1.019,cd+.103,2.63,side*.635,cd-.323,1.674,.022,iron);
      for(const [a,d,y] of [[.9,.1,2.6],[.55,-.3,1.7]]){
        K.cyl(side*a,cd+d,y,.121,.21,iron,0,4,10,Math.PI/2);
        K.cyl(side*a,cd+d-.114,y,.083,.026,T.glow,.358,4,10,Math.PI/2);
      }
    }
    for (const a of [-2.2, 2.2]) K.fluor(a, D / 2, D - 1.6, 'd', [0.85, 1, 0.92]);
    light(0, cd - 0.2, 2.3, 7, [1.6, 1.8, 1.7]); light(0, 2, RH - 0.6, 8, [0.8, 1.5, 1.1]);
  },

  /* ---- noodle diner: a long counter with stools and a kitchen pass, booths down the side ---- */
  diner(L, T, K, rr, pk, PK) {
    const {iron,chrome,brass,ivory,oak,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L, cd = D - 2.1, c0 = -W / 2 + 0.6, c1 = W / 2 - 2.8, cm = (c0 + c1) / 2, cl = c1 - c0;
    K.rb(cm, cd, 0.52, cl, 0.6, 1.04, 0.04, [0.75, 0.1, 0.08], 0, 11); K.box(cm, cd, 1.06, cl + 0.1, 0.7, 0.05, [0.85, 0.85, 0.82], 0, 15); K.box(cm, cd - 0.31, 0.95, cl, 0.02, 0.06, [0.8, 0.8, 0.82], 0, 4); Sl(c0, c1, cd - 0.36, cd + 0.36, 0, 1.1);
    for (let a = c0 + 0.4; a < c1 - 0.2; a += 0.75) K.stool(a, cd - 0.75, 0.75, [0.8, 0.12, 0.1]);
    for (let a = c0 + 0.3; a < c1; a += rr(0.5, 0.9)) { K.lat(a, cd + rr(-0.15, 0.15), 1.085, [[0.04, 0], [0.12, 0.08], [0.11, 0.08]], [0.9, 0.9, 0.86], 0, 15, 10); if (R() < 0.5) K.box(a + 0.1, cd, 1.1, 0.01, 0.2, 0.01, [0.4, 0.25, 0.1], 0, 13, 0.3); }
    K.box(cm,D-.476,.64,cl,.828,1.156,iron,0,4);
    K.box(cm,D-.497,1.224,cl+.04,.89,.075,chrome,0,4);
    K.box(cm,D-.481,2.287,cl,.819,.818,iron,0,4);
    K.box(cm,D-.929,1.868,cl+.08,.143,.094,chrome,0,4);
    K.box(cm,D-.905,1.807,cl-.247,.081,.041,[1,.718,.386],.782,4);
    K.box(cm,D-.35,3.437,cl-.31,.527,1.654,oak,0,13);
    for(let a=c0+.21;a<c1-.1;a+=.172)K.box(a,D-.92,2.268,.061,.098,.612,chrome,0,4);
    for(const a of [c0+.132,cm,c1-.132])K.box(a,D-.883,2.354,.114,.169,3.83,iron,0,4);
    for(let a=c0+.33;a<c1;a+=.326)K.box(a,cd-.303,.533,.049,.031,.631,brass,0,4);
    K.tube(c0,cd-.381,.252,c1,cd-.381,.252,.037,chrome);
    for(const a of [c0+.25,cm,c1-.25])K.tube(a,cd-.381,.252,a,cd-.21,.252,.038,chrome);
    for(let a=c0+.58;a<c1-.34;a+=1.18){
      K.cyl(a,D-.506,1.441,.207,.353,chrome,0,4,12);
      K.cyl(a,D-.506,1.626,.222,.033,ivory,0,4,12);
      K.cyl(a,D-.506,1.673,.061,.068,iron);
      for(const side of both)K.box(a+side*.234,D-.51,1.513,.138,.081,.043,iron);
    }
    Sl(c0, c1, D - 1, D, 0, 2.5);
    K.print('menu',cm,D-1.019,3.232,2.99,1.494,chrome,1.089);
    for(const side of both){
      for(let j=0;j<3;j++){
        const a=cm+side*(1.916+j*.626);
        K.cyl(a,D-1.049,3.217,.209,.598,[.693,.078,.039],.246,15,10);
        for(const h of [2.928,3.515])K.cyl(a,D-1.049,h,.195,.063,iron,0,4,10);
        K.cyl(a,D-1.049,3.903,.017,.752,iron);
      }
    }
    for(const side of both){
      const wall=side*(W/2-.091);
      K.box(wall,D/2,.748,.055,D-.18,1.362,[.42,.344,.248],0,21);
      for(const h of [.267,1.486,3.637])K.box(wall,D/2,h,.132,D-.169,.085,chrome,0,4);
      for(const d of [2.257,4.841,6.842]){
        K.box(wall,d,2.487,.127,1.528,1.291,iron,0,4);
        roomFace(L,'diner',d>4&&d<6?'menu':'sky',wall-side*.072,d,2.487,1.403,1.122,side*Math.PI/2,.662);
      }
    }
    for(let i=0;i<4;i++){
      const a=cm+(i-1.5)*1.636;
      K.box(a,cd+.209,1.115,.37,.17,.06,oak,0,13);
      for(const side of both){
        K.bottle(a+side*.085,cd+.207,1.147,.211,side<0?[.443,.061,.02]:[.265,.117,.036],.04);
        K.cyl(a+side*.085,cd+.207,1.348,.022,.043,ivory,0,15,8);
      }
    }
    const ba = W / 2 - 0.9;                                                                                               // booths
    for (let dd = 2; dd < D - 2.5; dd += 2.3) { K.booth(ba, dd - 0.75, 1.4, -1, [0.8, 0.12, 0.1]); K.booth(ba, dd + 0.75, 1.4, 1, [0.8, 0.12, 0.1]);
      K.box(ba, dd, 0.74, 1.2, 0.7, 0.04, [0.85, 0.85, 0.82], 0, 15); K.box(ba, dd, 0.37, 0.08, 0.08, 0.74, [0.6, 0.6, 0.62], 0, 4); Sl(ba - 0.6, ba + 0.6, dd - 0.35, dd + 0.35, 0, 0.76);
      K.box(ba + 0.4, dd, 0.8, 0.08, 0.12, 0.1, [0.75, 0.75, 0.78], 0, 4); K.cyl(ba + 0.25, dd + 0.15, 0.82, 0.025, 0.12, [0.7, 0.15, 0.1], 0, 15, 6); K.lat(ba - 0.2, dd, 0.76, [[0.04, 0], [0.12, 0.08]], [0.9, 0.9, 0.86], 0, 15, 10); }
    K.blob(-W / 2 + 0.6, 1.2, 0.9, 0.3, 0.8, 0.3, [0.15, 0.4, 0.15], 0);                                                  // the kaiju mascot figure
    K.cyl(-W/2+.6,1.2,.143,.301,.175,iron);
    for(const side of both){
      K.rb(-W/2+.6+side*.169,1.126,.269,.172,.308,.156,.054,[.119,.248,.101]);
      K.tube(-W/2+.6+side*.148,1.14,1.051,-W/2+.6+side*.272,1.031,.907,.075,[.117,.247,.101]);
    }
    for (const s of [-1, 1]) K.sph(-W / 2 + 0.6 + s * 0.1, 1.05, 1.5, 0.04, [1, 0.8, 0.1], 3, 0, 6);
    Sl(-W / 2 + 0.3, -W / 2 + 0.9, 0.9, 1.5, 0, 1.7);
    for (let a = c0 + 0.8; a < c1; a += 1.8) K.pendant(a, cd, 2.1, [1, 0.85, 0.6]);
    for (const a of [-1.5, 1.5]) K.fluor(a, D / 2 - 1, D - 3, 'd', [1, 0.95, 0.85]);
    light(0, D * 0.4, RH - 0.5, 9, [1.8, 1.5, 1.1]); light(cm, cd, 2.4, 7, [1.6, 1.2, 0.8]);
  },

  /* ---- fresh market: tilted produce crates, hanging bananas, a scale, a cold case ---- */
  grocer(L, T, K, rr, pk, PK) {
    const {iron,chrome,oak,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L;
    K.print('produce',0,D-.173,3.57,3.989,.997,oak);
    for(const a of [-1.5,0,1.5])K.tube(a,D-.61,3.092,a,D-.123,3.092,.029,chrome);
    for(const side of both)for(let j=0;j<4;j++)
      K.box(side*(2.342+j*.614),D-.145,2.061,.473,.167,2.126,j%2?oak:iron,0,13);
    const fruit = [[0.7, 0.08, 0.05], [0.9, 0.55, 0.05], [0.85, 0.8, 0.15], [0.25, 0.5, 0.1], [0.4, 0.1, 0.3], [0.5, 0.35, 0.15], [0.12, 0.2, 0.06]];
    const crateRow = (a, d0, d1, face) => {   // stepped display of crates leaning toward the aisle
      for (let dd = d0; dd < d1 - 0.3; dd += 0.62) for (let t = 0; t < 2; t++) {
        const y = 0.45 + t * 0.42, ao = a - face * t * 0.32, c = pk(fruit);
        K.box(ao, dd, y, 0.5, 0.58, 0.2, [0.45, 0.32, 0.18], 0, 13, 0, 0, face * 0.25);
        for (let k = 0; k < 9; k++) K.sph(ao + rr(-0.18, 0.18), dd + rr(-0.22, 0.22), y + 0.12 + rr(0, 0.05), rr(0.035, 0.055), R() < 0.12 ? [0.15, 0.12, 0.05] : c, 0, 15, 6);
      }
      K.box(a-face*.263,(d0+d1)*.5,.622,.409,d1-d0,.419,[.235,.146,.066],0,13);
      K.box(a, (d0 + d1) / 2, 0.22, 0.9, d1 - d0, 0.44, [0.3, 0.22, 0.12], 0, 13); Sl(a - 0.45, a + 0.45, d0, d1, 0, 1.1);
    };
    crateRow(-W / 2 + 0.6, 1.5, D - 1.2, 1); crateRow(W / 2 - 0.6, 3.0, D - 1.2, -1);
    crateRow(-0.6, 2.6, D - 2.4, -1); crateRow(0.6, 2.6, D - 2.4, 1);
    for (let k = 0; k < 3; k++) { const a = -1.5 + k * 1.5; K.cyl(a, D - 0.6, 2.7, 0.01, 0.8, [0.2, 0.2, 0.2], 0, 4, 4); for (let j = 0; j < 6; j++) K.cyl(a + rr(-0.08, 0.08), D - 0.6 + rr(-0.08, 0.08), 2.2 + rr(-0.1, 0.1), 0.025, 0.2, [0.85, 0.7, 0.1], 0, 15, 5, rr(-0.5, 0.5)); }
    K.box(0, D - 0.45, 0.5, W - 1, 0.8, 1.0, [0.8, 0.82, 0.84], 0, 4); K.box(0, D - 0.45, 1.05, W - 1.1, 0.7, 0.05, [0.4, 0.6, 0.7], 0.6, 10); Sl(-(W - 1) / 2, (W - 1) / 2, D - 0.9, D, 0, 1.1);   // cold case
    for (let a = -W / 2 + 0.8; a < W / 2 - 0.8; a += 0.3) K.pack(a, D - 0.45, 1.076, 0.22, 0.4, 0.12);
    const ca = W / 2 - 1.3; K.rb(ca, 1.6, 0.5, 1.2, 0.6, 1.0, 0.03, [0.3, 0.2, 0.1], 0, 13); Sl(ca - 0.6, ca + 0.6, 1.3, 1.9, 0, 1.05);
    K.box(ca - 0.2, 1.6, 1.08, 0.35, 0.3, 0.12, [0.8, 0.8, 0.8], 0, 4); K.lat(ca - 0.2, 1.6, 1.14, [[0.14, 0], [0.16, 0.03]], [0.75, 0.75, 0.78], 0, 4, 12);   // scale
    for (let i = 0; i < 8; i++) K.sph(rr(-2, 2), rr(1.5, D - 1.5), 0.04, 0.045, [0.2, 0.12, 0.05], 0, 15, 6);   // rotten fruit on the floor
    for (const a of [-2.2, 0, 2.2]) K.fluor(a, D / 2, D - 1.4, 'd', [0.95, 1, 0.9]);
    light(0, D * 0.4, RH - 0.5, 9, [1.4, 1.6, 1.3]); light(0, D * 0.8, RH - 0.5, 8, [1.3, 1.4, 1.2]);
  },

  /* ---- herbalist: a wall of little drawers, jars of roots and powders, dried bundles overhead ---- */
  herbal(L, T, K, rr, pk, PK) {
    const {iron,brass,oak}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L;
    K.print('herbs',0,D-.247,3.346,3.763,.941,brass);
    for(const a of [-2,0,2])K.cyl(a,D/2,RH-.412,.012,.674,iron);
    for(const h of [2.66,4.073])K.box(0,D-.251,h,W-.49,.443,.121,oak,0,13);
    const wood = [0.25, 0.13, 0.06];
    K.box(0, D - 0.3, 1.3, W - 0.6, 0.5, 2.6, wood, 0, 13); Sl(-(W - 0.6) / 2, (W - 0.6) / 2, D - 0.55, D, 0, 2.6);
    for (let a = -W / 2 + 0.55; a < W / 2 - 0.5; a += 0.32) for (let y = 0.25; y < 2.5; y += 0.26) { K.box(a, D - 0.56, y, 0.28, 0.02, 0.22, [0.3, 0.17, 0.08], 0, 13); K.box(a, D - 0.58, y, 0.05, 0.02, 0.02, [0.7, 0.55, 0.2], 0, 4); if (R() < 0.3) K.box(a, D - 0.575, y + 0.07, 0.14, 0.005, 0.05, [0.85, 0.8, 0.65], 0, 15); }
    for (const s of [-1, 1]) { const a = s * (W / 2 - 0.3);
      for (const y of [0.9, 1.4, 1.9, 2.4]) { K.box(a, D / 2 - 0.6, y, 0.4, D - 3.4, 0.03, wood, 0, 13);
        for (let dd = 1.6; dd < D - 1.9; dd += 0.2) { const h = rr(0.16, 0.26); K.lat(a, dd, y + 0.015, [[0.06, 0], [0.065, h * 0.85], [0.04, h * 0.9], [0.045, h]], [0.55, 0.6, 0.55], 0.05, 10, 8); K.cyl(a, dd, y + h * 0.35, 0.05, h * 0.6, pk([[0.45, 0.3, 0.1], [0.3, 0.35, 0.1], [0.6, 0.15, 0.05], [0.7, 0.6, 0.4]]), 0, 15, 6); } }
      Sl(a - 0.22, a + 0.22, 1.3, D - 1.8, 0, 2.5); }
    const cd = D - 2.2; K.rb(0, cd, 0.5, W - 3.4, 0.7, 1.0, 0.04, wood, 0, 13); K.box(0, cd, 1.02, W - 3.3, 0.8, 0.04, [0.2, 0.1, 0.05], 0, 13); Sl(-(W - 3.4) / 2, (W - 3.4) / 2, cd - 0.35, cd + 0.35, 0, 1.05);
    K.box(-1, cd, 1.1, 0.4, 0.3, 0.1, [0.6, 0.5, 0.2], 0, 4); for (const o of [-0.15, 0.15]) K.lat(-1 + o, cd, 1.25, [[0.1, 0], [0.12, 0.03]], [0.7, 0.55, 0.2], 0, 4, 10);
    for (let k = 0; k < 5; k++) K.lat(0.3 + k * 0.25, cd + rr(-0.1, 0.1), 1.04, [[0.07, 0], [0.08, 0.06], [0.05, 0.07]], [0.3, 0.2, 0.12], 0, 15, 8);
    for (let a = -W / 2 + 1; a < W / 2 - 0.8; a += 0.6) for (let dd = 1.5; dd < D - 2.6; dd += 1.2) { K.cyl(a, dd, RH - 0.35, 0.005, 0.5, [0.2, 0.15, 0.1], 0, 4, 4); K.blob(a, dd, RH - 0.8, 0.1, 0.22, 0.1, pk([[0.3, 0.3, 0.1], [0.25, 0.2, 0.08], [0.35, 0.28, 0.12]])); }
    K.lat(W / 2 - 1.1, 1.3, 0, [[0.3, 0], [0.35, 0.6], [0.3, 0.7], [0.12, 0.8]], [0.35, 0.25, 0.15], 0, 16, 12); K.sph(W / 2 - 1.1, 1.3, 0.85, 0.08, T.glow, 2, 0, 6); Sl(W / 2 - 1.45, W / 2 - 0.75, 0.95, 1.65, 0, 0.8);
    for (const a of [-2, 0, 2]) { K.cyl(a, D / 2, RH - 0.9, 0.2, 0.35, [1, 0.35, 0.1], 1.4, 15, 10); halo(a, D / 2, RH - 0.9, 1.1, [0.45, 0.2, 0.05]); }
    light(0, D * 0.45, RH - 1, 8, [1.9, 1.1, 0.5]); light(0, cd, 2.2, 6, [1.5, 0.9, 0.45]);
  },

  /* ---- hardware store: paint cans, pegboards of tools, a lumber rack, a ladder ---- */
  hardware(L, T, K, rr, pk, PK) {
    const {iron,chrome,brass,ivory,rubber,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L;
    const paint = (a,dd,y,clear,ax) => {
      if(R()<.12)return;
      if(R()<.6){
        const lacquer=pk([[.546,.51,.428],[.423,.046,.018],[.035,.153,.284],[.684,.43,.037],[.058,.264,.12]]);
        if(K.ink)return paintTin(K,a,dd,y);
        K.lat(a,dd,y,[[.077,0],[.086,.022],[.084,.176],[.089,.185],[.084,.201],[0,.201]],lacquer,0,4,8);
        K.cyl(a,dd,y+.091,.086,.069,ivory,0,15,8);
        K.cyl(a,dd,y+.194,.089,.021,chrome,0,4,8);
      }else K.pack(a,dd,y,ax==='a'?.18:.14,ax==='a'?.14:.18,rr(.1,.25));
    };
    K.shelf(-W / 2 + 0.35, 1.8 + (D - 3) / 2, D - 3, 0.55, 2.3, 5, 'd', paint);
    for (const s of [-1, 1]) K.shelf(s * 1.6, 2.6 + (D - 4.8) / 2, D - 4.8, 0.8, 1.6, 4, 'd', paint, true, [0.5, 0.35, 0.1]);
    const pa = W / 2 - 0.106; K.box(pa, D / 2 - 0.2, 1.5, 0.03, D - 3.5, 2.0, [0.6, 0.5, 0.35], 0, 13);   // pegboard of tools
    pegWall(K,pa,D/2-.2,1.5,D-3.5,2,-1);
    for(let dd=1.7;dd<D-2;dd+=.28)
      for(let y=.8;y<2.4;y+=.4)hangTool(K,pa,dd,y,Math.floor(R()*3));
    Sl(W / 2 - 0.3, W / 2, 1.6, D - 2, 0, 2.5);
    K.print('lumber',0,D-.198,2.948,3.648,.912,iron,1.196);
    for(let i=0;i<4;i++){
      const h=.235+i*.503;
      K.box(0,D-.349,h,3.304,.515,.097,iron,0,4);
      for(let j=0;j<3-(i%2);j++){
        const len=3.058-.176*((i+j)%4);
        K.box(.063*(i-1),D-.368,h+.107+j*.116,len,.382,.113,
          j%2?[.46,.264,.127]:[.616,.408,.212],0,13);
        for(const a of [-.816,.914])K.box(a,D-.565,h+.108+j*.116,.058,.022,.114,iron,0,15);
      }
    }
    for(const side of both){
      K.box(side*1.6,2.579,.838,.794,.052,1.469,iron,0,8);
      for(let i=0;i<4;i++){
        K.box(side*1.6,2.537,.283+i*.362,.776,.051,.089,i===3?brass:chrome,0,4);
        K.box(side*1.607,2.504,.283+i*.362,.189,.021,.07,ivory,0,15);
      }
      for(let j=0;j<4;j++){
        const y=.174+j*.45;
        K.cyl(side*1.193,4.2,y,.006,3.164,chrome,0,4,6,Math.PI*.5);
        for(const d of [2.638,4.2,5.764])K.box(side*1.195,d,y-.046,.019,.024,.116,iron,0,4);
      }
      for(let j=0;j<3;j++){
        K.box(side*2.739,D-.121,.867+j*.776,1.32,.117,.693,iron,0,8);
        for(let t=0;t<4;t++){
          const a=2.288+t*.3;
          K.box(a*side,D-.224,.825+j*.776,.074,.095,.49,t%2?brass:chrome,0,4);
          K.box(a*side,D-.214,1.063+j*.776,t===1?.244:.124,.121,.093,rubber,0,4);
        }
      }
    }
    for (const a of [-1.6, 1.6]) K.box(a, D - 0.3, 1.1, 0.06, 0.5, 2.2, [0.3, 0.3, 0.32], 0, 4); Sl(-1.8, 1.8, D - 0.6, D, 0, 2.2);
    for (const s of [-1, 1]) K.box(W / 2 - 1.4 + s * 0.22, 1.9, 1.1, 0.05, 0.05, 2.3, [0.75, 0.6, 0.2], 0, 4, 0, 0.3); for (let y = 0.3; y < 2.1; y += 0.3) K.box(W / 2 - 1.4, 1.9 + (y - 1.1) * Math.tan(.3), y, 0.44, 0.04, 0.04, [0.75, 0.6, 0.2], 0, 4);   // ladder
    const ca = 0; K.rb(ca, 1.3, 0.5, 2.2, 0.6, 1.0, 0.03, [0.2, 0.2, 0.22], 0, 15); Sl(ca - 1.1, ca + 1.1, 1.0, 1.6, 0, 1.05);
    hardwareDesk(L,K);
    for (const a of [-2.2, 0, 2.2]) K.fluor(a, D / 2, D - 1.2, 'd');
    light(0, D * 0.4, RH - 0.5, 9, [1.5, 1.45, 1.3]); light(0, D * 0.8, RH - 0.5, 8, [1.4, 1.35, 1.2]);
  },

  /* ---- gas-station kiosk: drinks coolers, a snack rack, a coffee counter ---- */
  kiosk(L, T, K, rr, pk, PK) {
    const { W, D, RH, Sl, light, R } = L;
    const steel=[.22,.26,.26], ink=[.032,.047,.052], teal=[.025,.25,.22], gold=[.98,.32,.046];
    // Box in the neighbouring eave where it meets the high rear wall.
    K.box(0,D-.235,3.505,W-.123,.41,.785,T.wall,0,T.wmat);
    K.box(0,D-.448,3.134,W-.128,.036,.055,teal,0,11);
    // Recessed sign tray, window stripes and a lit door track above the clear entrance.
    K.box(0,-.081,3.59,W+.04,.105,.8,[.025,.103,.105],0,11);
    shopBoard(L,0,-.14,3.59,3.08,shopPanel('kiosk',T.sign),'kiosk');
    for(const s of [-1,1]){
      for(const [y,h,c] of [[3.63,.065,[.11,.85,.69]],[3.53,.024,gold]])
        K.box(s*2.54,-.14,y,1.9,.019,h,c,.68,0);
      for(const [y,h,c] of [[1.04,.074,teal],[1.108,.025,gold]])
        K.box(s*2.43,.035,y,2.03,.012,h,c,.22,11);
      K.box(s*2.43,.04,2.78,2.04,.077,.052,steel,0,4);
    }
    K.box(0,.04,2.975,2.65,.16,.42,ink,0,15);
    K.box(0,-.048,2.795,2.59,.018,.027,[1,.82,.51],.78,0);
    K.coolers(-2.78,3,1.14);
    Sl(-2.78,.64,D-.9,D,0,2.4);
    K.box(-1.07,D-.49,2.57,3.42,.76,.41,ink,0,4);
    shopBoard(L,-.66,D-.881,2.57,1.58,shopPanel('drinks',''),'kiosk');
    for(const a of [-2.53,-2.19,-1.85,.37]){
      for(let j=0;j<5;j++) K.box(a,D-.88,2.47+j*.048,.264,.025,.018,steel,0,4);
    }
    K.shelf(-W/2+.3,1.18,1.56,.45,1.55,4,'d',(a,d,y)=>{
      if (R()<.88) K.pack(a,d,y,.14,.16,rr(.15,.27));
    });

    // Slatted counter, register on a stand and a coffee machine with a drip tray.
    const ca=W/2-1.2;
    K.box(ca,1.5,.54,1.6,1.2,.96,teal,0,11);
    Sl(ca-.8,ca+.8,.9,2.1,0,1.05);
    for (let i=0;i<14;i++) K.box(ca-.715+.11*i,.887,.51,.079,.034,.76,[.26,.116,.051],0,13);
    K.rb(ca,1.5,1.015,1.69,1.29,.07,.022,steel,0,4);
    K.box(ca-.46,1.32,1.17,.068,.083,.24,ink,0,4);
    K.screen(ca-.46,1.29,1.31,.31,.19,[.035,.38,.33],0,.64);
    K.rb(ca+.4,1.55,1.355,.45,.39,.61,.039,ink);
    K.box(ca+.4,1.3,1.56,.438,.16,.17,steel,0,4);
    K.box(ca+.4,1.208,1.56,.25,.026,.065,gold,.59,0);
    K.box(ca+.4,1.27,1.086,.42,.22,.058,steel,0,4);
    K.cup(ca+.4,1.253,1.115,.14);
    for(let k=0;k<3;k++) K.cup(ca-.13+.105*k,1.08,1.05,.115);
    shopBoard(L,2.01,D-.083,2.27,2.38,shopPanel('coffee','DATA'),'kiosk');
    for(const s of [-1,1]){
      K.fluor(s*1.64,1.21,2.42,'a',[1,.9,.76]);
      light(s*1.64,.82,RH-.93,5.1,[1.23,1.12,.95],.77);
    }
  },

  /* ---- pawn (extras on top of the legacy room): guitars on the wall, a stack of TVs, watches in the case, a safe ---- */
  pawn(L, T, K, rr, pk, PK) {
    const { W, D, RH, Sl, light, halo, R } = L;
    for (let k = 0; k < 5; k++) { const a = -2 + k, c = pk([[0.6, 0.15, 0.05], [0.1, 0.1, 0.12], [0.8, 0.6, 0.3], [0.2, 0.3, 0.6]]);
      K.rb(a, D - 0.12, 2.1, 0.36, 0.08, 0.46, 0.12, c, 0, 11); K.rb(a, D - 0.12, 2.38, 0.28, 0.08, 0.3, 0.1, c, 0, 11); K.box(a, D - 0.1, 2.85, 0.06, 0.03, 0.7, [0.25, 0.15, 0.08], 0, 13); K.box(a, D - 0.1, 3.25, 0.09, 0.04, 0.14, [0.1, 0.1, 0.1], 0, 13); }
    for (let k = 0; k < 6; k++) { const a = -W / 2 + 1.9 + (k % 3) * 0.62, y = 0.3 + Math.floor(k / 3) * 0.5; K.rb(a, 0.9, y, 0.58, 0.5, 0.48, 0.05, [0.12, 0.11, 0.1], 0, 15); K.box(a, 0.64, y + 0.02, 0.44, 0.01, 0.34, pk([[0.3, 0.45, 0.8], [0.6, 0.6, 0.65], [0.1, 0.12, 0.2]]), R() < 0.6 ? 1.1 : 0.1, 0); }
    Sl(-W / 2 + 1.55, -W / 2 + 3.55, 0.6, 1.2, 0, 1.1);
    for (let a = -(W - 3) / 2 + 0.3; a < (W - 3) / 2 - 0.2; a += 0.22) K.cyl(a, D - 2.6 + rr(-0.2, 0.2), 1.12, 0.03, 0.01, pk([[0.9, 0.75, 0.3], [0.8, 0.8, 0.82]]), 0.4, 4, 8);
    K.rb(W / 2 - 1.8, D - 0.6, 0.6, 0.9, 0.8, 1.2, 0.04, [0.2, 0.22, 0.2], 0, 4); K.cyl(W / 2 - 1.8, D - 1.02, 0.7, 0.12, 0.03, [0.7, 0.6, 0.3], 0, 4, 12, Math.PI / 2); Sl(W / 2 - 2.25, W / 2 - 1.35, D - 1, D - 0.2, 0, 1.2);
    pawnBench(L,K);
    for (const a of [-2.68,2.68]) K.fluor(a,D/2,D-2,'d',[1,.87,.61]);
    light(0,D*.61,RH-.89,9,[1.56,1.21,.8]);
  },

  /* ---- ramen (extras): menu boards, sake on a shelf, condiments, a beckoning cat ---- */
  ramen(L, T, K, rr, pk, PK) {
    const { W, D, RH, Sl, light, halo, R } = L;
    ramenCounter(L,K);
    light(0,D*.62,RH-.98,9,[1.7,.92,.43]);
    for(const a of [-2.65,2.65]) light(a,2.48,2.75,4.1,[.7,.24,.076]);
    K.box(-W / 2 + 0.2, D / 2, 2.2, 0.3, 2.5, 0.03, [0.3, 0.18, 0.08], 0, 13);
    for (let dd = D / 2 - 1.1; dd < D / 2 + 1.2; dd += 0.18) K.bottle(-W / 2 + 0.2, dd, 2.215, 0.3, pk([[0.85, 0.85, 0.8], [0.2, 0.35, 0.15], [0.35, 0.2, 0.08]]), 0.2);
    const a=W/2-1.25, d=D-2.39, ivory=[.54,.47,.34],red=[.54,.039,.019];
    K.cyl(a,d,1.189,.164,.056,red,0,15,12);
    K.lat(a,d,1.215,[[.109,0],[.118,.082],[.075,.166],[.088,.183,red]],ivory,0,15,12);
    K.sph(a,d,1.483,.115,ivory,0,15,12);
    for(const s of [-1,1]){
      K.sph(a+s*.045,d-.104,1.49,.013,[.009,.008,.009],0,15);
      K.lat(a+s*.071,d,1.546,[[.047,0],[.009,.078]],red,0,15);
    }
    K.cyl(a,d-.117,1.305,.056,.019,[.77,.42,.086],.37,4,10,Math.PI/2);
    K.cyl(a-.131,d,1.422,.038,.239,ivory,0,15);
    K.sph(a-.131,d,1.533,.048,ivory,0,15);
  },

  /* ---- tattoo parlour: a chair and lamp, walls of flash art, a mirror and binders ---- */
  tattoo(L, T, K, rr, pk, PK) {
    const {iron,brass,oak,both}=K.finish;
    const { W, D, RH, Sl, light, halo, R } = L, cd = D / 2 + 0.5;
    K.rb(0.6, cd, 0.55, 0.7, 1.9, 0.18, 0.08, [0.08, 0.08, 0.09], 0, 15); K.rb(0.6, cd + 0.9, 0.85, 0.66, 0.2, 0.6, 0.08, [0.08, 0.08, 0.09], 0, 15, 0, -0.3); K.cyl(0.6, cd, 0.25, 0.12, 0.5, [0.6, 0.6, 0.62], 0, 4, 10); Sl(0.25, 0.95, cd - 0.95, cd + 1.05, 0, 0.7);
    K.stool(-0.3, cd - 0.3, 0.55, [0.08, 0.08, 0.09]);
    K.tube(-0.7, cd + 0.6, 0, -0.7, cd + 0.6, 1.8, 0.02, [0.5, 0.5, 0.52]); K.tube(-0.7, cd + 0.6, 1.8, 0.2, cd, 1.6, 0.018, [0.5, 0.5, 0.52]); K.lat(0.2, cd, 1.45, [[0.02, 0.15], [0.16, 0], [0.14, 0]], [0.1, 0.1, 0.1], 0, 4, 10); K.sph(0.2, cd, 1.5, 0.05, [1, 0.95, 0.85], 4, 0, 6);
    K.box(-0.6, cd - 0.9, 0.45, 0.5, 0.4, 0.9, [0.6, 0.6, 0.62], 0, 4); for (let k = 0; k < 5; k++) K.cyl(-0.75 + k * 0.07, cd - 0.9, 0.93, 0.015, 0.06, pk([[0.1, 0.1, 0.1], [0.8, 0.1, 0.1], [0.1, 0.3, 0.8], [0.1, 0.6, 0.2]]), 0, 10, 6);
    // Place the prints on the room side of the plaster. The old cards were
    // buried in the 60 mm wall. Alternate actual artwork on both side walls.
    for(const s of both){
      for(let j=0;j<3;j++){
        const d=1.63+j*2.34;
        K.box(s*(W/2-.12),d,2.207,.097,2.134,1.178,brass,0,4);
        roomFace(L,'tattoo',(j+s+1)%2?'flash-b':'flash-a',s*(W/2-.178),d,2.207,2.016,1.008,s*Math.PI/2,.866);
      }
      for(const h of [1.331,3.091])K.box(s*(W/2-.123),D/2,h,.136,D-.17,.084,oak,0,13);
      K.print(s<0?'flash-b':'flash-a',s*2.718,D-.16,2.119,2.22,1.11,brass,.952);
      K.box(s*2.718,D-.234,2.861,2.346,.339,.132,iron,0,4);
      K.box(s*2.718,D-.369,2.793,1.956,.084,.04,[1,.72,.414],.667,4);
    }
    K.box(0,D-.094,1.748,2.346,.056,1.817,brass,0,4);
    K.box(0,D-.145,1.748,2.177,.064,1.66,[.552,.603,.664],0,10);
    for(let i=0;i<15;i++)K.box(-.6,cd-.9,.092+i*.051,.509,.412,.012,iron,0,4);
    K.box(-.6,cd-.91,.878,.523,.426,.047,iron,0,4);
    K.box(-.6,cd-1.108,.513,.439,.034,.637,iron,0,4);
    for(let i=0;i<4;i++){
      K.box(-.6,cd-1.135,.29+i*.146,.418,.041,.124,[.133,.084,.046],0,13);
      K.box(-.6,cd-1.167,.32+i*.146,.176,.04,.027,brass,0,4);
    }
    for(const s of both){
      K.tube(.6+s*.299,cd+.251,.562,.6+s*.366,cd+.235,.698,.027,brass);
      K.tube(.6+s*.274,cd+.675,.53,.6+s*.274,cd+.967,.887,.034,iron);
      K.box(1.347*s,D-.156,2.117,.075,.161,3.213,brass,0,4);
    }
    K.rb(.6,cd+.953,1.164,.458,.269,.166,.056,iron);
    K.cyl(.6,cd,.116,.342,.11,iron);
    K.cyl(-.7,cd+.6,.095,.197,.064,iron);
    for(const s of both)K.rb(.6+s*.366,cd+.24,.731,.087,.568,.166,.029,iron);
    const ca = -W / 2 + 1.6; K.rb(ca, 1.8, 0.5, 1.6, 0.6, 1.0, 0.03, [0.12, 0.08, 0.06], 0, 13); Sl(ca - 0.8, ca + 0.8, 1.5, 2.1, 0, 1.05);
    for (let k = 0; k < 4; k++) K.rb(ca - 0.5 + k * 0.3, 1.8, 1.05, 0.26, 0.34, 0.06, 0.01, pk(PK), 0, 15, rr(-0.3, 0.3));
    K.print('ink',0,D-.213,3.147,2.689,.672,brass,1.187);
    K.plant(W / 2 - 0.6, 0.6, 1.1);
    light(0.4, cd, 2.2, 8, [2.1, 1.7, 1.4]); light(0, 2, 2.8, 8, [T.glow[0] * 1.8, T.glow[1] * 1.8, T.glow[2] * 1.8]); for (const a of [-2, 2]) K.pendant(a, D / 2 - 1, 2.3, [1, 0.8, 0.6]);
  },
};
function g_ring(K, a, dd, y) { K.cyl(a, dd, y, 0.14, 0.03, [0.08, 0.08, 0.09], 0, 15, 10); }
