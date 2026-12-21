// The arrow and the skeleton advance over the same simulation interval.
// Snapshot only while a shaft is in flight. A newly spawned, unloaded or
// teleported actor must not leave a collider along the route to its new pose.
const SHAFT_JOINTS=['head','core','a','b','hipL','knL','ftL','hipR','knR','ftR'];
const shaftJoints=()=>SHAFT_JOINTS.map(()=>[0,0,0]);
function sampleShotVolumes(dt){
  if(!PROJ.some(a=>!a.stuck))return;
  for(const z of ZOMBIES){
    if(z.dead||z.state==='drop'||z._ps!==STEPN.n-1)continue;
    const s=z.shotPose||(z.shotPose={joints:shaftJoints()});
    s.step=STEPN.n;s.x=z.x;s.y=z.y;s.z=z.z;s.limit=(.23+18*dt)**2;
    for(let j=0;j<SHAFT_JOINTS.length;j++){
      const p=z[SHAFT_JOINTS[j]],q=s.joints[j];
      q[0]=p[0];q[1]=p[1];q[2]=p[2];
    }
  }
}
// Unit time on one flight chord. Work in the moving endpoint's frame.
// The closest approach alone is too late to resolve a body against cover.
function shaftBall(p,q,a,b,r){
  const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2];
  const d=x*x+y*y+z*z-r*r;
  if(d<=0)return 0;
  const i=q[0]-b[0]-x,j=q[1]-b[1]-y,k=q[2]-b[2]-z;
  const f=-(x*i+y*j+z*k);
  if(f<=0)return Infinity;
  const aa=i*i+j*j+k*k,disc=f*f-aa*d;
  if(disc<0)return Infinity;
  const t=d/(f+Math.sqrt(disc));
  return t<=1?t:Infinity;
}
// Subdivide the quartic in Bernstein form. Same-sign control values
// certify whole intervals. Only the first entry strictly between the
// end planes is needed. Crossing either end plane inside the tube is
// already covered by that end's sphere. Stop well below a micrometre.
function shaftInterval(g,a,b,c,d,e,t,h){
  if(t>=g.stop||Math.min(a,b,c,d,e)>0)return Infinity;
  if(h<=1e-8||Math.max(a,b,c,d,e)<=0){
    const v=(g.v2*t+g.v1)*t+g.v0;
    const n=(g.n2*t+g.n1)*t+g.n0;
    return n>1e-20&&v>=0&&v<=n?t:Infinity;
  }
  const ab=(a+b)*.5,bc=(b+c)*.5,cd=(c+d)*.5,de=(d+e)*.5;
  const abc=(ab+bc)*.5,bcd=(bc+cd)*.5,cde=(cd+de)*.5;
  const left=(abc+bcd)*.5,right=(bcd+cde)*.5,mid=(left+right)*.5;
  const first=shaftInterval(g,a,ab,abc,left,mid,t,h*.5);
  return first<Infinity?first:shaftInterval(g,mid,right,cde,de,e,t+h*.5,h*.5);
}
const tubeAxis={};
function shaftTube(p,q,a,b,c,d,r){
  // Endpoints a,b move to c,d. Reject on a conservative swept box.
  for(let i=0;i<3;i++){
    if(Math.max(p[i],q[i])+r<Math.min(a[i],b[i],c[i],d[i])||
       Math.min(p[i],q[i])-r>Math.max(a[i],b[i],c[i],d[i]))return Infinity;
  }
  const stop=Math.min(shaftBall(p,q,a,c,r),shaftBall(p,q,b,d,r));
  if(stop===0)return stop;
  // Relative position U and segment M each vary linearly in t.
  // |U x M|^2 - r^2 |M|^2 is the signed test for the infinite tube.
  const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2];
  const i=q[0]-c[0]-x,j=q[1]-c[1]-y,k=q[2]-c[2]-z;
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
  const l=d[0]-c[0]-u,m=d[1]-c[1]-v,n=d[2]-c[2]-w;
  const g=tubeAxis;
  g.stop=stop;
  g.n0=u*u+v*v+w*w;g.n1=2*(u*l+v*m+w*n);g.n2=l*l+m*m+n*n;
  if(g.n0+g.n2<1e-20)return stop;
  g.v0=x*u+y*v+z*w;g.v1=x*l+y*m+z*n+i*u+j*v+k*w;g.v2=i*l+j*m+k*n;
  const ax=y*w-z*v,ay=z*u-x*w,az=x*v-y*u;
  const bx=y*n-z*m+j*w-k*v,by=z*l-x*n+k*u-i*w,bz=x*m-y*l+i*v-j*u;
  const cx=j*n-k*m,cy=k*l-i*n,cz=i*m-j*l;
  const r2=r*r;
  const f0=ax*ax+ay*ay+az*az-r2*g.n0;
  const f1=2*(ax*bx+ay*by+az*bz)-r2*g.n1;
  const f2=bx*bx+by*by+bz*bz+2*(ax*cx+ay*cy+az*cz)-r2*g.n2;
  const f3=2*(bx*cx+by*cy+bz*cz),f4=cx*cx+cy*cy+cz*cz;
  const first=shaftInterval(g,f0,f0+f1*.25,f0+f1*.5+f2/6,
    f0+f1*.75+f2*.5+f3*.25,f0+f1+f2+f3+f4,0,1);
  return Math.min(first,stop);
}
// A padded shoulder can extend ahead of the face. If a chord stops
// between the two, continue inside the shoulder until the face can
// actually be tested. A projection may only defer a decision. It
// cannot award damage. An earlier obstruction still stops the arrow.
const shotLook=[0,0,0];
function nearNeck(p,q,t,length,z,bodyRadius){
  const room=.30-(1-t)*length;
  if(room<=0||z.headless||segPointDist2(shotB[2],shotB[3],q)>=bodyRadius*bodyRadius)return false;
  for(let k=0;k<3;k++)shotLook[k]=q[k]+(q[k]-p[k])*room/length;
  const r=.19*z.scale*(z.type==='boss'?.8:1);
  return segPointDist2(q,shotLook,shotB[0])<r*r;
}
const shotA=shaftJoints(),shotB=shaftJoints(),shotAxis=[0,0,0],shotTip=[0,0,0];
function shotTrace(z,p,q,from,span,length,out){
  const s=z.shotPose,scale=z.scale;
  const sweep=s?.step===STEPN.n&&(s.x-z.x)**2+(s.y-z.y)**2+(s.z-z.z)**2<=s.limit;
  for(let j=0;j<SHAFT_JOINTS.length;j++){
    const b=z[SHAFT_JOINTS[j]],a=sweep?s.joints[j]:b;
    for(let k=0;k<3;k++){
      const diff=b[k]-a[k];
      shotA[j][k]=a[k]+from*diff;
      shotB[j][k]=shotA[j][k]+span*diff;
    }
  }
  const brute=z.type==='brute',boss=z.type==='boss';
  let t=z.headless?Infinity:shaftBall(p,q,shotA[0],shotB[0],.19*scale*(boss?.8:1));
  let ia=0,ib=0,part='head';
  if(boss){
    const core=shaftBall(p,q,shotA[1],shotB[1],.16*scale);
    if(core<t){t=core;ia=ib=1;part='core'}
  }
  // Keep the head preference at the neck and the Warden's chest target.
  const radius=(brute?.33:boss?.3:.24)*scale;
  const body=shaftTube(p,q,shotA[2],shotA[3],shotB[2],shotB[3],radius);
  if(body+(part==='head'?.3:.08)/length<t){t=body;part='body';ia=2;ib=3}
  for(let j=4;j<=8;j++){
    if(j===6)continue;
    const leg=shaftTube(p,q,shotA[j],shotA[j+1],shotB[j],shotB[j+1],(brute?.11:.085)*scale);
    if(leg+.008/length<t){t=leg;part='legs';ia=j;ib=j+1}
  }
  if(t===Infinity)return;
  const clear=out.t===Infinity;
  out.hold=false;
  if(t>=out.t)return;
  out.hold=clear&&part==='body'&&nearNeck(p,q,t,length,z,radius);
  out.t=t;out.part=part;out.z=z;
  // Keep flight on the ray. Carry only the wound into the current pose
  // so that a fast limb does not leave a floating shaft one step behind.
  let dot=0,norm=0;
  for(let k=0;k<3;k++){
    const x=lerp(shotA[ia][k],shotB[ia][k],t),y=lerp(shotA[ib][k],shotB[ib][k],t);
    const tip=lerp(p[k],q[k],t);
    shotAxis[k]=x;shotTip[k]=tip;
    dot+=(y-x)*(tip-x);norm+=(y-x)**2;
  }
  const u=norm>1e-15?clamp(dot/norm,0,1):0;
  const a=z[SHAFT_JOINTS[ia]],b=z[SHAFT_JOINTS[ib]];
  let centre=0;
  for(let k=0;k<3;k++){
    const axis=lerp(shotAxis[k],lerp(shotA[ib][k],shotB[ib][k],t),u);
    out.point[k]=shotTip[k]+lerp(a[k],b[k],u)-axis;
    centre+=(axis-shotTip[k])*(q[k]-p[k]);
  }
  for(let k=0;k<3;k++)out.point[k]+=centre/(length*length)*(q[k]-p[k]);
}
const shotMatch={t:Infinity,part:null,z:null,point:[0,0,0]};
