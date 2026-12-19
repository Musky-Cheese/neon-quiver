// Port Seven. The paved quay ends at x=228.5, the water surface is
// 1.30 m below it. Keep the same grid at the junctions to avoid opening
// cracks as the tide rolls past the gangways.
function tidalBasin(g){
  const ink=[.012,.02,.024],xs=[],zs=[];
  for(let i=0;i<=97;i++)xs.push(228.5+i*.5);
  for(let i=1;i<=44;i++)xs.push(277+i*(.92+.216*i));
  for(let i=-128;i<=120;i++)zs.push(i*.5);
  for(let i=1;i<=34;i++){
    const v=i*(.99+.271*i);
    zs.push(60+v);zs.unshift(-64-v);
  }
  const w=xs.length;
  for(let j=0;j<zs.length;j++)for(let i=0;i<w;i++){
    const q=g._vert(null,xs[i],-1.3,zs[j],0,1,0,ink,0,23);
    if(i&&j)g.i.push(q-w-1,q-1,q,q-w-1,q,q-w);
  }
  outerRoads(g);
}

// Low relief on the far shore, a bulk terminal and ships at anchor.
// Atmospheric extinction in the normal city shader separates the planes.
function outerRoads(g){
  const {box,bar,cylinder}=commerceKit(g),rnd=mulberry(7551712);
  const steel=[.118,.134,.161],concrete=[.242,.251,.246],oil=[.047,.051,.061];
  const rust=[.347,.098,.041],stripe=[.57,.443,.323],mist=[.108,.136,.158];
  const white=[.775,.844,.872],amber=[1,.452,.192],red=[.82,.049,.021];
  for(let layer=0;layer<2;layer++){
    let last;
    for(let i=0;i<=175;i++){
      const z=-387+4.46*i,x=558+layer*82-54*Math.sin(i*.039+layer*3.249);
      const h=15+layer*22+Math.cos(i*.071+layer*4.12)*14+Math.sin(i*.232)*3.39+rnd()*4.06;
      const top=[x,h,z],bottom=[x,-3,z];
      if(last)g.quad(null,last.bottom,bottom,top,last.top,[-1,0,0],layer?mist:[.051,.076,.092]);
      last={bottom,top};
    }
  }
  // The old skyline runs along the north bank. A sea wall and ferry
  // wharves connect the tower foundations to the basin.
  box(329,-.325,-267,210,6.647,246,steel);
  box(329,2.997,-146,211,.492,6.689,concrete);
  for(let j=0;j<23;j++){
    const x=232+j*8.93;
    box(x,1,-142.537,.951,4.36,.89,oil);
    if(j%4===0){
      cylinder(x,8.295,-145,.246,10.47,oil,4);
      box(x,13.405,-144,.692,.616,2.88,white,43,.707);
    }
    box(x+4.4,5.222,-149,8.6,4.022,3.961,j%5?[.196,.171,.138]:rust);
  }
  for(const [x,z,d] of [[446,-127,103],[472,132,84],[492,-29,78]]){
    box(x+13,.37,z,45,4.64,d,steel);
    for(let j=0;j<10;j++){
      const h=3.12+8*rnd(),p=z+(j/10-.466)*d;
      box(x+7,2.5+h*.5,p,19,h,8.19,rnd()<.3?rust:concrete);
      box(x+7,2.56+h,p,19.7,.33,8.8,steel);
      box(x-2.55,h+1,p,.14,.691,6.89,j%2?white:amber,0,.573);
    }
    for(let j=0;j<18;j++){
      const h=6+Math.pow(rnd(),3)*49,p=z+(rnd()-.48)*d;
      const u=x+23+rnd()*36;
      box(u,h*.5,p,6+12*rnd(),h,6+12*rnd(),j%3?mist:concrete,1);
      if(h>22){
        box(u,h+2,p,.67,5.21,.67,steel);
        box(u,h+5,p,1.08,1.26,1.08,red,24,.732);
      }
    }
    for(let i=-1;i<=1;i++){
      const y=27+rnd()*7.7,v=z+i*24,u=x-2;
      const C=i%2?rust:steel;
      for(const s of [-1,1]){
        const w=v+s*3.382;
        bar([u-3,2.3,w],[u,y,w],1.191,C);
        bar([u+9,2.3,w],[u,y+9.88,w],1.245,C);
        bar([u,y,w],[u+9,2.3,w],.78,C);
        bar([u-27,y+2.812,w],[u+1,y+9.69,w],.257,oil);
        bar([u+1,y+9.69,w],[u+13,y+2.812,w],.324,oil);
      }
      box(u-7,y,v,41.59,1.63,6.943,C);
      box(u+1,y+9.69,v,2.432,1.773,8.991,steel);
      box(u+1,y+10.9,v,.818,.765,.857,red,24,1.256);
      box(u+9,y+2,v,6.123,3.879,6.782,concrete);
      box(u-13,y-2.19,v,3.123,2.84,3.408,amber,43,.61);
    }
  }
  // A stern deckhouse, deck fittings, a flared bow and box stacks.
  for(const [x,z,scale,dir] of [[351,44,.733,1],[407,-61,.67,-1],[386,178,.912,-1]]){
    const B=(u,y,v,w,h,d,c,a=0,e=0)=>
      box(x+u*scale,-1.389+y*scale,z+v*dir*scale,w*scale,h*scale,d*scale,c,a,e);
    B(0,2,0,13.14,7.882,61,oil);
    B(0,1.19,0,13.273,1.516,61.2,rust);
    B(0,6.091,0,13.438,.436,61.7,steel);
    const a=g.i.length;
    const P=(u,y,v)=>[x+u*scale,-1.389+y*scale,z+v*dir*scale];
    for(const d of [-1,1]){
      g.quad(null,P(d*6.568,6,30.42),P(d*.043,7.252,42.6),P(0,-1.25,37),P(d*6.5,-1.25,30.42),
        [d*.889,-.159,dir*.43],oil);
      const off=z-dir*scale*22.54;
      for(let j=0;j<4;j++){
        B(d*5.406,8.18+j*2.43,-22.54,.307,.611,7.426,j%2?amber:steel,0,.351);
        B(d*5.698,7.351+j*2.43,-22.54,1.047,.124,9.745,concrete);
      }
      bar([x+d*scale*4.7,scale*14,off],[x,scale*23.8,off],.099,oil);
    }
    g._fixWinding(a);
    B(0,11.325,-22.54,10.771,10.011,10.12,stripe);
    B(0,17.357,-22.36,14.112,2.68,10.911,concrete);
    B(0,17.544,-22.36,14.289,1.109,11.055,steel);
    B(0,21.183,-22.5,.297,9.91,.297,steel);
    B(0,24.521,-22.5,5.121,.313,.437,steel);
    B(0,26.201,-22.5,.477,.51,.489,red,24,.762);
    B(0,13.98,-28.579,3.16,14.845,3.788,oil);
    for(let j=0;j<7;j++){
      const n=1+Math.floor(2.4*rnd());
      for(let i=0;i<n;i++)B(0,7.69+i*2.781,-12.57+j*6.324,12.843,2.64,6.22,[steel,rust,concrete,oil][(i*5+j)%4]);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=288+44*i,z=side*(67+i*8);
      cylinder(x,-1.173,z,2.481,1.529,side>0?rust:steel);
      cylinder(x,1.13,z,.28,3.317,steel);
      cylinder(x,2.798,z,.62,.723,side>0?red:[.243,.94,.716],24,.716);
    }
  }
}

