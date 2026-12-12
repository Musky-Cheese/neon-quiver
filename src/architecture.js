/* ============================================================
   NEON QUIVER — hand-built architecture
   The curved Japanese roof (irimoya hip-and-gable or a plain gable, kawara tiles, upswept corners, rafter tails, round
   tile ends), and the Sakura Gardens manor, its compound wall and gate built on it.
   ============================================================ */

/* ---------------- Sector 7 facade kit ----------------
   Local metres from the plot centre, outwards from the weather line. One
   frame for all four frontages, including secondary street elevations. */
function cityElevation(g, cx, cz, face) {
  const m = M4.create(), nx = face === '+x' ? 1 : face === '-x' ? -1 : 0;
  const nz = face === '+z' ? 1 : face === '-z' ? -1 : 0;
  const world = (u, y, d) => [cx + Math.abs(nz) * u + nx * d, y, cz + Math.abs(nx) * u + nz * d];
  function box(u, y, d, w, h, depth, color, mat = 4, e = 0) {
    g.box(M4.trs(m, ...world(u, y, d), 0, 0, 0, nx ? depth : w, h, nz ? depth : w), color, e, mat);
  }
  function strut(a, b, size, color) {
    g.box(M4.align(m, ...world(...a), ...world(...b), size, size), color, 0, 4);
  }
  function pipe(a, b, diameter, color, n = 8) {
    g.cyl(M4.align(m, ...world(...a), ...world(...b), diameter, diameter), color, 0, 4, n);
  }
  return { world, box, strut, pipe };
}

// Cast condenser shell, axial fan with a wire grille, drain and angle-iron rails.
// The low-detail version keeps only the annulus, cabinet and rails above the street.
function cityCondenser(F, u, y, worn, close = false) {
  const {box, pipe} = F, iron = [0.092,0.097,0.095], dark = [0.024,0.032,0.032];
  const shell = worn ? [0.39,0.31,0.22] : [0.51,0.52,0.48];
  box(u, y, .305, 1.02, .68, .49, shell, 11);
  pipe([u-.14,y,.55], [u-.14,y,.578], .543, dark, close ? 14 : 8);
  if (close) {
    pipe([u-.14,y,.578], [u-.14,y,.611], .115, shell);
    for (let i = -2; i <= 2; i++) {
      box(u-.14,y+i*.087,.59,Math.sqrt(.28-.03*i*i),.017,.016,shell);
      box(u+.322,y+i*.058-.06,.557,.234,.024,.022,iron);
    }
    box(u+.32,y+.192,.556,.236,.061,.02,worn ? [0.5,0.06,0.03] : [.04,.13,.3]);
    pipe([u+.45,y-.14,.24],[u+.63,y-.14,.24],.057,iron);
    pipe([u+.63,y-.14,.24],[u+.63,y-.65,.24],.057,iron);
  }
  for (const s of [-1, 1]) {
    box(u+s*.39,y-.377,.31,.069,.074,.62,iron);
    if (close) F.strut([u+s*.39,y-.4,.49],[u+s*.39,y-.77,0],.048,iron);
  }
}

// The pane itself is the room shader on the weather line. Build continuous
// opaque spandrels and projecting jambs around it, leaving a real reveal.
// Fit the opening grid to the world-aligned shader, not the plot boundary.
function cityReveals(g, fx, fz, face, span, h, style, from, tint) {
  const F = cityElevation(g, fx, fz, face), {box} = F;
  const origin = face[1] === 'z' ? fx : fz;
  const curtain = style === 1, ribbon = style === 2, pitch = style === 3 ? 1.2 : 2.4;
  const q = [.16,.04,0,.22,.24][style], y0 = [.22,.12,.30,.16,.06][style], y1 = [.78,.92,.74,.82,.94][style];
  const steel = [.065,.08,.093], cap = [.19,.225,.225];
  const lip = curtain ? .105 : style === 4 ? .29 : .20;
  const lo = Math.ceil(from/3.3), hi = Math.floor(Math.min(h-.35, curtain ? 33 : 19.8)/3.3 + .001);
  if (hi <= lo || span < 4) return;
  const first = Math.ceil((origin-span/2)/pitch), last = Math.floor((origin+span/2)/pitch);
  if (!curtain && !ribbon) {
    for (let j = first; j <= last; j++) {
      const x = j*pitch-origin, width = Math.min(pitch*q, span/2-Math.abs(x));
      if (width > .055) box(x,(lo+hi)*1.65,lip/2,width*2,(hi-lo)*3.3,lip,tint,16);
    }
  }
  for (let k = lo; k < hi; k++) {
    const a = (k+y0)*3.3, b = (k+y1)*3.3, y = (a+b)/2;
    if (k === lo) box(0, (k*3.3+a)/2, lip*.51, span, y0*3.3, lip*1.02, curtain ? steel : tint, curtain ? 4 : 16);
    const sheight = (1-y1 + (k+1 < hi ? y0 : 0))*3.3;
    box(0,b+sheight/2,lip*.51,span,sheight,lip*1.02,curtain ? steel : tint,curtain ? 4 : 16);
    if (curtain || ribbon) {
      box(0,a+.018,lip*.83,span,.045,lip,cap);
      box(0,b-.025,.057,span,.067,.098,steel);
    }
    if (k < lo+3 && style !== 3 && style !== 4) {
      const transom = [0.62,0.84,-1][style];
      for (let j = first; j < last; j++) {
        const x = (j+.5)*pitch-origin;
        box(x,y,.032,.054,b-a,.065,steel);
        if (transom > 0) box(x,(k+transom)*3.3,.032,pitch*(1-2*q),.049,.056,steel);
      }
    }
  }
}

