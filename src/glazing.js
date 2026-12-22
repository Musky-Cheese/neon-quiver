// Safety bays use a separate section of the shopfront so an opening never
// removes the transom, posts, doors, shelf cases or the adjoining display.
const GLASS_BAYS=[];
function safetyBay(L,room,side){
  if(!room||WORLD.labGround)return null;
  const t=room.type,w=room.w*.5;
  // There must be room to step through on both sides. Exclude display
  // cabinets, vending machines, booths and the two boarded market corners.
  if(!(['ramen','clinic','cyberdoc','hardware'].includes(t)||
    (side===1&&['pawn','herbal'].includes(t))||
    (side===-1&&['volt','diner'].includes(t))))return null;
  if(t==='herbal'&&room.x>135)return null;
  const start=1.457,end=Math.min(3.822,w-.92);
  if(end-start<1.76)return null;
  const {Sl,glass}=L,mid=side*(start+end)*.5;
  const c=Math.cos(room.yaw),s=Math.sin(room.yaw);
  const [x,z]=L.wp(mid,.06),id=GLASS_BAYS.length+1;
  const h=2.658,base=.17,color=SHOP_DEFS[t].glow;
  Sl(side*1.3,side*start,0,.12,0,3.2);
  Sl(side*end,side*w,0,.12,0,3.2);
  Sl(side*start,side*end,0,.12,h,3.2);
  Sl(side*start,side*end,0,.12,0,h);
  const box=WORLD.boxes.at(-1);
  box.pane=id;box.surface='glass';
  glass(side*(end+w)*.5,.06,1.65,w-end,.03,3.1,color);
  glass(mid,.06,(h+3.2)*.5,end-start,.03,3.2-h,color);
  glass(mid,.06,(h+base)*.5,end-start,.024,h-base,color);
  const pane=WORLD.glass.at(-1);
  pane.pane=id;
  const bay={id,side,start,end,mid,x,z,c,s,base,h,box,pane,type:t,
    width:end-start,broken:false,cracked:false,cells:[],marks:[]};
  GLASS_BAYS.push(bay);
  room.bays??={};room.bays[side]=id;
  return bay;
}

function fitSafetyBay(shell,p,b,brass,fascia,material,half){
  const {side:u,mid:a,base:y,width:w,start,end}=b,C=FERRIC;
  const fixed=half-end,centre=u*(half+end)*.5;
  shell.box(centre,.257,.037,fixed,.274,.143,fascia,material);
  shell.box(centre,.399,.027,fixed,.042,.163,brass,4);
  for(const x of [start-.031,end+.026]){
    shell.box(u*x,1.442,.038,.07,2.552,.152,fascia,material);
    p.box(u*x,1.439,-.043,.044,2.393,.015,brass,4);
    for(const h of [.244,.764,2.509])p.post(u*x,h,-.055,.009,.012,C.grey,4,6,Math.PI/2);
  }
  // Back-to-back gasket and counterflashing. A low enough sill to step over.
  shell.box(a,y-.02,.058,w,.039,.201,C.hull,4);
  p.box(a,y-.012,-.04,w,.021,.036,C.zinc,4);
  for(const v of [-1,1]){
    p.box(a,y+.002,.06+.026*v,w,.018,.019,C.rubber,15);
    for(const x of [start+.044,end-.044])p.post(u*x,y+.001,.06+.066*v,.01,.009,C.grey,4,6);
  }
  for(const h of [1.034,1.097])p.box(centre,h,.039,fixed-.074,h<1.05?.032:.012,.007,brass,0);
}

