// The room transform is the same one that owns the counter, door and glass.
// Small objects go in a short-range cell. Hardware over the doors stays visible
// from across the street. Nothing occupies additional floor space.
function dressRetail(){
  for(const shop of STREET_DETAIL.plots){
    const {x,z,yaw,type,w,d}=shop;
    const R=mulberry((x*4563+z*21901)|0);
    const p=new Site(x,0,z,yaw), shell=new Site(x,0,z,yaw,'structure');
    const hands=new Site(x,0,z,yaw,'counter');
    if(type!=='kiosk')retailFront(shell,p,shop,R);
    if(type==='ramen')soupHouse(p,hands,shop,R);
    if(type==='cafe')coffeeShop(p,hands,shop,R);
    if(type==='bar')musicBar(p,hands,shop,R);
    if(type==='clinic'||type==='cyberdoc')labFixtures(p,hands,shop,R);
    if(type==='hotel')receptionDesk(p,hands,shop,R);
  }
}

function retailFront(shell,p,shop,R){
  const {type,w,d,h}=shop,C=FERRIC,T=SHOP_DEFS[type],half=w/2;
  const food=['diner','ramen','herbal','cafe','bar'].includes(type);
  const clean=['cyberdoc','clinic','volt','conbini','memory'].includes(type);
  const haunt=['lucky','karaoke','tattoo','bar'].includes(type);
  const accent=food?C.copper:clean?C.zinc:haunt?C.grey:C.tin;
  const fascia=food?[.12,.047,.016]:[.045,.052,.056],m=food?13:4;
  const emergency=R()<.34;
  if(Math.abs(shop.x)===42.5||Math.abs(shop.z)===42.5){
    // A worn metal nosing steps from the slab towards the original threshold.
    shell.box(0,.033,-.216,2.541,.083,.399,C.grey,4,0,.21);
    p.box(0,.103,-.39,2.554,.014,.039,C.tin,4);
    for(let j=-11;j<=11;j++){
      p.box(.107*j,.081,-.217,.034,.013,.227,C.hull,4,0,.21);
    }
    for(const s of [-1,1]){
      const panel=p.at(1.897*s,.157,-.839);
      panel.box(0,.002,0,.551,.014,.688,[.201,.124,.067],16);
      for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)
        panel.post(j*.105,.014,k*.121,.026,.019,C.gold,4,6);
      for(let j=0;j<4;j++){
        const x=(1.621+.494*j)*s;
        p.box(x,.091,-.202,.482,.068,.294,C.hull,4);
        for(let n=-3;n<=3;n++)p.box(x+n*.061,.128,-.205,.025,.026,.24,C.zinc,4);
      }
    }
  }
  for(const side of [-1,1]){
    const a=side*(half+1.38)/2,l=half-1.38;
    shell.box(a,.258,.037,l,.273,.143,fascia,m);
    shell.box(a,.399,.027,l,.042,.163,accent,4);
    shell.box(a,2.688,.039,l,.064,.131,fascia,m);
    shell.box(side*1.342,1.64,.02,.109,3.22,.167,fascia,m);
    p.box(side*1.342,.305,-.078,.122,.525,.044,accent,4);
    for(let j=0;j<4;j++)p.box(a-side*(l*.5-.148),.134+.035*j,-.042,.239,.016,.018,C.black);
    const n=l>3.68?3:2;
    for(let j=1;j<n;j++){
      const x=side*(1.38+l*j/n);
      shell.box(x,1.812,.043,.042,2.77,.091,fascia,m);
      p.box(x,1.435,-.006,.012,2.016,.021,accent,4);
    }
    for(let j=0;j<n;j++){
      const x=side*(1.38+l*(j+.5)/n);
      // Waist-high frost pattern carried by the glass, not the door opening.
      p.box(x,1.034,.039,l/n-.069,.032,.007,accent,0);
      p.box(x,1.097,.039,l/n-.069,.012,.007,accent,0);
    }
    for(let j=0;j<=n*3;j++){
      const x=side*(1.42+(l-.085)*j/(n*3));
      p.box(x,2.956,.039,.027,.473,.061,accent,4,0,0,food?.22:0);
    }
    if(!clean){
      const slats=4+Math.floor(R()*13);
      p.box(a,3.116,.158,l,.078,.13,C.hull,4);
      for(let j=0;j<slats;j++)
        p.box(a,3.02-.057*j,.161,l-.077,.021,.094,j%4===0?accent:fascia,m,0,-.385,side*.003);
      for(const u of [-1,1])p.post(a+u*l*.34,3.07-slats*.03,.146,.006,slats*.06,C.tin,15,4);
    }
    // Recessed vertical drain and the drip edge below the street canopy.
    const x=side*(half+.105);
    shell.post(x,1.732,-.118,.062,3.414,C.grey,4,8);
    p.wire([[x,.124,-.118],[x,.128,-.172],[x,.084,-.237],[x,.084,-.336]],.059,accent,4);
    for(const y of [.192,1.439,2.39,3.31]){
      p.post(x,y,-.118,.072,.059,accent,4,8);
      p.box(x,y,-.052,.172,.043,.137,C.hull,4);
    }
    p.box(side*1.419,1.471,-.062,.117,.256,.104,C.hull,4);
    p.box(side*1.419,1.48,-.119,.089,.195,.021,C.black);
    p.box(side*1.419,1.519,-.131,.055,.032,.01,emergency?C.red:C.sage,0,0,0,0,.61);
    p.box(side*1.419,1.43,-.132,.047,.048,.008,C.zinc,4);
  }
  p.box(0,.061,.007,2.631,.016,.17,C.hull,4);
  for(const v of [-1,0,1])p.box(0,.074,v*.043,2.571,.009,.027,C.zinc,4);
  // Pairs of hinges and a relic of the sliding security grille.
  for(const v of [-1,1]){
    shell.box(v*1.271,1.608,-.056,.036,3.191,.084,C.black,4);
    p.box(v*1.243,1.609,-.069,.022,3.176,.036,accent,4);
    for(const y of [.479,2.414]){
      p.post(v*1.29,y,-.115,.027,.154,accent,4,8);
      p.post(v*1.29,y,-.115,.034,.038,C.black,15,8);
    }
  }
  const fore=p.at((half-.161)*(R()>.5?1:-1),3.058,-.117);
  fore.box(0,0,0,.173,.18,.228,C.black,4);
  fore.box(0,-.069,-.129,.095,.102,.207,C.grey,4);
  const eye=fore.at(0,-.133,-.226,R()-.5,-.36);
  eye.box(0,0,0,.173,.164,.313,C.tin,4);
  eye.box(0,.083,-.022,.215,.022,.424,C.tin,4);
  eye.post(0,0,-.171,.069,.086,C.black,15,10,Math.PI/2);
  eye.post(0,0,-.218,.053,.018,C.navy,10,10,Math.PI/2);
  eye.box(.064,-.063,-.164,.014,.012,.009,C.red,0,0,0,0,.77);
  fore.sag([0,-.105,0],[.104,-.206,-.131],.083,.009,C.black,15,7);

  // The narrow service runs near the walls frame the ceiling. Downlights
  // are aimed at the cases, away from the sightline through the entrance.
  for(const t of [-1,1]){
    const x=t*(half-.39),y=h-.238;
    shell.box(x,y,d*.5,.278,.208,d-.155,C.hull,4);
    p.box(x-t*.125,y-.075,d*.5,.037,.038,d-.176,accent,4);
    for(let n=.71;n<d-.15;n+=1.21){
      p.box(x,y,n,.31,.238,.046,accent,4);
      p.beam([x,y-.05,n],[x+t*.316,y-.071,n],.035,.041,C.grey);
    }
    const dz=2.816+t*.538,b=p.at(x-t*.15,y-.155,dz);
    b.box(0,0,0,.251,.11,.471,C.black,4);
    for(let j=0;j<5;j++)b.box(0,-.064,(j-2)*.086,.208,.026,.029,C.grey,4);
    const f=b.at(-t*.024,-.17,0,0,.245,t*-.35);
    f.post(0,0,0,.104,.245,C.hull,4,9);
    f.post(0,-.12,0,.113,.038,accent,4,9);
    f.post(0,-.147,0,.085,.023,clean?C.paper:[.84,.597,.328],0,9,0,0,.74);
  }
  const temp=food?[1.5,.91,.461]:clean?[.756,.971,1.13]:haunt?[.802,.27,.177]:[1.275,1,.743];
  if(type!=='ramen')for(const t of [-1,1])p.light(t*(half-1.1),h-.856,2.816+t*.538,4.27,temp,type,.86);
}

