// NQ 07 / field kit. Dimensions below are millimetres. Each rigid assembly
// is built once. Only the limbs, spools, cables and player change pose.
function buildBowHardware(){
  const paint=40, alloy=41, fibre=42, rubber=43, ink=44, webbing=45, thread=46;
  const oxide=[.066,.076,.08],black=[.014,.016,.018],ash=[.179,.198,.208],grey=[.094,.107,.121],
    titanium=[.45,.46,.44],brass=[.407,.198,.061],warm=[.67,.284,.073],steel=[.228,.229,.224],
    ivory=[.68,.669,.56],cloth=[.068,.067,.056],olive=[.106,.102,.073],carbon=[.041,.048,.056];
  const half=Math.PI/2,mat=(x,y,z,a=0,b=0,c=0,w=1,h=1,d=1)=>M4.trs(M4.create(),x,y,z,a,b,c,w,h,d);
  let g=new Geo();
  function finish(name,x=1000,y=x,z=x) {
    if(name==='nqCuff')for(let i=10;i<g.v.length;i+=11)g.v[i]+=10;
    const geo=g.build();
    geo.scale(1/x,1/y,1/z);
    MESH[name]=geo;
    g=new Geo();
  }
  function box(x,y,z,w,h,d,r,c,m=paint,a=0,b=0,l=0,e=0){
    const start=g.v.length;
    if(r)g.rbox(mat(x,y,z,a,b,l),w,h,d,r,c,e,m,1);
    else g.box(mat(x,y,z,a,b,l,w,h,d),c,e,m);
    // Exposed bevels wear to a lighter substrate. Object-space variation
    // is independent of the camera, the clock and the gameplay random seed.
    if(r&&m===paint)for(let i=start;i<g.v.length;i+=11){
      const v=g.v, side=Math.max(Math.abs(v[i+3]),Math.abs(v[i+4]),Math.abs(v[i+5]));
      const polish=Math.max(0,.987-side)*(.16+.25*Math.abs(Math.sin(v[i]*2+v[i+1]+v[i+2]*3)));
      for(let k=6;k<9;k++)v[i+k]+=polish;
    }
  }
  function rod(a,b,r,c,m=paint,n=8,e=0){
    g.cyl(M4.align(M4.create(),...a,...b,r*2,r*2),c,e,m,n);
  }
  function bar(a,b,w,d,r,c,m=paint){
    const M=M4.align(M4.create(),...a,...b,1,1);
    const l=Math.hypot(M[4],M[5],M[6]);
    for(let i=4;i<7;i++)M[i]/=l;
    g.rbox(M,w,l,d,r,c,0,m,1);
  }
  function bolt(x,y,z,r=5,c=steel){
    // A buried seat, chamfered washer and a genuinely recessed hex socket.
    const axis=mat(x,y,z,half,0,0,r,r,r);
    g.lathe(axis,[[1.34,-.26,black],[1.34,.01,black],[1.24,.11,oxide],[1,.14,c],[.89,.08,black],
      [.88,.16,black],[.85,.31,c],[.72,.43,titanium],[.39,.43,c],[.32,.36,oxide]],c,0,alloy,12,false);
    g.lathe(axis,[[.44,.437,oxide],[.37,.403,black],[.35,.20,black]],black,0,rubber,6);
  }
  function lead(pts,r,c,m=paint,e=0){
    g.tube(pts,pts.map(()=>r),c,e,m,7);
  }
  function diode(x,y,z,w,h,e=1){
    box(x,y,z,w+2,h+2,1.1,.5,black,rubber);
    box(x,y,z+.63,w,h,.33,0,ash,ink,0,0,0,e);
  }
  function band(y,r,w,c,m=paint,lip=.9){
    g.lathe(mat(0,y,0),[[r-3,-w/2,black],[r-lip,-w/2,c],[r,-w/2+lip,c],[r,w/2-lip,c],[r-lip,w/2,c],[r-3,w/2,black]],c,0,m,24,false);
  }
  // Injection moulded grip, flared palm stop and split fingers on the rest.
  g.lathe(mat(0,-33,12,0,0,0,.76,1,1),[[23,-58],[32,-52],[33,-46],[27,-41],[23,26],[18,37],[18,49]],black,0,rubber,18,true,true);
  for(let i=0;i<12;i++)g.lathe(mat(0,-71+5.1*i,12,0,0,0,.78,1,1),[[26.5-.32*i,-2],[27-.32*i,0],[26.5-.32*i,2]],oxide,0,webbing,16,false);
  box(-7,4,-10,26,67,38,6,oxide);
  box(12,12,-4,30,6,22,1.4,grey);
  for(const s of [-1,1])rod([14+s*1.2,13,0],[14+s*8.5,22,0],1.15,steel,alloy);
  // Pocketed riser. The forward fork and the web face have different
  // setbacks so the openings show parallax when the bow turns sideways.
  for(const s of [-1,1]){
    const P=(x,y,z)=>[x,y*s,z];
    const root=s===1?[-13,38,-6]:[0,-79,-9];
    const fork=P(-6,111,-31),ankle=P(-4,170,-27);
    bar(root,fork,27,29,4.7,grey);
    bar(fork,ankle,22,27,5,oxide);
    bar(ankle,P(1,216,10),29,19,4.2,grey);
    for(const u of [-1,1]){
      const shoulder=P(-6+u*19,122,9), bridge=P(-4+u*23,181,6);
      bar(root,shoulder,11,18,2.6,grey);
      bar(shoulder,bridge,10,19,2.8,oxide);
      bar(bridge,P(u*19,215,19),12,21,2.1,grey);
      bar(P(u*18-4,126,4),P(u*8-4,152,-26),8,14,2.1,oxide);
      bar(P(u*8-4,152,-26),bridge,8,12,2.1,oxide);
      bar(P(-6+u*19,120,4),P(-3+u*20,170,-4),10,9,2,ash);
      bolt(-6+u*19,122*s,18,3.9);
      box(-4+u*23,181*s,15.6,7,10,1.6,.7,black,rubber);
      bolt(-4+u*23,181*s,16.5,3,brass);
    }
    bar(P(-22,122,3),P(17,122,3),17,15,3,ash);
    bar(P(-23,128,5),P(16,175,2),7,11,1.8,grey);
    bar(P(16,128,5),P(-24,175,2),6,9,1.4,steel,alloy);
    box(-3,s*111,13,19,30,11,2.2,oxide);
    box(-3,s*109,18.8,14,17,1.4,.5,black,rubber);
    diode(-3,s*107,19.6,7,2,1);
    bolt(-3,s*117,19.6,3.4);
    // The yoke surrounds both limb roots. Warm anodised edge, carbon
    // saddle and alignment arrows are separate at grazing angles.
    box(0,s*209,11,59,32,28,5.1,oxide);
    box(0,s*216,9,65,13,32,3.5,ash);
    box(0,s*209,24,43,27,8,2.8,black,rubber);
    box(0,s*210,28,26,22,3,.9,ash);
    bolt(0,210*s,29.5,7,steel);
    for(const u of [-1,1]){
      box(u*23,207*s,24,13,37,5,1.8,grey);
      bolt(u*23,208*s,26.5,4.8,brass);
      box(u*23,217*s,26.85,8,1.3,1,0,ivory,ink);
      box(u*23,223*s,24,10,4,7,1.9,brass,alloy);
    }
    // Twin bus contacts and routed, insulated wire, returning to the hub.
    lead([P(-12,83,-3),P(-23,96,4),P(-30,124,6),P(-31,163,7),P(-28,197,19)],1.7,black,rubber);
    lead([P(-14,87,2),P(-26,99,8),P(-33,124,8),P(-34,163,8),P(-29,197,21)],1.13,warm,rubber);
    box(-31,149*s,7,10,6,7,1.3,ash);
    bolt(-31,149*s,10,2.25);
  }
  // Sight rail, threaded carriage and its elevation witness marks.
  box(-28,78,-12,38,18,14,2.6,ash);
  box(-42,85,-3,13,77,14,2.2,oxide);
  box(-44,86,4.3,6,66,1,.25,black);
  for(let j=0;j<17;j++)box(-44.5,56+3.78*j,5,j%4?2:5,.83,.45,0,j%4?steel:ivory,ink);
  for(const y of [52,118])bolt(-42,y,5,3);
  box(-52,84,3,23,13,14,1.7,grey);
  bolt(-50,84,10,4.6,brass);
  rod([-74,94,-2],[-74,115,-2],4.5,black,alloy);
  for(let y=111;y<=117;y+=2)rod([-74,y,-2],[-74,y+1.42,-2],7.1,y===115?brass:grey,alloy,14);
  // Baffled rear aperture. Concentric faces instead of an opaque reticle.
  const sight=mat(-79,84,-2,half);
  g.lathe(sight,[[26,-15],[29,-13],[29,-8],[27,-5,grey],[27,5],[29,7],[29,11],[28,12,steel],[25,12,grey],
    [24,10,black],[23,9,black],[23,6,warm],[24,5,warm],[24,3,black],[24,-12,black],[26,-15]],oxide,0,paint,40,false);
  for(let j=0;j<12;j++){
    const a=j*TAU/12,l=j%3?1.6:3.5;
    box(-79+26*Math.sin(a),84+26*Math.cos(a),10.2,1.2,l,.64,0,ivory,ink,0,0,-a);
  }
  for(const i of [-1,0,1]){
    const y=84+i*6,x=-79+Math.abs(i)*4;
    rod([-99,y,-2],[x,y,-2],.85,black,paint,6);
    rod([x,y,-3],[x,y,2],i?1:1.48,ivory,ink,9,i?.37:2.3);
  }
  lead([[-88,57,-8],[-89,51,-6],[-77,46,-6],[-56,42,-4],[-32,45,-3],[-22,55,-2]],1.5,black,rubber);
  // Damped long rod and slide. The crossed cables pass through two eyes.
  rod([0,-73,8],[0,-73,-315],6.6,carbon,fibre,12);
  g.lathe(mat(0,-73,-290,-half),[[7,-12],[14,-9],[15,-7],[15,-4],[13,-2,brass],[13,1,brass],[14.5,3],[14.5,31],[13,34],[10,36]],oxide,0,paint,20);
  for(let i=0;i<5;i++)rod([0,-73,-294-5*i],[0,-73,-296-5*i],15.1,grey,alloy,16);
  rod([0,-96,-13],[-35,-80,91],3.5,carbon,fibre);
  box(-35,-80,91,23,16,16,3.4,black);
  for(const side of [-1,1])bolt(-35+side*5,-80,98,3.2,steel);
  finish('nqRiser');

  // Four pairs of continuous, tapered carbon leaf sections. Each segment
  // bends about its contact with the previous one as the string pays out.
  const width=[20.4,19,17.5,16,12], offset=[19.8,18.4,16.5,14.6,12.4];
  for(let i=0;i<4;i++){
    const h=LIMB_L[i]*1000;
    for(const s of [-1,1]){
      const x=offset[i]*s,dx=(offset[i+1]-offset[i])*s,theta=-Math.atan2(dx,h);
      const shape=mat(x+dx/2,0,0,0,0,theta);
      g.rbox(shape,width[i],h+2.1,16-i*1.3,2.1,carbon,0,fibre,2,[width[i+1]/width[i],.92]);
      // Lamination seam inside each edge. The serial plate and sighting
      // stripes stop at the collar, leaving the rest of the blade unpainted.
      for(const j of [-1,1]){
        const a=x+s*j*width[i]*.495,b=x+dx+s*j*width[i+1]*.495;
        bar([a,-h/2,1],[b,h/2,1],.66,1.32,.18,j>0?ash:oxide,alloy);
      }
      const z=8-i*.65;
      if(i===0){
        box(x,-31,z,20,35,4,1.4,grey);
        box(x,-16,z+2,19,3,1.1,.4,brass,alloy);
        bolt(x,-31,z+2,5.4,steel);
        box(x,-22,z+2,12,1.5,1,.15,ivory,ink);
        box(x,-1,z+.14,18,17,.68,0,s===1?warm:ash,ink,0,0,theta);
        for(let k=0;k<3;k++)box(x-5+k*5,0,z+.52,2.8,16,.28,0,oxide,ink,0,0,-.28);
        diode(x+dx*.65,21,z-.25,2.1,18,.55);
      }else if(i===1){
        for(let k=0;k<11;k++)box(x+dx*.19,-37+3.45*k,z-.1,k%3?8:4,1.8,.56,0,k===0?warm:steel,ink,0,0,theta);
        box(x+dx*.8,27,z-.33,10,3,.39,0,ivory,ink,0,0,theta);
      }else if(i===3){
        box(x+dx*.91,31,0,14,27,21,2.65,grey);
        bolt(x+dx*.94,34,10.4,4,steel);
      }
    }
    finish('nqLeaf'+i);
  }
  // Eccentric axle, six spokes, string track and two bus cable grooves.
  g.lathe(null,[[34,-7],[39,-7],[40,-5],[37,-4],[37,-2],[40,-1],[40,1],[37,2],[37,4],[40,5],[39,7],[34,7],[33,6],[33,-6],[34,-7]],grey,0,alloy,40,false);
  for(let i=0;i<6;i++){
    const a=TAU*i/6,b=a+.35;
    bar([7*Math.sin(a),0,7*Math.cos(a)],[35*Math.sin(b),0,35*Math.cos(b)],5,8,1.25,i?oxide:brass,alloy);
  }
  g.lathe(null,[[7,-22],[8,-21],[8,-18],[6,-17],[6,-8],[11,-7],[11,7],[6,8],[6,17],[8,18],[8,21],[7,22]],brass,0,alloy,16,true,true);
  finish('nqCam');

  // The sleeve uses the normalized joint frame in drawSleeve. Its creases,
  // stitching and load-bearing nylon strap sit proud of the original shell.
  for(const s of [-1,1]){
    const y=s===1?-96:7,r=s===1?44:47;
    band(y,r+2,33,black,rubber,1.6);
    band(y,r+3,26,s===1?olive:cloth,webbing);
    for(const u of [-1,1]){
      band(y+u*11,r+3.55,2.4,cloth,thread,.42);
      for(let j=-8;j<=8;j++){
        const arc=t=>[(r+4)*Math.sin(t),y+u*9,(r+4)*Math.cos(t)];
        rod(arc(.125*j),arc(.125*j+.078),.46,[.298,.247,.159],thread,4);
      }
    }
    // Open buckle carrying the webbing over the forearm.
    const bx=s>0?-11:13,bz=r+3;
    for(const u of [-1,1]){
      box(bx+u*13,y,bz,4,37,6,1.5,grey,alloy);
      box(bx,y+u*16,bz,27,4,6,1.55,steel,alloy);
    }
    box(bx,y,bz+1.2,24,22,3.3,1.55,cloth,webbing);
    box(bx-3,y,bz+2.9,4.6,29,4,1.27,ash,alloy);
    for(let i=-1;i<=1;i++)box(bx+6,y+i*5,bz+2.85,2.1,2,1.15,.3,black,rubber);
  }
  // Rubber dust boot and inner cuff. A short orange pull tab and cross stitch.
  for(let j=0;j<5;j++)band(-247+4.4*j,41+1.1*Math.sin(2*j),3.7,j===2?oxide:black,rubber,1.2);
  box(-25,-215,33,18,39,4,1.3,cloth,webbing,.12,-.59,.18);
  box(-25,-216,35,13,30,3,.8,warm,webbing,.12,-.59,.18);
  // Recessed instrument, two rails, countersunk screws and a marked bezel.
  box(0,-157,44,41,103,7,3.2,oxide);
  box(0,-157,47,35,97,4,1.75,grey);
  box(0,-157,48.8,31,87,2.4,1.2,black,rubber);
  for(const u of [-1,1]){
    box(u*18.3,-157,48,2.7,75,3,.8,steel,alloy);
    for(const j of [-1,1])bolt(u*14,-157+j*45,49.1,2.35,steel);
    for(let j=0;j<13;j++)box(u*13.2,-187+j*5.1,50.2,j%4===0?3.2:1.7,.75,.5,0,j===12?warm:ash,ink);
  }
  for(let j=0;j<4;j++)box(0,-189+j*19.7,50.25,22,12,1.45,1.05,oxide);
  box(-6,-116,50,9,2,.88,0,warm,ink);
  for(let j=0;j<4;j++)box(3+j*2.6,-116,50,1.1,2,.88,0,steel,ink);
  // Rear plate on the open portion of the shell. Service slots, fasteners,
  // a ribbed impact pad and interleaved ceramic protection.
  for(const [y,r] of [[-48,46],[92,49]]){
    box(0,y,r,53,83,9,4.3,oxide);
    box(0,y,r+3.7,47,78,5.1,2.15,grey);
    for(const j of [-1,1])for(const u of [-1,1])bolt(u*18.4,y+j*33,r+6.55,3.35);
    box(0,y,r+6,34,58,3.8,1.72,black,rubber);
    for(let j=0;j<6;j++)box(0,y-23+j*9,r+7.9,30,5,2.9,1.4,j===5?ash:oxide,rubber,-.12,0,-.08);
    for(const u of [-1,1])box(u*29,y,r-8,12,67,5,1.3,black,rubber,0,u*.65);
  }
  finish('nqCuff',85,550,80);

  // These contact patches follow the same phalanx landmarks as the
  // sculpted glove. Reinforced seams break up the knuckles at full draw.
  function pad(a,b,r,isThumb=false){
    const axis=M4.align(M4.create(),...a,...b,1,1,1,0,0);
    const len=Math.hypot(axis[4],axis[5],axis[6]);
    for(let i=4;i<7;i++)axis[i]/=len;
    const point=(t,u,rho)=>M4.pt(axis,rho*Math.cos(u),t*len,rho*Math.sin(u),[]);
    const profile=[[r*.81,-.5*len,black],[r,-.42*len,cloth],[r*1.04,-.29*len],[r*1.02,.29*len],[r*.97,.39*len],[r*.81,.46*len,black]];
    g.lathe(axis,profile,isThumb?olive:oxide,0,webbing,18,false);
    for(let j=-1;j<=1;j++){
      const t=j*.20;
      g.lathe(axis,[[1.011*r,t*len-.64,black],[1.047*r,t*len-.39],[1.047*r,t*len+.25],[1.01*r,t*len+.39,black]],
        isThumb?cloth:grey,0,rubber,18,false);
    }
    for(let j=0;j<4;j++){
      const a=TAU*j/4+.28;
      lead([point(-.46,a,.824*r),point(-.29,a,1.022*r),point(.29,a,1.013*r),point(.41,a,.896*r)],.48,cloth,thread);
      for(let k=-2;k<=1;k++)rod(point(k*.14,a,r*1.049),point(k*.14+.091,a,r*1.049),.195,isThumb?steel:grey,thread,4);
    }
  }
  pad([55,21,33],[51,33,16],13.35,true);
  pad([51,33,16],[40,36,4],11.7,true);
  for(let j=0;j<3;j++){
    const y=13-20.5*j;
    pad([33,y,38],[11,y,8],13.1-.35*j);
    pad([11,y,8],[-4,y,-6],11.8-.4*j);
  }
  finish('nqFingers');
  pad([32,13,31],[34,27,7],13.6,true);
  pad([34,27,7],[27,29,-9],11.5,true);
  for(let i=0;i<4;i++){
    const y=21-i*20.5;
    pad([-24,y,37],[-35,y-2,5],13.1-i*.53);
  }
  finish('nqKnuckles');

  // Satin carbon, translucent polymer nock with a slot for the string,
  // feather-cut elastomer vanes and indexing stripes around the foot.
  g.lathe(null,[[3,-338],[4.8,-330],[4.8,300],[5.2,305],[5.2,338],[4.85,341]],carbon,0,fibre,18);
  g.lathe(null,[[5,-339],[6.75,-335],[6.75,-330],[5.3,-329],[5.3,-323],[6,-321],[6,-318],[4.9,-316]],brass,0,alloy,16);
  for(const s of [-1,1])box(3.9*s,-339,0,4.7,16,10,1.9,ash,ink,0,0,0,.83);
  for(let i=0;i<3;i++){
    const vane=mat(0,-298,0,0,TAU*i/3-.47,0);
    const colour=i===0?warm:i===1?grey:oxide;
    g.extrude(vane,[[4.3,-31],[14.7,-30],[17.6,-24],[17.8,-10],[15.2,8],[10.6,32],[5,65],[4.3,65]],1.22,colour,0,rubber);
    for(const s of [-1,1]){
      const at=(x,y)=>M4.pt(vane,x,y,s*.66,[]);
      rod(at(11,-26),at(7,41),.76,i===1?ash:black,rubber);
      rod(at(14,-24),at(11,19),.46,i===0?ivory:grey,paint);
      for(let j=0;j<3;j++)rod(at(5,-21+4.6*j),at(14,-14+4.6*j),.54,ash,ink);
    }
  }
  for(const [y,h,r,c,m] of [[-237,12,5.3,black,rubber],[-228,4,5.6,brass,alloy],[-212,21,5.15,ash,paint],
      [-199,4,5.4,black,rubber],[-192,6,5.45,steel,alloy],[278,19,5.18,grey,paint],[296,5,5.35,brass,alloy]]){
    g.lathe(mat(0,y,0),[[4.75,-h*.55],[r,-h*.43],[r,h*.43],[4.75,h*.55]],c,0,m,16,false);
  }
  for(let j=0;j<7;j++)band(-221+j*2.9,5.37,j%3===0?1.53:.75,j===0?warm:black,paint,.14);
  for(let j=0;j<5;j++)band(301+j*6,5.53,3,black,rubber,.64);
  g.lathe(null,[[5.2,-189],[5.6,-188],[5.6,-182],[5,-181]],grey,.82,ink,14,false);
  finish('nqNocked',1000,680,1000);

  // A single instanced shaft, foot and three swept vanes in local Y. The
  // glowing nock is a separate instance, so the fletching stays opaque.
  g.cyl(mat(0,-48,0,0,0,0,10.8,684,10.8),carbon,0,4,10);
  g.cyl(mat(0,321,0,0,0,0,13,68,13),steel,0,4,10);
  g.cyl(mat(0,366,0,0,0,0,21,48,21),steel,0,4,6,0,.5,true);
  for(let i=0;i<3;i++)g.extrude(mat(0,-345,0,0,TAU*i/3,0),[[4,-39],[15,-36],[19,-28],[16,13],[5,69],[4,69]],1.65,i===0?warm:ash,0,0);
  for(let j=0;j<3;j++)g.cyl(mat(0,-257+j*8,0,0,0,0,12,4,12),j?ivory:brass,0,4,8);
  finish('nqShaft',1000,780,1000);
}
buildBowHardware();
