// Render-only dressing. No layout RNG, gameplay volumes or nav registrations.
// Small parts share the main material, the local irradiance grid and contact map.
const DRESS = { plots: [], contacts: [], groups: [] };
function dressGarden(g) {
  const R=mulberry(0x51c4), m=M4.create(), wood=[.21,.093,.041], ash=[.042,.028,.02],
    iron=[.059,.063,.065], copper=[.37,.187,.074], patina=[.082,.159,.128],
    ochre=[.52,.309,.104], stone=[.19,.188,.159], soil=[.045,.03,.017];
  const tint=(c,k)=>c.map(x=>x*k);
  const box=(x,y,z,w,h,d,c=wood,id=13,a=0)=>g.box(M4.trs(m,x,y,z,0,a,0,w,h,d),c,0,id);
  const rod=(a,b,r,c,id=4,n=7)=>g.cyl(M4.align(m,...a,...b,r,r),c,0,id,n);
  const pipe=(pts,r,c,id=4)=>g.tube(pts,pts.map(()=>r),c,0,id,7);
  const disc=(x,y,z,w,h,c,id=4,rt=.5,rb=.5,cap=true)=>g.cyl(M4.trs(m,x,y,z,0,0,0,w,h,w),c,0,id,12,rt,rb,cap);
  function grass(x,y,z,r,count) {
    for(let i=0;i<count;i++){
      const a=2.4*i+R()*.9,u=Math.cos(a),v=Math.sin(a),h=r*(.41+.62*R()),w=h*(.021+.035*R());
      const reach=.18+R()*.84,sway=Math.sin(i*13.4+x)*w*2;
      const col=tint(i%5?[.092,.171,.054]:[.183,.231,.089],.64+R()*.59);
      // Taper past the bend and darken the overlapping crowns at ground level.
      const pt=(d,t,k)=>[x+u*d*h-v*k,y+t*h,z+v*d*h+u*k];
      const foot=.19*reach,mid=.47*reach;
      for(const s of [1,-1]){
        const vert=(p,b,n)=>g._vert(null,...p,-u*n*s,Math.sqrt(1-n*n),-v*n*s,tint(col,b),0,0);
        const l=vert(pt(foot,0,w*.61*s),.19,.95),r=vert(pt(foot,0,-w*.61*s),.19,.95);
        const a=vert(pt(mid,.58,w*s),.84,.75),b=vert(pt(mid,.58,-w*s),.84,.75);
        const tip=vert(pt(reach,1.19-.59*reach,sway),1.28,.32);
        g.i.push(l,a,b,l,b,r,a,tip,b);
      }
    }
  }
  function drift(x,z,r,n,y=.015) {
    for(let i=0;i<n;i++){
      const u=x+(R()-.5)*r,v=z+(R()-.5)*r*.58,k=.024+R()*.045;
      if(i%6===0)g.blob(pT(m,u,y,v,6*R()),k*1.7,k,k*1.32,.21,27*R(),tint(stone,.42+R()),0,16,5,3);
      else g.quad(pT(m,u,y+.002+R()*.006,v,6*R()),[-k,0,0],[0,.004,.47*k],[k,.011,0],[0,.005,-.41*k],
        [0,1,0],tint(i%3?[.72,.32,.24]:[.91,.64,.61],.35+.73*R()));
    }
  }
  function pot(x,y,z,w,c,bucket=false) {
    // Taper, rolled rim, soil below the rim, double throwing rings.
    disc(x,y+w*.408,z,w,w*.816,c,bucket?13:11,.49,.335);
    disc(x,y+w*.839,z,w,.105*w,c,bucket?13:11,.53,.53,false);
    disc(x,y+w*.889,z,w,.016*w,c,11,.53,.53);
    disc(x,y+w*.9,z,w,.012*w,bucket?ash:soil,0,.446,.446);
    for (const t of [.16,.69])disc(x,y+w*t,z,w*(.7+t*.39),.049*w,bucket?iron:ochre,4);
    if(bucket)pipe([[-.49,.75],[ -.47,1.16],[0,1.39],[.47,1.16],[.49,.75]].map(([a,b])=>[x+w*a,y+w*b,z]),.013,iron);
    else for(let j=-1;j<=1;j++)grass(x+w*.205*j,y+w*.9,z,w*(j?.72:1.24),15);
    if(y<.2)DRESS.contacts.push([x,z,w*.25,w*.25,0,w*.87,.84,0,0]);
  }
  function tools(x,y,z) {
    pot(x,y,z,.384,[.291,.144,.052],true);
    rod([x+.41,y+.09,z],[x+.67,y+1.58,z+.29],.036,wood,13);
    for(let i=-5;i<=5;i++)rod([x+.375+i*.026,y+.006,z-.01],[x+.454+i*.006,y+.34,z+.048],.035,tint(ochre,.7+.38*R()),13,5);
    for(const h of [.23,.28])box(x+.435,y+h,z+.034,.137,.023,.075,ash);
  }
  // Kumiko in a projecting frame leaves a deep reveal at the sliding panels.
  for(const side of [-1,1]){
    for(const x of [2.8125,4.6875,6.5625]){
      const u=side*x;
      for(const a of [-1,1])box(u+a*.802,2.54,214.891,.048,2.034,.136,ash);
      box(u,1.557,214.865,1.695,.084,.263,wood);
      box(u,1.609,214.747,1.69,.024,.054,copper,4);
      box(u,3.48,214.885,1.699,.066,.17,wood);
      for(let j=0;j<7;j++)box(u+(j-3)*.217,1.362,214.912,.029,.302,.08,ash);
    }
    // Copper channel with split lip, brackets, bell-shaped rain chain and catch basin.
    box(side*4.82,4.63,211.89,9.62,.126,.132,patina,4);
    box(side*4.82,4.686,211.822,9.62,.028,.024,copper,4);
    for(let j=0;j<10;j++)box(side*(j+.41),4.68,211.98,.052,.181,.355,iron,4);
    const x=side*8.85;
    rod([x,.261,211.89],[x,4.633,211.89],.018,iron);
    for(let i=0;i<19;i++)disc(x,.54+i*.216,211.89,.154,.113,i%4?copper:patina,4,.5,.19,false);
    disc(x,.17,211.89,.74,.319,stone,16,.5,.393);
    disc(x,.333,211.89,.61,.019,patina,10);
    for(const u of [2.15,4.3,6.45,8.6]){
      box(u*side,1.307,213.8,.297,.292,.297,iron,4);
      for(const y of [1.192,1.442])box(u*side,y,213.8,.312,.036,.312,copper,4);
    }
    for(const z of [207.075,207.932]){
      box(8.23*side,.566,z,10.49,.091,.209,ash);
      box(8.23*side,1.932,z,10.49,.084,.187,wood);
    }
    for(let j=0;j<6;j++){
      const u=side*(3.17+1.98*j);
      box(u,1.25,207.17,.133,1.516,.147,wood);
      box(u,1.84,207.139,.31,.135,.222,ash);
    }
    for(const u of [3.71,12.92]){
      pipe([[side*u,2.115,206.88],[side*u,1.906,206.88],[side*u,1.788,207.069],[side*u,.238,207.069],[side*u,.134,206.87]],.054,patina);
      for(const y of [.44,1.56])box(side*u,y,207.13,.15,.047,.261,copper,4);
    }
    // Bronze studs and joint straps, timber lattice under the gate header.
    for(const y of [.39,1.29,2.768,3.426]){
      box(side*2.5,y,207.5,.428,.13,.428,iron,4);
      for(const a of [-1,1])rod([side*2.5+a*.111,y,207.29],[side*2.5+a*.111,y,207.256],.049,copper,4);
    }
    for(let j=0;j<10;j++)box(side*(.736+j*.159),3.196,207.49,.036,.406,.089,wood);
    for(let i=0;i<15;i++){
      const u=side*(2.98+i*.71);
      for(const z of [206.806,208.194,212.66]){
        const v=z+(R()-.5)*.328;
        grass(u,.011,v,.19+R()*.41,10);
        drift(u,v,.84,10);
        if(R()<.61)g.blob(pT(m,u+.241,.052,v),.094+R()*.21,.098+R()*.127,.16,.28,31*R(),tint(stone,.47+R()*.6),0,16,7,4);
      }
      grass(side*13.004,.01,209+i*1.07,.27+R()*.39,9);
    }
    for(let i=0;i<62;i++){
      if(R()<.22)continue;
      const z=167+i*.631, u=side*(1.074+R()*.524)+.6*Math.max(0,1-Math.abs(z-194)/14);
      grass(u,.011,z,.1+R()*.238,8);
      if(i%2===0)drift(u,z,.62,10);
    }
    for(const z of [173,179,183,200,204]){
      const u=side*(2.41+R()*1.29);
      for(let j=0;j<5;j++)grass(u+.32*Math.sin(j*2),.014,z+j*.24,.34+R()*.39,10);
      g.blob(pT(m,u,.132,z+.4),.533,.401,.47,.28,R()*28,tint(stone,.58+R()*.55),0,16,9,5);
    }
  }
  for(let j=0;j<SAKURA_POOL.length;j++){
    const [x,z]=SAKURA_POOL[j],a=j*TAU/SAKURA_POOL.length;
    if(Math.abs(z-192)<.88||Math.sin(j*.37)+.53*Math.cos(j*.69)<-.68)continue;
    const d=.66+R()*.28,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;
    grass(u,.014,v,.223+R()*.419,17);
    if(j%3===0)grass(u+.21,.016,v+.244,.245+R()*.29,11);
  }
  pot(-3.183,.014,206.736,.526,patina);pot(-3.688,.014,206.445,.318,copper);
  pot(3.133,.015,206.814,.406,copper);pot(4.602,1.16,213.895,.438,patina);
  pot(-5.238,1.16,214.629,.41,copper);pot(-5.766,1.16,214.646,.361,patina);
  tools(5.747,1.16,214.553);tools(-4.29,.016,212.419);
  pot(-3.454,1.16,220.965,.326,patina);pot(3.442,1.16,216.844,.286,copper);
  for(const [x,y,z] of [[-6.152,.019,212.485],[3.126,1.16,221.943]]){
    for(let j=0;j<4;j++)for(let k=0;k<6-j;k++){
      const u=x+(k+j*.5-2.5)*.141,h=y+.07+.125*j,v=z+R()*.086;
      rod([u,h,v],[u,h,v+.278],.14,ash,12);
      rod([u,h,v-.005],[u,h,v],.117,tint(ochre,.68+R()*.39),13);
    }
  }
  // A relief plum crest replaces the blank centre of the bronze plaque.
  box(0,3.22,207.332,1.105,.364,.012,ash);
  for(let i=0;i<5;i++){
    const a=i*TAU/5,x=.094*Math.sin(a),y=3.22+.094*Math.cos(a);
    rod([x,y,207.321],[x,y,207.307],.112,ochre,4,10);
  }
  for(const s of [-1,1])box(s*.346,3.22,207.322,.241,.019,.02,copper,4);
}

