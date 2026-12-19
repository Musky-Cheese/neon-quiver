// Detail in the Night Market is local to its 8 reusable kitchens. Dimensions
// here are in metres. Thin decals follow the container circumference and the
// relief in the buns, skewers and fish catches the real travelling light.
function fillBroth(g,x,y,z){
  const {m,cylinder,tube}=commerceKit(g);
  const wheat=[.853,.571,.231],edge=[.558,.201,.041];
  cylinder(x,y+.14,z,.373,.01,[.395,.092,.015],51,0,0,26);
  g.ring(pT(m,x,y+.146,z),edge,0,51,.184,.0031,26,4);
  // Several loose turns, with individual strands dipping through the oil.
  for(let j=0;j<7;j++){
    const pts=[];
    for(let i=0;i<=19;i++){
      const a=j*.97+i*.306,r=.092+j*.008+.014*Math.sin(3*a+j);
      pts.push([x+Math.cos(a)*r,y+.146+Math.cos(4*a-j)*.007,z+Math.sin(a)*r*.917]);
    }
    tube(pts,.0037,wheat,49,0,4);
  }
  for(let j=0;j<4;j++){
    const a=2.39*j;
    g.ring(pT(m,x+.035+Math.cos(a)*.052,y+.15,z+.053*Math.sin(a),0,a*.06),
      [.232,.456,.073],0,46,.013,.0027,9,4);
  }
}

// A short arc of print. Rendering the ink as curved patches keeps the
// prototypes inside the texture budget of compact WebGPU adapters.
function stockPrint(g,x,y,z,r,from,to,h,c,seg=6,mat=0){
  const p=(a,b)=>[x+Math.sin(a)*r,y+b,z+Math.cos(a)*r];
  for(let i=0;i<seg;i++){
    const a=from+(to-from)*i/seg,b=from+(to-from)*(i+1)/seg,t=(a+b)/2;
    g.quad(null,p(a,0),p(b,0),p(b,h),p(a,h),[Math.sin(t),0,Math.cos(t)],c,0,mat);
  }
}
function stockBottle(g,x,y,z,r,h,c,cap,profile){
  const {lathe,box}=commerceKit(g);
  lathe(x,y,z,profile,c,49,16);
  const shift=.49*Math.sin(91*x+220*z),ink=cap===MK_IVORY?c:cap;
  const line=(l,b,w,d,color,seg=4)=>stockPrint(g,x,y+b*h,z,r*1.019,shift+l,shift+l+w,h*d,color,seg);
  // Shoulder seal, bands of screen print and a second strip of bar codes.
  for(const t of [.285,.572])line(-1.57,t,3.14,.029,c,11);
  line(-.908,.346,.515,.19,ink);
  for(let j=0;j<4;j++)line(-.26,.358+j*.044,j===2?.56:.854,.022,MK_INK,3);
  for(let j=0;j<8;j++)line(.83+j*.068,.357,.024+(j%3)*.009,.155,MK_INK,1);
  for(let i=0;i<9;i++){
    const a=i*.349-1.39;
    box(x+Math.sin(a)*r*.618,y+h*.94,z+Math.cos(a)*r*.618,r*.087,h*.09,.003,cap,15,0,a);
  }
}

function skewerPortion(g,x,y,z,w,c,t,veg){
  const {m}=commerceKit(g);
  const m0=M4.trs(m,x,y+.005,z,.22*(t-.5),.69*(t-.5),.62*t,1,1,1);
  if(veg){
    g.rbox(m0,w*.767,.088,.091,.018,c,0,47,1,[.92,.88]);
  }else{
    g.blob(m0,w*.483,.064,.069,.138,Math.floor(t*513),c,0,47,9,6);
  }
}

