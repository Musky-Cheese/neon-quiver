// Four flats on mirrored floor plans. The art uses the same local axes as
// the walls: u towards the connecting bridge, v towards the back wall.
// Dress the existing solids without taking floor area from the flood.
function courtHome(g,{P,box,pipe,bar,rb,lightAt,id,s,trim,bed,cream,zinc,iron,wood,dark,warm,table}){
  const m=M4.create(),rng=mulberry(1369*id+91),X=P(1,0,0)[0]-P(0,0,0)[0];
  const white=[.742,.722,.655],kraft=[.376,.238,.125],flax=[.609,.487,.312],navy=[.039,.067,.081];
  const glass=[.119,.214,.231],handle=[.31,.281,.214];
  const lathe=(u,y,v,profile,c,material=0,seg=14)=>
    g.lathe(pT(m,...P(u,y,v)),profile,c,0,material,seg,true,true);
  const cord=(pts,r,c=dark,material=15)=>
    g.tube(pts.map(p=>P(...p)),pts.map(()=>r),c,0,material,6,false);
  const soft=(u,y,v,w,h,d,a,c)=>{
    const tr=M4.trs(m,...P(u,y,v),0,a,0,1,1,1);
    g.blob(tr,w*.5,h*.5,d*.5,.077,id+v,c,0,52,14,9);
  };
  // Timber rails and a pull-up at the end of a rumpled coverlet. The
  // normals follow the drape continuously over the mattress edge.
  for(const side of [-1,1]){
    box(1.61+1.166*side,3.77,15.735,.088,.16,2.94,wood,0,13);
    box(1.61+1.16*side,3.932,17.247,.093,.958,.096,wood,0,13);
  }
  box(1.61,4.154,17.274,2.41,.65,.077,wood,0,13);
  for(let j=0;j<16;j++)box(.531+.145*j,4.139,17.218,.048,.474,.036,kraft,0,13);
  function blanket(u,v){
    const x=u*2-1,a=u*17+v*9+id;
    const dx=.047*Math.cos(7*v+id)+.018*Math.sin(19*v);
    const ripple=Math.sin(a)*.019+Math.cos(x*29+3*Math.sin(12*v))*.016+Math.cos(u*71+v*17)*.006;
    const end=Math.max(0,(v-.883)*8.55),side=Math.max(0,(Math.abs(x)-.903)*10.31);
    const fold=.07*Math.exp(-((v-.143)**2)*369);
    const y=4.171+ripple+.03*Math.cos(x*6+v*5)+fold-.359*end**2-.276*side**2;
    return P(1.61+dx+1.398*x-Math.sign(x)*side*side*.087,y,
      16.609-2.592*v+.077*Math.sin(7*u+id)*(1-v)+end**2*.075);
  }
  const start=g.i.length;
  const U=44,V=36;
  for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
    const u=i/U,v=j/V,a=blanket(u,v);
    const b=blanket(u+.0005,v),d=blanket(u,v+.0005);
    for(let k=0;k<3;k++){b[k]-=a[k];d[k]-=a[k]}
    const nx=b[1]*d[2]-b[2]*d[1],ny=b[2]*d[0]-b[0]*d[2],nz=b[0]*d[1]-b[1]*d[0];
    const scale=X*s/Math.max(1e-12,Math.hypot(nx,ny,nz));
    const c=j<4||j===6||i===2||i===42?(id%2?flax:white):bed;
    const q=g._vert(null,...a,nx*scale,ny*scale,nz*scale,c,0,52);
    if(i&&j)g.i.push(q-U-2,q-U-1,q,q-U-2,q,q-1);
  }
  g._fixWinding(start);
  for(const side of [-1,1]){
    soft(1.58+side*.547,4.119,16.83,1.18,.274,.696,.192*side,white);
    if(id===2||id===3)soft(1.51+side*.43,4.198,16.555,.787,.275,.489,.217,bed);
  }

  // Loomed carpet, loose fringe and the compressed cushion seams.
  for(const end of [-1,1]){
    for(let i=0;i<53;i++)box(4.259+i*.067,3.352,13.62+end*2.124,.026,.009,.057+rng()*.048,flax,0,52);
    for(const v of [1.87,1.956])box(6,3.362,13.62+end*v,3.28,.011,.028,flax,0,52);
    box(6+end*1.523,3.362,13.62,.044,.011,3.738,flax,0,52);
  }
  if(id===1||id===2){
    for(let j=0;j<3;j++){
      const x=12.941+.699*j;
      rb(x,3.893,15.781,.685,.133,.829,bed,52);
      soft(x,4.168,16.108,.859,.776,.36,.041*j,bed);
      cord([[x-.321,3.922,15.378],[x,3.933,15.365],[x+.321,3.922,15.378]],.007,flax,52);
    }
    soft(id===2?14.517:12.799,4.039,15.856,.658,.471,.441,.621,kraft);
  }
  // Differing book spines, linen tape, a brass tuner and stacked records.
  for(let i=0;i<16;i++){
    const u=8.16+i*.179;
    for(let j=0;j<2;j++)box(u,4.444+j*.051,16.229,.094,.014,.009,j?flax:cream);
    box(u,4.582,16.229,.021,.081,.009,navy);
  }
  for(let n=0;n<3;n++){
    const u=8.284+n*1.288;
    for(let j=0;j<5+n%2;j++){
      const h=3.88+j*.072,v=16.371+rng()*.057;
      box(u+rng()*.076,h,v,.46+rng()*.136,.061,.379,j%3?flax:cream,0,52);
      box(u+.041,h+.033,v,.574,.012,.391,[trim,bed,wood,navy][(n+j+id)%4]);
    }
    const v=16.337;
    for(let j=0;j<4;j++)box(u+.381+.091*j,4.051,v,.076,.37+rng()*.04,.331,[bed,navy,zinc,flax][j]);
  }
  rb(9.695,5.134,16.428,1.177,.403,.457,wood,13);
  box(9.69,5.126,16.191,1.121,.331,.026,navy,0,4);
  for(let i=0;i<21;i++)box(9.183+i*.027,5.122,16.171,.011,.262,.014,handle);
  box(9.966,5.188,16.173,.441,.089,.009,[.713,.41,.106],.417,43);
  for(let i=0;i<24;i++)box(9.77+.017*i,5.217,16.165,.003,i%5?.024:.052,.006,dark);
  for(const u of [9.854,10.084])pipe(P(u,5.048,16.178),P(u,5.048,16.118),.118,zinc,16);
  bar(P(9.411,5.332,16.51),P(9.916,5.936,16.567),.014,zinc);
  for(let i=0;i<4;i++){
    const x=8.211+i*.376;
    box(x,3.561,16.378,.325,.42,.437,i%2?kraft:navy);
    box(x,3.654,16.151,.216,.056,.025,iron);
    box(x,3.672,16.134,.159,.02,.009,white);
  }

  // Kitchen task light, inset sink and worktop. Narrow shadow gaps between
  // carcasses make each door read as a separate piece of painted timber.
  for(const u of [1.04,2.21,3.38]){
    box(u,5.226,9.573,.981,.056,.237,iron);
    box(u,5.192,9.581,.857,.026,.089,[.97,.808,.59],.696,43);
    for(const y of [3.51,4.078,4.322])box(u,y,10.073,1.086,.016,.009,navy);
    for(const t of [-1,1]){
      box(u+t*.46,3.826,10.072,.016,.604,.011,wood,0,13);
      box(u+t*.496,5.705,9.717,.017,.804,.021,wood,0,13);
    }
    box(u,5.302,9.715,.995,.022,.022,kraft,0,13);
  }
  lightAt(2.106,5.017,9.839,3.91,[1.088,.803,.507],.648);
  box(1.075,4.466,9.681,.859,.021,.571,zinc);
  box(1.075,4.477,9.681,.73,.011,.485,navy);
  cord([[1.168,4.466,9.327],[1.168,4.779,9.327],[1.168,4.842,9.366],
    [1.168,4.878,9.445],[1.168,4.868,9.583],[1.168,4.799,9.638],[1.168,4.736,9.638]],.021,zinc,4);
  for(const u of [.981,1.371])lathe(u,4.463,9.302,[[.046,0],[.041,.094],[.035,.128]],handle,4);
  lathe(2.41,4.861,9.69,[[.272,0],[.27,.02],[.229,.043],[.11,.067],[.03,.071]],zinc,4,18);
  lathe(2.41,4.919,9.69,[[.042,0],[.021,.032],[.062,.055],[.056,.074]],navy,15);
  for(let i=0;i<4;i++){
    const u=2.069+.32*i;
    pipe(P(u,4.239,10.119),P(u,4.239,10.161),.066,navy,10);
    box(u,4.261,10.166,.009,.023,.014,flax);
  }
  for(let j=0;j<3;j++){
    const u=1.684,v=9.398+.233*j,h=.248+.045*j;
    lathe(u,4.46,v,[[.087,0],[.095,.019],[.096,h],[.069,h+.022],[.078,h+.038]],
      [flax,trim,cream][j],49);
    lathe(u,4.49+h,v,[[.079,0],[.087,.011],[.086,.037]],wood,13);
    box(u,4.595,v+.098,.109,.068,.009,white);
  }

  // The last meal. The cutlery is already on the table, with two
  // different serving sizes and a pair of enamel cups.
  for(const side of [-1,1]){
    const u=table+side*.354,v=15.671,h=4.005;
    for(let i=0;i<4;i++){
      soft(u+.051*Math.sin(i*4),4.092,v+.058*Math.cos(i*4),.076,.032,.054,i,flax);
    }
    bar(P(u-.11,4.003,15.481),P(u+.11,4.003,15.481),.011,zinc);
    const x=u+side*.118;
    lathe(x,h,15.922,[[.055,0],[.062,.012],[.066,.128],[.061,.14],[.053,.135],[.051,.11,wood]],trim,49);
    cord([[x+.053,4.107,15.922],[x+.113,4.097,15.922],[x+.115,4.048,15.922],[x+.052,4.031,15.922]],.009,trim,49);
  }
  lathe(table,4.004,15.873,[[.088,0],[.091,.026],[.071,.189],[.046,.226],[.048,.246,navy]],white,49);

  // A compact dehumidifier above the bed and two framed cut-paper prints.
  box(.31,5.846,15.261,.225,.483,1.939,white,0,15);
  box(.422,5.71,15.26,.031,.121,1.806,navy);
  for(let i=0;i<4;i++)box(.446,5.664+i*.031,15.26,.049,.011,1.796,zinc);
  box(.426,5.89,14.536,.016,.032,.061,[.18,.826,.595],.57);
  cord([[.258,5.778,14.373],[.272,5.731,14.023],[.264,3.462,14.03]],.025,cream,15);
  for(const u of [5.039,6.43]){
    for(const [v,w,h,c] of [[17.292,1.145,1.398,wood],[17.246,1.073,1.326,flax],[17.22,.834,1.081,navy]])
      box(u,5.162,v,w,h,.042,c,0,13);
    const sky=id%2?bed:[.414,.241,.095];
    pipe(P(u+.157,5.386,17.206),P(u+.157,5.386,17.186),.361,sky,25);
    // Three offset ridgelines. Vary their silhouette for each owner.
    for(let i=0;i<3;i++){
      const h=t=>5.143-.154*i+.117*Math.cos(t*.486+u*11+id+i)+.043*Math.sin(t*1.354+i);
      for(let j=0;j<20;j++){
        const a=u-.414+j*.0414,b=a+.0414,v=17.173-i*.008;
        const idx=g.i.length;
        g.quad(null,P(a,4.624,v),P(b,4.624,v),P(b,h(j+1),v),P(a,h(j),v),[0,0,-s],[flax,trim,iron][i]);
        g._fixWinding(idx);
      }
    }
  }

  // Window coverings have a tucked return behind the entertainment unit.
  pipe(P(7.68,6.039,9.211),P(15.724,6.039,9.211),.052,handle);
  for(const dir of [-1,1]){
    const edge=dir>0?15.716:7.736,wide=dir>0?1.025+.145*id:.458+.11*id;
    const val=(u,v)=>{
      const t=TAU*6*u+.183*v*Math.sin(7*u);
      return P(edge-dir*u*wide*(.89+.11*v),6-v*(2.507+.031*Math.cos(t)),
        9.216+Math.cos(t)*.074+.077*v*u);
    };
    const n=36;
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n,t=(a+b)*Math.PI*6,idx=g.i.length;
      const nx=Math.sin(t)*X*dir,ny=-s*.326,d=Math.hypot(nx,ny);
      for(const [lo,hi,c] of [[0,.048,wood],[.048,.938,id%2?flax:cream],[.938,.949,bed],[.949,1,flax]])
        g.quad(null,val(a,lo),val(b,lo),val(b,hi),val(a,hi),[nx/d,0,ny/d],c,0,52);
      g._fixWinding(idx);
    }
  }
  box(12.22,4.109,9.839,3.28,.028,.866,kraft,0,13);
  for(const u of [10.974,11.808,12.642,13.476]){
    box(u,3.733,10.267,.792,.602,.028,wood,0,13);
    box(u,3.904,10.308,.421,.039,.059,handle);
  }
  for(const u of [10.827,13.631]){
    rb(u,4.431,9.897,.254,.61,.32,navy,15);
    for(const [y,r] of [[4.341,.199],[4.611,.095]]){
      pipe(P(u,y,10.057),P(u,y,10.077),r,iron,18);
      pipe(P(u,y,10.077),P(u,y,10.093),r*.57,dark,16);
    }
  }
  if(id!==2){
    lightAt(12.22,4.823,10.164,3.791,[.194,.491,.636],.355);
    courtBroadcast(P(12.22,4.87,9.795),s,id);
  }
  box(11.692,4.13,10.133,.239,.031,.081,navy);
  for(let i=0;i<7;i++)box(11.616+i*.023,4.149,10.132,.017,.009,.05,i===0?bed:zinc);
  box(8.049,6.141,13.08,2.591,.023,.035,zinc);
  for(const side of [-1,1])box(8.05+side*1.228,6.183,13.08,.071,.113,.531,white);
  bar(P(8.05,6.332,9.232),P(8.05,6.332,17.379),.045,iron);
}

