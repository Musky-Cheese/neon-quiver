// The coarse shared street field gets the pack to the right block.
// Near a counter, car or hedge, guide one body to the next clear bend.
// Keep one scratch grid. No persistent mesh or per-frame path arrays.
const DETOUR={CORNER:1,FIELD:2,OVER:3};
const BEND={steps:new Int16Array(4096),q:new Uint16Array(4096),cross:[]};

// Clip entire rows against the lake. Testing the polygon once per
// sample used to cost more than all nearby bodies' steering combined.
function cutShore(steps,x0,z0,W,H,step) {
  const line=SAKURA_DEEP, xs=BEND.cross;
  for(let j=0;j<H;j++){
    const z=z0+step*j;
    if(z<=227)continue;
    xs.length=0;
    for(let i=0,k=line.length-1;i<line.length;k=i++){
      const a=line[i],b=line[k];
      if((a[1]>z)===(b[1]>z))continue;
      const x=(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0];
      let n=xs.length;
      while(n>0&&xs[n-1]>x){xs[n]=xs[n-1];n--}
      xs[n]=x;
    }
    for(let i=1;i<xs.length;i+=2){
      const lo=Math.max(0,Math.ceil((xs[i-1]-x0)/step));
      const hi=Math.min(W,Math.ceil((xs[i]-x0)/step));
      if(hi>lo)steps.fill(-2,j*W+lo,j*W+hi);
    }
  }
}

function bendSample(steps,x0,z0,W,H,step,x,z,y,r,maxDist) {
  const u=Math.round((x-x0)/step),v=Math.round((z-z0)/step);
  let best=-1,d2=maxDist;
  // Search one small ring at a time. A free nearest cell is common.
  for(let ring=0;((ring-.5)*step)**2<d2;ring++){
    for(let j=Math.max(0,v-ring);j<=Math.min(v+ring,H-1);j++){
      for(let i=Math.max(0,u-ring);i<=Math.min(u+ring,W-1);i++){
        const k=j*W+i;
        if(steps[k]===-2||Math.max(Math.abs(i-u),Math.abs(j-v))<ring)continue;
        const px=x0+step*i,pz=z0+step*j;
        const d=(px-x)**2+(pz-z)**2;
        if((d<d2||(d===d2&&k<best))&&walkLane(x,z,y,px,pz,r)){best=k;d2=d}
      }
    }
  }
  return best;
}

