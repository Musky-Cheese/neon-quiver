/* The Warrens. A pair of linked shophouse courts, with an old covered
   commercial street under public galleries. Each stair and each bridge
   belongs to the same geometry as its collision. The only routes above
   the courts are the walkable roofs themselves, never the skyline flats. */
function buildWarrens(C) {
  const { B, setG } = C, m = M4.create(), dice = mulberry(91207);
  const zinc = [.216,.232,.222], iron = [.067,.084,.092], dark = [.021,.026,.03];
  const cream = [.53,.475,.345], jade = [.052,.207,.185], red = [.41,.064,.041];
  const paint = [.69,.33,.052], rust = [.23,.085,.034], wood = [.187,.09,.042];
  const ice = [.26,.95,.95], warm = [1,.595,.221], rose = [1,.153,.119];
  const half = Math.PI/2;
  const bar = (p,q,w,color=iron) => C.getG().box(M4.align(m,...p,...q,w,w),color,0,4);
  const pipe = (p,q,w,color=iron,n=7) => C.getG().cyl(M4.align(m,...p,...q,w,w),color,0,4,n);
  const light = (x,y,z,r,c,daylight=.412) => WORLD.lights.push({p:[x,y,z], r, c, shop:true, daylight, shelter:true});
  // Baked enamel and tube lettering. Repeated shop fronts share an atlas
  // layer in the existing sign batches. Grain and rain marks stay in UVs.
  const labels = new Map();
  function plate(p, yaw, w, text, notes, ink, bright, vertical = false) {
    const key = text+notes+ink+vertical;
    if (!labels.has(key)) {
      const cv = document.createElement('canvas');
      cv.width = vertical ? 128 : 512; cv.height = vertical ? 512 : 128;
      const ctx = cv.getContext('2d'), R = mulberry(text.charCodeAt(0)*113);
      ctx.fillStyle = '#07131c'; ctx.fillRect(0,0,cv.width,cv.height);
      ctx.lineWidth = 5; ctx.strokeStyle = ink; ctx.strokeRect(7,7,cv.width-14,cv.height-14);
      if (vertical) {
        ctx.font = '700 89px "Microsoft JhengHei", "Yu Gothic", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
        ctx.shadowColor = ink; ctx.shadowBlur = 12;
        [...text].forEach((c,i) => ctx.fillText(c,64,26+460*(i+.5)/text.length,101));
      } else {
        ctx.fillStyle = ink; ctx.fillRect(13,13,33,102);
        for (let i=0;i<3;i++) { ctx.fillStyle = '#07131c'; ctx.fillRect(21,23+i*32,18,19); }
        ctx.font = '700 63px "Quiver Cn", sans-serif'; ctx.fillStyle = '#f5ffed';
        ctx.fillText(text,61,71,420);
        ctx.font = '700 28px "Quiver Cn", sans-serif'; ctx.fillStyle = ink;
        ctx.fillText(notes,63,106,417);
      }
      ctx.shadowBlur=0; ctx.fillStyle='#030818';
      for (let i=0;i<435;i++) {
        ctx.globalAlpha = R()*.35;
        ctx.fillRect(R()*cv.width,R()*.91*cv.height,.4+R()*2,4+R()**4*cv.height*.45);
      }
      labels.set(key,canvasTex(cv));
    }
    WORLD.signs.push({tex:labels.get(key), m:M4.trs(M4.create(),...p,0,yaw,0,w,vertical?4*w:.25*w,1),
      col:[bright,bright,bright],mode:0,seed:59.5,add:vertical,print:!vertical});
  }
  function collider(x0,x1,y0,y1,z0,z1,walkable=false) {
    WORLD.boxes.push({x0:Math.min(x0,x1),x1:Math.max(x0,x1),y0,y1,
      z0:Math.min(z0,z1),z1:Math.max(z0,z1),walkable});
  }
  function deck(x0,x1,y,z0,z1,c=iron,h=.21) {
    B((x0+x1)/2,y-h/2,(z0+z1)/2,Math.abs(x1-x0),h,Math.abs(z1-z0),c,0,c===iron ? 4 : 16);
    collider(x0,x1,y-h,y,z0,z1,true);
  }
  // Handrails allow shots between the balusters. The upper member is
  // continuous in collision. Leave the ends open at all stair landings.
  function rail(x0,z0,x1,z1,y,c=iron) {
    const n = Math.ceil(Math.hypot(x1-x0,z1-z0)/1.26);
    for (const dh of [.144,.53,1.04]) bar([x0,y+dh,z0],[x1,y+dh,z1],dh===1.04 ? .066 : .043,dh===1.04?c:iron);
    for (let i=0;i<=n;i++) {
      const x = lerp(x0,x1,i/n), z = lerp(z0,z1,i/n);
      B(x,y+.51,z,.056,1.045,.056,iron,0,4);
    }
    collider(Math.min(x0,x1)-.038,Math.max(x0,x1)+.038,y+.5,y+1.07,Math.min(z0,z1)-.038,Math.max(z0,z1)+.038);
  }
  function stairs(x0,z0,x1,z1,y,w) {
    const runX = x0 !== x1, n = 18, rise = 3.3/n;
    const dx = (x1-x0)/n, dz = (z1-z0)/n;
    for (let i=0;i<n;i++) {
      const x = x0+i*dx, z = z0+i*dz, top = y+(i+1)*rise;
      const wx = runX ? 0 : w/2, wz = runX ? w/2 : 0;
      deck(x-wx,x+dx+wx,top,z-wz,z+dz+wz,iron,.093);
      B(x+dx*.569,top+.003,z+dz*.569,runX?.244:w-.094,.007,runX?w-.094:.244,zinc,0,54);
      B(x+.066*dx,top-.018,z+.066*dz,runX ? .048 : w-.04,.044,runX?w-.04:.048,i%6 ? zinc : paint,.18,4);
    }
    for (const s of [-1,1]) {
      const off = s*(w*.5-.02);
      const P = (a,h) => [lerp(x0,x1,a)+(runX?0:off),y+3.3*a+h,lerp(z0,z1,a)+(runX?off:0)];
      bar(P(0,-.03),P(1,-.03),.205,iron);
      bar(P(0,1.13),P(1,1.13),.068,paint);
      // Low, continuous amber handrail inserts stay readable in Rain Noir.
      for(let j=0;j<5;j++)
        C.getG().box(M4.align(m,...P(j/5+.012,1.156),...P((j+1)/5-.012,1.156),.064,.052),warm,.84,4);
      bar(P(0,.69),P(1,.69),.045,zinc);
      for (let i=0;i<6;i++) bar(P(i/5,0),P(i/5,1.13),.058);
      for (let j=0;j<6;j++) {
        const [ax,ay,az] = P(j/6,.22), [bx,by,bz] = P((j+1)/6,1.13);
        collider(Math.min(ax,bx)-.04,Math.max(ax,bx)+.04,ay,by,Math.min(az,bz)-.04,Math.max(az,bz)+.04);
      }
    }
  }
  function bridge(x0,x1,z0,z1,y,alongX,trim,covered=false) {
    const length = alongX ? x1-x0 : z1-z0, hw = (alongX ? z1-z0 : x1-x0)*.5;
    const point = (a,b,h) => [x0+(alongX?a:hw+b),y+h,z0+(alongX?hw+b:a)];
    const beam = (a,b,h,w,d,t,c,e=0,mat=4) => B(...point(a,b,h),alongX?w:d,t,alongX?d:w,c,e,mat);
    deck(x0,x1,y,z0,z1);
    for (const side of [-hw+.07,hw-.07]) {
      const [a,,b] = point(0,side,0), [c,,d] = point(length,side,0);
      rail(a,b,c,d,y,trim);
      beam(length/2,side,-.27,length,.12,.34,iron);
      beam(length/2,side,-.44,length,.24,.048,zinc);
      beam(length/2,side,-.15,length,.18,.092,trim);
      if (covered) {
        beam(length/2,side,2.72,length,.1,.18,iron);
        for (let i=0;i<=4;i++) {
          const t = i*length/4;
          beam(t,side,1.36,.085,.094,2.72,zinc);
          if (i < 4 && (i===0 || i===3)) bar(point(t,side,i===0?2.69:1.02),point(t+length/4,side,i===0?1.02:2.69),.068,iron);
        }
      }
    }
    if (covered) {
      beam(length/2,0,2.86,length+.31,2*hw+.32,.113,[.112,.215,.183],0,8);
      for (let i=0;i<=4;i++) beam(length*i/4,0,2.7,.12,2*hw+.35,.15,iron);
      beam(length*.5,0,2.51,.18,1.62,.074,ice,.89,43);
      light(...point(length/2,0,2.2),6,[.214,.793,.824]);
      collider(x0,x1,y+2.69,y+2.91,z0,z1);
    }
    for (const h of [-.56,.56]) pipe(point(0,h,-.31),point(length,h,-.31),.15,h<0?rust:iron);
    for (let i=0;i<length;i+=1.5) beam(i,0,-.31,.13,hw*2,.24,iron);
    beam(length/2,0,-.472,.21,1.88,.073,zinc);
    beam(length/2,0,-.53,.15,1.72,.06,warm,.861,43);
    light(...point(length/2,0,-.85),6,[1.12,.623,.298]);
    courtCrossing({length,hw,covered,point,beam,pipe,bar,light,iron,zinc,dark,paint});
  }

  // Sleeves and hems are cut to shape. Clothes peg directly to the sagging
  // span so viewed from either landing they read as hanging, not suspended.
  function clothes(a,b,sag) {
    const dx = b[0]-a[0], dz = b[2]-a[2], len = Math.hypot(dx,dz);
    const P = (s,d=0,h=0) => [lerp(a[0],b[0],s)+d*dz/len,lerp(a[1],b[1],s)-sag*4*s*(1-s)-h,lerp(a[2],b[2],s)-d*dx/len];
    const n = Math.floor(len/.9), g = C.getG();
    for (let i=0;i<n;i++) {
      bar(P(i/n),P((i+1)/n),.021,dark);
      if (i===0 || i===n-1 || dice()<.21) continue;
      const center = (i+.5)/n, w = .28+dice()*.08, h = .67+dice()*.36;
      const c = [cream,red,jade,[.24,.18,.26],[.21,.29,.36],[.56,.56,.55]][Math.floor(dice()*6)];
      const cloth = (u,v) => P(center+u*w/len,(Math.sin(u*6.7)*.042+.14*v)*v,h*v);
      const i0 = g.i.length;
      function patch(u,v,r,s,t=0) {
        const A = cloth(u,v), B = cloth(r,v), C = cloth(r+t,s), D = cloth(u+t,s);
        const normal = norm3([dz,(s-v)*.12,-dx]);
        g.quad(null,A,B,C,D,normal,c,.036,15);
        g.quad(null,A,D,C,B,normal.map(q=>-q),c,.036,15);
      }
      for (let j=-2;j<2;j++) patch(j*.375,0,(j+1)*.375,1);
      if (i%3) { patch(-1.28,.045,-.55,.41,-.16); patch(.55,.045,1.28,.41,.16); }
      g._fixWinding(i0);
      for (const s of [-1,1]) B(...cloth(.63*s,0),.04,.127,.04,paint,0,13);
    }
  }

  // A short colonnaded pavement replaces the freestanding entrance sign.
  // Transformer bus, porcelain bushings and an old distribution room.
  setG('props');
  for (const s of [-1,1]) {
    const F = cityElevation(C.getG(),-74,s*17,'-x');
    const {box,pipe} = F;
    box(0,3.56,1.36,21,.24,2.92,[.23,.203,.171],16);
    box(0,3.29,2.62,21,.34,.29,iron);
    collider(-76.84,-74,3.13,3.68,s*6.5,s*27.5);
    for (let i=-2;i<=2;i++) {
      const u = i*4.88;
      box(u,1.67,2.6,.31,3.34,.31,[.26,.27,.235],16);
      box(u,.52,2.6,.42,1.04,.42,jade,8);
      box(u,3.02,2.6,1.03,.25,.5,zinc);
      collider(-76.83,-76.38,0,3.25,s*17+u-.21,s*17+u+.21);
      if (i<2) {
        const p = u+2.44;
        box(p,1.65,.1,4.48,3.3,.21,dark);
        box(p,1.59,.24,4.13,3.18,.14,i%2?jade:zinc,8);
        for (let j=1;j<11;j++) box(p,j*.276,.314,4.13,.036,.03,iron);
        box(p,3.16,1.75,1.34,.117,.18,cream,43,.86);
        light(-75.91,2.97,s*17+p,5.24,i%2?[.46,.93,.86]:[1,.53,.31]);
      }
    }
    for (const a of [0,.33,.61]) pipe([-10.5,3.09,.46+a],[10.5,3.09,.46+a],.14,a===0?rust:iron);
    for (let f=2;f<7;f++) {
      const y = f*3.3;
      box(0,y, .58,20.99,.24,1.16,zinc,16);
      for (let j=-1;j<=1;j++) {
        const u = 6.75*j;
        if ((j+f*s)%3===0) {
          box(u,y+.59,.96,6.22,1.13,.14,jade,8);
          box(u,y+1.26,.96,6.22,.08,.16,zinc);
        } else {
          for (const dy of [.52,1.06]) box(u,y+dy,.99,6.55,.054,.052,iron);
          for (const k of [-3,-1,1,3]) box(u+k,y+.53,.99,.06,1.06,.055,zinc);
        }
        if (dice()<.7) cityCondenser(F,u-1.85,y-.5,dice()<.42,f<4);
      }
    }
    for (const u of [-10.4,-3.4,3.4,10.4]) pipe([u,3.45,.36],[u,21.47,.36],.156,rust);
    for (const u of [-9.99,-3.24,3.56,10.03]) {
      box(u,12.39,.8,.17,17.65,.54,iron);
      box(u,10.5,1.1,.064,13.74,.08,s<0 ? rose:ice,0,.76);
    }
  }
  // Historic vertical shop blades survive on either side of the junction.
  // Each is attached to a projecting frame, clear of stair and bridge heads.
  for (const [x,y,z,w,word,ink] of [
    [-75.7,7.45,-5.42,1.39,'福興茶室','#ff5844'],
    [-76.37,6.14,5.65,.98,'新光旅店','#52f4de'],
    [-94.91,8.31,-6.03,1.23,'永安大廈','#ff993b'],
    [-97,9.14,6.6,1.02,'美華洗衣','#55e0ff'],
    [-130.81,7.93,6.02,1.36,'金星洋服','#ff5651'],
  ]) {
    const v = Math.sign(z), newWing = x<-90, depth = newWing ? 9.2 : 7.12;
    B(x,y,z,.254,4*w+.126,w+.09,iron,0,4);
    for (const s of [-1,1]) {
      plate([x+s*.14,y,z],s*half,w,word,'',ink,1.48,true);
      const h = y+s*w*1.54;
      bar([x,h,z],[newWing?x:-73.98,h,v*depth],.102,iron);
      bar([x,h,z],[newWing?x:-73.98,h+.71,v*depth],.066,zinc);
      B(x,y+s*w*2,z,.31,.076,w+.21,zinc,0,4);
      B(x,y,z+s*w*.51,.296,4*w,.059,hex(ink),.61);
    }
    light(x,y-1.27,z-v,8,hex(ink,1.18));
  }
  const pole = -85;
  for (const z of [-13.8,-10.7]) {
    pipe([pole,0,z],[pole,8.78,z],.245,zinc,9);
    WORLD.circles.push({x:pole,z,r:.145,h:8.78});
    for (const y of [5.96,7.41,8.12]) {
      B(pole,y,z,1.68,.11,.13,iron,0,4);
      for (const t of [-.63,0,.63]) pipe([pole+t,y,z],[pole+t,y+.27,z],.13,cream);
    }
  }
  B(pole,4.2,-12.25,1.3,.17,3.6,iron,0,4);
  B(pole,5.02,-12.25,.98,1.53,2.21,[.14,.21,.195],0,4);
  for (let j=0;j<13;j++) B(pole,4.99,-13.12+j*.145,1.38,1.13,.049,zinc,0,4);
  for (const z of [-12.85,-12.24,-11.63]) pipe([pole,5.78,z],[pole,6.19,z],.19,cream);
  for (const dy of [0,.36,.77]) {
    const points = [[-74,7.1+dy,-6],[-80,6.65+dy,-8],[-85,7.71+dy,-10.7],[-90,7.3+dy,-9.6],[-94,8.22+dy,-9.1]];
    for (let i=1;i<points.length;i++) bar(points[i-1],points[i],.054,dark);
  }
  light(-84.61,3.77,-12.22,6,[.25,.6,.64]);
  B(-85,4.064,-12.25,.24,.113,1.34,ice,1.35);

  // A block is 16 m wide. u runs from the outer wall toward the central
  // cut-through and v runs away from the street. A 3.3 m rise is split
  // into 18 physical steps. The second flight starts along the veranda.
  for (const west of [false,true]) for (const s of [-1,1]) {
    const X = u => west ? -132+u : -94-u, Z = v => s*v, offset = west ? 1:-1;
    const P = (u,y,v) => [X(u),y,Z(v)];
    const box = (u,y,v,w,h,d,c,e=0,mat=4) => B(...P(u,y,v),w,h,d,c,e,mat);
    const solid = (a,b,h,t,c,d) => collider(X(a),X(b),h,t,Z(c),Z(d));
    const wall = (a,b,h,t,c,d,color,mat=16) => {
      box((a+b)/2,(h+t)/2,(c+d)/2,b-a,t-h,d-c,color,0,mat);
      solid(a,b,h,t,c,d);
    };
    const rb = (u,y,v,w,h,d,c,mat=15) => C.getG().rbox(pT(m,...P(u,y,v)),w,h,d,.046,c,0,mat,1);
    const lightAt = (u,y,v,r,c,daylight) => light(...P(u,y,v),r,c,daylight);
    const id = (west?2:0)+(s>0?1:0), sideStair = id===1 || id===2;
    const plaster = [[.196,.273,.245],[.265,.201,.14],[.133,.223,.255],[.271,.24,.21]][id];
    const trim = [jade,rust,[.146,.24,.29],red][id];
    const bed = [[.38,.106,.082],jade,[.12,.152,.24],[.38,.271,.148]][id];
    const strip = id%2?warm:ice;
    const low = [23.1,29.7,33,19.8][id], high = [36.3,33,42.9,26.4][id];
    const vFront = 8.84;
    const front = s>0?'-z':'+z';
    const plotW = [4.45,5.58,3.57,5.03][id];

    // Composite rear tower, with a narrow wing over one end of the apartment.
    // The wing casts a shadow over part of the roof and drains into an
    // exposed stack. The lower five storeys get individual window surrounds.
    setG('near');
    wall(0,16,0,low,17.5,27,plaster,id%2?9.3:1);
    wall(0,plotW,6.6,high,vFront,17.5,plaster,id%2?1:9);
    wall(0,plotW,low,high,17.5,24.9,plaster,id%2?1:9);
    const F = cityElevation(C.getG(),X(8),Z(17.5),front);
    const wing = cityElevation(C.getG(),X(plotW/2),Z(vFront),front);
    cityReveals(C.getG(),X(8),Z(17.5),front,16,low,id%2?3:0,6.6,plaster);
    cityReveals(C.getG(),X(plotW/2),Z(vFront),front,plotW,high,0,6.6,plaster);
    // Projecting enclosed verandas, condenser shelves and a disjoint
    // patchwork of metal rain covers. Late additions don’t line up exactly.
    function balcony(F,u,y,w,enclosed) {
      const {box,strut} = F;
      box(u,y,.77,w,.181,1.54,zinc,16);
      box(u,y+.395,1.44,w,.67,.144,trim,8);
      box(u,y+.749,1.44,w+.077,.084,.178,cream);
      for (const side of [-1,1]) {
        const p = u+side*(w/2-.05);
        box(p,y+.405,.75,.096,.73,1.4,iron,8);
        strut([p,y-.74,0],[p,y-.058,1.36],.078,iron);
      }
      if (enclosed) {
        const lit = dice()>.45;
        box(u,y+1.69,1.33,w-.12,1.81,.087,lit?[.391,.33,.205]:[.052,.104,.105],10,lit ? .66 : 0);
        box(u,y+2.7,.91,w+.29,.112,1.85,trim,8);
        box(u,y+2.27,1.45,w,.053,.082,zinc);
        for (let j=0;j<=5;j++) box(u+w*(j/5-.5),y+1.68,1.458,.058,1.914,.074,iron);
      } else {
        box(u,y+1.14,1.44,w,.058,.064,zinc);
        for (const j of [-1,0,1]) box(u+j*(w/2-.09),y+.92,1.44,.056,.4,.061,zinc);
      }
    }
    for (let i=3;i<Math.floor(low/3.3);i++) {
      const y = 3.3*i, j = offset*(3.94+(i%3)*.76);
      if (i%3!==id%3 || i===3) balcony(F,j,y,3.15+.77*dice(),dice()>.49);
      if (i<7) cityCondenser(F,offset*.08,y-.49,i%2,i<5);
      if (i<6 || dice()>.44) balcony(wing,0,y,plotW-.29,dice()>.53);
    }
    const flank = cityElevation(C.getG(),X(0),Z(17),west?'-x':'+x');
    const back = cityElevation(C.getG(),X(8),Z(27),s>0?'+z':'-z');
    for (let i=1;i<7;i++) {
      const y=3.3*i;
      if (y+1.24<low) {
        balcony(back,i%2?3.5:-3.5,y,4.1,i%3===2);
        cityCondenser(back,i%2?-3.3:3,y+.23,false,false);
      }
      if (i>2 && i*3.3<high) {
        balcony(flank,s*(i%2===0?-3.59:1.72),y,4.32,i%3===0);
        cityCondenser(flank,s*(i%2===0?.28:-4.12),y+.19,i%3===1,id===0 && i===3);
      }
    }
    for (const u of [.28,plotW-.24]) {
      wing.pipe([u-plotW/2,6.6,.26],[u-plotW/2,high,.26],.153,rust);
      for (let y=8.47;y<high;y+=3.3) wing.box(u-plotW/2,y,.23,.28,.103,.48,zinc);
    }
    box(8,low+.13,22.25,16.26,.26,9.78,iron);
    box(plotW/2,high+.18,(vFront+24.9)/2,plotW+.32,.36,25.27-vFront,zinc);
    for (const u of [1.6,plotW-1.34]) {
      const y = high+4+dice()*5;
      pipe(P(u,high,17.99),P(u,y,17.99),.105,iron);
      for (let a=0;a<4;a++) box(u,y-.26-a*.44,17.99,1+a*.49,.072,.072,zinc);
      box(u,y,17.99,.171,.216,.159,rose,.68);
    }
    setG('props');
    // Concrete parapet and drain stacks break up the exposed ends seen
    // from the square. A boarded entry looks onto the underpass.
    for (const dh of [3.2,6.48]) flank.box(0,dh,.157,19.7,.195,.311,zinc,16);
    for (const v of [11.12,16.97,23.6]) {
      const u = s*(v-17);
      flank.pipe([u,.17,.209],[u,13.65,.209],.153,rust);
      for (let k=0;k<6;k++) flank.box(u,.61+2.25*k,.164,.245,.078,.324,zinc);
    }
    const entry = s*(13.93-17);
    flank.box(entry,1.5,.046,4.66,3,.149,plaster,16);
    flank.box(entry,1.33,.148,2.84,2.66,.108,iron);
    for (const side of [-1,1]) {
      flank.box(entry+.655*side,1.262,.204,1.24,2.49,.066,trim);
      flank.box(entry+.655*side,1.683,.26,.893,.793,.078,dark,10);
      flank.box(entry+.174*side,1.02,.327,.049,.5,.124,zinc);
      for (const j of [-1,0,1]) flank.box(entry+.655*side,1.68+j*.228,.307,.991,.041,.04,zinc);
    }
    flank.strut([entry-1.51,.91,.358],[entry+1.53,1.67,.358],.129,wood);
    flank.strut([entry-1.48,1.52,.401],[entry+1.54,.67,.401],.134,wood);
    flank.box(entry,2.94,.482,4.673,.19,1.12,iron);
    flank.box(entry,2.803,.67,2.752,.088,.188,strip,4.1875,1.71);
    light(...flank.world(entry,2.56,1.05),6.42,id%2?[1.6,.894,.376]:[.268,.966,1.26]);
    wall(.01,6.4,0,3.07,10.3,17.5,plaster);
    const entryCode = ['07 A','07 B','18 C','18 D'][id];
    flank.box(entry,4.93,.089,4.136,1.104,.26,iron);
    plate(flank.world(entry,4.93,.23),west?-half:half,4,entryCode+'    /    '+(west?'WEST':'EAST')+' COURT',
      sideStair?'STAIRS    •    LEVEL  02':'RESIDENTS   /   001–278',id%2?'#ff9942':'#56fdd3',.71);

    // Public arcade around a bent utility lane. The laundry, mailroom or
    // tailor occupies the first bay. The passage exits into the inner court.
    wall(6.4,16,0,3.07,15.94,17.5,trim);
    wall(10.4,16,0,3.07,8.99,11.86,plaster);
    for (const u of [.17,6.17,10.62,15.79]) {
      wall(u-.16,u+.16,0,3.1,6.3,6.64,zinc);
      box(u,.61,6.47,.391,1.22,.41,trim,0,8);
      box(u,2.88,6.47,.51,.39,.52,cream,0,16);
    }
    deck(X(0),X(16),3.3,Z(5.95),Z(17.5),zinc,.23);
    WORLD.indoor.push({x0:Math.min(X(0),X(16)),x1:Math.max(X(0),X(16)),z0:Math.min(Z(6),Z(17.5)),z1:Math.max(Z(6),Z(17.5)),y1:6.38});
    box(8,2.95,6.18,16,.25,.43,trim,0,16);
    box(8,2.77,6.13,16,.044,.22,cream);
    for (const v of [6.12,6.31]) pipe(P(0,2.64,v),P(16,2.64,v),.092,iron);
    for (const u of [3.07,8.34,13.35]) {
      box(u,2.87,7.42,1.84,.12,.38,iron);
      box(u,2.79,7.42,1.68,.041,.24,u===3.07?strip:warm,.79,43);
      lightAt(u,2.51,7.42,5.42,u===3.07 ? (id%2?[1.51,.78,.29]:[.326,1.07,1.09]):[.93,.572,.29]);
    }
    box(8.42,2.97,13.5,.37,.152,2.14,iron);
    box(8.42,2.86,13.5,.27,.07,2.02,ice,.716,43);
    lightAt(8.42,2.48,13.5,6.5,[.263,.814,.956]);
    for (const u of [10.74,15.61]) box(u,1.4,8.92,.122,2.8,.15,iron);
    box(13.18,1.41,8.94,4.71,2.71,.12,trim,0,8);
    for (let j=0;j<11;j++) box(13.18,.25*j+.085,8.85,4.71,.033,.086,zinc);
    for (let j=0;j<4;j++) {
      const y = .78+.07*j;
      bar(P(12.04,y,8.76),P(12.88,y+.53,8.76),.033,paint);
    }
    // Distinct shop fittings, all facing the pavement, lit from above.
    const shop = ['POST OFFICE','MEI WAH','SPIN CITY','GOLD STAR'][id];
    const subtitle = ['FINAL COLLECTION   18 30','WASH   /   FOLD   /   PRESS','COIN LAUNDRY   •   24 H','ALTERATIONS   •   24 H'][id];
    box(3.1,2.65,9.083,2.89,.766,.147,iron);
    plate(P(3.1,2.65,8.994),s>0?Math.PI:0,2.77,shop,subtitle,id%2?'#ff703b':'#59ffde',.836);
    if (id===1 || id===2) {
      for (let i=0;i<4;i++) for (const h of [.61,1.78]) {
        const u = 1.20+i*1.27;
        rb(u,h,9.74,1.226,1.17,.97,id===1?cream:jade,11);
        box(u,h+.365,9.227,1.13,.18,.067,iron);
        box(u-.25,h+.366,9.18,.41,.106,.026,i===2?dark:strip,i===2?0:.56);
        pipe(P(u+.324,h+.367,9.23),P(u+.324,h+.367,9.147),.137,zinc,8);
        for (const [r,d,c] of [[.84,9.21,iron],[.773,9.17,zinc],[.597,9.14,dark]]) pipe(P(u,h-.09,d),P(u,h-.09,d-.07),r,c,14);
        box(u+.33,h-.1,9.085,.08,.205,.07,iron);
        if ((i+h)%2<1) box(u,h-.226,9.063,.352,.049,.02,zinc);
      }
      solid(.51,5.66,0,2.45,9.02,10.3);
      box(3.09,2.65,10.16,5.94,.318,.28,trim);
      box(3.09,2.51,9.98,5.88,.053,.08,strip,1.25);
    } else if (id===0) {
      for (let i=0;i<8;i++) for (let j=0;j<4;j++) {
        const u=.77+i*.686,h=.67+j*.424;
        box(u,h,10.17,.655,.404,.22,(i+j)%4===1?jade:zinc);
        box(u,h+.08,10.048,.39,.045,.041,dark);
        if ((i+3*j)%7===1) box(u,h+.061,9.98,.304,.02,.19,cream);
        box(u+.235,h-.095,10.046,.052,.06,.035,paint);
      }
      for (let i=0;i<4;i++) {
        const u=1.61+i*.422;
        box(u,.2,9.84,.41,.367,.457,wood,0,13);
        box(u,.21,9.611,.234,.096,.02,cream);
      }
    } else {
      pipe(P(.55,2.06,9.54),P(5.78,2.06,9.54),.044,zinc);
      for (let i=0;i<14;i++) {
        const u=.91+i*.321, hem=1.2+dice()*.45;
        bar(P(u,2.08,9.54),P(u,1.92,9.54),.024,iron);
        rb(u,1.92-hem/2,9.54,.242,hem,.948,[jade,red,cream,bed,iron][i%5]);
        box(u,1.53,9.01,.202,.58,.18,[jade,red,cream,bed,iron][i%5],0,15);
      }
      solid(.64,5.42,0,2.1,8.93,10.29);
    }

    courtArcade({id,P,box,bar,pipe,lightAt,trim,iron,zinc,dark,cream,wood});

    // Public stairs. The outer stairs turn at a side landing. The front
    // flights end at a separate landing so the street is always traversable.
    if (sideStair) {
      stairs(X(-1.34),Z(1.4),X(-1.34),Z(7.16),0,2.64);
      deck(X(-2.66),X(0),3.3,Z(7.16),Z(10.12));
      rail(X(-2.64),Z(7.16),X(-2.64),Z(10.12),3.3,paint);
      rail(X(-2.64),Z(10.09),X(-.12),Z(10.09),3.3,paint);
      for (const u of [-2.48,-.16]) wall(u-.07,u+.07,0,3.13,9.9,10.04,iron,4);
      rail(X(0),Z(6.03),X(west?5.82:8),Z(6.03),3.3,trim);
    } else {
      stairs(X(0),Z(4.64),X(5.76),Z(4.64),0,2.56);
      deck(X(5.76),X(8.52),3.3,Z(3.36),Z(5.95));
      if (!west) rail(X(5.76),Z(3.4),X(8.52),Z(3.4),3.3,paint);
      rail(X(8.47),Z(3.45),X(8.47),Z(5.91),3.3,paint);
      for (const u of [5.93,8.32]) wall(u-.064,u+.064,0,3.14,3.47,3.61,iron,4);
      rail(X(.04),Z(6.03),X(5.71),Z(6.03),3.3,trim);
    }
    stairs(X(7.9),Z(7.34),X(13.66),Z(7.34),3.3,2.60);
    deck(X(13.66),X(16),6.6,Z(6.04),Z(8.84));
    // Close the disused space beneath the top landing with a plant room.
    // Otherwise a grapple could drop the player onto an isolated ledge.
    wall(11.82,13.66,3.3,5.23,6.07,8.83,trim,8);
    wall(13.66,16,3.3,6.39,6.07,8.83,trim,8);
    box(14.82,4.86,6.027,2.01,2.27,.12,dark);
    for (let i=0;i<9;i++) box(14.82,3.925+i*.234,5.954,1.91,.09,.131,zinc);
    for (const u of [13.89,15.75]) box(u,4.86,5.928,.062,2.33,.119,iron);
    box(14.82,6.14,5.906,2.18,.126,.35,iron);
    box(14.82,6.067,5.831,2.04,.043,.119,strip,.78,43);
    lightAt(14.82,5.81,5.56,6.1,id%2?[1.1,.57,.236]:[.145,.708,.91]);
    deck(X(0),X(16),6.6,Z(8.84),Z(17.5),zinc,.23);
    rail(X(15.96),Z(6.18),X(15.96),Z(11.93),6.6,trim);
    rail(X(15.96),Z(14.97),X(15.96),Z(17.52),6.6,trim);
    rail(X(plotW),Z(8.87),X(13.65),Z(8.87),6.6,trim);
    if (west) rail(X(13.66),Z(6.12),X(15.93),Z(6.12),6.6,trim);
    // The apartment has a glazed front, two entries (side bridge and
    // veranda), kitchen, sleeping alcove and a disused TV corner.
    wall(0,.2,3.3,6.37,8.84,17.5,plaster);
    wall(15.8,16,3.3,6.37,8.84,11.94,plaster);
    wall(15.8,16,3.3,6.37,14.96,17.5,plaster);
    wall(0,4.26,3.3,6.37,8.87,9.09,plaster);
    wall(4.26,7.62,5.99,6.37,8.87,9.09,plaster);
    wall(7.62,16,3.3,4.09,8.87,9.09,plaster);
    wall(7.62,16,5.89,6.37,8.87,9.09,plaster);
    solid(7.62,16,4.09,5.89,8.93,9.016);
    WORLD.glass.push({m:M4.trs(M4.create(),...P(11.81,4.99,8.986),0,0,0,8.38,1.8,.027),c:[.245,.322,.326]});
    for (let j=0;j<=8;j++) box(7.66+j*1.035,4.99,8.977,.061,1.8,.139,iron);
    box(11.8,5.53,8.97,8.39,.062,.139,iron);
    for (const u of [4.26,7.62]) box(u,4.63,8.923,.15,2.81,.34,trim);
    box(5.94,5.99,8.94,3.69,.18,.4,trim);
    // A common party wall, not exterior windows looking into the tower.
    box(8,4.86,17.454,15.8,3.09,.124,plaster,0,20);
    for (const y of [3.45,4.36,5.98]) box(8,y,17.379,16,.102,.098,wood,0,13);
    for (const u of [3.9,7.58,11.91,15.68]) box(u,4.86,17.357,.095,3.12,.123,wood,0,13);
    // Shoes, evacuation cards, a half packed overnight bag and notices.
    for (const side of [-1,1]) {
      rb(3.67+side*.103,3.41,9.48,.15,.113,.337,dark);
      box(3.67+side*.103,3.374,9.5,.156,.049,.341,cream);
    }
    box(2.05,4.91,12.58,1.84,1.18,.135,wood,0,13);
    box(2.05,4.91,12.491,1.72,1.06,.052,[.32,.203,.136],0,13);
    for (let j=0;j<6;j++) {
      const u=1.42+(j%3)*.47+.11*dice(), y=4.718+(j%2)*.44;
      box(u,y,12.448,.312,.394,.022,j===2?paint:cream,0,15);
      box(u,y+.15,12.426,.033,.033,.032,red);
      for (const t of [-.08,0,.08]) box(u,y+t,12.434,.201,.014,.014,iron);
    }
    const pack = id%2?3.71:7.21;
    rb(pack,3.664,16.34,.864,.659,.533,bed);
    for (const du of [-.252,.252]) box(pack+du,3.68,16.34,.061,.666,.557,dark,0,15);
    box(pack,4.032,16.34,.321,.075,.103,iron);
    solid(pack-.44,pack+.44,3.3,4.06,16.04,16.61);
    // The interrupted meal is just off the direct line between doors.
    const table = id%2 ? 5.43 : 6.18;
    rb(table,3.933,15.697,1.42,.127,.744,wood,13);
    for (const a of [-.62,.62]) for (const b of [-.29,.29]) box(table+a,3.617,15.697+b,.071,.567,.071,wood,0,13);
    solid(table-.71,table+.71,3.3,4.03,15.316,16.083);
    for (const side of [-1,1]) {
      const u = table+side*.354;
      C.getG().lathe(pT(m,...P(u,4,15.671)),[[.081,0],[.121,.038],[.17,.121],[.16,.134],[.148,.107],[.112,.059]],cream,0,11,10,false);
      pipe(P(u,4.079,15.671),P(u,4.087,15.671),.246,rust,10);
      for (const t of [-.018,.018]) bar(P(u-.18,4.141,15.61+t),P(u+.21,4.141,15.776+t),.012,wood);
    }
    if (id===1 || id===2) {
      rb(13.64,3.611,15.88,2.766,.512,1.128,bed,52);
      rb(13.64,4.064,16.31,2.766,.827,.235,bed,52);
      for(const u of [12.36,14.92]) rb(u,3.918,15.91,.271,.295,1.011,bed,52);
      solid(12.12,15.1,3.3,4.49,15.22,16.46);
    }
    box(7.98,3.32,13.26,15.6,.04,8.15,wood,0,13);
    box(6,3.349,13.62,3.6,.019,4.21,bed,0,52);
    for (const u of [4.36,7.64]) box(u,3.361,13.62,.038,.016,4.04,cream,0,15);
    wall(.26,3.67,3.3,5.64,12.72,12.88,trim);
    rb(1.61,3.551,15.74,2.43,.37,2.98,wood,13);
    rb(1.61,3.847,15.74,2.4,.253,2.96,cream);
    rb(1.61,3.989,15.382,2.413,.097,2.349,bed,52);
    solid(.35,2.86,3.3,4.08,14.2,17.28);
    for (const u of [1.04,2.21,3.38]) {
      box(u,3.87,9.61,1.13,1.05,.91,trim,0,13);
      box(u,4.426,9.61,1.16,.071,.95,cream,0,16);
      box(u,4.22,10.085,.57,.053,.065,zinc);
      box(u,5.73,9.43,1.111,.962,.56,plaster,0,13);
      box(u+.41,5.54,9.73,.04,.233,.087,iron);
    }
    solid(.41,3.96,3.3,4.47,9.1,10.11);
    for (const u of [2.41,3.23]) pipe(P(u,4.463,9.69),P(u,4.49,9.69),.57,iron,12);
    pipe(P(2.41,4.503,9.69),P(2.41,4.869,9.69),.51,zinc,12);
    for (const u of [2.08,2.73]) box(u,4.81,9.69,.199,.058,.126,dark);
    box(9.73,4.438,16.92,3.81,2.21,.77,wood,0,13);
    for (const y of [3.83,4.36,4.89]) box(9.73,y,16.51,3.81,.068,.77,zinc);
    for (let j=0;j<16;j++) {
      const w=.12+dice()*.054, h=.26+dice()*.176;
      box(8.16+j*.179,4.407+h/2,16.42,w,h,.372,[red,cream,jade,iron][j%4],0,13);
    }
    solid(7.78,11.67,3.3,5.59,16.2,17.45);
    box(12.22,3.73,9.82,3.34,.77,.87,wood,0,13);
    box(12.22,4.882,9.61,2.46,1.45,.32,dark);
    box(12.22,4.87,9.776,2.28,1.263,.02,id===2?iron:dark,id===2?0:.03,10);
    solid(10.54,13.91,3.3,5.6,9.32,10.28);
    box(8.05,6.256,13.08,2.72,.153,.53,iron);
    for (const v of [12.96,13.21]) box(8.05,6.16,v,2.43,.072,.089,strip,.86,43);
    lightAt(8.05,5.82,13.08,9,id%2?[1.75,1.023,.522]:[.86,1.41,1.36],.672);
    lightAt(3.23,5.01,15.81,5.57,[1.76,.815,.339],.538);
    pipe(P(3.23,6.33,15.81),P(3.23,5.27,15.81),.025,iron);
    pipe(P(3.23,5.14,15.81),P(3.23,5.41,15.81),.464,cream,10);
    box(3.23,5.1,15.81,.243,.091,.243,warm,.838,43);

    courtHome(C.getG(),{P,box,pipe,bar,rb,lightAt,id,s,trim,bed,cream,zinc,iron,wood,dark,warm,table});

    // Roof laundry and cistern. Hoop-wrapped tank, plinth, tank lid,
    // feed line and overflow. The drain turns down into the rear wall.
    const tx = plotW+1.58, tz = id%2 ? 14.87 : 11.27;
    for (const a of [-.74,.74]) for (const b of [-.74,.74]) box(tx+a,7,tz+b,.136,.8,.136,iron);
    box(tx,7.36,tz,2.28,.14,2.28,zinc);
    C.getG().lathe(pT(m,...P(tx,7.43,tz)),[[.98,0],[1.07,.12],[1.07,1.92],[.98,2.02],[.41,2.22],[.413,2.31],[.02,2.32]],id%2?jade:zinc,0,4,18);
    for (const h of [7.63,8.15,8.68,9.27]) pipe(P(tx,h,tz),P(tx,h+.064,tz),2.174,iron,18);
    pipe(P(tx+.65,7.13,tz),P(tx+.65,7.13,17.53),.087,rust);
    solid(tx-1.14,tx+1.14,6.6,9.73,tz-1.14,tz+1.14);
    const ux = tx+2.1;
    pipe(P(ux,6.6,15.86),P(ux,9.39,15.86),.086,zinc);
    clothes(P(ux,9.28,15.86),P(15.78,9.39,15.86),.35);
    pipe(P(15.78,6.6,15.86),P(15.78,9.6,15.86),.086,zinc);
    for (const u of [ux,15.78]) solid(u-.049,u+.049,6.6,9.4,15.81,15.914);
    box(12.07,9.45,17.24,3.37,.192,.51,iron);
    box(12.07,9.33,17.14,3.16,.076,.21,strip,.71,43);
    lightAt(12.07,8.96,16.41,8.3,id%2?[1.32,.736,.38]:[.113,.822,1.2]);
    for (let i=0;i<4;i++) {
      const x=10.19+i*1.14;
      box(x,6.88,17.04,1.08,.5,.53,wood,0,13);
      box(x,7.1,17.04,1.15,.09,.59,rust,0,13);
      for (let j=0;j<3;j++) {
        const h=.33+dice()*.6, u=x-.34+j*.34;
        bar(P(u,7.08,17.05),P(u+.092,7.08+h,16.91),.034,jade);
        for (const t of [-1,1]) bar(P(u,7.19,17.01),P(u+t*.138,7.08+h*.79,16.91),.123,[.116,.256,.094]);
      }
    }
    solid(9.61,14.23,6.6,7.16,16.76,17.38);
  }

  // Four cut-throughs between the east and west courts. The lower pair
  // run between the apartments. The high pair lead out to the roof gardens.
  for (const s of [-1,1]) {
    const a = Math.min(11.98*s,14.92*s), b = Math.max(11.98*s,14.92*s);
    bridge(-116,-110,a,b,3.3,true,jade);
    bridge(-116,-110,a,b,6.6,true,rust);
    clothes([-116,9.98,17.21*s],[-110,10.28,17.21*s],.47);
  }
  bridge(-110,-107.66,-6.04,6.04,6.6,false,paint,true);
  bridge(-126.18,-123.88,-5.95,3.36,3.3,false,jade);
  for (const x of [-129.74,-119.38,-103.57,-95.6]) {
    const h = x===-103.57 ? 11.24 : 10.76;
    clothes([x,h,-10.7],[x+.65,h+.8,12.7],2.05);
    for (const v of [-.17,.11]) {
      let a=[x+v,h+.7,-11];
      for (let i=1;i<=10;i++) {
        const t=i/10,b=[x+v+t*.65,h+.7+t*.8-6.5*t*(1-t),-11+24*t];
        bar(a,b,.036,dark); a=b;
      }
    }
  }
  for (const x of [-125.18,-137.27,-113.18]) {
    const z = x>-120 ? 4.2 : 1.1;
    const p = [x,9.94,z];
    for (const s of [-1,1]) bar(p,[x,11.4,s*17.5],.045,dark);
    pipe(p,[x,9.36,z],.036,iron);
    C.getG().lathe(pT(m,x,9.14,z),[[.372,0],[.36,.058],[.15,.2],[.078,.22],[.08,.31]],jade,0,4,10,true,true);
    pipe([x,9.11,z],[x,9.14,z],.575,warm,10);
    light(x,8.85,z,9,[.943,.48,.216]);
  }
  // The fire stairs announce themselves by foot lights and twin brackets.
  for (const [x,z] of [[-94,-4.64],[-92.66,1.4],[-132,4.64],[-133.34,-1.4]]) {
    light(x,2.01,z,5.61,[.843,.42,.15]);
    const lateral = Math.abs(z)<2;
    for (const side of [-1,1]) {
      const a=x+(lateral?1.29*side:0),b=z+(lateral?0:1.24*side);
      B(a,.516,b,.127,1.032,.127,iron,0,4);
      B(a,.952,b,.145,.336,.145,warm,1.91);
      B(a,1.142,b,.167,.064,.167,zinc,0,4);
    }
  }
}