function bottleSet(p,R,n){
  const C=FERRIC,glass=[C.navy,C.green,C.dark,C.oxide,C.sage];
  for(let j=0;j<n;j++){
    const x=j*.124,y=.185+R()*.152,q=p.at(x,0,.037*(R()-.5),R());
    const col=glass[Math.floor(R()*5)],band=j%3===0?C.gold:C.chalk;
    q.lathe(0,0,0,[[.037,0],[.042,.01],[.041,y*.61],[.038,y*.69],
      [.018,y*.79],[.016,y],[.019,y,C.black],[.02,y+.021,C.tin]],col,10,8);
    q.post(0,y*.373,0,.0425,y*.318,band,15,8);
    q.post(0,y*.495,0,.0431,.011,C.red,0,8);
  }
}

function cafeCup(q,x,y,z,n,ceramic=FERRIC.paper,style=0){
  const C=FERRIC,w=style?.123:.051,hh=style?.102:.088;
  for(let i=0;i<n;i++){
    const dy=y+i*(style?.034:.061);
    const cols=i%2===0?ceramic:C.tin;
    q.lathe(x,dy,z,[[w*.51,0],[w*.51,.009],[w*.83,.045],
      [w,hh-.011],[w,hh,ceramic],[w-.007,hh,ceramic],[w-.017,hh-.034]],cols,15,10,0,0,false);
    if(i===n-1)q.post(x,dy+hh-.032,z,w-.017,.007,ceramic,15,10);
  }
}
function kitchenPrint(ctx){
  const red='#ac3822',stock='#ebdfbc',ink='#271e17',dark='#172527';
  const block=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const line=(str,x,y,size,c,max=435)=>{
    ctx.font='700 '+size+'px "Quiver Cn",sans-serif';ctx.fillStyle=c;ctx.fillText(str,x,y,max);
  };
  block(0,0,512,512,stock);block(13,13,486,486,dark);block(17,17,478,478,stock);
  block(17,17,478,104,red);line('HOUSE SPECIAL',38,89,64,stock);
  ctx.fillStyle=dark;ctx.beginPath();ctx.arc(256,306,163,0,Math.PI);ctx.fill();
  block(76,295,360,19,ink);block(113,344,286,6,stock);block(121,355,270,3,stock);
  block(196,459,120,13,ink);
  ctx.lineWidth=11;ctx.strokeStyle=red;
  for(let i=0;i<3;i++){
    const x=194+i*58;
    ctx.beginPath();ctx.moveTo(x,260);ctx.bezierCurveTo(x-54,233,x+51,204,x-3,154);ctx.stroke();
  }
  ctx.save();ctx.translate(401,329);ctx.rotate(-.209);
  ctx.fillStyle=red;ctx.beginPath();ctx.arc(0,0,68,0,TAU);ctx.fill();
  line('16',-38,27,73,stock,97);ctx.restore();
  line('MISO',181,424,48,stock,142);
}

