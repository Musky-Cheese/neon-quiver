// Channel letters and blade signs. All lengths are metres. The sign itself
// belongs to the facade cell. Its lettering, enamel returns and supports
// are lit like the building, with a single thin printed layer for fine type.
const FASCIA_STYLES={
  // face, width fraction, cap height, tracking, shear, housing, face, accent, secondary lettering
  'VOLT':         ['block',.74,1.34,.025,.22,'slats','#77ebff','#ffd455','POWER    /    CELL SERVICE'],
  'SYNTH BAR':    ['block',.91,1.02,.095,0,'open','#ffc7cc','#ff2761',''],
  'CLONE CLINIC': ['block',.98,.82,.013,0,'rim','#baf9ff','#44e2dd','GENETIC MEDICINE    /    24 HR'],
  'CYBERDOC':     ['type',.93,1.08,.02,0,'box','#89ffcb','#ff4930','PROSTHETICS     ·     REPAIR     ·     OPTICS'],
  'KAIJU NOODLE': ['tall',.95,1.12,.021,.08,'marquee','#ffe2ac','#ff4826','HAND PULLED    /    SINCE 2039'],
  'INK + STEEL':  ['tall',.95,1.08,.17,0,'open','#fff1c8','#ff5135',''],
  'KARAOKE':      ['block',.92,1.16,.036,.14,'rim','#ff84da','#957aff','PRIVATE ROOMS    /    2F'],
  'MEMORY SHOP':  ['type',1,.93,.012,0,'slats','#d6b2ff','#ec4275','STORAGE    /    ARCHIVE'],
  'HOTEL ORBIT':  ['tall',1,.96,.149,0,'box','#ffe6a8','#ff9047','ROOMS    ·    BATHS    ·    24 HOUR DESK'],
  'LUCKY 88':     ['tall',.86,1.3,.057,.14,'marquee','#ffb345','#ff3021','AMUSEMENTS    /    LOWER LEVEL'],
  'DATA CAFE':    ['block',.81,.88,.036,0,'box','#fff2ca','#e97a33','COFFEE   +   NETWORK'],
  'FRESH MARKET': ['tall',.97,1.06,.037,0,'slats','#ffffd4','#91e44a','WHOLESALE  •  RETAIL'],
  'HERBALIST':    ['tall',.89,1,.136,0,'box','#fff0ba','#9fc841','BOTANICAL DISPENSARY'],
  'HARDWARE':     ['block',.93,.96,.029,0,'slats','#ffb434','#e75e18','TOOLS    /    INDUSTRIAL SUPPLY'],
  'RAMEN':        ['tall',.75,1.36,.117,.06,'marquee','#fff2ca','#ff4523','BROTH   /   NOODLES'],
  'PAWN + CHIPS': ['tall',1,1.04,.053,0,'rim','#ffdc93','#fe9842','BUY    /    SELL    /    EXCHANGE'],
  'OPEN 25H':     ['block',.93,1.07,.054,.112,'box','#ccffff','#2dc5c3','CONVENIENCE    ·    CENTRAL'],
  'ARC MEDICAL':  ['type',.94,.82,.015,0,'rim','#f7ffff','#ff4420','URGENT CARE'],
  'SECTOR 7':     ['block',.78,1,.02,0,'box','#e1edfa','#38daed','CIVIC SECURITY'],
  'NO EXIT':      ['tall',.65,1.18,.116,0,'slats','#ffd7ba','#ff291a','QUARANTINE'],
};
const LETTER_SHAPES=new Map();
function channelShape(face,ch){
  const key=face+ch;
  if(!LETTER_SHAPES.has(key)){
    const [advance,...paths]=CHANNEL_LETTERS[face][ch];
    const rings=paths.map(a=>{
      const v=[];
      for(let i=0;i<a.length;i+=2)v.push(new THREE.Vector2(a[i]/512,a[i+1]/512));
      return v;
    });
    const triangles=rings.length?THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1)):[];
    LETTER_SHAPES.set(key,{advance:advance/512,rings,triangles});
  }
  return LETTER_SHAPES.get(key);
}
// The front and side strips have separate normals and materials. Counters
// wind the opposite way so real shadow and specular survive inside the holes.
function channelLetter(p,shape,x,y,sx,sy,shear,depth,colour,power,side){
  const g=p.g,first=g.n;
  for(const ring of shape.rings)for(const pt of ring)
    g._vert(p.root,x+pt.x*sx+pt.y*sy*shear,y+pt.y*sy,depth,0,0,1,colour,power,.125);
  for(const [a,b,c] of shape.triangles)g.i.push(first+a,first+b,first+c);
  for(const ring of shape.rings){
    const a=ring.at(-1);
    let ax=x+a.x*sx+a.y*sy*shear,ay=y+a.y*sy;
    for(const b of ring){
      const bx=x+b.x*sx+b.y*sy*shear,by=y+b.y*sy;
      const normal=norm3([by-ay,ax-bx,0]);
      g.quad(p.root,[ax,ay,.003],[bx,by,.003],[bx,by,depth],[ax,ay,depth],normal,side,.05*power,4);
      ax=bx;ay=by;
    }
  }
}
function fasciaBadge(p,title,r,c,k){
  // Bent neon, porcelain spacers and small enamel shields. Keep the marks
  // simple enough to recognise in a puddle below the opposite arcade.
  const neon=(path,d=.055,col=c,z=.126)=>p.wire(path.map(([x,y])=>[r*x,r*y,z]),r*d,col,0,6,k);
  const loop=(rx,ry,cy=0,d=.053,a=0,col=c)=>{
    const path=[];
    for(let j=0;j<=28;j++){
      const x=rx*Math.cos(j*TAU/28),y=ry*Math.sin(j*TAU/28);
      path.push([x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a)]);
    }
    neon(path,d,col);
  };
  const plate=(x,y,w,h,a=0,z=.116,col=c,e=k)=>p.box(x*r,y*r,z,w*r,h*r,.063,col,0,0,0,a,e);
  const frost=[.9,.92,.83],warm=[1,.71,.32];
  if(['KAIJU NOODLE','RAMEN'].includes(title)){
    neon([[-.94,.16],[.94,.16],[.77,-.28],[.43,-.65],[-.43,-.65],[-.77,-.28],[-.94,.16]],.064);
    neon([[-.43,-.84],[.43,-.84]],.046,warm);
    for(let i=-1;i<=1;i++)neon([[i*.38,.32],[i*.38+.08,.48],[i*.38-.047,.67],[i*.38+.04,.86]],.041,warm);
    neon([[-.78,-.07],[.78,-.07]],.041,warm);
  }else if(title==='VOLT'){
    neon([[.03,.93],[-.61,-.15],[.04,-.15],[-.18,-.94],[.69,.23],[.057,.23],[.37,.93],[.03,.93]],.089);
  }else if(title==='HOTEL ORBIT'){
    loop(.6,.6);loop(1.02,.21,0,.05,.45,warm);
  }else if(title==='INK + STEEL'){
    neon([[-.74,.47],[-.32,.87],[.68,-.54],[.92,-.96],[.48,-.67],[-.74,.47]]);
    neon([[-.88,-.41],[-.05,.47],[.31,.13],[-.45,-.85],[-.88,-.41]]);
    loop(.84,.84,0,.029,0,frost);
  }else if(title==='LUCKY 88'){
    for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5])
      neon([[0,0],[-.36,.54],[-.36,.78],[-.18,.9],[0,.79],[.18,.9],[.36,.78],[.36,.54],[0,0]]
        .map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]),.049);
  }else if(title==='SYNTH BAR'||title==='KARAOKE'){
    [.42,.96,1.76,.81,1.33,.61,.37].forEach((h,i)=>plate((i-3)*.265,0,.134,h));
  }else if(title==='CYBERDOC'||title==='ARC MEDICAL'||title==='CLONE CLINIC'){
    plate(0,0,1.59,.49);plate(0,0,.49,1.59,0,.12);
    if(title==='CYBERDOC')loop(1,1,0,.039,0,frost);
    if(title==='CLONE CLINIC')for(const side of [-1,1])neon([[side*.49,.49],[side*.73,.49],[side*.73,.73],[side*.49,.73],[side*.49,.49]],.042,frost);
  }else if(title==='MEMORY SHOP'||title==='PAWN + CHIPS'){
    neon([[-.67,-.66],[.67,-.66],[.67,.39],[.4,.66],[-.67,.66],[-.67,-.66]]);
    plate(0,0,.58,.58);
    for(const z of [-1,1])for(let i=-1;i<=1;i++){
      plate(i*.36,z*.85,.074,.22);plate(z*.85,i*.36,.22,.074);
    }
  }else if(title==='OPEN 25H'){
    for(let i=-1;i<=1;i++)plate(i*.526,0,.298,1.4,-.388,.12,i===1?warm:c);
  }else if(title==='HERBALIST'||title==='FRESH MARKET'){
    neon([[-.6,-.58],[-.69,-.04],[-.49,.41],[-.17,.65],[.77,.86],[.59,.09],[.34,-.27],[-.11,-.52],[-.6,-.58]]);
    neon([[-.87,-.86],[.3,.41]],.068,frost);
  }else if(title==='DATA CAFE'){
    loop(.58,.19,.14);neon([[-.58,.14],[-.48,-.52],[-.21,-.69],[.21,-.69],[.48,-.52],[.58,.14]]);
    neon([[.57,.12],[.86,.12],[.93,-.15],[.81,-.39],[.45,-.43]]);
    neon([[-.76,-.87],[.76,-.87]],.044,frost);
    for(const i of [-1,1])neon([[i*.18,.45],[i*.18-.11,.65],[i*.18,.86]],.04,frost);
  }else if(title==='NO EXIT'){
    loop(.82,.82);plate(0,0,1.21,.23);
  }else if(title==='HARDWARE'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;plate(.805*Math.cos(a),.805*Math.sin(a),.26,.29,a);
    }
    loop(.62,.62,0,.134);loop(.21,.21,0,.05,0,warm);
  }else loop(.76,.76,0,.129);
}

