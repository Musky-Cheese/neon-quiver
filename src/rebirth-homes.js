// Two cottages open onto the 116 and 142 cross streets. The rear kitchen
// door and the front hallway form a continuous route through each shell.
function openCottage(g,x,z,solid,east){
  if(typeof STREET_DETAIL!=='undefined')
    STREET_DETAIL.homes.push({x,z,yaw:0,w:8,d:8,h:3.38,rise:2.17,open:true,east,trim:[.41,.37,.29]});
  const trim=[.41,.37,.29],wood=[.23,.118,.073],iron=[.059,.074,.083],
    plaster=east?[.25,.38,.35]:[.43,.31,.245], cream=[.62,.55,.43],lamp=[1,.65,.31],
    denim=[.079,.149,.174], M=M4.create();
  const box=(u,y,v,w,h,d,c,m=13,e=0)=>g.box(M4.trs(M,x+u,y,z+v,0,0,0,w,h,d),c,e,m);
  const wall=(u,y,v,w,h,d,c,m=13)=>{
    box(u,y,v,w,h,d,c,m);solid(x+u-w/2,x+u+w/2,y-h/2,y+h/2,z+v-d/2,z+v+d/2);
  };
  const stool=(u,v)=>{
    g.cyl(M4.trs(M,x+u,.52,z+v,0,0,0,.49,.09,.49),wood,0,13,12);
    for(const a of [-1,1])for(const b of [-1,1])box(u+a*.13,.245,v+b*.13,.063,.49,.063,iron,4);
  };
  WORLD.indoor.push({x0:x-4,x1:x+4,z0:z-4,z1:z+4,y1:3.26});
  (WORLD.cottageHalls??=[]).push({x,z});
  box(0,-.034,0,8,.11,8,wood,13);wall(0,3.29,0,8.4,.19,8.46,trim,13);
  g.extrude(pT(M,x,3.38,z,Math.PI/2),[[-4.62,0],[4.62,0],[0,2.17]],8.8,iron,0,8);
  for(const s of [-1,1]){
    wall(s*3.95,1.61,0,.14,3.22,8,plaster);
    box(0,3.28,s*4.49,8.93,.18,.14,iron,4);
    box(s*3.96,1.61,4.15,.11,3.22,.11,iron,4);
    wall(0,2.81,s*3.94,7.93,.78,.18,plaster);
    for(const d of [-1,1]){
      wall(d*2.53,.48,s*3.94,2.91,.96,.18,plaster);
      wall(d*1.32,1.69,s*3.94,.48,1.46,.18,plaster);
      wall(d*3.63,1.69,s*3.94,.59,1.46,.18,plaster);
      WORLD.glass.push({m:M4.trs(M4.create(),x+d*2.45,1.68,z+s*3.94,0,0,0,1.86,1.48,.039),
        c:[.176,.242,.267]});
      solid(x+d*2.45-.93,x+d*2.45+.93,.95,2.43,z+s*3.94-.06,z+s*3.94+.06);
      for(const h of [1,1.71,2.41])box(d*2.45,h,s*3.97,2,.077,.29,trim);
      for(const dx of [-.89,0,.89])box(d*2.45+dx,1.69,s*3.96,.069,1.51,.21,trim);
      box(d*1.06,1.23,s*3.93,.12,2.46,.29,wood);
      box(d*3.45,1.26,s*4.45,.12,2.52,.12,wood);
    }
    box(0,2.46,s*3.96,2.22,.12,.27,wood);
    box(0,2.66,s*4.45,7.1,.15,1.3,iron,4);
    box(0,2.53,s*4.29,.79,.076,.25,lamp,0,.94);
    WORLD.lights.push({p:[x,2.25,z+s*4.62],c:[1.12,.6,.28],r:4.6,shop:true});
  }
  // Sofa, rug and abandoned breakfast. Keep the two-metre central path.
  wall(-3.13,.31,1.03,1.24,.62,3.08,denim,15);
  box(-3.71,.86,1.03,.24,.79,3.08,denim,15);
  for(const k of [-1,0,1])g.rbox(pT(M,x-3.01,.69,z+1.03+k*.97),1.02,.18,.93,.078,denim,0,15,2);
  box(-1.05,.04,1.16,2.65,.022,2.82,east?denim:wood,15);
  wall(2.88,.46,-2.92,1.74,.92,1.3,wood);
  box(2.88,.96,-2.92,1.89,.083,1.41,cream);
  for(let i=0;i<3;i++){
    box(2.38+i*.47,.52,-2.25,.421,.72,.061,trim);
    box(2.38+i*.47,.78,-2.18,.2,.04,.057,iron,4);
  }
  wall(2.36,.43,.5,1.5,.86,.91,wood);
  box(2.36,.87,.5,1.59,.064,1,trim);
  for(const v of [-.39,1.39])stool(2.6,v);
  for(const a of [-.32,.32]){
    g.cyl(M4.trs(M,x+2.36+a,.93,z+.56,0,0,0,.32,.05,.32),cream,0,0,14);
    g.cyl(M4.trs(M,x+2.48+a,1,z+.24,0,0,0,.112,.18,.112),denim,0,0,10);
  }
  wall(-3.2,1.01,-2.61,1.23,2.02,.92,iron,4);
  // Paperbacks, a little family photograph and tea tins on the open shelves.
  for(let i=0;i<4;i++){
    const h=.11+.45*i;
    box(-3.2,h,-2.054,1.19,.052,.206,wood);
    for(let j=0;j<7;j++){
      const a=-3.66+j*.103,b=.195+.038*((i*7+j*3)%5),c=[denim,wood,cream,plaster,trim][(j*3+i)%5];
      box(a,h+.026+b/2,-2.056,.091,b,.173,c);
      box(a,h+.075,-1.963,.082,.015,.009,lamp);
    }
    box(-2.824,h+.141,-2.052,.21,.23,.055,trim);
    box(-2.824,h+.141,-2.021,.17,.184,.017,i%2?denim:cream);
  }
  for(let j=0;j<3;j++){
    g.cyl(M4.trs(M,x+3.53,1.126,z-3.39+j*.245,0,0,0,.171,.248,.171),j===1?trim:denim,0,4,12);
    g.cyl(M4.trs(M,x+3.53,1.259,z-3.39+j*.245,0,0,0,.179,.024,.179),iron,0,4,12);
  }
  box(-3.84,1.974,1.06,.092,1.166,1.83,wood);
  box(-3.784,1.974,1.06,.029,1.051,1.714,cream);
  box(-3.762,1.974,1.06,.019,.871,1.534,denim);
  g.cyl(M4.trs(M,x-3.745,2.135,z+1.393,0,0,Math.PI/2,.363,.019,.363),lamp,.16,0,20);
  for(let k=0;k<12;k++){
    const h=.09+((k*7+3)%11)*.03;
    box(-3.739,1.54+h/2,.374+k*.124,.016,h,.127,iron);
  }
  for(const u of [-2,2]){
    box(u,2.93,0,.026,.55,.026,iron,4);
    g.cyl(M4.trs(M,x+u,2.62,z,0,0,0,.68,.27,.68),lamp,.78,0,14,.21,.5);
    WORLD.lights.push({p:[x+u,2.34,z],c:[1.01,.71,.37],r:4.9,shop:true});
  }
}