// Each bay lives in its existing glass draw. Intact and fractured indices
// share one allocation. Switching them also updates the contact ray tests.
function glassEdges(g,b){
  const {base,h,width,x,z,c,s}=b,r=mulberry(20071+b.id*7291),a=width*.5;
  const A=[.203,.439,.48],B=[.448,.663,.682];
  const co=(u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v];
  function facet(p,q,t,col,tip){
    const i=g.n,ax=q[0]-p[0],ay=q[1]-p[1],az=q[2]-p[2];
    const bx=t[0]-p[0],by=t[1]-p[1],bz=t[2]-p[2];
    const normal=norm3([ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx]);
    for(const v of [p,q,t])g._vert(null,...v,...normal,col,0,tip?3:2);
    for(const v of [p,t,q])g._vert(null,...v,-normal[0],-normal[1],-normal[2],col,0,tip?3:2);
    g.i.push(i,i+1,i+2,i+3,i+4,i+5);
  }
  for(let edge=0;edge<4;edge++){
    const along=edge<2,v=edge%2?1:-1;
    const end=along?a:h,off=(u,depth,d)=>along?co(u,(v===1?h:base)-depth*v,d):co((a-depth)*v,u,d);
    let pos=along?-a:base;
    while(pos<end-.017){
      const last=Math.min(pos+.043+.187*r(),end);
      const t=pos+(.13+.78*r())*(last-pos),size=(.009+.125*r()**3)*(edge===1?1.518:edge===0?.444:.839);
      const i=off(pos,-.003,.003),j=off(last,-.003,.003),k=off(t,size,(r()-.5)*.042);
      facet(i,j,k,A,false);
      // Follow the fracture with a narrow polished edge.
      const inset=off(last+(pos-last)*.067,-.003,-.006);
      facet(k,j,inset,B,true);
      pos=last+r()*.038;
    }
  }
  for(let i=0;i<41;i++){
    const u=(r()-.5)*(width-.123),d=(r()-.5)*.081,l=.011+.056*r();
    facet(co(u,base+.009,d),co(u+l,base+.005,d+.004),co(u+.009,base+.018+r()*.024,d+.018),i%4?A:B,i%3===0);
  }
}
function glassIndices(g,b){
  const begin=g.i.length;
  g.box(b.pane.m,b.pane.c,0,1);
  const middle=g.i.length;
  glassEdges(g,b);
  const end=g.i.length;
  b.range={begin,middle,end,broken:g.i.slice(middle,end),whole:g.i.slice(begin,middle)};
}
function syncGlass(b,upload=true){
  const range=b.range;
  if(!range)return;
  const {begin,middle,end,index}=range,a=index.array;
  a.fill(a[begin],begin,end);
  if(b.broken)a.set(range.broken,middle);
  else a.set(range.whole,begin);
  if(upload){
    index.addUpdateRange(begin,end-begin);
    index.needsUpdate=true;
  }
}