function soupHouse(p,hands,shop,R){
  const {w,d,h}=shop,half=w/2,C=FERRIC,lacquer=[.184,.019,.008],salt=[.554,.466,.341];
  // Maple wainscoting, a cap rail and indigo tile at the pass.
  for(const sign of [-1,1]){
    const side=p.at(sign*(half-.073),0,d*.5,-sign*Math.PI/2);
    side.box(0,.589,0,d-.18,1.07,.082,[.134,.066,.027],13);
    for(let j=0;j<29;j++)side.box((j-14)*.264,.575,.046,.024,1.072,.036,[.161,.073,.032],13);
    side.box(0,1.142,.052,d-.17,.112,.14,C.copper,13);
    side.box(0,.136,.046,d-.172,.125,.087,C.hull,4);
    side.box(0,2.968,.082,d-.291,.129,.138,[.157,.082,.03],13);
    side.box(0,3.949,.078,d-.14,.262,.294,[.149,.061,.019],13);
    for(let j=-1;j<=1;j++)side.box(2.481*j,2.206,.066,.132,4.255,.115,[.078,.036,.022],13);
    if(sign>0){
      side.box(-1.342,2.178,.093,1.302,1.379,.125,C.dark,13);
      side.label(-1.342,2.178,.165,1.196,1.293,'soup-special',kitchenPrint,.626);
      for(let j=0;j<6;j++){
        const a=.295+.342*j;
        side.box(a,2.319,.019,.271,.958,.042,[.376,.249,.102],13,0,0,.04*R());
        side.post(a,2.708,.056,.023,.021,C.dark,4,6,Math.PI/2);
        for(let k=0;k<4;k++){
          const shift=R()*.05-.025;
          side.box(a+shift,2.122+k*.143,.054,.121,.035,.008,C.black,15,0,0,-.26+R()*.37);
          side.box(a+shift,2.119+k*.143,.058,.022,.089,.009,C.dark,15,0,0,R()-.5);
        }
        side.box(a,1.977,.053,.08,.057,.008,lacquer);
      }
    }else{
      side.box(0,2.169,.152,2.687,.057,.329,[.22,.09,.041],13);
      for(const a of [-1.08,.973])side.beam([a,2.153,.289],[a,1.903,.043],.03,.031,C.hull);
      side.box(-1.916,2.345,.052,.643,.892,.061,C.dark,13);
      side.label(-1.916,2.345,.089,.601,.851,'soup-special',kitchenPrint,.55);
    }
    const sx=(half-.906)*sign;
    p.light(sx,2.794,d-1.788,4.4,[1.84,.671,.226],'ramen',1.076);
    p.light(sign*1.98,3.101,d-3.321,4.98,[1.23,.921,.472],'ramen',1.045);
  }
  p.box(0,2.218,d-.088,w-.235,2.14,.044,[.172,.252,.234],21);
  p.box(0,2.597,d-.135,4.915,1.281,.061,[.149,.077,.037],13);
  // Concealed shelf with stainless cladding, order rail and its light.
  p.box(0,1.971,d-.27,w-1.343,.06,.411,C.grey,4);
  p.box(0,1.942,d-.474,w-1.341,.091,.061,C.zinc,4);
  p.box(0,1.878,d-.446,w-1.559,.024,.043,C.chalk,0,0,0,0,.693);
  p.box(0,3.211,d-1.363,w-1.12,.06,.157,C.grey,4);
  p.box(0,3.202,d-1.455,w-1.195,.036,.049,C.copper,4);
  p.box(0,1.065,d-2.851,w-1.88,.052,.074,C.hull,4);
  p.box(0,1.013,d-2.833,w-2.125,.029,.031,[.854,.309,.094],0,0,0,0,.55);
  // The brass foot rail bends down at either end and is bolted to the bar.
  const end=half-1.155,foot=d-2.988;
  p.wire([[-end,.111,foot],[-end,.207,foot],[-end+.048,.248,foot],[end-.048,.248,foot],[end,.207,foot],[end,.111,foot]],.022,C.copper,4,8);
  for(let x=-end;x<end+.01;x+=end*.5){
    p.post(x,.247,foot+.12,.019,.275,C.grey,4,8,Math.PI/2);
    p.post(x,.247,foot+.232,.05,.057,C.zinc,4,8,Math.PI/2);
  }
  for(let i=0;i<17;i++){
    if(R()<.23)continue;
    const x=-2.81+i*.33,t=.192+R()*.161;
    const clip=hands.at(x,3.189,d-1.471,0,.054+R()*.037,R()*.079-.027);
    clip.box(0,0,0,.063,.092,.061,C.dark,4);
    clip.box(0,-t*.529,-.026,.183,t,.006,i%3?C.paper:salt,15);
    clip.box(.01,-.023,-.058,.047,.018,.018,C.tin,4);
    for(let j=1;j<6;j++)clip.box(0,-j*.029-.031,-.03,.072+R()*.072,.006,.003,j===1?C.red:C.hull);
  }
  for(const s of [-1,1]){
    const x=2.49*s;
    const q=hands.at(x,2.005,d-.207);
    bottleSet(q.at(s>0?0:-.79,0,0),R,7);
    const rack=p.at((half-.845)*s,1.216,d-.61);
    rack.box(0,.13,0,.383,.225,.632,C.hull,4);
    rack.box(0,.245,0,.401,.044,.659,C.zinc,4);
    for(let j=-1;j<=1;j++)rack.box(j*.114,.128,-.329,.079,.06,.032,C.black);
    rack.post(0,.436,0,.152,.352,C.tin,4,11);
    rack.post(0,.628,0,.157,.031,C.hull,4,11);
    rack.box(0,.661,0,.166,.049,.047,C.grey,4);
  }
  // Large stockpot, covered broth, strainer, prep board and stacks of
  // stoneware. Metal bands, feet and loop handles are real geometry.
  for(const [x,tall,lid] of [[-1.871,true,false],[-.927,false,true],[.359,false,false]]){
    const pot=hands.at(x,1.186,d-.682,.075*(R()-.5));
    const y=tall?.475:.289,r=tall?.286:.244;
    pot.post(0,.021,0,r+.038,.044,C.black,4,14);
    pot.lathe(0,0,0,[[r-.03,.046],[r,.083],[r,y-.025],[r+.014,y],[r+.014,y+.023,C.tin],
      [r-.02,y+.023,C.tin],[r-.02,y-.086,C.grey]],C.zinc,4,18);
    pot.ring(0,y-.1,0,r,.009,C.tin,4,17);
    for(const u of [-1,1])pot.wire([[r*u,y-.097,-.071],[(r+.082)*u,y-.09,-.061],
      [(r+.097)*u,y-.089,.051],[r*u,y-.097,.076]],.014,C.dark,4,6);
    if(lid){
      pot.lathe(0,0,0,[[r+.02,y+.018],[r+.014,y+.041],[r*.22,y+.091]],C.grey,4,15);
      pot.post(0,y+.131,0,.047,.078,C.black,15,9);
    }else{
      pot.post(0,y-.044,0,r-.021,.024,[.182,.066,.016],15,14);
      pot.wire([[0,y-.038,-.029],[r*.65,y+.128,-.043],[r,y+.236,-.046]],.012,C.tin,4);
      pot.wire([[r,y+.236,-.046],[r+.061,y+.316,-.046]],.019,C.hull,15);
      if(tall)WORLD.steam.push(pot.pt(0,y+.011,0));
    }
  }
  hands.box(1.214,1.204,d-.785,.738,.036,.416,[.512,.341,.152],13,.036);
  for(const x of [1.79,2.093,2.394])cafeCup(hands,x,1.18,d-.69,3+Math.floor(R()*4),C.chalk,1);
  const towel=hands.at(1.009,1.231,d-.84,.13);
  towel.box(0,.013,0,.216,.026,.239,C.paper,15);
  towel.box(-.065,.027,0,.014,.005,.238,C.red,15);
  for(let a=1.6-half,n=0;a<half-1.4;a+=1.3,n++){
    if(n%3===2){
      cafeCup(hands,a-.029,1.165,d-2.489,4,salt,1);
      continue;
    }
    const place=hands.at(a,1.166,d-2.4,0);
    cafeCup(place,-.337,0,-.135,1,C.tin);
    place.post(-.337,.062,-.135,.043,.004,[.116,.064,.011],10,10);
    place.post(.278,.067,-.112,.048,.134,C.dark,13,9);
    for(let j=0;j<8;j++){
      place.post(.278+R()*.051-.027,.174,-.112+R()*.05-.025,.006,.225+R()*.024,
        j%3?C.tin:C.copper,13,4,R()*.077-.039,R()*.134-.067);
    }
    for(let j=0;j<3;j++){
      const nori=place.at(-.061+.033*j,.146,.071,.3-.104*j,-.32,-.09+j*.066);
      nori.box(0,0,0,.039,.071,.006,C.green,15);
    }
    place.box(.187,.012,-.241,.094,.008,.132,C.chalk,15,-.12);
    for(let j=0;j<5;j++)place.box(.187,.018,-.211-j*.014,.055-R()*.011,.003,.006,C.grey,0,-.12);
  }
}

