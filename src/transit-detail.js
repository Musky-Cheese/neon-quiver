// The coach transforms come from CENTRAL. Everything stays inside an
// existing bench, jamb or overhead service channel, or flat on the floor.
function publicTransitDetail(){
  for(const coach of STREET_DETAIL.coaches)finishCoach(coach);
  detailIsland();
  detailConcourse();
}
function trainGlassPrint(ctx){
  const g=ctx;
  g.fillStyle='#233538';g.fillRect(0,0,512,512);
  g.fillStyle='#802f2a';g.fillRect(0,0,512,181);
  g.fillStyle='#fff5cd';g.beginPath();g.arc(256,89,70,0,TAU);g.fill();
  g.fillStyle='#803529';g.fillRect(241,41,30,97);g.fillRect(208,74,96,30);
  g.textAlign='center';g.fillStyle='#f4eace';
  g.font='700 48px Arial';g.fillText('EMERGENCY',256,241);
  g.font='bold 39px Arial';g.fillText('WINDOW EXIT',256,290);
  g.fillRect(41,317,430,3);
  for(let i=0;i<2;i++){
    g.font='bold 32px Arial';g.fillText(['Strike the corner','Push glass outwards'][i],256,369+i*37);
  }
  g.fillStyle='#83b2a8';g.fillRect(0,448,512,64);
  g.fillStyle='#213135';g.font='bold 27px Arial';g.fillText('SECTOR 7   /   METROPOLITAN',256,490);
}
function commuterPoster(g){
  const gradient=g.createLinearGradient(0,0,196,476);
  gradient.addColorStop(0,'#385a6d');gradient.addColorStop(.61,'#ebc997');gradient.addColorStop(1,'#a75e44');
  g.fillStyle=gradient;g.fillRect(0,0,512,512);
  g.fillStyle='#fff2c1';g.beginPath();g.arc(379,214,63,0,TAU);g.fill();
  for(let i=0;i<5;i++){
    g.beginPath();g.moveTo(-1,512);
    for(let x=-8;x<=520;x+=4){
      const y=228+33*i+Math.sin(x*.019+.8+i*2)*24+Math.sin(x*.009+i*3)*28+Math.sin(x*.047+i)*3;
      g.lineTo(x,y);
    }
    g.lineTo(520,512);g.closePath();
    g.fillStyle=['#837476','#6f6465','#485260','#243d45','#183138'][i];g.fill();
  }
  g.fillStyle='#fff3d6';g.font='bold 71px Arial';g.fillText('SAKURA',28,91);
  g.font='bold 35px Arial';g.fillText('G A R D E N S',33,141);
  g.font='bold 22px Arial';g.fillText('02    /    LAST TRAIN     23:17',33,470);
  g.beginPath();g.moveTo(386,463);g.lineTo(465,463);g.lineTo(445,445);g.lineTo(465,463);
  g.lineTo(445,481);g.lineWidth=5;g.strokeStyle='#f7eed6';g.stroke();
}
function looseTicket(root,R,serial){
  const C=FERRIC,g=root.at(0,0,0,R()*TAU);
  const card=serial%3===0?C.tin:C.chalk;
  const line=(x,z,w,d,c,h=.0014)=>g.box(x,h,z,w,.00055,d,c);
  line(0,0,.101,.067,card,0);
  line(-.007,-.024,.085,.008,C.navy);
  line(.042,0,.012,.066,serial%2?C.cyan:C.red);
  line(-.026,-.008,.032,.009,C.hull);
  line(-.005,.007,.072,.003,C.hull);
  for(let j=0;j<7;j++)line(.011+j*.0034,.02,.0018,.012,C.rubber);
}
function foldPaper(root){
  const C=FERRIC;
  const stock=[.412,.394,.33];
  const edge=[[-.152,.012],[-.127,.019],[-.021,.008],[.016,.014],[.129,.005],[.154,.034]];
  for(let j=0;j+1<edge.length;j++){
    const [a,h]=edge[j],[b,k]=edge[j+1];
    const p=root.at(a,h,0,0,0,Math.atan2(k-h,b-a));
    const w=Math.hypot(b-a,k-h);
    p.box(w*.5,0,0,w,.004,.349,stock);
    p.box(w*.5,.0028,-.143,w,.001,.041,C.navy);
    if(j===1||j===3){
      p.box(w*.5,.0028,-.099,w-.013,.001,.017,C.dark);
      if(j===1)p.box(w*.5,.0028,-.022,w-.011,.001,.103,C.hull);
      for(let r=j===1?10:0;r<20;r++){
        p.box(w*.337,.0029,r*.0116-.074,w*(r%4?.49:.36),.001,.004,C.grey);
        p.box(w*.812,.0029,r*.0116-.074,w*.204,.001,.004,C.dark);
      }
    }
  }
}
function finishCoach({x,y,z,angle,index,line,lit}){
  const C=FERRIC,p=new Site(x,y,z,angle),fine=new Site(x,y,z,angle,'counter');
  const R=mulberry(7293+317*index+53*line);
  const cab=line===3,paint=[.279,.286,.269],pewter=[.128,.14,.151];
  for(const side of [-1,1]){
    const s=p.at(0,0,0,side===1?Math.PI:0);
    const f=fine.at(0,0,0,side===1?Math.PI:0);
    // Local -Z points into the seat. Rolled edges, grab rail, luggage
    // shelf, drains and rubber gaskets follow each recessed window.
    s.post(0,2.094,-.89,.031,5.62,C.zinc,4,10,0,Math.PI/2);
    for(let j=-1;j<=1;j++){
      const u=j*1.51;
      s.box(u,.997,-1.421,1.424,.038,.133,C.hull,15);
      s.box(u,1.023,-1.426,1.426,.014,.077,C.tin,4);
      s.box(u,1.71,-1.489,1.42,.009,.012,C.black,15);
      for(const k of [-1,1]){
        s.box(u+k*.694,1.378,-1.479,.018,.711,.041,C.rubber,15);
        f.box(u+k*.571,1.024,-1.413,.073,.015,.017,C.black,15);
      }
      for(let n=0;n<8;n++)f.box(u+(n-3.5)*.174,1.922,-1.118,.138,.043,.031,C.dark,15);
    }
    s.box(0,1.91,-1.124,4.465,.028,.047,C.tin,4);
    for(const t of [-1,1]){
      for(let j=0;j<3;j++){
        const u=t*(.115+j*.727);
        s.box(u,1.963,-1.279,.034,.106,.307,C.grey,4);
      }
      const dx=t*2.275;
      for(const h of [.989,1.349,2.114]){
        f.post(dx,h,-1.027,.046,.028,C.grey,4,12);
        f.post(dx,h+.012,-1.027,.043,.008,C.zinc,4,12);
      }
      for(let j=0;j<11;j++)f.post(dx,1.038+j*.0264,-1.027,.0427,.003,[.429,.184,.038],15,9);
      f.post(dx,.139,-1.027,.039,.103,C.hull,15,10);
      // Threshold, flexible door seals and small sill vents.
      s.box(t*4.5,.02,-1.281,2.432,.018,.237,C.grey,4);
      for(let j=-2;j<=2;j++)s.box(t*4.5,.032,-1.281+.04*j,2.413,.009,.012,C.tin,4);
      for(const k of [-1,1]){
        const edge=t*4.5+k*1.312;
        s.box(edge,1.18,-1.339,.063,1.941,.041,C.zinc,4);
        f.box(edge,1.3,-1.314,.058,.293,.022,C.navy,15);
        f.post(edge,1.342,-1.289,.022,.034,C.amber,15,10,Math.PI/2,0,.42);
        f.post(edge,1.24,-1.29,.02,.034,C.red,15,10,Math.PI/2);
      }
      const u=t*2.722;
      s.box(u,.885,-1.416,.517,.499,.051,paint,4);
      for(let j=0;j<6;j++)f.box(u,.722+j*.052,-1.386,.39,.015,.013,C.hull,15);
      if(t===1)s.label(u,1.428,-1.417,.562,.647,'sakura-rail',commuterPoster,lit?.68:.297);
      else{
        s.label(u,1.481,-1.417,.315,.337,'evac-window',trainGlassPrint,.462);
        f.round(u,1.192,-1.377,.218,.067,.084,.019,C.rubber,15);
        f.post(u,1.202,-1.311,.021,.202,C.red,15,9,0,Math.PI/2);
        f.post(u-.078,1.202,-1.311,.024,.101,C.red,15,9);
        f.post(u-.078,1.245,-1.311,.012,.04,C.zinc,4,8);
      }
      // The long lenses are split into removable 1.03 m sections.
      s.box(t*1.648,2.228,-.56,.027,.023,.161,C.hull,4);
      for(let j=0;j<6;j++){
        const u=t*(.282+1.066*j);
        f.box(u,2.226,-.57,.018,.021,.18,C.grey,4);
        s.box(u,2.272,-1.221,.028,.026,.518,C.grey,4);
      }
    }
    for(let j=-1;j<=1;j++){
      const u=j*1.208;
      f.box(u,2.076,-.89,.079,.081,.075,C.hull,15);
      f.post(u,2.074,-.849,.014,.012,C.zinc,4,8,Math.PI/2);
      f.box(u,1.88,-.89,.067,.058,.041,C.rubber,15);
      f.post(u,1.89,-.865,.01,.027,C.tin,4,8,Math.PI/2);
    }
    // Individual stitched cushion panels and spring-steel edging.
    for(let i=0;i<8;i++){
      const u=(i-3.5)*.553;
      const colour=side===1&&i===7?[.347,.217,.072]:[.047,.109,.127];
      s.box(u,.303,-1.147,.504,.059,.012,C.hull,15);
      f.wire([[u-.25,.505,-1.297],[u-.25,.509,-1.127],[u-.234,.497,-1.078],
        [u-.195,.473,-1.061],[u+.198,.475,-1.061],[u+.236,.491,-1.078],[u+.252,.504,-1.125],[u+.25,.505,-1.29]],.005,colour,41,4);
      f.box(u,.612,-1.281,.489,.005,.009,pewter,41,0,.161);
      f.box(u,.819,-1.315,.502,.009,.009,pewter,41);
      if(i%2===0)for(const k of [-1,1])
        f.post(u+k*.207,.305,-1.133,.011,.012,C.tin,4,7,Math.PI/2);
    }
    // Guidance at floor level remains readable on an unpowered carriage.
    for(let j=-4;j<=4;j++){
      const u=j*1.395;
      s.box(u,.023,-.913,.144,.007,.029,lit?C.chalk:C.red,43,0,0,0,lit?.26:.422);
    }
    if(!lit){
      s.box(-3.802,2.21,-.57,.283,.017,.102,[1,.094,.032],43,0,0,0,.823);
      s.box(2.77,.186,-1.438,.198,.017,.093,C.red,43,0,0,0,.643);
    }
  }
  // The one bag already sitting on the bench has a two-way zip, leather
  // anchor tabs and a luggage label with individual barcode strokes.
  if(index===1){
    const b=fine.at(-1.117,.618,1.234,Math.PI);
    for(const k of [-1,1]){
      const a=k*.131;
      b.box(a,.026,.131,.029,.129,.012,C.oxide,15);
      b.post(a,-.013,.141,.007,.013,C.tin,4,7,Math.PI/2);
      b.ring(a,.091,.128,.021,.003,C.gold,4,9);
    }
    b.wire([[-.132,.113,.127],[-.078,.203,.134],[0,.234,.128],[.071,.21,.128],[.132,.114,.127]],.012,C.dark,15,6);
    b.box(0,-.019,.139,.19,.108,.014,C.dark,15);
    b.box(0,.02,.15,.166,.009,.009,C.tin,4);
    b.box(-.062,.003,.155,.012,.046,.009,C.gold,4,0,0,-.14);
    b.box(.105,.04,.154,.06,.093,.005,C.paper,15,0,0,.18);
    for(let j=0;j<8;j++)b.box(.092+j*.004,.02,.158,.002,.017,.003,C.hull,15);
  }
  if(index===1||line===2)foldPaper(fine.at(.546,.507,-1.21,.212));
  if(index===0||cab){
    const can=fine.at(-1.32,.067,.796,.914,Math.PI/2);
    can.post(0,0,0,.049,.167,C.zinc,4,12);
    can.post(0,0,0,.05,.108,C.red,11,12);
    can.post(0,.082,0,.044,.021,C.hull,4,12);
    can.post(0,-.08,0,.044,.019,C.tin,4,12);
  }
  for(let j=0;j<4;j++)looseTicket(fine.at((R()-.5)*9,.0175+.001*j,(R()-.5)*1.622),R,j);
}

