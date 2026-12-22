// Fixed, walkable detail. Geometry is authored in local metre coordinates
// and gathered into cells with material-compatible geometry. No decoration
// registers a collision shape, navigation link, interactable or random roll.
const STREET_DETAIL={batches:new Map(),plots:[],homes:[],coaches:[],curtains:[],desks:[],beds:[],medLamps:[],meshes:[],prints:new Map(),triangles:0};
const FERRIC={
  black:[.016,.019,.021],hull:[.058,.068,.077],dark:[.044,.04,.037],
  grey:[.135,.143,.141],tin:[.345,.336,.303],zinc:[.29,.313,.337],
  chalk:[.613,.58,.493],paper:[.765,.739,.642],gold:[.594,.345,.064],
  amber:[.689,.227,.035],copper:[.34,.159,.072],oxide:[.234,.079,.032],
  red:[.391,.034,.017],rubber:[.027,.025,.022],cloth:[.182,.19,.123],
  cyan:[.057,.542,.701],sage:[.137,.186,.146],green:[.059,.119,.086],navy:[.027,.064,.087]
};
function streetCell(x,z,kind){
  // Each cell has a cheap silhouette and a detail group for close range.
  const key=kind+':'+Math.round(x/29)+':'+Math.round(z/29);
  const book=STREET_DETAIL.batches;
  if(!book.has(key)){
    const g=new Geo();g.kind=kind;
    book.set(key,{kind,g});
  }
  return book.get(key).g;
}
class Site {
  constructor(x,y,z,yaw=0,kind='close',g=null,root=null){
    this.g=g||streetCell(x,z,kind);
    this.root=root||M4.trs(M4.create(),x,y,z,0,yaw,0,1,1,1);
    this.tmp=M4.create();this.local=M4.create();
  }
  at(x,y,z,yaw=0,rx=0,rz=0){
    return new Site(0,0,0,0,'',this.g,this.matrix(x,y,z,1,1,1,yaw,rx,rz).slice());
  }
  pt(x,y,z){return M4.pt(this.root,x,y,z,[])}
  matrix(x,y,z,w=1,h=1,d=1,yaw=0,rx=0,rz=0){
    return M4.mul(this.tmp,this.root,M4.trs(this.local,x,y,z,rx,yaw,rz,w,h,d));
  }
  box(x,y,z,w,h,d,col,mat=0,yaw=0,rx=0,rz=0,glow=0){
    this.g.box(this.matrix(x,y,z,w,h,d,yaw,rx,rz),col,glow,mat);
  }
  round(x,y,z,w,h,d,r,col,mat=0,yaw=0,rx=0,rz=0){
    this.g.rbox(this.matrix(x,y,z,1,1,1,yaw,rx,rz),w,h,d,r,col,0,mat,1);
  }
  post(x,y,z,r,h,col,mat=4,n=10,rx=0,rz=0,glow=0){
    this.g.cyl(this.matrix(x,y,z,r*2,h,r*2,0,rx,rz),col,glow,mat,n);
  }
  lathe(x,y,z,profile,col,mat=4,n=12,rx=0,rz=0,cap=true){
    this.g.lathe(this.matrix(x,y,z,1,1,1,0,rx,rz),profile,col,0,mat,n,cap,cap);
  }
  ring(x,y,z,r,b,col,mat=4,n=16,rx=0,rz=0,e=0){
    this.g.ring(this.matrix(x,y,z,1,1,1,0,rx,rz),col,e,mat,r,b,n,4);
  }
  beam(a,b,w,d,col,mat=4,e=0){
    this.g.box(M4.align(this.tmp,...this.pt(...a),...this.pt(...b),w,d,this.root[8],this.root[9],this.root[10]),col,e,mat);
  }
  wire(points,r,col,mat=4,n=6,e=0){
    this.g.tube(points.map(p=>this.pt(...p)),points.map(()=>r),col,e,mat,n);
  }
  sag(a,b,dip,r,col,mat=4,n=10,wind=0){
    const pts=[];
    for(let i=0;i<=n;i++){
      const t=i/n,k=t*(1-t)*4;
      pts.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)-dip*k,lerp(a[2],b[2],t)+wind*k]);
    }
    this.wire(pts,r,col,mat,5);
  }
  quad(a,b,c,d,col,m=0,e=0,both=false){
    const v=b.map((x,i)=>x-a[i]),w=d.map((x,i)=>x-a[i]);
    const n=norm3([v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]]);
    this.g.quad(this.root,a,b,c,d,n,col,e,m);
    if(both)this.g.quad(this.root,d,c,b,a,n.map(u=>-u),col,e,m);
  }
  // Roof masks cover open-sided structures without turning a street into
  // an interior for navigation, sound or exposure. Only axis-aligned sites.
  cover(x,y,z,w,d){
    const a=this.pt(x-w/2,y,z-d/2),b=this.pt(x+w/2,y,z+d/2);
    STREET_DETAIL.roofs.push({x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),
      z0:Math.min(a[2],b[2]),z1:Math.max(a[2],b[2]),y1:a[1]});
  }
  light(x,y,z,r,c,room,daylight){
    WORLD.lights.push({p:this.pt(x,y,z),r,c,room,daylight,shop:true});
  }
  label(x,y,z,w,h,key,draw,brightness=.62,yaw=0,rx=0,rz=0){
    const cache=STREET_DETAIL.prints;
    if(!cache.has(key)){
      const cv=document.createElement('canvas');cv.width=512;cv.height=512;
      const ctx=cv.getContext('2d');
      draw(ctx);
      cache.set(key,canvasTex(cv));
    }
    const {kind}=this.g;
    const range=kind==='counter'?18:kind==='close'?22:41;
    WORLD.signs.push({tex:cache.get(key),print:true,
      m:this.matrix(x,y,z,w,h,1,yaw,rx,rz).slice(),
      col:[brightness,brightness,brightness],mode:-1,seed:.63,add:false,range});
  }
}
function weatherRoofs(){return STREET_DETAIL.roofs||WORLD.indoor}
function buildStreetDetail(){
  STREET_DETAIL.roofs=WORLD.roofs=WORLD.indoor.slice();
  for(const b of WORLD.boxes)if(b.overhead&&b.walkable)STREET_DETAIL.roofs.push(b);
  civicDetail();
  plazaBelongings();
  dressRetail();
  residentialDetail();
  forecourtDetail();
  publicTransitDetail();
  detailNexus();
  growTerrain();
  const d=STREET_DETAIL;
  for(const [key,{g,kind}] of d.batches){
    if(!g.n)continue;
    const geo=weldGeometry(g.build());
    geo.computeBoundingBox();geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,MAT.static);
    m.name='street-detail-'+key;m.matrixAutoUpdate=false;
    m.castShadow=kind==='structure';m.receiveShadow=true;m.nqView=m.material;
    m.userData.streamRadius=kind==='structure'?81:kind==='flora'?43:kind==='counter'?28:34;
    m.userData.density=kind;
    scene.add(m);WORLD_MESHES.push(m);d.meshes.push(m);
    d.triangles+=geo.index.count/3;
  }
  d.batches.clear();
}
function detailRange(mesh,base){
  const tier=mesh.userData.density;
  if(!tier)return base;
  const q=SETTINGS.quality;
  if(tier==='structure')return q===3?114:q===1?55:83;
  return base*(q===3?1.72:q===1?.68:1.06);
}