// Folded leaves have a real midrib and droop under their own weight.
function indoorLeaves(p,size,R){
  for(let i=0;i<23;i++){
    const l=p.at(0,size*.365,0,i*2.4+R()*.39);
    const y=size*(.37+R()*.578),dx=size*(.097+R()*.26),dip=size*(.03+R()*.29);
    const c=[.019+R()*.055,.096+R()*.158,.027+R()*.063];
    let prev;
    for(let k=0;k<=5;k++){
      const t=k*.2,z=dx*t**1.7,h=y*t-dip*t**3;
      const w= (.047+.016*(i%3))*size*Math.sin(t*Math.PI)**.79+.001;
      const v=[[-w,h+w*.33,z],[0,h,z+.017],[w,h+w*.41,z]];
      if(prev)for(let j=0;j<2;j++){
        const tint=c.map(ch=>ch*(j===0?.85:1.09)*(.41+.69*t));
        l.quad(prev[j],prev[j+1],v[j+1],v[j],tint,15,0,true);
      }
      prev=v;
    }
  }
}

function coffeeNotebook(q){
  const C=FERRIC;
  q.round(0,.011,0,.332,.021,.224,.009,C.hull,4);
  q.box(0,.022,.023,.289,.003,.105,C.black,15);
  for(let i=-5;i<=5;i++)for(let j=0;j<4;j++)
    q.box(i*.024,.025,j*.022-.011,.021,.003,.018,C.grey,15);
  q.box(0,.023,-.069,.078,.003,.061,C.grey,4);
  const screen=q.at(0,.119,.133,0,.249);
  screen.box(0,0,0,.334,.213,.012,C.hull,4);
  screen.box(0,0,-.008,.311,.19,.004,C.navy,0,0,0,0,.48);
  screen.box(0,.077,-.011,.287,.018,.002,C.grey,0,0,0,0,.529);
  screen.box(.089,-.008,-.012,.084,.129,.002,C.black,0);
  for(let j=0;j<8;j++)screen.box(-.048,.039-j*.013,-.012,.124+.041*Math.sin(j*61),.004,.002,
    j%5===2?C.cyan:C.tin,0,0,0,0,.951);
  screen.post(.091,.019,-.016,.022,.004,C.gold,0,10,Math.PI/2,0,.851);
  screen.box(.089,-.028,-.012,.06,.009,.002,C.cyan,0,0,0,0,.88);
}

