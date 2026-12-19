// ARC Fuel. Keep the two islands, the road and the shop threshold intact.
// Heavy structural parts cast shadows, the service fittings stream in close.
function forecourtDetail(){
  const s=new Site(16,0,95,0,'structure'),p=new Site(16,0,95),C=FERRIC,R=mulberry(7041);
  s.cover(0,4.923,0,11.10,7.10);
  fuelGutters(s,p);
  const teal=[.024,.187,.153];
  for(const u of [-1,1]){
    const f=s.at(0,4.59,u*3.535,u===1?0:Math.PI);
    f.box(0,.311,0,11.135,.079,.067,C.tin,4);
    for(let j=-5;j<=5;j++){
      if(Math.abs(j)<2&&u<0)continue;
      f.box(j*1.042,0,-.021,.013,.329,.023,teal,4);
      for(const h of [-.118,.124])f.post(j*1.042+.047,h,-.014,.013,.023,C.zinc,4,6,Math.PI/2);
    }
    for(const v of [-1,1]){
      const x=u*4.5,z=v*2.8;
      const leg=p.at(x,0,z,v===1?0:Math.PI);
      // Galvanized foot and a gusset on each face of the column.
      leg.box(0,.081,0,.518,.065,.513,C.grey,4);
      leg.box(0,.178,0,.438,.153,.427,C.hull,4);
      leg.box(0,.897,0,.41,.036,.407,C.grey,4);
      leg.box(0,3.87,0,.401,.127,.398,C.zinc,4);
      for(const i of [-1,1])for(const j of [-1,1]){
        leg.post(i*.216,.127,j*.212,.024,.052,C.zinc,4,6);
        leg.box(i*.169,2.387,j*.169,.024,2.799,.024,teal,4);
      }
      leg.box(0,1.478,.185,.302,.372,.029,C.grey,4);
      leg.label(0,1.478,.202,.279,.351,'fuel-shutoff',fuelPlacard,.395);
      leg.box(0,1.155,.193,.124,.146,.051,C.gold,11);
      leg.post(0,1.156,.236,.039,.049,C.red,11,12,Math.PI/2);
      for(let i=0;i<4;i++){
        const q=leg.at(0,4.19,0,i*Math.PI/2);
        q.beam([0,-.576,.152],[0,-.036,.738],.088,.112,C.grey);
        q.box(0,-.026,.464,.162,.049,.754,C.tin,4);
        q.post(.001,-.491,.245,.029,.084,C.zinc,4,6,Math.PI/2);
      }
      const rear=leg.at(0,0,0,Math.PI);
      rear.post(-.091,2.648,.204,.021,2.83,C.grey,4,6);
      for(const h of [1.549,2.36,3.24])rear.box(-.092,h,.217,.098,.024,.045,C.zinc,4);
      if(u*v>0)fuelExtinguisher(rear.at(.035,.426,.313));
      else{
        rear.round(0,1.465,.231,.323,.502,.141,.029,C.grey,4);
        rear.box(0,1.465,.312,.302,.452,.028,C.tin,4);
        for(let j=0;j<6;j++)rear.box(0,1.354+j*.037,.332,.207,.017,.022,C.hull,4);
        rear.box(.079,1.613,.331,.091,.051,.012,C.gold,11);
        rear.wire([[.079,1.233,.247],[.079,1.071,.247],[.047,1.022,.218],[.047,.836,.162]],.022,C.black,15);
      }
      // Container fuel vents at the exposed corners of the fascia.
      p.box(5.505*u,4.572,v*3.47,.135,.535,.141,C.tin,4);
      for(const h of [4.421,4.706])p.post(u*5.509,h,v*3.544,.019,.031,C.grey,4,6,Math.PI/2);
    }
    // Cable tray above the receipt hardware, braced light fittings.
    const rack=p.at(0,4.185,u*2.12);
    for(const x of [-2.093,2.093]){
      rack.box(x,-.04,0,.208,.075,.549,C.grey,4);
      rack.post(x,-.086,0,.067,.022,C.chalk,4,12);
      rack.post(x,-.107,0,.039,.026,C.hull,4,10);
      rack.box(x,-.009,-u*1.072,.133,.019,2.145,C.zinc,4);
      for(let i=0;i<=6;i++)rack.box(x,-.029,-u*.309*i,.152,.019,.032,C.grey,4);
      for(const t of [-1,1])rack.post(x*.729,-.048,.174*t,.024,.047,C.tin,4,6);
    }
    for(let i=-9;i<=9;i++){
      const x=i*.169;
      rack.box(x,-.073,0,.011,.015,.258,C.grey,4);
    }
    s.box(u*5.275,4.181,0,.287,.051,6.907,C.grey,4);
    for(let j=0;j<38;j++)p.box(u*5.275,4.143,j*.171-3.164,.249,.029,.034,C.hull,4);
    // Drain between tyre paths, edge markers and individually bolted covers.
    const channel=p.at(4.018*u,.05,0);
    channel.box(0,.002,0,.19,.005,5.279,C.rubber,15);
    for(const j of [-1,1])channel.box(j*.097,.005,0,.018,.011,5.29,C.zinc,4);
    for(let j=-28;j<=28;j++)channel.box(0,.008,j*.092,.182,.013,.043,j%4?C.grey:C.zinc,4);
    for(const t of [-1,1]){
      const pump=p.at(2*u,0,t);
      dispenserHardware(pump,u,t);
      const pin=p.at(2*u,.284,1.75*t);
      for(let j=0;j<4;j++)pin.post(.086*Math.cos(j*1.571),.079,.086*Math.sin(j*1.571),.012,.021,C.zinc,4,6);
      pin.post(0,.603,0,.052,.016,C.chalk,4,10);
      for(let i=0;i<6;i++){
        const mark=p.at(2*u,.054,t*(2.469+i*.325),Math.PI*.25*u);
        mark.box(0,0,0,.587,.009,.09,i%2?C.gold:[.486,.318,.077],16);
      }
    }
    const placard=s.at(u*2,3.693,-.067);
    placard.box(0,0,0,.866,.517,.092,teal,11);
    for(const v of [-1,1]){
      placard.post(.307*v,.37,0,.021,.253,C.grey,4,6);
      placard.at(0,0,.053*v,v<0?Math.PI:0)
        .label(0,0,0,.811,.454,'bay'+u,c=>fuelBay(c,u),.811);
    }
  }
  manhole(p.at(-5.514,0,-1.49),.056,R);
  for(let i=0;i<3;i++){
    const q=p.at(5.986,.05,.36+i*.764);
    q.post(0,.004,0,.294,.011,C.grey,4,18);
    q.post(0,.012,0,.281,.008,C.hull,4,18);
    q.post(0,.021,0,.234,.011,[C.red,C.gold,teal][i],11,18);
    q.post(0,.028,0,.151,.009,C.hull,4,10);
    q.box(0,.039,0,.116,.019,.036,C.tin,4);
  }
  fuelPriceSign(s.at(-7,6.461,-5),p.at(-7,0,-5));
  // Wind carries receipt paper against the raised island and the kiosk step.
  sidewalkDebris(p.at(2.793,.056,-.786),R,8);
  discardedForms(p.at(-1.116,0,.229),.06,R);
  sidewalkDebris(p.at(-4.142,.056,3.145),R,9);
}
function dispenserHardware(base,u,d){
  const C=FERRIC,side=base.at(0,0,0,u*Math.PI/2);
  side.box(0,1.371,.359,.284,.137,.022,C.hull,4);
  side.label(0,1.371,.373,.261,.116,'octane'+d,ctx=>fuelGrade(ctx,d),.684);
  side.box(0,.669,.314,.276,.379,.018,C.grey,4);
  side.box(0,.669,.325,.243,.349,.013,[.035,.194,.178],11);
  side.post(.068,.777,.347,.023,.032,C.tin,4,8,Math.PI/2);
  for(let j=0;j<5;j++)side.box(0,.551+.029*j,.337,.186,.014,.015,C.hull,4);
  for(const t of [-1,1]){
    const f=base.at(0,0,t*.255,t===1?0:Math.PI);
    f.box(0,1.582,.018,.536,.032,.037,C.grey,4);
    for(const x of [-.254,.254])for(const y of [1.134,1.446])
      f.post(x,y,.018,.009,.011,C.zinc,4,6,Math.PI/2);
    const x=-t*u*.13;
    f.box(x,1.158,.027,.166,.009,.032,C.hull,4);
    f.box(x,1.289,.019,.193,.012,.008,C.tin,4);
    f.post(t*u*.246,1.269,.019,.013,.018,C.green,11,8,Math.PI/2,0,.873);
  }
  const face=base.at(0,0,0,-u*Math.PI/2);
  const pad=face.at(.024,1.001,.361);
  pad.round(0,0,0,.144,.257,.053,.013,C.hull,4);
  pad.box(0,.077,.029,.113,.061,.014,C.black,15);
  pad.box(0,.075,.039,.087,.022,.008,[.082,.235,.161],0,0,0,0,.41);
  for(let r=0;r<4;r++)for(let i=-1;i<=1;i++){
    const key=r<3?C.tin:[C.red,C.gold,C.green][i+1];
    pad.box(i*.036,.013-.034*r,.036,.029,.024,.015,key,4);
  }
  face.box(-u*.151,1.277,.357,.083,.096,.019,C.red,11);
  face.post(-u*.151,1.274,.371,.021,.014,C.rubber,4,9,Math.PI/2);
  face.label(.002,.729,.317,.236,.173,'octane'+d,c=>fuelGrade(c,d),.391);
  // Hose ferrules follow the crimp, grip ridges follow the nozzle angle.
  for(const h of [.51,.545,.58])base.post(-u*.39,h,-.234,.031,.015,C.grey,4,7,.133);
  for(let j=0;j<4;j++)base.post(-u*(.406+j*.004),.929+.024*j,-.236+.003*j,.042,.011,C.hull,15,8,.152,u*.147);
}
function fuelExtinguisher(p){
  const C=FERRIC;
  p.box(0,.293,-.107,.182,.514,.051,C.hull,4);
  p.lathe(0,0,0,[[.077,0],[.103,.024],[.106,.081],[.106,.428],[.098,.458],[.074,.486],[.039,.501]],C.red,11,16);
  p.post(0,.509,0,.031,.064,C.tin,4,10);
  p.box(-.049,.546,0,.169,.027,.032,C.black,15,0,0,-.122);
  p.box(-.056,.583,0,.169,.028,.039,C.red,11,0,0,-.248);
  p.post(0,.48,.075,.037,.053,C.grey,4,10,Math.PI/2);
  p.post(0,.48,.103,.029,.011,C.chalk,4,10,Math.PI/2);
  for(const h of [.081,.376])p.ring(0,h,0,.106,.009,C.grey,4,16);
  p.box(0,.242,.105,.107,.182,.009,C.chalk,15);
  for(let i=0;i<5;i++)p.box(0,.183+i*.018,.112,.075,.007,.006,C.dark,15);
  p.box(0,.299,.112,.102,.035,.007,C.red,11);
  p.wire([[.019,.526,.014],[.108,.537,.027],[.154,.471,.047],[.152,.381,.051],[.116,.239,.054]],.016,C.black,15,7);
  p.post(.111,.173,.05,.027,.159,C.hull,4,8,0,-.13);
}

