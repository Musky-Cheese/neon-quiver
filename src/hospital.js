// Clinical buildings use the actual admission desks, curtain runs and
// instrument anchors. No new navigation obstacles or pickups.
function detailNexus(){
  const S=STREET_DETAIL;
  for(const [i,args] of S.curtains.entries())drawDivider(...args,i);
  for(const [i,args] of S.beds.entries())bedside(...args,i);
  for(const [i,args] of S.desks.entries())deskKit(i,...args);
  admissionsHall();
  wardServices();
}
function drawDivider(x,y,z,id){
  const C=FERRIC,p=new Site(x,y,z,0,'structure'),f=new Site(x,y,z);
  const dye=id%3===1?[.114,.272,.294]:[.068,.218,.226];
  // The head tape is gathered on ten hooks. The folds soften below the
  // rollers. Vary tension slightly so the bottom hem doesn't form a comb.
  const row=[0,.033,.081,.126,.177,.242,.633,.838,.943,.984,1];
  const panel=[C.tin,dye,[.285,.43,.443],dye,[.044,.121,.123],dye,dye,dye,[.057,.163,.161],C.grey];
  const sample=(u,v)=>{
    const s=u*TAU*9,arc=v*v;
    const h=.028*Math.cos(s*.13+id)+.019*Math.sin(s*.32);
    const dx=Math.sin(s+.148*Math.sin(u*TAU*2+id)*v)*(.047+.018*v);
    return [dx+.037*Math.sin(11*u+id)*arc,3.541-2.544*v-h*arc,.418+1.495*u+v*.035*Math.sin(8*u+id)];
  };
  for(let i=0;i<54;i++){
    const u=i/54,u1=(i+1)/54;
    for(let j=0;j<row.length-1;j++){
      const a=sample(u,row[j]),b=sample(u1,row[j]),c=sample(u1,row[j+1]),d=sample(u,row[j+1]);
      const shade=.827+.123*Math.cos(i*Math.PI/3+.6)+.046*Math.sin(i*4.1);
      p.quad(a,b,c,d,panel[j].map(q=>q*shade),41,0,true);
    }
  }
  for(let i=0;i<=9;i++){
    const z0=.418+1.495*i/9;
    f.box(0,3.644,z0,.057,.069,.054,C.hull,4);
    f.box(0,3.597,z0,.011,.097,.011,C.tin,4);
    f.ring(0,3.536,z0,.034,.006,C.zinc,4,9,0,Math.PI/2);
  }
}
function bedside(x,y,z,flipped,id){
  const C=FERRIC,b=new Site(x,y,z,0,'counter');
  // Bag seam, fill marking, drip chamber, roller clamp and slack line.
  const pole=b.at(.69,1.953,.61);
  pole.ring(0,.163,0,.031,.004,C.tin,4,10);
  pole.box(0,.122,0,.155,.019,.085,C.tin,15);
  pole.box(-.037,-.132,0,.041,.052,.032,C.tin,15);
  pole.post(-.033,-.182,0,.013,.08,C.zinc,4,8);
  pole.post(-.033,-.209,0,.014,.037,C.sage,15,8);
  for(const side of [-1,1]){
    pole.box(.031,.041,side*.04,.024,.075,.005,C.paper);
    for(let i=0;i<7;i++)pole.box(-.037,.019+.009*i,side*.041,i%3===0?.022:.012,.002,.005,C.grey);
    pole.box(.002,-.10,side*.04,.063,.008,.005,C.navy);
  }
  b.wire([[.659,1.742,.61],[.673,1.534,.601],[.648,1.113,.49],[.616,.862,.383],
    [.552,.833,.281],[.466,1,.158],[.377,1.054,.143]],.004,C.tin,15,5);
  b.box(.655,1.282,.532,.032,.056,.03,id%2?C.navy:C.copper,15,.24,.251);
  // The original monitor's two thin cables end in actual clips and
  // sockets. The stay physically connects the display to its pole.
  const m=b.at(-1.01,0,.67);
  m.box(.044,1.388,.054,.139,.394,.104,C.grey,4);
  for(const h of [.322,1.138,1.416]){
    m.post(0,h,0,.042,.036,C.hull,15,8);
    m.post(0,h+.025,0,.033,.018,C.zinc,4,8);
  }
  m.post(0,.038,0,.173,.048,C.grey,4,10);
  for(let i=-1;i<=1;i++){
    const c=[C.tin,C.navy,C.sage][i+1],u=.066*i;
    m.post(u,1.564,.132,.016,.039,c,4,7,Math.PI/2);
    m.wire([[u,1.564,.147],[u,1.488,.208],[.042+u,1.141,.193],[.136+u,.825,.157],
      [.293+u,.712,.021],[.47+u,.789,-.215],[.569,.935+u,-.373]],.0058,c,15,5);
  }
  if(!flipped){
    for(let j=0;j<3;j++){
      m.box(-.158+j*.079,1.581,-.117,.05,.012,.007,j===1?C.amber:C.cyan,43,0,0,0,.68);
    }
    m.box(.154,1.791,-.119,.091,.028,.007,C.cyan,43,0,0,0,.31);
  }
  for(const k of [-1,1])for(const t of [-.257,.582]){
    b.post(.46*k,1.161,t,.035,.047,C.grey,4,9,0,Math.PI/2);
    b.post(.477*k,1.162,t,.016,.029,C.tin,4,6,0,Math.PI/2);
  }
  // A chart is clipped to selected bed rails, below elbow height.
  if(id%3===0){
    const clip=b.at(-.512,1.015,.118,-Math.PI/2,-.114);
    clip.box(0,0,0,.228,.301,.012,C.oxide,15);
    clip.box(0,.004,.008,.208,.268,.007,C.paper);
    clip.box(0,.129,.018,.104,.045,.009,C.tin,4);
    clip.box(0,.074,.013,.161,.024,.003,C.green);
    for(let j=0;j<9;j++)clip.box(-.018,.04-.016*j,.013,.118+.025*Math.sin(j),.004,.003,C.grey);
    clip.wire([[0,.111,.017],[0,.144,0],[0,.164,-.03],[0,.149,-.055],[0,.111,-.063]],.006,C.tin,4,6);
  }
}
function deskKit(id,x,y,z,w,entry=0){
  const C=FERRIC,p=new Site(x,y+.952,z,Math.PI),fine=new Site(x,y+.952,z,Math.PI,'counter');
  const shell=[.347,.383,.371];
  // A working thermal label printer and the roll visible through the slot.
  // At admissions, mirror the small equipment around the shared work
  // area. Site faces north, so a positive local offset points west.
  const u=entry?-1.135*entry:.881;
  const printer=fine.at(u,0,-.096,.237);
  printer.round(0,.091,0,.237,.173,.201,.029,shell,15);
  printer.round(0,.149,.012,.239,.062,.194,.019,C.hull,15);
  printer.box(0,.124,.116,.187,.021,.014,C.rubber,15);
  printer.box(.052,.052,.105,.054,.028,.009,C.dark,15);
  printer.post(.056,.052,.111,.007,.006,C.cyan,43,7,Math.PI/2,0,.945);
  printer.quad([-.074,.127,.111],[.075,.127,.111],[.075,.123,.228],[-.073,.124,.228],C.paper,0,0,true);
  printer.quad([-.073,.124,.228],[.075,.123,.228],[.074,.072,.278],[-.073,.066,.278],C.chalk,0,0,true);
  for(let i=0;i<12;i++)printer.box(-.053+.007*i,.126,.194,i%3?.003:.005,.002,.034,C.hull);
  // In/out trays and a retractable pen at each station.
  for(let i=0;i<3;i++){
    const t=p.at(entry?-2.512*entry:1.637,.018+i*.061,-.082,.057);
    t.box(0,0,0,.301,.014,.339,C.navy,15);
    for(const d of [-1,1])t.box(.149*d,.03,0,.008,.069,.338,C.navy,15);
    t.box(0,.031,-.162,.294,.071,.018,C.navy,15);
    t.box(0,.021,.007,.25,.028,.304,i===1?C.tin:C.chalk,0,i*.061);
  }
  const pen=fine.at(entry?-2.153*entry:-.581,0,entry?.308:.246,.38);
  pen.post(0,.011,0,.047,.018,C.hull,15,10);
  pen.post(0,.054,0,.013,.097,C.hull,15,8,0,-.142);
  pen.post(.012,.14,0,.007,.124,C.tin,4,7,0,-.112);
  pen.wire([[.018,.199,0],[.036,.2,.04],[.04,.117,.067],[.04,.028,.081],[.029,.016,.025]],.0027,C.black,15,4);
  // Disinfectant pump with a moulded shoulder and offset spout.
  const soap=fine.at(entry?-.921*entry:-1.42,0,.251,-.361);
  soap.lathe(0,0,0,[[.039,0],[.049,.014],[.049,.127],[.04,.151],[.022,.167],[.016,.168]],C.tin,15,12);
  soap.post(0,.074,0,.05,.07,[.073,.214,.206],15,12);
  soap.post(0,.187,0,.018,.041,C.paper,15,9);
  soap.post(0,.221,0,.007,.037,C.zinc,4,9);
  soap.box(.018,.24,0,.072,.017,.032,C.paper,15,0,0,-.139);
  soap.box(0,.082,.05,.017,.044,.005,C.paper);
  soap.box(0,.082,.05,.044,.017,.005,C.paper);
  if(id%2===1)foldPaper(fine.at(entry?-1.535*entry:-1.756,.004,entry?-.227:-.071,-.311));
  // Under-counter channel and modular power strip on the staff side.
  p.box(0,-.324,-.466,w-.113,.079,.066,C.grey,4);
  for(const u of [-1.024,.567]){
    p.box(u,-.325,-.499,.326,.087,.015,C.tin,15);
    for(let j=-1;j<=1;j++)fine.post(u+.09*j,-.329,-.513,.026,.019,C.dark,15,8,Math.PI/2);
  }
  fine.wire([[u+.03,.067,-.154],[u+.029,.034,-.331],[u+.009,.017,-.501],[u-.065,-.247,-.545],
    [u-.18,-.405,-.554],[.613,-.404,-.546],[.57,-.326,-.518]],.007,C.rubber,15,5);
}