// Three load paths and associated roof silhouettes, all part of the static
// city batches. At skyline distances only the large masses and outriggers remain.
function cityStructure(g, cx, cz, w, d, top, style, face, distant = false) {
  if (top < 27 || Math.min(w,d) < 6) return;
  const faceZ = face[1] === 'z', sign = face[0] === '-' ? -1 : 1;
  const span = faceZ ? w : d, depth = faceZ ? d : w;
  const F = cityElevation(g, cx + (faceZ ? 0 : sign*w/2), cz + (faceZ ? sign*d/2 : 0), face);
  const {box, strut} = F, k = Math.floor(Math.abs(cx*53.4+cz*9.8));
  const girder = [.145,.186,.21], shadow = [.031,.043,.059], silver = [.28,.31,.32], oxide = [.27,.146,.068];
  const y0 = distant ? top*.18 : 6.72, ht = top-y0, edge = span/2-.55;
  if (style === 1 || (distant && k%3 === 0)) {
    // Exposed mega-braces above the ad zone. Mirrored triangles meet on
    // real transfer beams, terminating in a canted roof truss.
    const base = distant ? y0 : (top > 49 ? 31.3 : 9.9);
    const count = Math.min(distant ? 4 : 5, Math.max(1,Math.round((top-base)/17)));
    for (let i = 0; i < count; i++) {
      const y = lerp(base,top,i/count), y2 = lerp(base,top,(i+1)/count);
      for (const s of [-1,1]) strut([i%2 ? 0 : edge*s,y,.38],[i%2 ? edge*s : 0,y2,.38],.39,silver);
      box(0,y,.365,span,.43,.54,girder);
    }
    for (const s of [-1,1]) box(s*edge,(top+base)/2,.28,.54,top-base,.66,girder);
    const peak = top+Math.min(10,span*.43);
    strut([-edge,top,.38],[edge,peak,.38],.46,silver);
    strut([edge,top,.38],[edge,peak,.38],.5,girder);
    strut([edge,peak,.38],[edge,top,-depth*.33],.36,girder);
  } else if (style === 2 || style === 3) {
    // Staggered mechanical bays and deep solar fins on old commercial blocks.
    const side = k%2 ? 1 : -1, width = Math.min(3.4,span*.22), x = side*(edge-width/2);
    const up = Math.min(top, y0+ht*.68);
    box(x,(up+y0)/2,.35,width,up-y0,.84,shadow,8);
    for (const s of [-1,1]) box(x+s*(width/2-.13),(up+y0)/2,.53,.25,up-y0,1.14,oxide);
    const stride = distant ? 13.2 : 6.6;
    for (let y = 3.3*Math.ceil(y0/3.3)+3.3; y < up; y += stride) {
      box(x,y,.96,width,.2,.32,girder);
      if (!distant) box(x,y-.12,.95,width-.4,.045,.12,[1,.57,.22],0,.51);
    }
    const h = 5+k%6;
    box(-x,top+h/2,-depth*.4,width,h,depth*.74,girder,8);
    box(-x,top+h,-depth*.4,width+.32,.5,depth*.76,silver);
  } else {
    // Twin blade walls project beyond the cap. Bridge them with a machinery
    // gallery, with copper rails picking up sunset and district light.
    const dh = 2.3+k%9;
    for (const s of [-1,1]) {
      const h = ht+dh*(s>0 ? 1 : .65);
      box(s*edge,y0+h/2,-.6,.8,h,2.26,girder,16);
      box(s*edge,y0+h/2,.57,.16,h,.16,oxide);
    }
    box(0,top+.34,-.58,span,1.38,2.12,shadow,8);
    box(0,top+1.07,-.52,span,.22,2.33,silver);
  }
}