function coffeeShop(p,q,shop,R){
  const {w,d,h}=shop,C=FERRIC,cm=.85,cd=d-1.8,half=w/2;
  const oak=[.217,.092,.024],cherry=[.269,.167,.073];
  // Counter apron, supply cabinets and painted tongue-and-groove walls.
  p.box(cm,.144,cd-.332,w-2.677,.159,.085,C.hull,4);
  const count=Math.ceil((w-2.7)/.127);
  for(let i=0;i<count;i++){
    p.box(cm+(i-(count-1)*.5)*.127,.622,cd-.353,.102,.847,.05,i%4?oak:cherry,13);
  }
  p.box(cm,1.028,cd-.363,w-2.61,.036,.071,C.copper,4);
  for(const side of [-1,1]){
    const shelf=p.at(side*(half-.091),0,0,-side*Math.PI/2);
    shelf.box(side*3.92,.66,0,7.765,1.19,.076,oak,13);
    for(let j=0;j<8;j++)shelf.box(side*(.61+j*.901),.663,.066,.079,1.102,.048,cherry,13);
    for(const y of [.221,1.212,3.823])shelf.box(side*4,y,.065,7.851,.096,.081,cherry,13);
    shelf.box(side*4,1.172,.11,7.83,.023,.023,C.gold,4);
    // Glazed art: concentric sound waves in a wooden frame.
    for(let j=0;j<2;j++){
      const frame=shelf.at(side*(2.197+1.927*j),2.44,.068);
      frame.box(0,0,0,1.458,1.728,.136,C.dark,13);
      frame.box(0,0,.074,1.389,1.65,.028,C.chalk,15);
      frame.box(0,0,.101,1.247,1.524,.034,j?C.navy:C.oxide,15);
      frame.post(.123,.279,.128,.291,.02,C.gold,15,26,Math.PI/2);
      for(let k=0;k<17;k++){
        const y=.138+.214*Math.sin(k*.453+j)+.147*(.5+R());
        frame.box(-.531+k*.066,y*.5-.666,.139,.048,y,.026,j?C.sage:C.copper);
      }
      for(let k=0;k<3;k++)frame.box(0,.039-k*.036,.151,1.12-k*.19,.008,.013,C.tin,0);
    }
  }
  // Lit cubbies either side of the price board and coffee-bean jars.
  for(const side of [-1,1]){
    const sx=cm+2.491*side;
    p.box(sx,2.104,d-.131,1.197,2.64,.128,[.061,.034,.014],13);
    for(let j=0;j<4;j++){
      const y=1.31+j*.521;
      p.box(sx,y,d-.287,1.247,.052,.384,cherry,13);
      p.box(sx,y-.033,d-.459,1.145,.019,.039,C.gold,0,0,0,0,.38);
      for(let k=-2;k<=2;k++){
        if((k+j)%5===1)continue;
        const jar=q.at(sx+k*.207,y+.026,d-.333);
        const len=.221+.123*R();
        jar.post(0,len*.5,0,.079,len,C.dark,10,8);
        jar.post(0,len*.57,0,.081,.087,k%2?C.tin:C.chalk,15,8);
        jar.post(0,len,0,.084,.032,C.copper,4,8);
      }
    }
  }
  // Espresso machine. Steam arm, pressure gauges, group heads and drip tray.
  const press=q.at(cm+1,1.087,cd-.211);
  press.box(0,.037,-.083,.753,.046,.166,C.zinc,4);
  press.box(0,.157,.004,.654,.224,.059,C.black,4);
  for(let j=-13;j<=13;j++)press.box(j*.026,.062,-.086,.013,.009,.114,C.hull,4);
  for(const side of [-1,1]){
    const x=.186*side;
    press.post(x,.217,-.059,.062,.072,C.grey,4,12);
    press.post(x,.177,-.059,.041,.031,C.zinc,4,10);
    press.post(x,.156,-.059,.009,.021,C.tin,4,6);
    press.post(x,.348,.007,.058,.042,C.hull,4,14,Math.PI/2);
    press.post(x,.348,-.021,.047,.015,C.paper,15,14,Math.PI/2);
    press.box(x+.011,.351,-.032,.042,.004,.009,C.red,0,0,0,.68);
    press.wire([[x,.188,-.076],[x+.04*side,.18,-.167],[x+.05*side,.179,-.207]],.014,C.rubber,15);
    cafeCup(press,x,.069,-.069,1,C.chalk);
    for(let j=0;j<3;j++)cafeCup(press,x-.119+j*.113,.441,.199,2,C.chalk);
  }
  press.wire([[-.321,.281,.011],[-.39,.223,-.083],[-.426,.167,-.077],[-.442,.089,-.081]],.014,C.tin,4);
  // Real transparent pastry case. The front and back rims support the pane.
  const box=q.at(cm-.9,1.089,cd);
  for(const a of [-1,1]){
    for(const s of [-1,1])box.box(a*.65,.211,s*.3,.036,.463,.036,C.zinc,4);
    box.box(0,.436,a*.297,1.328,.047,.056,C.hull,4);
    box.box(0,.036,a*.297,1.328,.064,.051,C.grey,4);
  }
  box.box(0,.198,0,1.243,.014,.573,C.tin,4);
  box.box(0,.399,-.181,1.21,.02,.037,C.chalk,0,0,0,0,.681);
  for(let j=0;j<5;j++){
    const c=j%2?C.copper:cherry;
    box.lathe(-.479+j*.229,.204,0,[[.052,0],[.081,.027],[.079,.066],[.052,.084]],c,15,9);
    box.post(-.479+j*.229,.298,0,.042,.022,C.chalk,15,9);
  }
  for(const side of [-1,1]){
    p.light(cm+1.837*side,2.103,d-1.269,3.9,[1.457,.879,.515],'cafe',1.36);
    p.light(side*2.3,1.743,2.306,2.985,[.851,.538,.291],'cafe',1.1);
  }
}