// Port records and cargo markings go in the existing decal batches.
// With the power off paper retains the same diffuse contrast as the pumps.
function freightLabel(code,sub,style,serial){
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;
  const c=cv.getContext('2d'),ink=style?'#152023':'#dcd6b5',stock=style?'#dcd6b5':'#132736';
  c.fillStyle=stock;c.fillRect(0,0,512,256);
  c.fillStyle=ink;c.fillRect(19,17,482,49);
  c.fillStyle=stock;c.font='700 36px "Quiver Cn",sans-serif';c.fillText('PORT SEVEN      /      '+serial,29,54,427);
  c.fillStyle=ink;c.font='700 64px "Quiver Cn",sans-serif';c.fillText(code,25,131,463);
  c.font='700 28px "Quiver Cn",sans-serif';c.fillText(sub,25,171,460);
  if(style){
    const rng=mulberry(371+serial.length*code.charCodeAt(1));
    for(let x=26;x<474;x+=2+Math.floor(rng()*7))c.fillRect(x,188,2+Math.floor(5*rng()),48);
  }else{
    c.fillStyle='#ffad42';
    for(let i=0;i<8;i++)c.fillRect(24+59*i,196,45,41);
  }
  return canvasTex(cv);
}
function cargoPrint(tex,p,yaw,w,a=.496){
  WORLD.signs.push({tex,m:M4.trs(M4.create(),...p,0,yaw,0,w,w*.5,1),col:[a,a,a],seed:.36,mode:0,add:false,print:true});
}

