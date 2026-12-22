// Sector 07. A weathered public fountain, the shelter fixtures, closed
// evacuation queue and a municipal service route in the paving.
const CIVIC_DRAINS=[[-6,13],[6,-13],[15,5],[-15,-5],[-21,14],[23,21],[-6,24],[9,-25]];
function civicDetail(){
  const C=FERRIC,random=mulberry(930154);
  const base=new Site(0,0,0,0,'structure'),kit=new Site(0,0,0);
  // A stainless catch tray over the original drum. The exposed water
  // reflects the low lamps. Short louvres beneath the lip break up its rim.
  base.post(0,.955,0,3.66,.029,[.025,.072,.084],36,96);
  base.lathe(0,0,0,[[4.274,.03],[4.328,.067],[4.329,.121],[4.282,.137,C.tin],[4.27,.191,C.grey],
    [4.191,.222,C.hull]],C.hull,4,96,0,0,false);
  base.lathe(0,0,0,[[4.27,.774],[4.342,.82,C.grey],[4.347,.877],[4.305,.917,C.zinc],
    [4.266,.936],[4.259,.982,C.grey],[4.16,1.036,C.zinc],[3.827,1.036,C.tin],[3.721,1.008,C.grey],
    [3.714,.965,C.black],[3.619,.962],[3.595,1.014,C.grey],[3.568,1.041,C.zinc],[3.487,1.04,C.hull],
    [3.487,.935]],C.hull,4,96,0,0,false);
  for(const r of [3.621,3.688,4.102,4.142])kit.ring(0,r>4?1.038:.997,0,r,.014,C.black,15,112);
  kit.ring(0,.998,0,3.65,.009,C.cyan,0,96,0,0,1.45);
  for(let i=0;i<48;i++){
    const t=TAU*i/48,p=kit.at(0,0,0,t);
    p.box(0,.401,4.284,.392,.344,.022,i%4?C.hull:C.grey,4);
    if(i%4===0){
      p.box(0,.4,4.301,.314,.241,.016,C.black);
      for(let k=0;k<5;k++)p.box(0,.316+.041*k,4.321,.279,.024,.039,C.zinc,4,0,.32);
    }else{
      p.box(0,.378,4.306,.258,.18,.02,C.dark,4);
      for(const u of [-1,1])p.post(.149*u,.52,4.299,.017,.018,C.tin,4,6,Math.PI/2);
    }
    p.box(0,.624,4.316,.361,.02,.021,C.copper,4);
    p.box(0,.754,4.316,.36,.017,.026,C.black);
    for(const u of [-1,1])p.box(u*.187,.688,4.316,.035,.152,.022,C.hull,4);
    if(i%2===0)p.box(0,1.04,3.944,.013,.008,.293,C.dark);
    p.post(.195,1.043,4.041,.022,.013,C.hull,4,7);
    if(i%3===0){
      p.box(0,.988,3.86,.39,.119,.221,C.hull,4);
      p.box(0,1.057,3.864,.164,.016,.086,i%2?C.cyan:C.gold,0,0,0,0,.57);
      for(const side of [-1,1])p.post(.146*side,1.051,3.867,.027,.024,C.zinc,4,6);
    }
    // Calibrated brass arc and flashes in the paving. Each slot has a
    // narrow outside flange and a dark recess which catches the rain.
    p.box(0,.024,4.56,.605,.008,.231,C.hull,4);
    for(const u of [-1,1])p.box(0,.032,4.56+u*.11,.596,.008,.021,C.zinc,4);
    for(let j=-4;j<=4;j++)p.box(j*.063,.034,4.56,.029,.009,.186,C.grey,4,.13);
    if(i%4===0)for(let j=0;j<3;j++)p.box(0,.025,5.31+j*.107,.537-j*.069,.009,.043,C.gold);
  }
  // The inner emitter has three lens elements and a perforated baffle.
  for(const r of [1.21,1.29])kit.ring(0,.994,0,r,.021,C.zinc,4,64);
  for(let j=0;j<12;j++){
    const p=kit.at(0,0,0,j*TAU/12);
    p.box(0,1.016,1.068,.25,.084,.33,C.hull,4);
    p.post(0,1.049,1.098,.091,.085,C.black,4,10);
    p.post(0,1.092,1.098,.072,.012,C.cyan,0,12,0,0,.86);
    // Sealed bronze neck on a folded foot. The streams leave the
    // throat at just over one metre, outside the ceramic trim.
    p.box(0,.998,1.359,.174,.088,.212,C.hull,4);
    const a=p.at(0,1.067,1.397,0,.567);
    a.post(0,-.019,0,.074,.063,C.copper,4,10);
    a.post(0,.013,0,.058,.024,C.gold,4,10);
    a.post(0,.027,0,.038,.011,C.black,15,10);
    a.post(0,.034,0,.029,.01,C.cyan,0,10,0,0,.61);
    for(const s of [-1,1])p.post(s*.068,1.042,1.303,.012,.009,C.tin,4,6);
    if(j%2===0){
      p.box(0,1.354,.612,.205,.419,.063,C.hull,4);
      p.wire([[0,1.48,.636],[0,1.23,.791],[-.03,1.087,.811],[-.07,1.041,1.046]],.031,C.black,15);
      p.post(0,1.493,.655,.046,.042,C.copper,4,8,Math.PI/2);
    }
  }
  for(let j=0;j<24;j++)kit.at(0,0,0,j*Math.PI/12).box(0,1.925,.688,.068,.073,.061,C.hull,4);
  // Visitors approach along four axes. Flush hardware and paint stay clear
  // of combat and follow the original 16 m circuit and the evacuation lamps.
  for(let i=0;i<4;i++){
    const t=i*Math.PI/2;
    const lane=new Site(0,0,0,t,'close',streetCell(27*Math.sin(t),27*Math.cos(t),'close'));
    for(let side of [-1,1])for(let j=0;j<10;j++){
      const z=6.25+j*.92,x=1.696*side;
      lane.box(x,.024,z,.013,.005,.906,C.hull,4);
      if(j%2)continue;
      lane.box(x,.025,z,.219,.008,.436,C.dark,4);
      lane.box(x,.03,z,.144,.009,.266,C.tin,4);
      for(let k=-1;k<=1;k++)lane.box(x,.038,z+k*.073,.097,.007,.028,C.gold,0,0,0,0,.35);
    }
    // Inset underground cable panels. Chequered tread, pull slots and
    // offset joints continue under the paving to the emergency stops.
    for(const z of [7.63,14.85,21.8,32.63,38.8]){
      const x=z>20?(i%2?2.18:-2.22):i%2?-.963:1.02;
      manhole(lane.at(x,0,z),.024,random);
    }
    for(const s of [-1,1]){
      // Broken kerbstone caps across the plaza edge. The gap at the
      // centre is the original walkable avenue opening.
      const curb=lane.at(0,0,40);
      for(let j=0;j<28;j++){
        const x=s*(7.58+j*1.162),y=.119+random()*.013;
        curb.box(x,y,.182,1.147,.099,.303,[.199,.193,.167],16);
        curb.box(x,y+.025,.025,1.147,.052,.022,j%6<2?C.gold:C.grey);
        if(j%5===1){
          curb.box(x,.027,-.296,.81,.011,.302,C.hull);
          for(let n=-4;n<=4;n++)curb.box(x+n*.086,.035,-.296,.04,.014,.282,C.zinc,4);
        }
      }
    }
    // The chipped chevrons are ink on the blocks in streetMaterial.
    // Only the access hardware should lift off the face of the paving.
  }
  // Recess and fasten the existing amber lenses. Dark partitions break
  // up a rectangular emitter without adding more lights to the grid.
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    const p=new Site(16*Math.sin(a),0,16*Math.cos(a),a);
    p.box(0,.023,0,1.463,.009,.29,C.black,15);
    p.box(0,.029,0,1.412,.008,.237,C.hull,4);
    p.box(0,.035,0,1.273,.005,.189,[.179,.073,.027],4);
    for(const s of [-1,1]){
      p.box(0,.034,s*.105,1.339,.005,.019,C.zinc,4);
      p.box(.653*s,.036,0,.055,.011,.196,C.grey,4);
      for(const v of [-1,1])p.post(.659*s,.043,.068*v,.014,.006,C.tin,4,6);
    }
    for(let j=-3;j<=3;j++)p.box(j*.167,.042,0,j%2?.014:.009,.007,.179,C.dark,4);
  }
  const shelters=[[-3.4,12.5],[3.4,12.5],[-3.4,-12.5],[3.4,-12.5]];
  for(let i=0;i<shelters.length;i++){
    const [x,z]=shelters[i],s=Math.sign(z);
    civicShelter(new Site(x,0,z,z<0?Math.PI:0,'structure'),new Site(x,0,z,z<0?Math.PI:0),i,random);
    sidewalkDebris(new Site(x,.023,z+s*.92),random,i===0?15:8);
  }
  // Drainage frames. Dress the existing grilles without changing the vents.
  for(const [x,z] of CIVIC_DRAINS){
    const p=new Site(x,0,z);
    for(const u of [-1,1]){
      p.box(0,.027,u*.334,1.638,.013,.042,C.hull,4);
      p.box(u*.795,.029,0,.047,.015,.714,C.grey,4);
      for(const v of [-1,1])p.post(u*.795,.037,v*.316,.017,.007,C.tin,4,6);
    }
    for(const zz of [-.09,.12])p.box(0,.028,zz,1.613,.009,.029,C.hull,4);
    sidewalkDebris(p.at(0,.024,.754),random,11);
    discardedForms(p,.022,random);
  }
}
// Collect water from the four shelter roofs. The launch points are
// the mouths modelled in civicShelter. Each nozzle is turned toward the
// outside platform. Splash and sheet share one trajectory and phase.
// Use the remainder of the foreground ribbon buffer after combat and fire.
function shelterRunoff(cam,time,n){
  const rate=wxRainK()*Math.min(1,THEME.rain*2.5),limit=MAXP+FX_RESERVE;
  if(rate<.042||THEME.pr||WORLD.labGround||Math.abs(cam[0])>19||
     Math.abs(Math.abs(cam[2])-12.5)>18||n>=limit)return n;
  const d=PART.data,budget=fxBudget(),flow=clamp(rate*1.46,0,1);
  const fade=clamp((rate-.042)*5,0,1);
  function ribbon(x,y,z,size,a,dx,dy,dz,hot,mode=FX_DROP){
    if(n>=limit||a<.002)return;
    const i=n++*FX_STRIDE;
    d[i]=x;d[i+1]=y;d[i+2]=z;
    d[i+3]=hot?.94:.48;d[i+4]=hot?.579:.792;d[i+5]=hot?.32:.956;d[i+6]=a;
    d[i+7]=size;d[i+8]=mode;d[i+9]=dx;d[i+10]=dy;d[i+11]=dz;
  }
  for(let i=0;i<4;i++){
    const side=i%2?1:-1,s=i<2?1:-1,bx=side*2.459,bz=s*13.108;
    const dist=Math.hypot(cam[0]-bx,cam[2]-bz),hot=!i;
    if(dist>=16)continue;
    const k=fade*clamp((16-dist)*.125,0,1);
    const count=Math.ceil(budget*(9+21*flow)*(dist<8?1:.53));
    for(let j=0;j<count;j++){
      const seed=i*11.12+j*8.87,noise=.5+.5*Math.sin(seed*1.47);
      // A few long falls off the gutter lip. The fractured canopy
      // drips at the torn seam as well as its surviving outer edge.
      const edge=j%5===0;
      const x=edge?3.4*side+(j%10?1.481:hot?-.857:-1.479):bx+.024*Math.sin(seed);
      const z=edge?s*13.578:bz;
      const y=edge?3.004:.095+.009*Math.cos(seed);
      const vx=edge?WX.flowX*.277+.052*Math.sin(seed):.117*Math.sin(seed);
      const vz=edge?.081*s+WX.flowZ*.249:s*(.862+flow*.61+.19*noise);
      const vy=edge?.415+noise:.094+noise*.128;
      const flight=(Math.sqrt(vy*vy+19.62*(y-.026))-vy)/9.81;
      const period=flight+(edge?.81:.212)+noise*.129;
      const t=(time+seed*.76+1.77)%period,opacity=k*(.087+.276*flow)*(.64+.67*noise);
      if(t<flight){
        const span=Math.min(flight-t,edge?.013:.066);
        ribbon(x+t*vx,y-t*(vy+4.905*t),z+t*vz,edge?.006:.013+noise*.009,
          opacity,span*vx,-span*(vy+4.905*(2*t+span)),span*vz,hot);
      }else{
        const age=t-flight,tx=x+flight*vx,tz=z+flight*vz;
        if(age<.38&&j%5===0){
          const u=age/.38;
          ribbon(tx,.029,tz,.041+.414*Math.sqrt(u),opacity*.186*(1-u),0,u,1,hot,FX_WAVE);
        }
        const up=(edge?.766:.282)+noise*.53;
        if(age*9.81>=2*up)continue;
        const ax=Math.sin(seed)*(.39+noise*.56),az=Math.cos(seed)*.572+vz*.264;
        ribbon(tx+age*ax,.03+age*(up-4.905*age),tz+age*az,.012+.007*noise,
          opacity,.021*ax,.021*(up-age*9.81),.021*az,hot,FX_BEAM);
      }
    }
  }
  return n;
}