function fuelPriceSign(s,p){
  const C=FERRIC;
  s.box(0,0,0,2.467,2.128,.332,C.hull,4);
  s.box(0,1.13,0,2.372,.145,.276,C.tin,4);
  s.box(0,-1.089,0,2.433,.054,.356,C.amber,11);
  p.box(0,.347,0,.576,.58,.596,C.grey,16);
  p.box(0,.668,0,.471,.064,.473,C.hull,4);
  for(const u of [-1,1]){
    const face=s.at(0,0,u*.172,u>0?0:Math.PI);
    face.label(0,0,0,2.377,2.031,'station-price',fuelPricePanel,.916);
    face.box(-1.225,0,-.171,.048,2.039,.352,C.tin,4);
    face.box(0,.979,.006,2.541,.082,.259,C.grey,4);
    face.box(0,.933,.078,2.209,.033,.039,C.chalk,0,0,0,0,.691);
    for(const v of [-1,1]){
      p.post(v*.185,.717,u*.189,.031,.042,C.zinc,4,6);
      p.beam([u*.08,4.417,.077*v],[u*.968,5.436,.077*v],.065,.079,C.grey);
    }
    p.box(u*.297,.345,0,.03,.133,.55,C.amber,11);
    p.at(0,0,.298*u,u===1?0:Math.PI).box(0,.345,0,.576,.133,.031,C.amber,11);
  }
  p.wire([[.021,.08,.17],[.067,.739,.195],[.067,5.67,.163]],.021,C.black,15);
  for(let i=1;i<=4;i++)p.box(0,i+.089,0,.316,.055,.365,C.hull,4);
}
function fuelType(c,text,x,y,size,colour,limit,align='left',face='"Quiver Cn",Arial'){
  c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=colour;c.font='700 '+size+'px '+face;
  c.fillText(text,x,y,limit);
}
function fuelPlacard(c){
  c.fillStyle='#eee8d3';c.fillRect(0,0,512,512);
  c.fillStyle='#a03523';c.fillRect(7,7,498,104);
  fuelType(c,'EMERGENCY',256,64,83,'#fff3e4',453,'center');
  fuelType(c,'PUMP STOP',256,167,89,'#21292b',427,'center');
  c.strokeStyle='#a03523';c.lineWidth=17;c.beginPath();c.ellipse(256,291,91,69,0,0,Math.PI*2);c.stroke();
  c.fillStyle='#222b2c';c.fillRect(195,286,112,13);c.fillRect(184,286,7,13);
  c.beginPath();c.moveTo(190,273);c.bezierCurveTo(153,256,232,251,189,236);c.strokeStyle='#292d2e';c.lineWidth=5;c.stroke();
  c.strokeStyle='#a03523';c.lineWidth=15;c.beginPath();c.moveTo(194,243);c.lineTo(320,339);c.stroke();
  fuelType(c,'NO SMOKING',256,401,61,'#a03523',394,'center');
  c.fillStyle='#172e31';c.fillRect(0,451,512,61);
  fuelType(c,'ARC     /     STATION  07',256,484,37,'#e4e2d7',407,'center');
}
function fuelBay(c,u){
  c.fillStyle='#073735';c.fillRect(0,0,512,512);
  c.fillStyle='#eda44f';c.fillRect(0,478,512,34);
  fuelType(c,'SELF SERVICE',256,84,96,'#d9ebdd',384,'center');
  for(const s of [-1,1])fuelType(c,String((u>0?1:3)+(s>0?1:0)),256+s*116,314,351,'#eeeede',146,'center');
  c.fillStyle='#a7bead';c.fillRect(253,212,6,183);
}
function fuelGrade(c,d){
  c.fillStyle=d===1?'#f1b733':'#196052';c.fillRect(0,0,512,512);
  fuelType(c,d===1?'95':'98',256,227,413,d===1?'#1b2929':'#e6f4dd',326,'center');
  fuelType(c,d===1?'UNLEADED':'PREMIUM',256,443,76,d===1?'#1d2525':'#f2cf81',409,'center');
}
function fuelPricePanel(c){
  c.fillStyle='#142425';c.fillRect(0,0,512,512);
  for(let i=0;i<3;i++){
    const y=27+i*131,col=['#eeb147','#8ccfbc','#e1dec8'][i];
    c.fillStyle='#060e14';c.fillRect(10,y,492,122);
    c.fillStyle=col;c.fillRect(10,y,12,122);
    fuelType(c,['95','98','D'][i],45,y+48,74,col,108);
    fuelType(c,['UNLEADED','PREMIUM','DIESEL'][i],46,y+98,22,'#d3e6dc',126);
    fuelType(c,['1.629','1.741','1.587'][i],476,y+66,104,col,306,'right','monospace');
    c.fillStyle='#112d254d';
    for(let j=0;j<26;j++)c.fillRect(177,y+11+j*4,315,2);
  }
  fuelType(c,'OPEN   24H',38,465,56,'#e7e4d6',253);
  fuelType(c,'SELF   /   L',479,461,33,'#7cc8b3',163,'right');
}

