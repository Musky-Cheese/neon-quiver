// The hearth is decorative. It spends a few slots in the render-only tail of
// the existing particle buffer and never touches the gameplay fire list.
let manorHearth;
function sakuraHearthFX(cam, time, n) {
  if (!manorHearth || WORLD.labGround) return n;
  const {p, c} = manorHearth, x = p[0], z = p[2];
  if ((cam[0] - x) ** 2 + (cam[2] - z) ** 2 > 22 ** 2 || cam[1] > 5) return n;
  const d = PART.data, sin = Math.sin;
  const k = .95 + .083 * sin(time * 9.3) + .058 * sin(time * 16.7) + .04 * sin(time * 23.41);
  c[0] = 1.405 * k; c[1] = .534 * k; c[2] = .153 * k;
  function draw(dx, y, dz, size, r, g, b, alpha, mode, seed, age, height) {
    if (n >= MAXP + FX_RESERVE) return;
    const i = n++ * FX_STRIDE;
    d[i] = x + dx; d[i+1] = y; d[i+2] = z + dz;
    d[i+3] = r; d[i+4] = g; d[i+5] = b; d[i+6] = alpha; d[i+7] = size;
    d[i+8] = mode; d[i+9] = seed; d[i+10] = age; d[i+11] = height;
  }
  // A sheltered fire has its own draft. The cooking vapour and fine soot
  // slow and dissipate below the open slats of the overhead fire rack.
  for (let i = 0; i < 5; i++) {
    const t = (time * .46 + i * .2) % 1;
    const dx = .18 * sin(8 * t + i) + .12 * sin(3.5 * t + time * .92);
    draw(dx, 2.14 + 1.42 * t, .12 * sin(i * 2 + t * 5), -.24 - .57 * t,
      .39, .33, .28, .16 * sin(Math.PI * t), FX_SMOKE, i * 7.9, t, 1);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 2.5;
    draw(.19 * sin(a), 1.404, .16 * Math.cos(a), .225 + .08 * (i % 2),
      1, 1, 1, .77, FX_FLAME, 12 + 3.7 * i, .13 * sin(4 * time + a), (.48 + .1 * sin(4.4 * time + a)) * k);
  }
  for (let i = 0; i < 9; i++) {
    const t = (time * (.79 + .16 * sin(i)) + i * .62) % 1;
    draw(.34 * sin(i * 7.3) + .052 * sin(8 * t + i), 1.47 + t * (.63 + .28 * sin(i)),
      .23 * Math.cos(i) + .06 * sin(4 * t + i), .018 * (1.4 - t),
      4.2, 1.53 * (1 - t), .29 * (1 - t), sin(Math.PI * t), 0, 0, 0, 1);
  }
  return n;
}