// Last cable broadcast. Draw in the existing sign array, including the
// dark scanlines and a couple of torn bands of weak signal.
function courtBroadcast(p,s,id){
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;
  const c=cv.getContext('2d'),R=mulberry(8121+id);
  c.fillStyle='#041521';c.fillRect(0,0,512,256);
  for(let i=0;i<7;i++){
    c.fillStyle=['#a1baba','#d4ab5b','#56c4c7','#45906c','#ba6281','#b9534d','#42498e'][i];
    c.fillRect(i*73,0,74,46);
    c.fillRect(512-i*73-74,187,74,24);
  }
  c.fillStyle='#81afb8';c.fillRect(30,78,12,78);
  c.font='700 54px "Quiver Cn",sans-serif';c.fillStyle='#a7d3d7';
  c.fillText('SIGNAL LOST',65,120,382);
  c.font='700 21px "Quiver Cn",sans-serif';c.fillStyle='#658a9e';
  c.fillText('NQ  /  07       DIGITAL NETWORK',67,152,389);
  c.fillText('CHANNEL   '+(id+11),335,238,144);
  for(let i=0;i<2100;i++){
    c.fillStyle=i%2?'rgba(218,242,251,.09)':'rgba(0,0,0,.14)';
    c.fillRect(Math.floor(512*R()),Math.floor(256*R()),1+20*R(),1);
  }
  for(let i=0;i<256;i+=3){c.fillStyle='rgba(0,0,0,.26)';c.fillRect(0,i,512,1)}
  WORLD.signs.push({tex:canvasTex(cv),m:M4.trs(M4.create(),...p,0,s>0?0:Math.PI,0,2.27,1.251,1),
    col:[.729,.923,.924],mode:0,seed:.47,add:false,print:true});
}

