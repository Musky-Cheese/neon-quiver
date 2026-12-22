// Artwork for the shelves, till and cartons. Geometry is local to its
// original shop. One page, one BatchedMesh and the same physical material
// as the street props, so the type catches the lights in the aisle.
const SHOP_INK={rows:[],map:null,batch:null,stats:null};
async function loadPackaging(){
  try{
    const url='textures/packaging.webp?v='+PACKAGING_VER;
    const t=await new THREE.TextureLoader().loadAsync(url);
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    SHOP_INK.map=t;
  }catch(e){console.warn('Using plain shelf stock',e.message)}
}
class StockPrint {
  constructor(L,type){
    this.type=type;
    this.g=L.g;this.place=L.M;
    this.matrix=new THREE.Matrix4().fromArray(L.M(0,0,0));
    this.x=this.matrix.elements[12];this.z=this.matrix.elements[14];
    this.T=[];this.P=[];this.N=[];this.V=[];this.C=[];this.M=[];this.I=[];
    this.pieces=0;this.visible=true;
    SHOP_INK.rows.push(this);
  }
  // The tile coordinates refer to the full bleed area, y down. Leave
  // room around the ink to stop neighbouring print bleeding into mips.
  vert(tile,x,y,z,nx,ny,nz,u,v,shade,glow=0,tx=nz,ty=0,tz=-nx){
    const [a,b,w,h]=tile,pad=3;
    this.P.push(x,y,z);this.T.push(tx,ty,tz,1);this.N.push(nx,ny,nz);
    this.V.push((a+pad+u*(w-2*pad))/1536,1-(b+pad+(1-v)*(h-2*pad))/1024);
    this.C.push(shade,shade,shade);this.M.push(glow,32);
  }
  // The normal points toward the viewer. Roll is about the face normal.
  face(tile,x,y,z,w,h,yaw,tilt=0,roll=0,shade=.9,power=0){
    const m=M4.trs(M4.create(),x,y,z,tilt,yaw,roll,w,h,1);
    const a=this.P.length/3;
    for(let k=0;k<4;k++){
      const u=k%2,v=k>>1,p=M4.pt(m,u-.5,v-.5,0,[]);
      this.vert(tile,...p,m[8],m[9],m[10],u,v,shade*(v?1:.817),power,m[0]/w,m[1]/w,m[2]/w);
    }
    this.I.push(a,a+1,a+2,a+2,a+1,a+3);
    this.pieces++;
  }
  wrap(tile,x,y,z,r,h,yaw,n=12,shade=.93){
    for(let j=0;j<=n;j++){
      const u=j/n,b=yaw+TAU*(u-.5),s=Math.sin(b),c=Math.cos(b);
      const a=this.P.length/3;
      for(let v=0;v<2;v++)
        this.vert(tile,x+s*r,y+(v-.5)*h,z+c*r,s,0,c,u,v,shade*(v?1:.698));
      if(j)this.I.push(a-2,a,a+1,a-2,a+1,a-1);
    }
    this.pieces++;
  }
  wire(pts,r,col){
    this.g.tube(pts.map(p=>new THREE.Vector3(...p).applyMatrix4(this.matrix).toArray()),
      pts.map(()=>r),col,0,4,5);
  }
  geo(){
    this.g=this.place=null;
    const g=new THREE.BufferGeometry();
    const put=(name,values,n)=>g.setAttribute(name,new THREE.Float32BufferAttribute(values,n));
    put('position',this.P,3);put('normal',this.N,3);put('uv',this.V,2);
    put('tangent',this.T,4);put('color',this.C,3);put('nqm',this.M,2);
    g.setIndex(this.I);
    this.T=this.P=this.N=this.V=this.C=this.M=this.I=null;
    return g;
  }
}
function buildPackaging(){
  const S=SHOP_INK,rows=S.rows.filter(o=>o.pieces);
  if(!rows.length)return;
  S.rows=rows;
  const stats=S.stats={vertices:0,triangles:0,pieces:0,shops:rows.length};
  for(const o of rows){
    stats.vertices+=o.P.length/3;
    stats.triangles+=o.I.length/3;
    stats.pieces+=o.pieces;
  }
  const mat=nqMaterial('static');
  mat.defines.NQ_STREET=1;mat.map=S.map;
  // Soft paper fibre in tangent space. The ink stays matte on both
  // coated cartons and wrapped steel. Bare rims use the metal finish.
  const random=mulberry(77499);
  function paper(normal){
    const s=128,p=new Uint8Array(s*s*4);
    for(let i=0;i<p.length;i+=4){
      const n=random()-.5;
      p[i]=normal?128+n*37:255;
      p[i+1]=normal?128+(random()-.5)*32:161+n*24;
      p[i+2]=normal?254:6;p[i+3]=255;
    }
    const t=new THREE.DataTexture(p,s,s);
    t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;
    t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
    return t;
  }
  mat.normalMap=paper(true);mat.normalScale.setScalar(.28);
  mat.roughnessMap=mat.metalnessMap=paper(false);
  const b=S.batch=new THREE.BatchedMesh(rows.length,stats.vertices,stats.triangles*3,mat);
  for(const o of rows){
    o.id=b.addInstance(b.addGeometry(o.geo()));
    b.setMatrixAt(o.id,o.matrix);
  }
  b.name='shelf-print';b.nqFixedBatch=true;b.receiveShadow=true;
  b.matrixAutoUpdate=false;b.computeBoundingSphere();b.userData.streamRadius=1e4;
  scene.add(b);WORLD_MESHES.push(b);STREET_DETAIL.stock=S;
}
function stockDistance(cam){
  const S=SHOP_INK;if(!S.batch)return;
  let any=false;
  for(const s of S.rows){
    const range=s.visible?28:24;
    const live=R3.warming||R3.primeBatches||(s.x-cam[0])**2+(s.z-cam[2])**2<range*range;
    if(live!==s.visible){S.batch.setVisibleAt(s.id,live);s.visible=live}
    if(live)any=true;
  }
  S.batch.visible=any;
}