// Hall coordinates are metres relative to the manor. West is a tatami room,
// east a plank-floored pantry. Keep the diagonal views across both rooms open.
function sakuraHouse(g, x, z, solid, B, RB) {
  const R = mulberry(0x69726f72), tone = (a, k) => a.map(t => t * k);
  const ub = [.059,.029,.018], wood = [.156,.078,.038], cedar = [.285,.15,.068], straw = [.49,.365,.175];
  const bronze = [.415,.228,.064], iron = [.044,.036,.034], ink = [.028,.031,.045];
  const cream = [.72,.62,.43], glaze = [.057,.201,.215], indigo = [.032,.069,.105], plum = [.274,.041,.049];
  const T = (u,y,v,a=0) => pT(PM.a,x+u,y,z+v,a);
  const box = (u,y,v,w,h,d,col=wood,mat=13,e=0) => B(u,y,v,w,h,d,col,e,mat);
  const beam = (a,b,w,d,c=wood,m=13) =>
    g.box(M4.align(PM.a,x+a[0],a[1],z+a[2],x+b[0],b[1],z+b[2],w,d),c,0,m);
  const pipe = (pts,r,c,m=4) =>
    g.tube(pts.map(([u,y,v]) => [x+u,y,z+v]),pts.map(() => r),c,0,m,6);
  const block = (u,v,w,d,h,from=1.16) => solid(x+u-w/2,x+u+w/2,from,h,z+v-d/2,z+v+d/2,'wood');
  const step = (u,v,w,d,h) => WORLD.boxes.push({x0:x+u-w/2,x1:x+u+w/2,y0:1.16,y1:h,
    z0:z+v-d/2,z1:z+v+d/2,walkable:true,surface:'wood'});
  const light = (u,y,v,r,c) => {
    const l = {p:[x+u,y,z+v],r,c,shop:true};
    WORLD.lights.push(l);
    return l;
  };

  // The covered engawa and hall share a rain mask. The clear opening in
  // the front wall follows the posts at ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â±1.875 rather than narrowing inside.
  WORLD.indoor.push({ x0:x-9.9, x1:x+9.9, z0:z-6, z1:z+6, y1:4.75 });
  block(0,0,15.2,8.2,4.78,4.04);
  for (const s of [-1,1]) {
    block(s * 4.68,-4,5.83,.228,4.6);
    block(s * 7.5,0,.22,8.2,4.6);
  }
  block(0,4,15.2,.22,4.6);
  block(0,-4,3.6,.26,4.4,3.55);
  // Boards recessed between exposed ties, with a dark reveal at each seam.
  box(0,4.54,0,15.4,.24,8.4,ub);
  for (let i = 0; i < 30; i++) box(-7.25+i*.5,4.395,0,.486,.05,8,tone(wood,.72+R()*.43));
  for (let i = -5; i <= 5; i++) box(0,4.33,i*.72,14.92,.076,.052,ub);
  for (const s of [-1,1]) {
    RB(s*3.75,4.18,0,.28,.28,7.96,ub);
    RB(0,4.165,s*2.27,14.94,.25,.27,ub);
    for (const t of [-1,1]) {
      const u = s*3.75, v = t*2.27;
      RB(u,2.605,v,.235,2.89,.235,ub);
      box(u,1.29,v,.256,.26,.256,iron,4);
      box(u,1.43,v,.259,.023,.259,bronze,4);
      box(u,3.958,v,.33,.174,.33,wood);
      box(u,3.889,v,.34,.024,.34,bronze,4);
      block(u,v,.235,.235,4.1);
    }
    // Short reed blinds tied above the openings.
    box(s*3.75,3.822,0,.044,.448,4.31,cedar);
    for (let i=0;i<9;i++) box(s*3.75,3.612+i*.051,0,.058,.02,4.31,wood);
    for (const v of [-1.67,-.57,.57,1.67]) box(s*3.75,3.822,v,.068,.448,.055,indigo,15);
  }
  // Entry sill, inset tracks and two pairs of wooden clogs.
  box(0,1.185,-4,3.54,.05,.234,cedar);
  for (const v of [-4.048,-3.952]) box(0,1.212,v,3.52,.006,.014,ub);
  for (const u of [-1.392,-1.235,1.25,1.425]) {
    RB(u,1.211,-4.43,.133,.052,.29,cedar);
    for (const v of [-4.513,-4.347]) box(u,1.174,v,.116,.028,.038,ub);
    pipe([[u-.058,1.237,-4.48],[u,1.293,-4.41],[u+.058,1.237,-4.48]],.014,indigo,15);
  }
  function mat(u,v,w,d,h,mix) {
    const across = w > d;
    box(u,h-.028,v,w-.004,.056,d-.004,indigo,15);
    box(u,h-.004,v,w-(across ? .009 : .073),.012,d-(across ? .073 : .009),tone(straw,mix));
    for (const s of [-1,1]) box(u+(across?0:s*(w/2-.014)),h+.001,v+(across?s*(d/2-.014):0),
      across?w-.01:.006,.003,across ? .006 : d-.01,cedar);
  }
  step(-5.625,0,3.47,7.72,1.229);
  box(-5.625,1.171,0,3.48,.022,7.72,ub);
  for (const u of [-6.49,-4.76]) {
    for (const v of [-2.85,2.85]) mat(u,v,1.73,1.9,1.237,.94+.10*R());
    for (const t of [-1,1]) for (const s of [-1,1]) mat(u+s*.4325,t*.95,.865,1.9,1.237,.86+.16*R());
  }
  for (const v of [-2.85,2.85]) for (const u of [-6.49,-4.76])
    box(u,1.24,v,1.72,.004,.063,indigo,15);
  // Irori. A walkable platform wraps the square sunken pan. Only the
  // brazier itself and the hook obstruct a path across the room.
  const h = .18;
  step(0,h,4,3.4,1.35);
  box(0,1.21,h,4,.1,3.4,ub);
  box(0,1.274,h,3.92,.031,3.32,wood);
  for (const s of [-1,1]) {
    RB(0,1.32,h+s*1.632,4,.085,.136,wood);
    RB(s*1.93,1.32,h,.138,.085,3.13,wood);
    for (const t of [-1,1]) mat(t*.9275,h+s*1.126,1.855,.866,1.346,.86+s*t*.055);
    mat(s*1.302,h,1.11,1.385,1.346,.84+s*.04);
    RB(0,1.34,h+s*.635,1.492,.13,.13,ub);
    RB(s*.68,1.34,h,.132,.13,1.14,ub);
    box(s*.602,1.336,h,.022,.092,1.115,bronze,4);
    box(0,1.336,h+s*.553,1.207,.092,.022,bronze,4);
  }
  box(0,1.294,h,1.19,.032,1.093,[.176,.138,.104],16);
  block(0,h,1.49,1.39,1.46);
  block(0,h,.55,.55,2.18,1.46);
  block(0,h,.15,.10,4.06,2.18);
  for (let i = 0; i < 41; i++) {
    const a = R()*TAU, r = Math.sqrt(R())*.426, k = R(), hot = r+R()*.14 < .37;
    g.cyl(M4.trs(PM.a,x+Math.sin(a)*r,1.32+R()*.034,z+h+Math.cos(a)*r,.2*k,a,.36*k,
      .07+.115*k,.047+.058*R(),.13),hot ? [1,.103+.23*k,.014] : tone(iron,.74+k),hot ? 1.4+1.9*k : 0,0,6,.32);
  }
  for (let i = 0; i < 5; i++) {
    const a = i*1.256, u = Math.sin(a), v = Math.cos(a);
    pipe([[.484*u,1.354,h+.484*v],[.31*u,1.408,h+.31*v],[.145*u,1.445,h+.145*v]],.048,ub,13);
    g.cyl(M4.align(PM.a,x+.297*u,1.406,z+h+.297*v,x+.138*u,1.446,z+h+.138*v,.102,.102),
      [1,.154,.009],1.27,0,7,.427);
  }
  // As with outdoor fires, embers still illuminate nearby surfaces when
  // Blackout dims the electrical fixtures. Keep the throw local to the pan.
  manorHearth = {p:[x,1.806,z+h], r:4.53, c:[1.405,.534,.153]};
  WORLD.lights.push(manorHearth);
  // Worn brass corners secure the mitred wood surround.
  for (const s of [-1,1]) for (const t of [-1,1]) {
    box(s*.671,1.406,h+t*.634,.132,.008,.096,bronze,4);
    for (const q of [-1,1]) box(s*.671+q*.038,1.411,h+t*.634,.017,.004,.017,iron,4);
  }
  // Cast iron over the coals. A steam vent under a wooden pot lid.
  g.lathe(T(0,1.81,h),[[.11,0],[.187,.029],[.242,.094],[.255,.181],
    [.259,.184,bronze],[.259,.194,bronze],[.253,.198],[.243,.246],
    [.261,.255],[.261,.265],[.235,.272]],iron,0,4,20,true,true);
  g.cyl(M4.trs(PM.a,x,2.103,z+h,0,0,0,.485,.045,.485),cedar,0,13,20);
  for (const s of [-1,1]) {
    box(s*.089,2.147,h,.053,.047,.364,wood);
    box(s*.26,2.021,h,.068,.066,.064,iron,4);
  }
  const bail = [];
  for (let i = 0; i <= 12; i++) {
    const a = i*Math.PI/12;
    bail.push([.275*Math.cos(a),2.021+.396*Math.sin(a),h]);
  }
  pipe(bail,.015,iron);
  pipe([[0,3.98,h+.033],[0,2.437,h+.033],[0,2.404,h],[0,2.432,h-.049],[0,2.508,h-.05]],.016,iron);
  g.lathe(T(0,2.822,h+.033),[[.04,0],[.042,.087],[.034,.094],[.033,.52],[.042,.532],[.041,.552],
    [.033,.557],[.031,1.12]],cedar,0,13,10,true,true);
  // A carved fish-shaped crosspiece locks the adjustable hook.
  g.lathe(pT(PM.a,x,2.794,z+h,0,0,-Math.PI/2-.156),
    [[.038,-.211],[.064,-.165],[.079,-.059],[.071,.041],[.032,.216]],wood,0,13,9,true,true);
  for (const s of [-1,1]) beam([.21,2.754,h],[.312,2.75+s*.067,h],.058,.068,wood);
  for (const v of [-1,1]) {
    g.cyl(M4.trs(PM.a,x-.171,2.828,z+h+.054*v,Math.PI/2,0,0,.027,.009,.027),bronze,.03,4,8);
    pipe([[0,3.163,h+.033],[.16,2.824,h+v*.048]],.009,straw,13);
  }
  // Slatted fire rack. Smoke can pass through the slats into the roof void.
  for (const s of [-1,1]) {
    box(0,3.701,h+s*.615,1.66,.088,.1,ub);
    box(s*.791,3.701,h,.085,.088,1.14,ub);
    for (const t of [-1,1]) pipe([[s*.741,3.715,h+t*.611],[s*.741,4.418,h+t*.611]],.019,iron);
  }
  for (let i=-5; i<=5; i++) box(0,3.77,h+i*.104,1.53,.049,.069,wood);
  box(0,3.881,h+.033,1.65,.174,.131,ub);
  // Ash rake and fire chopsticks, beside the fire and within reach of
  // four individually piped floor cushions.
  for (const s of [-1,1]) {
    pipe([[.232,1.366,h-.91+s*.017],[.758,1.366,h-.883+s*.032]],.009,iron);
    box(.721,1.369,h-.883+s*.032,.14,.021,.021,ub);
  }
  pipe([[-.957,1.367,h-.47],[-.907,1.367,h+.14]],.012,wood,13);
  box(-.907,1.362,h+.153,.123,.024,.083,iron,4);
  function cushion(u,y,v,a,c) {
    // Turn in the lower seam to seat the soft corners against the mat.
    g.rbox(T(u,y+.016,v,a),.598,.032,.566,.014,tone(c,.4),0,15,1);
    g.rbox(T(u,y+.058,v,a),.614,.114,.585,.055,c,0,15,2);
    g.rbox(T(u,y+.055,v,a),.618,.031,.59,.014,tone(c,1.65),0,15,1);
    g.cyl(M4.trs(PM.a,x+u,y+.115,z+v,0,0,0,.033,.003,.033),bronze,0,15,7);
  }
  cushion(1.35,1.348,h+.095,-.06,indigo);
  cushion(-1.362,1.348,h-.11,.168,plum);
  cushion(.136,1.348,h+1.153,-.081,indigo);
  cushion(-.377,1.348,h-1.15,-.143,plum);
  // Tea room and pantry. Vessel silhouettes, glazes and shelf heights vary
  // together. Give every pot a mouth, inner wall and a small unglazed foot.
  function jar(u,y,v,w,t,c,wide=false) {
    const neck = wide ? .95 : .42;
    const profile = [[.57,0,straw],[.57,.08],[.73,.11],[1,.55],[.96,.733],[neck,.89],[neck+.072,.94],
      [neck+.073,1,cream],[neck-.06,1,cream],[neck-.05,.87,ub],[.36,.41,ink]];
    g.lathe(T(u,y,v),profile.map(([r,b,tint])=>[r*w,b*t,tint]),c,0,15,w>.14?12:8,true,true);
  }
  const cup = (u,y,v,c) => jar(u,y,v,.075,.107,c,true);
  const tx = -5.57, tz = .742;
  RB(tx,1.576,tz,1.076,.093,1.89,ub);
  for (const s of [-1,1]) {
    for (const t of [-1,1]) box(tx+.412*s,1.39,tz+.829*t,.079,.302,.08,wood);
    cushion(tx+1.024*s,1.239,tz+.07*s,.025*s,indigo);
    RB(tx,1.64,tz+.61*s,.423,.03,.34,plum,15,.014);
    cup(tx+.057*s,1.655,tz+.61*s,cream);
    for (const q of [-1,1]) box(tx-.12*s+.013*q,1.659,tz+.61*s,.009,.009,.24,ub);
  }
  jar(tx-.11,1.623,tz,.136,.229,glaze);
  jar(tx+.172,1.623,tz-.084,.111,.076,cream,true);
  block(tx,tz,1.076,1.89,1.623);
  // Open shelves over a low chest, with a large storage crock below.
  const cx = 6.946;
  box(cx,1.541,.142,.566,.762,4.88,wood);
  block(cx,.142,.606,4.88,3.48);
  for (let i = -2; i <= 2; i++) for (const y of [1.358,1.722]) {
    const v = .142+i*.957;
    box(cx-.305,y,v,.057,.328,.932,tone(cedar,.58+.38*R()));
    box(cx-.346,y,v,.03,.092,.216,iron,4);
    box(cx-.369,y,v,.024,.028,.139,bronze,4);
  }
  for (const v of [-2.26,-.631,1.006,2.555]) box(cx,2.69,v,.524,1.55,.073,ub);
  for (const y of [1.933,2.437,2.941,3.445]) box(cx,y,.142,.639,.055,4.9,ub);
  // Stave back to the chest gives the open shelves a dark interior,
  // keeping daylight from swallowing the rims of the smaller bowls.
  for (let i=0; i<16; i++) box(7.19,2.696,-2.119+.3015*i,.046,1.455,.299,tone(wood,.6+R()*.52));
  for (const [u,v,y,w,t,c] of [
    [6.92,-1.855,1.961,.184,.376,glaze],[6.915,-1.49,1.961,.149,.289,cream],
    [6.89,-.118,1.961,.177,.286,plum],[6.895,.527,1.961,.164,.275,indigo],
    [6.895,-.98,2.465,.191,.342,indigo],[6.93,1.736,2.465,.163,.247,glaze],
    [6.92,2.13,2.465,.156,.363,cream],[6.97,.13,2.969,.129,.281,cream],
    [6.91,-1.639,2.969,.16,.312,plum],[6.897,-1.141,2.969,.179,.382,glaze],
    [6.9,-2.934,1.16,.39,.804,indigo],[6.417,-3.348,1.16,.212,.472,glaze]
  ]) jar(u,y,v,w,t,c);
  block(6.78,-3.006,1.05,1.368,1.94);
  for (let i = 0; i < 4; i++) {
    cup(6.886,2.465,.833-.259*i, i<3?cream:plum);
    box(6.962,1.992+i*.064,1.775,.36,.06,.796,i%2?straw:indigo,15);
  }
  // Two andon. Use small fixtures rather than a room-sized ambient bulb.
  function lamp(u,y,v) {
    box(u,y+.046,v,.379,.092,.379,ub);
    box(u,y+.419,v,.319,.658,.319,[1,.568,.21],0,1.42);
    box(u,y+.762,v,.37,.054,.37,ub);
    for (const s of [-1,1]) for (const t of [-1,1]) box(u+.16*s,y+.42,v+.16*t,.036,.676,.036,wood);
    for (let i=1; i<4; i++) box(u,y+.086+i*.16,v,.331,.016,.331,cedar);
    light(u,y+.618,v,4.68,[1.112,.624,.257]);
    block(u,v,.379,.379,y+.79);
  }
  lamp(-6.589,1.239,-3.207);
  lamp(6.784,1.16,3.178);
  light(-6.26,2.977,2.21,5.329,[1.03,.818,.599]);
  light(5.872,2.915,-1.773,5.65,[1.152,.735,.409]);
  // The gold-leaf fusuma carry a continuous ink landscape. Thin, opaque
  // layers use the same sun, lamp and shadow paths as the rest of the hall.
  box(0,2.367,3.745,7.38,2.414,.19,ub);
  block(0,3.777,7.37,.368,3.6);
  const gold = [.608,.389,.142];
  box(0,2.344,3.631,7.221,2.187,.053,gold,0,.178);
  const print = (v, points, c, e=.075) =>
    g.quad(null,...points.map(([u,y])=>[x+u,y,z+v]),[0,0,-1],c,e);
  function oval(u,y,v,w,t,tilt,c,e) {
    const dot = a => [u+w*Math.cos(a), y+t*Math.sin(a)+tilt*w*Math.cos(a)];
    const n = w > .4 ? 16 : 5;
    for (let i = 0; i < n; i++) print(v,[[u,y],dot(-TAU*i/n),dot(-TAU*(i+.5)/n),dot(-TAU*(i+1)/n)],c,e);
  }
  oval(-2.554,2.796,3.6,.422,.422,0,[.94,.746,.381],.374);
  const mountains = [[.321,.197,.084],[.175,.157,.09],[.067,.071,.053]];
  for (let k = 0; k < 3; k++) {
    let y = 1.975;
    for (let j = 0; j < 48; j++) {
      const u = -3.6+j*.15, t = Math.max(1.26,2.017-.237*k+.233*Math.sin(u*2.22+k*1.861)+.151*Math.cos(u*3.62+k)+.118*(R()-.5));
      print(3.596-.004*k,[[u,1.252],[u,y],[u+.15,t],[u+.15,1.252]],mountains[k]);
      y=t;
    }
  }
  // Tapered trunk and branching silhouette of a wind-shaped pine.
  const bark = [.039,.029,.022];
  function stroke(path) {
    for (let i=1;i<path.length;i++) {
      const [a,b,w] = path[i-1], [c,d,r] = path[i];
      const l = Math.hypot(c-a,d-b), dx = (b-d)/l, dy = (c-a)/l;
      print(3.578,[[a-dx*w,b-dy*w],[a+dx*w,b+dy*w],[c+dx*r,d+dy*r],[c-dx*r,d-dy*r]],bark);
    }
  }
  stroke([[3.35,1.32,.171],[2.93,1.658,.144],[2.69,1.853,.113],[2.723,1.987,.097],[2.831,2.168,.092],
    [2.51,2.294,.079],[2.241,2.477,.068],[1.897,2.38,.055],[1.674,2.445,.052],[1.337,2.692,.039],
    [.964,2.723,.031],[.752,2.683,.026],[.453,2.835,.017],[.412,3.021,.008]]);
  stroke([[2.37,2.432,.052],[2.264,2.678,.046],[2.344,2.905,.031],[2.043,3.269,.009]]);
  stroke([[2.267,2.69,.021],[2.543,2.93,.013],[2.557,3.228,.006]]);
  stroke([[1.501,2.575,.04],[1.303,2.985,.023],[1.55,3.216,.009]]);
  stroke([[2.705,2.187,.041],[3.024,2.496,.03],[3.103,2.938,.008]]);
  stroke([[1.967,2.4,.038],[1.735,2.079,.021],[1.205,2.143,.017],[1.085,2.355,.007]]);
  stroke([[1.336,2.698,.018],[1.012,2.938,.012],[.868,3.225,.007]]);
  stroke([[.71,2.702,.024],[.245,2.633,.012],[-.125,2.956,.007]]);
  for (const [u,y,w] of [[.321,2.899,.742],[2.062,3.147,.733],[3.075,2.837,.37],[1.125,2.219,.516],[1.24,3.088,.528]]) {
    for (let j=0;j<12;j++) {
      const p=(j-5.5)/6;
      oval(u+w*p,y+.105*(1-p*p)+.029*R(),3.573-j*.002,w*(.19+.15*R()),.052+.051*R(),.062-p*.12,tone(bark,1+R()));
    }
  }
  // Birds brushed into the empty sky between the old pine and the moon.
  for (const [u,y,s] of [[-.51,2.731,.122],[-.91,2.603,.096],[-1.211,2.717,.069]]) {
    stroke([[u-s,y+s*.35,.004],[u-s*.5,y+s*.31,.013],[u,y,.016],[u+s*.55,y+s*.62,.011],[u+s,y+s*.789,.003]]);
  }
  for (let i=-2; i<=2; i++) box(1.815*i,2.349,3.563,.043,2.196,.109,ub);
  for (const q of [-1,1]) g.cyl(M4.trs(PM.a,x+q*1.68,2.03,z+3.549,Math.PI/2,0,0,.121,.037,.121),iron,0,4,12);
  light(0,3.276,2.473,3.8,[.874,.567,.258]);
}
