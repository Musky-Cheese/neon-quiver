// An S7 service light occupies one of the street spots, including its
// shadow target. It can listen for a strike but cannot track a character.
const GANTRY={
  x:19.5,y:20.315,z:-22.82,angle:.113,pen:.416,reach:61,slot:3,
  aim:new THREE.Vector3(),signal:null,trip:null,surface:'metal',
  lens:uniform(new THREE.Vector4(19.5,20.315,-22.82,0)).setGroup(renderGroup),
  axis:uniform(new THREE.Vector4(0,-1,0,61)).setGroup(renderGroup)
};
function gantryFootprint(point){
  const g=GANTRY,d=g.axis.value;
  const x=point.x-g.x,y=point.y-g.y,z=point.z-g.z;
  const cos=(d.x*x+d.y*y+d.z*z)/Math.max(.001,Math.hypot(x,y,z));
  return zEase(cos,Math.cos(g.angle),Math.cos(g.angle*(1-g.pen)));
}
function gantryChime(z){
  const g=GANTRY,t=GAME.playT;
  if(THEME.pr||THEME===THEMES.blackout||Math.abs(z.x)>20||z.z<-17||z.z>26||z.y>3)return;
  if(g.trip&&t-g.trip.time<13)return;
  const x=z.x-g.x,y=z.y+1.46-g.y,d=z.z-g.z,L=Math.hypot(x,y,d);
  // A canopy or a wall between the head and the impact masks the cue.
  if(L>g.reach-3||rayWorld(g.x,g.y,g.z,x,y,d,L-.28)!==null)return;
  gantryAim(t);
  const a=g.axis.value,arc=Math.acos(clamp((a.x*x+a.y*y+a.z*d)/L,-1,1));
  g.signal={x:z.x,y:z.y+1.46,z:z.z,time:t,hold:z.braceTime,turn:.269+arc*.58,from:g.aim.clone()};
}
function gantryAim(t,title=false){
  const g=GANTRY,s=g.signal,p=g.aim;
  const phase=.353*t+.49;
  p.set(14.45*Math.cos(phase)-1.85*Math.sin(.79*phase),.15,4.3+4.89*Math.sin(phase*1.447-1.2));
  if(!title&&s&&t>=s.time&&t<s.time+s.hold+1.68){
    const dt=t-s.time;
    // Take off from the current direction even on two successive strikes.
    if(dt<s.turn)p.copy(s.from).lerp(s,zEase(dt,.031,s.turn));
    else p.lerp(s,1-zEase(dt,s.hold+.11,s.hold+1.68));
  }
  if(!title&&g.trip)p.lerp(g.trip.aim,1-zEase(t-g.trip.time,11.56,12.97));
  const x=p.x-g.x,y=p.y-g.y,z=p.z-g.z,d=Math.hypot(x,y,z);
  g.axis.value.set(x/d,y/d,z/d,g.reach);
}
function gantryFrame(cam,T){
  const g=GANTRY,title=GAME.state==='title',t=title?GAME.time:GAME.playT;
  gantryAim(t,title);
  const off=T.pr||T===THEMES.blackout;
  const near=1-zEase(Math.hypot(cam[0],cam[2]),44,67);
  const dt=title||!g.trip?Infinity:t-g.trip.time;
  const relay=1-zEase(dt,0,.069)+.31*zEase(dt,.078,.105)*(1-zEase(dt,.105,.143))+zEase(dt,12,13);
  g.lens.value.w=off?0:near*relay*circuitGain([g.x,g.y,g.z]);
  if((cam[0]-g.x)**2+(cam[2]-g.z)**2<129**2)drawGantry(g);
  return g.lens.value.w>.0001;
}