// Chequer plates, joints, anti-slip edge paint and real fasteners on
// the raised links. Keep the original rail clearance and aiming gaps.
function courtCrossing({length,hw,covered,beam,point,bar,pipe,light,iron,zinc,dark,paint}){
  const tile=length/Math.ceil(length/1.85);
  const yellow=[.457,.192,.026],glass=[.674,.813,.817];
  for(let j=0;j<Math.round(length/tile);j++){
    const u=tile*(j+.5);
    beam(u,0,.003,tile-.018,2*hw-.251,.009,j%2?[.147,.152,.146]:[.127,.144,.14],0,54);
    beam(u-tile/2,0,.001,.008,2*hw-.252,.004,dark);
    for(const side of [-1,1]){
      const v=side*(hw-.208);
      beam(u,v,.009,tile-.079,.061,.005,j%4?yellow:paint,.019,4);
      for(const a of [-1,1]){
        const k=u+a*(tile*.5-.071),b=side*(hw-.304);
        pipe(point(k,b,.008),point(k,b,.016),.058,dark,8);
        pipe(point(k,b,.015),point(k,b,.027),.031,zinc,6);
      }
    }
  }
  const cols=Math.ceil(length/1.26);
  for(const side of [-1,1]){
    const b=(hw-.07)*side;
    beam(length*.5,b,.084,length,.104,.123,iron);
    for(let j=0;j<=cols;j++){
      const u=j*length/cols;
      beam(u,b,.044,.171,.127,.07,zinc);
      for(const h of [.951,.144])beam(u,b,h,.079,.071,.073,zinc);
      if(j<cols){
        const dx=length/cols;
        beam(u+dx*.5,b,1.078,dx*.284,.061,.012,[.502,.398,.204]);
        if(j%2===0){
          beam(u+.13,b,.412,.179,.081,.096,iron);
          beam(u+.13,b-side*.047,.412,.138,.024,.05,[1,.551,.229],.641,43);
        }
      }
    }
    if(!covered)continue;
    pipe(point(0,b*.738,2.569),point(length,b*.738,2.569),.067,zinc);
    for(let j=0;j<=4;j++){
      const u=j*length/4;
      beam(u,b*.74,2.612,.113,.151,.141,iron);
      beam(u,b,1.239,.207,.128,.312,iron);
      for(let i=0;i<3;i++){
        const h=1.146+.092*i;
        pipe(point(u,b,h),point(u,b-side*.087,h),.046,zinc,6);
      }
      bar(point(u,b,2.051),point(u,b*.436,2.692),.063,zinc);
    }
  }
  if(covered){
    for(const k of [.196,.5,.804]){
      const u=k*length;
      beam(u,0,2.593,.258,1.821,.11,iron);
      for(const side of [-1,1]){
        beam(u+side*.084,0,2.533,.03,1.696,.061,zinc);
        beam(u,.871*side,2.512,.251,.102,.103,dark);
      }
      if(k===.5)continue;
      beam(u,0,2.511,.145,1.621,.038,glass,.642,43);
      light(...point(u,0,2.246),5.89,[.754,1.071,1.172],.619);
    }
    for(let i=0;i<19;i++)beam((i+.5)*length/19,0,2.783,.046,hw*2+.276,.058,iron);
  }else{
    for(const side of [-1,1])light(...point(length*.5,(hw-.24)*side,.471),3.36,[.803,.426,.139],.224);
  }
}