// A plaza tower occupies a corner. The side elevation along a radial
// avenue is a different address: service doors, grouped office windows
// behind security grilles, condenser runs and a continuous covered walk.
function cityAvenue(g, fx, fz, face, width, height, sty) {
  const F = cityElevation(g,fx,fz,face), {box,pipe,strut} = F;
  const west = fx < -30, market = fx > 30, rail = fz < -30;
  const silver = [.279,.291,.298], dark = [.025,.032,.04], frame = [.069,.081,.096];
  const stone = west ? [.217,.189,.163] : [.134,.154,.169];
  const trim = west ? [.18,.248,.212] : market ? [.47,.092,.064] : rail ? [.085,.195,.252] : [.248,.196,.109];
  const line = west ? [1,.394,.16] : market ? [1,.097,.254] : rail ? [.16,.82,1] : [.883,.773,.41];
  const seed = Math.floor(Math.abs(fx * 9 - fz * 19)), R = mulberry(seed);
  cityReveals(g,fx,fz,face,width,height,sty,3.28,stone);
  const half = width/2-.22, len = half*2;
  box(0,.184,.132,len,.368,.264,stone,16);
  box(0,.435,.09,len,.141,.18,trim);
  box(0,3.779,.302,len,.448,.604,frame);
  box(0,3.41,.77,len,.156,1.56,trim,11);
  box(0,3.33,1.49,len,.07,.135,silver);
  for (let j=0;j<5;j++) {
    const w = len/5, u = w*(j-2);
    for (const s of [-1,1]) {
      const p=u+s*w*.39;
      strut([p,4.3,0],[p,3.48,1.47],.069,silver);
      box(p,4.3,.035,.172,.23,.065,frame);
    }
    box(u,3.37,1.572,w-.58,.082,.064,line,0,(j+seed)%4 ? .74:.11);
    box(u-w/2,1.74,.21,.38,3.48,.42,stone,16);
    if ((j+seed)%3===1) {
      box(u,1.75,.1,w-.43,3.2,.19,stone,16);
      box(u,1.35,.212,2.49,2.7,.13,dark);
      for (const s of [-1,1]) {
        const p = u+s*.579;
        box(p,1.296,.293,1.133,2.592,.067,trim);
        box(p,1.846,.332,.713,.596,.049,frame);
        box(p,1.846,.361,.648,.524,.018,dark,10);
        box(p,.193,.337,1.132,.354,.04,silver);
        box(p-s*.405,1.077,.388,.062,.47,.093,silver);
        for (let i=0;i<3;i++) box(p+s*.531,.34+i*.875,.357,.072,.164,.039,silver);
      }
      box(u,2.958,.208,1.67,.267,.216,dark);
      box(u,2.956,.332,1.511,.142,.03,line,0,1.32);
      for (let i=0;i<4;i++) box(u+1.78,.9+i*.43,.232,.603,.401,.157,frame);
      box(u+1.78,1.764,.322,.358,.076,.052,line,0,.82);
    } else {
      // Recessed windows protected by horizontal security bars, or
      // vented roller doors with exposed spring boxes.
      const shutter = (j+seed)%4===0;
      if (shutter) {
        box(u,1.622,.131,w-.59,3.244,.262,trim,8);
        for (let i=1;i<=13;i++) box(u,.221*i,.291,w-.66,.037,.061,frame);
        box(u,3.018,.287,w-.51,.38,.336,silver);
      } else {
        for (const h of [.664,2.804]) box(u,h,.189,w-.41,.267,.388,stone,16);
        for (let i=-2;i<=2;i++) box(u+i*(w-.54)/4,1.772,.223,.087,1.926,.114,frame);
        for (let i=-2;i<=2;i++) box(u,1.73+i*.351,.283,w-.51,.038,.041,silver);
      }
    }
    if (west || (j+seed)%2===0) {
      const h = 6.105+3.3*(j%3);
      cityCondenser(F,u+w*.201,h,R()>.33,true);
      if (west) cityCondenser(F,u+w*.201-1.54,h,R()>.52,true);
      box(u,h-.58,.48,3.87,.146,.98,silver);
    }
    if ((j+seed)%2===0) {
      for (const d of [.25,.489]) pipe([u-w/2,3.491,d],[u-w/2,Math.min(24.6,height),d],.138,d===.25?trim:frame);
      for (let i=0;i<6;i++) box(u-w/2,4.5+i*3.3,.296,.329,.118,.626,silver);
    }
  }
  for (const h of [6.51,9.813]) {
    box(0,h,.29,len,.161,.58,stone,16);
    box(0,h-.123,.46,len-.39,.065,.123,trim);
  }
}

// Glazed transit links crossing the avenues between the plaza and the
// district walls. Not accessible from the street. Same shader as the towers.
function citySkybridges(g) {
  const iron = [.097,.131,.155], warm = [1,.53,.22];
  for (const [x,z,deck,face] of [[-53,0,16.5,'+x'],[0,-63,19.8,'+z'],[61,0,26.4,'-x']]) {
    const {box,strut} = cityElevation(g,x,z,face);
    box(0,deck+1.65,0,12.2,3.3,3.5,[.078,.122,.17],1.1);
    for (const s of [-1,1]) {
      box(0,deck-.1,s*1.8,12.2,.51,.36,iron);
      box(0,deck+3.42,s*1.8,12.2,.39,.36,iron);
      for (let i = -3; i < 3; i++) strut([i*2,deck+(i%2?3.35:0),s*1.84],[(i+1)*2,deck+(i%2?0:3.35),s*1.84],.15,iron);
      box(0,deck-.33,s*1.8,11.8,.08,.11,warm,0,.64);
      for (const z0 of [-1.42,1.42]) strut([s*3.4,deck-.1,z0],[s*6,deck-2.7,z0],.25,iron);
    }
    for (const y of [deck-.08,deck+3.4]) box(0,y,0,12.2,.24,3.6,iron);
    for (const z0 of [-.95,0,.95]) box(0,deck-.28,z0,12.2,.22,.27,iron);
    WORLD.boxes.push({x0:x-(x?2:6),x1:x+(x?2:6),y0:deck-.35,y1:deck+3.6,z0:z-(x?6:2),z1:z+(x?6:2)});
  }
}

const KAWARA = [0.105, 0.11, 0.122];    // ibushi-gawara: smoke-fired clay tile, silver grey (mat 28)
const SOFFIT = [0.075, 0.048, 0.032];   // the boards under the eaves
const TIMBER = [0.1, 0.062, 0.04];      // posts, beams, brackets
const PLASTER = [0.6, 0.57, 0.51];      // white lime plaster
const AGED = [0.2, 0.14, 0.09];         // weathered bargeboards and fascias

/* A Japanese roof in its own frame: x along the ridge, z across it, centred on (cx, cz), turned by ry (0 or a quarter
   turn). Every point's height comes from one function of its distance d in from the nearest eave, so the faces meet
   exactly along the hips:
     h(d) = ye + H (a t + (1 - a) t^2),  t = d / hz     (shallow at the eave, steepening toward the ridge: the sori curve)
   plus a lift that sweeps the eaves up toward each corner. Ds > 0 makes an irimoya: hip faces on the ends up to depth Ds,
   then a vertical gable (tsuma) set back under the long faces, which overhang it by og. Ds = 0 is a plain gable.
   o: { cx, cz, ry, hx, hz, ye, H, a, Ds, og, L, E, th, tile, ridge, discs, rafters, tsuma, oni, oniH } */