function nexusDirectory(g){
  g.fillStyle='#102b32';g.fillRect(0,0,512,512);
  g.fillStyle='#7bd6cc';g.fillRect(25,26,462,5);
  g.font='bold 52px Arial';g.fillText('NEXUS',27,93);
  g.font='22px Arial';g.fillStyle='#aecfd0';g.fillText('Visitor directory',29,129);
  const items=[['03','Research','Restricted access'],['02','Patient wards','Rooms 11 – 18'],['01','Admissions','Triage and imaging']];
  for(const [j,[n,a,b]] of items.entries()){
    const y=226+j*103;
    g.fillStyle=j===0?'#ef9975':j===2?'#83d8c6':'#acc1c5';
    g.font='bold 54px Arial';g.fillText(n,27,y);
    g.fillStyle='#e6f2ef';g.font='bold 35px Arial';g.fillText(a,116,y-9);
    g.fillStyle='#a4bdc1';g.font='26px Arial';g.fillText(b,116,y+25);
    g.fillRect(28,y-66,455,1);
  }
  g.fillStyle='#89c6c3';g.fillRect(0,483,512,29);
}
function queueDisplay(g){
  g.fillStyle='#092125';g.fillRect(0,0,512,512);
  g.fillStyle='#beded9';g.font='bold 32px Arial';g.fillText('NEXUS  /  ARRIVALS',23,54);
  g.font='32px monospace';g.fillText('23:17',386,54);
  g.fillStyle='#4b8886';g.fillRect(22,75,469,3);
  g.font='28px Arial';g.fillStyle='#abcfca';g.fillText('Last called',24,127);g.fillText('Station',341,127);
  for(const [i,num] of ['A 079','A 078','B 061'].entries()){
    g.font='bold 64px monospace';g.fillStyle=i===0?'#94f8db':'#839e9d';
    g.fillText(num,23,216+82*i);g.fillText(['02','01','02'][i],348,216+82*i);
  }
  g.fillStyle='#aa4c35';g.fillRect(0,422,512,90);
  g.fillStyle='#ffe6cc';g.font='bold 35px Arial';g.fillText('CHECK-IN SUSPENDED',46,479,421);
}
function admissionsHall(){
  const C=FERRIC,pi=Math.PI,oxide=[.145,.131,.103],sea=[.043,.226,.213],white=[.683,.822,.794];
  const p=new Site(-104,0,104,pi,'structure'),f=new Site(-104,0,104,pi);
  // Hang the double-sided sign from the atrium, clear of the counter.
  const head=p.at(0,2.5,0),trim=f.at(0,2.5,0);
  head.box(0,1.077,.558,4.03,.266,.263,C.hull,4);
  head.box(0,.944,.553,3.878,.017,.133,white,43,0,0,0,.813);
  head.box(0,1.196,.717,4.055,.04,.087,white,43,0,0,0,.612);
  head.box(0,2.125,.779,3.721,.074,.188,C.grey,4);
  head.box(0,2.092,.861,3.643,.038,.063,white,43,0,0,0,.698);
  for(const k of [-1,1]){
    const u=k*1.822;
    head.post(u,1.536,.417,.048,1.023,C.zinc,4,10);
    head.box(u,1.761,.582,.067,.783,.393,C.grey,4);
    head.box(u,1.68,.779,.063,.804,.116,C.hull,4);
    trim.box(u,1.513,.849,.032,.39,.01,C.zinc,4);
    trim.box(u,1.7,.366,.159,.768,.103,C.hull,4);
    for(const y of [1.399,1.88])trim.post(u,y,.857,.015,.027,C.tin,4,6,pi/2);
    for(let i=0;i<14;i++){
      const t=2.021+i*.284;
      f.box(k*t,.399,.488,.045,.646,.026,sea,4);
    }
    // The suspended queue screens occupy the cable chase at the ends
    // of the counter. Their time agrees with the railway clock.
    const x=4.927*k;
    p.post(x,2.09,-.027,.048,2.266,C.grey,4,10);
    p.box(x,2.719,.029,1.047,1.083,.145,C.hull,4);
    p.box(x,2.721,-.049,1.013,1.054,.028,C.dark,4);
    p.label(x,2.727,.111,.98,1.009,'arrival-clock',queueDisplay,1.13);
    p.label(x,2.727,-.078,.948,.988,'care-level',nexusDirectory,.811,pi);
    f.box(x,2.187,.11,.618,.017,.009,C.tin,4);
    f.wire([[x+.173*k,2.29,-.061],[x+.073*k,2.092,-.179],[x,2.04,-.133],
      [x,1.658,-.089],[x,1.033,-.097],[x+.18*k,.965,-.094]],.013,C.dark,15,5);
    p.box(k*3.4,.799,.506,4.973,.034,.026,[.29,.887,.798],43,0,0,0,.64);
    p.light(x,2.169,.33,3.45,[.172,.61,.535],null,.309);
  }
  // Staff-side cable cover, vents and fasteners replace the empty back.
  for(let i=-4;i<=4;i++){
    trim.box(i*.384,1.675,.706,.344,.687,.033,C.navy,4);
    for(const y of [1.394,1.924])trim.box(i*.384,y,.686,.311,.036,.015,C.hull,15);
  }
  trim.box(0,1.68,.638,.94,.762,.046,C.hull,4);
  trim.label(0,1.68,.605,.842,.691,'care-level',nexusDirectory,.627,pi);
  // Flush entrance mat, guides and passenger sensors. All uprights are
  // on the existing mullions, outside the six-metre opening.
  const door=new Site(-104,0,91,pi,'structure'),lobby=new Site(-104,0,91,pi);
  door.box(0,.036,-1.486,5.718,.011,2.611,C.black,15);
  for(let j=0;j<35;j++){
    const c=j%7===0?C.grey:C.hull;
    lobby.box(0,.042,-.233-j*.0731,5.634,.004,.042,c,j%7?15:4);
  }
  for(const s of [-1,1]){
    door.box(3.038*s,1.524,0,.118,3.017,.369,C.grey,4);
    door.box(2.985*s,1.391,.194,.048,2.745,.047,C.hull,15);
    for(const y of [.258,1.687]){
      lobby.box(2.985*s,y,.207,.054,.091,.047,C.dark,15);
      lobby.post(2.985*s,y,.241,.016,.016,C.red,43,8,pi/2,0,.81);
    }
    // Inlaid bands are level with the entrance terrazzo.
    door.box(2.124*s,.035,-6.417,.156,.008,7.168,sea,11);
    door.box(2.246*s,.036,-6.42,.041,.008,7.169,C.chalk,11);
    door.box(3.507*s,.035,-9.927,2.763,.007,.15,sea,11);
    for(const sign of [-1,1])door.box(4.862*s,.036,-9.928+.125*sign,.487,.008,.143,sea,11,-s*sign*.639);
    // Incident information and hinged covers for the weak-current riser.
    for(const [x,y] of [[8.665,0],[8.665,4.2],[8.665,8.4]]){
      const directory=new Site(-104+s*x,y,93.677,-s*pi/2,'close');
      for(const h of [1.352,2.335])directory.box(0,h,-.18,1.067,.115,.109,C.grey,4);
      directory.box(0,1.812,-.092,1.232,1.431,.097,C.hull,4);
      directory.label(0,1.814,-.029,1.171,1.366,'care-level',nexusDirectory,.86);
      directory.box(0,2.594,-.088,1.251,.048,.177,C.grey,4);
      directory.box(0,2.568,-.047,1.181,.018,.066,white,43,0,0,0,.704);
      directory.box(0,.617,-.11,1.113,.557,.057,C.grey,4);
      for(let j=0;j<6;j++)directory.box(.011,.45+j*.041,-.079,.868,.012,.012,C.hull,15);
    }
  }
  door.box(0,3.482,0,6.034,1.031,.258,C.navy,4);
  door.box(0,2.928,0,6.181,.241,.458,C.tin,4);
  door.box(0,2.789,.035,5.981,.041,.166,C.grey,4);
  door.box(0,2.768,.073,5.721,.021,.071,white,43,0,0,0,.814);
  for(const s of [-1,1]){
    lobby.box(0,2.897,s*.243,.356,.126,.051,C.black,15);
    lobby.post(0,2.844,s*.263,.057,.053,C.hull,4,10);
  }
  // Long transfer tracks, anchors and recessed amber channel lights above
  // the drop-off bay. No post stands in the crossing.
  const curb=new Site(-104,0,81,pi,'structure');
  for(const sx of [-1,1]){
    const x=sx*11;
    curb.post(x,.14,0,.361,.29,C.hull,4,16);
    curb.post(x,.306,0,.313,.057,C.zinc,4,16);
    for(const h of [1.348,1.533,3.189])curb.post(x,h,0,.246,.049,C.grey,4,16);
    for(const k of [-1,1]){
      const u=k*6.86;
      curb.box(u,5.107,sx*.223,13.476,.254,.094,C.hull,4);
      curb.box(u,4.959,sx*.223,13.476,.058,.223,oxide,4);
      curb.box(u,4.926,sx*.223,13.206,.025,.067,[.917,.466,.148],43,0,0,0,.85);
    }
    for(const z of [2.84,7,9.72]){
      curb.box(x,5.049,-z,.371,.068,1.73,C.grey,4);
      curb.box(x,5.005,-z,.257,.048,1.54,white,43,0,0,0,.847);
    }
  }
}

