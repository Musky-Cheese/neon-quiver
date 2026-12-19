// Three reusable bodies for the dropped equipment. Build in millimetres,
// with a local origin on the sole. The fabric, rubber and anodised metal
// share the archer's surface response to rain and snow.
function buildSupplyCases() {
  const cloth=47, rubber=48, alloy=49;
  const coal=[.022,.023,.026], web=[.067,.066,.054], olive=[.115,.124,.091],
    rust=[.34,.064,.028], hem=[.145,.035,.018], thread=[.52,.456,.306],
    white=[.71,.699,.618], steel=[.308,.335,.33], oxide=[.089,.096,.1],
    yellow=[.673,.367,.055], graphite=[.047,.053,.06];
  const pose=(x,y,z,a=0,b=0,c=0,w=1,h=1,d=1)=>M4.trs(M4.create(),x,y,z,a,b,c,w,h,d);
  let g = new Geo();
  function finish(name) {
    for(let j=0;j<g.v.length;j+=11) {
      g.v[j]*=.001; g.v[j+1]*=.001; g.v[j+2]*=.001;
    }
    MESH[name]=g.build();
    g=new Geo();
  }
  function box(x,y,z,w,h,d,c,m=cloth,r=0,rz=0,ry=0,rx=0) {
    if(r)g.rbox(pose(x,y,z,rx,ry,rz),w,h,d,Math.min(r,.46*Math.min(w,h,d)),c,0,m,r>10?2:1);
    else g.box(pose(x,y,z,rx,ry,rz,w,h,d),c,0,m);
  }
  function pin(x,y,z,w,h,c,m=alloy,rx=0,rz=0,n=12) {
    g.cyl(pose(x,y,z,rx,0,rz,w,h,w),c,0,m,n);
  }
  function fastener(x,y,z,side) {
    box(x,y,z,32,43,15,coal,rubber,4);
    box(x,y+4,z+side*7,35,18,6,oxide,alloy,2);
    for(const k of [-1,1])box(x+k*13,y-9,z+side*7,5,12,6,steel,alloy);
    for(const k of [-4,0,4]) box(x,y+k+4,z+side*10,21,1,2,steel,alloy);
  }
  // A waterproof first aid pouch, with twin zip pulls, loop tape,
  // reflective binding and a carry handle sewn around the whole pack.
  box(0,134,0,358,265,205,rust,cloth,37);
  box(0,26,0,359,52,207,graphite,rubber,21);
  box(0,115,0,365,15,212,hem,cloth,6);
  box(0,176,0,357,14,211,graphite,rubber,5);
  for(const side of [-1,1]){
    box(0,205,side*103,302,36,7,hem,cloth,3);
    box(0,205,side*107,277,18,4,white,cloth);
    box(0,105,side*108,220,151,55,rust,cloth,21);
    box(0,103,side*121,212,138,41,hem,cloth,15);
    box(0,104,side*142,149,121,7,coal,cloth,3);
    for(const s of [-1,1]){
      box(s*127,136,side*100,31,232,18,web,cloth,5);
      box(s*127,137,side*110,22,227,2,graphite,cloth);
      fastener(s*127,148,side*117,side);
      box(s*89,101,side*135,11,92,14,hem,cloth,4);
      for(let j=0;j<10;j++)box(s*67,61+9*j,side*146,2,4,1,thread);
    }
    // Tubular bandage rolls are held in elastic on both ends.
    pin(side*180,139,7,62,170,white,cloth);
    pin(side*180,225,7,47,3,thread,cloth);
    pin(side*180,228,7,20,4,web);
    for(let k=0;k<3;k++)pin(side*180,71+k*45,7,67,22,web,cloth);
    box(side*125,257,0,32,13,186,web,cloth,5);
    box(side*96,284,0,76,16,34,graphite,cloth,5,-side*.61);
    for(const j of [-1,1]) box(side*24+j*10,181,side*109,11,24,4,steel,alloy,1,j*.18);
  }
  box(0,305,0,147,23,43,coal,rubber,8);
  for(let i=-5;i<=5;i++)box(i*12,315,0,4,4,34,graphite,rubber);
  finish('medPouch');

  // Quiver. The slot in the collar surrounds the real shafts. Partial
  // straps leave the vanes visible from behind.
  box(0,172,0,268,336,164,olive,cloth,27);
  box(0,31,0,286,62,183,graphite,rubber,19);
  box(0,316,0,289,50,175,web,cloth,16);
  box(0,341,0,251,4,141,coal,rubber,2);
  for(const y of [68,223,301])box(0,y,0,281,32,173,web,cloth,9);
  for(const side of [-1,1]) {
    box(0,154,side*80,201,140,51,web,cloth,19);
    box(0,151,side*101,160,107,15,graphite,rubber,5);
    box(side*107,184,0,34,338,179,web,cloth,11);
    box(side*107,343,0,32,15,144,oxide,alloy,4);
    box(side*144,156,0,43,202,131,olive,cloth,12);
    box(side*144,237,0,46,44,138,web,cloth,8);
    for(const s of [-1,1]){
      box(s*108,177,side*89,24,294,8,coal,cloth,2);
      fastener(s*108,232,side*96,side);
      for(let j=0;j<8;j++)box(s*69,120+j*8,side*109,2,4,2,thread);
    }
    for(let n=-4;n<=4;n++)box(n*9,225,side*88,5,17,3,thread,cloth);
  }
  // Shafts share three different rake angles. The nocks and edge strips
  // are separate light sources in the pickup renderer.
  for(let j=-1;j<=1;j++){
    const r=-j*.171, h=j?589:641;
    pin(j*78,(h+303)*.5,0,17,h-300,coal,alloy,0,r);
    pin(j*91,h-80,0,20,14,steel,alloy,0,r);
    pin(j*98,h-9,0,18,17,yellow,rubber,0,r);
    const socket=pose(j*93,h-18,0,0,0,r);
    for(let k=0;k<3;k++) {
      const blade=M4.mul(M4.create(),socket,pose(0,0,0,0,TAU*k/3-.26));
      g.extrude(blade,[[6,-77],[9,-77],[22,-48],[31,-22],[32,-11],[30,-3],[6,0]],2.2,k===1?yellow:white,0,rubber);
      g.extrude(blade,[[7,-18],[31.5,-18],[32.1,-11],[7,-11]],2.58,graphite,0,rubber);
    }
  }
  finish('quiverBag');

  // Special arrow cassettes lock into a machined base. Recess the status
  // light between two flanges and provide a gasket at the ground.
  for(const [y,d,h,c,m] of [[17,325,34,coal,rubber],[42,310,22,oxide,alloy],
      [111,274,144,graphite,rubber],[179,293,36,oxide,alloy],[203,309,15,steel,alloy],
      [214,308,6,web,rubber],[226,316,18,oxide,alloy],[236,288,5,yellow,alloy]])
    pin(0,y,0,d,h,c,m,0,0,24);
  for(let i=0;i<12;i++) {
    const a=TAU*(i+.5)/12, x=Math.sin(a), z=Math.cos(a);
    box(x*137,113,z*137,19,116,17,oxide,alloy,5,0,a);
    box(x*139,136,z*139,12,25,18,steel,alloy,2,0,a);
    pin(x*147,237,z*147,12,5,steel,alloy,0,0,6);
  }
  for(const side of [-1,1]){
    box(side*146,147,0,31,175,53,steel,alloy,6);
    box(side*170,141,0,38,111,32,coal,rubber,10);
    for(const y of [80,201])box(side*164,y,0,33,13,46,oxide,alloy,4);
  }
  finish('chargeCage');
}
buildSupplyCases();
