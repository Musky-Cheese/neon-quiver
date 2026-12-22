// Fitted to the textured brute's neck frame. Millimetres, +Z forward.
// Every ring is split along the same meridians so the rim stays closed.
// The body draws the same shell at distance with fewer fittings.
const BREACH_LAMP={point:[54,285,168],axis:[-.089,-.22,.97143811],right:[.99582,0,.091236]};
function breachShell(){
  const points=[], shell=[], trim=[], fine=[];
  let dst=shell;
  const count=32, tau=Math.PI*2, black=[.017,.018,.019], edge=[.024,.025,.024],
    slate=[.062,.072,.071], iron=[.103,.102,.095], steel=[.242,.236,.212],
    alloy=[.36,.351,.31], rust=[.131,.071,.037], ochre=[.517,.196,.043], white=[.586,.566,.477];
  const R=mulberry(362501);
  const tone=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  function pt(p,n,c,tag=7){
    const m=Math.hypot(...n)||1;
    return points.push([...p,n[0]/m,n[1]/m,n[2]/m,...c,tag])-1;
  }
  function quad(a,b,c,d){dst.push(a,b,c,a,c,d)}
  // A shallow lip above the eyes. The rim rises above the ear and runs
  // down at the back, where the collar leaves a gap behind the skull.
  function surface(a,v,d=0){
    const s=Math.sin(a),c=Math.cos(a),h=232+18*c+4*s*s;
    const y=h+(354-h)*v;
    const f=Math.sqrt(Math.max(0,1-Math.max(0,(y-249)/105)**2));
    const front=Math.max(0,c),rx=99,rz=113+5*c;
    const swell=5*front**6*Math.max(0,1-3.5*v);
    return [s*(rx*f+d),y,52+c*(rz*f+d+swell)];
  }
  function normal(a,v){
    const l=surface(a-.001,v),r=surface(a+.001,v);
    const b=surface(a,v-.001),t=surface(a,v+.001);
    const dx=r[0]-l[0],dy=r[1]-l[1],dz=r[2]-l[2],x=t[0]-b[0],y=t[1]-b[1],z=t[2]-b[2];
    return [dy*z-dz*y,dz*x-dx*z,dx*y-dy*x];
  }
  function loop(v,d,c,tag=7,ny=0,inner=false){
    const ring=[];
    for(let i=0;i<count;i++){
      const a=tau*i/count;
      const n=ny?[Math.sin(a),ny,Math.cos(a)]:normal(a,v);
      ring.push(pt(surface(a,v,d),inner?n.map(x=>-x):n,tone(c,.88+.19*R()),tag));
    }
    return ring;
  }
  function join(a,b){
    for(let i=0;i<count;i++){const j=(i+1)%count;quad(a[i],a[j],b[j],b[i])}
  }
  const lower=loop(0,0,edge,8,-1.61),line=loop(.036,1.4,iron,8,-.38);
  join(lower,line);
  let ring=loop(.036,1.4,slate);
  for(const v of [.158,.322,.522,.68,.821,.918,.976]){
    const next=loop(v,0,slate);
    join(ring,next);ring=next;
  }
  const cap=pt([0,354,52],[0,1,0],slate);
  for(let i=0;i<count;i++)dst.push(ring[i],ring[(i+1)%count],cap);
  // Recessed liner and rubber edge, visible when the helmet tumbles.
  dst=trim;
  let inside=loop(0,-12,black,7,1,true);
  join(inside,lower);
  for(const v of [.24,.57,.8]){
    const next=loop(v,-12,black,7,0,true);
    join(next,inside);inside=next;
  }
  const top=pt([0,341,52],[0,-1,0],black);
  for(let i=0;i<count;i++)dst.push(inside[(i+1)%count],inside[i],top);
  // Follow the actual triangulated panels so decals cannot peel away
  // from a low-poly curve in a side view.
  const bands=[.036,.158,.322,.522,.68,.821,.918,.976];
  function panel(a,v,d){
    let j=1;while(j<bands.length-1&&bands[j]<v)j++;
    const w=a*count/tau,i=Math.floor(w),u=w-i,t=(v-bands[j-1])/(bands[j]-bands[j-1]);
    const q=(col,row)=>surface((i+col)*tau/count,bands[j-1+row],j+row===1?1.4:0);
    const p=q(0,0),b=q(1,1),m=u>t?q(1,0):q(0,1),n=normal(a,v);
    const k=d/Math.hypot(...n);
    return p.map((x,j)=>x*(1-Math.max(u,t))+b[j]*Math.min(u,t)+m[j]*Math.abs(t-u)+k*n[j]);
  }
  function patch(a,b,v,w,c,d=.53,tag=7,skew=0){
    const n=Math.max(1,Math.ceil((b-a)/.107)),m=Math.max(1,Math.ceil((w-v)/.078));
    for(let row=0;row<=m;row++){
      const h=v+(w-v)*row/m;
      for(let i=0;i<=n;i++){
        const u=a+(b-a)*i/n+skew*row/m;
        const p=pt(panel(u,h,d),normal(u,h),c,tag);
        if(row&&i)quad(p-n-2,p-n-1,p,p-1);
      }
    }
  }
  // Roll a lip around the lower edge and wrap the crown with two
  // narrow reinforcing strips. Each strip has a lit edge and a return.
  const outer=loop(.032,3.1,edge,7,-.3);
  join(lower,outer);join(outer,loop(.061,2.8,edge));
  join(loop(.061,2.8,iron,8,1.62),loop(.073,0,iron,8,2));
  function bar(a,b,v,w,d,h,c,side,tag=8){
    const nh=Math.max(1,Math.ceil((w-v)/.116)),nw=Math.max(1,Math.ceil((b-a)/.122));
    let prev;
    for(const [m,z,colour,finish] of [[0,d,side,7],[.007,d+h*.81,c,tag],[.018,d+h,c,tag]]){
      let ring=[];
      const corner=(u,t)=>ring.push(pt(panel(u,t,z),normal(u,t),colour,finish));
      const l=a+m,r=b-m,lo=v+m,hi=w-m;
      for(let j=0;j<nw;j++)corner(l+(r-l)*j/nw,lo);
      for(let j=0;j<nh;j++)corner(r,lo+(hi-lo)*j/nh);
      for(let j=0;j<nw;j++)corner(r-(r-l)*j/nw,hi);
      for(let j=0;j<nh;j++)corner(l,hi-(hi-lo)*j/nh);
      if(prev)for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;quad(prev[i],prev[j],ring[j],ring[i])}
      prev=ring;
    }
    patch(a+.018,b-.018,v+.018,w-.018,c,d+h,tag);
  }
  // Bevelled side plates with recessed pins. Work in the tangent plane
  // at the mount, with the fastener pointing away from the shell.
  function stud(a,v,r,d){
    const p=panel(a,v,d),out=normal(a,v),l=Math.hypot(...out);
    const n=out.map(k=>k/l),t=[Math.cos(a),0,-Math.sin(a)];
    const b=[n[1]*t[2],n[2]*t[0]-n[0]*t[2],-n[1]*t[0]];
    const seg=8;
    let prev;
    for(const [rad,z,c] of [[r,0,black],[r*.93,1.75,iron],[r*.71,2.29,steel],[r*.44,2.34,edge]]){
      const next=[];
      for(let j=0;j<seg;j++){
        const u=j*tau/seg,h=t.map((k,i)=>k*Math.cos(u)+b[i]*Math.sin(u));
        next.push(pt(p.map((k,i)=>k+rad*h[i]+z*n[i]),n.map((k,i)=>k+h[i]*.29),c,8));
      }
      if(prev)for(let i=0;i<seg;i++){const j=(i+1)%seg;quad(prev[i],prev[j],next[j],next[i])}
      prev=next;
    }
    const pin=pt(p.map((k,i)=>k+n[i]*1.97),n,black,7);
    for(let i=0;i<seg;i++)dst.push(prev[i],prev[(i+1)%seg],pin);
  }
  // Rescue stripe under the paint. Interrupt the enamel at each seam.
  for(const s of [-1,1]){
    const span=(a,b,...args)=>patch(s>0?a:-b,s>0?b:-a,...args);
    span(.598,1.22,.195,.265,ochre,.74,9,s*.018);
    span(1.775,2.842,.195,.265,tone(ochre,.85),.74,9,s*.018);
    const mount=(a,b,...args)=>bar(s>0?a:-b,s>0?b:-a,...args);
    mount(1.216,1.818,.078,.537,-.65,4.2,iron,black);
    mount(.495,.58,.08,.674,-.61,1.3,edge,black,7);
    dst=fine;
    for(let i=0;i<4;i++){
      const a=1.279+.121*i;
      span(a,a+.075,.183,.444,black,4.1,7,s*.017);
      span(a,a+.075,.164,.182,steel,4.31,8);
    }
    for(const u of [1.105,1.917])stud(s*u,.37,5.38,-.11);
    stud(s*2.73,.38,4.31,-.23);
    stud(s*.365,.19,3.94,-.21);
    mount(1.337,1.689,.558,.642,-.71,3.8,edge,black,7);
    span(1.382,1.644,.595,.607,black,3.72);
    for(let i=0;i<3;i++){
      const u=.71+.131*i;
      span(u,u+.053,.348,.49,tone(white,.527),.81,7,s*.056);
    }
    // Scratches run with the rolled edge. The pattern changes around the rim.
    for(let j=0;j<63;j++){
      const a=.05+R()*2.973,f=R(),v=f<.52?.082+.027*R():.241+.4*R();
      const d=.008+R()*.059;
      span(a,a+d,v,v+.004+R()*.012,R()>.56?steel:rust,1.03,8,s*(R()-.5)*.035);
    }
    dst=trim;
  }
  // Faded station number. Two broken stencil bridges leave the centre
  // attached to the mask.
  const letter=tone(white,.865);
  const ink=(a,b,v,w,k=0)=>patch(a,b,v,w,letter,1.02,7,k);
  ink(-.177,-.047,.448,.492);
  ink(-.177,-.047,.176,.22);
  for(const x of [-.18,-.077]){
    ink(x,x+.033,.209,.318);
    ink(x,x+.033,.35,.462);
  }
  ink(-.009,.132,.448,.492);
  ink(.002,.041,.176,.359,.063);
  ink(.075,.113,.379,.46,.025);
  dst=fine;
  for(let i=0;i<23;i++){
    const u=R()*.31-.18,v=.167+.317*R();
    patch(u,u+.004+R()*.035,v,v+.004+R()*.012,slate,1.74,7,.008);
  }
  // An old sealed rescue light. The ridged bezel, recessed reflector and
  // emitter follow a single optical axis in both the worn and loose shell.
  dst=shell;
  const {point:lamp,axis:d,right:u}=BREACH_LAMP,
    up=[d[1]*u[2],d[2]*u[0]-d[0]*u[2],-d[1]*u[0]];
  let A;
  function band(depth,r,c,tag=8,slant=0){
    const B=[];
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      const h=u.map((x,j)=>x*Math.cos(a)+up[j]*Math.sin(a));
      B.push(pt(lamp.map((x,j)=>x+d[j]*depth+h[j]*r),
        h.map((x,j)=>x+d[j]*slant),c,tag));
    }
    if(A)for(let i=0;i<16;i++){const j=(i+1)%16;quad(A[i],A[j],B[j],B[i])}
    A=B;
  }
  band(-57,17,black,7);band(-31,21,edge,7);band(-18,21,black,7);
  band(-17,20.5,edge);band(-14,21.5,iron);band(-9,21.5,edge);
  band(-7,20,black);band(-6,21.5,steel);band(-3,21.5,iron);
  band(-1.3,20.7,iron,8,.72);band(0,18.25,alloy,8,4);band(0,16,edge,8,4);
  band(-1,15.1,black,7,4);band(-3,15.1,steel,8,5);
  A=null;const lens=[.52,.21,.027];
  band(-3,15.1,lens,11,2);band(-2.1,12.3,lens,11,3.6);
  band(-1.4,7.3,white,11,5);band(-1,4.8,white,11,8);
  const led=pt(lamp.map((x,j)=>x-d[j]*.8),d,alloy,11);
  for(let i=0;i<16;i++)dst.push(A[i],A[(i+1)%16],led);
  return {points,shell,trim,fine};
}