function shortTurn(z,a,tx,tz) {
  const step=.425, r=.32*z.scale, pad=4.15, floor=Math.min(z.y,.038);
  const x0=Math.floor((Math.min(z.x,tx)-pad)/step)*step,z0=Math.floor((Math.min(z.z,tz)-pad)/step)*step;
  const W=Math.ceil((Math.max(z.x,tx)+pad-x0)/step),H=Math.ceil((Math.max(z.z,tz)+pad-z0)/step);
  if(W*H>BEND.steps.length)return false;
  const {steps,q}=BEND, n=W*H;
  // -2 is obstructed, -1 is unvisited. Each reached cell stores
  // its predecessor so a successful search can walk back to start.
  steps.fill(-1,0,n);
  const R=r+.08;
  const [boxes,round]=worldCandidates(x0-R,x0+W*step+R,z0-R,z0+H*step+R);
  for(const b of boxes) {
    if(b.y1-floor<.45||b.y0>z.y+2.2)continue;
    const left=Math.max(0,Math.ceil((b.x0-R-x0)/step)),right=Math.min(W-1,Math.floor((b.x1+R-x0)/step));
    if(right<left)continue;
    const j0=Math.max(0,Math.ceil((b.z0-R-z0)/step)),j1=Math.min(H-1,Math.floor((b.z1+R-z0)/step));
    for(let j=j0;j<=j1;j++)steps.fill(-2,j*W+left,j*W+right+1);
  }
  for(const b of round) {
    if(floor>b.h-.02)continue;
    const rad=b.r+R+.03;
    const j0=Math.max(0,Math.ceil((b.z-rad-z0)/step)),j1=Math.min(H-1,Math.floor((b.z+rad-z0)/step));
    for(let j=j0;j<=j1;j++){
      const dx=Math.sqrt(Math.max(0,rad*rad-(z0+step*j-b.z)**2));
      const i=Math.max(0,Math.ceil((b.x-dx-x0)/step)),v=Math.min(W-1,Math.floor((b.x+dx-x0)/step));
      if(v>=i)steps.fill(-2,j*W+i,j*W+v+1);
    }
  }

  // The actor and its goal can be touching a wall. Admit the nearest
  // visible sample on each side, never a point across a thin panel.
  if(z0+H*step>227)cutShore(steps,x0,z0,W,H,step);
  const start=bendSample(steps,x0,z0,W,H,step,z.x,z.z,floor,r*.68,2);
  const goal=bendSample(steps,x0,z0,W,H,step,tx,tz,floor,.211,4);
  if(start<0||goal<0||start===goal)return false;

  q[0]=start;steps[start]=start;
  for(let i=0,tail=1;i<tail&&steps[goal]<0;i++){
    const k=q[i],u=k%W;
    for(let h=0;h<8;h++){
      const l=u+NB_DI[h],m=k+NB_DI[h]+NB_DJ[h]*W;
      if(l<0||l>=W||m<0||m>=n||steps[m]!==-1)continue;
      if(h>=4&&(steps[k+NB_DI[h]]===-2||steps[k+NB_DJ[h]*W]===-2))continue;
      steps[m]=k;q[tail++]=m;
    }
  }
  if(steps[goal]<0)return false;
  // Cut across the free space to the furthest point a body can
  // reach directly. Following every grid node would cause a zigzag.
  for(let k=goal;k!==start;k=steps[k]){
    const u=x0+(k%W)*step,v=z0+Math.floor(k/W)*step;
    if(!walkLane(z.x,z.z,floor,u,v,.90*r)) continue;
    if((u-z.x)**2+(v-z.z)**2<.09||sakuraCrosses(z.x,z.z,u,v))continue;
    a.x=u;a.z=v;
    return true;
  }
  return false;
}

// The eye ray can clear a railing which still blocks a blow. A sighting
// buys a short memory, never permission to strike through cover.
function seesOver(z,p,d) {
  if(d>13.4 || z.crawl)return false;
  const y=z.y+1.39*z.scale, dy=p.y+p.eyeH*.91-y;
  return rayWorld(z.x,y,z.z,p.x-z.x,dy,p.z-z.z,Math.hypot(d,dy))===null;
}

// Decide before running into the counter. Require a straight approach,
// wide support, a clear top and a legal exit on the far side.
const gripLook={};
// Only the bare section of a fitted worktop can take a shoulder and
// both hands. Props near the rim also count during a late recovery.
function gripClear(b,x,scale){
  return b.gripHalfX==null||Math.abs(x-(b.x0+b.x1)*.5)+.858*scale<b.gripHalfX;
}
function crossCounter(z,p,d,a) {
  if(z.vaultCd>0 || d>12.8 || d<2.9 || z.legDmg>z.maxHp*.36 || z.stumble || z.flinch>.25)return false;
  const vx=(p.x-z.x)/d, vz=(p.z-z.z)/d;
  const hit=rayWorld(z.x,z.y+.5,z.z,vx,0,vz,Math.min(d-1.67,6.25),gripLook);
  const b=gripLook.body;
  if(!b || b.x1==null || b.y1-z.y>Math.max(1.1,1.1*z.scale) || b.y1-z.y<.61 || b.y0>z.y+.11)return false;

  const across=b.x1-b.x0>b.z1-b.z0;
  const dx=across?0:Math.sign(vx), dz=across?Math.sign(vz):0;
  if(dx*vx+dz*vz<.87)return false;
  const gx=z.x+vx*hit,gz=z.z+vz*hit;
  const inset=across?Math.min(gx-b.x0,b.x1-gx):Math.min(gz-b.z0,b.z1-gz);
  const depth=across?b.z1-b.z0:b.x1-b.x0;
  if(z.type==='brute' && (b.y1-z.y>1.14 || depth>1.25 || depth<.57))return false;
  if(inset<.51*z.scale || depth<.42 || depth>2.2 || !gripClear(b,gx,z.scale))return false;
  const drop=depth+.66*z.scale;
  const ex=gx+dx*drop,ez=gz+dz*drop;
  if(Math.abs(groundAt(ex,ez,b.y1-.25,.25)-z.y)>.37)return false;
  if(!walkLane(gx,gz,b.y1,ex,ez,.33*z.scale))return false;
  if(!walkLane(z.x,z.z,z.y,gx-dx*.38*z.scale,gz-dz*.38*z.scale,.29*z.scale))return false;
  a.x=gx;a.z=gz;a.dx=dx;a.dz=dz;
  return true;
}