// Look through the windows into a sealed weighbridge office. Its original
// collision box remains solid. Work surface faces the inbound traffic.
function portOffice(g){
  const {box,bar,tube,cylinder,lathe}=commerceKit(g);
  const iron=PORT_IRON,zinc=MK_STEEL,navy=PORT_OIL,metal=[.345,.37,.327],file=[.596,.354,.153];
  const glass=(x,z,w,d)=>WORLD.glass.push({m:M4.trs(M4.create(),x,2.283,z,0,0,0,w,1.284,d),c:[.092,.219,.266]});
  const marker=freightLabel('CHECK IN','WEIGHBRIDGE     /     ENTRY','', 'D9');
  for(const side of [-1,1]){
    glass(156,1.104*side,5.856,.019);
    for(const y of [1.692,2.362,2.889])box(156,y,side*1.123,5.965,.05,.083,zinc,4);
    box(156,1.778,.771*side,5.69,.066,.607,metal,4);
    box(156,2.814,side*.652,4.289,.074,.17,iron,4);
    box(156,2.772,side*.652,4.197,.029,.141,PORT_LIGHT,43,.786);
    cargoPrint(marker,[156,1.017,1.164*side],side>0?0:Math.PI,1.444,.648);
    for(const x of [153.341,158.68]){
      box(x,2.263,side*.872,.165,1.31,.45,iron,4);
      box(x,2.408,side*1.184,.217,.394,.174,navy,4);
      box(x,2.443,side*1.277,.131,.161,.035,zinc,4);
      box(x,2.333,side*1.283,.113,.038,.04,side>0?NEON.red:NEON.lime,0,.497);
    }
    for(const x of [154.764,157.522]){
      box(x,1.867,side*.758,.083,.207,.07,navy,4);
      box(x,2.091,side*.746,.683,.392,.066,navy,15);
      box(x,2.102,side*.703,.647,.35,.031,side>0?PORT_LIGHT:[.832,.371,.118],43,.564);
      for(let i=0;i<7;i++)box(x-.159,1.997+i*.016,side*.789,.256,.008,.026,iron);
      cord(x,side);
    }
    function cord(x,d){
      tube([[x,2.011,d*.786],[x+.261,1.863,d*.802],[x+.37,1.848,d*.736],[x+.395,1.816,d*.47]],.009,navy,15);
    }
    box(155.916,2.062,side*.88,.817,.463,.113,iron,4);
    for(let j=0;j<6;j++){
      const y=1.899+j*.06;
      box(155.898,y,side*.948,.721,.043,.016,j===3?navy:zinc);
      for(const a of [-1,1])box(155.644+.213*a,y,side*.963,.032,.02,.012,j%3?NEON.lime:PORT_GOLD,0,.6);
    }
    for(let j=0;j<7;j++){
      const u=157.931+j*.099,h=.336+.043*Math.sin(j);
      box(u,1.811+h/2,.759*side,.091,h,.32,[iron,file,navy,metal][j%4]);
      box(u,2.002,.929*side,.069,.161,.019,MK_IVORY);
      box(u,1.874,.929*side,.027,.027,.018,navy,4);
    }
    const x=154.99+1.42*side;
    lathe(x,1.812,.845*side,[[.079,0],[.084,.189],[.077,.197],[.066,.162,MK_TEA]],MK_IVORY,49);
    for(let j=0;j<8;j++)box(156.663+.04*Math.sin(j),1.817+.013*j,.731*side,.42,.013,.32,j%2?file:MK_IVORY);
  }
  for(const d of [-1,1]){
    const x=156+2.95*d;
    glass(x,0,.019,2.201);
    for(const y of [1.691,2.36,2.871])box(x,y,0,.086,.052,2.261,zinc,4);
    for(const z of [-1.079,0,1.079])box(x,2.264,z,.094,1.32,.086,iron,4);
    box(x,1.232,.06,.176,.418,1.692,iron,4);
    for(let j=0;j<7;j++)box(x+d*.112,1.086+j*.049,.061,.066,.018,1.58,zinc,4);
  }
  for(const x of [154.22,157.714]){
    box(x,1.99,0,.461,.713,.123,navy,52);
    box(x,2.355,0,.322,.134,.15,navy,52);
  }
  cylinder(158.137,3.821,-.719,.049,1.12,iron,4);
  bar([157.829,3.412,-.72],[158.131,3.813,-.719],.029,metal);
  for(let j=0;j<4;j++)box(158.137,4.123+j*.084,-.719,.523-j*.061,.019,.021,zinc,4);
  cylinder(153.38,3.503,.912,.229,.224,PORT_GOLD,24,.938);
  WORLD.lights.push({p:[155.995,2.546,.06],r:3.722,c:[.765,.89,.82],shop:true,shelter:true,daylight:.878});
}