// Precompute the walkable centres intersecting each sill. The original
// spawn list stays fixed. The new passage only changes local routing.
function prepareGlassBays(){
  const c=NAV.cell;
  for(const b of GLASS_BAYS){
    b.cells.length=0;
    const home=navIdx(b.x,b.z);
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const k=home+i+j*NAV.w;
      if(!NAV.block[k])continue;
      const [x,z]=navCenter(k,[]),u=(x-b.x)*b.c-(z-b.z)*b.s,v=(z-b.z)*b.c+(x-b.x)*b.s;
      if(Math.abs(u)>b.width/2-.35||Math.abs(v)>c*.5+.411)continue;
      const r=.36,[boxes,circles]=worldCandidates(x-r,x+r,z-r,z+r);
      if(boxes.some(q=>q!==b.box&&q.y0<2.24&&q.y1>.38&&x>q.x0-r&&x<q.x1+r&&z>q.z0-r&&z<q.z1+r))continue;
      if(circles.some(q=>q.h>.38&&(q.x-x)**2+(q.z-z)**2<(q.r+r)**2))continue;
      if(WORLD.navBlocks.some(q=>x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1))continue;
      b.cells.push({k,free:NAV.free[k],x,z});
    }
  }
}
function setBayOpen(b,open){
  b.broken=b.pane.broken=open;
  b.box.y1=open?b.base:b.h;
  b.box.surface=open?'metal':'glass';
  b.cracked=false;
  if(b.marks.length){
    for(const m of b.marks){
      const i=CONTACTS.marks.indexOf(m);
      if(i>=0)CONTACTS.marks.splice(i,1);
    }
    b.marks.length=0;
  }
  syncGlass(b);
  for(const {k,free} of b.cells){
    NAV.block[k]=open?0:1;
    NAV.free[k]=open?k:free;
  }
  // Invalidate the shared flood and staggered line-of-sight results.
  NAV.t=0;NAV.lastS=-1;
  if(open)for(const z of ZOMBIES)if((b.x-z.x)**2+(b.z-z.z)**2<16**2)z.losT=0;
}
function resetGlassBays(){
  for(const b of GLASS_BAYS){
    if(b.broken)setBayOpen(b,false);
    b.cracked=false;b.marks.length=0;
  }
  glassCue=0;
}
function mapGlassBays(hx,s){
  for(const b of GLASS_BAYS)if(b.broken&&Math.abs(PLAYER.x-b.x)<79&&Math.abs(PLAYER.z-b.z)<79){
    hx.fillStyle='rgb(46,54,66)';
    const w=NAV.cell*s;
    for(const p of b.cells)hx.fillRect((p.x-PLAYER.x)*s-w/2,(p.z-PLAYER.z)*s-w/2,w,w);
    hx.fillStyle='#a8dfd1';
    hx.fillRect((b.x-PLAYER.x)*s-1,(b.z-PLAYER.z)*s-1,2,2);
  }
}

// The shaft loses its energy on the glass. Its existing token follows
// the falling arrow and becomes collectible only after it settles.
function glanceAtBay(b,a,x,y,z){
  const dx=(x-b.x)*b.c-(z-b.z)*b.s,side=Math.sign(a.dir[0]*b.s+a.dir[2]*b.c)||1;
  const sign=(b.broken?1:-1)*side;
  const v=sign*(b.broken?.91:.727);
  const u=clamp(dx,-b.width/2+.293,b.width/2-.293);
  const dir=u>=0?1:-1;
  const tx=b.x+u*b.c+v*b.s,tz=b.z-u*b.s+v*b.c;
  const floor=bayFloor(tx,tz);
  fallFromFixture(a,x,y,z,tx,tz,floor,b.c,b.s,dir);
  a.drop.bay=b;
}
function fallFromFixture(a,x,y,z,tx,tz,floor,c,s,dir){
  a.drop={x,y,z,tx,tz,floor,c,s,axis:a.dir.slice(),dir,done:false,flight:Math.sqrt(2*Math.max(.031,y-floor)/9.81)};
}
function bayFloor(x,z){
  let floor=Math.max(.02,groundAt(x,z,.035,.042));
  const surface=contactSurface(x,.117,z,verticalRay,.16);
  if(surface?.ny>.91)floor=Math.max(surface.y,floor);
  return floor+.023;
}
function updateFallingShaft(a){
  const q=a.drop,t=a.stuckT;
  if(q.done)return;
  const u=clamp(t/q.flight,0,1),s=smooth(u),move=1-(1-u)**2;
  const rebound=clamp((t-q.flight)/.196,0,1);
  a.x=lerp(q.x,q.tx,move);a.z=lerp(q.z,q.tz,move);
  a.y=lerp(q.y,q.floor,u*u)+.187*rebound*(1-rebound);
  const tilt=-.39*Math.sin(Math.PI*u)-.036*Math.sin(rebound*TAU);
  const dx=lerp(q.axis[0],q.c*q.dir,s),dz=lerp(q.axis[2],-q.s*q.dir,s);
  const dy=lerp(q.axis[1],tilt,s),inv=1/Math.max(.0001,Math.hypot(dx,dy,dz));
  a.dir[0]=dx*inv;a.dir[1]=dy*inv;a.dir[2]=dz*inv;
  if(u===1&&!q.bounced){
    if((PLAYER.x-a.x)**2+(PLAYER.z-a.z)**2<196)AUD.spent(PLAYER.at(a.x,a.z,a.y));
    q.bounced=true;
  }
  q.done=rebound===1;
}