function courtArcade({id,P,box,bar,pipe,lightAt,trim,iron,zinc,dark,cream,wood}){
  // Wired surface lights follow the actual turn of the breezeway. Painted
  // ceramic bands and unit markings stop at each opening.
  const mint=[.164,.296,.265],label=[.73,.664,.491],lamp=[.91,.818,.649];
  for(const v of [7.42,13.51]){
    const near=v<10;
    const y=near?2.887:2.947;
    for(const u of (near?[3.07,8.34,13.35]:[8.42,13.722])){
      box(u,3.021,v,.092,.162,.129,iron);
      for(const s of [-1,1])box(u+s*.857,y,v,.073,.18,.425,zinc);
      if(near||u===8.42)continue;
      box(u,y,v,1.79,.13,.384,iron);
      box(u,y-.074,v,1.594,.037,.207,lamp,.693,43);
      lightAt(u,2.64,v,6.23,[1.146,.761,.425],.653);
    }
    for(const off of [-.149,.149])pipe(P(near?.08:6.492,3.024,v+off),P(15.965,3.024,v+off),.063,zinc,8);
  }
  for(const y of [.129,1.178,1.24]){
    const h=y<1?.224:.042,c=y<1?iron:cream;
    box(11.271,y,15.912,9.461,h,.042,c);
    box(6.426,y,13.154,.035,h,5.461,c);
    box(13.217,y,11.894,5.543,h,.044,c);
  }
  for(const u of [7.464,9.232,13.412]){
    const y=1.895;
    box(u,y,15.874,1.322,.931,.055,iron);
    for(let i=0;i<4;i++){
      const x=u-.471+i*.319;
      box(x,y,15.837,.279,.863,.036,i%3?mint:trim);
      box(x,y+.212,15.798,.199,.163,.046,label);
      for(let j=0;j<5;j++)box(x,y-.129-j*.061,15.817,.16,.027,.028,dark);
    }
    pipe(P(u,y+.367,15.785),P(u,3.067,15.785),.103,zinc);
    for(const x of [-.371,0,.371]){
      bar(P(u+x,1.472,15.817),P(u+x,1.282,15.786),.036,dark);
      bar(P(u+x,1.282,15.786),P(u+x+.168,.941,15.81),.036,dark);
    }
  }
  box(3.106,2.887,9.51,5.641,.112,.263,iron);
  box(3.106,2.818,9.534,5.422,.037,.101,lamp,.818,43);
  for(const u of [1.419,4.714])lightAt(u,2.348,8.684,4.239,id%2?[1.108,.715,.414]:[.733,1.086,1.114],.629);
  if(id===0){
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      const u=.77+i*.686,h=.67+j*.424;
      box(u-.112,h-.076,10.046,.167,.074,.014,cream);
      for(let k=0;k<3;k++)box(u-.157+k*.043,h-.077,10.034,.017,.042,.011,iron);
      pipe(P(u+.232,h-.093,10.04),P(u+.232,h-.093,10.016),.026,dark,6);
    }
    for(let i=0;i<4;i++){
      const u=1.61+i*.422;
      for(const j of [-.162,.162])box(u+j,.2,9.607,.036,.368,.021,cream);
      box(u,.393,9.854,.052,.016,.457,cream);
    }
  }else if(id===1||id===2){
    for(let i=0;i<4;i++)for(const h of [.61,1.78]){
      const u=1.2+i*1.27;
      for(let k=0;k<6;k++)box(u-.391+.099*k,h+.363,9.162,.041,.067,.015,k%2?iron:dark);
      box(u+.061,h+.362,9.172,.079,.071,.017,cream);
      for(let j=0;j<4;j++)box(u-.491,h-.396+j*.041,9.229,.119,.019,.038,dark);
      const full=(i+2*h)%3<1.5;
      if(full){
        for(let j=0;j<4;j++){
          const a=1.74*j+id,k=u+.111*Math.sin(a),y=h-.174+.089*Math.cos(a);
          pipe(P(k,y,9.074),P(k,y,9.05),.184,[wood,mint,iron,cream][j],12);
        }
      }
      pipe(P(u-.114,h+.053,9.074),P(u-.114,h+.053,9.048),.046,[.438,.49,.5],10);
    }
  }
}