function musicBar(p,q,shop,R){
  const {w,d,h}=shop,C=FERRIC,half=w/2,ca=half-2.2;
  const ink=[.053,.025,.043],wine=[.267,.037,.056];
  p.box(0,.58,d-.127,w-.23,1.02,.134,[.128,.063,.031],13);
  p.box(0,1.091,d-.172,w-.21,.067,.144,C.copper,4);
  p.box(-.494,2.41,d-.076,2.984,1.088,.024,C.hull,4);
  // Acoustic strips around the tuner. The cabinet edge carries a fine
  // thread of pink underlighting, interrupted by the mounting channels.
  for(const s of [-1,1]){
    const x=-.51+s*2.784;
    p.box(x,2.467,d-.146,2.606,2.624,.16,ink,15);
    for(let j=-7;j<=7;j++){
      const z=d-.23-.07*R();
      p.box(x+.16*j,2.463,z,.051,2.632,.108,j%3?C.dark:C.copper,13);
      if(j%4===1)p.box(x+.16*j+.049,2.443,z-.039,.014,1.778,.022,[.772,.158,.274],0,0,0,0,.411);
    }
    for(let i=0;i<2;i++){
      const pl=q.at(x+s*.11,2.016+i*.916,d-.426);
      pl.box(0,0,.035,1.089,.887,.082,C.hull,4);
      pl.box(0,0,-.019,1.048,.841,.046,s<0?wine:C.navy);
      pl.post(0,0,-.049,.348,.027,C.black,15,26,Math.PI/2);
      for(let j=0;j<5;j++)pl.ring(0,0,-.064,.168+j*.033,.003,C.grey,4,26,Math.PI/2);
      pl.post(0,0,-.069,.103,.021,i?C.copper:C.gold,4,16,Math.PI/2);
      pl.post(0,0,-.083,.021,.013,C.hull,4,8,Math.PI/2);
      pl.box(.421,.182,-.049,.128,.064,.023,C.chalk,15);
    }
    p.box(-.5+s*1.42,2.393,d-.159,.029,.851,.072,wine,0,0,0,0,.654);
    p.light(-.5+s*1.821,3.171,d-.877,4.253,[1.941,.254,.402],'bar',.857);
    // Flush drop-in speakers, angled down. Dual concentric cones.
    const sound=p.at(s*(half-1.103),3.541,d-.637,-s*.32,-.242);
    sound.box(0,0,0,.623,.911,.402,C.black,15);
    sound.box(0,.088,.239,.546,.58,.097,C.hull,4);
    for(const y of [-.165,.212]){
      const r=y>0?.109:.196;
      sound.post(0,y,-.198,r,.048,C.grey,4,13,Math.PI/2);
      sound.post(0,y,-.226,r-.023,.019,C.black,15,13,Math.PI/2);
      sound.post(0,y,-.236,r*.31,.022,C.hull,4,8,Math.PI/2);
    }
    sound.post(0,.569,.134,.022,.428,C.hull,4,6);
  }
  const tap=q.at(ca+.202,1.525,2.602);
  tap.post(0,0,.25,.075,.754,C.copper,4,12,Math.PI/2);
  for(let j=0;j<3;j++){
    const q=tap.at(-.085,0,.25*j);
    q.wire([[.061,0,0],[0,0,0],[-.056,-.022,0],[-.066,-.088,0]],.019,C.zinc);
    q.post(-.009,.021,0,.062,.054,C.tin,4,11,0,Math.PI/2);
    q.post(-.04,.021,0,.047,.016,j%2?C.red:C.navy,0,11,0,Math.PI/2);
    q.post(0,.104,0,.013,.107,C.zinc,4,6);
    q.post(0,.177,0,.022,.084,C.black,15,8);
  }
  for(let j=0;j<5;j++){
    const a=1.91+j*1.264;
    p.box(ca-.319,.593,a,.036,.867,.082,C.copper,4);
    p.box(ca-.321,.188,a,.052,.056,.106,C.gold,4);
    if(j>1)bottleSet(q.at(ca+.248,1.103,a,-Math.PI/2),R,3);
  }
  for(let i=0;i<2;i++){
    const dz=2.21+i*2.3;
    p.light(-half+.992,1.603,dz,2.392,[1.614,.718,.327],'bar',1.18);
    const t=q.at(-half+.96,.749,dz);
    t.post(0,.009,-.059,.139,.021,C.copper,4,12);
    t.post(0,.019,-.059,.113,.011,C.black,15,12);
    t.post(.245,.005,-.109,.082,.011,C.tin,15,8);
    t.post(.249,.068,-.11,.044,.119,C.navy,10,9);
    t.box(-.427,.107,.216,.242,.23,.037,ink,13);
    t.box(-.427,.127,.189,.184,.041,.015,C.gold,4);
  }
  p.light(ca,2.261,2.786,3.926,[1.297,.491,.272],'bar',.97);
}