// The worn and released mesh use the same vertices. Centre the loose
// mesh near its mass centre so a hit spins the shell about the crown.
// X includes the -8 mm eye offset built into anatomy's vertex helper.
const BREACH_CENTER=[-.008,.278,.052];
function prepareBreachShell(){
  const {points,shell,trim,fine}=breachShell(),g=new Geo();
  const tags=new Uint8Array(points.length);
  let radius=0;
  for(const [x,y,z,nx,ny,nz,red,green,blue,tag] of points){
    tags[g.n]=tag;
    // Collide the outer rim of the lamp as well as the crown, at any spin.
    radius=Math.max(radius,Math.hypot(x*.001,y*.001-BREACH_CENTER[1],z*.001-BREACH_CENTER[2]));
    g._vert(null,x*.001,y*.001-BREACH_CENTER[1],z*.001-BREACH_CENTER[2],
      nx,ny,nz,[red,green,blue],tag===11?11:-7,tag===8?49:48);
  }
  g.i=shell.concat(trim,fine);
  const mesh=g.build();
  mesh.userData.plate={tags,radius:radius+.001,shell:shell.length,trim:shell.length+trim.length};
  return mesh;
}
MESH.breachShell=prepareBreachShell();
function fitBreachShell(geo,vertex,fittings,detail){
  const g=MESH.breachShell,a=g.attributes,idx=g.index.array;
  const {tags,shell,trim}=g.userData.plate;
  const p=a.position.array,n=a.normal.array,c=a.color.array;
  let start;
  for(let i=0;i<tags.length;i++){
    const j=i*3;
    const v=vertex(p[j]*1000,(p[j+1]+BREACH_CENTER[1])*1000,(p[j+2]+BREACH_CENTER[2])*1000,
      n[j],n[j+1],n[j+2],[c[j],c[j+1],c[j+2]],tags[i],0,8);
    if(!i)start=v;
  }
  const far=geo.userData.shell=new Uint16Array(shell);
  for(let i=0;i<idx.length;i++){
    if(i<shell)far[i]=start+idx[i];
    (i<trim?fittings:detail).push(start+idx[i]);
  }
}

