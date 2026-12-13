/* The far shore of Sakura. The water mesh, its deep-water exclusion, the map
   and the two approach tracks all come from the same surveying points. Closed
   loops omit the repeated first point. All scenery uses private random streams. */
const SAKURA_SHORE = [], SAKURA_DEEP = [], SAKURA_TRAIL = [], SAKURA_LINKS = [];

function buildSakuraLake(C) {
  const g = C.getG(), f = C.getForest();
  const stone = [.24, .224, .205], moss = [.071, .116, .066], cedar = [.105, .057, .038];
  const tint = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const interpolate = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const next = (arr, i) => arr[(i + arr.length) % arr.length];
  const center = [0, 269];
  const radial = (p, d) => interpolate(p, center, -d / distance(p, center));
  const box = (x, y, z, sx, sy, sz, col = cedar, e = 0, mat = 13) =>
    g.box(M4.trs(PM.a, x, y, z, 0, 0, 0, sx, sy, sz), col, e, mat);
  function curve(knots, closed, spacing) {
    const out = [], n = knots.length;
    const at = i => closed ? next(knots, i) : knots[clamp(i, 0, n - 1)];
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      const steps = Math.ceil(distance(b, c) / spacing);
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        out.push(b.map((v, j) => v + .5 * t * ((c[j] - a[j]) +
          t * ((2 * a[j] - 5 * v + 4 * c[j] - d[j]) + t * (3 * (v - c[j]) + d[j] - a[j])))));
      }
    }
    if (!closed) out.push(knots[n - 1]);
    return out;
  }
  for (const line of [SAKURA_SHORE, SAKURA_DEEP, SAKURA_TRAIL, SAKURA_LINKS]) line.length = 0;

  // A long sweep into a pair of coves, with a shallower western shelf.
  // Keep the bank star-shaped about the sounding point for watertight rings.
  const shoreline = curve([
    [-16,236.8],[-7,240],[3,242],[10,238.5],[18,237],[25,239],[29,246],
    [39,250],[43,255],[41,263],[44,270],[46,281],[41,288],[33,290],
    [27,297],[20,300.5],[15,301.8],[5,301.8],[-3,299],[-12,295],
    [-20,298],[-30,296],[-35,292],[-36,285],[-42,280],[-45,274],
    [-41,265],[-43,257],[-39,249],[-31,246],[-25,240]
  ], true, 1.1);
  SAKURA_TRAIL.push(...curve([
    [-16,232],[-6,234.4],[4,237],[16,232],[25,233],[32,239],[38,244],
    [47,250],[49.5,257],[46,265],[51,278],[49.5,287],[39,294],
    [32,300],[23,306.5],[12,309],[2,308],[-6,306],[-13,301],
    [-22,304],[-32,302],[-41,294],[-42,288],[-49,282],[-51,273],
    [-46.5,264],[-49,254],[-45,246],[-34,241],[-26,234]
  ], true, 1.55));
  for (const s of [-1, 1]) SAKURA_LINKS.push(curve([
    [s*16.5,208],[s*17,215],[s*16,221.5],[s*17.5,227],[s*16,232]
  ], false, 1.55));

  // The lakeside walk has a worn grit core and irregular moss shoulders.
  // Small differences in elevation between the loop and its two junctions
  // keep the joins from sparkling at shallow angles.
  function track(line, closed, y, seed) {
    const R = mulberry(seed), cross = [];
    for (let i = 0; i < line.length; i++) {
      const [x,z] = line[i];
      const a = !closed && !i ? line[i] : next(line, i - 1);
      const b = !closed && i === line.length - 1 ? line[i] : next(line, i + 1);
      const len = distance(a,b), nx = (b[1]-a[1])/len, nz = (a[0]-b[0])/len;
      const w = 1.05 + .26 * R() + .1 * Math.sin(i*.34);
      cross.push([-w-.24-R()*.32, -w, w, w+.24+R()*.32].map((d,j) => {
        const edge = j === 0 || j === 3;
        const c = tint(edge ? moss : [.315,.264,.195], .81 + .24*R());
        return g._vert(null, x+nx*d, edge ? y-.005 : y, z+nz*d, 0,1,0,c,0,17);
      }));
    }
    for (let i = 0; i < line.length - (closed ? 0 : 1); i++) {
      const row = cross[i], back = next(cross,i+1);
      for (let j = 0; j < 3; j++) g.i.push(row[j],back[j],back[j+1], row[j],back[j+1],row[j+1]);
    }
  }
  track(SAKURA_TRAIL,true,.024,118);
  for (const l of SAKURA_LINKS) track(l,false,.033,119);
  const R = mulberry(729446), r = (lo,hi) => lo + R()*(hi-lo);
  const n = shoreline.length, sounds = [], banks = [], ledges = [];
  let pastDeck = false;
  for (let i = 0; i < n; i++) {
    const a = TAU*i/n;
    const p = radial(shoreline[i], .37*Math.sin(a*17) + .23*Math.sin(a*31) + r(-.26,.26));
    const [x,z] = p;
    SAKURA_SHORE.push(p);
    const lip = radial(p,-.74);
    if (z>294 && lip[0]>=3.2 && lip[0]<=16.8) {
      if (!pastDeck) {
        pastDeck = true;
        SAKURA_DEEP.push([16.8,300.6],[16.8,296.12],[3.2,296.12],[3.2,300.6]);
      }
    } else SAKURA_DEEP.push(lip);

    const ledge = Math.sin(7*a+1) + .47*Math.sin(13*a) - .44*Math.cos(21*a);
    const deck = z>294 && x>1 && x<19;
    const rocky = !deck && ledge>.42 && !(x>-19 && x<-11 && z<242);
    ledges.push(rocky);
    const shelf = 1.4 + .22*Math.cos(3*a) - .22*ledge + r(-.19,.19);
    const eddy = rocky ? r(.36,.6) : .02;
    sounds.push([[0,.06,eddy],[shelf*.72,.39,eddy*.77],[shelf*2,1.15,.04],[shelf*4.4,2.65,0],[12+shelf*2,5.6,0]]
      .map(([d,h,e]) => [...radial(p,-d), h, e]));

    const rise = .088 + .046*rocky + r(-.017,.032);
    // Tuck the toe underneath the water plane. The grassy shoulder fades
    // into the existing garden lawn, with a damp pebble band in between.
    banks.push([[-.20,.016,[.091,.096,.105]], [.25,r(.047,.073),[.273,.247,.213]],
      [r(.59,.92),rise,[.355,.325,.269]], [r(1.02,1.48),rise*r(.72,1.27),[.162,.174,.108]],
      [r(1.59,2.35),.008,moss]].map(([d,y,c],j) => {
      const [u,v] = radial(p,d);
      const slope = (j-2)*.002;
      return g._vert(null,u,y,v,...norm3([slope*u,1,slope*(v-269)]),tint(c,r(.77,1.25)),0,17);
    }));
  }
  const deepCenter = [...center,8,0];
  for (let i = 0; i < n; i++) {
    const a = sounds[i], b = next(sounds,i+1);
    const s = banks[i], t = next(banks,i+1);
    for (let j = 1; j < s.length; j++) g.i.push(s[j-1],t[j-1],t[j], s[j-1],t[j],s[j]);
    for (let j = 1; j < a.length; j++) {
      sakuraWaterTri('lake',a[j-1],a[j],b[j-1]);
      sakuraWaterTri('lake',a[j],b[j],b[j-1]);
    }
    sakuraWaterTri('lake', a[4], deepCenter, b[4]);
  }

  // Broken slabs of granite. A darker skirt, chipped waist and a lighter
  // crown share a seam-free profile, including rocks emerging mid-shallow.
  function rock(target,x,z,size,y,scale,grounded) {
    const k = size > .44 ? 8 : 5, sy = size * scale;
    const a0 = R()*TAU, tone = r(.53,1.27);
    const c = R()<.35 ? [.15,.162,.184] : stone;
    const top = R()<.26 ? [.144,.155,.104] : c;
    const base = target.n;
    const slope = r(-.19,.19);
    for (let j = 0; j < k; j++) {
      const a = j*TAU/k + a0, dx = Math.cos(a), dz = Math.sin(a);
      const radius = size*r(.77,1.24);
      for (const [h,w,ny,col] of [
        [-.59,.79,.05,tint(c,.36)],[.18,1,.28,tint(c,.77)],[r(.66,.97)+dz*slope,r(.41,.71),.81,top]
      ]) {
        const normal = norm3([dx*(1-ny*.64),ny,dz*(1-ny*.64)]);
        target._vert(null,x+dx*radius*w,y+h*sy,z+dz*radius*w*.84,...normal,tint(col,tone),0,16);
      }
    }
    const crown = target._vert(null,x,y+sy,z,0,1,0,tint(top,tone*1.07),0,16);
    for (let j = 0; j < k; j++) {
      const u = base + j*3, v = base + (j+1)%k*3;
      target.i.push(u,u+1,v+1, u,v+1,v, u+1,u+2,v+2, u+1,v+2,v+1, u+2,crown,v+2);
    }
    if (grounded && y+sy>.28) WORLD.circles.push({x,z,r:size*.76,h:y+sy*.87});
  }
  // Sedge in clumps of varying heights, with a light-catching bent tip.
  function grass(target, x, y, z, height, blades) {
    const a0 = R()*TAU, green = R()>.42 ? [.124,.236,.088] : [.077,.135,.079];
    for (let j=0;j<blades;j++) {
      const a = a0 + j*2.4, dx = Math.cos(a), dz = Math.sin(a);
      const h = height*r(.55,1.32), w = r(.019,.036), span = r(.06,.26);
      const u = x+span*dx, v = z+span*dz, lean = r(.19,.78)*h;
      const normal = norm3([-dx, .84, -dz]), base = target.n;
      for (const [off,hh,ww,shade] of [[0,0,-w,.39],[0,0,w,.39],[lean*.31,h*.78,w*.65,.94],[lean*.31,h*.78,-w*.65,.94],[lean,h,0,1.68]]) {
        target._vert(null,u+dx*off+dz*ww,y+hh,v+dz*off-dx*ww,...normal,tint(green,shade),0,17);
      }
      // A ribbon needs a reverse as well. The lake edges are seen from
      // both sides of the loop and by the shared planar mirror.
      for (const [a,b,c] of [[0,1,2],[0,2,3],[2,4,3]]) target.i.push(base+a,base+b,base+c,base+a,base+c,base+b);
    }
  }
  for (let i=0;i<n;i++) {
    const p = SAKURA_SHORE[i], [x,z] = p;
    if (z>294 && x>2 && x<18) continue;
    if (ledges[i]) {
      const size = r(.37,1.01), d = r(-.27,.85);
      rock(g,...radial(p,d),size,.031,r(.38,.89),true);
      if (i%4===1) rock(g,...radial(p,r(-2.4,-1.18)),r(.38,1.22),-.08,r(.35,.56),false);
      if (i%6===0) propBush(...radial(p,1.35),r(.58,.95),i,.22);
    }
    const count = ledges[i] ? 4 : i%3===0 ? 3 : 1;
    for (let j=0;j<count;j++) {
      const point = interpolate(p,next(SAKURA_SHORE,i+1),R()), d = r(-.32,1.06);
      rock(g,...radial(point,d),r(.056,.244),d<.3?.03:.084,r(.42,.78),false);
    }
    if ((i%8<3 || ledges[i]) && R()<.61) {
      const [u,v] = radial(p,r(.99,1.66));
      grass(g,u,.06,v,r(.21,.59),10);
      if (R()<.6) grass(g,u+r(-.27,.27),.056,v+r(-.34,.34),r(.14,.39),8);
    }
  }

  // Low hemp ropes on the open banks mark the drop from the shelf into
  // deep water. A deliberate break at every rock garden keeps the vista open.
  const posts = new Set(), spans = Math.round(n/4);
  for (let i=0;i<spans;i++) {
    const a = Math.round(i*n/spans), b = Math.round((i+1)*n/spans);
    let rocks = 0, deck = false;
    for (let k=a;k<=b;k++) {
      const [x,z]=next(SAKURA_SHORE,k);
      if (z>293 && x>1 && x<19) deck = true;
      if (next(ledges,k)) rocks++;
    }
    if (deck || rocks>1) continue;
    const span = [];
    for (const j of [a,b%n]) {
      const [x,z] = radial(SAKURA_SHORE[j],-.26);
      span.push([x,z]);
      if (posts.has(j)) continue;
      posts.add(j);
      g.cyl(M4.trs(PM.a,x,.32,z,0,0,0,.109,.71,.109),cedar,0,13,7,.46,.55);
      g.cyl(M4.trs(PM.a,x,.57,z,0,0,0,.122,.072,.122),[.32,.238,.122],0,13,7);
    }
    const line = [0,.25,.5,.75,1].map(t=>{
      const [u,v] = interpolate(span[0],span[1],t);
      return [u,.57-.16*Math.sin(t*Math.PI),v];
    });
    g.tube(line,line.map(()=>.02),[.32,.218,.147],0,13,5,false);
  }

  // Open lakeside rest pavilion. Two enclosed service bays leave a broad
  // through-axis from the path to the water, even during a crowded wave.
  const solid = (x0,x1,y0,y1,z0,z1) => C.solid(x0,x1,y0,y1,z0,z1,'wood');
  const rail = [.162,.068,.034], floor = [.247,.15,.094], warm = [1,.51,.18];
  const ink = [.04,.034,.032], paper = [.92,.54,.235];
  const lamp = (x,y,z,col,rad,k,halo) => {
    WORLD.lights.push({p:[x,y,z],r:rad,c:tint(col,k),shop:true});
    WORLD.halos.push({p:[x,y,z],s:1.36,bias:0,c:tint(col,halo)});
  };
  for (let k=0;k<36;k++) {
    const z = 296.625 + k*.25;
    box(10,.22,z,13.6,.088,.241,tint(floor,r(.64,1.08)));
  }
  solid(3.2,16.8,0,.264,296.5,305.5);
  for (const x of [3.37,5.62,7.81,10,12.19,14.38,16.63]) {
    box(x,.109,301,.174,.139,9.01);
    for (const z of [296.75,299.3,302.5,305.35]) box(x,.048,z,.19,.3,.19);
    box(x,.664,296.72,.132,.92,.132,rail);
    box(x,1.13,296.72,.152,.045,.161,ink,0,4);
  }
  for (const z of [296.62,305.38]) box(10,.105,z,13.6,.142,.128);
  for (const y of [.57,1.021]) box(10,y,296.72,13.545,.098,.124,rail);
  solid(3.28,16.72,.26,1.135,296.651,296.789);
  const eave = 3.54, roofWidth = 7.1, roofDepth = 4.1;
  jRoof(g,{cx:10,cz:301.55,hx:roofWidth,hz:roofDepth,ye:eave,H:1.74,
    a:.52, Ds:1.96, L:.44, E:2.85, th:.185, ridge:.366, discs:false, rafters:true});
  solid(10-roofWidth,10+roofWidth,3.295,4.57,301.55-roofDepth,301.55+roofDepth);
  box(10,3.475,301.55,12.26,.12,6.59,ink);
  for (let k=-11;k<=11;k++) box(10+k*.525,3.371,301.55,.508,.096,6.53,
    tint(floor,.52+.24*pHash(k,301)));
  for (const z of [299.57,301.94,303.4]) box(10,3.243,z,12.21,.17,.164,cedar);
  for (const z of [298.49,300.72,304.63]) box(10,3.245,z,12.49,.367,.226);
  for (const x of [4.12,7.42,12.58,15.88]) {
    box(x,3.304,301.55,.232,.295,7.95);
    for (const z of [298.49,300.72,304.63]) {
      box(x,1.728,z,.184,2.93,.184);
      box(x,.38,z,.241,.224,.241,stone,0,16);
      box(x,2.916,z,.354,.29,.296,rail);
      box(x,3.04,z,.638,.121,.482,rail);
      if (z<299) solid(x-.098,x+.098,.264,3.21,z-.098,z+.098);
    }
  }
  // Broad transoms and two sliding sashes in each bay. Only the central
  // paper panels transmit the light from the service rooms.
  for (const s of [-1,1]) {
    const cx = 10+s*4.23;
    box(cx,1.843,302.675,3.25,3.16,3.83,cedar);
    solid(cx-1.711,cx+1.711,.264,3.32,300.61,304.74);
    for (const d of [-1,1]) {
      const z = d<0 ? 300.73 : 304.62;
      for (const t of [-1,1]) {
        const x = cx+t*.81;
        const glow = (d<0 ? (t===s ? .76 : .48) : .395) * (s<0 ? 1.06 : .91);
        // Darker upper and lower cells pick up the shadows of the transom
        // and sill. Each sash has a slightly different intensity.
        for (let j=0;j<5;j++) box(x,.9885+j*.381,z,1.524,.379,.058,
          paper,glow*[.51,.88,1,.92,.68][j],0);
        box(x-t*.655,1.306,z+d*.068,.05,.23,.049,ink,0,4);
        box(x,2.903,z,1.56,.277,.058,PLASTER,0,20);
      }
      for (let k=-5;k<=5;k++) box(cx+k*.269,1.754,z+d*.038,k===0?.081:.026,1.983,.034);
      for (let k=0;k<=5;k++) box(cx,.798+k*.381,z+d*.04,3.256,.038,.042);
      for (const y of [.74,2.74]) box(cx,y,z+d*.048,3.28,.091,.072);
      box(cx,.521,z+d*.032,3.26,.323,.042,rail);
      const side = cx+1.641*d;
      box(side,1.747,302.683,.035,2.219,3.584,[.377,.325,.245],0,20);
      for (let k=-3;k<=3;k++) box(side+d*.029,1.718,302.68+k*.49,.044,2.72,.058);
    }
    // A pair of sparse, cool square lanterns over the water. The
    // cages stay dark so the highlights retain their shape at a distance.
    const x = 10+s*3.68, z = 298.42;
    box(x,2.965,z,.023,.331,.023,ink,0,4);
    box(x,2.493,z,.355,.574,.355,[.075,.45,1],2.45,0);
    for (const y of [2.19,2.795]) box(x,y,z,.463,.054,.463,ink);
    for (const u of [-1,1]) for (const v of [-1,1]) box(x+u*.18,2.494,z+v*.18,.025,.573,.025,ink);
    lamp(x,2.45,z-.27,[.068,.395,1],7.2,1.96,.29);
    lamp(cx,1.69,300.11,warm,5,1.02,.112);
    lamp(cx,1.64,305.02,warm,4.2,.72,.047);
    // Keep the side passes open to both ends of the veranda.
    box(cx,.652,300.22,2.31,.095,.52,floor);
    for (const u of [-1,1]) box(cx+u*.91,.442,300.22,.125,.36,.426);
    solid(cx-1.155,cx+1.155,.265,.699,299.96,300.48);
  }

  // Foreground maritime pines lean over the water. Alternating pads leave
  // gaps for the lake and sky to show through from either direction.
  function pine(x,z,s,heading) {
    const R = mulberry(Math.round(x*211+z*361)), bark = [.09,.059,.049];
    const dx = Math.cos(heading), dz = Math.sin(heading);
    const point = (a,b,h) => [x+s*(dx*a-dz*b), h*s, z+s*(dz*a+dx*b)];
    const trunk = [point(0,0,-.1),point(.05,0,.81),point(.44,.13,1.77),point(.94,.06,2.73),
      point(1.29,.17,3.31),point(1.13,.23,4.08),point(1.68,.17,4.94),point(2.06,.19,5.73)];
    g.tube(trunk,[.44,.32,.296,.248,.214,.183,.128,.073].map(d=>d*s),bark,0,12,8);
    WORLD.circles.push({x,z,r:.39*s,h:4*s,surface:'wood'});
    for (let k=0;k<5;k++) {
      const a = TAU*(k+.35*R())/5, u=Math.cos(a), v=Math.sin(a);
      g.tube([trunk[1],point(u*.52,v*.52,.14),point(u*1.18,v*1.18,-.035)],
        [.17*s,.11*s,.035*s],bark,0,12,5,false);
    }
    for (let k=0;k<9;k++) {
      const a = k*2.4+heading+.6*R(), side = Math.cos(a), forward = Math.sin(a);
      const L = s*(2.94-.17*k)*(.8+.51*R()), stem = trunk[3+Math.floor(k/2)];
      const crotch = [stem[0]+side*L*.55,stem[1]+s*.38,stem[2]+forward*L*.55];
      const top = [stem[0]+side*L,stem[1]+s*(.39+.71*R()),stem[2]+forward*L];
      g.tube([stem,crotch,top],[.14*s,.093*s,.052*s],bark,0,12,6);
      for (let j=-1;j<=1;j++) {
        const ox = top[0]+s*(side*R()*.35-forward*j*.68);
        const oz = top[2]+s*(forward*R()*.35+side*j*.68);
        const h = top[1]+s*(R()*.51+.06), width = s*(.65+.63*R());
        if (j) g.tube([crotch,[ox,h,oz]],[.068*s,.028*s],bark,0,12,4,false);
        g.blob(pT(PM.a,ox,h,oz,R()*TAU),width,width*(.41+R()*.29),width*.87,.36,R()*97,
          tint([.044,.137,.076],.78+R()*.57),0,14,8,5);
      }
    }
  }
  for (const t of [[-19.68,236.79,1.14,1.07],[25,236.7,1.06,1.93],[44.6,256.1,1.41,2.88],
      [36,291.64,1.22,3.66],[-9.9,298.9,1.38,-1.09],[-40.7,284,1.02,-.39],[-41.7,248.1,1.16,.61]]) pine(...t);
  // Let the garden's existing cherries thin out into a cooler mix of woods.
  for (const [x,z,s] of [[-10.2,229,1.21],[9.2,230.1,1.19],[-34,236.1,1.32],[34,235,1.35],
      [-3,309.6,1.42],[27,309.9,1.49]]) propSakura(g,mulberry(Math.round(z*147+x)),x,z,s,false,null,1,true);
  for (const [x,z,s] of [[-25.6,230.5,2.04],[22,229.6,2.25],[-37,231,1.91],[44,242.6,1.85],
      [-51,247,2.12],[-45.4,272.2,1.76],[39,298.7,1.87],[-31,306.6,2.19],
      [23.5,303.3,1.86],[-22.6,301.51,1.52],[52.5,261.9,2.47],[-50.7,287.4,2.09]]) propTreeSpot(x,z,s,true);

  // The occasional stone lantern marks turns rather than spacing a row of
  // identical points along the loop. Their light gives the nearby gravel form.
  for (const [x,z,tall] of [[-18.33,220,1],[18.55,222,1],[-12.6,234.8,0],[19.2,234.3,0],[-36.58,244.53,1],
      [44.6,245.32,1],[-44.28,262,0],[47.02,273.8,0],[-45.05,288.3,1],[40.9,295.8,1],
      [-21.6,306.3,1],[-4.6,303.3,0],[19.8,305.3,0]]) {
    propToro(g,x,z,true,tall?'kasuga':'yukimi',Math.atan2(-x,269-z));
  }
  const nearest = (x,z) => {
    let d=Infinity;
    for (const [a,b] of SAKURA_TRAIL) d=Math.min(d,(a-x)**2+(b-z)**2);
    return Math.sqrt(d);
  };
  const clearing = (x,z,gap) => nearest(x,z)>gap && !(z>294 && x>1 && x<19);
  for (let i=0;i<SAKURA_TRAIL.length;i++) {
    const [x,z] = radial(SAKURA_TRAIL[i],r(1.71,2.58));
    if (!clearing(x,z,1.58)) continue;
    if (R()<.43) grass(g,x,.004,z,r(.135,.39),8);
    if (R()<.27) rock(g,x,z,r(.11,.38),.022,r(.27,.63),false);
    if (i%4===1 && R()<.74) propBush(x,z,r(.7,1.18),i,.49);
  }

  // Out past the paths, successive wooded spurs merge into the distance.
  // Deliberately low silhouette at x=6: the rest pavilion reads against a
  // wedge of sky, not a competing ridge. All colours share the active Look.
  function hill(x,z) {
    const m = Math.max(0,z-315,Math.abs(x)-60);
    const spurs = .32+.12*Math.sin(x*.093+z*.07)+.075*Math.cos(x*.062-z*.048);
    const slope = smooth((z-225)/24) * (Math.min(49,m)*spurs +
      Math.min(1,m*.1)*(1.2*Math.sin(x*.35+z*.33)+.71*Math.cos(z*.39-x*.11)));
    const bench = smooth((Math.hypot(x+24,z-324)-5.3)/4);
    return lerp(3.3,slope,bench);
  }
  function ridge(x0,x1,z0,z1) {
    const start = f.n, steps = Math.ceil((x1-x0)/3), rows = Math.ceil((z1-z0)/3);
    for (let j=0;j<=rows;j++) for (let i=0;i<=steps;i++) {
      const x = lerp(x0,x1,i/steps), z = lerp(z0,z1,j/rows), y = hill(x,z);
      const N = norm3([hill(x-1,z)-hill(x+1,z),2,hill(x,z-1)-hill(x,z+1)]);
      f._vert(null,x,y-.039,z,...N,tint([.046,.063,.055],r(.6,1.15)),0,17);
      const u = start+j*(steps+1)+i;
      if (i && j) f.i.push(u,u-steps-1,u-1, u-1,u-steps-1,u-steps-2);
    }
  }
  ridge(-108,108,315,384);
  ridge(-108,-60,225,315);
  ridge(60,108,225,315);

  // The background forests use ragged radial sprays and clustered trunks
  // in the existing non-shadow-casting forest chunks. No per-tree draws.
  function sugi(x,z,h,near) {
    const y = hill(x,z), a = R()*TAU, w = r(.134,.247)*h;
    const tipX = x+r(-.08,.08)*h, tipZ = z+r(-.065,.065)*h;
    const col = tint(R()<.62 ? [.031,.084,.079] : [.042,.087,.053],r(.48,1.13));
    const trunk = .021*h;
    f.cyl(M4.align(PM.a,x,y-1.82,z,tipX,y+h*.91,tipZ,trunk*2,trunk*2),tint(cedar,.59),0,12,near?7:4,.162,.59,false);
    if (near) WORLD.circles.push({x,z,r:trunk,h:h*.72,surface:'wood'});
    const count = near ? 11 : 7;
    const layers = near ? 5 : 3, skirt = r(.19,.48);
    const crown = pHash(x,z,73) < .38;
    for (let k=0;k<layers;k++) {
      const tier = k/layers, lift = lerp(skirt,.93,tier), b = f.n;
      const cx = lerp(x,tipX,lift), cz = lerp(z,tipZ,lift);
      const level = y+h*lift, reach = w*(crown ? .91+.166*Math.sin(tier*4) : 1-.73*tier);
      f._vert(null,cx,level+(1-lift)*h*.13,cz,0,-1,0,tint(col,.36),0,14);
      f._vert(null,lerp(cx,tipX,.48),Math.min(y+h,level+h*r(.246,.39)),lerp(cz,tipZ,.48),
        0,1,0,tint(col,1.14),0,14);
      for (let j=0;j<count;j++) {
        const theta = a + k*2.16 + j*TAU/count;
        const dx = Math.cos(theta), dz = Math.sin(theta), span=reach*r(.45,1.4);
        const n = norm3([dx,.56,dz]);
        f._vert(null,cx+span*dx,level+h*r(-.119,.13),cz+span*dz,...n,tint(col,r(.46,1)),0,14);
        const u = b+j+2, v = b+(j+1)%count+2;
        f.i.push(b,u,v,b+1,v,u);
      }
    }
  }
  for (let z=229;z<315;z+=4.8) for (const s of [-1,1]) {
    const x = s*r(55.8,59.52), v = z+r(-1.62,1.62);
    if (clearing(x,v,3.32)) sugi(x,v,r(8.6,16.4),true);
  }
  for (let x=-54;x<=56;x+=4.85) {
    const z = r(311.9,314.66), u = x+r(-1.95,1.95);
    if (clearing(u,z,3.16)) sugi(u,z,r(7.2,15.4),true);
  }
  for (let x=-57;x<60;x+=5.78) {
    if (Math.abs(x)<32) continue;
    const u=x+r(-1.16,1.16), z=r(227.5,230.75);
    if (clearing(u,z,3.5)) sugi(u,z,r(8.6,16.3),true);
  }
  // Make the far boundary tactile: sloped mossy ledges and low understory
  // immediately outside the playable footprint, before the tall trunks.
  function fringe(x,z) {
    const y = hill(x,z);
    rock(f,x,z,r(1.3,2.92),y-.04,r(.42,.97),false);
    f.blob(pT(PM.a,x,y+.51,z,R()*TAU),r(1.51,3.33),r(.65,1.86),r(1.47,2.4),.51,R()*86,
      tint([.06,.112,.065],r(.59,.88)),0,14,7,4);
  }
  for (let x=-60;x<=60;x+=2.31) fringe(x,316.68+r(-.51,.52));
  for (let z=227;z<=315;z+=2.15) for (const s of [-1,1]) fringe(s*r(61.25,62.27),z);
  for (let z=230;z<373;z+=6) for (let x=-100;x<104;x+=5.78) {
    const u = x+r(-2.59,2.59), v = z+r(-2.53,2.53);
    if (v<317 && Math.abs(u)<61) continue;
    // An opening through the trees to the lights of a single hillside inn.
    if (u>-31 && u<-16 && v<330) continue;
    if (v<299 && Math.abs(u)<96 && Math.abs(u)>69 && R()<.72) continue;
    const distance = Math.max(v-315,Math.abs(u)-60);
    if (distance>34 && R()>.58) continue;
    sugi(u,v,r(8.7,19.6),false);
  }

  // A low, warm inn on the wooded shelf beyond the path. Its windows sit
  // above the understorey and are just visible from across the lake.
  box(-24,3.38,324,8.23,2.15,5.61,stone,0,16);
  box(-24,5.82,324,7.89,3.02,5.28,cedar);
  jRoof(f,{cx:-24,cz:324,hx:4.96,hz:3.6,ye:7.34,H:1.57,a:.68,Ds:1.58,
    L:.26,E:3,th:.155,ridge:.27,discs:false,rafters:false});
  for (const x of [-26.41,-24.91,-22.02]) {
    box(x,5.72,321.335,1.29,1.41,.074,paper,x<-24 ? .89 : .29,0);
    box(x,5.72,321.296,.055,1.51,.035,ink);
    for (const y of [5.05,5.77,6.41]) box(x,y,321.272,1.42,.054,.047,ink);
  }
  box(-24,4.53,320.85,8.09,.22,1.14,floor);
  for (const x of [-27.77,-23.75,-20.23]) box(x,5.41,320.38,.138,3.51,.136,cedar);

  // Shingle washed into small fans across the bank and shallows. Cluster at
  // the near overlook so the foreground breaks up even at player eye level.
  for (let i=0;i<n;i++) {
    const a = SAKURA_SHORE[i], b = next(SAKURA_SHORE,i+1);
    if (a[1]>294 && a[0]>2 && a[0]<18) continue;
    const foreground = a[1]<242 && a[0]<0 && a[0]>-26;
    if (!foreground && R()<.72) continue;
    const t = R(), depth = r(-.18,.76), count = foreground ? 8 : 3;
    for (let j=0;j<count;j++) {
      const d = depth+r(-.39,.34);
      const [x,z] = radial(interpolate(a,b,clamp(t+r(-.43,.43),0,1)),d);
      const size = j===0 ? r(.18,.39) : r(.05,.154);
      rock(g,x,z,size,clamp(.027+.068*d,.012,.092),r(.44,.83),false);
    }
    if (foreground && i%2===0) {
      const [x,z] = radial(a,1.17);
      grass(g,x,.054,z,r(.14,.346),8);
    }
  }
}