// Layout randomness remains owned by the room. Repeat the same facing
// for a short run of the same product instead of scattering every colour.
function shelfInk(L,type){
  if(!SHOP_INK.map||!GEO_EMIT)return null;
  if(!['hardware','volt','conbini','kiosk'].includes(type))return null;
  return new StockPrint(L,type);
}
function facingSide(a){
  const d=Math.abs(a);
  return Math.sign(a)*(d>=1.699&&d<2.1?1:-1);
}
function partCarton(K,a,d,y,w,l,h){
  const q=K.ink,tech=q.type==='volt',dir=facingSide(a);
  const id=tech?6+(Math.floor(d*1.83+y*5+17)%4):Math.floor(d*1.17+y*8+13)%6;
  const matte=tech?[.026,.047,.062]:[.54,.49,.41];
  K.box(a,d,y+h*.5,w,l,h,matte);
  K.box(a,d,y+h*.955,w+.001,l+.001,h*.083,tech?[.029,.32,.43]:[.117,.099,.062]);
  const X=a+dir*(w*.5+.0014);
  q.face([id*128,384,128,128],X,y+h*.49,d,l*.987,h*.964,dir*Math.PI*.5);
  for(const s of [-1,1])
    q.face([(tech?11:10)*128,384,128,128],a,y+h*.468,d+s*(l*.5+.001),w*.93,h*.869,s<0?Math.PI:0);
}
function paintTin(K,a,d,y){
  const {iron,chrome}=K.finish,dir=facingSide(a);
  const j=Math.floor(d*1.53+y*4.33+(a<0?13:11))%6;
  // Hollow rolled edges, an inset lid and the paired bail lugs. Work in
  // metres so the skin clears both lips at every viewing angle.
  const pale=[.319,.34,.327],steel=[.11,.128,.154];
  K.lat(a,d,y,[[.086,0],[.089,.005],[.089,.011],[.083,.014,steel],
    [.083,.181,steel],[.089,.184],[.089,.193],[.076,.193,iron],
    [.073,.187],[.069,.188,pale],[.068,.192],[0,.192,pale]],chrome,0,4,20);
  const tag=[j%3*512,Math.floor(j/3)*128,512,128];
  const turn=dir*Math.PI*.5+.088*Math.cos(163*d+21*y)+Math.PI/6*(Math.sin(9*d+117*y)>.827?3:0);
  K.ink.wrap(tag,a,y+.098,d,.086,.155,turn,16);
  const lid=[[.546,.51,.428],[.423,.046,.018],[.035,.153,.284],
    [.684,.43,.037],[.058,.264,.12],[.31,.318,.329]][j];
  K.cyl(a,d,y+.193,.041,.0024,lid,0,15,20);
  K.box(a+.033,d,y+.192,.044,.006,.002,lid,0,15,turn+.128);
  for(const s of [-1,1])
    K.cyl(a,d+s*.087,y+.139,.009,.009,pale,0,4,6,Math.PI*.5);
  if(Math.cos(y*13+d*52)<.4){
    const p=[];
    for(let j=0;j<=8;j++){
      const t=Math.PI*j/8;
      p.push([a+dir*.09*Math.sin(t),y+.139-.085*Math.sin(t),d+.089*Math.cos(t)]);
    }
    K.ink.wire(p,.0017,steel);
  }
}
const PACK_COLOURS=[
  [.013,.124,.195],[.271,.041,.122],[.585,.065,.022],[.026,.208,.082],
  [.668,.143,.03],[.434,.176,.031],[.738,.326,.021],[.084,.086,.226]
];
function snackPack(K,a,d,y,w,l,h){
  const q=K.ink,id=Math.floor(d*1.81+y*7.2+(a<0?5:3))%8;
  const base=PACK_COLOURS[id],seal=[.46,.33,.18],foil=h>.21;
  const x=w*(foil?.41:.42),side=facingSide(a);
  if(foil){
    const e=l*.41;
    const outline=[[-e,0],[e,0],[l*.52,h*.32],[e,h*.84],[l*.49,h],[-l*.49,h],[-e,h*.84],[-l*.52,h*.32]];
    K.ink.g.extrude(K.ink.place(a,d,y,Math.PI*.5),outline,w*.82,base,0,15);
    for(const u of [.022,.968])K.box(a,d,y+u*h,w*.886,l*.906,.035*h,seal);
  }else{
    K.box(a,d,y+h*.445,w*.84,l,h*.89,base);
    K.box(a,d,y+h*.924,w*.62,l*.94,h*.145,base);
  }
  const z=[0,.235,.497,.775,1];
  for(const f of [side,-side]){
    const plate=[128*(f===side?id:8+id%4),512,128,128];
    if(!foil||f!==side){
      // Only the front of the pouch has tension over its contents.
      q.face(plate,a+f*(x+.0014),y+.453*h,d,l*(foil?.796:.959),.844*h,f*Math.PI*.5);
      continue;
    }
    for(let j=0;j<5;j++){
      const b=[.043,.316,.511,.832,.953][j];
      const half=[.408,.514,.458,.406,.455][j];
      for(let k=0;k<5;k++){
        const t=z[k],v=.84*Math.sin(t*Math.PI)*Math.sin(b*Math.PI);
        const px=a+f*(x+.00146+v*.014);
        const angle=(t-.5)*.77;
        const i=q.P.length/3;
        q.vert(plate,px,y+h*b,d-f*(t-.5)*2*l*half,f*Math.cos(angle),0,-f*Math.sin(angle),
          t,(b-.043)/.91,[.56,.92,1,.82,.75][j]);
        if(k&&j)q.I.push(i-6,i-5,i,i-6,i,i-1);
      }
    }
    q.pieces++;
  }
}
function drinkBand(K,a,d,y,h,r,back=false){
  const id=Math.abs(Math.floor(2.51*d+4.81*a+3.613*y))%6;
  const turn=(back?Math.PI:Math.PI*.5*facingSide(a))+.107*Math.cos(d*473+a*221);
  K.ink.wrap([256*id,256,256,128],a,y,d,r,h,turn,10,.98);
}

