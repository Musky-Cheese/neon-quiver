// Records refer to the original seeded lots. Local +Z faces the cross street.
// All conspicuous outlines stay in the long-range group. Small fasteners,
// service gear and papers only stream near the player.
function residentialDetail(){
  for(const row of STREET_DETAIL.homes){
    const {x,z,yaw,open,burnt}=row;
    const s=new Site(x,0,z,yaw,'structure'),p=new Site(x,0,z,yaw);
    const R=mulberry(Math.round(14912*x-17421*z));
    if(!burnt)residentialRoof(s,p,row,R);
    if(open)cottageInterior(s,p,row,R);
    else {
      residentialWalls(s,p,row,R);
      householdUtilities(s,p,row,R);
      dressDoorstep(p.at(0,0,row.d/2),row);
    }
  }
  overheadService();
  // A tree on the seam between driveway and pavement needs an actual
  // opening. Seat a split, cast-iron grate over a shallow soil bed.
  for(const t of WORLD.treeSpots){
    if(t.lakeMaple||Math.abs(t.x)>11||t.z<99||t.z>155)continue;
    const p=new Site(t.x,0,t.z),M=FERRIC;
    p.lathe(0,0,0,[[.704,.005],[.704,.035],[.68,.056,M.tin],[.644,.056],[.632,.041],[.224,.041,M.black]],M.dark,4,40);
    p.post(0,.032,0,.242,.033,[.039,.026,.014],0,24);
    for(const r of [.254,.407,.592])p.ring(0,.056,0,r,.012,M.hull,4,32);
    for(let i=0;i<48;i++){
      const s=p.at(0,0,0,i*TAU/48);
      s.box(0,.052,.444,i%3===0?.043:.024,.018,.409,i%7===3?M.dark:M.hull,4);
      if(i%6===0)s.post(0,.065,.622,.017,.015,M.zinc,4,6);
    }
  }
}
function homePane(p,x,y,z,w,h,lit,R){
  const g=p.g,start=g.n,seed=[lit?1:.018,R(),R()];
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]])
    g._vert(p.root,x+(u-.5)*w,y+(v-.5)*h,z,0,0,1,seed,u,39+v*.25);
  g.i.push(start,start+1,start+2,start,start+2,start+3);
}
function residentialRoof(s,p,row,R){
  const {w,d,h,rise:r,chimney,open}=row,C=FERRIC;
  const extension=open?.62:.5,z=d*.5+extension,ex=w*.5+(open?.4:.3);
  const theta=Math.atan2(r,z),length=Math.hypot(r,z);
  const col=[[.089,.081,.072],[.112,.049,.029],[.071,.079,.078],[.144,.146,.142]][Math.floor(R()*4)];
  const terra=R()<.194;
  for(const side of [-1,1]){
    const edge=side*z,t=theta*side;
    s.box(0,h+r/2+.044,edge*.5,2*ex+.132,.089,length+.186,col,terra?28:38,0,t);
    // Under-eave boards, valley strip and gathering gutter.
    s.box(0,h-.074,edge,2*ex+.082,.213,.138,C.hull,4);
    s.box(0,h-.107,edge+side*.091,2*ex+.049,.152,.187,C.grey,4);
    s.box(0,h-.042,edge+side*.101,2*ex+.064,.031,.206,C.zinc,4);
    s.box(0,h-.024,edge-side*.217,2*ex-.044,.082,.449,[.24,.208,.167],13);
    const pad=p.at(0,h-.107,edge+side*.189);
    for(let j=0;j<9;j++)pad.box((j-4)*(ex/4.18),-.008,0,.046,.173,.044,C.hull,4);
    for(const u of [-1,1]){
      const x=u*(ex+.049);
      s.box(x,h+r/2,edge*.5,.123,.188,length+.199,C.hull,4,0,t);
      p.box(x+u*.042,h+r/2+.046,edge*.5,.052,.125,length+.183,C.zinc,4,0,t);
    }
    if(!open){
      const dx=(w*.5-.138)*(side===1?1:-1);
      const fx=edge-side*.429;
      p.wire([[dx,h-.102,edge],[dx,h-.187,edge-.078*side],[dx,h-.228,fx],[dx,h-.437,fx]],.061,C.grey,4,8);
      if(side<0){
        s.post(dx,(h-.301)/2+.081,fx,.046,h-.198,C.grey,4,7);
        p.wire([[dx,.398,fx],[dx,.201,fx],[dx,.126,fx-.061],[dx,.101,fx-.258]],.051,C.grey,4,8);
      }
      for(let y=.732;y<h-.183;y+=1.348){
        p.post(dx,y,fx,.068,.068,C.zinc,4,7);
        p.box(dx,y,fx,.185,.041,.139,C.grey,4);
      }
    }
  }
  // Bent aluminium ridge runs just above the meeting point.
  for(const u of [-1,1])s.box(0,h+r+.087,.106*u,2*ex+.23,.059,.277,C.grey,4,0,u*theta);
  for(let i=-3;i<=3;i++)p.box(i*ex/3.15,h+r+.127,0,.022,.022,.127,C.tin,4);
  if(chimney){
    const stack=s.at(w*.28,h+r*.7+.9,-.5);
    const brick=[.247,.098,.041];
    stack.box(0,-.337,0,.658,.729,.658,brick,16);
    stack.box(0,.011,0,.764,.108,.764,C.grey,16);
    stack.box(0,.126,0,.578,.128,.578,C.dark,16);
    for(const v of [-1,1]){
      stack.post(v*.143,.271,0,.109,.284,brick,16,9);
      stack.post(v*.143,.389,0,.128,.061,C.hull,4,9);
      stack.post(v*.143,.423,0,.074,.012,C.black,0,8);
    }
    const seal=p.at(w*.28,h+r*(1-.5/z),-.5);
    seal.box(0,.07,0,.849,.099,.831,C.hull,4,0,-theta);
    seal.box(0,.142,0,.747,.051,.757,C.zinc,4,0,-theta);
  }
  // Aerial mast and its stand-off bracket on selected gables. Separate
  // clamps and a sagging feeder keep the roof edge from reading as a block.
  if(R()<.53){
    const x=-(w*.29),y=h+r*(1-.97/z);
    const mast=s.at(x,y,-.97);
    const len=1.731+R()*.961;
    mast.box(0,.117,0,.373,.139,.381,C.hull,4,0,-theta);
    mast.post(0,len*.5,0,.026,len,C.grey,4,6);
    const head=mast.at(0,len-.136,0,R()*.886-.55,0,(R()-.5)*.251);
    head.box(0,0,0,1.65,.023,.026,C.grey,4);
    for(let j=-3;j<=4;j++)head.box(j*.194-.092,.021,0,.016,.016,.57+(j+3)*.104,C.zinc,4);
    head.box(.519,0,0,.107,.086,.121,C.hull,4);
    p.wire([[x,y+len-.171,-.97],[x+.081,y+len-.161,-.804],[x+.104,y+.238,-.776],[x+.133,y+.072,-.729]],.011,C.black,15,5);
    for(let u of [-1,1])s.beam([x,y+.603,-.97],[x+.244*u,y-.136,-1.468],.023,.023,C.grey);
  }
  if(!open)for(const side of [-1,1]){
    const vent=p.at((ex+.007)*side,h+r*.384,0,Math.PI*side/2);
    vent.box(0,0,0,.929,.583,.057,C.grey,4);
    vent.box(0,0,.046,.845,.498,.047,C.black,15);
    for(let j=-2;j<=2;j++)vent.box(0,j*.096,.104,.858,.041,.128,C.tin,4,0,.321);
    vent.box(0,.331,.071,1.04,.052,.182,C.hull,4);
  }
}
function residentialWalls(s,p,row,R){
  const C=FERRIC,{x,z,yaw,w,d,h,burnt,boarded,trim,garage}=row;
  const inset=d/2,half=w/2;
  for(const side of [-1,1]){
    const front=s.at(0,0,inset*side,side===1?0:Math.PI);
    const detail=p.at(0,0,inset*side,side===1?0:Math.PI);
    for(const u of [-1,1]){
      const sx=u*(half-.049);
      front.box(sx,h*.5,.031,.137,h-.241,.086,burnt?C.dark:trim,13);
      const sideframe=s.at(u*(half+.022),0,side*(inset-.068),u*Math.PI/2);
      sideframe.box(0,h*.5,0,.142,h-.234,.044,burnt?C.hull:trim,13);
    }
    front.box(0,.518,.095,w+.212,.116,.204,burnt?C.dark:C.grey,16);
    detail.box(0,.586,.096,w+.214,.021,.227,C.hull,4);
    for(let j=-3;j<=3;j++){
      const x=j*(w/7);
      detail.box(x,.277,.157,.013,.414,.011,C.hull);
      if(Math.abs(j)===2){
        detail.box(x+.419,.268,.165,.439,.177,.019,C.dark);
        for(let k=-1;k<=1;k++)detail.box(x+.419,.27+k*.046,.195,.394,.024,.044,C.grey,4);
      }
    }
    if(burnt)continue;
    const floors=h>4?[1.685,4.387]:[1.685];
    for(const floor of floors)for(const u of [-1,1]){
      const a=u*(half-1.382);
      const lit=!boarded&&pHash(x,(z+Math.cos(yaw))*u,floor*103)<.22;
      if(side>0){
        homePane(front,a,floor,.127,1.465,1.289,lit,R);
        for(const t of [-1,1]){
          detail.box(a+t*.797,floor,.123,.048,1.48,.061,trim,13);
          detail.box(a+t*.661,floor+.69,.123,.271,.05,.083,C.grey,4);
        }
        detail.box(a,floor+.784,.136,1.883,.078,.278,trim,13,0,.081);
        if(boarded&&floor<2){
          detail.box(a,floor,.298,1.833,.103,.055,C.dark,13,0,0,u*.321);
          for(const m of [-1,1])for(let n=0;n<3;n++)
            detail.post(a+m*.769,1.227+n*.391,.262,.017,.017,C.zinc,4,6,Math.PI/2);
        }
        if(garage!==u||floor>2){
          const plane=s.at(u*(half+.124),floor,0,u*Math.PI/2);
          homePane(plane,0,0,0,1.936,1.239,lit,R);
          plane.box(0,.217,.015,1.981,.054,.073,trim,13);
        }
      }else{
        // The street approaching the fuel stop sees the backs of these lots.
        const deck=front.at(a,floor,.066),q=detail.at(a,floor,.201);
        deck.box(0,0,0,1.674,1.471,.151,C.hull,13);
        homePane(deck,0,0,.081,1.49,1.281,(R()<.16&&!boarded),R);
        for(const t of [-1,1])deck.box(.781*t,0,.103,.078,1.393,.083,trim,13);
        deck.box(0,0,.113,.062,1.325,.061,trim,13);
        deck.box(0,.22,.113,1.526,.063,.067,trim,13);
        deck.box(0,-.739,.088,1.887,.104,.29,C.tin,16);
        deck.box(0,.728,.113,1.779,.064,.177,C.grey,4);
        if(!boarded||floor>2)continue;
        for(let t=-2;t<=2;t++)if(R()>.251)q.box(0,.251*t,.016,1.791,.206,.054,[.22,.141,.066],13,0,0,(R()-.5)*.158);
      }
    }
    if(side<0){
      front.box(0,1.231,.047,1.113,2.184,.074,[.106,.107,.086],13);
      for(let i=0;i<5;i++)detail.box(0,.498+i*.165,.095,.896,.124,.029,C.hull,13);
      front.box(0,2.421,.194,1.457,.108,.672,trim,4,0,.227);
      detail.box(.403,1.047,.143,.164,.047,.068,C.tin,4);
      homePane(front,0,1.747,.094,.792,.731,false,R);
      for(const u of [-1,1]){
        front.box(u*.593,1.176,.055,.073,2.298,.129,trim,13);
        detail.box(u*.214,1.744,.101,.033,.732,.035,C.grey,4);
      }
    }
  }
  if(!burnt){
    const face=p.at(0,0,inset);
    face.cover(0,3.14,1.11,3.48,2.11);
    const c=pHash(x,z+Math.cos(yaw),13)<.5?C.green:C.copper;
    for(const u of [-1,1]){
      face.beam([u*1.399,2.397,1.569],[u*.879,2.953,1.569],.072,.096,trim,13);
      face.beam([u*1.399,2.589,1.571],[u*1.399,2.948,1.021],.074,.084,trim,13);
      face.box(u*1.411,2.763,.823,.109,.063,1.748,c,13);
      face.box(u*1.399,2.691,1.581,.184,.091,.174,trim,13);
      for(let i=0;i<6;i++)face.box(1.514*u,1.021,.206+i*.238,.049,.542,.042,trim,13);
      for(let j=0;j<5;j++)face.box(u*.315,.939+j*.326,.092,.036,.279,.057,C.copper,13);
    }
    face.box(0,3.151,1.11,3.484,.058,2.114,C.grey,4,0,.034);
    for(let i=-5;i<=5;i++)face.box(i*.32,3.189,1.111,.021,.037,2.099,C.hull,4,0,.034);
    face.box(0,.716,1.156,1.103,.021,.626,C.dark,15);
    for(let j=0;j<7;j++)face.box(0,.729,.967+j*.063,.957,.006,.032,C.copper,15);
    face.box(-.188,1.482,.101,.278,.067,.041,C.tin,4);
    face.box(-.188,1.49,.124,.204,.022,.011,C.dark,15);
    face.box(.367,1.432,.133,.092,.167,.046,C.grey,4);
    face.post(.357,1.462,.162,.026,.029,C.tin,4,8,Math.PI/2);
    face.box(-.658,1.402,.058,.087,.164,.085,C.black,15);
    face.post(-.658,1.449,.105,.021,.018,C.tin,4,8,Math.PI/2);
    face.post(-.658,1.374,.098,.022,.022,C.chalk,0,9,Math.PI/2,0,.471);
    face.box(.864,2.09,.211,.117,.261,.061,[1,.64,.298],0,0,0,0,.599);
    face.light(.857,2.111,.57,3.017,[.716,.387,.191],'porch',1.604);
    face.light(-.547,1.939,2.237,5.214,[.081,.103,.131],'porch',15.2);
  }
}