function portPassage(g){
  const {box,bar,cylinder,tube}=commerceKit(g);
  const hull=[.502,.529,.46],iron=PORT_IRON,dark=PORT_OIL,brass=[.596,.315,.076],red=[.502,.048,.026];
  const manifest=freightLabel('SHIP STORES','CREW ONLY    /    ACCESS  02',false,'V7');
  const cert=freightLabel('D 04    /    105','FREIGHT   •   412 KG    /    DRY',true,'BOND');
  for(const side of [-1,1]){
    const v=side<0?19.23:23.838;
    for(let i=-2;i<=2;i++){
      const x=242+1.963*i;
      box(x,1.903,v-side*.068,1.637,.066,.109,hull,4);
      for(const t of [-1,1]){
        box(x+t*.819,1.202,v-side*.066,.062,1.316,.08,hull,4);
        box(x+t*.754,2.424,v-side*.083,.03,.447,.061,iron,4);
      }
      box(x+.49,1.426,v-side*.124,.168,.471,.147,dark,4);
      bar([x+.488,1.48,v-side*.252],[x+.134,1.476,v-side*.253],.052,brass);
      bar([x+.488,1.48,v-side*.252],[x+.49,1.48,v],.063,brass);
      box(x+.482,1.29,v-side*.221,.054,.093,.044,hull,4);
      for(let j=0;j<5;j++)box(x-.016,.644+.064*j,v-side*.083,1.056,.041,.079,dark,4);
      box(x-.5,1.579,v-side*.09,.491,.311,.076,hull,4);
      cargoPrint(i===0?manifest:cert,[x-.5,1.579,v-side*.138],side<0?0:Math.PI,.461,.56);
      for(const h of [.927,1.646,2.966])cylinder(x-.858,h,v-side*.105,.098,.231,dark,4);
    }
    const a=side<0?19.994:23.071;
    for(let j=0;j<3;j++){
      const v=a+side*j*.181;
      tube([[235.811,3.381,v],[237.16,3.383,v],[237.361,3.257,v],
        [243.615,3.247,v],[243.838,3.39,v],[248.21,3.39,v]],.053,[iron,brass,red][j],4);
    }
    for(let j=0;j<10;j++){
      const x=236.717+j*1.201;
      box(x,3.18,a+side*.171,.076,.057,.671,hull,4);
      for(const off of [-.313,.313])box(x,3.35,a+side*.171+off,.042,.351,.036,hull,4);
    }
    box(242,.389,21.496+side*1.725,10.592,.014,.122,PORT_GOLD,0);
  }
  const on=freightLabel('TRANSIT  /  07','DECK PLAN      •      STBD',false,'CREW');
  box(241.63,2.413,19.41,1.371,.79,.087,dark,4);
  box(241.63,2.412,19.461,1.348,.747,.044,hull,4);
  cargoPrint(on,[241.63,2.412,19.489],0,1.311,.834);
  for(let i=0;i<4;i++)box(240.853+i*.13,1.831,19.394,.096,.039,.086,i%3?iron:red,15);
  for(const x of [237,241.972,246.944]){
    box(x,3.459,21.493,.33,.079,3.947,iron,4);
    box(x,3.398,21.493,.191,.052,3.76,PORT_LIGHT,43,.593);
  }
}