function medicalPanel(ctx,bed){
  const white='#e3e4dc',ink='#113039',teal='#247773',red='#bd4c2b';
  const block=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  function line(s,x,y,sz,c,max=441){
    ctx.font='700 '+sz+'px "Quiver Cn",sans-serif';ctx.fillStyle=c;ctx.fillText(s,x,y,max);
  }
  block(0,0,512,512,white);block(0,0,512,128,teal);
  block(37,53,71,20,white);block(62,27,21,72,white);
  line('ARC MEDICAL',136,82,52,white,355);
  line('ISOLATION',34,184,42,ink);line('BAY',34,222,33,ink);
  line(bed,31,417,211,ink,249);block(296,155,5,279,teal);
  for(let k=0;k<6;k++){
    block(327,159+k*46,26,26,k<4?teal:red);
    block(371,162+k*46,k%2?98:116,6,ink);block(371,174+k*46,65,5,ink);
  }
  block(0,452,512,60,red);line('STAFF  ACCESS  ONLY',42,495,34,white);
}
function labFixtures(p,q,shop,R){
  const C=FERRIC,{w,d,h,type}=shop,half=w/2,cd=d/2+.3;
  const medical=type==='clinic',white=[.626,.613,.548],paint=[.09,.213,.208];
  for(const side of [-1,1]){
    const wall=p.at(side*(half-.082),0,0,-side*Math.PI/2);
    wall.box(side*d*.5,.239,.026,d-.187,.36,.053,C.grey,4);
    for(const y of [1.571,3.14,3.422]){
      wall.box(side*d*.5,y,.026,d-.216,.127,.073,C.zinc,4);
      wall.box(side*d*.5,y,.068,d-.342,.063,.019,paint);
    }
    for(let j=0;j<5;j++)wall.box(side*(.63+j*1.606),2.178,.017,.026,4.129,.024,C.grey,4);
    const plate=wall.at(side*1.802,2.291,.073);
    const num=side<0?'02':'01';
    plate.box(0,0,0,.868,.933,.042,C.hull,4);
    plate.label(0,0,.03,.816,.898,'ward'+num,c=>medicalPanel(c,num),.469);
    if(medical){
      const bed=q.at(side*(half-1.2),.716,d*.5+.5);
      bed.round(0,.061,.723,.647,.126,.364,.053,white,15,side*.061,-.112);
      bed.box(0,.013,-.384,.963,.038,1.232,paint,15);
      bed.box(0,.034,-.81,.97,.011,.079,C.tin,15);
      for(const t of [-1,1]){
        bed.wire([[t*.477,-.107,-.868],[t*.498,.122,-.816],[t*.501,.147,-.778],
          [t*.501,.147,.27],[t*.476,.091,.365],[t*.476,-.094,.397]],.021,C.zinc,4);
        for(let j=0;j<4;j++)bed.post(t*.501,.037,-.709+j*.286,.013,.211,C.tin,4,6);
        bed.box(t*.469,-.032,-.999,.072,.229,.087,C.grey,4);
      }
      const stand=bed.at(side*.441,0,.805);
      stand.post(0,.444,0,.019,1.88,C.zinc,4,8);
      stand.post(0,1.194,0,.012,.829,C.tin,4,8);
      stand.post(0,1.596,0,.011,.344,C.zinc,4,6,0,Math.PI/2);
      stand.round(-side*.114,1.428,0,.112,.226,.052,.022,[.388,.451,.399],15);
      stand.box(-side*.114,1.412,-.027,.074,.062,.01,C.chalk);
      stand.box(-side*.114,1.425,-.034,.064,.011,.005,C.red);
      stand.wire([[-side*.112,1.302,0],[-side*.108,1.023,-.029],[0,.796,-.051],[.024,.372,-.144],
        [-side*.018,.177,-.421],[-side*.112,.096,-.599]],.006,C.tin,15,4);
      const panel=wall.at(side*4.66,1.946,.116);
      panel.box(0,0,0,2.184,.388,.221,white,15);
      panel.box(0,0,.124,2.07,.319,.036,C.grey,4);
      for(let j=-3;j<=3;j++){
        panel.box(j*.262,.017,.15,.186,.204,.068,C.chalk,15);
        panel.post(j*.262,.017,.191,.063,.035,j%2?C.red:C.navy,4,8,Math.PI/2);
        panel.post(j*.262,.017,.213,.03,.019,C.black,15,8,Math.PI/2);
      }
      for(let j=0;j<3;j++)panel.sag([.26*j,0,.219],[-.888+j*.272,.003,.22],.415+j*.092,.008,
        j===0?C.black:j===1?C.green:C.rubber,15,14,.046);
      const track=p.at(side*3.227,h-.181,4.466);
      track.box(0,0,0,.073,.094,3.976,C.tin,4);
      for(let i=-3;i<=3;i++)track.ring(0,-.074,1.358+i*.091,.059,.011,C.grey,4,8,Math.PI/2);
      for(let i=0;i<14;i++){
        const q=i*.049,z=1.021+q;
        const x=-.09*Math.cos(i*1.024),b=-.09*Math.cos((i+1)*1.024);
        const y=-3.519+.036*Math.sin(i);
        track.quad([x,-.121,z],[b,-.121,z+.049],[b,y,z+.049],[x,y,z],
          i%4===1?[.283,.394,.355]:[.363,.411,.386],15,0,true);
      }
      p.light(side*3.32,2.694,4.536,4.882,[.638,1.306,1.163],type,1.169);
    }else{
      const arm=q.at(.91*side,2.6,cd+.1);
      arm.post(0,0,0,.128,.296,C.zinc,4,11,Math.PI/2);
      arm.post(0,0,-.153,.107,.022,C.black,15,11,Math.PI/2);
      arm.post(0,0,-.174,.07,.027,C.copper,4,9,Math.PI/2);
      for(let k=0;k<3;k++){
        const u=(.108+k*.049)*side;
        arm.sag([u,0,0],[-.616*side,1.49,.16],.286+k*.083,.017,k===0?C.red:C.black,15,10);
        arm.sag([u,0,0],[-.378*side,-.9,-.4],.059+k*.087,.014,k===1?C.amber:C.grey,15,10);
        arm.post(u,0,0,.029,.107,C.hull,4,7,0,Math.PI/2);
      }
      p.light(side*1.1,2.314,cd-.304,3.453,[.744,1.258,1.067],type,.914);
    }
  }
}