// A penetrating shaft opens a pane before its carried effect resolves.
// A nearby air burst instead spends its pressure on that pane, leaving
// cover for this hit and an open route for the next. Determine all
// exposed panes before changing collision or navigation.
function pressureGlass(x,y,z,R){
  const reach=R*.88;
  let visible;
  for(const b of GLASS_BAYS){
    if(b.broken||Math.abs(x-b.x)>R+2||Math.abs(z-b.z)>R+2)continue;
    const d=(x-b.x)*b.s+(z-b.z)*b.c;
    const u=clamp((x-b.x)*b.c-(z-b.z)*b.s,-b.width*.39,b.width*.39);
    const px=b.x+b.c*u,py=clamp(y,b.base+.22,b.h-.16),pz=b.z-b.s*u;
    if((x-px)**2+(y-py)**2+(z-pz)**2>reach**2)continue;
    const side=Math.sign(d)||1;
    if(!pressureLine(x,y,z,px+side*b.s*.08,py,pz+side*b.c*.08))continue;
    (visible??=[]).push([b,px,py,pz,-side]);
  }
  if(visible)for(const args of visible)shatterBay(...args);
}
function shatterBay(b,x,y,z,v){
  setBayOpen(b,true);
  const n=Math.floor(fxBudget()*((PLAYER.x-x)**2+(PLAYER.z-z)**2<24**2?82:39));
  for(let i=0;i<n;i++){
    const k=fxRange(-.472,.472)*b.width,py=fxRange(.28,2.643);
    const px=b.x+k*b.c,pz=b.z-k*b.s;
    const w=fxRange(-1.617,2.756)*v,side=fxRange(-1.17,1.17);
    const tint=fxRange(.18,.877);
    const chip=emit(px,py,pz,w*b.s+side*b.c,fxRange(-2.39,.71),w*b.c-side*b.s,
      fxRange(.514,1.054),[.479*tint,.732*tint,.862*tint],fxRange(.028,.167),9.81,.614,0,.71);
    chip.mode=FX_GLASS;chip.seed=fxRand()*TAU;
    chip.floor=w>=0?.077:.043;
    if(i%9===0)fxBeam(px,py,pz,k*.016,-.048,w*.036,.014,.14,[.73,1.34,1.67],.53);
  }
  AUD.breakPane(PLAYER.at(x,z,y));
  if(GAME.playT>=glassCue&&Math.hypot(x-PLAYER.x,z-PLAYER.z)<16){
    GAME.toast('GLASS DOWN  ·  INFECTED CAN FOLLOW','#ffd597');glassCue=GAME.playT+5.5;
  }
}