function jRoof(g, o) {
  const { cx, cz, hx, hz, ye, H } = o, ry = o.ry || 0, a = o.a ?? 0.4, Ds = o.Ds || 0, og = o.og ?? 0.6, L = o.L ?? 0.5, E = o.E ?? 4,
    th = o.th ?? 0.22, tile = o.tile || KAWARA, mat = 28;
  const cr = Math.cos(ry), sr = Math.sin(ry);
  const W = (x, z) => [cx + cr * x + sr * z, cz - sr * x + cr * z], WV = (x, z) => [cr * x + sr * z, -sr * x + cr * z];
  const prof = (d) => { const t = Math.min(1, Math.max(0, d / hz)); return H * (a * t + (1 - a) * t * t); };
  const lift = (e) => { const k = Math.max(0, 1 - e / E); return L * k * k; };
  // face height functions in the local frame: long faces (+-z) and hip ends (+-x)
  const hLong = (x, z) => { const d = hz - Math.abs(z); return ye + prof(d) + lift(hx - Math.abs(x) + d); };
  const hHip = (x, z) => { const d = hx - Math.abs(x); return ye + prof(d) + lift(d + hz - Math.abs(z)); };
  const nrm = (f, x, z) => { const e = 0.01, gx = (f(x + e, z) - f(x - e, z)) / (2 * e), gz = (f(x, z + e) - f(x, z - e)) / (2 * e), [wx, wz] = WV(-gx, -gz), l = Math.hypot(wx, 1, wz); return [wx / l, 1 / l, wz / l]; };
  const i0 = g.i.length;
  const V = (x, y, z, n, c, m) => { const [wx, wz] = W(x, z); return g._vert(null, wx, y, wz, n[0], n[1], n[2], c, 0, m); };
  // a patch of roof: P(s, t) -> local [x, z] for s, t in [0, 1]; top tiles and the soffit boards th below, facing down
  const patch = (P, f, ns, nt) => {
    for (const under of [false, true]) {
      const b0 = g.n;
      for (let j = 0; j <= nt; j++) for (let i = 0; i <= ns; i++) {
        const [x, z] = P(i / ns, j / nt), n = nrm(f, x, z), y = f(x, z);
        if (under) V(x, y - th, z, [-n[0], -n[1], -n[2]], SOFFIT, 13); else V(x, y, z, n, tile, mat);
      }
      for (let j = 0; j < nt; j++) for (let i = 0; i < ns; i++) { const p = b0 + j * (ns + 1) + i, q = p + ns + 1; g.i.push(p, p + 1, q + 1, p, q + 1, q); }
    }
  };
  // a fascia along an exposed edge (list of local [x, z] on the roof): from the tiles down by depth, facing outward
  const fascia = (pts, f, depth, col, out) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], [nx, nz] = WV(out[0], out[1]);
      const y0 = f(x0, z0), y1 = f(x1, z1), n = [nx, 0, nz], b = g.n;
      V(x0, y0 + 0.02, z0, n, col, 13); V(x1, y1 + 0.02, z1, n, col, 13); V(x1, y1 - depth, z1, n, col, 13); V(x0, y0 - depth, z0, n, col, 13);
      g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };
  const seq = (n, fn) => { const r = []; for (let k = 0; k <= n; k++) r.push(fn(k / n)); return r; };
  const xs = hx - Ds, xg = Ds > 0 ? xs + og : hx;            // where the hip skirt ends, and how far the long faces reach
  const nS = (len) => Math.max(4, Math.ceil(len / 0.9)), nD = (len) => Math.max(3, Math.ceil(len / 0.32));
  for (const sz of [-1, 1]) {
    if (Ds > 0) {
      patch((s, t) => { const d = t * Ds; return [(s * 2 - 1) * (hx - d), sz * (hz - d)]; }, hLong, nS(2 * hx), nD(Ds));                 // long face, eave to skirt top
      patch((s, t) => { const d = Ds + t * (hz - Ds); return [(s * 2 - 1) * xs, sz * (hz - d)]; }, hLong, nS(2 * hx), nD(hz - Ds));      // and on up to the ridge
      for (const sx of [-1, 1]) patch((s, t) => { const d = Ds + t * (hz - Ds); return [sx * (xs + s * og), sz * (hz - d)]; }, hLong, 2, nD(hz - Ds));   // over the gable
    } else patch((s, t) => [(s * 2 - 1) * hx, sz * hz * (1 - t)], hLong, nS(2 * hx), nD(hz));
  }
  if (Ds > 0) for (const sx of [-1, 1]) patch((s, t) => { const d = t * Ds; return [sx * (hx - d), (s * 2 - 1) * (hz - d)]; }, hHip, nS(2 * hz), nD(Ds));
  // fascias: every eave, the gable edges, and the underside of the overhang where it clears the skirt
  for (const sz of [-1, 1]) fascia(seq(nS(2 * hx), (s) => [(s * 2 - 1) * hx, sz * hz]), hLong, th + 0.06, AGED, [0, sz]);
  if (Ds > 0) for (const sx of [-1, 1]) {
    fascia(seq(nS(2 * hz), (s) => [sx * hx, (s * 2 - 1) * hz]), hHip, th + 0.06, AGED, [sx, 0]);
    for (const sz of [-1, 1]) fascia(seq(2, (s) => [sx * (xs + s * og), sz * (hz - Ds)]), hLong, th, AGED, [0, sz]);
  }
  // bargeboards (hafu) down both slopes of each gable, deeper than the eave fascia
  for (const sx of [-1, 1]) fascia(seq(nD(hz - Ds) * 2, (s) => [sx * xg, (s * 2 - 1) * (hz - Ds)]), hLong, th + 0.32, AGED, [sx, 0]);
  // the gable walls themselves: white plaster between dark timbers, set back under the overhang
  if (Ds > 0 && o.tsuma !== false) for (const sx of [-1, 1]) {
    const x = sx * xs, n = WV(sx, 0), zs = seq(16, (s) => (s * 2 - 1) * (hz - Ds)), bot = (z) => hHip(x, z) - 0.05, top = (z) => hLong(x, z) - th;
    for (let k = 0; k < zs.length - 1; k++) { const b = g.n, z0 = zs[k], z1 = zs[k + 1];
      V(x, bot(z0), z0, [n[0], 0, n[1]], PLASTER, 20); V(x, bot(z1), z1, [n[0], 0, n[1]], PLASTER, 20); V(x, top(z1), z1, [n[0], 0, n[1]], PLASTER, 20); V(x, top(z0), z0, [n[0], 0, n[1]], PLASTER, 20);
      g.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const beam = (z0, y0, z1, y1, w) => { const [ax, az] = W(x + sx * 0.06, z0), [bx, bz] = W(x + sx * 0.06, z1); g.box(M4.align(PM.c, ax, y0, az, bx, y1, bz, w, w, 0, 1, 0), TIMBER, 0, 13); };
    const yb = bot(0) + 0.12; beam(-(hz - Ds), yb, hz - Ds, yb, 0.16);                                 // tie beam along the foot
    for (const zf of [-0.5, 0, 0.5]) { const z = zf * (hz - Ds); beam(z, yb, z, top(z) - 0.02, 0.13); }   // struts up to the ridge
    // gegyo: a pendant board under the apex, gilt-capped
    const [gx, gz] = W(sx * (xg + 0.1), 0), ga = hLong(sx * xg, 0) - th - 0.3;
    g.rbox(M4.trs(PM.c, gx, ga, gz, 0, ry + Math.PI / 2, 0, 1, 1, 1), 0.9, 0.5, 0.08, 0.04, AGED, 0, 13, 2);
    g.cyl(M4.align(PM.c, gx, ga, gz, gx + n[0] * 0.07, ga, gz + n[1] * 0.07, 0.26, 0.26, 0, 1, 0), [0.55, 0.4, 0.14], 0, 4, 10);
  }
  // round tile ends (tomoe-gawara) along every eave, lined up with the cover-tile rows the shader paints
  if (o.discs !== false) {
    const P = 0.3, dr = o.discR || 0.17, row = (f, ax, len, fixed, sAxis, out) => {   // sAxis 'x': points (u, fixed); 'z': (fixed, u)
      const [ox, oz] = WV(out[0], out[1]), tA = [-oz, ox], c0 = W(sAxis === 'x' ? 0 : fixed, sAxis === 'x' ? fixed : 0), dir = WV(sAxis === 'x' ? 1 : 0, sAxis === 'x' ? 0 : 1);
      const du = dir[0] * tA[0] + dir[1] * tA[1], u0 = c0[0] * tA[0] + c0[1] * tA[1];   // world u = u0 + du * s along the edge
      for (let k = Math.ceil((u0 - Math.abs(du) * len) / P - 0.5); (k + 0.5) * P <= u0 + Math.abs(du) * len; k++) {
        const s = ((k + 0.5) * P - u0) / du; if (Math.abs(s) > len - 0.12) continue;
        const lx = sAxis === 'x' ? s : fixed, lz = sAxis === 'x' ? fixed : s, y = f(lx, lz) - 0.07, [px, pz] = W(lx, lz);
        g.cyl(M4.align(PM.c, px - ox * 0.02, y - 0.012, pz - oz * 0.02, px + ox * 0.07, y - 0.03, pz + oz * 0.07, dr, dr, 0, 1, 0), tile, 0, 0, 8);
      }
    };
    for (const sz of [-1, 1]) row(hLong, 0, hx, sz * (hz + 0.005), 'x', [0, sz]);
    if (Ds > 0) for (const sx of [-1, 1]) row(hHip, 0, hz, sx * (hx + 0.005), 'z', [sx, 0]);
  }
  // rafter tails under the eaves, square-cut, clear of the corners where the fan would cross the next face
  if (o.rafters !== false) {
    const rf = (f, Pt, n) => { for (let k = 0; k <= n; k++) { const s = k / n, [x0, z0] = Pt(s, 0.04), [x1, z1] = Pt(s, 1.5);
      const [ax, az] = W(x0, z0), [bx, bz] = W(x1, z1); g.box(M4.align(PM.c, ax, f(x0, z0) - th - 0.06, az, bx, f(x1, z1) - th - 0.06, bz, 0.1, 0.12, 0, 1, 0), TIMBER, 0, 13); } };
    for (const sz of [-1, 1]) { const span = hx - 1.9, n = Math.floor(2 * span / 0.5); rf(hLong, (s, d) => [(s * 2 - 1) * span, sz * (hz - d)], n); }
    if (Ds > 0) for (const sx of [-1, 1]) { const span = hz - 1.9, n = Math.floor(2 * span / 0.5); if (n > 0) rf(hHip, (s, d) => [sx * (hx - d), (s * 2 - 1) * span], n); }
  }
  g._fixWinding(i0);
  // ridges: the main ridge (stacked noshi tiles under a round cap), the hips, and the descending ridges down the gables
  const rw = o.ridge || 0.6, yr = ye + H + lift(hx - xg + hz);
  { const [ax, az] = W(-xg - 0.05, 0), [bx, bz] = W(xg + 0.05, 0);
    g.box(M4.align(PM.c, ax, yr + rw * 0.28, az, bx, yr + rw * 0.28, bz, rw * 0.9, rw * 0.8, 0, 1, 0), tile, 0, mat);
    g.cyl(M4.align(PM.c, ax, yr + rw * 0.68, az, bx, yr + rw * 0.68, bz, rw * 0.62, rw * 0.62, 0, 1, 0), tile, 0, 0, 10, 0.5, 0.5, true); }
  const ridgeLine = (pts, r) => g.tube(pts.map(([x, z, y]) => { const [wx, wz] = W(x, z); return [wx, y + r * 0.6, wz]; }), pts.map(() => r), tile, 0, 0, 7, true);
  if (Ds > 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) ridgeLine(seq(10, (s) => { const d = 0.12 + s * (Ds - 0.12); return [sx * (hx - d), sz * (hz - d), hLong(sx * (hx - d), sz * (hz - d))]; }), rw * 0.32);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ridgeLine(seq(10, (s) => { const z = sz * s * (hz - Ds - 0.15), x = sx * (xg - 0.22); return [x, z, hLong(x, z)]; }), rw * 0.28);
  // onigawara (Meshy): the demon-face tiles that cap each ridge end
  if (o.oni === true) {   // off: no onigawara model ships
    const oh = o.oniH || rw * 1.9, put = (x, z, y, yaw, h) => { const [wx, wz] = W(x, z); propSpot('onigawara', wx, wz, yaw + ry, h, 0, 1, y); };
    for (const sx of [-1, 1]) put(sx * (xg + 0.02), 0, yr - 0.05, sx > 0 ? Math.PI / 2 : -Math.PI / 2, oh);
    if (Ds > 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(sx * (hx - 0.3), sz * (hz - 0.3), hLong(sx * (hx - 0.3), sz * (hz - 0.3)) + 0.05, Math.atan2(sx, sz), oh * 0.55);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const z = sz * (hz - Ds - 0.15), x = sx * (xg - 0.22); put(x, z, hLong(x, z) + 0.05, sz > 0 ? 0 : Math.PI, oh * 0.45); }
  }
  return { hLong, hHip, yr };
}

