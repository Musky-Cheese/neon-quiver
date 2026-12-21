// A player moving straight into a body backed against a solid can
// pin it inside both collision radii. Slide along the available edge
// before the hard radial push could flip across the player.
const shoulderProbe={x:0,y:0,z:0,T:true};

// A broad shoulder can wedge where two solids meet. Resolving the
// second shape alone can put it back inside the first. Validate
// the combined clearance and test an arc of reachable steps.
function freeShoulder(x,w,y,r,boxes,circles) {
  for (const b of boxes) {
    if (b.y1-y<.45||b.y0>y+2.2)continue;
    const dx=x-clamp(x,b.x0,b.x1),dz=w-clamp(w,b.z0,b.z1);
    if (dx*dx+dz*dz<r*r)return false;
  }
  for (const c of circles)if(y<c.h-.02&&(c.x-x)**2+(c.z-w)**2<(r+c.r)**2)return false;
  return true;
}
function unpin(z,p,R,limit) {
  const ax=z.lastX,az=z.lastZ,r=.32*z.scale-.002,k=limit+r+.12;
  const [boxes,circles]=worldCandidates(ax-k,ax+k,az-k,az+k);
  const dx=z.x-ax,dz=z.z-az,d2=(z.x-p.x)**2+(z.z-p.z)**2;
  if(d2>(R-.05)**2&&dx*dx+dz*dz<(limit+.002)**2&&freeShoulder(z.x,z.z,z.y,r,boxes,circles))return;
  const dir=Math.atan2(dz,dx);
  let best=-1e4,tx=z.x,tz=z.z;
  for(let i=-1;i<20;i++){
    const a=dir+i*(Math.PI*.1);
    const x=ax+(i<0?0:Math.cos(a)*limit),w=az+(i<0?0:Math.sin(a)*limit);
    if(!freeShoulder(x,w,z.y,r,boxes,circles))continue;
    const d=(x-p.x)**2+(w-p.z)**2;
    const score=Math.min(d,R*R)-.44*((x-z.x)**2+(w-z.z)**2);
    if(score>best){best=score;tx=x;tz=w}
  }
  z.x=tx;z.z=tz;
  if(z.z>225||(typeof OBJ!=='undefined'&&OBJ.cur?.type==='nest'))pushOutCircle(z,.32*z.scale);
}

function brushPast(z,p,dt) {
  const ax=z.x-p.x,az=z.z-p.z;
  if(ax*ax+az*az>9||Math.abs(p.y-z.y)>1.4)return;
  const speed=Math.hypot(p.vx,p.vz);
  if(!(speed>.45))return;
  const x=p.vx/speed,w=p.vz/speed;
  const along=ax*x+az*w,side=ax*w-az*x,R=.4+.3*z.scale;
  if(Math.abs(side)>R||along<-.03)return;
  const diff=speed-z.mvx*x-z.mvz*w;
  const turn=z.chill||z.stun||z.crawl||z.down||z.moveName||z.type==='boss' ? .034 : .115;
  if(diff<.05||along>R+turn*diff)return;
  // Probe a single shoulder-width into the shove. Redirect some of
  // the impulse along the wall, using the same radius as locomotion.
  const a=shoulderProbe,r=.32*z.scale;
  const u=z.x+x*(r+.085),v=z.z+w*(r+.085);
  a.x=u;a.z=v;a.y=z.y;
  pushOutCircle(a,r);
  const nx=a.x-u,nz=a.z-v,len=Math.hypot(nx,nz);
  if(len<.003)return;
  const tx=nz/len,tz=-nx/len,across=ax*tx+az*tz;
  const sign=Math.abs(across)>.012?Math.sign(across):z.side;
  const rate=Math.min(6.4,speed*.806+.711);
  const phase=1-zEase((along-R)/diff,-.016,turn);
  const slip=clamp(R-Math.abs(across),0,rate*phase*dt);
  z.x+=tx*slip*sign;z.z+=tz*slip*sign;
  return true;
}

// The circle may already have crossed the player's centre in the
// attempted step. Bound lateral movement and resolve the world again.
function settlePressure(z,dt,shear) {
  const near=GAME.state==='playing'&&Math.abs(PLAYER.y-z.y)<1.4&&
    (z.lastX-PLAYER.x)**2+(z.lastZ-PLAYER.z)**2<1.95;
  if(dt>0&&(shear||near)){
    const R=.4+.3*z.scale;
    if(shear)z.pinned=PLAYER.blockedAt=STEPN.n;
    const slip=Math.hypot(z.x-z.lastX,z.z-z.lastZ);
    if(slip>dt*9.75){
      const k=dt*9.75/slip;
      z.x=lerp(z.lastX,z.x,k);z.z=lerp(z.lastZ,z.z,k);
      pushOutCircle(z,.32*z.scale);
    }
    unpin(z,PLAYER,R,dt*9.75);
    if(!shear){
      const x=z.x-PLAYER.x,w=z.z-PLAYER.z,d2=x*x+w*w;
      if(d2<(R-.016)**2||d2<(R+.005)**2&&
           !walkLane(z.x,z.z,z.y,z.x+x*.82,z.z+w*.82,.32*z.scale))
        z.pinned=PLAYER.blockedAt=STEPN.n;
    }
  }
}

// The player can still run along the edge or turn away. Only
// shorten a step pushing into a body that had no space to yield.
// Work on the actual post-collision path before processing a shot.
function pinchStep(p,fromX,fromZ){
  const dx=p.x-fromX,dz=p.z-fromZ;
  if(dx*dx+dz*dz<1e-10)return;
  let k=1;
  for(const z of zombieCandidates(p.x-1.5,p.x+1.5,p.z-1.5,p.z+1.5)){
    if(z.pinned!==STEPN.n-1||z.dead||z.crawl||z.down||Math.abs(z.y-p.y)>1.35)continue;
    const x=fromX-z.x,w=fromZ-z.z,d=Math.hypot(x,w);
    const r=Math.min(d,.443+.167*z.scale);
    if((x+dx)**2+(w+dz)**2<r*r)k=Math.min(k,d*(r-d)/(x*dx+w*dz));
  }
  if(k<1){p.x=fromX+k*dx;p.z=fromZ+k*dz}
}