function portRackDetail(g){
  const {box,bar,tube}=commerceKit(g);
  const ink=PORT_OIL,beam=PORT_IRON;
  const label=[
    freightLabel('NQ   /  44  012','RADIO      /      181 kg',true,'D7'),
    freightLabel('NQ   /  04  632','TOOLS      /      254 kg',true,'D3')
  ];
  for(const z of [-43.54,-37.128]){
    for(let n=0;n<3;n++)for(let i=0;i<5;i++){
      const x=169.537+1.328*i,y=[.135,2.08,4.094][n]+.677;
      for(const s of [-1,1]){
        const p=z+s*.804;
        if(s===-1)box(x,y+.159,p,.392,.269,.019,MK_IVORY);
        cargoPrint(label[(n+i)%2],[x,y+.159,p+.016*s],s>0?0:Math.PI,.369,.671);
        for(const t of [-1,1]){
          box(x,y+.479*t,p,1.211,.101,.049,MK_OAK,13);
          box(x+t*.561,y,p,.092,.852,.047,MK_BAMBOO,13);
          box(x+t*.381,y-.269,p+s*.009,.116,.128,.041,beam,4);
          box(x+t*.381,y-.269,p+s*.031,.073,.069,.02,ink,4);
        }
      }
    }
    for(const x of [168.599,175.885]){
      for(let s=0;s<2;s++){
        const v=z+(s?.925:-.925);
        box(x,2.604,v,.29,5.139,.191,beam,4);
        for(let n=0;n<13;n++)box(x, .493+.334*n,v+(s?.107:-.107),.117,.092,.014,ink,4);
      }
      for(let i=0;i<3;i++){
        const p=x+(x>172?.151:-.151);
        bar([p,.28+1.543*i,z-.828],[p,1.742+1.543*i,z+.828],.078,MK_STEEL);
        bar([p,.28+1.543*i,z+.828],[p,1.742+1.543*i,z-.828],.078,MK_STEEL);
      }
    }
  }
  for(const x of [171.13,181.164]){
    for(const side of [-1,1])box(x+side*.227,7.609,-40.638,.052,.28,10.327,beam,4);
    for(let j=0;j<8;j++)box(x,7.485,-45.539+j*1.42,.522,.107,.085,beam,4);
    tube([[x,7.539,-35.492],[x,7.655,-34.723],[x,7.923,-34.325]],.024,ink);
    for(const z of [-36.38,-40.13,-44.89]){
      WORLD.lights.push({p:[x,5.018,z],r:8.4,c:[.586,.811,.882],shop:true,shelter:true,daylight:.656});
    }
  }
}

function berthFittings(g){
  const {m,box,bar,tube,lathe,cylinder}=commerceKit(g);
  const iron=PORT_IRON,oil=PORT_OIL,gold=PORT_GOLD,cream=MK_IVORY,rust=[.334,.125,.033];
  // Ribbed black fenders and tie chains occupy only the gap between hull
  // and quay. Cylinder radius is half the beam passed to the kit.
  for(const z of [-38.79,-30.458,-20.721,-9.629,7.864,14.047,21.06,27.316]){
    box(229.084,-.603,z,.214,1.264,1.268,iron,4);
    box(229.363,-.699,z,.452,1.283,1.107,oil,15);
    for(let i=0;i<6;i++)box(229.61,-.696,z-.437+i*.177,.118,1.212,.109,[.035,.037,.031],15);
    for(const s of [-1,1]){
      box(229.3,-.01,z+s*.611,.286,.063,.201,rust,4);
      for(let k=0;k<7;k++){
        const t=k/6;
        g.ring(M4.trs(m,229.029+t*.508,-.027-t*.511-.046*Math.sin(Math.PI*t),z+s*.628,
          k%2?Math.PI/2:0,0,-.735,1.14,1,.82),iron,0,4,.076,.014,9,4);
      }
    }
  }
  for(const z of [-28,-18,-7,5,16]){
    for(let k=0;k<4;k++){
      const ring=[];
      for(let i=0;i<=24;i++){
        const a=TAU*i/24;
        ring.push([227.07+.493*Math.sin(a),.171+k*.072+i*.0011,z+.193*Math.cos(a)]);
      }
      tube(ring,.039,[.396,.211,.094],13,0,7);
    }
    const p=z+1.106;
    for(let i=0;i<3;i++)cylinder(233.682,1.124+i*.038,p,.507,.029,iron,4);
    lathe(233.681,1.09,p,[[.19,0],[.199,.073],[.165,.106],[.15,.244],[.193,.27],[.19,.31]],gold,4);
    for(const s of [-1,1])box(233.688,.82,p+.362*s,.368,.169,.042,oil,4);
  }
  for(const x of [233.22,250.47]){
    const inside=x>240?-1:1;
    for(const z of [-25.565,-11.23,10.17,24.82]){
      const p=x+.104*inside;
      box(p,1.339,z,.078,.281,1.14,iron,4);
      box(p+.064*inside,1.33,z,.091,.118,1.032,PORT_LIGHT,43,.621);
      tube([[x,.482,z-1.42],[x,1.31,z-.707],[p,1.308,z-.537]],.019,oil);
      WORLD.lights.push({p:[p+inside*.23,1.175,z],r:4.89,c:[.621,.733,.815],shop:true,daylight:.149});
    }
    for(const z of [-19.72,14.836]){
      g.ring(M4.trs(m,x+.162*inside,1.231,z,0,0,Math.PI/2,1,1,1),[.735,.133,.037],0,15,.318,.069,25,8);
      for(let i=0;i<4;i++){
        const a=i*Math.PI*.5+.7;
        box(x+.162*inside,1.231+.318*Math.sin(a),z+.318*Math.cos(a),.138,.138,.132,cream,15,0,0,a);
      }
      bar([x,1.638,z],[x+.168*inside,1.571,z],.066,iron);
    }
  }
}