// Metal house numbers are raised just off the enamel. The two side fasteners
// become the end stops for the mailbox flap.
function housePlate(p,value){
  const C=FERRIC,chars=String(value),w=.226,h=.086;
  p.box(0,0,0,w,h,.012,C.hull,4);
  p.box(0,0,.007,w-.01,h-.009,.007,C.green,11);
  for(let j=0;j<chars.length;j++){
    const n=+chars[j],x=(j-(chars.length-1)*.5)*.048;
    const bars=[119,36,93,109,46,107,123,37,127,111][n];
    for(let i=0;i<7;i++){
      if(!(bars&(1<<i)))continue;
      const line=i%3===0;
      p.box(x+(line?0:(i%3===1?-.016:.016)),
        (.03-.03*Math.floor(i/3))-(line?0:.015),.013,line?.029:.005,.005+(line?0:.019),.005,C.chalk);
    }
  }
  for(const side of [-1,1])p.post(side*.098,0,.014,.006,.008,C.zinc,4,6,Math.PI/2);
}

function householdUtilities(s,p,row,R){
  const C=FERRIC,{w,d,h,burnt,boarded,gs,garage,trim}=row;
  const front=d/2,half=w/2;
  const gate=front+4.4,num=100+STREET_DETAIL.homes.indexOf(row)*3;
  const box=p.at(.975,1.098,gate);
  if(R()<.713){
    const enamel=R()<.322?C.oxide:boarded?C.dark:C.green;
    box.box(0,.115,0,.323,.207,.267,enamel,4);
    box.box(0,.168,.148,.241,.035,.026,C.black,15);
    box.box(0,.242,.03,.357,.041,.357,C.grey,4,0,.242);
    box.box(0,.025,.134,.296,.021,.038,C.copper,4);
    box.box(.161,.197,0,.024,.253,.033,C.grey,4,0,-.238);
    box.box(.165,.311,.014,.025,.071,.126,C.red,4,0,-.238);
    housePlate(box.at(0,.087,.147),num);
    if(R()<.364)box.box(-.04,.171,.189,.119,.009,.127,C.paper,15,.087,.313);
  }
  if(garage){
    const x=garage*(w/2+1.9),frame=s.at(x,0,-.5+1);
    // The exposed side of the garage faces the pavement on the avenue
    // lots. Close the slab edge and give the water a path to the drain.
    const side=p.at(x+garage*1.803,0,.5,garage*Math.PI/2);
    const soot=[.063,.057,.051],grout=[.198,.193,.179];
    side.box(0,.153,0,5.985,.286,.116,soot,16);
    side.box(0,.299,.006,6.007,.035,.149,grout,16);
    side.box(0,2.891,.025,6.083,.106,.12,C.dark,4);
    side.post(0,2.907,.107,.075,6.093,C.grey,4,9,0,Math.PI/2);
    const pipe=side.at(2.704*garage,0,.085);
    pipe.wire([[0,2.919,0],[0,2.748,0],[-.087,2.621,.041],[-.087,.23,.041],
      [-.087,.121,.148],[-.087,.094,.22]],.041,C.zinc,4,8);
    for(const y of [.441,1.417,2.53]){
      pipe.box(-.087,y,-.011,.187,.028,.085,C.dark,4);
      pipe.post(-.087,y,.041,.048,.039,C.hull,4,9);
    }
    const vent=side.at(-1.826*garage,2.298,.024);
    vent.box(0,0,0,.869,.47,.068,C.hull,4);
    vent.box(0,0,.041,.792,.397,.014,C.black);
    for(let i=-3;i<=3;i++)vent.box(0,i*.051,.082,.768,.024,.082,C.grey,4,0,.543);
    for(const s of [-1,1])for(const t of [-1,1])vent.post(s*.406,t*.201,.041,.011,.015,C.zinc,4,6,Math.PI/2);
    for(let i=0;i<4;i++){
      const clip=side.at(-2.31+i*1.492,2.723,.031);
      clip.box(0,0,0,.044,.264,.079,C.hull,4);
    }
    side.sag([-2.93,2.81,.107],[2.78,2.738,.102],.261,.012,C.rubber,15);
    // Local origins for the house and garage differ by half a metre.
    frame.box(0,3.017,0,3.84,.137,6.293,C.grey,4);
    frame.box(0,3.113,0,3.694,.062,6.176,[.137,.119,.104],16);
    for(const u of [-1,1]){
      frame.box(u*1.846,3.08,0,.042,.113,6.268,C.tin,4);
      const end=p.at(x,0,.5+u*3.043,u>0?0:Math.PI);
      end.box(0,2.922,.04,3.598,.083,.162,C.hull,4);
      if(u>0){
        end.box(0,2.64,.076,.425,.149,.118,C.grey,4);
        end.box(0,2.639,.146,.388,.103,.041,C.chalk,0,0,0,0,burnt?.017:.287);
        for(let i=-1;i<=1;i++)end.box(i*1.244,.944,.044,.056,1.462,.078,C.grey,4);
      }else{
        end.box(0,1.14,.016,1.342,2.285,.107,C.hull,4);
        end.box(0,1.125,.076,1.216,2.145,.043,C.sage,11);
        end.box(.507,1.069,.137,.163,.051,.072,C.tin,4);
        for(let j=0;j<6;j++)end.box(0,1.41+j*.082,.124,.741,.042,.057,C.dark,4,0,.213);
      }
    }
  }
  if(burnt){
    // Warped rafters punctuate the ruined silhouette. Restore the physical
    // threshold on the charred houses without closing a street opening.
    for(let i=0;i<6;i++){
      const x=(i-2.5)*w*.173;
      const peak=h+.89+R()*1.058;
      const end=[x,peak,R()-.5],char=[.026,.019,.013];
      for(const side of [-1,1])s.beam([x,h-.043,side*(front+.261)],end,.111,.142,char,13);
      if(i<3)p.beam([x,h,front+.241],[x+.142,peak-.411,.976],.079,.125,C.dark,13);
    }
    p.sag([-.953,h-.127,front+.164],[2.081,h-.124,front+.117],.831,.018,C.black,15,12,.125);
    p.sag([-.953,h-.127,front+.153],[2.081,h-.124,front+.114],.642,.01,C.copper,15,10,.09);
    for(let i=0;i<24;i++){
      const a=i%2?-1:1,x=a*(1.698+R()*1.907);
      const width=.043+R()*.133,z=front+.506+R()*1.817;
      const thick=.036+R()*.041,len=.062+.761*R(),yaw=R()*6.2,tilt=R()*.06;
      p.box(x,.011+(thick+len*Math.sin(tilt))*.5,z,width,thick,len,i%2?C.dark:C.hull,13,yaw,tilt);
    }
    return;
  }
  const porch=p.at(0,0,front);
  housePlate(porch.at(-.826,1.822,.045),num);
  const u=gs;
  // Service entry. Galvanised conduit rises to a weatherhead above the eave,
  // and a smaller branch drops to the meter with a glass-covered dial.
  const x=(half-.392)*u;
  const elec=p.at(x,0,front+.111);
  elec.box(0,1.374,0,.314,.571,.174,C.zinc,4);
  elec.box(0,1.296,.088,.278,.346,.029,C.hull,4);
  elec.post(0,1.517,.128,.112,.108,C.grey,4,13,Math.PI/2);
  elec.post(0,1.517,.186,.091,.029,C.tin,15,12,Math.PI/2);
  elec.post(0,1.517,.203,.083,.014,C.sage,10,12,Math.PI/2);
  elec.box(0,1.519,.215,.119,.049,.009,C.black,15);
  elec.box(0,1.179,.112,.182,.064,.018,C.gold,15);
  elec.wire([[0,1.131,0],[0,.922,0],[u*.146,.801,0],[u*.146,.162,0]],.023,C.grey,4,7);
  const top=h+.591;
  s.post(x,(top+1.606)*.5,front+.124,.036,top-1.591,C.zinc,4,7);
  s.post(x,top,front+.124,.076,.115,C.grey,4,7);
  elec.sag([-.091,top,.035],[.086,top,.033],.268,.017,C.black,15,7,.125);
  for(let y=1.88;y<h;y+=1.193)elec.box(0,y,0,.124,.052,.132,C.hull,4);
  // The return line lives in street coordinates so every span meets the
  // correct mast regardless of the lot's orientation.
  row.tap=elec.pt(0,top,.012);
  s.beam([x,top-.026,front+.117],[x,top+.002,front+.781],.028,.036,C.grey);
  s.post(x,top+.034,front+.779,.039,.115,C.tin,4,6);
  if(!boarded&&R()>.286){
    const q=p.at(-u*1.216,.707,front+.594);
    q.lathe(0,0,0,[[.091,0],[.105,.016],[.131,.172],[.141,.189],[.132,.209,C.copper]],C.oxide,16,10);
    indoorLeaves(q.at(0,.034,0),.455,R);
  }
  // Porch fittings and a rain chain on a few lots.
  if(R()>.651){
    const x=-1.696;
    // End the chain in a fluted basin resting on the lawn.
    const pot=p.at(x,0,front+1.94);
    pot.lathe(0,0,0,[[.11,.008],[.159,.027],[.197,.193],[.199,.21,C.tin],[.17,.212,C.grey],
      [.143,.098,C.dark]],C.hull,4,10);
    pot.post(0,.171,0,.164,.007,C.navy,10,16);
    pot.post(0,1.604,0,.007,2.946,C.black,4,5);
    for(let j=0;j<4;j++)pot.lathe(0,.162+j*.112,0,[[.014,0],[.041,.038]],C.copper,4,7,0,0,false);
    for(let j=0;j<16;j++){
      p.lathe(x,.606+j*.15,front+1.94,[[.012,0],[.046,.041],[.053,.053]],C.copper,4,7,0,0,false);
    }
  }
}