// The luminous layer is additive over the actual metal surface. It carries
// only spill from the raised letters and small-scale silk-screening.
function fasciaPrint(layout,subtitle,accent,w,h,colour,open){
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;
  const c=cv.getContext('2d'),sx=512/w,sy=128/h;
  c.save();c.translate(256,64);c.scale(sx,-sy);
  c.fillStyle=colour;
  c.shadowColor=colour;c.shadowBlur=open?10:6;c.globalAlpha=open?.082:.19;
  for(const {shape,x,y,scale,height,shear} of layout){
    c.beginPath();
    for(const ring of shape.rings){
      for(const v of ring)c.lineTo(x+scale*v.x+v.y*height*shear,y+height*v.y);
      c.closePath();
    }
    c.fill('evenodd');
  }
  c.restore();
  if(subtitle){
    c.font='700 14px "Quiver Cn",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.letterSpacing='2px';
    const cx=256+h*.465*sx,b=Math.min(305,c.measureText(subtitle).width)*.5;
    const y=101;
    c.fillStyle=accent;
    c.fillText(subtitle,cx,y,305);
    c.globalAlpha=.6;
    for(const d of [-1,1])c.fillRect(cx+d*(b+12),y-1,d*Math.max(0,204-h*.465*sx-b),2);
  }
  return canvasTex(cv);
}
// Integrate the same contours as the solid, including the separate
// counters and per-letter voltage. Black carries zero light through
// the mip chain. Never average straight alpha over a bright edge.
function fasciaFace(p,w,h,depth,sign,layout,power){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d',{alpha:false});
  c.translate(canvas.width/2,canvas.height/2);c.scale(canvas.width/w,-canvas.height/h);
  for(const l of layout){
    const {shape,x,y,scale,height,shear,lit,k}=l;
    c.fillStyle='rgb('+lit.map(v=>Math.round(242*v*k)).join(',')+')';
    c.beginPath();
    for(const ring of shape.rings){
      for(let i=0;i<ring.length;i++){
        const pt=ring[i],a=x+scale*pt.x+pt.y*height*shear,b=y+pt.y*height;
        if(i===0)c.moveTo(a,b);else c.lineTo(a,b);
      }
      c.closePath();
    }
    c.fill('evenodd');
  }
  const m=sign.m.slice(),[x,y,z]=p.pt(0,0,depth+.0023);
  m[12]=x;m[13]=y;m[14]=z;
  sign.letters={tex:canvasTex(canvas),m,power:power*(255/242)};
}
function fitFascia(g,addSign,title,kind,width,centre,ry){
  const [face,factor,cap,track,shear,style,ink,accent,sub]=FASCIA_STYLES[title];
  const open=style==='open',cabaret=style==='marquee',slats=style==='slats';
  const w=width*factor,h=Math.min(cap+(sub?1.08:.59),w*.312),height=Math.min(cap,h*(sub?.553:.684));
  const [X,Y,Z]=centre,p=new Site(X,Y,Z,ry,'',g);
  const r=Math.min(w*.104,h*.344),reserve=r*2+.58;
  const start=-w*.5+reserve+.08,end=w*.5-.33,center=(start+end)*.5;
  const shapes=[...title].map(ch=>channelShape(face,ch));
  const run=shapes.reduce((total,ch)=>total+ch.advance+track,-track);
  const scale=Math.min(height*1.23,(end-start-height*shear)/run);
  const layout=[],y=(sub?h*.078:0)-height*.5;
  let x=center-(scale*run+height*shear)*.5;
  for(const shape of shapes){
    layout.push({shape,x,y,scale,height,shear});x+=(shape.advance+track)*scale;
  }
  const display=fasciaPrint(layout,sub,accent,w,h,ink,open);
  addSign(display,...p.pt(0,0,.012),ry,w,h,[1.39,1.39,1.39],0,true);
  const sign=WORLD.signs.at(-1),off=sign.seed%1<.08;
  sign.fascia=title;sign.store=kind;
  const {black,zinc,navy,oxide,grey,rubber,copper}=FERRIC;
  const trim=style==='box'?copper:style==='rim'?zinc:grey;
  const pigment=hex(ink).map(v=>v**2.23),neon=hex(accent).map(v=>v**2.02);
  const body=neon.map((v,i)=>v*(cabaret?.23:.053)+navy[i]*.53);
  const rand=mulberry(719+Math.trunc(sign.seed*137));
  const level=(off?.047:1)*(face==='type'?4.12:2.93);
  const U=w*.5,V=h*.5,detail=new Site(X,Y,Z,ry,'close');
  const chip=style==='rim'||style==='box';
  const fixtures=GEO_EMIT.length;
  if(!open){
    p.box(0,0,-.17,w,h,.31,black,4);
    p.box(0,0,-.028,w-.112,h-.105,.048,body,slats?8:15);
    for(const d of [-1,1]){
      p.box(0,d*(V-.051),-.09,w,.109,.25,trim,4);
      p.box(d*(U-.054),0,-.072,.105,h-.155,.2,trim,4);
      p.box(0,d*(V-.114),.019,w-.19,.027,.031,black);
      if(chip)p.box(0,d*(V-.083),.039,w-.08,.021,.024,neon,0,0,0,0,level*.58);
      const sides=d*(U-.1);
      for(const v of [V-.156,.014,-V+.156])detail.post(sides,v,.035,.025,.021,zinc,4,6,Math.PI*.5);
      for(let j=0;j<5;j++)detail.box(d*U,(j-2)*.1,-.166,.02,.041,.18,black);
    }
    // A folded rain cap shields the driver along the upper edge.
    p.box(0,V+.023,-.057,w+.114,.052,.624,grey,4,0,.052);
    p.box(0,V-.019,.248,w+.1,.071,.033,trim,4);
    for(let a=-U+.8;a<U-.28;a+=1.64){
      detail.box(a,0,.001,.014,h-.222,.01,black);
      for(const s of [-1,1])detail.post(a,s*(V-.041),.043,.021,.016,zinc,4,6,Math.PI*.5);
    }
    if(cabaret){
      const count=Math.floor(w/.37);
      for(let j=0;j<count;j++)for(const s of [-1,1]){
        const a=w*((j+.5)/count-.5);
        p.post(a,s*(V-.063),.054,.052,.052,black,4,7,Math.PI*.5);
        const on=rand()>.067;
        p.post(a,s*(V-.063),.107,.044,.067,on?[1,.585,.235]:grey,0,7,Math.PI*.5,0,on?level*1.76:0);
      }
    }
  }else{
    for(const t of [-.26,.24]){
      p.box(0,t*h,-.058,w,.079,.12,grey,4);
      p.box(0,t*h-.021,.009,w,.032,.034,black,4);
    }
    for(let u=-U+.24;u<U-.08;u+=1.5)p.box(u,0,-.126,.086,h*.71,.118,black,4);
    p.sag([-U+.085,.21,-.121],[U-.22,.216,-.18],.916,.022,rubber,0,19,.014);
  }
  for(const side of [-1,1]){
    const u=(U-.644)*side;
    p.box(u,0,-.352,.138,h*.8,.54,grey,4);
    p.box(u,0,-.58,.248,h*.94,.114,black,4);
    detail.beam([u,V-.24,-.43],[u-.31*side,-V+.21,-.23],.057,.061,zinc);
  }
  detail.box(U-.343,-V-.06,-.118,.49,.22,.24,grey,4);
  detail.sag([U-.514,-V-.091,-.12],[U-1.39,-V+.037,-.168],.216,.019,rubber);
  detail.wire([[U-.217,-V-.093,-.12],[U+.132,-V-.083,-.177],[U+.196,-V+.204,-.26],[U+.195,-V+.24,-.611]],.022,rubber);
  const inset=-U+reserve*.528;
  if(!open)p.box(inset+reserve*.464,0,.008,.024,h*.674,.013,trim,4);
  else p.post(inset,0,-.05,r*1.15,.089,black,4,20,Math.PI*.5);
  fasciaBadge(p.at(inset,0,.051),title,r,neon,level*1.12);
  const tint=off?grey:neon.map((v,i)=>.058+v*.12+pigment[i]*.131);
  const depth=.138+height*.041;
  for(const [i,l] of layout.entries()){
    const effect=rand()*.088+.956,secondary=title==='LUCKY 88'&&i>5||title[i]==='+';
    l.lit=secondary?neon:pigment;l.k=effect;
    channelLetter(p,l.shape,l.x,l.y,l.scale,height,shear,depth,l.lit,level*effect,tint);
  }
  fasciaFace(p,w,h,depth,sign,layout,level);
  // Already integrated as a single area emitter in the sign pool.
  GEO_EMIT.length=fixtures;
  sign.radiance=pigment.map((v,i)=>(v*.146+neon[i]*.046)*height/h*2);
}

