// NQ 07 / field kit. Dimensions below are millimetres. Each rigid assembly
// is built once. Only the limbs, spools, cables and player change pose.
function buildBowHardware(){
  const paint=40, alloy=41, fibre=42, rubber=43, ink=44, webbing=45, thread=46;
  const oxide=[.066,.076,.08],black=[.014,.016,.018],ash=[.179,.198,.208],grey=[.094,.107,.121],
    titanium=[.45,.46,.44],brass=[.407,.198,.061],warm=[.67,.284,.073],steel=[.228,.229,.224],
    ivory=[.68,.669,.56],cloth=[.068,.067,.056],olive=[.106,.102,.073],carbon=[.041,.048,.056];
  const half=Math.PI/2,mat=(x,y,z,a=0,b=0,c=0,w=1,h=1,d=1)=>M4.trs(M4.create(),x,y,z,a,b,c,w,h,d);
  let g=new Geo();
  function finish(name,x=1000,y=x,z=x) {
    if(name==='nqCuff'||name==='nqSleeve')for(let i=10;i<g.v.length;i+=11)g.v[i]+=10;
    const geo=g.build();
    geo.scale(1/x,1/y,1/z);
    MESH[name]=geo;
    g=new Geo();
  }
  function box(x,y,z,w,h,d,r,c,m=paint,a=0,b=0,l=0,e=0){
    const start=g.v.length;
    if(r)g.rbox(mat(x,y,z,a,b,l),w,h,d,r,c,e,m,1);
    else g.box(mat(x,y,z,a,b,l,w,h,d),c,e,m);
    // Exposed bevels wear to a lighter substrate. Object-space variation
    // is independent of the camera, the clock and the gameplay random seed.
    if(r&&m===paint)for(let i=start;i<g.v.length;i+=11){
      const v=g.v, side=Math.max(Math.abs(v[i+3]),Math.abs(v[i+4]),Math.abs(v[i+5]));
      const polish=Math.max(0,.987-side)*(.16+.25*Math.abs(Math.sin(v[i]*2+v[i+1]+v[i+2]*3)));
      for(let k=6;k<9;k++)v[i+k]+=polish;
    }
  }
  function rod(a,b,r,c,m=paint,n=8,e=0){
    g.cyl(M4.align(M4.create(),...a,...b,r*2,r*2),c,e,m,n);
  }
  function bar(a,b,w,d,r,c,m=paint){
    const M=M4.align(M4.create(),...a,...b,1,1);
    const l=Math.hypot(M[4],M[5],M[6]);
    for(let i=4;i<7;i++)M[i]/=l;
    g.rbox(M,w,l,d,r,c,0,m,1);
  }
  function bolt(x,y,z,r=5,c=steel){
    // A buried seat, chamfered washer and a genuinely recessed hex socket.
    const axis=mat(x,y,z,half,0,0,r,r,r);
    g.lathe(axis,[[1.34,-.26,black],[1.34,.01,black],[1.24,.11,oxide],[1,.14,c],[.89,.08,black],
      [.88,.16,black],[.85,.31,c],[.72,.43,titanium],[.39,.43,c],[.32,.36,oxide]],c,0,alloy,r<=4?10:12,false);
    g.lathe(axis,[[.44,.437,oxide],[.37,.403,black],[.35,.20,black]],black,0,rubber,6);
  }
  function lead(pts,r,c,m=paint,e=0){
    g.tube(pts,pts.map(()=>r),c,e,m,7);
  }
  function diode(x,y,z,w,h,e=1){
    box(x,y,z,w+2,h+2,1.1,.5,black,rubber);
    box(x,y,z+.63,w,h,.33,0,ash,ink,0,0,0,e);
  }
  // In the viewmodel only, a negative emission channel is a surface
  // chart. Store the unrolled circumference in metres along each row.
  // The cap fans retain their regular planar coordinates.
  function wrapBody(radius,m,profile,c,finish,steps,top=true,bottom=false,chart=2){
    const first=g.n;
    g.lathe(m,profile,c,0,finish,steps,top,bottom);
    const span=TAU*radius*.001;
    for(let h=0;h<profile.length;h++)for(let j=0;j<=steps;j++){
      g.v[(first+h*(steps+1)+j)*11+9]=-chart-span*j/steps;
    }
  }
  function band(y,r,w,c,m=paint,lip=.9){
    wrapBody(r,mat(0,y,0),[[r-3,-w/2,black],[r-lip,-w/2,c],[r,-w/2+lip,c],[r,w/2-lip,c],[r-lip,w/2,c],[r-3,w/2,black]],c,m,24,false);
  }
  // Injection moulded grip, flared palm stop and split fingers on the rest.
  g.lathe(mat(0,-33,12,0,0,0,.76,1,1),[[23,-58],[32,-52],[33,-46],[27,-41],[23,26],[18,37],[18,49]],black,0,rubber,18,true,true);
  for(let i=0;i<12;i++)g.lathe(mat(0,-71+5.1*i,12,0,0,0,.78,1,1),[[26.5-.32*i,-2],[27-.32*i,0],[26.5-.32*i,2]],oxide,0,webbing,16,false);
  box(-7,19,-10,26,37,38,6,oxide);
  box(12,12,-4,30,6,22,1.4,grey);
  for(const s of [-1,1])rod([14+s*1.76,13,0],[14+s*9.55,22,0],1.15,steel,alloy);
  // Pocketed riser. The forward fork and the web face have different
  // setbacks so the openings show parallax when the bow turns sideways.
  for(const s of [-1,1]){
    const P=(x,y,z)=>[x,y*s,z];
    const root=s===1?[-13,38,-6]:[0,-79,-9];
    const fork=P(-6,111,-31),ankle=P(-4,170,-27);
    bar(root,fork,27,29,4.7,grey);
    bar(fork,ankle,22,27,5,oxide);
    bar(ankle,P(1,216,10),29,19,4.2,grey);
    for(const u of [-1,1]){
      const shoulder=P(-6+u*19,122,9), bridge=P(-4+u*23,181,6);
      bar(root,shoulder,11,18,2.6,grey);
      bar(shoulder,bridge,10,19,2.8,oxide);
      bar(bridge,P(u*19,215,19),12,21,2.1,grey);
      bar(P(u*18-4,126,4),P(u*8-4,152,-26),8,14,2.1,oxide);
      bar(P(u*8-4,152,-26),bridge,8,12,2.1,oxide);
      bar(P(-6+u*19,120,4),P(-3+u*20,170,-4),10,9,2,ash);
      bolt(-6+u*19,122*s,18,3.9);
      box(-4+u*23,181*s,15.6,7,10,1.6,.7,black,rubber);
      bolt(-4+u*23,181*s,16.5,3,brass);
    }
    bar(P(-22,122,3),P(17,122,3),17,15,3,ash);
    bar(P(-23,128,5),P(16,175,2),7,11,1.8,grey);
    bar(P(16,128,5),P(-24,175,2),6,9,1.4,steel,alloy);
    box(-3,s*111,13,19,30,11,2.2,oxide);
    box(-3,s*109,18.8,14,17,1.4,.5,black,rubber);
    diode(-3,s*107,19.6,7,2,1);
    bolt(-3,s*117,19.6,3.4);
    // The yoke surrounds both limb roots. Warm anodised edge, carbon
    // saddle and alignment arrows are separate at grazing angles.
    box(0,s*209,11,59,32,28,5.1,oxide);
    box(0,s*216,9,65,13,32,3.5,ash);
    box(0,s*209,24,43,27,8,2.8,black,rubber);
    box(0,s*210,28,26,22,3,.9,ash);
    bolt(0,210*s,29.5,7,steel);
    for(const u of [-1,1]){
      box(u*23,207*s,24,13,37,5,1.8,grey);
      bolt(u*23,208*s,26.5,4.8,brass);
      box(u*23,217*s,26.85,8,1.3,1,0,ivory,ink);
      box(u*23,223*s,24,10,4,7,1.9,brass,alloy);
    }
    // Twin bus contacts and routed, insulated wire, returning to the hub.
    lead([P(-12,83,-3),P(-23,96,4),P(-30,124,6),P(-31,163,7),P(-28,197,19)],1.7,black,rubber);
    lead([P(-14,87,2),P(-26,99,8),P(-33,124,8),P(-34,163,8),P(-29,197,21)],1.13,warm,rubber);
    box(-31,149*s,7,10,6,7,1.3,ash);
    bolt(-31,149*s,10,2.25);
  }
  // Sight rail, threaded carriage and its elevation witness marks.
  box(4,78,-34,44,18,14,2.6,ash);
  box(16,85,-27,13,77,14,2.2,oxide);
  box(17.5,86,-19.7,6,66,1,.25,black);
  for(let j=0;j<17;j++)box(18,56+3.78*j,-19,j%4?2:5,.83,.45,0,j%4?steel:ivory,ink);
  for(const y of [52,118])bolt(16,y,-19,3);
  // An open target ring. The recessed index marks reference the floating
  // dot without running any bars across the far side of the window.
  const sx=55;
  box(21,84,-13,15,12,26,1.73,grey);
  bolt(18,84,1,4.6,brass);
  rod([24,84,-2],[24,105,-2],4.8,black,alloy);
  for(let y=101;y<=107;y+=2)rod([24,y,-2],[24,y+1.42,-2],7.1,y===105?brass:grey,alloy,14);
  const sight=mat(sx,84,-2,half);
  const lo=.74,hi=3.56;
  g.lathe(sight,[[29,-13],[31,-12],[31,-8],[30,-6,grey],[30,6],[31,7],[31,11],[30,12,steel],[28,12,grey],
    [27,10,black],[27,8,black],[27,6,warm],[27,5,warm],[27,3,black],[27,-12,black],[29,-13]],oxide,0,paint,22,false,false,lo,hi);
  for(let j=0;j<=12;j++){
    const a=lerp(lo,hi,j/12),l=j%3?1.64:3.41;
    const r=29.6-.38*l;
    box(sx+r*Math.cos(a),84-r*Math.sin(a),10.52,l,j%3?.92:1.42,.67,0,j%3?ivory:brass,ink,0,0,-a,j%3?0:.42);
  }
  for(const a of [lo,hi]){
    const x=sx+29*Math.cos(a),y=84-29*Math.sin(a);
    box(x,y,-2,7.7,6.8,26.4,1.44,grey,paint,0,0,-a);
    box(x,y,11.3,5.6,4,.85,0,black,rubber,0,0,-a);
    rod([x,y,11],[x,y,12],1.32,ivory,ink,10,1.22);
  }
  box(sx,54,-3,17,6,11,1.5,black);
  diode(sx,54,2.65,7.23,1,.76);
  lead([[sx+7,54,-8],[sx+9,49,-6],[sx-6,43,-6],[36,39,-4],[22,45,-3],[18,55,-24]],1.5,black,rubber);
  // Damped long rod and slide. The bus cables pass through two eyes.
  rod([0,-94,8],[0,-94,-315],6.6,carbon,fibre,12);
  g.lathe(mat(0,-94,-290,-half),[[7,-12],[14,-9],[15,-7],[15,-4],[13,-2,brass],[13,1,brass],[14.5,3],[14.5,31],[13,34],[10,36]],oxide,0,paint,20);
  for(let i=0;i<5;i++)rod([0,-94,-294-5*i],[0,-94,-296-5*i],15.1,grey,alloy,16);
  const bridge=[-63,-127,1],heel=[-18,-122,-7];
  const [gx,gy,gz]=cableGuide(0).map(x=>x*1000);
  bar(heel,bridge,12,15,2.8,oxide);
  bar([-21,-149,-8],bridge,8,9,1.9,grey);
  bolt(-61,-127,9,3.87,steel);
  rod(bridge,[gx,gy,gz],4.13,carbon,fibre,12);
  box(gx,gy,gz,23,14,16,3.4,black,rubber);
  box(gx,gy,gz+7,19,10,3.15,1.5,oxide,paint);
  for(const side of [-1,1]){
    const [x,y,z]=cableGuide(side).map(v=>v*1000);
    bolt(x,y,z+8,3.2,steel);
    for(const s of [-1,1])g.lathe(mat(x,y+s*6,z),
      [[2.75,-1,black],[3.2,-.2,brass],[3.2,.2,brass],[2.75,1,black]],grey,0,alloy,12);
  }
  finish('nqRiser');

  // Four pairs of continuous, tapered carbon leaf sections. Each segment
  // bends about its contact with the previous one as the string pays out.
  const width=[20.4,19,17.5,16,12], offset=[19.8,18.4,16.5,14.6,12.4];
  for(let i=0;i<4;i++){
    const h=LIMB_L[i]*1000;
    for(const s of [-1,1]){
      const x=offset[i]*s,dx=(offset[i+1]-offset[i])*s,theta=-Math.atan2(dx,h);
      const shape=mat(x+dx/2,0,0,0,0,theta);
      g.rbox(shape,width[i],h+2.1,16-i*1.3,2.1,carbon,0,fibre,2,[width[i+1]/width[i],.92]);
      // Lamination seam inside each edge. The serial plate and sighting
      // stripes stop at the collar, leaving the rest of the blade unpainted.
      for(const j of [-1,1]){
        const a=x+s*j*width[i]*.495,b=x+dx+s*j*width[i+1]*.495;
        bar([a,-h/2,1],[b,h/2,1],.66,1.32,.18,j>0?ash:oxide,alloy);
      }
      const z=8-i*.65;
      if(i===0){
        box(x,-31,z,20,35,4,1.4,grey);
        box(x,-16,z+2,19,3,1.1,.4,brass,alloy);
        bolt(x,-31,z+2,5.4,steel);
        box(x,-22,z+2,12,1.5,1,.15,ivory,ink);
        box(x,-1,z+.14,18,17,.68,0,s===1?warm:ash,ink,0,0,theta);
        for(let k=0;k<3;k++)box(x-5+k*5,0,z+.52,2.8,16,.28,0,oxide,ink,0,0,-.28);
        diode(x+dx*.65,21,z-.25,2.1,18,.55);
      }else if(i===1){
        for(let k=0;k<11;k++)box(x+dx*.19,-37+3.45*k,z-.1,k%3?8:4,1.8,.56,0,k===0?warm:steel,ink,0,0,theta);
        box(x+dx*.8,27,z-.33,10,3,.39,0,ivory,ink,0,0,theta);
      }else if(i===3){
        box(x+dx*.91,31,0,14,27,21,2.65,grey);
        bolt(x+dx*.94,34,10.4,4,steel);
      }
    }
    finish('nqLeaf'+i);
  }
  // Split flanges, separate bus cable grooves and a centre string track.
  g.lathe(null,[[34,-7],[39,-7],[40,-6.5],[40,-6.04],[36.91,-5.68,black],
    [36.91,-3.32,black],[40,-2.87],[40,-1.76],[36.93,-1.3,black],
    [36.93,1.3,black],[40,1.76],[40,2.87],[36.91,3.32,black],[36.91,5.68,black],
    [40,6.04],[40,6.5],[39,7],[34,7],[33,6],[33,-6],[34,-7]],grey,0,alloy,40,false);
  for(let i=0;i<6;i++){
    const a=TAU*i/6,b=a+.35;
    bar([7*Math.sin(a),0,7*Math.cos(a)],[35*Math.sin(b),0,35*Math.cos(b)],5,8,1.25,i?oxide:brass,alloy);
  }
  g.lathe(null,[[7,-22],[8,-21],[8,-18],[6,-17],[6,-8],[11,-7],[11,7],[6,8],[6,17],[8,18],[8,21],[7,22]],brass,0,alloy,16,true,true);
  finish('nqCam');

  // Field recurve. A laminated reflex riser, cut past centre for
  // the same arrow shelf. The leather surrounds the same palm volume
  // as the compound so the fingers never float off the handle.
  const heart=[.309,.078,.035],maple=[.641,.344,.141],wine=[.138,.039,.022],
    edge=[.629,.24,.056],copper=[.378,.137,.043];
  g.lathe(mat(0,-33,12,0,0,0,.76,1,1),[[23,-58],[32,-52],[33,-46],[27,-41],
    [23,26],[18,37],[18,49]],wine,0,webbing,20,true,true);
  for(let i=0;i<13;i++)g.lathe(mat(0,-72+5.02*i,12,.076,0,.107,.79,1,1),
    [[26.4-.32*i,-2.55],[27.4-.32*i,0],[26.4-.32*i,2.61]],i%4?wine:heart,0,webbing,19,false);
  g.rbox(mat(-9,20,-9,0,0,-.124),25,36,37,8,wine,0,paint,2);
  box(12,12,-4,30,6,22,1.4,black,rubber);
  for(const s of [-1,1])rod([14+s*1.76,13,0],[14+s*9.55,22,0],1.15,brass,alloy);
  for(const s of [-1,1]){
    const f=(x,y,z)=>[x,y*s,z],neck=s>0?[-13,27,-5]:[0,-78,2];
    // The central web has laminated wood all the way through its bend.
    const p=[neck,f(-11,s>0?55:89,-19),f(-8,s>0?82:104,-33),
      f(-5,121,-36),f(-2,147,-26),f(0,169,-14)];
    const radii=[17,18,17,16,16,16];
    g.tube(p,radii,wine,0,paint,14);
    for(const side of [-1,1]){
      const curve=p.map(([x,y,z],k)=>[x+side*(13.7+(k<3?1:0)),y,z]);
      g.tube(curve,[4.1,5.2,4.7,3.9,4.3,4.1],maple,0,paint,7);
    }
    for(let k=0;k<6;k++){
      const q=p.map(([x,y,z],j)=>[x-11.75+k*4.7,y,z+10+2.5*Math.sin(k*.646)+.5*Math.sin(j+k)]);
      g.tube(q,[4.36,5.13,4.27,4.31,3.93,4.1],k===1?maple:k===4?ivory:k%2?heart:copper,0,paint,9);
    }
    // Curved brass brace, split window and tension bolt. The arrow
    // colours feed through one tiny display on each bedding plate.
    const shoulder=f(-10,99,24),elbow=f(-4,125,26);
    bar(s>0?neck:f(0,83,13),shoulder,11.4,12,2.75,heart);
    bar(shoulder,elbow,12,13,2.9,copper,alloy);
    bar(elbow,f(0,161,2),12,11,2.88,heart);
    bar(f(-8,111,22),f(-5,139,-18),6,11,2.1,brass,alloy);
    bolt(-8,s*111,31.6,4.2,titanium);
    box(.8,165*s,-12,46,44,26,6.23,carbon,fibre,-s*.112);
    box(0,157*s,2,32,29,7,2.4,brass,alloy);
    box(0,158*s,6,25,22,4,1.9,oxide);
    bolt(0,158*s,8,6.1,ash);
    for(const side of [-1,1]){
      box(side*18,162*s,2,6,38,5,1.5,heart);
      bolt(side*18,175*s,4,2.42);
      diode(side*18,157*s,5.2,1.48,16,.67);
    }
    // Finger-slung anchor and exposed leather lacing.
    lead([f(-15,113,14),f(-19,129,10),f(-21,148,-1),f(-21,172,-9)],1.92,black,rubber);
    for(let j=0;j<5;j++)rod(f(-15,121+j*3,10),f(-21,122+j*3,9),1,grey,thread);
    box(0,183*s,-11.5,43,4,21,1.2,edge,alloy);
    box(0,186*s,-11.5,41,1.96,17,.84,ivory,ink);
  }
  // A single low-profile blade sight with an exposed fibre optic pin.
  box(-26,66,-12,41,12,12,2.2,oxide);
  box(-42,68,-3.5,12,42,12,2.8,carbon);
  for(let j=0;j<8;j++)box(-42,57+3.49*j,2.9,j%3?4:7,.95,1.25,.34,j%3?ash:ivory,ink);
  bolt(-41,84,2.1,3.7,brass);
  box(-2,69,-4,82,4,6.4,1.21,steel,alloy);
  box(38,78,-4,1.45,19,2.8,.47,black);
  rod([38,88,-6],[38,88,1],1.21,ivory,ink,12,1.21);
  const sling=[[-16,-76,6],[-25,-104,28],[-44,-116,22],[-57,-105,2],[-52,-79,-23],[-35,-59,-35],[-16,-48,-28],[0,-54,-18]];
  lead(sling,2.89,wine,webbing);
  lead(sling.map(([x,y,z])=>[x+.75,y+2,z+1.48]),.94,maple,thread);
  finish('nqFieldRiser');

  // Twelve-ply limbs with an unbroken taper, inner maple core and a
  // phenolic string groove. Each matching pair uses one instanced draw.
  for(let i=0;i<10;i++){
    const h=54,a=42-2.88*i,b=a-2.88,r=12-.53*i,t=r-.53;
    g.rbox(mat(0,0,0),a,h+1.3,r,1.35,carbon,0,fibre,1,[b/a,t/r]);
    for(const s of [-1,1]){
      bar([s*(a*.49),-27,0],[s*(b*.49),27,0],.94,3.11,.36,maple);
      bar([s*(a*.34),-27,r*.493],[s*(b*.34),27,t*.493],1.233,.87,.24,heart);
      bar([s*(a*.401),-27,r*.493],[s*(b*.401),27,t*.493],.675,.87,.22,ivory);
    }
    if(!i){
      box(0,-21,0,44,12,14,2.1,oxide);
      box(0,6,6.22,22,35,1.32,.53,copper,paint);
      box(0,5,7,18,32,.836,.24,wine,paint);
      for(const d of [-1,1])bar([0,4,7.5],[d*6,13,7.5],2.85,1,.36,ivory,ink);
      for(let k=0;k<4;k++)box(0,-7+2.47*k,7.53,5+k*2,.96,.49,0,ivory,ink);
      diode(0,18,7.86,10,1.4,.82);
    }else if(i===1||i===2){
      for(let k=0;k<4;k++)box(0,-12+7*k,r*.502,14-k,3,.63,.18,i===1?edge:ivory,ink,-.005,0,.295);
    }else if(i===9){
      box(0,20,0,17.81,29,11.9,4.85,ivory,paint);
      box(0,18,5.73,4.61,21,1.27,.4,black,rubber);
      lead([[-6,6,4],[-9,18.4,2],[-8,23,-4],[0,25,-7],[8,23,-4],[9,18,2],[6,6,4],[0,5,6],[-6,6,4]],1.15,ivory,thread);
      for(let k=0;k<3;k++)box(0,4-k*3,0,19,2.1,11,.75,k===0?brass:wine,thread);
    }
    finish('nqFieldLimb'+i);
  }

  // The sleeve uses the normalized joint frame in drawSleeve. Its creases,
  // stitching and load-bearing nylon strap sit proud of the original shell.
  for(const s of [-1,1]){
    const y=s===1?-96:7,r=s===1?44:47;
    band(y,r+2,33,black,rubber,1.6);
    band(y,r+3,26,s===1?olive:cloth,webbing);
    for(const u of [-1,1]){
      band(y+u*11,r+3.55,2.4,cloth,thread,.42);
      for(let j=-8;j<=8;j++){
        const arc=t=>[(r+4)*Math.sin(t),y+u*9,(r+4)*Math.cos(t)];
        rod(arc(.125*j),arc(.125*j+.078),.46,[.298,.247,.159],thread,4);
      }
    }
    // Open buckle carrying the webbing over the forearm.
    const bx=s>0?-11:13,bz=r+3;
    for(const u of [-1,1]){
      box(bx+u*13,y,bz,4,37,6,1.5,grey,alloy);
      box(bx,y+u*16,bz,27,4,6,1.55,steel,alloy);
    }
    box(bx,y,bz+1.2,24,22,3.3,1.55,cloth,webbing);
    box(bx-3,y,bz+2.9,4.6,29,4,1.27,ash,alloy);
    for(let i=-1;i<=1;i++)box(bx+6,y+i*5,bz+2.85,2.1,2,1.15,.3,black,rubber);
  }
  // Rubber dust boot and inner cuff. A short orange pull tab and cross stitch.
  for(let j=0;j<5;j++)band(-247+4.4*j,41+1.1*Math.sin(2*j),3.7,j===2?oxide:black,rubber,1.2);
  box(-25,-215,33,18,39,4,1.3,cloth,webbing,.12,-.59,.18);
  box(-25,-216,35,13,30,3,.8,warm,webbing,.12,-.59,.18);
  // Crossed lock stitches on the bracer pull tab follow its pitched face.
  const pull=mat(-25,-216,35,.12,-.59,.18);
  for(const s of [-1,1]){
    const at=t=>M4.pt(pull,s*(t-.5)*9,(t-.5)*19,1.56,[]);
    for(let i=0;i<5;i++)rod(at(i/5),at((i+.78)/5),.36,cloth,thread,4);
  }
  // Recessed instrument, two rails, countersunk screws and a marked bezel.
  box(0,-157,44,41,103,7,3.2,oxide);
  box(0,-157,47,35,97,4,1.75,grey);
  box(0,-157,48.8,31,87,2.4,1.2,black,rubber);
  for(const u of [-1,1]){
    box(u*18.3,-157,48,2.7,75,3,.8,steel,alloy);
    for(const j of [-1,1])bolt(u*14,-157+j*45,49.1,2.35,steel);
    for(let j=0;j<13;j++)box(u*13.2,-187+j*5.1,50.2,j%4===0?3.2:1.7,.75,.5,0,j===12?warm:ash,ink);
  }
  for(let j=0;j<4;j++)box(0,-189+j*19.7,50.25,22,12,1.45,1.05,oxide);
  box(-6,-116,50,9,2,.88,0,warm,ink);
  for(let j=0;j<4;j++)box(3+j*2.6,-116,50,1.1,2,.88,0,steel,ink);
  // Rear plate on the open portion of the shell. Service slots, fasteners,
  // a ribbed impact pad and interleaved ceramic protection.
  for(const [y,r] of [[-48,46],[92,49]]){
    box(0,y,r,53,83,9,4.3,oxide);
    box(0,y,r+3.7,47,78,5.1,2.15,grey);
    for(const j of [-1,1])for(const u of [-1,1])bolt(u*18.4,y+j*33,r+6.55,3.35);
    box(0,y,r+6,34,58,3.8,1.72,black,rubber);
    for(let j=0;j<6;j++)box(0,y-23+j*9,r+7.9,30,5,2.9,1.4,j===5?ash:oxide,rubber,-.12,0,-.08);
    for(const u of [-1,1])box(u*29,y,r-8,12,67,5,1.3,black,rubber,0,u*.65);
  }
  finish('nqCuff',85,550,80);

  // The string hand needs room to turn and fold back into the quiver.
  // A light, gathered sleeve here leaves the rigid bracer on the bow arm.
  // Local rings follow the ulna into the thicker muscle belly. Pinch
  // the weave against the elastic wristband, not into a round pipe.
  {
    const inked=[.094,.128,.124],edge=[.108,.125,.11],twill=[.114,.124,.101];
    const N=40,step=64;
    const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
    function clothPoint(y,a,bias=0){
      const c=Math.cos(a),s=Math.sin(a),t=(y+275)/550;
      const muscle=Math.sin(Math.min(1,t*.87)*Math.PI),expand=ease((y+197)/53);
      const wide=34.7+9.1*muscle+3.1*t;
      const f=y+29*c+13*Math.sin(2*a+.07*y);
      const across=y*.102+1.52*s+.74*Math.cos(a*3-.035*y);
      const small=Math.sin(.066*f+2*s),ripple=Math.cos(across);
      const pinch=(1-Math.abs(Math.sin(.049*y+1.74*s+.42*Math.sin(a*4))))**4;
      const pocket=(.57+.43*Math.sin(a*3+.045*y))*Math.cos(5*a+.043*y);
      const fold=3.45*small+2.48*ripple-4.1*pinch+pocket*2.17;
      const leather=34+2*ease((y+272)/15)+1.1*Math.sin(.25*y);
      const tight=ease((y+238)/5)*(1-ease((y+181)/12));
      const r=leather*(1-expand)+(wide+4.6+fold)*expand+bias;
      const rad=r+(35-r)*tight;
      const x=rad*s*(1+.046*expand)+muscle*expand*3.7;
      const z=rad*c*(1-.034*expand)-2.5*muscle*expand;
      const tone=(1-.27*tight)*(.88+.32*(fold/7)*expand+.077*Math.sin(a*4+.007*y));
      return {p:[x,y,z],tone};
    }
    const delta=(a,b)=>a.p.map((v,k)=>v-b.p[k]);
    // Split the hidden seam. The unused emission component stores a
    // continuous distance around the sleeve, in metres. Forty-eight
    // ripstop squares complete one revolution in its bind pose.
    for(let k=0;k<=step;k++)for(let j=0;j<=N;j++){
      const t=k/step,y=-275+550*t,a=TAU*j/N-Math.PI;
      const {p,tone}=clothPoint(y,a);
      const u=delta(clothPoint(y,a+.002),clothPoint(y,a-.002)),
        v=delta(clothPoint(y+.32,a),clothPoint(y-.32,a));
      const normal=[-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]];
      const d=Math.hypot(...normal);
      const seam=Math.sin(a+.86*t+.606);
      const clothColour=y< -201?inked:seam>0?twill:edge;
      const b=g._vert(null,...p,...normal.map(q=>q/d),clothColour.map(q=>q*tone),-1-j*.2688/N,webbing);
      if(k>0&&j>0){
        const h=b-N-1;
        g.i.push(h-1,h,b-1,h,b,b-1);
      }
    }
    // Long flat-felled seam. Follow the same creases on its return lip.
    for(const da of [0,.073]){
      const pts=[];
      for(let k=11;k<=step;k++){
        const t=k/step,y=-275+550*t;
        pts.push(clothPoint(y,-.86*t-.606+da,da?.51:1.13).p);
      }
      g.tube(pts,pts.map(()=>da?.54:1.48),da?olive:oxide,0,thread,5);
    }
    // Rolled rib-knit edge, bound elastic and asymmetric ladder lock.
    band(-257,38.4,22,black,rubber,2.5);
    for(let i=0;i<4;i++)band(-264+i*4.5,38.6,2.95,i===1?olive:cloth,thread,.8);
    band(-208,38.6,67,black,rubber,2.4);
    band(-208,39.7,57,olive,webbing,1.5);
    for(const y of [-231,-185]){
      band(y,40,2.52,twill,thread,.71);
      for(let i=-7;i<7;i++){
        const at=a=>[40*Math.sin(a),y+Math.sign(-208-y)*2.6,40*Math.cos(a)];
        rod(at(i*.175),at(i*.175+.11),.54,[.242,.223,.149],thread,4);
      }
    }
    // Nylon closure and a sewn unit patch. Read 07 along the arm.
    box(-7,-208,38.7,39,40,6,2.6,cloth,webbing,0,-.182,0);
    const point=(u,v,w)=>M4.pt(tag,-v,u,w,[]);
    const tag=mat(-7,-208,41.3,0,-.182,0);
    box(-7,-208,41.3,32,33,2.1,1.02,black,rubber,0,-.182);
    const stripe=(x,y,l,h,c,m=ink)=>box(...point(x,y,1.19),h,l,.51,0,c,m,0,-.182);
    for(const v of [-1,1]){
      stripe(0,v*13.6,28,1,olive,thread);
      stripe(v*14,0,1,26,olive,thread);
    }
    stripe(0,-10,23,2.16,warm);
    for(const [x,y,w,h] of [[-5.7,7.5,8,2.64],[-5.7,-5,8,2.64],[-9,1.25,2.6,13],[-2.5,1.25,2.6,13],[5.7,7.5,8.8,2.64]])
      stripe(x,y,w,h,[.47,.451,.352]);
    const seven=M4.mul(M4.create(),tag,mat(-1.06,6.32,1.19,0,0,-.34,14.8,2.73,.52));
    g.box(seven,[.47,.451,.352],0,ink);
    // Rubberized cord exit, folded grab tab and blackened D ring.
    box(22,-214,31,15,44,5.8,2.14,oxide,rubber,0,.62);
    const loop=[[18,-229,36],[26,-229,31],[31,-223,27],[32,-196,26],[28,-190,30],[18,-190,36]];
    lead(loop,1.54,steel,alloy);
    box(25,-210,31,13,25,3.5,1.43,ash,webbing,0,.671);
    box(26,-210,32.3,10,16,1.68,.66,brass,webbing,0,.671);
    finish('nqSleeve',85,550,80);
  }

  // Glove sections are separate instanced pieces. Local Y follows the
  // bone, X is the back of the hand. The extended ends overlap inside the
  // crease, so flexion never exposes a hole or a hard cylindrical cut.
  const suede=[.144,.121,.087],nap=[.082,.072,.054],duck=[.132,.136,.096],
    piping=[.201,.189,.142],hem=[.046,.045,.039],dyed=[.054,.061,.058];
  function gloveBone(key,len,distal,base){
    const a=-len/2,b=len/2;
    wrapBody(9.7,mat(0,0,0,0,0,0,1,1,.948),[
      [1,a-9.35,hem],[5.6,a-7.95,hem],[8.55,a-5,dyed],[9.65,a-2,nap],
      [10.27,a+.2],[10.46,a+2.9],[10.2,a+4.2,nap],[10.37,a+5.45],
      [10.03,b-4.3],[9.76,b-2.77,nap],[9.24,b-1.45,hem],
      [9.43,b-.55,nap],[9.19,b+1.45,distal?suede:nap],[8.42,b+3.5],
      [6.85,b+5.9,distal?suede:nap],[4,b+7.55,distal?suede:hem],[.8,b+8.18,nap]
    ],base?duck:suede,webbing,22,true,true);
    // Dorsal impact leaf and wear strip, recessed between the rolled hems.
    const span=base?23:distal?10.7:13;
    box(8.6,-.12,0,4.95,span,15.25,2.37,hem,rubber);
    box(10.37,-.12,0,2.76,span-1.67,13.14,1.34,base?dyed:olive,base?rubber:webbing);
    for(let j=-1;j<=1;j++){
      box(11.73,j*(base?4.21:2.2),.4,.85,base?2.6:1.3,9.84,.36,base?grey:nap,rubber,.17);
    }
    if(base){
      // Dyed low-profile pull tab and thread bar tacks.
      box(10.37,a+4.2,0,1.14,3.2,10.6,.52,warm,rubber);
      for(const s of [-1,1])rod([10.98,a+3.26,s*2.66],[10.98,a+5.17,s*2.66],.271,hem,thread,5);
    }
    // Double-needle channel, continuous welt and separate backstitches.
    for (const s of [-1,1]){
      lead([[1,a-2,s*9.3],[1.7,a+4,s*9.88],[1.6,b-4,s*9.41],[1,b+1,s*8.73]],.65,hem,thread);
      const count=base?7:4;
      for(let j=0;j<count;j++){
        const y=a+2+j*(len-3)/count, z=s*(9.18-.54*j/count);
        rod([3.94,y,z],[3.82,y+2.61,z],.32,piping,thread,4);
      }
    }
    // A supple pad, slightly flattened where it rolls against the serving.
    box(-8.43,-.7,.02,4.61,len*.73,12.3,2.29,distal?nap:dyed,webbing);
    if(distal)for(let i=0;i<4;i++)box(-10.74,i*2.56-4.92,0,.65,.87,9.3,.28,hem,rubber,-.17);
    finish(key);
  }
  gloveBone('nqProximal',38,false,true);
  gloveBone('nqMedial',24,false,false);
  gloveBone('nqDistal',17,true,false);
  // Elliptical, asymmetric palm sections. The wrist is narrow in the
  // radial direction. The heel thickens under the thumb, then flattens
  // into the four individual knuckles.
  function palm(left){
    const profile=left?
      [[-89,-63,91,12,12],[-72,-64,81,28,26],[-51,-53,77,36,31],
       [-41,-34,68,39,36],[-37,-21,53,36,38],[-35,-13,39.7,22,35],[-34,-10,35.2,5,24]]:
      [[53,-28,106,15,17],[52,-27,96,22,28],[49,-24,80,24,33],
       [44,-20,64,23,36],[39,-18,47,20,39],[35,-16,36,17,40],[33,-16,25,8,32]];
    // The left metacarpals form a shallow cup around the riser. Its local
    // X coordinates use the same origin as the grip.
    if(left)for(const p of profile){p[0]=p[0]*.235-1;p[1]-=19;p[3]*=.751;}
    const n=32,begin=g.n,start=g.i.length;
    function at(k,theta){
      const [x,y,z,u,v]=profile[k],cx=Math.cos(theta),sy=Math.sin(theta);
      return [x+u*cx+(left?-.17:.13)*v*sy,y+v*sy,z+sy*(left?-4:2)];
    }
    for(let k=0;k<profile.length;k++)for(let j=0;j<=n;j++){
      const a=j*TAU/n+(left?0:Math.PI),pt=at(k,a),p=at(Math.max(k-1,0),a),q=at(Math.min(profile.length-1,k+1),a);
      const d=at(k,a+.03),e=at(k,a-.03);
      const u=d.map((v,i)=>v-e[i]),v=q.map((val,i)=>val-p[i]);
      const N=norm3([v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]]);
      const skin=(left?-1:1)*Math.cos(a)<-.2;
      g._vert(null,...pt,...N,skin?nap:k<2?hem:duck,-4-j*.173/n,webbing);
      if(k&&j){
        const l=begin+(k-1)*(n+1)+j-1,r=l+1;
        g.i.push(l,r,r+n+1,l,r+n+1,l+n+1);
      }
    }
    const top=begin+(n+1)*(profile.length-1);
    for(let j=1;j<n-1;j++)g.i.push(top,top+j,top+j+1,begin,begin+j,begin+j+1);
    g._fixWinding(start);
    for(const t of [-.91,-.58,.74,1.11]){
      const pts=profile.map((_,i)=>at(i,t+(left?Math.PI:0)));
      g.tube(pts,[.6,1.1,1.3,1.3,1.15,.81,.42],t>1?piping:hem,0,thread,6);
    }
    for(let i=0;i<4;i++){
      const y=left?-12-i*19.2:-17+(1.5-i)*21.4;
      const x=left?-27:36;
      const path=left?[[x,y,i===3?25:34],[x*.86,y*.83-16,52],[-13,y*.38-49,72]]:
        [[x,y,25],[43,y*.86-5,47],[48,y*.54-13,73]];
      g.tube(path,[10.63-i*.53,12.2-i*.67,10.8],duck,0,webbing,16);
    }
    // Low segmented carpal guards and inset stitching, skewed with the hand.
    if(left){
      for(let i=0;i<3;i++){
        const y=-39-i*11,z=73+i*3.47;
        box(-12,y,z,34-i*2,14,7,3,dyed,rubber,-.31,.14,.085);
        box(-13,y-.62,z+2.72,29-i*2,8,3,1.46,i===2?olive:grey,paint,-.31,.14,.085);
      }
      lead([[-30,-39,72],[-27,-60,79],[-19,-74,83]],1.2,hem);
    }else{
      // Rollover of the index knuckle. A piece of folded leather is
      // stitched onto the web, leaving room for the thumb to oppose it.
      const edge=[[29,21,30],[35,22,39],[39,20,50],[44,16.6,65],[47,9.2,82],[48,2,91]];
      g.tube(edge,[1.3,2.3,2.65,2.66,2.11,1.04],nap,0,rubber,9);
      for(let i=0;i<edge.length-1;i++)for(let j=0;j<4;j++){
        const point=t=>edge[i].map((x,k)=>lerp(x,edge[i+1][k],(j+t)*.25)+(k===1?(i===0?1.8:i>=4?1.43:2.42):0));
        rod(point(0),point(.63),.29,i===2?warm:piping,thread,5);
      }
      for(let i=0;i<3;i++){
        const x=60+i*2.87,z=45+i*13,y=-18-i*3;
        box(x,y,z,8,49-i*2,15,3.73,hem,rubber,.17,.28,-.068);
        box(x+3.75,y,z-1.24,4,44-i*2,10,1.94,i===1?grey:dyed,paint,.17,.28,-.068);
        for(const s of [-1,1])rod([x+5.4,y+s*16,z],[x+7,y+s*16,z],1.8,steel,alloy);
      }
    }
    finish(left?'nqBowPalm':'nqDrawPalm');
  }
  palm(false);palm(true);
  // Folded neoprene at the hinge. Ridges change height around the cuff,
  // deepening toward the inside of the bend.
  for(let k=0;k<4;k++){
    const y=k*5-8.3,r=36+1.8*Math.cos(k*1.31);
    wrapBody(r,mat(0,y,0,.069*Math.sin(k),0,.07*Math.cos(3*k),1,1,.944),
      [[r-8,-4,black],[r-1,-2.3,dyed],[r+.8,-1,duck],[r,1,nap],[r-6,3,black]],
      hem,webbing,28,false);
  }
  finish('nqFlex');

  // Wound centre serving, 88 mm on each side of the nock. The nocking
  // points have a hard shoulder and the fine turns catch the grazing light.
  const wrap=[[1.56,-44],[1.56,-38.8],[1.91,-38.35,brass],[1.96,-37.8,brass],
    [1.96,-35.8,ash,.31],[1.88,-35.1,brass],[1.58,-34.7]];
  for(let j=0;j<36;j++){
    const y=-34.56+j*2.05,edge=j===27||j===33;
    wrap.push([1.514,y,edge?grey:black],[1.664,y+.56,edge?ivory:j%3?oxide:cloth],
      [1.636,y+1.56,edge?ivory:oxide]);
  }
  wrap.push([1.53,39],[1.74,39.34,brass],[1.74,41.1,brass],[1.38,42.4],[.99,44]);
  g.lathe(null,wrap,black,0,thread,14,false);
  finish('nqServing');

  // Satin carbon, translucent polymer nock with a slot for the string,
  // feather-cut elastomer vanes and indexing stripes around the foot.
  wrapBody(4.8,null,[[3,-338],[4.8,-330],[4.8,300],[5.2,305],[5.2,338],[4.85,341]],carbon,fibre,18,true,false,3);
  g.lathe(null,[[5,-339],[6.75,-335],[6.75,-330],[5.3,-329],[5.3,-323],[6,-321],[6,-318],[4.9,-316]],brass,0,alloy,16);
  for(const s of [-1,1]){
    // A narrow light pipe inside each cheek keeps a clear central slot.
    box(3.9*s,-339,0,4.7,16,10,1.9,grey,rubber);
    box(3.9*s,-346.18,0,3.1,2.26,7.21,.94,ash,ink,0,0,0,.38);
    for(const z of [-1,1])box(4.2*s,-339,4.87*z,1.8,10.54,.49,0,oxide,ink,0,0,0,.093);
  }
  for(let i=0;i<3;i++){
    const vane=mat(0,-266,0,0,TAU*i/3-.47,0);
    const colour=i===0?warm:i===1?grey:oxide;
    g.extrude(vane,[[4.3,-31],[14.7,-30],[17.6,-24],[17.8,-10],[15.2,8],[10.6,32],[5,65],[4.3,65]],1.22,colour,0,rubber);
    for(const s of [-1,1]){
      const at=(x,y)=>M4.pt(vane,x,y,s*.66,[]);
      rod(at(11,-26),at(7,41),.76,i===1?ash:black,rubber);
      rod(at(14,-24),at(11,19),.46,i===0?ivory:grey,paint);
      for(let j=0;j<3;j++)rod(at(5,-21+4.6*j),at(14,-14+4.6*j),.54,ash,ink);
    }
  }
  for(const [y,h,r,c,m] of [[-237,12,5.3,black,rubber],[-228,4,5.6,brass,alloy],[-212,21,5.15,ash,paint],
      [-199,4,5.4,black,rubber],[-192,6,5.45,steel,alloy],[278,19,5.18,grey,paint],[296,5,5.35,brass,alloy]]){
    g.lathe(mat(0,y,0),[[4.75,-h*.55],[r,-h*.43],[r,h*.43],[4.75,h*.55]],c,0,m,16,false);
  }
  for(let j=0;j<7;j++)band(-221+j*2.9,5.37,j%3===0?1.53:.75,j===0?warm:black,paint,.14);
  for(let j=0;j<5;j++)band(301+j*6,5.53,3,black,rubber,.64);
  g.lathe(null,[[5.2,-189],[5.6,-188],[5.6,-182],[5,-181]],grey,.82,ink,14,false);
  finish('nqNocked',1000,680,1000);

  // The same ferrule, split nock and indexed vanes on the flying
  // shaft. Several stations along the carbon tube let it bend under
  // load. The foot and head stay entirely ahead of the bending span.
  // A low-poly profile shares stations between the bands, ferrule
  // and carbon. No hidden cap triangles between successive finishes.
  g.lathe(null,[
    [5.9,-389,brass],[6.75,-384,brass],[6.75,-380,brass],[5.28,-379,brass],
    [5.8,-371,brass],[4.93,-368],[4.9,-348],[4.9,-299],
    [5.47,-281,black],[5.47,-275,brass],[5.47,-272,brass],[5.47,-270,ash],[5.47,-255,ash],
    [5.47,-250,black],[5.47,-242,steel],[4.9,-234],
    ...[-177,-120,-63,-6,51,108,165,222].map(y=>[4.9,y]),
    [4.9,272],[5.8,274,steel],[5.8,289,steel],[6.4,292,brass],[6.4,296,brass],
    [5.3,302,steel],[6,339,steel],[7,342,steel],[6.7,354,steel]],carbon,0,4,8);
  for(const s of [-1,1])box(3.9*s,-389,0,4.7,16,10,0,grey,4);
  for(let i=0;i<3;i++){
    const vane=mat(0,-316,0,0,TAU*i/3-.47,0);
    const colour=i===0?warm:i===1?grey:oxide;
    g.extrude(vane,[[4.3,-31],[14.7,-30],[17.6,-24],[17.8,-10],[15.2,8],[10.6,32],[5,65],[4.3,65]],1.22,colour,0,4);
  }
  g.cyl(mat(0,366,0,0,0,0,21,48,21),steel,0,4,6,0,.5,true);
  finish('nqShaft',1000,780,1000);
  // The two small windows and a finder band receive the arrow colour.
  for(const s of [-1,1])box(3.9*s,-396.32,0,3.1,2.26,7.21,0,ash,4);
  g.cyl(mat(0,-235,0,0,0,0,11.2,5.7,11.2),grey,0,4,12);
  finish('nqTail',1000,780,1000);
}
buildBowHardware();