/* ---------- Japanese manor: cut-stone platform, engawa veranda, shoji hall, irimoya roof ---------- */
function propManor(g, x, z, solid) {
  const R = mulberry(219), stone = [0.25, 0.245, 0.23], wood = [0.17, 0.11, 0.065], dark = TIMBER, shoji = [1.0, 0.82, 0.58];
  const B = (bx, by, bz, sx, sy, sz, c, e, mat) => g.box(M4.trs(PM.a, x + bx, by, z + bz, 0, 0, 0, sx, sy, sz), c, e, mat);
  const RB = (bx, by, bz, sx, sy, sz, c, mat = 13, r = 0.02) => g.rbox(pT(PM.a, x + bx, by, z + bz), sx, sy, sz, r, c, 0, mat, 1);
  const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  // ---- the platform (kidan): a core faced with two courses of cut stone and a capstone lip, every block its own shade ----
  B(0, 0.55, 0, 19.9, 1.1, 11.9, tone(stone, 0.8), 0, 16); solid(x - 10, x + 10, 0, 1.15, z - 6, z + 6);
  const course = (y0, y1, out, lip) => {
    for (const [ax, sx, sz, len] of [['x', 0, -1, 20], ['x', 0, 1, 20], ['z', -1, 0, 12], ['z', 1, 0, 12]]) {
      let a = -len / 2;
      while (a < len / 2 - 0.05) {
        const bl = Math.min(len / 2 - a, 0.9 + R() * 0.8), mid = a + bl / 2, c = tone(stone, 0.82 + R() * 0.32);
        if (ax === 'x') B(mid, (y0 + y1) / 2, sz * (6 + out / 2), bl - 0.035, y1 - y0 - 0.03, lip, c, 0, 16);
        else B(sx * (10 + out / 2), (y0 + y1) / 2, mid, lip, y1 - y0 - 0.03, bl - 0.035, c, 0, 16);
        a += bl;
      }
    }
  };
  course(0, 0.5, 0.08, 0.12); course(0.5, 0.97, 0.06, 0.1); course(0.97, 1.13, 0.1, 0.24);
  // steps up to the open front, each under the 0.32 m you can walk up, slabs with a nosing
  for (let i = 0; i < 3; i++) { const h = 0.29 * (i + 1), d = 0.45, zz = -6 - (2.5 - i) * d; B(0, h / 2, zz, 5, h, d, tone(stone, 0.9 + i * 0.05), 0, 16); B(0, h - 0.04, zz - 0.03, 5.1, 0.08, d + 0.06, tone(stone, 1.05), 0, 16); solid(x - 2.5, x + 2.5, 0, h, z - 6 - (3 - i) * d, z - 6 - (2 - i) * d); }
  // ---- engawa: a deck of long boards with a dark edge beam ----
  for (let k = 0; k < 55; k++) { const bz = -5.5 + 0.1 + k * 0.2; B(0, 1.09, bz, 18, 0.14, 0.188, tone(wood, 0.85 + R() * 0.3), 0, 13); }
  for (const s of [-1, 1]) { B(0, 1.02, s * 5.5, 18.1, 0.2, 0.14, dark, 0, 13); B(s * 9.0, 1.02, 0, 0.14, 0.2, 11, dark, 0, 13); }
  // ---- veranda posts on bracket blocks, a tie beam (nuki) and the eave beam (keta) they carry ----
  const posts = [];
  for (let px = -8.6; px <= 8.61; px += 2.15) for (const pz of [-5.2, 5.2]) posts.push([px, pz]);
  for (let pz = -3.1; pz <= 3.11; pz += 2.07) for (const px of [-8.6, 8.6]) posts.push([px, pz]);
  for (const [px, pz] of posts) {
    RB(px, 2.965, pz, 0.26, 3.61, 0.26, dark);
    RB(px, 4.86, pz, 0.42, 0.18, 0.42, dark, 13, 0.03);                                     // masu block
    const alongX = Math.abs(pz) > 5;
    RB(px, 4.86, pz, alongX ? 1.3 : 0.16, 0.14, alongX ? 0.16 : 1.3, tone(dark, 1.15), 13, 0.03);   // hijiki bracket arm
  }
  for (const s of [-1, 1]) {
    RB(0, 5.07, s * 5.2, 17.6, 0.25, 0.28, dark); RB(s * 8.6, 5.07, 0, 0.28, 0.25, 10.7, dark);   // keta
    RB(0, 4.3, s * 5.2, 17.4, 0.2, 0.12, dark); RB(s * 8.6, 4.3, 0, 0.12, 0.2, 10.6, dark);       // nuki
  }
  // ---- the hall: kick panel, shoji with real kumiko lattice, nageshi beam, glowing ranma transom, plaster up to the roof ----
  const bay = (px, pz, w, alongX, open) => {
    const P = (a, y, sa, sy, so, c, e = 0, mat = 13) => B(alongX ? px + a : px, y, alongX ? pz : pz + a, alongX ? sa : so, sy, alongX ? so : sa, c, e, mat);
    if (open) return;
    P(0, 1.39, w, 0.46, 0.09, tone(wood, 0.7));                                              // koshi-ita
    P(0, 2.585, w - 0.06, 1.93, 0.035, tone(shoji, 0.92 + R() * 0.1), 0.68, 0);              // paper transmits light without a point source in each screen
    for (const s of [-1, 1]) P(s * (w / 2 - 0.05), 2.585, 0.07, 1.95, 0.09, dark);          // stiles
    for (const y of [1.65, 3.52]) P(0, y, w, 0.07, 0.09, dark);                             // rails
    for (let k = 1; k < 4; k++) P(-w / 2 + w * k / 4, 2.585, 0.025, 1.9, 0.07, dark);     // kumiko
    for (let k = 1; k < 6; k++) P(0, 1.65 + 1.87 * k / 6, w - 0.1, 0.025, 0.07, dark);
  };
  const wall = (cx, cz, len, alongX, door) => {
    const n = Math.round(len / 1.8), step = len / n;
    for (let i = 0; i < n; i++) { const o = -len / 2 + step * (i + 0.5); bay(alongX ? cx + o : cx, alongX ? cz : cz + o, step - 0.22, alongX, door && Math.abs(o) < 1.5); }
    for (let i = 0; i <= n; i++) { const o = -len / 2 + step * i; if (door && Math.abs(o) < 1) continue; RB(alongX ? cx + o : cx, 2.86, alongX ? cz : cz + o, 0.22, 3.4, 0.22, dark); }   // hashira
    const W = (y, sy, so, c, e = 0, mat = 13) => B(cx, y, cz, alongX ? len + 0.2 : so, sy, alongX ? so : len + 0.2, c, e, mat);
    W(3.65, 0.2, 0.3, dark);                                                                   // nageshi
    W(4.02, 0.52, 0.04, tone(shoji, 0.7), 0.6, 0);                                             // ranma paper
    for (let a = -len / 2 + 0.1; a < len / 2; a += 0.2) B(alongX ? cx + a : cx, 4.02, alongX ? cz : cz + a, alongX ? 0.05 : 0.1, 0.52, alongX ? 0.1 : 0.05, dark, 0, 13);
    W(4.4, 0.24, 0.28, dark);                                                                  // head beam
    W(5.15, 1.3, 0.2, PLASTER, 0, 20);                                                         // kokabe
  };
  wall(0, -4, 15, true, true); wall(0, 4, 15, true, false); wall(-7.5, 0, 8, false, false); wall(7.5, 0, 8, false, false);
  // noren over the open doorway: three indigo panels, the house crest on the middle one
  for (const k of [-1, 0, 1]) B(k * 0.98, 3.86, -4.02, 0.94, 0.95, 0.02, [0.025, 0.04, 0.1], 0, 15);
  g.cyl(M4.trs(PM.a, x, 3.9, z - 4.04, Math.PI / 2, 0, 0, 0.42, 0.01, 0.42), [0.62, 0.6, 0.55], 0, 15, 16);
  B(0, 4.33, -4.05, 3.1, 0.05, 0.05, dark, 0, 13);
  // ---- inside: ceiling with battens, tatami, low table, cushions, alcove with scroll and katana, paper lamps ----
  B(0, 4.55, 0, 15.4, 0.3, 8.4, tone(wood, 0.6), 0, 13);
  for (let k = -8; k <= 8; k++) B(0, 4.38, k * 0.45, 14.8, 0.05, 0.05, dark, 0, 13);
  // the hall is enterable: thin walls with the doorway gap
  for (const s of [-1, 1]) { solid(x + s * 1.4 - (s < 0 ? 6.1 : 0), x + s * 1.4 + (s > 0 ? 6.1 : 0), 1.15, 4.6, z - 4.1, z - 3.9); solid(x + s * 7.4, x + s * 7.6, 1.15, 4.6, z - 4.1, z + 4.1); }
  solid(x - 7.6, x + 7.6, 1.15, 4.6, z + 3.9, z + 4.1);
  for (let i = -3; i <= 3; i++) for (let k = -1; k <= 1; k++) { B(i * 2, 1.18, k * 2.5, 1.95, 0.04, 2.45, tone([0.42, 0.38, 0.2], 0.92 + R() * 0.12), 0, 13); B(i * 2, 1.17, k * 2.5, 1.97, 0.035, 2.47, [0.04, 0.035, 0.03], 0, 15); }
  B(0, 1.42, 0.6, 2.4, 0.08, 1.2, [0.08, 0.04, 0.03], 0, 13); for (const s of [-1, 1]) for (const t of [-1, 1]) B(s * 1.05, 1.3, 0.6 + t * 0.5, 0.08, 0.2, 0.08, [0.08, 0.04, 0.03], 0, 13);
  for (const [cx, cz] of [[-1.8, 0.6], [1.8, 0.6], [0, -0.4], [0, 1.6]]) g.rbox(pT(PM.a, x + cx, 1.24, z + cz), 0.6, 0.09, 0.6, 0.035, [0.45, 0.08, 0.1], 0, 15, 2);
  B(0, 2.4, 3.6, 3, 2.4, 0.5, [0.1, 0.06, 0.04], 0, 13); B(0, 2.6, 3.3, 1.6, 1.8, 0.04, [0.85, 0.8, 0.7], 0.3, 0);    // alcove with a hanging scroll
  B(0, 1.9, 3.25, 0.9, 0.05, 0.05, [0.1, 0.1, 0.1], 0, 4); B(0, 1.95, 3.2, 0.95, 0.03, 0.03, [0.8, 0.8, 0.85], 0.2, 4);  // katana on its stand
  for (const lx of [-5, 5]) { g.lathe(pT(PM.a, x + lx, 1.2, z + 2.5), [[0.05, 0], [0.18, 0.1], [0.2, 0.5], [0.16, 0.8], [0.05, 0.85]], [1, 0.7, 0.4], 1.8, 15, 10, true, true); }
  WORLD.lights.push({ p: [x, 3.4, z + 0.5], r: 10, c: [1.4, 0.95, 0.5], shop: true });
  // ---- the roof: irimoya, eaves 2 m past the posts, corners swept up ----
  jRoof(g, { cx: x, cz: z, hx: 10.6, hz: 7.2, ye: 4.75, H: 4.2, a: 0.4, Ds: 3.6, og: 0.7, L: 0.6, E: 5, th: 0.24, ridge: 0.62, oniH: 1.15 });
  // hanging lanterns from the keta, warm light spilling onto the veranda
  for (const lx of [-6, -2, 2, 6]) propChochin(g, x + lx, 4, z - 5.6, 5.36);
  for (const s of [-1, 1]) {
    WORLD.lights.push({ p: [x + s * 2, 4, z - 5.6], r: 6.8, c: [1.45, 0.68, 0.22], shop: true });
    WORLD.lights.push({ p: [x + s * 7, 3, z], r: 9, c: [1.4, 0.9, 0.45], shop: true });
  }
}