// Deliveries along the route of the last evacuation bus. The paper is
// tucked under the band and the label faces the person opening the door.
function dressDoorstep(p,row){
  const C=FERRIC,{gs:u,burnt,boarded,x,z}=row;
  const stop=STREET_DETAIL.homes.indexOf(row);
  if(burnt)return;
  if([4,10,20,29].includes(stop)){
    const box=p.at(u*.949,.701,.679,.238*u);
    const ply=[.319,.178,.084],flap=[.394,.242,.132],tape=[.426,.296,.151];
    box.box(0,.117,0,.445,.234,.327,ply,15);
    for(const t of [-1,1]){
      box.box(t*.112,.236,0,.219,.006,.329,flap,15);
      box.box(t*.178,.099,.164,.034,.163,.004,C.oxide,15);
      box.box(t*.179,.172,.166,.033,.016,.004,C.gold);
      box.box(t*.119,.118,t*.164,.032,.235,.005,C.copper,15);
      box.box(t*.119,.241,0,.032,.005,.331,C.copper,15);
      box.box(t*.119,.118,-t*.165,.032,.235,.005,C.copper,15);
    }
    box.box(0,.24,0,.061,.002,.323,tape,15);
    box.box(0,.214,.164,.061,.056,.003,tape,15);
    box.box(.055,.076,.164,.156,.084,.004,C.chalk,15,0,0,.037);
    for(let k=0;k<19;k++)
      box.box(.028+.0067*k,.07+.00025*k,.167,k%3===0?.004:.0018,.041,.002,C.black);
    for(let i=0;i<4;i++)box.box(.005,.059+i*.011,.167,i%2?.022:.029,.003,.002,C.hull);
    if(stop===10||stop===29)return;
    // An uncollected morning edition.
    const q=box.at(0,.245,0,-.153);
    q.box(0,.008,0,.251,.016,.296,C.chalk,15);
    for(const side of [-1,1])q.box(side*.047,.014,.144,.149,.007,.008,C.paper,15);
    q.label(0,.018,0,.245,.293,'last-edition',drawLastEdition,.558,0,-Math.PI/2);
    q.box(.062,.02,0,.007,.003,.297,C.copper,15);
  }else if([9,13,19,26].includes(stop)){
    const part=p.at(u*.994,.701,.72);
    for(const i of [-1,1]){
      const shoe=part.at(i*.089,0,.041*i,.266*i-.081*u);
      const boot=boarded?C.oxide:C.sage;
      shoe.round(0,.018,0,.143,.034,.29,.013,C.rubber,15);
      shoe.round(0,.069,.028,.132,.084,.227,.031,boot,15);
      shoe.round(0,.069,.106,.131,.077,.07,.024,C.black,15);
      shoe.lathe(0,0,-.068,[[.064,.022],[.07,.081],[.056,.148],[.074,.279],[.075,.316],
        [.077,.318,C.amber],[.077,.332,C.gold],[.061,.332,C.grey],[.051,.168,C.black]],boot,15,11);
      shoe.box(0,.327,-.142,.028,.058,.012,C.oxide,15);
      for(let j=0;j<5;j++)shoe.box(0,.02,.109-j*.059,.146,.019,.02,C.hull,15);
    }
  }
  if(boarded&&pHash(x,z,95)<.7){
    const sheet=p.at(-.053,1.794,.122,0,0,.071*u);
    sheet.box(0,0,0,.262,.343,.006,C.paper);
    sheet.label(0,0,.005,.25,.331,'evacuation',drawRelocation,.542);
    for(let i of [-1,1])sheet.box(.099*i,.158,.009,.047,.054,.004,C.tin,15,0,0,i*.31);
  }
}
function drawLastEdition(c){
  c.fillStyle='#ded7b9';c.fillRect(0,0,512,512);
  c.fillStyle='#222922';c.font='bold 52px Georgia,serif';
  c.fillText('The Sector Post',21,61,465);
  c.fillRect(21,74,470,6);
  c.font='bold 22px Arial';c.fillText('SECTOR 7     /     FINAL EDITION',21,105);
  c.fillStyle='#86281e';c.fillRect(21,120,470,92);
  c.fillStyle='#f3e2bd';c.font='900 60px Arial';c.fillText('LAST BUS AT DAWN',31,189,452);
  c.fillStyle='#716e5d';c.fillRect(21,226,295,156);
  c.fillStyle='#2c3028';c.fillRect(21,349,295,33);
  for(let i=0;i<13;i++)c.fillRect(21+i*22,356,24,-36-(i*67)%84);
  c.fillStyle='#c6ba94';c.fillRect(89,306,185,45);
  c.fillStyle='#151c17';for(let j=0;j<7;j++)c.fillRect(94+j*25,312,21,18);
  for(let x of [123,238]){c.beginPath();c.arc(x,350,12,0,Math.PI*2);c.fill()}
  c.font='bold 20px Arial';c.fillText('Station closes at first light',21,405,293);
  for(let k=0;k<3;k++)for(let i=k===2?0:15;i<23;i++){
    c.fillRect(21+k*159,228+i*12,119+(i*39+k*11)%34,5);
  }
}
function drawRelocation(c){
  c.fillStyle='#eab24b';c.fillRect(0,0,512,512);
  c.fillStyle='#32271f';c.fillRect(0,0,512,107);
  c.fillStyle='#f3cf80';c.font='bold 83px Arial';c.fillText('EVACUATE',22,82,465);
  c.fillStyle='#362819';c.font='bold 36px Arial';c.fillText('TRANSIT AUTHORITY',23,156);
  c.fillRect(23,172,458,6);
  c.font='bold 67px Arial';c.fillText('SECTOR  07',24,251);
  c.font='bold 46px Arial';c.fillText('CENTRAL STATION',23,313,466);
  c.font='bold 34px Arial';c.fillText('FINAL DEPARTURE   05:45',24,362,459);
  for(let i=0;i<6;i++)c.fillRect(24,388+i*13,375+i*12%72,5);
  for(let i=0;i<17;i++)c.fillRect(i*31,484,17,28);
}