function detailIsland(){
  const C=FERRIC,steel=[.116,.132,.132];
  // Spanning I-sections, pinned gussets, suspended power trays and two
  // insulated services. The roof used to stop at the painted columns.
  const h=new Site(-113,0,-93,0,'structure'),p=new Site(-113,0,-93);
  for(const s of [-1,1]){
    const x=s*4;
    h.box(x+.38*s,4.817,0,.201,.316,22.91,steel,4);
    h.box(x+.38*s,4.664,0,.384,.032,22.88,C.grey,4);
    for(let i=0;i<2;i++){
      const u=x+s*(.924+i*.212);
      h.post(u,4.59,0,i?.052:.095,22.83,i?C.hull:C.grey,4,8,Math.PI/2);
      for(let z=-10;z<=10;z+=4){
        p.post(u,4.59,z,.12-i*.047,.062,i?C.zinc:C.hull,4,8,Math.PI/2);
        p.box(u,4.77,z,.041,.458,.058,C.tin,4);
      }
    }
    for(let j=0;j<3;j++){
      const b=p.at(x,0,(j-1)*8);
      for(const t of [-1,1]){
        for(const y of [.603,1.063,3.023,4.42])b.box(0,y,.257*t,.524,.035,.018,C.hull,4);
        b.box(0,1.727,t*.255,.474,.176,.019,s>0?C.navy:C.oxide,11);
        b.box(0,1.658,t*.267,.411,.022,.012,C.chalk,4);
        b.box(.261*t,1.73,0,.028,.14,.511,C.navy,4);
        b.box(.257*t,.848,0,.018,.067,.493,C.gold,11);
        b.box(-.189*t,.469,0,.232,.063,.603,C.hull,4);
        for(const v of [-1,1])b.post(.266*t,.503,.267*v,.021,.03,C.tin,4,6);
        b.beam([0,3.86,.175*t],[0,4.899,1.47*t],.113,.104,steel);
        b.box(0,4.99,1.47*t,.27,.048,.317,C.grey,4);
        b.box(0,4.363,.373*t,.146,.133,.099,C.oxide,4);
      }
      // Emergency intercom with a coiled cord and a grille.
      const phone=b.at(0,0,0,s>0?Math.PI/2:-Math.PI/2);
      phone.box(0,1.971,.289,.267,.334,.102,C.hull,4);
      phone.box(0,1.971,.346,.232,.299,.013,C.red,11);
      phone.box(-.046,1.971,.361,.081,.231,.02,C.grey,4);
      phone.post(.061,1.907,.364,.031,.03,C.chalk,15,9,Math.PI/2,0,.41);
      phone.post(.061,1.907,.384,.024,.018,C.red,15,9,Math.PI/2,0,.55);
      for(let i=0;i<5;i++)phone.box(.051,1.995+i*.014,.356,.079,.005,.01,C.black);
      phone.post(-.05,1.967,.39,.021,.164,C.black,15,7);
      for(const y of [1.88,2.052])phone.post(-.05,y,.389,.039,.052,C.rubber,15,9,Math.PI/2);
      phone.wire([[-.06,1.881,.393],[-.081,1.72,.353],[-.035,1.616,.33],[.062,1.599,.326],[.08,1.826,.329]],.006,C.dark,15,4);
    }
    for(let tz=-9;tz<=9;tz+=3){
      p.box(x,4.987,tz,.188,.021,1.416,C.hull,4);
      for(const dz of [-.668,.668])p.box(x,4.95,tz+dz,.184,.093,.062,C.tin,4);
    }
    h.box(7.699*s,4.846,0,.259,.276,22.957,steel,4);
    h.box(7.699*s,4.689,0,.404,.041,22.957,C.grey,4);
    p.sag([x,4.612,-8],[x+.39,4.687,0],.439,.019,C.rubber,15,14,.142);
    p.sag([x+.37,4.687,0],[x,4.611,8],.293,.012,C.dark,15,14,-.074);
  }
  for(const z of [-8,0,8]){
    h.box(0,4.848,z,16.451,.263,.09,steel,4);
    h.box(0,4.707,z,16.451,.032,.281,C.hull,4);
    p.box(0,4.952,z,16.451,.047,.274,C.grey,4);
    for(const k of [-1,1]){
      const x=4*k;
      p.box(x,4.651,z,.746,.104,.732,C.hull,4);
      p.box(x,4.617,z,.698,.028,.673,C.zinc,4);
      for(const a of [-.293,.293])for(const b of [-.283,.283])
        p.post(x+a,4.594,z+b,.041,.06,C.grey,4,6);
    }
  }
  // Warning pads and push-out safety edges follow each real step.
  for(const x of [-119.8,-106.2]){
    for(let j=0;j<6;j++){
      const g=new Site(x,0,-123+j*10,0,'structure');
      g.box(0,.454,0,.417,.013,9.913,[.366,.264,.094],44);
      g.box((x<-113?1:-1)*.3,.445,0,.046,.009,9.92,C.chalk,11);
    }
  }
  const R=mulberry(44971);
  for(const [x,z] of [[-117,-92],[-109,-100],[-110,-83],[-112,-103]]){
    const g=new Site(x,.444,z,0,'counter');
    for(let i=0;i<6;i++)looseTicket(g.at(2.65*R()-1.3,.0012*i,1.72*R()),R,i);
  }
  foldPaper(new Site(-108.4,.444,-93.405,-.621,'counter'));
}
function detailConcourse(){
  const C=FERRIC,R=mulberry(72186);
  for(const [y,b] of [[-147.054,1],[-150.446,-1],[-162.054,1],[-165.446,-1]]){
    for(let i=-3;i<=3;i++){
      const p=new Site(i*10.5,0,y+b*.501,0,'structure');
      p.box(0,.46,0,10.376,.008,.347,[.543,.304,.056],44);
    }
    for(let j=-2;j<=2;j++){
      const x=j*12+(b<0?.73:-1.61);
      const p=new Site(x,.44,y+b*1.764,0,'counter');
      if(j===1&&b===1)foldPaper(p.at(.593,.006,.176,.415));
      for(let i=0;i<3;i++)looseTicket(p.at(2.59*R()-1.4,.005+i*.0011,R()*b),R,i);
      for(const s of [-1,1])p.box(.126*s,.008,-b*.487,.075,.009,.348,C.chalk,11,-s*b*.568);
    }
  }
}