// A cast frame set slightly below the block face, with a rolled lip,
// recessed lifting slots and two foundry patterns. One seeded roll per lid.
function manhole(site,y,R){
  const C=FERRIC,dice=R(),rib=dice<.52;
  const p=site.at(0,y,0,(dice-.45)*1.6);
  const seal=[.047,.041,.032],iron=[.094,.087,.078],rust=[.115,.062,.039],shiny=[.209,.196,.169];
  p.lathe(0,0,0,[[.482,-.011],[.438,.002,seal],[.425,.003,seal],[.416,.007,rust],[.411,.009,shiny],
    [.373,.009,iron],[.367,.006],[.363,.001,C.black],[.354,.001,C.black],[.348,.008,shiny],
    [.324,.008,iron],[.319,.005,seal],[.106,.005,iron],[.103,.009,shiny],[.098,.009,iron],
    [.094,.006,seal]],iron,4,36);
  for(let j=0;j<8;j++){
    const u=p.at(0,0,0,j*TAU/8);
    u.post(0,.0095,.392,.015,.003,C.black,4,9);
    u.post(0,.011,.392,.009,.004,j===3?rust:C.grey,4,6);
    if(j%4===0){
      u.box(0,.006,.27,.098,.003,.038,C.black,15);
      for(const s of [-1,1])u.box(0,.009,.27+s*.022,.105,.006,.007,shiny,4);
    }
  }
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const u=i*.054,v=j*.052,d=u*u+v*v;
    if(d>.296**2||d<.124**2||(!i&&Math.abs(j)===5))continue;
    const worn=(i*i+j*17)%9;
    p.box(u,.0075,v,.039,.006,.012,worn===2?rust:worn>4?shiny:C.grey,4,
      rib?(i%2?.785:-.785):(j%2?Math.PI/2:0));
  }
  // Raised 7 in the boss, with an angled tail and a tooling nick.
  p.box(0,.008,-.046,.094,.006,.017,shiny,4);
  p.box(.009,.008,.008,.018,.006,.117,shiny,4,-.48);
  p.box(.011,.008,.002,.057,.006,.012,shiny,4);
}
function sidewalkDebris(p,R,count){
  const C=FERRIC;
  for(let j=0;j<count;j++){
    const x=(R()-.5)*2.43,z=(R()-.5)*1.51;
    const q=p.at(x,0,z,R()*TAU);
    if(j%8===0){
      const c=R()<.63?C.red:C.green;
      q.lathe(0,.036,0,[[.026,-.064,C.tin],[.029,-.061],[.033,-.054],[.033,.048],[.028,.058,C.tin],[.028,.061]],c,4,9,0,Math.PI/2);
      q.post(0,.036,0,.0336,.038,j%2?C.chalk:C.gold,0,9,0,Math.PI/2);
      q.post(-.038,.036,0,.0337,.006,C.copper,4,9,0,Math.PI/2);
      q.post(.065,.036,0,.014,.003,C.black,0,8,0,Math.PI/2);
    }else if(j%5===0){
      const c=R()>.55?C.paper:C.chalk;
      const a=[-.07,.003,-.086],b=[-.08,.002,.083],d=[.034,.014,-.09],v=[.044,.024,.086];
      q.quad(a,b,v,d,c);
      q.quad(d,v,[.068,.006,.074],[.087,.002,-.089],c);
      for(let j=0;j<5;j++)q.box(-.03,.013,.012*j-.037,.049+R()*.029,.002,.003,C.hull,0,0,0,.1);
    }else{
      const size=.016+R()**3*.081;
      q.box(0,.003,0,size,.006,size*(.32+R()*.61),[C.dark,C.hull,C.grey,C.copper,C.tin][j%5],j%2?4:16);
    }
  }
}

