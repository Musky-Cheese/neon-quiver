// Rooftop equipment on the four sides of the plaza. All sizes
// are metres in an elevation frame. The pavement is at y=0 and +z
// faces the plaza. These are part of the static shell, above play.
const HIGH_LIGHT=[.97,.517,.214],HIGH_COLD=[.43,.816,1.231],HIGH_RED=[2.37,.085,.021];
function roofHoists(p,top){
  const C=FERRIC;
  // Two hoists used to service the frontage. One end of the stage
  // has slipped, so the cables terminate at different heights.
  const angle=top>68?.183:-.104,drop=top>66?16.3:8.2;
  const rig=p.at(0,-drop,2.68,0,0,angle);
  for(const s of [-1,1]){
    const r=p.at(s*2.54,0,0);
    r.box(0,.25,-2.2,.81,.49,4.43,C.hull,4);
    r.box(0,.87,-1.6,.43,1.38,.58,C.tin,4);
    r.box(0,.81,-3.62,.96,.88,1.63,C.grey,16);
    r.box(0,2.26,-.38,.31,.38,6.9,C.gold,4,0,-.215);
    r.beam([0,1.472,-1.6],[0,3.39,-1.8],.187,.254,C.gold);
    r.beam([0,3.22,-1.8],[0,2.922,2.74],.067,.09,C.zinc);
    r.beam([0,3.27,-1.8],[0,1.56,-3.54],.074,.088,C.zinc);
    r.post(0,2.892,2.776,.242,.409,C.hull,4,9,0,Math.PI/2);
    r.post(.207*s,2.892,2.776,.162,.074,C.gold,4,8,0,Math.PI/2);
    for(const v of [-1,1]){
      const x=s*2.54+v*.074;
      p.beam([x,2.89,2.67+v*.162],[x*Math.cos(angle)-.825*Math.sin(angle),
        x*Math.sin(angle)+.825*Math.cos(angle)-drop,2.68+v*.16],.048,.048,C.grey);
      rig.box(x,.83,.16*v,.077,.863,.079,C.gold,4);
    }
    rig.box(2.54*s,.537,0,.362,.831,.844,C.hull,4);
    rig.box(2.54*s,.548,.391,.212,.414,.178,C.oxide,4);
    rig.box(2.54*s,.118,0,.312,.266,1.19,C.grey,4);
    if(s>0)rig.sag([2.41,.36,.19],[2.79,.83,.22],1.14,.034,C.dark,15,6);
  }
  rig.box(0,0,0,5.841,.235,1.073,C.hull,4);
  rig.box(0,.18,.469,5.78,.279,.134,C.gold,4);
  for(const z of [-.477,.477]){
    for(const y of [.557,1.12])rig.box(0,y,z,5.66,.067,.064,C.grey,4);
    for(let i=-2;i<=2;i++)rig.box(i*1.386,.633,z,.084,1.081,.084,C.grey,4);
  }
  for(const u of [-2.55,2.55])rig.box(u,.207,.576,.511,.133,.066,HIGH_LIGHT,0,0,0,0,.71);
  rig.box(-.9,.278,-.026,1.25,.32,.71,C.sage,4);
  rig.sag([-.251,1.116,.5],[1.384,1.11,.5],.861,.042,C.black,15,8,.164);
}
function roofReceiver(p,scale,angle){
  const C=FERRIC,r=scale;
  p.box(0,.355,0,r*.975,.714,r*.97,C.hull,4);
  p.post(0,1.62,0,.247,2.281,C.tin,4,8);
  p.box(0,2.797,0,.794,.662,.846,C.grey,4);
  for(const s of [-1,1]){
    p.beam([s*.76,.68,0],[0,1.996,0],.122,.146,C.grey);
    p.beam([0,.56,s*.73],[0,1.886,0],.139,.122,C.zinc);
  }
  const d=p.at(0,2.77,0,angle,.92);
  d.lathe(0,0,0,[[.15*r,-.222*r],[.58*r,-.102*r],[r,.178*r],[r,.229*r],
    [.96*r,.229*r,C.chalk],[.63*r,.027*r,C.zinc],[.31*r,-.068*r,C.chalk],
    [.098*r,-.087*r,C.hull]],C.grey,4,14);
  d.post(0,-.112*r,0,.24*r,.198*r,C.hull,4,8);
  for(let k=0;k<8;k++){
    const s=d.at(0,0,0,k*TAU/8);
    s.beam([.19*r,-.206*r,0],[.98*r,.119*r,0],.067,.111,C.tin);
    if(k%2===1)s.beam([.84*r,.18*r,0],[0,.912*r,0],.053,.061,C.grey);
  }
  d.post(0,.897*r,0,.129*r,.232*r,C.dark,4,8);
}
function roofRelay(p,height,width){
  const C=FERRIC;
  const z=-width*.5,h=height,count=Math.ceil(h/2.971);
  p.box(0,.182,0,width+.768,.65,width+.592,C.grey,16);
  for(let k=0;k<4;k++){
    const a=p.at(0,0,0,k*TAU/4);
    a.beam([z,0,z],[z*.39,h,z*.39],.154,.152,C.grey);
    for(let j=0;j<count;j++){
      const m=z*(1-j*.61/count),n=m-z*.61/count;
      a.beam([m,j*h/count,m],[-n,(j+1)*h/count,n],.082,.12,C.tin);
      if(k%2===0)a.box(0,j*h/count,m,-2*m,.095,.118,C.hull,4);
    }
    a.box(0,h+.33,-width*.34,.31,2.421,.264,C.zinc,4);
  }
  for(const y of [h*.431,h-.682,h-.314])p.box(0,y,0,width*1.14,.117,width*1.16,C.grey,4);
  p.post(0,h+1.521,0,.124,4.823,C.zinc,4,6);
  p.post(0,h+3.916,0,.168,.374,HIGH_RED,24,7,0,0,.739);
  p.box(0,h-.498,0,width,.235,width,HIGH_LIGHT,0,0,0,0,.629);
  for(const t of [-1,1]){
    const u=t*1.192,y=h*(t<0?.63:.807);
    p.box(u*.537,y,0,1.167,.166,.18,C.zinc,4);
    p.box(u,y,0,.48,2.001,.384,C.grey,4);
    p.box(u,y,.204,.342,1.812,.093,C.chalk,4);
  }
}
function ventBank(p,n){
  const C=FERRIC,length=n*1.58;
  p.box(0,.46,0,length+.327,1.39,2.22,C.hull,8);
  p.box(0,1.28,0,length+.47,.327,2.33,C.zinc,4);
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*1.58,q=p.at(x,0,0);
    const height=1.97+(i%3===1?.636:.207);
    q.box(0,1.74,0,1.33,.547,1.99,C.grey,8);
    q.post(0,height,0,.592,height-.98,C.hull,4,10);
    q.post(0,height*1.5-.492,0,.629,.139,C.tin,4,10);
    q.post(0,height*1.5-.405,0,.481,.082,C.black,15,10);
    q.box(.72,.779,1.146,.14,1.662,.226,C.tin,4);
  }
  for(const z of [-1,1]){
    for(let i=0;i<4;i++)p.box(0,.25+i*.215,z*1.182,length,.11,.207,C.grey,4,0,.366*z);
    p.box(0,.08,z*1.246,length+.159,.093,.086,HIGH_COLD,0,0,0,0,.574);
    p.box(length*.52*z,1.041,0,.063,1.349,2.562,C.tin,4);
  }
}
function fireGallery(p,floors,start,bright){
  const C=FERRIC;
  for(let i=0;i<floors;i++){
    const q=p.at(0,start+i*3.3,0),side=i%2===1?1:-1;
    // Cantilever, kick member and two parallel flights. The remaining
    // half of each landing is open for the stairs.
    q.box(0,-.062,1.52,5.459,.187,.669,C.hull,4);
    q.box(0,-.091,.107,5.447,.183,.294,C.grey,4);
    const hot=bright&&i%3===1;
    q.box(0,.397,1.843,5.31,.072,.058,C.grey,4);
    q.box(0,1.134,1.843,5.39,.095,.089,C.tin,4);
    q.box(0,-.122,1.865,5.46,.19,.098,C.oxide,4);
    for(const s of [-1,1]){
      q.box(s*2.182,-.049,.868,1.063,.214,1.752,C.grey,4);
      q.beam([s*2.117,-1.126,.035],[s*2.117,-.169,1.811],.098,.154,C.grey);
      q.box(s*2.671,1.111,.945,.066,.081,1.85,C.tin,4);
      q.box(s*2.671,.5,.146,.069,1.301,.075,C.grey,4);
      q.box(s*2.671,.519,1.773,.059,1.32,.061,C.tin,4);
      if(hot)q.box(s*1.676,-.192,1.685,1.362,.117,.336,HIGH_LIGHT,0,0,0,0,.72);
    }
    for(let j=-1;j<=1;j++)q.box(j*1.37,.449,1.845,.082,1.289,.069,C.tin,4);
    if(i+1===floors){
      q.box(0,-.069,.741,3.433,.104,.92,C.hull,4);
      continue;
    }
    for(const z of [.301,1.161]){
      q.beam([-1.764*side,-.03,z],[1.771*side,3.296,z],.146,.203,C.grey);
      q.beam([-1.764*side,1.032,z],[1.771*side,4.29,z],.068,.081,C.tin);
      q.box(0,2.14,z,.083,1.103,.09,C.hull,4);
    }
    // Coarse treads above the shops. Keep the stair edges solid
    // enough to sample from the opposite side of the plaza.
    for(let t=1;t<12;t++){
      const x=(t/12-.5)*3.572*side;
      q.box(x,t*3.3/12,.738,.327,.114,.819,t%3?C.grey:C.tin,4);
    }
  }
}
function roofBalustrade(p,span){
  const C=FERRIC;
  p.box(0,.337,.171,span+.19,.666,.463,C.hull,8);
  p.box(0,.661,.205,span+.337,.12,.551,C.tin,4);
  p.box(0,-.11,.13,span+.14,.197,.474,C.grey,4);
  const count=Math.ceil(span/2.7);
  for(let n=0;n<count;n++){
    const x=(n+.5)*span/count-span*.5;
    p.box(x,.32,.413,.157,.83,.133,C.grey,4);
  }
}
function highRise(g,x,z,ry,face,span,height,top,tw,td,sty,shop){
  const q=new Site(x,0,z,ry,'structure',g);
  const setback=top>height+2,front=setback?height:height+1.2;
  const cap=face[1]==='z'?tw:td;
  const roof=q.at(0,front,0);
  const deep=(RING-PLAZA-2.5-(face[1]==='z'?td:tw))*.5;
  const upper=q.at(0,top+1.2,-deep);
  // Poured aprons, bonded corners and mechanical decks vary by plot.
  if(span>10&&sty!==1)roofBalustrade(roof,span);
  if(shop==='cyberdoc'){
    fireGallery(q.at(-4.527,0,.24),7,42.93,true);
    roofRelay(upper.at(cap*.32,0,-.79),8.73,1.581);
    roofReceiver(roof.at(3.71,.18,-1.419),2.058,.39);
  }else if(shop==='diner'){
    roofHoists(roof.at(-2.635,0,0),height);
    ventBank(roof.at(4.22,.14,-1.18),3);
  }else if(shop==='clinic'){
    ventBank(roof.at(-4,.12,-1.412),4);
    roofReceiver(upper.at(cap*.33,.11,-1.274),1.61,-.46);
  }else if(shop==='volt'){
    roofRelay(roof.at(-5.305,0,-.686),13.31,2.11);
    ventBank(upper.at(-1.119,0,-.93),2);
  }else if(shop==='tattoo'){
    roofHoists(roof.at(-2.16,0,0),height);
    roofRelay(upper.at(-cap*.29,.04,-.58),11.2,1.866);
  }else if(shop==='lucky'){
    roofReceiver(roof.at(-3.087,.17,-1.536),2.27,.874);
    fireGallery(q.at(1.452,0,.27),4,42.934,false);
  }else if(shop==='bar'){
    if(sty===3)roofRelay(roof.at(-4.71,0,-1.445),9.08,1.331);
    else roofReceiver(roof.at(5,.3,-2.001),1.559,.772);
  }else if(shop==='conbini'){
    if(height>61)roofHoists(roof.at(2.53,0,0),height);
    else fireGallery(q.at(1.917,0,.274),5,42.936,true);
  }else if(shop==='pawn'||shop==='ramen'){
    if(setback)ventBank(roof.at(2.922,.1,-1.529),3);
    else roofReceiver(roof.at(-2.09,0,-1.693),1.354,-.639);
  }else if(shop==='hotel'){
    roofRelay(upper.at(-cap*.331,0,-1.26),11.97,1.991);
  }
}
// The relay mast at the end of North Avenue is 520 m from the
// fountain. Use the silhouette and full-storey geometry at that range.
function northSpire(g){
  const q=new Site(0,0,-520,0,'structure',g),C=FERRIC;
  const concrete=[.087,.083,.095],dark=[.052,.064,.092];
  q.box(0,210,0,44,420,44,concrete,1.4);
  q.box(0,444,0,28,48,28,dark,1.2);
  for(let i=0;i<6;i++){
    const y=60+i*70;
    q.box(0,y-1.8,0,46,5.1,46,C.hull,8);
    q.box(0,y+.71,0,47.1,.96,47.1,C.zinc,4);
    q.box(0,y-3.7,0,46.4,1.4,46.4,NEON.mag,0,0,0,0,2.2);
  }
  for(let k=0;k<4;k++){
    const p=q.at(0,0,0,k*Math.PI/2);
    p.box(-12,213,22.5,4,414,2.1,C.hull,8);
    p.box(-12,218,23.7,1.4,386,1.3,C.zinc,4);
    p.box(21,212,21,4,420,4,C.grey,16);
    p.box(21,443,21,3.3,49,3.3,C.hull,4);
    p.beam([21,396,23],[12,442,12],3.4,4.1,C.grey);
    p.beam([21,462,21],[8,473,8],2.6,2.3,C.zinc);
    p.box(-13,443,13,3,51,3,C.zinc,4);
    for(let i=0;i<3;i++){
      p.box(20,429+12*i,20,6.1,2.4,6.1,C.grey,4);
      p.box(-11,429+i*12,15.7,6.4,3.1,3.7,C.hull,4);
    }
    p.box(19,471,19,1.1,15,1.1,C.grey,4);
    p.box(19,479,19,1.8,1.8,1.8,NEON.red,24,0,0,0,.79);
    p.box(0,453,14.6,4,19,1,NEON.white,0,0,0,0,.64);
    p.beam([-9,487,0],[0,521,0],1.28,1.64,C.zinc);
  }
  // Observation ring with a tapered antenna and stacked shrouds.
  q.lathe(0,0,0,[[24.2,416],[26.7,421],[26.7,425],[17.5,427],
    [16.5,461],[24,467],[24,471,C.zinc],[23,472],[23,476,dark],
    [24,476],[24,478],[13,482],[8,487],[6.4,499],[3.2,501]],
    C.hull,4,16);
  q.ring(0,476,0,23.7,1,[.87,.32,.13],0,16,0,0,2);
  q.post(0,482,0,12,2,C.grey,4,12);
  q.post(0,523,0,1.41,57,C.zinc,4,6);
  for(const y of [493,509,520,532])
    q.post(0,y,0,y<500?10.9:y<520?6.4:4,2.3,C.hull,4,12);
  q.post(0,552,0,1.45,2,NEON.red,24,8,0,0,3.2);
}
