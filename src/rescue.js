// Rescue fleet. Bake the cab into the existing street chunks. Coordinates
// use the van's own +Z nose, +X broken window and 1.351 m seat line.
function rescueCab(g,s,mounted,board){
  const field=s.z>60, yaw=s.ry+Math.PI;
  const origin=M4.trs(M4.create(),s.x,0,s.z,0,yaw,0,1,1,1);
  const m=M4.create();
  const pt=(x,y,z)=>M4.pt(origin,x,y,z,[]);
  const mat=(x,y,z,rx,ry,rz,w=1,h=1,d=1)=>
    M4.mul(m,origin,M4.trs(m,x,y,z,rx,ry,rz,w,h,d));
  const box=(x,y,z,w,h,d,c,e=0,rx=0,ry=0,rz=0,r=0)=>{
    if(r)g.rbox(mat(x,y,z,rx,ry,rz),w,h,d,r,c,e,4,1);
    else g.box(mat(x,y,z,rx,ry,rz,w,h,d),c,e,4);
  };
  const wire=(pts,r,c,e=0,n=6)=>g.tube(pts.map(p=>pt(...p)),pts.map(()=>r),c,e,4,n);
  const rubber=[.024,.026,.025],trim=[.081,.092,.097],steel=[.302,.34,.351],paper=[.58,.552,.421],
    amber=[.942,.269,.034],aqua=[.091,.796,.896],stripe=field?aqua:amber;
  // Rain cap, isolation shoe and speaker grille. The centre badge and
  // illuminated ends are animated with the actual playable alarm.
  const bar=mounted?.293:.56;
  box(0,2.821,bar,1.79,.095,.266,rubber,0,0,0,0,.021);
  box(0,2.905,bar,.487,.18,.295,trim,0,0,0,0,.035);
  box(0,2.967,bar,1.767,.041,.241,steel,0,0,0,0,.017);
  for(const side of [-1,1]){
    box(0,2.903,bar+side*.149,.451,.137,.017,rubber,.017);
    for(const l of [-1,1])for(let k=0;k<4;k++)
      box(l*.159,2.863+.027*k,bar+side*.162,.112,.011,.018,steel,.046,.109);
    box(side*.827,2.912,bar,.061,.152,.214,rubber);
    box(side*.68,2.784,bar,.099,.107,.164,rubber);
    for(let i=0;i<5;i++){
      box(side*(.296+i*.111),2.895,bar,.012,.105,.219,trim);
    }
  }
  if(!mounted)return;
  // A dome light with a broken diffuser and one surviving map bulb.
  box(.159,2.281,1.029,.306,.047,.124,rubber);
  box(.116,2.253,1.03,.187,.024,.105,field?[1,.602,.215]:[.632,.795,.741],.52);
  box(.268,2.249,1.03,.052,.018,.06,trim,.046);
  // The strap is caught on the B pillar. It falls onto the seat cushion
  // where a folded triage form is wedged under the buckle.
  const belt=field?[.066,.343,.363]:[.753,.181,.029], pale=[.86,.743,.417];
  box(.837,2.033,.564,.06,.151,.081,rubber,.029);
  box(.843,2.018,.604,.054,.023,.041,steel,.071);
  const web=[[.835,2.023,.616],[.801,1.775,.721],[.79,1.553,.738],[.748,1.361,.79],
    [.681,1.333,1.006],[.643,1.365,1.094],[.55,1.366,1.232],[.34,1.364,1.354]];
  for(let j=1;j<web.length;j++){
    const a=web[j-1],b=web[j],axis=M4.align(m,...a,...b,.009,.056,0,0,1);
    g.box(M4.mul(m,origin,axis),belt,.09,4);
  }
  wire(web.map(([x,y,z])=>[x+.005,y+.006,z]),.0035,pale,.108);
  box(.636,1.38,1.133,.079,.03,.061,steel,.09,0,.37,.012,.009);
  box(.634,1.398,1.134,.056,.011,.037,rubber,0,0,.37);
  // A curled corner and handwritten rows resolve at the open window.
  const px=field?.494:.423;
  for(let i=0;i<3;i++)
    box(px+.011*i,1.359-.003*i,1.31+.011*i,.256,.0023,.328,i===2?stripe:paper,.16,0,-.23+i*.123);
  box(px,1.361,1.421,.212,.0021,.032,belt,.157,0,-.23);
  for(let i=0;i<7;i++)box(px+i*.006,1.3612,1.376-.024*i,.149+(i%3)*.021,.002,.0048,trim,.04,0,-.23);
  box(px+.088,1.372,1.177,.08,.002,.061,paper,.134,.34,-.23);
  // Clipped handset, push-to-talk key and genuine helical cord.
  const z=field?.845:.812,y=field?1.664:1.796;
  box(.732,y,z-.079,.154,.111,.166,rubber,.025,0,0,0,.02);
  box(.79,y,z,.091,.225,.134,trim,.092,0,0,0,.026);
  box(.802,y,z,.083,.205,.121,rubber,.103,0,0,0,.02);
  box(.846,y+.052,z,.006,.053,.094,field?amber:aqua,.621);
  for(let k=0;k<6;k++)box(.846,y+.003-.011*k,z,.009,.0047,.071,steel,.145);
  for(let i=0;i<4;i++)box(.852,y+.041,z-.035+.012*i,.003,.009+i*.005,.007,trim,.041);
  box(.805,y+.011,z+.065,.052,.067,.016,stripe,.13);
  wire([[.79,y+.083,z-.031],[.777,y+.17,z-.049],[.795,y+.273,z-.059]],.0082,rubber);
  const cord=[[.797,y-.1,z],[.8,y-.125,z],[.795,y-.141,z+.015]];
  const bottom=1.444,start=y-.14;
  for(let i=0;i<=78;i++){
    const t=i/78,a=t*TAU*11;
    cord.push([.793+.016*Math.cos(a),lerp(start,bottom,t)-.036*Math.sin(Math.PI*t),
      z+.042+t*.214+.013*Math.sin(a)]);
  }
  cord.push([.786,1.438,z+.314],[.778,1.399,1.314],[.744,1.34,1.544],[.725,1.29,1.658]);
  wire(cord,.0042,[.237,.253,.228],.073,5);
  // A dash-mounted radio head and a pair of channel selectors.
  box(.066,1.345,1.722,.337,.161,.179,trim,.04,-.158,0,0,.021);
  box(.065,1.352,1.63,.161,.07,.015,stripe,.452,-.158);
  for(let i=0;i<6;i++)box(.012+i*.021,1.34,1.618,.014,.008+.005*i,.008,rubber,.04);
  for(const u of [-.06,.188])g.cyl(mat(u,1.35,1.61,Math.PI/2,0,0,.037,.071,.037),steel,.045,4,10);
  if(field){
    // A second unit returning from the south road. Cover the old call
    // sign with a field repair rather than stamping another identical cab.
    for(const side of [-1,1]){
      const [x,cy,cz]=pt(side*1.069,1.59,-.129);
      board(x,cy,cz,yaw+side*Math.PI/2,.706,'12','TRAUMA','NEXUS   /   SOUTH','#6cdbcf',1.2);
      for(let j=0;j<3;j++)box(side*1.094,1.562,-1.726+j*.146,.016,.312,.086,
        j===1?paper:belt,.051,-.46);
    }
    // Folded foil blanket tucked at the foot of the passenger window.
    for(let j=0;j<6;j++)box(-.372+.017*j,1.389+.028*j,1.266,.434-j*.039,.044,.362,
      j%2?[.45,.317,.127]:[.73,.601,.371],.1,-.038,.07*j,.014,.02);
  }else{
    // Salvage tape and a capless oxygen bottle secured to the partition.
    for(const u of [-.68,-.51]){
      g.cyl(mat(u,1.702,.683,0,0,0,.138,.682,.138),[.148,.376,.325],.059,4,12);
      g.cyl(mat(u,2.069,.683,0,0,0,.128,.074,.128),steel,.065,4,12,.2,.5);
      box(u,2.127,.683,.071,.05,.048,amber,.107);
      for(const h of [1.556,1.925])box(u,h,.694,.163,.045,.159,trim,.039);
    }
  }
}