// A tool merchant shut the till as the city transport service went
// offline. Keep each new piece on the existing counter or shelving.
function hardwareDesk(L,K){
  const {W,D}=L,C=FERRIC,q=K.ink;
  const root=L.M(0,0,0).slice(),u=Math.atan2(root[8],root[10]);
  const p=new Site(root[12],0,root[14],u,'counter');
  const brass=C.gold,iron=C.hull,black=C.rubber,oak=[.217,.127,.062],slate=[.052,.119,.129];
  const b=p.at(0,0,1.3);
  b.round(0,1.014,0,2.236,.066,.665,.016,[.329,.204,.107],13);
  counterTop(b);
  hardwareRails(K,W,D);
  for(const f of [-1,1]){
    b.box(0,.084,f*.298,2.155,.132,.019,iron,4);
    b.box(0,.921,f*.302,2.176,.079,.025,oak,13);
    b.box(0,1.011,f*.334,2.191,.018,.008,C.tin,4);
    b.box(f*1.093,.516,0,.031,.935,.569,iron,4);
    for(let k=0;k<3;k++)b.box(f*1.113,.226+k*.318,0,.011,.042,.59,C.zinc,4);
    b.box(f*1.031,.549,-.31,.079,.802,.03,oak,13);
    const x=f*.528;
    for(let k=0;k<2;k++){
      const y=.338+.348*k;
      b.round(x,y,.305,1.008,.329,.033,.009,slate,11);
      b.box(x,y+.075,.338,.288,.022,.039,C.zinc,4);
      b.box(x,y+.051,.357,.288,.041,.011,iron,4);
      b.post(x+.382,y+.085,.328,.014,.009,brass,4,8,Math.PI/2);
      b.box(x-.32,y+.075,.323,.154,.043,.008,C.tin,4);
      b.box(x-.32,y+.075,.328,.128,.029,.002,C.chalk,15);
    }
  }
  for(let j=0;j<18;j++){
    b.box((j-8.5)*.109,.509,-.304,.104,.725,.022,j%7===2?[.174,.092,.031]:oak,13);
  }
  b.round(0,.572,-.334,1.443,.393,.043,.016,C.tin,4);
  if(q)q.face([0,768,512,128],0,.572,.942,1.411,.357,Math.PI);
  for(const xx of [-.702,.702])for(const yy of [.408,.733])
    b.post(xx,yy,-.361,.008,.012,C.zinc,4,6,Math.PI/2);
  // Cash drawer and display. From the other side the visitor can see
  // the vents, pivots, cabling and the smaller customer-facing pole.
  const till=b.at(-.477,1.049,0);
  till.round(0,.052,.008,.46,.1,.423,.014,black,4);
  till.box(0,.057,.22,.437,.054,.012,C.grey,4);
  till.post(.07,.055,.229,.012,.011,C.zinc,4,9,Math.PI/2);
  till.box(.071,.055,.237,.003,.011,.004,black,4);
  till.round(0,.12,-.07,.283,.035,.197,.014,iron,4);
  till.box(0,.183,-.064,.087,.148,.083,black,15);
  till.post(0,.25,-.061,.048,.268,C.grey,4,12,0,Math.PI/2);
  const screen=till.at(0,.325,-.046,0,-.223);
  screen.round(0,0,0,.411,.262,.052,.015,black,15);
  screen.box(0,-.004,.028,.377,.213,.008,C.grey,4);
  screen.box(0,-.004,.033,.368,.199,.006,slate,10,0,0,0,.28);
  if(q)q.face([512,768,256,128],-.477,1.378,1.292,.358,.188,0,-.223,0,1.3,1.02);
  for(let j=0;j<14;j++)screen.box((j-6.5)*.018,.059,-.028,.009,.051,.006,iron,4);
  for(const s of [-1,1])screen.post(.175*s,.111,-.029,.006,.006,C.grey,4,6,1.571);
  const keys=till.at(.005,.121,.124,0,.052);
  keys.round(0,0,0,.368,.027,.142,.01,iron,4);
  for(let j=0;j<4;j++)for(let k=0;k<12;k++){
    const x=.029*(k-5.5),z=.031*(j-1.5);
    keys.box(x,.017,z,.026,.009,.027,k===11?j===3?C.green:C.oxide:k<8?C.grey:C.tin,15);
    keys.box(x-.003,.0218,z-.004,(k+j)%3?.008:.015,.0006,.002,k<8?C.tin:C.black,15);
  }
  till.post(-.167,.203,-.16,.015,.275,C.grey,4,10);
  till.round(-.165,.382,-.157,.266,.104,.051,.01,black,15,0,-.027);
  till.box(-.166,.384,-.185,.242,.071,.01,[.021,.097,.099],10);
  for(let j=0;j<6;j++)till.box(-.231+j*.03,.394,-.192,.019,.004,.003,[.052,.749,.593],0,0,0,0,1.19);
  till.wire([[0,.337,-.069],[.013,.305,-.114],[.052,.138,-.137],[.162,.084,-.262],
    [.306,.012,-.22],[.425,.009,-.15],[.536,.009,-.021],[.618,.066,.021]],.008,black);
  // Short thermal printer with a paper curl and an uncollected void slip.
  const slip=b.at(.147,1.049,-.021);
  slip.round(0,.068,0,.184,.123,.199,.017,iron,4);
  slip.post(0,.118,-.018,.071,.18,C.grey,4,12,0,1.57);
  slip.box(0,.135,.038,.157,.026,.048,black,15);
  slip.box(-.075,.138,.067,.014,.008,.009,C.green,0,0,0,0,.364);
  for(const [z,y,rx,h] of [[.053,.169,.11,.051],[.067,.201,.858,.032],[.097,.202,1.744,.047]]){
    slip.box(0,y,z,.089,h,.002,C.paper,15,0,rx);
    for(let i=-1;i<=1;i++)slip.box(0,y+i*.011*Math.cos(rx)+.0017*Math.sin(rx),z+i*.011*Math.sin(rx)-.0017*Math.cos(rx),
      .06,.002,.001,C.dark,15,0,rx);
  }
  const docket=b.at(.392,1.053,.061,-.425);
  docket.box(0,0,0,.132,.004,.253,C.paper,15);
  if(q)q.face([768,768,128,256],.392,1.056,1.361,.13,.249,-.425,-Math.PI/2);
  docket.post(.009,.008,-.094,.014,.009,C.copper,4,12);
  for(let j=0;j<4;j++){
    const slab=b.at(.77,1.056+j*.012,-.014,(j-1)*.087);
    slab.round(0,0,0,.388,.012,.341,.005,j%2?C.grey:C.chalk,15);
  }
  if(q)q.face([1216,768,320,256],.77,1.1,1.286,.38,.331,.174,-Math.PI/2);
  for(const f of [-1,1]){
    p.box(1.6*f,1.211,2.48,.696,.26,.023,iron,4);
    if(q)q.face([f<0?0:384,896,384,128],1.6*f,1.211,2.465,.663,.22,Math.PI);
  }
  // The transit notice clips to a stand facing the customer.
  p.round(.051,1.218,1.047,.235,.322,.016,.007,oak,13,.123,.117);
  if(q)q.face([896,768,192,256],.05,1.219,1.036,.218,.296,Math.PI+.123,-.117);
  p.box(.047,1.377,1.056,.079,.02,.023,C.tin,4,.123,.117);
  p.box(.051,1.055,1.085,.226,.01,.099,iron,4,.123);
  for(const s of [-1,1])
    p.beam([.058+s*.081,1.057,1.132],[.055+s*.081,1.28,1.068],.011,.012,iron);
}