function drawGantry(g){
  const {x,y,z}=g,f=g.axis.value;
  const r=Math.hypot(f.x,f.z),u=f.z/r,v=-f.x/r;
  const yaw=Math.atan2(f.x,f.z);
  const steel=[.133,.165,.188],black=[.027,.034,.037],warning=[.66,.195,.021];
  const barrel=(a,b,d,c,emit)=>{
    drawItem(MESH.cyl,M4.align(poolM(),x+a*f.x,y+a*f.y,z+a*f.z,
      x+b*f.x,y+b*f.y,z+b*f.z,d,d,0,1,0),c,emit);
  };
  const part=(a,h,w,H,d,c)=>{
    drawItem(MESH.metal,M4.trs(poolM(),x+a*u,y+h,z+a*v,0,yaw,0,w,H,d),c);
  };
  part(0,1.04,1.58,.161,.628,steel);
  part(0,.842,.493,.259,.473,black);
  part(0,.693,1.263,.138,.284,warning);
  for(const side of [-1,1]){
    part(side*.563,.262,.137,.92,.287,steel);
    const a=side*.395,b=side*.699;
    drawItem(MESH.cyl,M4.align(poolM(),x+a*u,y,z+a*v,x+b*u,y,z+b*v,.425,.425,0,1,0),black);
    part(side*.696,.024,.045,.153,.152,warning);
  }
  barrel(-.457,.468,.833,steel);
  barrel(-.584,-.419,.726,black);
  for(let j=0;j<4;j++)barrel(-.4+j*.096,-.347+j*.096,.911,black);
  barrel(.095,.263,.857,warning);
  barrel(.428,.604,.924,black);
  barrel(.55,.619,.884,steel);
  const m=camera.matrixWorld.elements;
  const dx=m[12]-x,dy=m[13]-y,dz=m[14]-z;
  const eye=(dx*f.x+dy*f.y+dz*f.z)/Math.max(.12,Math.hypot(dx,dy,dz));
  const k=g.lens.value.w*(.032+.18*zEase(eye,.21,.9)+.87*zEase(eye,.903,.997));
  barrel(.618,.624,.784,[.16,.23,.23],[8.2*k,10.16*k,11.48*k]);
}
function gantrySpot(sp,i){
  const g=GANTRY,s=sp.s,h=s.shadow;
  const was=sp.lamp===g;
  s.userData.gantry=true;
  s.position.set(g.x,g.y,g.z);s.target.position.copy(g.aim);
  s.angle=g.angle;s.penumbra=g.pen;s.decay=2;s.distance=g.reach;
  s.color.setRGB(.768,.918,1);
  s.intensity=g.lens.value.w*1540;
  h.camera.near=1.828;h.bias=-.00006;h.normalBias=.017;h.focus=1.54;
  if(!was&&!sp.idle)h.needsUpdate=true;
  if(sp.idle)h.needsUpdate=(h.map?.width||4)>4;
  if(!sp.idle&&s.castShadow){
    // Reproject when the motor moves. Reusing a map after a swivel
    // made the volumetric cut jump several pixels at the next refresh.
    // While parked, stagger moving casters with the other street lamps.
    const axis=g.axis.value,prior=g.cast||(g.cast=new THREE.Vector3());
    const moved=prior.dot(axis)<1-1e-12;
    const cadence=SETTINGS.quality===3&&!PERF.reduced?2:PERF.reduced?4:3;
    if(moved||!was||(i+R3.tick)%cadence===0){
      SHADOW_CACHE.lamps|=1<<i;
      prior.copy(axis);
    }
  }
  sp.lamp=g;
}
function resetGantrySlot(sp){
  const s=sp.s,h=s.shadow;
  s.angle=1.2;s.penumbra=.55;s.decay=1;
  h.camera.near=.5;h.normalBias=.03;h.bias=-.0008;h.focus=1;
  s.userData.gantry=false;
  sp.lamp=null;
}

// Integrate the visible segment of the search cone. In angle space
// ds / distance² becomes d(theta) / h, where h is the perpendicular
// distance of the emitter from the camera ray. The receiver depth and
// the real lamp shadow cut this off at the first solid surface.
function gantryScatter(eye,ray,travel,map,matrix){
  const g=GANTRY,p=g.lens,a=g.axis;
  const rgb=vec3(0).toVar();
  If(p.w.greaterThan(.0001),()=>{
    const rel=eye.sub(p.xyz).toVar(),u=dot(rel,ray).toVar();
    const H=rel.sub(ray.mul(u)).toVar(),h2=dot(H,H).add(.002).toVar();
    const f=dot(ray,a.xyz).toVar(),b=dot(H,a.xyz).toVar();
    const fit=b.mul(b).div(h2).add(f.mul(f)).toVar();
    const limit=Math.cos(g.angle)**2;
    If(fit.greaterThan(limit).and(h2.lessThan(a.w.mul(a.w))),()=>{
      const h=sqrt(h2).toVar(),theta=atan(f,b.div(h)).toVar();
      const half=sqrt(max(.000001,fit.sub(limit))).toVar();
      const ramp=s=>smoothstep(half.negate(),half,atan(s,h).sub(theta));
      const range=max(0,ramp(u.add(travel)).sub(ramp(u)));
      const density=smoothstep(limit,1,fit).mul(range).mul(half).toVar();
      If(density.greaterThan(.000001),()=>{
        const dest=f.mul(h2).div(max(.0001,b)).clamp(u,u.add(travel));
        const loc=H.add(ray.mul(dest)).toVar();
        const spot=matrix.mul(vec4(loc.add(p.xyz),1)).toVar();
        const tc=spot.xyz.div(max(.001,spot.w)).toVar();
        const direct=map.sample(vec2(tc.x,tc.y.oneMinus())).compare(tc.z.sub(.00013));
        const fall=dot(loc,loc).div(a.w.mul(a.w)).toVar();
        const gain=clampT(fall.mul(fall).oneMinus(),0,1).pow2().mul(smoothstep(.71,3,spot.w));
        const phase=smoothstep(.25,.994,f.negate()).mul(.44).add(.1525);
        const haze=clampT(NQN.uAirK.mul(1210),2.1,18.63);
        const signal=density.mul(phase).mul(haze).mul(gain).mul(direct).div(h.add(.387));
        rgb.assign(vec3(.716,.915,1).mul(signal.div(signal.mul(3.71).add(1))).mul(p.w));
      });
    });
  });
  return rgb;
}