// Diagonally opposite downpipes have been torn off. The empty clamps,
// limestone deposits and exposed ferrules are visible in dry weather too.
const FUEL_HEADS=[{x:11.982,y:.076,z:91.293,side:-1},{x:20.018,y:.076,z:98.707,side:1}];
function fuelGutters(s,p){
  const C=FERRIC;
  for(const v of [-1,1]){
    // The flashing sits below the illuminated stripe, clear of ARC's fascia.
    s.box(0,4.257,3.569*v,11.065,.108,.078,C.grey,4);
    s.box(0,4.301,3.613*v,11.071,.019,.024,C.zinc,4);
    for(let i=-4;i<=4;i++){
      const y=4.262,z=3.619*v;
      p.box(i*1.244,y,z,.064,.144,.014,C.tin,4);
      p.post(i*1.244,y-.023,z+.011*v,.011,.022,C.hull,4,6,Math.PI/2);
    }
    for(const u of [-1,1]){
      const x=u*4.018,z=v*3.707,open=u===v;
      const tin=open?[.26,.21,.157]:C.tin;
      s.box(x,4.247,v*3.627,.312,.177,.267,C.grey,4);
      s.box(x,4.286,v*3.756,.339,.074,.052,tin,4);
      p.box(x,4.227,v*3.765,.279,.046,.015,C.hull,4);
      p.post(x,4.154,z,.085,.093,tin,4,13);
      p.post(x,4.115,z,.096,.027,C.zinc,4,13);
      p.post(x,4.10,z,.071,.009,C.black,15,13);
      for(const d of [-1,1]){
        p.box(x+.144*d,4.244,v*3.706,.029,.213,.151,tin,4);
        p.post(x+.145*d,4.225,v*3.792,.016,.029,C.zinc,4,6,Math.PI/2);
      }
      const a=4.219*u,b=2.854*v;
      for(const h of [.486,1.729,3.41]){
        p.box(a+u*.066,h,b,.144,.064,.092,C.grey,4);
        if(open){
          const angle=u>0?.21:-.37;
          for(const d of [-1,1]){
            p.box(a,h+d*.024,b+.074*d*v,.145,.033,.021,C.tin,4,0,angle,d*angle);
            p.post(a-.051*u,h+.004*d,b+.075*d*v,.009,.033,C.hull,4,6,Math.PI/2);
          }
          p.box((h<.87?4.301:4.329)*u,h-.066,b,.005,.139,.053,[.178,.107,.067],15);
        }else p.post(a,h,b,.086,.072,C.zinc,4,12);
      }
      if(!open){
        p.wire([[x,4.13,z],[x,4.034,z],[x+.032*u,3.946,z-.052*v],
          [a,3.717,b+.102*v],[a,3.601,b],[a,.389,b],[a,.308,b],[x+.107*u,.226,b-.14*v],
          [x,.202,2.574*v],[x,.139,2.574*v]],.068,C.grey,4,11);
        for(const h of [.307,3.633])p.post(a,h,b,.079,.088,tin,4,11);
        p.post(x,.144,2.574*v,.076,.038,C.zinc,4,11);
        p.post(x,.124,2.574*v,.06,.007,C.hull,15,11);
      }else{
        for(let j=0;j<5;j++){
          const d=.071-j*.03,h=.025+.027*(j*5%3);
          p.box(x+d,4.21-h*.5,v*3.775,.014,h,.008,[.33,.186,.109],15);
        }
        p.box(x+.075*u,4.103,z,.033,.079,.038,[.191,.083,.045],4,.32,0,.218*u);
      }
    }
  }
}