function wardServices(){
  const C=FERRIC,pi=Math.PI,ceramic=[.458,.496,.476],jade=[.046,.204,.189];
  for(const side of [-1,1]){
    const x=-104+side*9;
    for(const y of [0,4.2,8.4]){
      // Recessed service panels sit on the long uninterrupted partitions.
      for(const z of [105.5,121.31,131.713]){
        const p=new Site(x,y,z,-side*pi/2);
        p.box(0,1.977,.158,.651,1.316,.084,C.hull,4);
        p.box(0,1.989,.207,.594,1.21,.021,[.206,.216,.211],4);
        p.box(.024,2.04,.231,.445,.922,.023,C.red,11);
        p.box(.024,2.01,.248,.364,.726,.024,C.dark,15);
        p.box(-.222,1.977,.234,.042,.205,.064,C.tin,4);
        for(let i=0;i<3;i++)p.box(.294,1.514+i*.48,.214,.03,.108,.032,C.zinc,4);
        const tank=p.at(.037,1.69,.301);
        tank.lathe(0,0,0,[[.071,0],[.083,.017],[.083,.364],[.078,.389],[.049,.414],[.022,.417]],C.red,11,10);
        tank.post(0,.252,0,.084,.154,ceramic,15,10);
        tank.post(0,.436,0,.024,.046,C.tin,4,8);
        tank.box(.048,.484,0,.133,.019,.027,C.red,11,0,0,.165);
        tank.box(.047,.451,0,.12,.016,.027,C.rubber,15);
        tank.wire([[-.012,.43,0],[-.057,.455,0],[-.108,.438,.014],[-.117,.377,.03],
          [-.11,.21,.04],[-.101,.116,.012]],.011,C.black,15,6);
        tank.box(.017,.254,.085,.084,.017,.009,C.red);
        for(let i=-1;i<=1;i++)tank.box(0,.189+i*.014,.085,.078,.003,.008,C.black);
        for(let i=0;i<3;i++)p.box(.016,1.451+i*.024,.218,.357,.012,.011,C.hull,4);
        // Isolation switches and conduit.
        const u=.498;
        p.box(u,1.975,.157,.207,.317,.092,C.tin,4);
        p.box(u,2.036,.21,.161,.161,.027,C.hull,15);
        p.post(u,2.042,.232,.051,.054,C.red,15,10,pi/2);
        p.post(u,1.905,.215,.02,.032,C.amber,43,8,pi/2,0,.471);
        p.post(u,3.05,.166,.019,1.84,C.grey,4,7);
        for(let j=0;j<3;j++)p.box(u,2.411+j*.636,.16,.084,.021,.064,C.zinc,4);
      }
      // Each run is under an intact ceiling slab, clear of the atrium.
      for(const z of [95,114,128,139]){
        const p=new Site(x-side*3.44,y+3.974,z);
        p.box(0,0,0,.697,.024,.691,C.grey,4);
        for(let j=0;j<4;j++){
          const w=.616-j*.134;
          p.box(0,-.021-j*.017,0,w,.031,w,ceramic,4);
          p.box(0,-.042-j*.017,0,w-.074,.014,w-.074,C.hull,15);
        }
        p.post(.839*side,-.01,.438,.11,.037,ceramic,15,9);
        p.post(.839*side,-.039,.438,.078,.028,C.tin,15,9);
        p.post(.839*side,-.059,.438,.021,.017,C.red,43,8,0,0,.265);
      }
    }
    for(const z of [95.3,97]){
      const p=new Site(-104+side*13,0,z,0,'counter');
      for(let i=-2;i<=2;i++){
        const seat=p.at(i*.77-.005,0,0);
        seat.round(0,.501,-.02,.648,.067,.543,.031,[.047,.177,.157],41);
        seat.round(0,.739,.26,.621,.449,.074,.03,[.069,.166,.149],41,0,.15);
        seat.box(-.35,.675,0,.053,.031,.386,C.rubber,15);
        seat.post(-.35,.625,-.165,.016,.053,C.zinc,4,8,0,pi/2);
        for(const s of [-1,1])seat.box(.272*s,.395,.012,.056,.071,.434,C.grey,4);
      }
      if(z===95.3&&side<0){
        const coat=p.at(-.75,.539,.091,.132);
        coat.round(0,.069,0,.466,.131,.286,.058,[.104,.069,.042],41);
        coat.round(.032,.155,0,.422,.091,.26,.042,[.136,.092,.065],41);
        coat.wire([[.142,.144,0],[.198,.182,-.096],[.211,.198,-.237],[.161,.124,-.321],
          [.127,.039,-.401],[.126,-.077,-.438],[.138,-.161,-.454]],.061,[.129,.084,.052],41,9);
        coat.box(.141,-.131,-.492,.075,.053,.031,C.oxide,15,0,0,.165);
      }else if(z===97)foldPaper(p.at(side*.759,.536,-.06,-side*.198));
    }
  }
}