// Intersect the finite barrel in the actual direction of the gimbal.
// Test both caps as well as the outer wall, including nearly axial shots.
function gantryHit(a,b){
  const g=GANTRY;
  if(Math.max(a[1],b[1])<g.y-.81||Math.min(a[1],b[1])>g.y+1.13||
    Math.min(a[0],b[0])>g.x+.92||Math.max(a[0],b[0])<g.x-.92||
    Math.min(a[2],b[2])>g.z+.92||Math.max(a[2],b[2])<g.z-.92)return Infinity;
  gantryAim(GAME.playT);
  const f=g.axis.value,x=a[0]-g.x,y=a[1]-g.y,z=a[2]-g.z;
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const p=x*f.x+y*f.y+z*f.z,d=dx*f.x+dy*f.y+dz*f.z;
  const A=dx*dx+dy*dy+dz*dz-d*d,B=x*dx+y*dy+z*dz-p*d,C=x*x+y*y+z*z-p*p;
  const barrel=(lo,hi,r)=>{
    let u=0,v=1;
    if(Math.abs(d)>1e-9){
      const k=(lo-p)/d,m=(hi-p)/d;
      u=Math.max(0,Math.min(k,m));v=Math.min(1,Math.max(k,m));
    }else if(p<lo||p>hi)return Infinity;
    const c=C-r*r;
    if(A>1e-10){
      const D=B*B-A*c;
      if(D<0)return Infinity;
      const root=Math.sqrt(D);
      u=Math.max(u,(-B-root)/A);v=Math.min(v,(-B+root)/A);
    }else if(c>0)return Infinity;
    return u<=v?u:Infinity;
  };
  let best=Math.min(barrel(-.584,-.457,.363),barrel(-.457,.428,.428),barrel(.428,.624,.462));
  // The yoke turns in azimuth only.
  const r=Math.hypot(f.x,f.z),c=f.z/r,s=f.x/r;
  const bracket=(a,h,w,b,t)=>signalSlab(c*x-s*z-a,y-h,s*x+c*z,c*dx-s*dz,dy,s*dx+c*dz,w,b,t);
  best=Math.min(best,bracket(0,1.04,.79,.081,.314),bracket(0,.842,.247,.13,.237),bracket(0,.693,.632,.069,.142));
  for(const side of [-1,1])best=Math.min(best,bracket(side*.563,.262,.069,.46,.144),bracket(side*.546,0,.153,.165,.164));
  return best;
}
function tripGantry(a,x,y,z){
  const g=GANTRY,t=GAME.playT;
  if(!g.trip||t-g.trip.time>12){
    g.trip={time:t,aim:g.aim.clone()};
    g.signal=null;
    if(!THEME.pr&&THEME!==THEMES.blackout){
      const n=16*fxBudget();
      for(let i=0;i<n;i++){
        const k=fxRange(.52,3),angle=i*2.39996;
        fxEmber(x,y,z,Math.sin(angle)*k,fxRange(-2.71,.27),Math.cos(angle)*k,fxRange(.36,1.18),fxRange(.064,.125),9.81,[7.2,4.33,1.76]);
      }
      fxSmoke(x,y,z,.32,.39,.06,2.82,.45,.71,[.21,.26,.28],.7);
    }
  }
  // Glance off the casing, slide back towards the street, then settle.
  // The same recovery token stays out of reach all the way down.
  const [dx,,dz]=a.dir,r=Math.hypot(dx,dz);
  const c=r>.001?dx/r:1,s=r>.001?-dz/r:0;
  const tx=x-.946*c,tz=z+.946*s;
  const floor=y-(rayWorld(tx,y,tz,0,-1,0,y)??y)+.038;
  fallFromFixture(a,x,y,z,tx,tz,floor,c,s,1);
  a.contact=null;
}