function overheadService(){
  const C=FERRIC;
  for(const row of [106.5,125.5,132.5,151.5]){
    for(const side of [-1,1]){
      const group=STREET_DETAIL.homes.filter(h=>h.tap&&Math.sign(h.x)===side&&
        h.row===row).sort((a,b)=>Math.abs(a.x)-Math.abs(b.x));
      let from=[side*11,6.69,side<0?(row>130?148:104):(row>110?128:104)];
      for(const lot of group){
        const to=lot.tap;
        const span=Math.hypot(to[0]-from[0],to[2]-from[2]);
        if(span<23){
          const p=new Site(0,0,0,0,'structure',streetCell(lot.x,lot.z,'structure'));
          const elbow=[to[0],to[1]+.046,to[2]+Math.cos(lot.yaw)*.656];
          const start=[from[0],from[1]+(Math.abs(from[0])>12?.046:0),from[2]+(Math.abs(from[0])>12?Math.cos(lot.yaw)*.656:0)];
          p.sag(start,elbow,.024*span+.192,.016,C.black,15,10,.079);
          p.sag(to,elbow,.114,.018,C.black,15,5);
        }
        from=to;
      }
    }
  }
}

function cottageInterior(s,p,row,R){
  const {east,trim}=row,C=FERRIC,oak=[.216,.123,.069],fibre=[.499,.429,.317];
  for(const side of [-1,1]){
    const front=p.at(0,0,side*4.03,side>0?0:Math.PI);
    housePlate(front.at(1.358,1.526,.043),east?91:47);
    front.light(0,2.139,1.282,4.748,[.218,.208,.193],'porch',8.064);
    front.box(0,.073,.186,1.849,.061,.432,C.grey,16);
    front.box(0,.021,-.718,1.669,.019,.848,C.dark,15);
    for(let i=-4;i<=4;i++)front.box(0,.035,-.716+i*.072,1.614,.009,.046,C.copper,15);
    for(const w of [-1,1]){
      const q=front.at(2.452*w,2.251,-.301);
      q.post(0,.316,0,.022,2.109,C.copper,4,7,0,Math.PI/2);
      for(const u of [-1,1]){
        q.box(.932*u,.314,.12,.06,.068,.29,C.dark,4);
        q.post(1.054*u,.316,0,.043,.067,C.tin,4,7,0,Math.PI/2);
        const spread=.316+R()*.553;
        // Fabric falls in alternating folds. Two different tieback positions
        // leave the middle clear to see into the actual room.
        for(let j=0;j<12;j++){
          const point=(k,t)=>{
            const x=(.928-k*.063)*u;
            return [x+u*(1-spread)*k*.052*Math.sin(Math.PI*t*.758),.29-t*1.766,
              -.01-(k%2)*.051+Math.cos(k*.64)*.042*t];
          };
          for(const [a,b] of [[0,.29],[.29,.63],[.63,.952],[.952,1]]){
            const dye=b===1?C.copper:j%2?fibre:[.391,.347,.29];
            q.quad(point(j,a),point(j+1,a),point(j+1,b),point(j,b),dye,15,0,true);
          }
        }
      }
      front.box(2.454*w,.927,.046,2.026,.098,.254,C.tin,16);
      front.box(2.454*w,2.404,.077,1.973,.073,.153,oak,13);
      front.beam([3.43*w,2.184,.413],[2.975*w,2.605,.418],.076,.113,oak,13);
    }
    const wall=p.at(3.843*side,0,0,-side*Math.PI/2);
    wall.box(0,.12,0,7.773,.172,.113,oak,13);
    wall.box(0,3.049,0,7.783,.203,.221,oak,13);
  }
  for(const x of [-3.48,-1.214,0,1.214,3.48]){
    p.box(x,3.113,0,.124,.167,7.798,oak,13);
  }
  for(const k of [1,-1]){
    p.post(2*k,3.166,0,.116,.072,C.hull,4,10);
    p.post(2*k,2.754,0,.061,.142,C.copper,4,10);
    p.ring(2*k,2.486,0,.337,.019,C.copper,4,18);
  }
  // Living room: woven runner, piped cushions and a loose throw.
  const rug=p.at(-1.069,.052,1.16);
  for(const x of [-1,1]){
    for(let j=0;j<3;j++)rug.box(x*(1.249-.063*j),.002,0,.025,.008,2.693,fibre,15);
    for(let j=0;j<31;j++)rug.box(-1.169+j*.076,.005,x*1.439,.016,.007,.129,C.tin,15,.084*R());
  }
  for(let i=-4;i<=3;i++){
    const x=i*.278+.138;
    for(const u of [-1,1])rug.box(x,.004,1.249*u,.192,.008,.193,C.dark,15,.785);
  }
  for(let j=-1;j<=1;j++){
    const q=p.at(-3.54,.811,1.03+j*.973);
    q.round(0,.276,-.019,.25,.558,.886,.08,[.099,.153,.174],15,0,0,.137);
    q.box(.139,.443,-.019,.026,.016,.831,C.navy,15);
    q.box(.966,-.117,0,.024,.021,.876,C.navy,15);
    if(j!==0)q.round(.286,.223,-.226*j,.226,.424,.433,.089,j<0?C.oxide:fibre,15,.094*j,.237*j,.216);
  }
  p.box(-2.879,.803,1.022,.938,.047,.57,C.sage,15);
  p.box(-2.409,.571,1.033,.047,.496,.574,C.sage,15,0,0,-.037);
  for(let i=-2;i<=2;i++)p.box(-2.378,.443+i*.026,1.036,.024,.012,.56,C.tin,15);
  // Kitchen. Mirror-finish roll-top sink, mixer, jars and recessed millwork.
  const kitchen=p.at(2.831,1.007,-2.962);
  const upper=p.at(2.987,1.007,-2.96,-Math.PI/2);
  upper.box(0,.63,-.824,1.911,1.236,.092,[.316,.337,.296],21);
  kitchen.box(.236,.021,.015,.749,.024,.543,C.grey,4);
  kitchen.box(.236,.037,.015,.677,.018,.472,C.hull,4);
  kitchen.post(.231,.055,.044,.051,.009,C.zinc,4,10);
  kitchen.wire([[.254,.016,-.316],[.254,.349,-.316],[.254,.398,-.296],[.254,.411,-.217],
    [.254,.411,-.104],[.254,.381,-.076],[.254,.284,-.076]],.022,C.zinc,4,8);
  kitchen.post(.254,.052,-.316,.039,.117,C.grey,4,9);
  kitchen.box(.304,.126,-.311,.153,.024,.037,C.tin,4);
  kitchen.box(-.519,.028,-.01,.513,.039,.397,oak,13,.112);
  bottleSet(kitchen.at(-.742,.002,-.449),R,3);
  upper.box(-.018,1.249,-.662,1.916,.784,.417,oak,13);
  for(let i=-1;i<=1;i++){
    upper.box(-.016+i*.626,1.253,-.44,.607,.77,.056,trim,13);
    upper.box(-.016+i*.626,1.253,-.395,.519,.682,.033,oak,13);
    upper.box(.179+i*.626,1.107,-.351,.021,.16,.057,C.tin,4);
  }
  upper.box(0,.814,-.488,1.689,.037,.132,C.paper,0,0,0,0,.652);
  upper.light(-.217,.563,-.266,2.817,[1.258,.917,.474],'cottage',1.087);
  diningWall(p.at(3.827,1.862,.338,-Math.PI/2),oak,east);
  p.light(-2.287,1.641,1.001,4.017,[1.43,.91,.47],'cottage',1.014);
  for(let i=0;i<3;i++){
    const q=p.at(2.354,.907,.411,.078*i);
    if(i<2){
      q.box((i?1:-1)*.502,.009,.131,.017,.015,.237,C.tin,4,.228);
      q.post((i?1:-1)*.322,.049,.157,.108,.014,oak,15,12);
      q.post((i?1:-1)*.322,.068,.154,.081,.023,[.54,.299,.056],15,11);
    }else{
      q.box(-.566,.019,-.161,.256,.023,.19,C.chalk,15,.248);
      q.box(-.566,.032,-.161,.179,.008,.031,C.grey,15,.248);
    }
  }
}