// Analytic flight keeps each rivulet pinned to its outlet. We draw short
// exposures of accelerating drops, their spray and a thin wave on impact
// directly into the spare ribbon buffer. No spawns, state or CPU particles
// survive a trip away from the station. Preserve fire and combat effects.
function fuelRunoff(cam,time,n){
  if(Math.abs(cam[0]-16)>36||Math.abs(cam[2]-95)>34||THEME.pr||WORLD.labGround)return n;
  const rain=wxRainK();
  if(rain<.037)return n;
  const d=PART.data,limit=MAXP+FX_RESERVE,rc=THEME.rainCol;
  const budget=fxBudget(),fade=Math.min(1,(rain-.037)*4);
  function draw(x,y,z,w,a,dx,dy,dz,mode=FX_DROP){
    if(n>=limit||a<.002)return;
    const i=n++*FX_STRIDE;
    d[i]=x;d[i+1]=y;d[i+2]=z;
    d[i+3]=rc[0]*.79+.107;d[i+4]=rc[1]*.82+.119;d[i+5]=rc[2]*.81+.126;d[i+6]=a;
    d[i+7]=w;d[i+8]=mode;d[i+9]=dx;d[i+10]=dy;d[i+11]=dz;
  }
  for(const h of FUEL_HEADS){
    const x=h.x,z=h.z,v=h.side,dist=Math.hypot(cam[0]-x,cam[2]-z);
    if(dist>29)continue;
    const k=fade*clamp((29-dist)/15,0,1),close=dist<13;
    const strength=rain*(v>0?.74:1);
    const num=Math.ceil(budget*(close?14+36*strength:8+13*strength));
    for(let j=0;j<num;j++){
      const seed=v*42.15+j*8.71;
      const w=.5+.5*Math.sin(seed*.61),vx=Math.sin(seed)*.073,vz=.036*v+.081*Math.cos(seed*1.21);
      const vy=.57+w*.69,flight=(Math.sqrt(vy*vy+19.62*4.041)-vy)/9.81;
      const period=flight+.254+w*.131;
      const t=(time+j*1.618+v*.341+1.73)%period;
      const bx=x+vx*.35,bz=z+vz*.34;
      const ax=WX.flowX*.219*(.55+w),az=WX.flowZ*.219*(.55+w);
      const width=.004+w*.012*strength;
      const alpha=k*(.119+.302*strength)*(.68+.54*w);
      if(t<flight){
        const end=Math.min(flight,t+.014+w*.019),dt=end-t;
        draw(bx+vx*t+ax*t*t,4.0955-t*(vy+4.905*t),bz+vz*t+az*t*t,width,alpha,
          dt*(vx+ax*(t+end)),-dt*(vy+4.905*(t+end)),dt*(vz+az*(t+end)));
      }else if(close){
        const age=t-flight,u=age/.32;
        const tx=bx+vx*flight+ax*flight*flight,tz=bz+vz*flight+az*flight*flight;
        if(j%3===0&&u<1)draw(tx,.056,tz,.034+.408*Math.sqrt(u),alpha*.277*(1-u),0,u,1,FX_WAVE);
        for(let r=0;r<2;r++){
          const angle=seed+3.41*r,up=.83+.59*w-.14*r;
          if(age>=2*up/9.81)continue;
          const dx=Math.sin(angle)*(.41+w*.56),dz=Math.cos(angle)*(.67+w*.52);
          draw(tx+dx*age,.058+age*(up-4.905*age),tz+dz*age,.013,k*(.225+.311*w),
            dx*.015,.015*(up-9.81*age),dz*.015,FX_BEAM);
        }
      }
    }
  }
  return n;
}