// Recessed utility windows and drainage on the street side of active plots.
// Group by plot so small fixtures disappear with distance even on long roads.
function dressStreet(g,{fx,fz,face,span,industrial,tenement,height}) {
  const F=cityElevation(g,fx,fz,face),{box,world}=F;
  const R=mulberry(Math.round(fx*691+fz*1787)),side=R()>.5?1:-1;
  const oxide=[.204,.105,.052],iron=[.045,.053,.066],zinc=[.204,.245,.238],
    cab=R()>.51?[.134,.22,.213]:[.287,.263,.204],ink=[.017,.024,.033];
  const u=side*(span*.5-.81),top=industrial?6.46:tenement?3.03:6.84;
  if(height<top+1.7||span<5)return;
  const p=(points,r,c)=>g.tube(points.map(a=>world(...a)),points.map(()=>r),c,0,4,6);
  // Weather boards cover only the outer fixed pane, leaving the shop threshold clear.
  if(!industrial&&Math.sin(fx*19+fz*13)>.24){
    const mBoard=M4.create();
    for(let j=0;j<4;j++){
      const a=world(u-side*2.12,.47+j*.48,.227),b=world(u-side*.46,.84+j*.37,.227);
      g.box(M4.align(mBoard,...a,...b,.118,.048),[.23,.129,.064],0,13);
    }
  }
  // Neck of the downspout, offset at the cornice, with rusted wall clips.
  box(0,top,.298,span,.11,.252,iron);
  box(0,top+.056,.432,span,.023,.041,zinc);
  p([[u,top,.392],[u,top-.269,.392],[u,top-.48,.176],[u,.392,.176],[u,.21,.391]],.063,R()>.58?oxide:zinc);
  for(let y=.52;y<top-.5;y+=1.828)box(u,y,.137,.185,.061,.298,iron);
  const c=u-side*.458;
  const yaw={'+z':0,'-z':Math.PI,'+x':Math.PI/2,'-x':-Math.PI/2}[face];
  const [gx,gy,gz]=world(c,.91,.15);
  if(!placeTransit(industrial || tenement ? 'grid-rust' : 'grid',gx,gz,yaw,gy)){
    box(c,1.323,.151,.58,.823,.281,cab,8);
    box(c,1.323,.305,.534,.77,.043,cab);
    for(let j=0;j<5;j++)box(c,1.028+j*.042,.335,.368,.019,.035,ink);
    box(c,1.553,.34,.239,.086,.02,[.74,.41,.048],11);
    box(c,1.556,.355,.134,.018,.012,ink);
  }
  p([[c,.943,.193],[c,.682,.193],[u,.406,.184]],.022,iron);
  // Ribbed service well. The glass sits 21 cm behind the outer frame.
  const v=-u+side*.68,h=top+1.28;
  box(v,h,.074,2.31,1.01,.15,ink,10);
  for(const s of [-1,1]){
    box(v+s*1.16,h,.174,.101,1.071,.351,zinc);
    box(v,h+s*.53,.214,2.47,.114,.436,cab,16);
    box(v+s*.38,h,.197,.053,1,.143,iron);
  }
  for(let i=0;i<4;i++)box(v,h+.39-.078*i,.27,2.27,.024,.148,iron);
  // A kerb drain, grit and bent paper at the curb. Keep walkable doors clear.
  const y=Math.abs(fx)<45&&Math.abs(fz)<45?.166:.029;
  const [dx,dy,dz]=world(u,y-.018,.675);
  if(!placeTransit('drain',dx,dz,yaw,dy)){
    box(u,y,.675,.89,.023,.42,ink);
    for(let i=-5;i<=5;i++)box(u+i*.078,y+.014,.675,.044,.022,.379,zinc);
  }
  for(let i=0;i<17;i++){
    const a=u-side*(R()*1.83-.29),d=.31+R()*.93,w=.023+R()**3*.158;
    const front=(face==='+x'||face==='-z');
    const paper=[world(a,y+.016,d),world(a+w,y+.023,d+.041),world(a+w*.87,y+.029,d+w),world(a-.02,y+.012,d+w*.54)];
    g.quad(null,...(front?paper:paper.reverse()),
      [0,1,0],i%4?[.19,.104,.058]:[.44,.417,.339]);
  }
}
function installDressing() {
  const attach=(g,kind,radius)=>{
    if(!g.n)return;
    const geo=weldGeometry(g.build());
    geo.computeBoundingBox();geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,MAT.static);
    m.name='dressing-'+kind+'-'+DRESS.groups.length;
    m.matrixAutoUpdate=false;m.receiveShadow=true;m.nqView=m.material;
    // Occluders in the daylight export. No extra cost in the live shadow cascades.
    m.userData.streamRadius=radius;
    DRESS.groups.push(m);scene.add(m);WORLD_MESHES.push(m);
  };
  const garden=new Geo();dressGarden(garden);attach(garden,'garden',55);
  const blocks=new Map();
  for(const plot of DRESS.plots){
    const key=Math.floor(plot.fx/46)+','+Math.floor(plot.fz/46);
    if(!blocks.has(key))blocks.set(key,new Geo());
    dressStreet(blocks.get(key),plot);
  }
  for(const g of blocks.values())attach(g,'city',48);
}
function streamDressing(x,z) {
  // Cull whole streets. Reflections omit sub-pixel hardware. Limit the
  // peripheral batches in dense intersections as well as the total indices.
  const dist=m=>m.geometry.boundingSphere.center;
  let left=60000,draws=8;
  for(const m of DRESS.groups) {
    const c=dist(m);m.userData.distance=(x-c.x)**2+(z-c.z)**2;
  }
  DRESS.groups.sort((a,b)=>a.userData.distance-b.userData.distance);
  for(const m of DRESS.groups)if(m.visible){
    const t=m.geometry.index.count/3;
    if(t>left||draws<=0)m.visible=false;
    else {left-=t;draws--}
  }
  R3.dressing={triangles:60000-left,draws:8-draws};
}

// Keep the full index buffer resident. Move sub-pixel frontage hardware
// to its tail so distant street blocks draw only foundations and silhouettes.
function prepareStreetRange(mesh) {
  const g=mesh.geometry,I=g.index.array,P=g.attributes.position.array,A=g.attributes.nqm.array;
  const next=new I.constructor(I.length);
  let n=0,end=I.length;
  for(let i=0;i<I.length;i+=3) {
    const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
    const span=Math.max(Math.abs(P[a]-P[b]),Math.abs(P[a+1]-P[b+1]),Math.abs(P[a+2]-P[b+2]),
      Math.abs(P[a]-P[c]),Math.abs(P[a+1]-P[c+1]),Math.abs(P[a+2]-P[c+2]));
    const small=span<1.64&&P[a+1]<32&&A[I[i]*2]<.8;
    const dst=small?(end-=3):n;
    if(!small)n+=3;
    next[dst]=I[i];next[dst+1]=I[i+1];next[dst+2]=I[i+2];
  }
  I.set(next);mesh.userData.coarseCount=n;
}