// The loose end of the barrier hangs well inside the bench's footprint.
// An asymmetric twist in the webbing catches the lamps at grazing angles.
function warningTape(p,a,b,sag,twist=0,width=.088){
  const C=FERRIC,n=Math.max(4,Math.round(Math.hypot(...a.map((v,i)=>v-b[i]))/.054));
  function point(t,edge){
    const d=Math.sin(t*Math.PI),curl=d*twist*Math.sin(t*5.61+1.24),q=edge*width*.5;
    return [lerp(a[0],b[0],t)+q*.39,lerp(a[1],b[1],t)-d*sag+q*Math.cos(curl),
      lerp(a[2],b[2],t)+.042*d+q*Math.sin(curl)];
  }
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n;
    p.quad(point(u,-1),point(v,-1),point(v,1),point(u,1),i%4<2?[.69,.405,.043]:C.black,35,0,true);
  }
}
function transitMap(ctx,closed){
  const R=mulberry(31351),ink='#19262b',edge='#917e69',stock='#d8d2b9',orange='#bf4823';
  function block(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function line(points,c,r=3){
    ctx.strokeStyle=c;ctx.lineWidth=r;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.stroke();
  }
  function text(x,y,s,c,size,max=445){
    ctx.fillStyle=c;ctx.font='700 '+size+'px "Quiver Cn",sans-serif';ctx.fillText(s,x,y,max);
  }
  block(0,0,512,512,stock);
  block(0,0,512,82,ink);block(0,0,96,82,orange);
  text(11,60,'S7',stock,61,73);text(114,39,'CIVIC PLAZA',stock,34);
  text(116,67,'SECTOR  07   /   MUNICIPAL TRANSIT',stock,17);
  for(let i=0;i<12;i++)for(let j=0;j<9;j++){
    const w=21+R()*16;
    block(11+i*41,96+j*33,w,29, R()<.13?'#a3aa8d':'#c5bfa7');
  }
  line([[0,295],[113,295],[218,397],[251,397],[296,440]],'#8daba9',29);
  line([[0,181],[117,181],[179,242],[301,242],[387,157],[512,157]],'#1a696d',10);
  line([[78,374],[137,315],[247,315],[247,86]],'#ac551b',9);
  line([[490,368],[424,368],[342,286],[342,242],[291,190],[0,190]],'#782f3e',6);
  for(const [x,y] of [[79,183],[165,228],[247,147],[247,190],[247,241],[246,314],[207,315],[365,179],[341,237],[427,156],[385,326],[424,368],[428,190],[118,335]]){
    ctx.beginPath();ctx.arc(x,y,6,0,TAU);ctx.fillStyle=stock;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke();
  }
  text(19,172,'DEPOT',ink,19);
  text(139,144,'NORTH',ink,18);
  text(375,134,'HARBOR',ink,18);
  text(21,355,'NEXUS',ink,17);text(274,353,'GARDENS',ink,17);
  block(152,251,153,24,ink);text(163,269,'YOU ARE HERE',stock,18);
  block(0,396,512,116,ink);block(0,393,512,7,orange);
  text(20,435,'07    NIGHT SERVICE',stock,24);
  text(20,466,'EVERY  18 MIN   /   HARBOR VIA MARKET',stock,18);
  text(20,493,'FIRST  05  45          LAST  02  17',stock,15);
  for(let j=0;j<24;j++)block(399+j*4,419,1+R()*2,26,stock);
  if(closed){
    ctx.save();ctx.translate(221,222);ctx.rotate(-.217);
    block(-221,-25,470,69,'#9f3626');block(-221,-17,470,2,stock);
    text(-199,23,'SERVICE  SUSPENDED',stock,36,427);
    block(-198,31,442,2,stock);ctx.restore();
  }
  // Accumulated nicks and dirt at the frame seals, never across the type.
  for(let i=0;i<800;i++){
    ctx.globalAlpha=.06+R()*.23;
    block(R()*512,R()>.46?R()**3*44:512-R()**4*55,.8+R()*4,1+R()*3,i%3?edge:stock);
  }
  ctx.globalAlpha=1;
}
function civicShelter(s,p,i,R){
  if(i===0){
    s.cover(-1.196,3.028,0,.71,2.072);s.cover(.854,3.028,0,1.397,2.072);
    for(const k of [-1,1])s.cover(-.338,3.028,k*.967,1.02,.139);
  }else s.cover(0,3.028,0,3.11,2.072);
  const C=FERRIC,broken=i===0,side=broken||i===3?1:-1;
  for(const u of [-1,1]){
    const x=u*.82;
    s.box(x,.099,.275,.215,.158,.252,C.hull,4);
    p.box(x,.192,.27,.151,.039,.191,C.grey,4);
    p.box(x,.059,.27,.34,.046,.371,C.grey,4);
    for(const a of [-1,1])for(const b of [-1,1])p.post(x+a*.131,.096,.27+b*.139,.024,.032,C.tin,4,6);
    for(const y of [.76,1.09,2.564,2.77]){
      p.box(x,y,.269,.144,.062,.185,C.zinc,4);
      p.post(x,y,.371,.018,.023,C.dark,4,6,Math.PI/2);
    }
    // Deep cast shoes transfer the sign's weight to the cantilever.
    p.box(x,2.84,.286,.194,.042,1.21,C.hull,4);
    if(i!==2){
      p.box(x,2.64,.266,.231,.116,.239,C.hull,4);
      p.box(x,2.639,.266,.174,.103,.258,C.grey,4);
      for(const a of [-1,1]){
        p.box(x,2.696,.273+a*.103,.135,.187,.039,C.hull,4);
        for(const r of [-1,1])p.post(x+r*.051,2.668,.273+a*.137,.015,.039,C.tin,4,6,Math.PI/2);
        p.box(x,2.756,.273+a*.103,.185,.029,.054,C.zinc,4);
      }
    }
    p.wire([[x-.019,.147,.191],[x-.018,2.67,.191],[x-.018,2.768,.128],[x-.018,2.789,-.862]],.019,C.black,15);
    p.box(x,2.63,.197,.17,.171,.088,C.grey,4);
    s.box(1.526*u,2.955,0,.077,.179,2.089,C.hull,4);
    p.box(1.525*u,2.905,.03,.09,.019,1.849,C.copper,4);
    for(const z of [-.88,.8])p.beam([x,2.776,z],[1.51*u,2.937,z],.034,.053,C.grey);
  }
  s.box(0,3.027,.963,3.228,.095,.19,C.black,15);
  for(const z of [.865,1.069])s.box(0,3.069,z,3.233,.155,.031,C.grey,4);
  for(let j=-3;j<=3;j++){
    const x=j*.429;
    p.box(x,3.095,.985,.032,.02,.257,C.zinc,4);
    p.box(x,3.04,1.09,.041,.174,.028,C.hull,4);
    p.post(x,3.082,1.111,.015,.02,C.zinc,4,6,Math.PI/2);
    p.box(x,2.756,.991,.024,.127,.181,C.black,15);
    p.box(x,2.693,.994,.037,.016,.19,C.grey,4);
    p.box(x,2.811,1.073,.036,.113,.017,C.hull,4);
    p.post(x,2.828,1.085,.009,.021,C.tin,4,6,Math.PI/2);
    p.box(x,2.822,-.89,.031,.112,.088,C.hull,4);
    p.box(x,2.771,-.891,.024,.014,.098,C.grey,4);
  }
  // Sill, end caps and reflector above the second row of diffusers.
  for(const u of [-1,1]){
    p.box(0,2.748,.995+u*.081,2.871,.042,.012,C.hull,4);
    p.box(1.45*u,2.742,.996,.061,.108,.191,C.hull,4);
    p.box(1.453*u,2.701,1.006,.043,.016,.159,C.grey,4);
    p.box(0,2.831,-.89+u*.039,2.852,.067,.011,C.hull,4);
    p.box(u*1.416,2.82,-.89,.052,.085,.087,C.dark,15);
    p.box(0,2.893,-.89+u*.068,2.867,.032,.091,C.zinc,4,0,u*.72);
    p.box(0,2.837,.987+u*.091,3.111,.064,.026,C.hull,4);
  }
  const sp=side*.941;
  // Tucked rain leader with crimped couplers, brackets, a kick and a shoe.
  s.wire([[sp,.102,.596],[sp,.122,.441],[sp,.156,.374],[sp,.206,.324],
    [sp,2.523,.324],[sp,2.64,.376],[sp,2.731,.569],[sp,2.817,.919],[sp,2.961,.919]],.046,C.grey,4,9);
  for(const y of [.242,.911,1.66,2.481]){
    p.post(sp,y,.324,.052,.071,C.tin,4,10);
    p.post(sp,y+.021,.324,.054,.012,C.dark,15,10);
    p.box(sp-.05*side,y,.314,.152,.057,.033,C.grey,4);
  }
  p.post(sp,.102,.591,.051,.021,C.tin,4,10,Math.PI/2);
  p.post(sp,.102,.603,.039,.011,C.black,0,9,Math.PI/2);
  // The lamp supply wire passes through a damaged section of the cowl.
  p.sag([-.814,2.821,.207],[.814,2.823,.207],broken?.284:.091,.019,C.black,15,14);
  p.sag([-.827,2.834,.145],[.855,2.871,.182],broken?.385:.052,.009,C.copper,15,12,.035);
  if(broken){
    for(let j=0;j<4;j++){
      const x=-.73+j*.089,z=-.73+.12*j;
      p.wire([[x,2.93,z],[x+.08,2.77,z],[x+.091,2.6-j*.05,z+.041],[x+.167,2.522-j*.058,z+.109],[x+.151,2.435-j*.061,z+.11]],.009,j%2?C.amber:C.black,15,5);
      p.post(x+.151,2.43-j*.061,z+.11,.012,.037,C.copper,4,6);
    }
    p.beam([-.869,2.929,-.851],[-.195,2.694,-.873],.05,.053,C.zinc);
    p.beam([-.438,2.938,.826],[-1.215,2.643,.557],.052,.046,C.hull);
    p.box(-1.215,2.643,.557,.063,.074,.079,C.zinc,4,0,0,.31);
  }
  if(broken||i===2){
    warningTape(p,[-.836,.741,.481],[.838,1.112,.486],.121,.67);
    warningTape(p,[-.836,1.049,.448],[.838,.667,.46],.058,.32);
    p.box(.826,1.112,.348,.184,.093,.269,C.gold,35,0,0,.21);
    p.box(-.827,.731,.348,.167,.093,.266,C.gold,35,0,0,-.042);
    warningTape(p,[.825,1.111,.478],[1.006,.734,.502],.027,1.21);
  }
  if(i===1){
    const bag=p.at(.24,.489,-.082,.27);
    bag.round(0,.181,0,.523,.346,.287,.066,C.green,15);
    bag.round(0,.147,-.118,.436,.202,.122,.044,C.sage,15);
    for(const u of [-1,1]){
      const x=u*.162;
      bag.box(x,.166,-.181,.048,.239,.018,C.rubber,15);
      bag.box(x,.311,-.139,.048,.096,.014,C.rubber,15,0,.75);
      bag.box(x,.354,.009,.048,.017,.251,C.rubber,15);
      bag.box(x,.19,-.197,.057,.037,.017,C.zinc,4);
      bag.box(x,.19,-.207,.041,.018,.007,C.dark,15);
    }
    bag.sag([-.081,.355,0],[.076,.355,-.042],-.061,.016,C.black,15,7);
    bag.box(0,.173,-.182,.109,.054,.017,C.gold,15);
  }
}

// Rain-softened leaflets. The folded edges sit at a different angle to the
// printed face. An offset makes the black ink readable up close without decals.
function discardedForms(ground,y,R){
  const C=FERRIC;
  for(let i=0;i<15;i++){
    const w=(.103+R()*.133)*(i%5===0?.52:1),l=.197+R()*.129;
    const p=ground.at((R()-.5)*4.82,y+i*.00047,.617+R()**1.46*3.6,TAU*R());
    const stock=[C.chalk,[.25,.241,.215],[.176,.187,.169],C.tin,C.paper][i%5];
    const ink=[C.navy,C.hull,C.red,C.green][i%4];
    const corner=R()*.22*w,fold=.002+R()**2*.026;
    const q=(x,z,h=0)=>[x*w,h,z*l];
    p.quad(q(-.5,-.42),q(-.5,.36),q(.5,.36),q(.5,-.42),stock);
    p.quad(q(-.5,.36),[-.5*w+corner,.003,.487*l],q(.5,.49,fold),q(.5,.36),stock,0,0,true);
    p.quad(q(-.5,-.51,fold*.83),q(-.5,-.42),q(.5,-.42),q(.45,-.5,.001),stock,0,0,true);
    if(i%7===1)continue;  // blank reverse
    const print=(left,top,width,height,c)=>p.quad(q(left,top,.0013),q(left,top+height,.0013),
      q(left+width,top+height,.0013),q(left+width,top,.0013),c);
    if(i%4===2){
      print(-.39,-.36,.32,.304,C.dark);print(.021,-.36,.399,.045,C.navy);
      for(let j=0;j<4;j++)print(0,-.278+j*.051,.32+R()*.091,.022,C.hull);
    }else{
      print(-.425,-.316,.64+R()*.176,.115,ink);
      print(-.428,-.137,.76,.017,ink);
    }
    for(let j=0;j<4;j++)print(-.372,.013+j*.054,.402+R()*.302,.018,C.hull);
    if(i%3===0)for(let j=0;j<9;j++)print(.019+j*.043,.236,.021,.081,C.black);
  }
}

// Cantilevered evacuation walk and deep Warren truss, seen from below on
// the opening run. The S7 is a straddle monorail with side guide rollers.
function guideway(g){
  const {black,rubber,hull,grey,tin,zinc,sage,oxide,amber,gold}=FERRIC;
  const b=new Site(0,23.5,-24,0,'',g);
  const rail=[.134,.156,.145];
  for(const d of [-1,1]){
    b.box(0,.92,d*.814,84,.112,.29,tin,4);
    b.box(0,.419,d*1.112,84,.196,.074,rail,4);
    b.box(0,.109,d*1.134,84,.055,.139,tin,4);
    b.box(0,-.2,d*.674,84,.172,.163,hull,4);
    b.box(0,-1.831,d*1.209,84,.065,.378,grey,4);
    b.box(0,-2.115,d*1.211,84,.048,.392,hull,4);
    // The orange line belongs to the service catwalk on the south side.
    const walk=d===1,v=walk?2.559:1.552;
    if(walk){
      b.box(0,.74,2.14,84,.092,.823,sage,8);
      b.box(0,.834,v,84,.132,.109,hull,4);
      for(const y of [1.274,1.831])b.box(0,y,v,84,.048,.055,y>1.5?amber:grey,4);
    }else{
      b.box(0,.288,-v,84,.245,.23,black,4);
      b.box(0,.436,-v,84,.049,.269,grey,4);
    }
    for(let i=-14;i<=14;i++){
      const x=i*3,single=i<14;
      b.box(x,-1.001,d*1.14,.146,2.081,.16,hull,4);
      b.box(x,.392,d*1.204,.253,.944,.168,grey,4);
      b.box(x,.018,d*1.34,.209,.172,walk?2.475:.697,hull,4);
      if(walk){
        b.beam([x,.034,1.219],[x,.701,2.292],.124,.123,hull);
        b.box(x,1.219,v,.073,1.216,.072,grey,4);
        b.box(x,.694,2.096,.139,.123,1.034,grey,4);
        if(single)b.box(x+1.5,.656,1.842,2.994,.1,.119,rail,4);
      }else b.beam([x,.017,-1.66],[x,.476,-1.139],.098,.107,rail);
      const y=i%2===0?-1.796:-.182;
      b.box(x,y,d*1.304,.52,.328,.063,rail,4);
      for(const a of [-1,1])b.box(x+a*.149,y,d*1.35,.058,.082,.042,tin,4);
      if(i%4===0&&i>=-14&&i+4<=14){
        b.sag([x,-.072,d*1.422],[x+12,-.072,d*1.422],.394,.032,rubber,15,8);
        b.sag([x,-.051,d*1.442],[x+12,-.051,d*1.442],.632,.024,black,15,8);
      }
      if(i%4===2){
        b.box(x,-.39,d*1.448,1.344,.534,.272,grey,8);
        b.box(x,-.143,d*1.469,1.436,.079,.327,hull,4);
        b.box(x-.189,-.394,d*1.59,.728,.272,.041,black,4);
        for(let k=0;k<3;k++)b.box(x-.189,-.464+k*.071,d*1.617,.686,.023,.031,zinc,4);
        b.box(x+.369,-.362,d*1.591,.233,.148,.048,gold,0,0,0,0,.25);
      }
    }
  }
  for(let i=-14;i<=14;i++){
    const x=i*3;
    b.box(x,-1.932,0,.143,.181,2.48,hull,4);
    b.box(x,-.092,0,.162,.152,2.782,grey,4);
    if(i<14)b.beam([x,-2.004,i%2?1.07:-1.07],[x+3,-2.004,i%2?-1.07:1.07],.118,.087,grey);
    if(!(i%3)){
      b.box(x,-2.064,0,.244,.092,1.114,black,4);
      b.box(x,-2.126,0,.168,.052,.866,[.412,.597,.684],0,0,0,0,.438);
    }
  }
  // Anti-climb partitions, access boxes and joint plates break the silhouette.
  for(const x of [-35.85,-15.114,9.14,31.51]){
    b.box(x,1.311,2.523,.879,.717,.265,hull,4);
    b.box(x,1.308,2.666,.746,.576,.062,grey,4);
    b.box(x,1.442,2.712,.542,.168,.047,oxide);
    b.box(x+.226,1.139,2.719,.07,.137,.058,black,4);
    b.box(x,1.718,2.548,.966,.087,.424,grey,4);
  }
}
