// Two bolt-on pressure dials share the fittings on each removable day
// tank. Their lenses are discs, so a hit on the curved shell beside a
// gauge won't trip it. Both faces read the same tank and countdown.
const DIAL={r:.254,y:1.77,z:1.671,seconds:2.8,draw:.94};
function buildTankDial(){
  const g=new Geo(),mt=(x,y,z,r=0,h=1,w=1,d=1)=>M4.trs(M4.create(),x,y,z,0,0,r,w,h,d);
  const black=[.011,.017,.019],navy=[.026,.039,.051],steel=[.268,.269,.217],
    yellow=[.741,.339,.052],line=[.689,.63,.486],brown=[.176,.091,.046];
  const disk=(x,y,z,r,h,c,m=49,s=40)=>g.cyl(M4.trs(M4.create(),x,y,z,Math.PI*.5,0,0,2*r,h,2*r),c,0,m,s);
  const ring=(r,z,t,c)=>g.ring(M4.trs(M4.create(),0,0,z,Math.PI*.5,0,0,1,1,1),c,0,49,r,t,40,6);
  const bar=(x,y,z,w,h,d,a,c,e=0)=>g.box(mt(x,y,z,a,h,w,d),c,e,48);
  disk(0,0,-.024,.309,.039,navy);
  disk(0,0,-.008,.277,.017,black,48);
  ring(.303,-.01,.009,brown);
  ring(.292,-.004,.012,steel);
  ring(.249,.002,.007,black);
  // A mechanical scale with a guarded red sector and asymmetric stops.
  for(let i=0;i<=36;i++){
    const a=-2.34+4.68*i/36,r=i%4?.213:.201;
    const paint=i>=29?[.91,.05,.008]:i>=24?yellow:line;
    bar(r*Math.sin(a),r*Math.cos(a),.003,i%4?.0047:.009,i%4?.025:.051,.003,-a,paint,.28);
    if(i%4===0)disk(.153*Math.sin(a),.153*Math.cos(a),.003,.006,.004,paint,48,6);
  }
  for(const s of [-1,1]){
    disk(s*.176,-.158,.008,.014,.013,steel,49,10);
    bar(s*.176,-.158,.015,.021,.004,.003,.69*s,black);
    bar(.037*s,-.132,.005,.018,.097,.006,s*.765,yellow,.54);
  }
  bar(0,-.165,.006,.088,.017,.006,0,yellow,.54);
  bar(0,-.129,.007,.012,.032,.008,0,line,.57);
  disk(0,-.151,.007,.006,.008,line,48,7);
  disk(0,0,.023,.037,.043,steel,49,16);
  disk(0,0,.047,.017,.011,brown,49,10);
  bar(0,0,.055,.022,.004,.004,.72,black);
  MESH.tankDial=g.build();
}
buildTankDial();
function drawTankDial(t,d2,time){
  if(d2>67*67)return;
  const cook=t.fuse>0,ice=t.cooled>0;
  const k=cook?1-clamp(t.fuse/(t.cook?.life||TANK_COOK),0,1):0;
  const pulse=.5+.5*Math.sin(cook?time*31:time*2.1+t.z);
  const lamp=cook?[2.6+pulse*2.4,.037,.003]:ice?[.031,.76,1.7]:[.838+pulse*.38,.266+pulse*.081,.017];
  const arm=ice?-1.61:cook?1.31+k*.97+.024*Math.sin(time*38):.56+.13*Math.cos(t.x)+pulse*.03;
  for(const side of [1,-1]){
    const yaw=t.yaw+(side===1?0:Math.PI),s=side*t.dialX,c=side*t.dialZ;
    const pose=(x,z,rx,rz,w,h,d)=>M4.trs(poolM(),t.x+s*(DIAL.z+z)+c*x,DIAL.y,t.z+c*(DIAL.z+z)-s*x,rx,yaw,rz,w,h,d);
    drawItem(MESH.tankDial,pose(0,0,0,0,1,1,1),UNPAINTED);
    const r=.267;
    drawItem(MESH.ring,pose(0,.002,Math.PI/2,0,r,.229,r),[.471,.375,.233],lamp);
    const needle=pose(Math.sin(arm)*.071,.019,0,-arm,.013,.248,.011);
    needle[13]+=.071*Math.cos(arm);
    drawItem(MESH.box,needle,[.72,.538,.275],[.467,.116,.017]);
  }
}
// Fraction along a chord or a unit ray. Accept the outward face only.
function tankDialHit(t,x,y,z,dx,dy,dz,limit){
  if(!t.alive)return Infinity;
  const s=t.dialX,c=t.dialZ;
  const ox=x-t.x,oz=z-t.z,speed=dx*s+dz*c;
  if(Math.abs(speed)<1e-7)return Infinity;
  const hit=(-Math.sign(speed)*DIAL.z-ox*s-oz*c)/speed;
  if(hit<0||hit>limit)return Infinity;
  const u=(ox+dx*hit)*c-(oz+dz*hit)*s,v=y+dy*hit-DIAL.y;
  return u*u+v*v<=DIAL.r*DIAL.r?hit:Infinity;
}
function tripDial(t,a,x,y,z){
  if(!t.alive||t.fuse>0||t.cooled>0||a.power<DIAL.draw||!(a.type===AT.STD||a.type===AT.PIERCE))return;
  const side=Math.sign((x-t.x)*t.dialX+(z-t.z)*t.dialZ);
  tankIgnite(t,DIAL.seconds,{x,y,z,nx:t.dialX*side,nz:t.dialZ*side,life:DIAL.seconds});
  countShot(a);
  zNoise(x,z,21);
}
function dialHint(ctx,W,H){
  const p=PLAYER;
  let target=null,range=31,danger=null,watch=null;
  for(const t of WORLD.tanks){
    if(!t.alive||t.fuse<=0)continue;
    const d2=(p.x-t.x)**2+(p.z-t.z)**2;
    if(d2<=TANK_BLAST_R**2){
      if(!danger||t.fuse<danger.fuse)danger=t;
    }else if(t.cook?.life&&d2<=32**2&&(!watch||t.fuse<watch.fuse))watch=t;
  }
  // A nearby blast always wins over a faster countdown outside its radius.
  danger=danger||watch;
  if(!danger&&BOW.state!=='drawing')return;
  if(!danger)for(const t of WORLD.tanks){
    const u=t.x-p.x,w=t.z-p.z;
    if(!t.alive||u*u+w*w>33*33)continue;
    const y=p.y+p.eyeH-(p.sink||0);
    const pitch=p.pitch+p.swayY,yaw=p.yaw+p.swayX;
    const xdir=-Math.sin(yaw)*Math.cos(pitch),zdir=-Math.cos(yaw)*Math.cos(pitch),ydir=Math.sin(pitch);
    const h=tankDialHit(t,p.x,y,p.z,xdir,ydir,zdir,range);
    if(h>=range||rayWorld(p.x,y,p.z,xdir,ydir,zdir,h-.017)!==null)continue;
    range=h;target=t;
  }
  if(!danger&&!target)return;
  const t=danger||target,can=BOW.type===AT.STD||BOW.type===AT.PIERCE;
  const clear=TANK_BLAST_R-Math.hypot(t.x-p.x,t.z-p.z);
  const urgent=clear>0;
  const warn=urgent?'MOVE '+(Math.ceil(clear*10)/10).toFixed(1)+' m TO CLEAR':t.cook?'GAUGE   /   CRYO TO STOP':'TANK BLAST';
  const label=danger?warn+'    '+(Math.ceil(t.fuse*10)/10).toFixed(1)+' s':
    BOW.type===AT.BLAST?'BLAST   /   CLEAR 9 m':
    t.cooled>0?'COOLING   '+t.cooled.toFixed(1)+' s':
    !can?'GAUGE   /   STANDARD OR PIERCER':
    (BOW.draw>=DIAL.draw?'TRIP GAUGE':'FULL DRAW')+'   /   2.8 s   /   9 m';
  ctx.save();
  ctx.font='600 11px "IBM Plex Mono", monospace';
  const w=ctx.measureText(label).width+18,y=H*.5+69;
  ctx.fillStyle='#071319e0';ctx.fillRect((W-w)/2,y-11,w,22);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=danger&&urgent?'#ff8476':t.cooled?'#94eaff':'#ffcd78';
  ctx.fillText(label,W/2,y);
  if(danger)ctx.fillRect((W-w)/2,y+10,w*t.fuse/(t.cook?.life||TANK_COOK),2);
  ctx.restore();
  return true;
}