// Woodblock print and a spring-driven station clock. The fine line work
// shares the printed sign atlas, so the parallax of frame and dial is real.
function diningWall(w,oak,east){
  const C=FERRIC;
  w.box(0,0,.034,1.64,1.04,.072,oak,13);
  w.box(0,0,.076,1.557,.957,.017,C.chalk,15);
  for(const u of [-1,1]){
    w.box(.8*u,0,.084,.034,1.036,.028,C.copper,4);
    w.box(0,.501*u,.084,1.57,.034,.028,C.copper,4);
  }
  w.label(0,0,.089,1.378,.8,'tide-'+east,ctx=>{
    const R=mulberry(1367+(east?3:0));
    const g=ctx.createLinearGradient(0,0,0,512);
    for(const [t,ink] of [[0,'#3d5960'],[.48,east?'#df9d68':'#e5ba84'],[.51,'#e0955a'],[1,'#28434a']])
      g.addColorStop(t,ink);
    ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
    const cx=east?347:181;
    ctx.fillStyle='#ffd798';ctx.beginPath();ctx.ellipse(cx,190,47,80,0,0,Math.PI*2);ctx.fill();
    for(let i=0;i<4;i++){
      ctx.fillStyle=['#a07f71','#735f58','#434d51','#243539'][i];
      ctx.beginPath();ctx.moveTo(-10,268);
      for(let j=-5;j<520;j+=2){
        const x=j*.0145+i*.57;
        ctx.lineTo(j,164+26*i+Math.sin(x)*49+Math.sin(2.4*x+2)*21+R()*9);
      }
      ctx.lineTo(520,268);ctx.fill();
    }
    for(let j=0;j<640;j++){
      const y=261+R()*251;
      ctx.fillStyle=j%3===0?'#293e4166':'#d0b59859';
      ctx.fillRect(R()*512,y,R()*45,1+R()*2);
      if(j%4===1){ctx.fillStyle='#ffd98974';ctx.fillRect(cx+(R()-.61)*(y-184)*.6,y,R()*32,1+R()*3);}
    }
    for(let j=0;j<32;j++){
      const x=j*9-46+R()*9,y=344+R()*103;
      ctx.fillStyle='#182a2a';ctx.fillRect(x,y,(152-j*4)*.034,174);
      for(let i=0;i<16;i++){
        const v=(1-i/16)*(136-j*3.7);
        ctx.beginPath();ctx.moveTo(x,y-v);ctx.lineTo(x-i*2,y-v+29+R()*9);
        ctx.lineTo(x+i*1.66,y-v+29+R()*8);ctx.fill();
      }
    }
    for(let i=0;i<15364;i++){
      ctx.fillStyle=i%2?'#21343422':'#ffe5b430';
      ctx.fillRect(R()*512,R()*512,1+R()*2,1);
    }
  },.469);
  const q=w.at(-1.363,.264,.061);
  q.post(0,0,0,.212,.099,C.hull,4,24,Math.PI/2);
  q.post(0,0,.053,.194,.02,C.chalk,15,28,Math.PI/2);
  q.ring(0,0,.061,.195,.011,C.copper,4,24,Math.PI/2);
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6;
    q.box(Math.sin(t)*.164,Math.cos(t)*.164,.066,i%3?.007:.014,i%3?.019:.035,.005,C.hull,4,0,0,-t);
  }
  for(const [u,v] of [[-.072,.121],[.081,.024]])q.beam([0,0,.072],[u,v,.072],.012,.012,C.black);
  q.post(0,0,.082,.014,.024,C.red,4,8,Math.PI/2);
  w.light(0,.324,.977,2.411,[.717,.599,.388],'cottage',.852);
}
