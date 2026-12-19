// Street-level traces of the evacuation. The benches and bins already have
// collision. These use the two shared street batches and local metre units.
function plazaBelongings(){
  const C=FERRIC;
  for(const sign of [-1,1]){
    const x=12.5*sign,z=-3.4*sign,a=-sign*Math.PI/2;
    const make=kind=>new Site(x,0,z,a,kind).at(0,.022,.408,0,-.286);
    commuterBike(make('structure'),make('close'),sign>0);
  }
  curbsideWaste(C);
}

// A road bike and a utility step-through. Tyres and frames cast shadows.
// Small hardware lives in the near batch and never adds a shadow draw.
function commuterBike(s,p,step){
  const C=FERRIC,rubber=[.022,.019,.017],paint=step?[.054,.223,.194]:[.489,.062,.019];
  const nickel=[.297,.286,.249],brake=[.096,.066,.045],half=Math.PI/2;
  const seat=[-.232,.809,0],crank=[-.103,.284,0],stem=[.302,.861,0],fork=[.377,.671,0];
  const link=(a,b,r,c=paint)=>s.wire([a,b],r,c,4,8);
  const cable=(pts,r=.003,c=C.black)=>p.wire(pts,r,c,15,5);
  link(crank,seat,.0187);link(crank,fork,step?.028:.022);
  link(fork,stem,.0228);
  if(step)s.wire([[-.143,.438,0],[.061,.441,0],[.115,.462,0],[.344,.746,0]],.0137,paint,4,8);
  else link([-.219,.752,0],[.313,.821,0],.0164);
  const stripe=(k,l,c)=>link(crank.map((v,i)=>lerp(v,fork[i],k)),crank.map((v,i)=>lerp(v,fork[i],k+l)),step?.0286:.0226,c);
  stripe(.39,.116,C.chalk);stripe(.522,.013,brake);stripe(.551,.035,C.chalk);
  stripe(.616,.012,C.dark);stripe(.649,.017,C.gold);
  const back=-.519,front=.516,r=.332;
  for(const x of [back,front]){
    const head=x===front;
    const rim=(t,u=r-.043,z=0)=>[x+Math.cos(t)*u,r+Math.sin(t)*u,z];
    s.g.ring(s.matrix(x,r,0,1,1,1,0,half),rubber,0,15,r-.022,.022,40,8);
    p.ring(x,r,0,r-.037,.008,C.zinc,4,40,half);
    p.ring(x,r,0,r-.046,.006,C.hull,4,40,half);
    p.ring(x,r,.018,r-.027,.0025,step?C.grey:C.copper,4,40,half);
    p.post(x,r,0,.023,.111,nickel,4,10,half);
    p.post(x,r,0,.012,.153,C.dark,4,8,half);
    for(const h of [-1,1]){
      p.post(x,r,h*.067,.016,.009,C.grey,4,6,half);
      p.post(x,r,h*.034,.032,.006,C.hull,4,14,half);
      if(head)s.wire([[x,r,h*.057],[.469,.386,h*.059],[.41,.598,h*.047],[.375,.68,h*.022]],.0144,paint,4,8);
      else{
        link([x,r,h*.06],[-.106,.285,h*.025],.012);
        link([x,r,h*.059],[-.211,.759,h*.017],.009);
      }
    }
    // Tangential spokes crossed in alternating groups.
    for(let i=0;i<28;i++){
      const a=TAU*i/28+.091;
      p.wire([rim(a+(i&2?1:-1)*.966,.027,i%2?.035:-.035),rim(a)],.00155,C.grey,4,4);
    }
    const phase=head?-.238:1.873;
    const [u,v]=rim(phase,.241);
    p.round(u,v,.005,.026,.073,.009,.003,C.amber,0,0,0,phase);
    p.wire([rim(.423,.268),rim(.423,.292)],.0036,brake,4,5);
    // Disc, carrier and caliper.
    p.ring(x,r,-.041,.072,.007,nickel,4,21,half);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      p.beam(rim(a,.019,-.041),rim(a+.34,.071,-.041),.009,.003,C.hull);
    }
    p.round(x+(head?-.042:.047),.395,-.051,.038,.059,.027,.006,brake,4,0,0,head?-.58:.58);
    if(step||!head){
      const points=[];
      for(let i=0;i<=26;i++)points.push(rim((.074+.967*i/26)*Math.PI,.348));
      for(const z of [-.02,.02])p.wire(points.map(([x,y])=>[x,y,z]),.0052,C.hull,4,5);
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[c,d]=points[i];
        p.quad([a,b,-.021],[a,b,.021],[c,d,.021],[c,d,-.021],C.dark,4,0,true);
      }
    }
  }
  // A chain on the outside of the stays follows both sprockets.
  p.post(back,r,.049,.041,.023,brake,4,20,half);
  p.post(crank[0],crank[1],0,.028,.162,C.grey,4,10,half);
  p.ring(-.103,.284,.073,.09,.008,C.dark,4,28,half);
  for(let j=0;j<5;j++){
    const t=j*TAU/5;
    const end=[-.103+.088*Math.sin(t),.284+.088*Math.cos(t),.073];
    p.beam([-.103,.284,.073],end,.013,.005,nickel);
    p.post(...end,.004,.016,C.grey,4,6,half);
  }
  cable([[back,.371,.071],[-.121,.381,.071],[-.063,.37,.071]],.004,brake);
  cable([[back,.295,.071],[-.431,.265,.071],[-.135,.192,.071]],.004,brake);
  for(const d of [-1,1]){
    const u=-.103+.114*d,v=.284-.104*d;
    p.beam([-.103,.284,d*.093],[u,v,d*.095],.021,.015,C.grey);
    p.post(u,v,d*.127,.008,.081,nickel,4,6,half);
    p.box(u,v,d*.153,.089,.023,.083,C.rubber,15);
    p.box(u+.045,v,d*.153,.004,.012,.059,C.amber);
  }
  link(seat,[-.26,.918,0],.013,C.grey);
  s.round(-.299,.944,0,.177,.056,.152,.024,C.black,15,0,0,-.092);
  s.round(-.174,.936,0,.143,.042,.053,.018,rubber,15);
  p.round(-.364,.903,0,.04,.03,.073,.009,C.red);
  for(const d of [-1,1])cable([[-.335,.929,d*.05],[-.319,.898,d*.024],[-.187,.912,d*.018]],.004,nickel);
  // Stem, brake cables, grips and a battery lamp on a bar clamp.
  s.wire([stem,[.268,.947,0],[.344,.992,0]],.017,C.hull,4,9);
  s.wire([[.261,1.021,-.301],[.359,.994,-.118],[.344,.992,0],[.36,.998,.136],[.241,1.041,.306]],.011,nickel,4,10);
  for(const d of [-1,1]){
    const hand=d>0?[.241,1.041,.306]:[.261,1.021,-.301];
    const collar=[.327,1.006,d*.183];
    p.wire([hand,collar],.018,step?C.oxide:rubber,15,12);
    p.wire([collar,[.362,1.008,d*.193],[.299,1.008,d*.292]],.0061,C.grey,4,7);
    p.wire([[.313,1.012,d*.2],collar],.019,C.zinc,4,10);
    if(d===1){
      cable([collar,[.436,.986,.168],[.496,.924,.1],[.473,.801,.002],[.393,.761,-.034],[.413,.601,-.058],[.477,.406,-.067]]);
    }else{
      cable([collar,[.363,.911,-.239],[.317,.82,-.136],[.223,.787,-.032],[-.209,.721,-.031],[-.479,.39,-.066]]);
    }
  }
  p.post(.329,1.023,.069,.027,.067,C.black,4,10,0,half);
  p.post(.364,1.023,.069,.02,.006,C.paper,0,10,0,half);
  p.post(.342,1.021,-.109,.036,.022,C.zinc,4,12);
  p.post(.343,1.032,-.109,.017,.008,C.hull,4,10);
  // A covered lock, looped around the top rail and the frame.
  cable([[-.284,.721,.049],[-.258,.746,.086],[-.184,.719,.082],[-.175,.697,-.053],
    [-.244,.654,-.481],[-.29,.663,-.525],[-.334,.668,-.463],[-.298,.703,.006],[-.284,.721,.049]],.012,C.black);
  p.round(-.254,.739,.078,.093,.035,.041,.006,step?C.amber:C.navy,15,.101,0,-.28);
  if(step){
    for(const d of [-1,1]){
      p.wire([[.516,.332,d*.067],[.586,.749,d*.091],[.378,.749,d*.084],[.347,.798,d*.044]],.006,C.hull,4);
      for(let i=0;i<8;i++)p.wire([[.411+.029*i,.752,d*.142],[.392+.035*i,.941,d*.174]],.0026,C.dark,4,4);
      if(d===1)for(let j=0;j<10;j++)p.wire([[.623,.752,-.142+j*.0315],[.64,.941,-.174+j*.0386]],.0023,C.dark,4,4);
    }
    for(let j=0;j<5;j++){
      const x=.408-j*.004,z=.143+j*.008,y=.754+j*.047,a=.625+j*.004;
      cable([[x,y,-z],[a,y,-z],[a,y,z],[x,y,z],[x,y,-z]],j===4?.0055:.0035,C.hull);
    }
    s.box(.514,.751,0,.218,.009,.288,C.grey,4);
    p.round(.519,.846,-.041,.155,.194,.172,.019,[.351,.218,.101],15,-.093);
    p.box(.518,.946,-.043,.141,.006,.168,C.dark,15,-.093);
    p.sag([.488,.939,-.126],[.583,.939,-.111],-.079,.0054,C.copper,15,9);
  }else{
    for(const d of [-1,1]){
      p.wire([[-.517,.33,d*.067],[-.694,.719,d*.084],[-.255,.719,d*.081],[-.219,.761,d*.013]],.007,C.hull,4);
      p.wire([[-.521,.33,d*.069],[-.44,.719,d*.084]],.005,C.hull,4);
      p.beam([-.509+.161*d,.719,-.083],[-.509+.161*d,.719,.083],.012,.012,C.hull);
    }
    s.round(-.526,.549,.161,.294,.334,.149,.035,C.navy,15,.036,0,.098);
    p.round(-.519,.664,.172,.319,.126,.162,.022,C.rubber,15,.036,0,.098);
    p.box(-.523,.513,.244,.238,.031,.014,C.chalk,0,.038,0,.098);
    p.box(-.563,.417,.233,.121,.035,.012,C.amber,0,.038,0,.098);
    for(const d of [-1,1]){
      p.box(-.505+.093*d,.601,.258,.027,.164,.012,C.black,15,.038,0,.098);
      p.round(-.51+.093*d,.56,.268,.04,.046,.019,.004,C.grey,4);
    }
  }
}