// Little stamped rail tickets sit outside the edge of the upper
// shelf. The dimensions and row pitches follow the supporting steel.
function hardwareRails(K,W,D){
  const q=K.ink;
  if(!q)return;
  for(const centre of [-W/2+.35,-1.6,1.6]){
    const back=centre<-2,levels=back?5:4,thick=back?.55:.8,h=back?2.3:1.6;
    const len=back?D-3:D-4.8,z=back?1.8:2.6;
    for(const f of back?[1]:[-1,1])for(let j=0;j<levels;j++){
      const y=.1+j*(h-.25)/(levels-1);
      // A recessed steel angle and its amber safety edge.
      const x=centre+f*(.5*thick+.017);
      K.box(x,z+len*.5,y-.021,.033,len-.008,.064,[.063,.081,.083],0,4);
      K.box(x,z+len*.5,y-.044,.04,len-.018,.011,K.finish.brass,0,4);
      for(let i=0;i<len-.33;i+=.6){
        const d=z+i+.294;
        const label=Math.floor(1.6*d+11*y+5)%12;
        q.face([128*label,640+(label>5?64:0),128,64],x+f*.021,y-.018,d,.119,.053,f*Math.PI*.5,0,0,1.21);
      }
    }
  }
}
function pegWall(K,a,d,y,len,h,side){
  const q=K.ink;
  if(!q)return;
  const cols=Math.round(len*4),rows=Math.ceil(2*h);
  const w=len/cols,t=h/rows;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    q.face([1088,768,128,256],a+side*.0174,y-h/2+t*(j+.5),d-len/2+w*(i+.5),w,t,
      side*Math.PI*.5,0,0,q.type==='hardware'?1.061:.794);
  }
  for(const f of [-1,1]){
    K.box(a+.024*side,d+f*(len/2-.016),y,.054,.044,h+.068,K.finish.iron,0,4);
    K.box(a+.024*side,d,y+f*h/2,.054,len,.047,K.finish.iron,0,4);
  }
  for(let j=1;j<len-1;j+=1.25)
    K.box(a+.021*side,d-len/2+j,y,.019,.024,h,K.finish.iron,0,4);
}
function hangTool(K,a,d,y,kind){
  const {iron,chrome,brass,rubber}=K.finish;
  const t=Math.round((d-1.7)/.28),row=Math.round((y-.8)/.4);
  // Forged heads, dipped handles, folded hooks, slotted hangers.
  const steel=[.241,.265,.271],grip=(t+row)%3?FERRIC.red:FERRIC.copper;
  if(kind===2){
    K.pack(a-.08,d,y-.15,.06,.2,.28);
    K.box(a-.072,d,y+.141,.019,.1,.029,iron,0,4);
    K.box(a-.067,d,y+.15,.106,.011,.009,chrome,0,4);
    return;
  }
  if(kind===0){
    K.cyl(a-.069,d,y-.036,.013,.282,[.353,.149,.042],0,13,8);
    K.cyl(a-.069,d,y-.092,.017,.156,grip,0,15,8);
    K.cyl(a-.069,d,y-.171,.019,.016,rubber,0,15,8);
    for(let j=0;j<5;j++)K.cyl(a-.069,d,y-.14+.021*j,.0176,.006,rubber,0,15,6);
    K.rb(a-.069,d,y+.102,.037,.068,.049,.006,steel,0,4);
    K.cyl(a-.069,d-.04,y+.102,.014,.029,steel,0,4,8,Math.PI/2);
    K.cyl(a-.069,d-.064,y+.102,.022,.025,chrome,0,4,10,Math.PI/2);
    for(const f of [-1,1]){
      K.box(a-.069+f*.009,d+.047,y+.097,.014,.045,.017,steel,0,4,0,.325);
      K.box(a-.069+f*.009,d+.079,y+.082,.012,.042,.011,chrome,0,4,0,.626);
    }
  }else if((t+row)%3===0){
    K.cyl(a-.063,d,y+.066,.006,.153,chrome,0,4,6);
    K.box(a-.063,d,y+.146,.005,.012,.022,steel,0,4);
    K.lat(a-.063,d,y-.152,[[.014,0],[.021,.009],[.021,.108],[.017,.124],[.014,.139]],grip,0,15,8);
    K.cyl(a-.063,d,y-.021,.024,.025,rubber,0,15,8);
    for(let j=0;j<3;j++)K.cyl(a-.063,d,y-.043-.014*j,.0214,.008,iron,0,15,8);
  }else{
    // Ring spanners. Model the through-hole and the open jaw.
    const g=K.ink;
    const x=a-.061;
    K.rb(x,d,y,.016,.025,.223,.005,chrome,0,4);
    K.box(x-.009,d,y,.003,.014,.161,steel,0,4);
    for(const f of [-1,1])K.box(x,d+f*.023,y+.131,.017,.018,.07,chrome,0,4,0,f*.289);
    K.box(x,d,y+.101,.017,.052,.021,chrome,0,4);
    if(g){
      const p=[];
      for(let j=0;j<=10;j++)p.push([x,d+.025*Math.cos(TAU*j/10),y-.133+.025*Math.sin(TAU*j/10)]);
      g.wire(p,.0088,chrome);
    }else K.cyl(x,d,y-.133,.032,.017,chrome,0,4,8,0,0,Math.PI/2);
  }
  for(const side of [-1,1]){
    const z=d+side*.026;
    K.box(a-.054,z,y+.081,.073,.008,.008,iron,0,4);
    K.box(a-.09,z,y+.091,.008,.008,.026,brass,0,4);
  }
}

// Bake a short contact falloff into this counter, where the broad
// shop lights are unshadowed. Hidden undersides get the deepest value.
function counterTop(b){
  const pads=[[-.477,.008,.23,.213,.122],[.147,-.021,.093,.099,.065],
    [.77,-.014,.195,.173,.105],[.05,-.25,.122,.024,.078]];
  const g=b.g,start=g.n,n=76,m=24;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const x=(i/n-.5)*2.202,z=(j/m-.5)*.628;
    let k=1;
    for(const [a,d,w,h,r] of pads){
      const t=Math.max(Math.abs(x-a)-w,Math.abs(z-d)-h);
      k=Math.min(k,.315+.685*smooth(clamp(t/r,0,1)));
    }
    g._vert(b.root,x,1.049,z,0,1,0,[.328*k,.193*k,.096*k],0,13);
    if(i&&j){
      const t=start+j*(n+1)+i;
      g.i.push(t-n-2,t-1,t,t-n-2,t,t-n-1);
    }
  }
}