// Only a visible plate can be dislodged. Named bounty targets can use
// a different head with no shell even when their stats are a brute's.
function wearsHelmet(z){
  if(z.type!=='brute'||z.helmetGone||z.headless)return false;
  const model=z.rig?.mz;
  return model?!!model.geo.userData.shell:!!MODEL.brute_helmet;
}
function releaseHelmet(z,dir,hit=null,power=1){
  if(!wearsHelmet(z))return;
  ensurePose(z);
  z.helmetGone=true;
  const scan=!!z.rig?.mz, mesh=scan?MESH.breachShell:MODEL.brute_helmet;
  const frame=new THREE.Matrix4().fromArray(zFrame(z,'head'));
  const origin=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
  frame.decompose(origin,q,scale);
  // The fallback mesh has its pivot at the neck. The scan's shell is
  // authored around its own centre so both can follow the same trajectory.
  const center=scan?BREACH_CENTER:[0,.17,.015];
  const p=origin.fromArray(center).applyMatrix4(frame).toArray();
  // A crown strike rolls the shell back about the lip. Lateral
  // displacement adds yaw and roll. Project the lever onto the plane
  // perpendicular to the incoming ray so a point farther along the
  // same shaft cannot change the torque.
  const x=dir?.[0]||0,y=dir?.[1]||0,w=dir?.[2]||0,r=Math.hypot(x,w);
  const sideX=r>1e-6?-w/r:1,sideZ=r>1e-6?x/r:0;
  const a=hit?hit[0]-p[0]:0,b=hit?hit[1]-p[1]:0,c=hit?hit[2]-p[2]:0;
  const radius=Math.max(.01,.141*scale.x);
  const lateral=clamp((a*sideX+c*sideZ)/radius,-1,1);
  const vertical=clamp((b*r-y*(sideZ*a-sideX*c))/radius,-1,1);
  const force=clamp(.45+.55*power,.64,1.09);
  const kick=1.36*lateral*force;
  const v=[x*3.12*force+sideX*kick+.57*(z.mvx||0),
    (3.12+.23*vertical+.43*y)*force,w*3.12*force+sideZ*kick+.57*(z.mvz||0)];
  const pivot=scan?new THREE.Vector3():new THREE.Vector3(...center);
  const up=new THREE.Vector3(0,1,0).applyQuaternion(q);
  const angular=up.cross(new THREE.Vector3(x,y,w)).multiplyScalar(7.88+1.83*vertical);
  const torque=1.16*lateral;
  // Roll from the upward reaction of the liner on that same side.
  const roll=torque*(4.4+2*y);
  angular.x-=sideZ*roll;angular.z+=sideX*roll;
  angular.y+=torque*r*6.18;
  angular.multiplyScalar(force).clampLength(0,12.4);
  const axis=angular.clone().normalize();
  const shell={q,scale,axis,pivot,origin,frame,lamp:scan&&!!z.lamp,turn:new THREE.Quaternion(),step:0,mask:!scan,
    neck:z.rig?.B?.neck,center,age:0,rest:0,launch:v[1],angular,
    radius:(scan?mesh.userData.plate.radius:.175)*Math.max(scale.x,scale.y,scale.z),sleep:false,sounded:false};
  const d={mesh,p,v,t:0,shell,tint:scan?UNPAINTED:[.2,.19,.22],skin:scan?null:[.1,.1,.12]};
  poseHelmet(d);
  DEBRIS.push(d);
  if(DEBRIS.length>24)DEBRIS.shift();
}
function poseHelmet(d){
  const {frame,origin,q,scale,pivot}=d.shell;
  frame.compose(origin.fromArray(d.p),q,scale);
  const m=frame.elements;
  if(pivot.y)for(let i=0;i<3;i++)m[12+i]-=m[4+i]*pivot.y+m[8+i]*pivot.z;
  return m;
}
// Lowest point along world Y, including the lip and side plates. A fixed
// drop height buries the crown when a shell lands upside down.
function shellBottom(mesh,m,s=null,axis=1){
  const a=mesh.attributes.position.array;
  let bottom=Infinity;
  for(let i=0;i<a.length;i+=3){
    const y=axis*(m[1]*a[i]+m[5]*a[i+1]+m[9]*a[i+2]);
    if(y<bottom){bottom=y;if(s)s.contact=i}
  }
  return m[13]+axis*bottom;
}
function shellBarrier(d,last){
  const {p,v}=d,r=d.shell.radius;
  const [walls,poles]=worldCandidates(p[0]-r,p[0]+r,p[2]-r,p[2]+r);
  let ceiling=Infinity;
  function push(x,z,length){
    const n=Math.hypot(x,z);
    if(n<1e-6||n>=length)return;
    x/=n;z/=n;
    const impact=Math.min(0,v[0]*x+v[2]*z);
    p[0]+=(length-n)*x;p[2]+=(length-n)*z;
    v[0]-=1.28*impact*x;v[2]-=1.28*impact*z;
  }
  for(const b of walls){
    if(p[1]>=b.y1)continue;
    if(last<=b.y0&&p[1]+r>b.y0&&p[0]>=b.x0&&p[0]<=b.x1&&p[2]>=b.z0&&p[2]<=b.z1){
      ceiling=Math.min(ceiling,b.y0);continue;
    }
    if(p[1]<=b.y0)continue;
    push(p[0]-clamp(p[0],b.x0,b.x1),p[2]-clamp(p[2],b.z0,b.z1),r);
  }
  for(const c of poles)if(p[1]<c.h)push(p[0]-c.x,p[2]-c.z,c.r+r);
  return ceiling;
}
// Take the normal impulse at the actual point of contact. Its moment
// tips a shell off its side. Friction converts forward motion into roll.
function shellBounce(d,m,idx){
  const {p,v,shell:s}=d,w=s.angular,pts=d.mesh.attributes.position.array;
  const a=pts[idx],b=pts[idx+1],c=pts[idx+2];
  const x=m[0]*a+m[4]*b+m[8]*c+m[12]-p[0];
  const z=m[2]*a+m[6]*b+m[10]*c+m[14]-p[2],y=s.low-p[1];
  const inv=1/(.44*s.radius*s.radius);
  const speed=v[1]+w.z*x-w.x*z;
  if(speed>=0)return;
  const impulse=-(speed<-.88?1.31:1)*speed/(1+(x*x+z*z)*inv);
  v[1]+=impulse;w.x-=impulse*z*inv;w.z+=impulse*x*inv;
  const vx=v[0]+w.y*z-w.z*y,vz=v[2]+w.x*y-w.y*x;
  const k=-Math.min(.57*impulse/Math.max(.0001,Math.hypot(vx,vz)),1/(1+inv*(x*x+y*y+z*z)));
  v[0]+=vx*k;v[2]+=vz*k;
  w.x+=y*vz*k*inv;w.z-=y*vx*k*inv;w.y+=(z*vx-x*vz)*k*inv;
  if(!s.sounded&&speed<-1.4){
    s.sounded=true;
    AUD.helmet(PLAYER.at(p[0]+x,p[2]+z,s.low+.03));
  }
  // The sculpted respirator has a wide rubber face seal. Suppress
  // residual chatter between the two filter housings on hard surfaces.
  const damping=impulse>.51 ? .88 : s.mask ? .842 : .946;
  w.multiplyScalar(damping);
  v[0]*=damping;v[2]*=damping;
}
// During separation the lining still bears on the moving head. Keep
// the rim aligned until it clears the crown, including on a hard flinch.
function liftHelmet(d){
  const {p,v,shell:s}=d,t=s.age;
  const matrix=s.neck.matrixWorld,m=matrix.elements;
  matrix.decompose(s.origin,s.q,s.scale);
  s.origin.fromArray(s.center).applyMatrix4(matrix);
  const h=(s.launch*t-4.905*t*t)/s.scale.y;
  const drift=5*t*t;
  p[0]=s.origin.x+m[4]*h+v[0]*drift;
  p[1]=s.origin.y+m[5]*h;
  p[2]=s.origin.z+m[6]*h+v[2]*drift;
  v[1]=s.launch-9.81*t;
  if(t>=.082){
    v[0]+=m[4]/s.scale.y*v[1];v[2]+=m[6]/s.scale.y*v[1];
    v[1]*=m[5]/s.scale.y;
    s.neck=null;
  }
}
function stepHelmet(d,dt){
  const s=d.shell;
  if(s.sleep)return;
  const {p,v}=d,step=1/120;
  s.step+=Math.min(dt,.15);
  while(s.step+1e-10>=step){
    s.step-=step;s.age+=step;
    const last=p[1];
    if(s.neck)liftHelmet(d);
    else {
      v[1]-=9.81*step;
      for(let i=0;i<3;i++)p[i]+=v[i]*step;
      const speed=s.angular.length();
      if(speed>1e-6){
        s.axis.copy(s.angular).divideScalar(speed);
        s.q.premultiply(s.turn.setFromAxisAngle(s.axis,speed*step)).normalize();
      }
    }
    const ceiling=shellBarrier(d,last);
    const m=poseHelmet(d);
    if(ceiling<Infinity){
      const overlap=shellBottom(d.mesh,m,null,-1)-ceiling+.002;
      if(overlap>0){
        p[1]-=overlap;m[13]-=overlap;
        s.neck=null;
        if(v[1]>0)v[1]*=-.34;
        s.angular.multiplyScalar(.81);
      }
    }
    let h=groundAt(p[0],p[2],last-.302,.016)+.003;
    if(p[1]>h+1.4*s.radius)continue;
    // A rolled mask can touch paving while its centre is over 25 cm
    // up. Use the shape bound above, including the tall mask filters.
    if(s.fx===undefined||Math.abs(p[0]-s.fx)+Math.abs(p[2]-s.fz)>.073||Math.abs(s.base-h)>.011||s.rest===11){
      const face=contactSurface(p[0],h+.037,p[2],verticalRay,.045);
      s.fx=p[0];s.fz=p[2];s.base=h;
      s.extra=face?.ny>.85?Math.max(0,face.y+.002-h):0;
    }
    h+=s.extra;
    s.low=shellBottom(d.mesh,m,s);
    const lift=h-s.low;
    if(lift<=0)continue;
    p[1]+=lift;m[13]+=lift;s.low=h;
    shellBounce(d,m,s.contact);
    // The closed sculpted helmet has broad cheeks it can rest on.
    const level=s.mask||Math.abs(m[5])>.915*s.scale.y;
    if(Math.abs(v[1])<.15&&v[0]*v[0]+v[2]*v[2]<(s.mask ? .0025 : .0009)&&s.angular.lengthSq()<(level ? .39 : .06)){
      if(++s.rest>=13){
        s.sleep=true;break;
      }
    }else s.rest=0;
  }
}