function receptionDesk(p,q,shop,R){
  const {w,d}=shop,C=FERRIC,a=-1.2,z=d-2.2;
  const desk=q.at(a,1.145,z);
  desk.label(-.8,.205,.061,.373,.219,'check-in',ctx=>{
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
    const title=(x,y,text,c,h)=>{ctx.fillStyle=c;ctx.font='700 '+h+'px "Quiver Cn",sans-serif';ctx.fillText(text,x,y)};
    const ivory='#dfce96',ink='#1c2323',gold='#b6a066';
    rect(0,0,512,512,ink);rect(0,0,512,82,gold);
    title(22,57,'ORBIT    /    FRONT DESK',ink,43);
    title(22,137,'ROOM            KEY           STATUS',ivory,32);
    for(let n=0;n<6;n++){
      const y=159+n*56;
      rect(22,y,466,2,gold);
      title(26,y+41,String(307+n),ivory,32);
      title(163,y+41,'0'+(n+1),ivory,32);
      title(316,y+41,n===2?'HOLD':'VACANT',n===2?'#df7951':'#78b68c',32);
    }
  },.944,Math.PI);
  // Luggage tag book and stamped room cards.
  desk.box(-.211,.013,-.121,.427,.029,.341,C.dark,15,.13);
  for(const s of [-1,1]){
    const page=desk.at(-.212+s*.106,.028,-.121,.13);
    page.box(0,.006,0,.193,.014,.323,C.paper,15);
    for(let j=0;j<16;j++)page.box(0,.014,-.123+j*.016,.153,.002,.004,j===1?C.red:C.tin);
  }
  desk.post(.607,.003,-.101,.069,.013,C.copper,4,14);
  desk.post(.607,.071,-.101,.017,.051,C.gold,4,10);
  desk.post(.607,.101,-.101,.03,.017,C.tin,4,10);
  desk.box(1.08,.021,-.057,.309,.039,.223,C.copper,4);
  desk.box(1.08,.093,-.057,.253,.154,.021,C.hull,4);
  for(let j=-2;j<=2;j++)desk.box(1.087+j*.041,.131,-.073,.037,.062,.016,j%2?C.chalk:C.tin);
  // Service clocks on the woodwork and signage lighting.
  for(const side of [-1,1]){
    const clock=q.at(a+side*2.046,3.524,d-.239);
    clock.post(0,0,0,.218,.103,C.gold,4,24,Math.PI/2);
    clock.post(0,0,-.052,.191,.018,C.paper,15,24,Math.PI/2);
    for(let j=0;j<12;j++)clock.at(0,0,0,0,0,j*TAU/12).box(0,.167,-.068,.011,.03,.009,C.black);
    clock.box(.059,.016,-.077,.144,.012,.01,C.dark,15,0,0,.238);
    clock.box(-.014,.071,-.089,.011,.156,.008,C.black,15,0,0,.217);
    p.light(a+side*2.025,2.33,d-.627,3.497,[1.342,.942,.427],'hotel',.882);
  }
}