// Torn double wall, bent maintenance ladder and severed pipes. The
// original footing is permanent. Only the exposed skin and debris change.
function buildTankWreck(){
  let g=new Geo();
  const M=(x,y,z,a=0,b=0,c=0,w=1,h=1,d=1)=>M4.trs(M4.create(),x,y,z,a,b,c,w,h,d);
  const rand=mulberry(9003),ash=[.039,.035,.036],edge=[.219,.174,.134],
    blue=[.054,.097,.096],rust=[.123,.068,.034],paint=[.29,.271,.226],iron=[.062,.056,.055];
  const tint=(c,k)=>c.map(x=>x*k);
  const strip=(a,b,c,d,col,back=false)=>{
    const u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const l=Math.hypot(...n)||1;
    g.quad(null,a,b,c,d,n.map(x=>x/l),col,0,49);
    if(back)g.quad(null,d,c,b,a,n.map(x=>-x/l),ash,0,49);
  };
  const wire=(p,r,c)=>g.tube(p,p.map(()=>r),c,0,49,7);
  const n=81,form=[];
  for(let i=0;i<n;i++){
    const a=i*TAU/n,s=Math.sin(a),c=Math.cos(a),u=.5+.5*Math.cos(9*a+.7);
    const top=1.37+.394*u+.56*rand()**2;
    const flare=.126*u+.174*rand(),w=.104*(rand()-.5);
    const point=(r,y,k=0)=>[s*r+c*k,y,c*r-s*k];
    form.push([point(1.533,.288),point(1.548,.524+.036*s),point(1.517,.863+.045*Math.sin(3*a)),
      point(1.491+w,1.192+.17*u),point(1.462+w+flare*.55,1.29+(top-1.29)*.67,w),
      point(1.455+flare,top,w*1.37),point(1.438+flare,top-.012,w*1.34),
      point(1.421,1.384),point(1.389,1.163)]);
  }
  for(let i=0;i<n;i++){
    const l=form[i],r=form[(i+1)%n],m=.74+.32*rand()+.12*Math.sin(i*.49);
    for(const [j,c] of [rust,blue,paint,iron,ash,edge,iron,ash].entries()){
      const k=.32+.68*(.5+.5*Math.sin(i*.418+j*1.7));
      strip(l[j],r[j],r[j+1],l[j+1],tint(c,m*(j===2?k:.91)),j===4);
    }
    if(i%9===1)wire([l[3],l[4],l[5]],.014,rust);
  }
  const hoops=form.map((pts,i)=>pts[2].map((v,k)=>k===1?v+.11+.043*Math.sin(i*.36):v*1.013));
  wire([...hoops,hoops[0]],.032,iron);
  for(const side of [1,-1]){
    wire([[-1.59,.33,side*.255],[-1.59,.78,side*.255],[-1.629,1.23,side*.26],[-1.629,1.34,side*.294],
      [-1.744,1.43+side*.17,side*.4],[-1.784,1.26+side*.19,side*.48]],.038,side<0?iron:rust);
    wire([[1.58,.25,side*.112],[1.58,.76,side*.112],[1.58,.94,side*.112],[1.638,1.14,side*.14],
      [1.67,1.49+.08*side,side*.229]],.061,iron);
  }
  for(let i=0;i<3;i++)wire([[-1.594-i*.014,.55+i*.302,-.264],[-1.618-i*.014,.541+i*.307,.261]],.024,edge);
  // Scorched top doubles as the physical seat of the flame column.
  g.cyl(M(0,1.556,0,0,0,0,2.886,.081,2.886),ash,0,48,36);
  for(let i=0;i<9;i++){
    const a=i*2.41;
    g.box(M(Math.sin(a)*.89,1.598,Math.cos(a)*.89,rand()*.22,a,rand()*.13,.496,.055,.839),i%3?iron:ash,0,49);
  }
  MESH.tankWreck=g.build();
  g=new Geo();
  // Pressed, curved shards. Both skins remain visible while tumbling.
  const shape=[[-.224,.003,.081],[-.196,.027,-.126],[-.018,.081,-.167],[.196,.011,-.118],[.25,.003,.12],[.043,.042,.091]];
  strip(shape[0],shape[1],shape[2],shape[5],paint,true);
  strip(shape[5],shape[2],shape[3],shape[4],rust,true);
  wire([shape[0],shape[5],shape[4]],.013,iron);
  MESH.tankScrap=g.build();
}
buildTankWreck();
function retireTankSkin(t){
  for(let i=PROJ.length-1;i>=0;i--){
    const a=PROJ[i];
    if(a.tank!==t.dial)continue;
    if(a.tok)a.tok.proj=null;
    PROJ.splice(i,1);
  }
  const m=CONTACTS.marks;
  for(let i=m.length-1;i>=0;i--)if(m[i].dial===t.dial)m.splice(i,1);
}
function throwTankScrap(t){
  const rnd=mulberry(38714+t.dial*73),pieces=t.scrap=[];
  for(let i=0;i<8;i++){
    const yaw=i*TAU/8+t.yaw+rnd()*.53;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const start=1.89,x=t.x+start*s,z=t.z+start*c;
    const r=1.28+rnd()*2.29;
    const side=rnd()>.5?1:-1;
    if(rayWorld(x,.36,z,s,0,c,r+.42)!==null||rayWorld(x,1.79,z,s,0,c,r+.42)!==null)continue;
    const floor=groundAt(x+r*s,z+r*c,.16,.264);
    const hit=contactSurface(x+r*s,floor+.04,z+r*c,verticalRay,.113);
    if(floor>.189||hit&&hit.ny<.97)continue;
    const y=(hit?.y??Math.max(.022,floor))+.016;
    const height=1.28+rnd()*1.51,up=1.39+1.27*rnd();
    const landing=(up+Math.sqrt(up*up+19.62*(height-y)))/9.81;
    pieces.push({s,c,x,z,y,r,yaw,up,height,landing,side,spin:side*TAU*(rnd()>.5?1:2)});
  }
}
function drawTankRuin(t){
  const yaw=t.yaw;
  drawItem(MESH.tankWreck,M4.trs(poolM(),t.x,0,t.z,0,yaw,0,1,1,1),UNPAINTED);
  const time=TANK_BURN-t.burnT;
  if(time>2&&(t.x-PLAYER.x)**2+(t.z-PLAYER.z)**2>58**2)return;
  if(t.scrap)for(const p of t.scrap){
    const v=clamp(time/p.landing,0,1),u=clamp((time-p.landing)/.278,0,1);
    const r=p.r*(.904*v+.096*(2*u-u*u));
    const y=v<1?p.height+p.up*time-4.905*time*time:p.y+.343*u*(1-u);
    const a=p.side*(1-v)*1.52-.29*Math.sin(u*Math.PI);
    drawItem(MESH.tankScrap,M4.trs(poolM(),p.x+p.s*r,y,p.z+p.c*r,a,p.yaw+p.spin*v,p.spin*(1-v),1,1,1),UNPAINTED);
  }
}