// The low awnings hide the working underside when seen across the square.
// Put louvres, trays, perimeter trim and sill lights into the close cells.
function canopyDetail(g,centre,ry,w,c,title){
  const {black,zinc,grey,rubber,gold,sage}=FERRIC;
  const p=new Site(...centre,ry,'',g),q=new Site(...centre,ry,'close');
  const type=FASCIA_STYLES[title][5],rafter=type==='slats',classic=type==='marquee';
  const trim=classic?gold:type==='open'?sage:grey;
  const count=Math.max(3,Math.round(w/2.18)),bay=w/count,u=w*.5;
  p.box(0,.068,1.77,w+.104,.128,.13,trim,4);
  p.box(0,-.028,1.803,w+.117,.058,.072,black,4);
  p.box(0,-.181,1.747,w+.128,.048,.179,grey,4);
  for(const side of [-1,1]){
    p.box(side*(u-.02),.016,.93,.128,.251,1.882,trim,4);
    p.box(side*(u-.021),.023,.96,.143,.085,1.75,black);
    for(let j=0;j<3;j++)q.box(side*u,.024,.361+.114*j,.109,.127,.051,zinc,4);
    // Tie rods flank the lettering and terminate in a clevis at the wall.
    const x=(u-.151)*side;
    p.beam([x,.12,1.532],[x,1.66,.096],.046,.046,zinc);
    p.box(x,1.64,.092,.178,.293,.144,black,4);
    p.box(x,.167,1.51,.123,.142,.187,zinc,4);
    q.beam([x,.219,1.432],[x,.548,1.126],.09,.077,grey);
    q.post(x,.178,1.536,.03,.198,black,4,7,0,Math.PI*.5);
    q.box(x,-.192,.57,.247,.182,.22,grey,4);
    q.sag([x,-.186,.52],[x-side*.795,-.114,.29],.112,.015,rubber,0,6);
  }
  // Frame the central practical at its real size and lamp location.
  q.box(0,-.137,1.201,.887,.088,.424,black,4);
  for(const d of [-1,1])q.box(d*.38,-.196,1.2,.062,.067,.377,zinc,4);
  q.box(0,-.148,.276,w,.082,.091,rubber);
  q.box(0,-.147,1.61,w,.083,.098,grey,4);
  if(rafter)for(let j=0;j<8;j++)q.box(0,-.119,.32+j*.147,w,.036,.066,sage,4);
  for(let i=0;i<=count;i++){
    const x=i*bay-u;
    q.box(x,-.128,.87,.057,.079,1.471,trim,4);
    p.box(x,-.092,1.793,.108,.219,.132,black,4);
    q.box(x,-.089,1.863,.049,.136,.024,trim,4);
    if(i===count)continue;
    const a=x+bay/2;
    if(Math.abs(a)<.69)continue;
    q.box(a,-.154,.614,.832,.073,.21,grey,4);
    q.box(a,-.198,.614,.736,.023,.142,c,0,0,0,0,.771);
    for(let j=-2;j<=2;j++)q.box(a+j*.135,-.212,.614,.012,.01,.168,black);
  }
}
const BLADE_ART=new Map();
function bladeArt(title,colour,tall=false){
  const key=[title,colour,tall].join('.');
  if(BLADE_ART.has(key))return BLADE_ART.get(key);
  const cv=document.createElement('canvas');cv.width=128;cv.height=512;
  const c=cv.getContext('2d'),n=title.length,step=417/n;
  const warm=['HOTEL','NOODLE','RAMEN','CLUB'].includes(title);
  if(tall){c.fillStyle='#090a10';c.fillRect(0,0,128,512)}
  const trim=(x,y,w,h,a=1,fill=colour)=>{c.fillStyle=fill;c.globalAlpha=a;c.fillRect(x,y,w,h)};
  if(warm){
    c.strokeStyle=colour;c.lineWidth=2;c.strokeRect(7,5,114,502);
    c.strokeStyle='#ffe3b1';c.lineWidth=1;c.strokeRect(11,9,106,494);
    for(const y of [19,493])for(let i=-2;i<=2;i++)trim(62+12*i,y-2,4,4,.8,'#ffcf92');
  }else{
    trim(7,5,3,502,.71);trim(118,5,3,502,.71);
    for(const y of [7,486]){
      trim(13,y,102,18,.9);
      for(let j=0;j<6;j++)trim(68+j*8,y,3,18,.73,'#080c0f');
    }
  }
  c.globalAlpha=1;
  c.font='700 '+Math.floor(Math.min(99,step*1.086))+'px "Quiver Cn",sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  for(let i=0;i<n;i++){
    const y=51+step*(i+.5);
    if(i&&warm)trim(46,y-step*.5-4,36,1,.74);
    c.globalAlpha=1;
    c.shadowBlur=5;c.shadowColor=colour;c.fillStyle=colour;c.fillText(title[i],64,y,88);
    c.shadowBlur=0;c.globalAlpha=.37;c.fillStyle='#fff';c.fillText(title[i],64,y,88);
  }
  // Traces of ageing at the edge of the diffuser and a faint dot matrix.
  c.globalCompositeOperation='destination-out';
  for(let y=2;y<512;y+=4)trim(0,y,128,1,.088);
  const tex=canvasTex(cv);BLADE_ART.set(key,tex);return tex;
}
function fitBlade(g,centre,ry,h,c){
  const p=new Site(...centre,ry,'',g),q=new Site(...centre,ry,'close');
  const {black,grey,zinc}=FERRIC;
  for(const d of [-1,1]){
    p.box(0,d*(h/2+.164),0,.376,.139,2.434,grey,4);
    p.box(0,0,d*1.138,.331,h+.28,.103,grey,4);
    p.box(0,d*(h/2+.061),0,.339,.051,2.352,c,0,0,0,0,.68);
    const y=d*h*.342;
    p.box(0,y,-1.433,.231,.194,.71,black,4);
    p.box(0,y,-1.773,.451,.651,.122,grey,4);
    p.beam([0,y-.429,-1.711],[0,y,-1.126],.079,.093,zinc);
    for(let i=0;i<5;i++)q.box(.02,y-.19+i*.093,1.198,.184,.041,.023,black);
  }
  p.box(0,0,1.188,.172,h+.134,.046,black);
  p.box(0,0,1.217,.047,h-.202,.016,c,0,0,0,0,.71);
  q.sag([.053,-h*.45,-1.087],[.058,-h*.44,-1.778],.421,.028,black);
}