// A glancing hit leaves a visible star. A charged shot or a second hit
// takes the whole panel out. The crash carries farther than the release.
// Piercers keep flying. A standard shaft pays for the new route and rests
// on the opposite side, where it can be retrieved once.
let glassCue=0;
function strikeBay(b,a,x,y,z){
  const broken=b.cracked||a.power>=.86||a.type===AT.BLAST||a.type===AT.PIERCE;
  const v=Math.sign(a.dir[0]*b.s+a.dir[2]*b.c)||1;
  if(!broken){
    b.cracked=true;
    const u=(x-b.x)*b.c-(z-b.z)*b.s;
    const r=Math.max(.141,Math.min(.854,b.width-2*Math.abs(u),2*(y-b.base),2*(b.h-y)));
    const centre=clamp(u,-(b.width-r)/2,(b.width-r)/2);
    const cy=clamp(y,b.base+r/2,b.h-r/2);
    for(const side of [-1,1]){
      const m={x:b.x+centre*b.c+.012*b.s*side,y:cy,z:b.z-centre*b.s+.012*b.c*side,
        nx:b.s*side,ny:0,nz:b.c*side};
      imprint(m,r,r,.423*b.id,6,side,3.87,1,7200);
      b.marks.push(CONTACTS.marks.at(-1));
    }
    if(GAME.playT>=glassCue){
      GAME.toast('GLASS CRACKED  ·  ONE MORE HIT','#ffd597');glassCue=GAME.playT+1.6;
    }
  }else{
    shatterBay(b,x,y,z,v);
  }
  if(broken)fxSurfaceHit(x,y,z,a.dir,'glass');
  else{
    // Lamination catches most fragments until the second strike.
    for(let i=0;i<5*fxBudget();i++){
      const d=fxRange(.14,.73),r=fxRange(-.97,.97);
      const p=fxChip(x,y,z,b.c*r-b.s*d*v,fxRange(-.5,1.05),-b.s*r-b.c*d*v,
        FX_CHIPS.glass,fxRange(.014,.047),fxRange(.13,.43));
      p.mode=FX_GLASS;p.a=.68;
    }
    AUD.thunk(PLAYER.at(x,z,y),'glass');
  }
  zNoise(x,z,broken?27:14);
  if(a.type===AT.PIERCE){
    fxPierce(x,y,z,a.dir,true);
    // Shattering has already removed this pane from the next sweep.
    a.x=x;a.y=y;a.z=z;
    return;
  }
  if(a.type===0){
    a.x=x;a.y=y;a.z=z;a.stuck=true;a.stuckT=0;
    glanceAtBay(b,a,x,y,z);
    return;
  }
  if(a.type===AT.BLAST)blastAt(x,y,z);
  if(a.type===AT.FROST)cryoAt(x,y,z,null);
  if(a.type===AT.SHOCK)shockAt(x,y,z,null,arrowDamage(a,ARROWS[a.type]));
  if(a.type===AT.TRACER)tracerAt(x,z,null);
  return true;
}
function drawGlassHint(ctx,W,H){
  if(BOW.state!=='drawing')return;
  const p=PLAYER;
  for(const b of GLASS_BAYS){
    const x=b.x-p.x,z=b.z-p.z;
    if(b.broken||x*x+z*z>15**2)continue;
    const v=x*b.s+z*b.c;
    const yaw=p.yaw+p.swayX,pitch=p.pitch+p.swayY;
    const rx=-Math.sin(yaw)*Math.cos(pitch),rz=-Math.cos(yaw)*Math.cos(pitch),ry=Math.sin(pitch);
    const dot=rx*b.s+rz*b.c;
    if(Math.abs(dot)<.126)continue;
    const t=v/dot;
    const y=p.y+p.eyeH-(p.sink||0);
    if(t<1||t>15||Math.abs((rx*t-x)*b.c-(rz*t-z)*b.s)>(b.width-.04)*.5||
       y+t*ry<b.base||y+t*ry>b.h)continue;
    if(rayWorld(p.x,y,p.z,rx,ry,rz,t-.115/Math.abs(dot))!==null)continue;
    const through=BOW.type===AT.PIERCE;
    const msg=through?'PIERCER  /  THROUGH GLASS':b.cracked||BOW.type===AT.BLAST||BOW.draw>=.86?
      'BREAK GLASS  /  LOUD':'FULL DRAW  /  BREAK GLASS';
    ctx.save();
    ctx.font='600 11px "IBM Plex Mono", monospace';
    ctx.textAlign='center';ctx.textBaseline='middle';
    const width=ctx.measureText(msg).width+18,cy=H*.5+69;
    ctx.fillStyle='#071319d6';ctx.fillRect((W-width)/2,cy-11,width,22);
    ctx.fillStyle='#ffe1a8';ctx.fillText(msg,W/2,cy);
    ctx.restore();
    return true;
  }
}