function bindSteamer(g,x,z,layers,closed){
  const {tube}=commerceKit(g);
  const seam=[.396,.169,.049];
  for(let i=0;i<layers;i++){
    const y=1.014+.124*i;
    stockPrint(g,x,y+.009,z,.278,-1.91,1.91,.007,seam,19,13);
    stockPrint(g,x,y+.072,z,.278,-1.91,1.91,.004,MK_IVORY,19,13);
    // Flat split-cane closures on overlapping strips.
    for(let j=-1;j<2;j++){
      const a=j*1.168+Math.cos(17*x+i)*.37;
      stockPrint(g,x,y+.012,z,.278,a-.049,a+.054,.057,MK_OAK,2,13);
      for(let k=0;k<3;k++)
        stockPrint(g,x,y+.019+.019*k,z,.28,a-.079,a+.079,.006,MK_IVORY,2,13);
    }
  }
  if(!closed)return;
  const y=1+.124*layers;
  for(let i=-5;i<=5;i++){
    const pts=[];
    for(let j=-5;j<=5;j++){
      const a=j*.044,b=i*.044,r=Math.hypot(a,b);
      if(r<.236)pts.push([x+a,y+.131-.19*r+.0023*Math.cos(i*3.14+j*3.14),z+b]);
    }
    tube(pts,.0052,seam,13,0,4);
  }
}

function pleatedBao(g,x,y,z,t){
  const first=g.n,idx=g.i.length,S=40;
  // Radius, rise, outward and upward normal, pinch. Twist the folds back
  // into a rosette and depress the centre where the pastry was sealed.
  const shape=[[.049,0,.19,-1,.02],[.068,.021,.865,-.4,.04],[.071,.05,1,.21,.061],
    [.057,.081,.771,.6,.106],[.031,.096,.417,.87,.207],[.015,.11,.41,.92,.287],
    [.006,.103,-.32,.68,.24],[0,.099,0,1,0]];
  const scale=.957+.054*Math.sin(t*7+x);
  for(let i=0;i<shape.length;i++){
    const [r,h,n,v,k]=shape[i];
    for(let j=0;j<=S;j++){
      const a=TAU*j/S+t,ca=Math.cos(a),sa=Math.sin(a);
      const f=a*10-i*.564,fold=Math.cos(f),across=Math.sin(f)*k*3.22;
      const rad=r*scale*(1+k*fold);
      const color=[.87,.751,.517].map(c=>c*(.919+fold*k*.58));
      const nx=ca*n-sa*across,nz=sa*n+ca*across,d=Math.hypot(nx,v,nz);
      const q=g._vert(null,x+ca*rad,y+scale*(h+fold*k*.012),z+sa*rad,nx/d,v/d,nz/d,color,0,50);
      if(j&&i)g.i.push(q-S-2,q-S-1,q,q-S-2,q,q-1);
    }
  }
  for(let j=1;j<S-1;j++)g.i.push(first,first+j,first+j+1);
  g._fixWinding(idx);
}

function glazeTea(g,x,z){
  const {tube}=commerceKit(g),gold=[.723,.401,.083];
  for(const [y,r] of [[.064,.19],[.073,.191],[.157,.195],[.259,.125]])
    stockPrint(g,x,1+y,z,r+.0018,-2,2,y>.158?.007:.004,gold,24,4);
  // Fine feathered fronds in the underglaze.
  for(let i=-2;i<=2;i++){
    const a=.567*i;
    const p=(u,y)=>[x+.197*Math.sin(a+u),1.088+y,z+.197*Math.cos(a+u)];
    tube([p(-.17,.007),p(0,.026),p(.17,.06)],[.001,.004,.001],gold,4,0,4);
    for(let j=0;j<3;j++){
      const b=-.132+j*.083,h=.011+j*.012;
      tube([p(b,h),p(b-.008,h+.013),p(b-.044,h+.023)],[.001,.006,.001],gold,4,0,4);
    }
  }
}