function followEdge(z,p,d,dt,reach) {
  if(z.moveName||z.balance||z.signal||z.escort||z.type==='boss'||d>22||z.y>.45||Math.abs(z.y-p.y)>.55||
     z.state!=='walk'||z.crawl||z.down||z.sleep>0||z.braceEnd>GAME.playT||z.wakeBlend||z.stun||_rt[2]||
     (z.los&&d<reach&&zClear(z,p,z.y+.87))||(z.z>201&&sakuraCrosses(z.x,z.z,p.x,p.z))) {
    if(z.detour){z.detour.active=0;z.detour.wait=0}
    return false;
  }
  const visible=z.los||z.overCover;
  const a=z.detour||(z.detour={wait:0,active:0});
  const arrived=a.active===DETOUR.CORNER&&(a.x-z.x)**2+(a.z-z.z)**2<.48**2;
  a.wait-=dt;
  if(a.wait<=0 || a.sight!==visible || (arrived&&a.wait<.1)) {
    a.sight=visible;
    a.wait=.172+.065*z.holdR;
    // Use the sighting or a recent sound. With neither, route only to
    // the next street waypoint selected by the ordinary pursuit logic.
    // The far bank can be visible across the lake. The street field
    // knows the full shape of the shore beyond the local search.
    const last=!visible&&(d<13.4||z.z<222)&&z.focus>0&&(z.mode==='lastSeen'||z.mode==='investigate');
    const known=visible||last, stuck=z.stuckT>.32||a.active;
    if(!stuck&&!known&&z.pathMetres!=null&&d>12.8)return false;
    const tx=visible?p.x:last?z.mx:_rt[0],tz=visible?p.z:last?z.mz:_rt[1];
    const r=stuck?Math.min(.357,.258*z.scale):.056;
    if(visible&&crossCounter(z,p,d,a))a.active=DETOUR.OVER;
    else if(walkLane(z.x,z.z,Math.min(.038,z.y),tx,tz,r)){
      a.active=0;
      if(!z.los&&known&&stuck){a.x=tx;a.z=tz;a.active=DETOUR.CORNER}
    }
    else if(shortTurn(z,a,tx,tz))a.active=DETOUR.CORNER;
    else if(known&&(stuck||z.type==='brute'))a.active=DETOUR.FIELD;
    else a.active=0;
  }
  if(!a.active)return false;
  if(a.active===DETOUR.OVER||a.active===DETOUR.CORNER){
    _rt[0]=a.x;_rt[1]=a.z;
    const gap=Math.hypot(a.x-z.x,a.z-z.z);
    _rt[3]=a.active===DETOUR.OVER ? Math.max(.05,gap-.33*z.scale) : gap+.074;
  }else if(FLOOR_NAV.active?.steer(z,_rt)){
    _rt[3]=Infinity;
  }else if(NAV.ready&&navTarget(z.x,z.z,_nc,true)){
    _rt[0]=_nc[0];_rt[1]=_nc[1];_rt[3]=Infinity;
  }else{
    a.active=0;
    return false;
  }
  // A sudden bend interrupts a shoulder feint or pack pass. Do not
  // carry an old lunge impulse or leaning pose through that bend.
  const h=z.hunt;
  h.time=h.load=h.bank=h.push=h.bankStep=h.pass=h.passT=h.avoid=h.yield=0;
  h.rest=Math.max(0,h.rest-dt);
  return true;
}