// tsuiji-bei: a plastered compound wall on a cut-stone footing, dark posts through it, under its own little tiled roof
function propCompoundWall(g, x0, z0, x1, z1, solid) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = mulberry(Math.floor(cx * 31 + cz * 7));
  const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
  for (let a = -L / 2; a < L / 2 - 0.05;) {   // footing stones
    const bl = Math.min(L / 2 - a, 0.7 + R() * 0.6), k = 0.8 + R() * 0.3, m = a + bl / 2;
    g.box(M4.trs(PM.a, cx + ux * m, 0.27, cz + uz * m, 0, ry, 0, 0.68, 0.54, bl - 0.03), [0.24 * k, 0.235 * k, 0.22 * k], 0, 16); a += bl;
  }
  g.box(M4.trs(PM.a, cx, 1.32, cz, 0, ry, 0, 0.5, 1.6, L), PLASTER, 0, 20);
  for (let a = -L / 2 + 0.15; a <= L / 2; a += 2.0) g.box(M4.trs(PM.a, cx + ux * a, 1.32, cz + uz * a, 0, ry, 0, 0.58, 1.6, 0.16), TIMBER, 0, 13);
  g.box(M4.trs(PM.a, cx, 2.06, cz, 0, ry, 0, 0.6, 0.12, L), TIMBER, 0, 13);
  jRoof(g, { cx, cz, ry: ry - Math.PI / 2, hx: L / 2 + 0.15, hz: 0.62, ye: 2.06, H: 0.42, a: 0.5, L: 0, th: 0.1, ridge: 0.2, rafters: false, oni: false, discs: false });
  solid(Math.min(x0, x1) - 0.25, Math.max(x0, x1) + 0.25, 0, 2.2, Math.min(z0, z1) - 0.25, Math.max(z0, z1) + 0.25);
}
// munamon gate: two pillars on stone feet, tie and header beams, a tiled gable roof, its heavy doors swung open inside
function propGate(g, x, z, w, solid) {
  const h = 3.7;
  for (const s of [-1, 1]) {
    g.rbox(pT(PM.a, x + s * w / 2, h / 2, z), 0.4, h, 0.4, 0.03, TIMBER, 0, 13, 1); solid(x + s * w / 2 - 0.2, x + s * w / 2 + 0.2, 0, 3.2, z - 0.2, z + 0.2);
    g.rbox(pT(PM.a, x + s * w / 2, 0.12, z), 0.62, 0.24, 0.62, 0.05, [0.24, 0.235, 0.22], 0, 16, 1);
    // the door leaf, open against the inside of the gate: planks, three iron straps
    const dx = x + s * (w / 2 - 0.12), dz = z + 0.3 + 1.15;
    g.box(M4.trs(PM.a, dx, 1.65, dz, 0, 0, 0, 0.1, 3.0, 2.3), [0.15, 0.095, 0.055], 0, 13);
    for (const y of [0.6, 1.65, 2.7]) g.box(M4.trs(PM.a, dx, y, dz, 0, 0, 0, 0.13, 0.1, 2.32), [0.05, 0.05, 0.055], 0, 4);
    solid(dx - 0.06, dx + 0.06, 0, 3.15, dz - 1.15, dz + 1.15);
  }
  g.rbox(pT(PM.a, x, 2.9, z), w + 0.5, 0.2, 0.16, 0.02, TIMBER, 0, 13, 1);
  g.rbox(pT(PM.a, x, 3.55, z), w + 1.4, 0.3, 0.34, 0.03, TIMBER, 0, 13, 1);
  for (const s of [-1, 1]) g.rbox(pT(PM.a, x + s * w / 2, 3.78, z), 0.36, 0.16, 1.9, 0.03, TIMBER, 0, 13, 1);   // beams carrying the roof
  g.rbox(pT(PM.a, x, 3.22, z - 0.12), 1.3, 0.55, 0.06, 0.02, [0.06, 0.04, 0.03], 0, 13, 1);                    // name board
  g.box(M4.trs(PM.a, x, 3.22, z - 0.155, 0, 0, 0, 1.18, 0.43, 0.01), [0.55, 0.42, 0.16], 0, 4);
  jRoof(g, { cx: x, cz: z, hx: w / 2 + 1.5, hz: 1.75, ye: 3.82, H: 1.05, a: 0.45, L: 0.28, E: 1.6, th: 0.16, ridge: 0.34, oniH: 0.55, discR: 0.14 });
}