// Twist a flexible liner around its contents. The ridges tighten at the
// drawstring and the bottom flattens under load. A shared vertex normal
// follows the pleats across the seam, including on the gathered neck.
function tiedLiner(site,r,h,seed,tint){
  const C=FERRIC,n=38,g=site.g,base=g.n;
  const sections=[[.02,0],[.69,.005],[.87,.051],[.955,.171],[1,.302],[.967,.433],
    [.946,.576],[.851,.679],[.652,.763],[.358,.836],[.104,.88],[.098,.916],[.294,.981],[.318,1]];
  const evalAt=(i,j)=>{
    const [w,t]=sections[i],a=j*TAU/n,q=a+t*.62+seed;
    const flow=5*q+Math.sin(3*q+4.1*t);
    const k=(.11+t*.059)*Math.sin(9*a+seed+2*t)+.109*Math.cos(flow)+.081*Math.cos(3*a-seed);
    const span=r*w*(1+k*(.52+.46*Math.cos(5.4*t))+.079*Math.cos(3.7*flow+3*t));
    const drop=Math.sin(2*a+3*t)*.04*Math.sin(Math.PI*t);
    const flare=t>.93?.048*Math.sin(6*q):0;
    return [Math.cos(a)*span+.218*r*t*t,h*(t+drop+flare),Math.sin(a)*span*.874-.108*r*t*t];
  };
  const diff=(a,b)=>a.map((u,i)=>u-b[i]);
  for(let i=0;i<sections.length;i++)for(let j=0;j<n;j++){
    const a=evalAt(i,j),u=diff(evalAt(i,j+1),evalAt(i,j-1));
    const v=diff(evalAt(Math.min(sections.length-1,i+1),j),evalAt(Math.max(0,i-1),j));
    const normal=norm3([v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]]);
    const shade=.46+Math.min(.51,i*.113)+.146*Math.sin(j*2.74+i*.48);
    g._vert(site.root,...a,...normal,tint.map(f=>f*shade),0,15);
    if(i){
      const a=base+i*n+j,b=base+i*n+(j+1)%n;
      g.i.push(a-n,a,b,a-n,b,b-n);
    }
  }
  const tie=seed<1?C.gold:seed>2?C.red:C.oxide;
  site.ring(r*.178,h*.9,-r*.086,.124*r,.019*r,tie,15,12);
  for(const side of [-1,1])site.wire([[.17*r,.909*h,0],[(.23+side*.218)*r,.99*h,.02*r],
    [(.23+side*.163)*r,1.035*h,-.241*r],[.15*r,.934*h,-.173*r]],r*.046,tint,15,5);
  site.wire([[r*.17,h*.896,0],[r*.273,h*.873,r*.312],[r*.37,h*.79,r*.671]],.003,C.oxide,15,5);
}
function curbsideWaste(C){
  const R=mulberry(627804);
  for(const [i,[x,z,yaw]] of [[-12.7,0,1.57],[5.25,12.7,-2.75],[12.7,-6,-1.5],[0,-12.7,.42]].entries()){
    const p=new Site(x,.022,z,yaw),s=new Site(x,.021,z,yaw,'structure');
    const plastic=[.016,.022,.025];
    if(i!==2)tiedLiner(s.at(.432,0,.145,.32),.184,.396,i+.097,plastic);
    if(i===0||i===1)tiedLiner(s.at(.344,0,-.202,-1.107),.157,.322,i+1.45,[.028,.035,.044]);
    if(i===2||i===0)tiedLiner(s.at(-.409,0,.121,-.768),.135,.223,i+.326,[.207,.192,.142]);
    // A dropped paper cup with a rolled rim, printed sleeve, and separate lid.
    const dye=[C.red,C.sage,C.navy,C.amber][i];
    const cup=p.at(-.306+i*.182,.046,.469+i*.094,R()*2.85-.88,0,1.67);
    cup.lathe(0,0,0,[[.026,-.068],[.03,-.069],[.032,-.052],[.035,-.031,dye],
      [.04,.036,dye],[.043,.058],[.045,.062],[.045,.066],[.042,.066,C.tin],[.029,-.062,C.hull]],C.chalk,0,14);
    cup.post(0,-.024,0,.036,.006,C.chalk,0,14);
    cup.post(0,.024,0,.04,.003,C.gold,0,14);
    cup.post(0,-.003,.037,.012,.004,C.chalk,0,12,Math.PI/2);
    const lid=p.at(-.471+i*.148,0,.595+i*.063);
    lid.post(0,.006,0,.046,.009,C.hull,15,14);
    lid.post(0,.012,0,.039,.009,C.black,15,14);
    lid.ring(0,.013,0,.036,.006,C.dark,15,15);
    // A wet packet, ticket stubs and uneven piles of scraps concentrated at
    // the feet of the bin. The ink follows the first fold in each sheet.
    for(let j=0;j<33;j++){
      const a=(R()-.5)*3.809,d=.316+R()**2*1.088;
      const spot=p.at(d*Math.sin(a),.001+j*.000123,d*Math.cos(a),R()*TAU);
      const c=[C.hull,C.rubber,C.tin,C.oxide,C.chalk,C.copper,C.paper][j%7];
      if(j<21){
        const w=.005+R()*.019;
        spot.box(0,.003,0,w,.003,.009+R()*.032,c,j%4?16:4,0,0,.175);
        continue;
      }
      const w=.013+R()**1.6*.052,l=w*(1.01+R()*.91),fold=.004+R()**1.4*.012;
      const A=(x,z,dy=0)=>[x*w,fold*(x+1)*.768+dy,z*l];
      spot.quad(A(-1,-1),A(-1,.89),A(.3,1),A(.3,-.976),c,15,0,true);
      spot.quad(A(.3,-.976),A(.3,1),[1.04*w,.003,.87*l],[w,.002,-l],c,15,0,true);
      for(let k=-3;k<=3;k++){
        const t=k*.214,a=k===-3?C.red:C.dark,x=-.1+R()*.221;
        spot.quad(A(-.831,t,.0009),A(-.831,t+.066,.0009),A(x,t+.066,.0009),A(x,t,.0009),a);
      }
    }
  }
}