function marketFish(g,pt,c,sign){
  const {tube,egg}=commerceKit(g);
  const silver=[.576,.673,.685],charcoal=[.012,.019,.018],start=g.i.length;
  // A single continuous tapered surface from the caudal peduncle to
  // the nose. A brighter line of scales separates the back and belly.
  const rings=[[-.291,.015,.029],[-.233,.024,.036],[-.151,.037,.061],
    [-.086,.051,.079],[.022,.064,.106],[.127,.062,.104],[.18,.057,.092],
    [.237,.046,.07],[.29,.031,.049],[.351,.009,.014],[.354,0,0]];
  const seg=20;
  for(let i=0;i<rings.length;i++){
    const [u,rv,rw]=rings[i],prev=rings[Math.max(0,i-1)],next=rings[Math.min(rings.length-1,i+1)];
    for(let j=0;j<=seg;j++){
      const a=TAU*j/seg,v=Math.cos(a),w=Math.sin(a);
      const tone=Math.max(0,Math.min(1,.674+w*.886));
      const color=c.map((t,k)=>(t*(1-tone)+silver[k]*tone)*(.86+.12*v+.089*(j%3)));
      const axial=-sign*((next[1]-prev[1])*v*v+(next[2]-prev[2])*w*w)/(next[0]-prev[0]);
      const ny=v*.88-w*.326,nz=v*.474+w*.642,len=Math.hypot(axial,ny,nz);
      const q=g._vert(null,...pt(u,v*rv,w*rw),axial/len,ny/len,nz/len,color,0,48);
      if(j&&i)g.i.push(q-seg-2,q-seg-1,q,q-seg-2,q,q-1);
    }
  }
  const fin=(a,b,d,e)=>g.quad(null,a,b,d,e,[0,.88,.474],c,0,48);
  for(const s of [-1,1]){
    fin(pt(-.223,0,s*.027),pt(-.417,.002,s*.106),pt(-.357,0,0),pt(-.235,0,0));
    for(let i=0;i<4;i++)tube([pt(-.255,.01,s*.02),pt(-.416+i*.016,.003,s*(.1-i*.021))],
      [.003,.0014],charcoal,48,0,4);
  }
  fin(pt(-.16,.004,-.049),pt(-.159,0,-.125),pt(.067,0,-.147),pt(.11,0,-.076));
  fin(pt(-.194,0,.031),pt(-.204,.002,.098),pt(-.09,.003,.081),pt(-.075,0,.051));
  g._fixWinding(start);
  egg(...pt(.252,.039,-.024),.049,.036,.046,[.758,.511,.218],49);
  egg(...pt(.252,.046,-.024),.037,.031,.034,charcoal,49);
  egg(...pt(.254,.061,-.026),.009,.008,.009,MK_IVORY,49,.183);
  tube([pt(.275,.028,.034),pt(.316,.021,.021),pt(.354,.006,.008)],.0032,charcoal,49,0,5);
  tube([pt(.185,.037,-.068),pt(.142,.061,-.029),pt(.144,.063,.021),pt(.185,.037,.071)],.0041,c,48,0,5);
  tube([pt(-.213,.029,0),pt(-.14,.041,0),pt(.016,.066,.004),pt(.137,.063,-.006)],.0018,silver,48,0,4);
  for(let i=0;i<5;i++){
    const s=1-i/4;
    tube([pt(.146,.059,.022),pt(.095,.062,.021+.027*s),pt(.012,.061,.017+.054*s)],
      [.002,.005,.001],i%2?charcoal:c,48,0,4);
  }
}
function fruitStem(g,x,y,z,i){
  const {tube}=commerceKit(g);
  tube([[x,y+.064,z],[x+.003,y+.083,z],[x+.015*Math.cos(24*x+i),y+.099,z+.003]],
    [.009,.004,.003],MK_TEA,13,0,4);
}

function stallCanopy(g,n){
  const {box,bar,tube}=commerceKit(g);
  const warm=[1,.674,.349],cool=[.654,.889,1],c=n===4||n===7?cool:warm;
  for(const d of [-1,1]){
    box(d*.792,2.14,1.34,1.552,.066,.153,MK_STEEL,4);
    box(d*.792,2.104,1.34,1.429,.021,.087,c,43,.77);
    bar([d*1.381,2.134,1.34],[d*1.748,2.159,1.173],.023,MK_INK);
    for(const t of [-1,1])box(d*.792+t*.758,2.139,1.34,.035,.074,.161,MK_INK,4);
  }
  tube([[-1.534,2.179,1.34],[-1.6,2.216,1.35],[-1.742,2.035,1.215],[-1.729,1.006,1.169]],.009,MK_INK,15);
}
