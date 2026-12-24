// Landmarks from the albedo and front depth of the matching bind pose, in mm.
// Midline X, half pupil spacing, eye height, left and right depths, bite Y/Z.
const LANDMARKS = {
  walker:[-28,31,203,99,99,143,122], runner:[-19,33,215,119,114,148,131],
  walker_dock:[-13,33,203,140,141,135,155], walker_vendor:[-19,33,209,85,88,146,104],
  brute:[-8,37,225,139,137,160,180], climber:[-24,29,211,91,92,142,108],
  spitter:[-16,29,217,134,136,149,157], screamer:[-15,30,223,105,107,148,114],
  boss:[-15,27,135,361,373,74,363], alpha:[-4,39,212,134,145,140,152]
};

// Build one extra head index buffer per scan. Only edges near the eye line
// and jaw are split. The full and far indices still point at the original
// vertices. Each edge uses the same split criterion on both sides of a seam.
function refineHead(name,geo,skel){
  const f=LANDMARKS[name], neck=skel.bones.find(b=>b.name==='neck');
  if(!f||!neck)return null;
  const C=new THREE.Vector3().setFromMatrixPosition(neck.matrixWorld);
  const {position:P,normal:N}=geo.attributes,idx=geo.index.array;
  const count=P.count,adj=new Map(),normals=[],region=new Uint8Array(count);
  const x=C.x+f[0]*.001,y=C.y+f[2]*.001,z=C.z+(f[3]+f[4])*.0005;
  // At UV cuts the same position often has several different normals. Weld
  // just the lighting basis, keeping the independent UVs and attachments.
  const v=new THREE.Vector3();
  for(let i=0;i<count;i++){
    const dx=P.getX(i)-x,dy=P.getY(i)-y,dz=P.getZ(i)-z;
    if(Math.abs(dx)>.114||Math.abs(dy)>.13||dz<-.128||dz>.079)continue;
    const key=P.getX(i)+'/'+P.getY(i)+'/'+P.getZ(i);
    if(!adj.has(key))adj.set(key,new THREE.Vector3());
    normals[i]=adj.get(key).add(v.fromBufferAttribute(N,i));
    region[i]=1;
  }
  for(const n of adj.values())n.normalize();
  for(let i=0;i<count;i++)if(region[i]){
    const n=normals[i];
    if(n.lengthSq()<.5){region[i]=0;continue}
    v.fromBufferAttribute(N,i).lerp(n,name==='alpha'?.91:.69).normalize();
    N.setXYZ(i,v.x,v.y,v.z);
  }
  const pairs=[],lookup=new Map(),full=[];
  const split=(a,b)=>{
    if(!region[a]||!region[b])return -1;
    const key=Math.min(a,b)*65536+Math.max(a,b);
    if(lookup.has(key))return lookup.get(key);
    const d=(P.getX(a)-P.getX(b))**2+(P.getY(a)-P.getY(b))**2+(P.getZ(a)-P.getZ(b))**2;
    if(d<.0073**2||d>.046**2)return -1;
    const ix=count+pairs.length/2;
    lookup.set(key,ix); pairs.push(a,b);return ix;
  };
  // A triangle with one or two refined edges needs a transition fan.
  function two(a,b,c,ab,bc){full.push(a,ab,c,ab,b,bc,ab,bc,c)}
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],b=idx[j+1],c=idx[j+2];
    const ab=split(a,b),bc=split(b,c),ca=split(c,a);
    if(ab>=0&&bc>=0&&ca>=0)full.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
    else if(ab>=0&&bc>=0)two(a,b,c,ab,bc);
    else if(bc>=0&&ca>=0)two(b,c,a,bc,ca);
    else if(ca>=0&&ab>=0)two(c,a,b,ca,ab);
    else if(ab>=0)full.push(a,ab,c,ab,b,c);
    else if(bc>=0)full.push(b,bc,a,bc,c,a);
    else if(ca>=0)full.push(c,ca,b,ca,a,b);
    else full.push(a,b,c);
  }
  const nVert=count+pairs.length/2;
  if(!pairs.length||nVert>65535)return null;
  for(const [key,src] of Object.entries(geo.attributes)){
    const k=src.itemSize,raw=new src.array.constructor(nVert*k);
    raw.set(src.array);
    const dst=new THREE.BufferAttribute(raw,k,src.normalized);
    for(let i=0;i<pairs.length;i+=2){
      const a=pairs[i],b=pairs[i+1],m=count+i/2;
      if(key==='position'){
        // Project the midpoint onto the endpoints' tangent planes, then
        // blend toward the linear midpoint at creases to avoid overshoot.
        const na=normals[a],nb=normals[b];
        v.set(P.getX(b)-P.getX(a),P.getY(b)-P.getY(a),P.getZ(b)-P.getZ(a));
        const t=.185*zEase(na.dot(nb),.35,.97);
        const sa=-t*v.dot(na),sb=t*v.dot(nb);
        v.multiplyScalar(.5).addScaledVector(na,sa).addScaledVector(nb,sb);
        dst.setXYZ(m,P.getX(a)+v.x,P.getY(a)+v.y,P.getZ(a)+v.z);
      }else if(key==='normal'){
        v.copy(normals[a]).add(normals[b]).normalize();
        dst.setXYZ(m,v.x,v.y,v.z);
      }else if(key==='uv'){
        dst.setXY(m,(src.getX(a)+src.getX(b))*.5,(src.getY(a)+src.getY(b))*.5);
      }else{
        // Discrete bone IDs must stay paired with the corresponding weights.
        for(let l=0;l<k;l++)raw[m*k+l]=raw[a*k+l];
      }
    }
    geo.setAttribute(key,dst);
  }
  // Blend the influences of both ends across the transition into the neck.
  const {skinIndex:id,skinWeight:w}=geo.attributes;
  for(let i=0;i<pairs.length;i+=2){
    const m=count+i/2,weights=new Map();
    for(let j=0;j<2;j++){
      const v=pairs[i+j];
      for(let k=0;k<4;k++){
        const joint=id.getComponent(v,k), amount=w.getComponent(v,k);
        if(amount>0)weights.set(joint,(weights.get(joint)||0)+amount);
      }
    }
    if(weights.size<2)continue;
    const ranked=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const sum=ranked.reduce((s,a)=>s+a[1],0);
    for(let k=0;k<4;k++){
      id.setComponent(m,k,ranked[k]?.[0]||0);
      w.setComponent(m,k,(ranked[k]?.[1]||0)/sum);
    }
  }
  const close=new THREE.BufferGeometry();
  for(const [key,attr] of Object.entries(geo.attributes))close.setAttribute(key,attr);
  close.setIndex(full);close.boundingSphere=geo.boundingSphere;
  return close;
}

function sculptFace(name,geo,skel) {
  if(!LANDMARKS[name])return null;
  const f=LANDMARKS[name].map(x=>x*.001), [cx,spacing,ey,zl,zr,my,mz]=f;
  const jaw=skel.bones.findIndex(b=>b.name==='jaw'),neck=skel.bones.findIndex(b=>b.name==='neck');
  if(jaw<0||neck<0)return null;
  const origin=new THREE.Vector3().setFromMatrixPosition(skel.bones[neck].matrixWorld);
  const {position:p,skinWeight:w,skinIndex:id,color}=geo.attributes;
  const g=(u,v)=>Math.exp(-u*u-v*v);
  for(let i=0;i<p.count;i++){
    const sx=p.getX(i)-origin.x-cx,x=Math.abs(sx),y=p.getY(i)-origin.y,z=p.getZ(i)-origin.z;
    const dx=x-spacing,dy=y-ey,dz=z-lerp(zl,zr,.5+.5*sx/spacing);
    // COLOR_0 was constant white. Store a continuous eye coordinate system
    // across triangle and UV boundaries, in units of 1 cm in the rest pose.
    const face=zEase(dz,-.068,-.021)*(1-zEase(x,.06,.096))*
      zEase(y,my-.09,my-.02)*(1-zEase(dy,.05,.104));
    // Negative weights mark actual loose strands, hood edges and jacket
    // hems. The head and torso under these surfaces remain pinned.
    let sway=0;
    if(name==='screamer'||name==='walker_vendor'||name==='runner'){
      sway=zEase(x,.059,.084)*(1-zEase(x,.123,.165))*zEase(y,-.25,-.105)*
        (1-zEase(y,.045,.196))*zEase(dz,-.108,-.036);
    }
    if(name==='walker'||name==='walker_dock'||name==='walker_vendor'){
      const hem=zEase(y,-.727,-.61)*(1-zEase(y,-.59,-.4))*zEase(x,.09,.154)*
        (1-zEase(x,.18,.221))*zEase(z,.025,.09);
      // A sleeve or fingertip can share these bind-space coordinates
      // with the hem. Only the trunk and skirt follow the loose fabric.
      const joint=id.getX(i);
      if(joint<5||joint>8)sway=Math.max(sway,.67*hem);
    }
    color.setXYZW(i,sx*3.1/spacing,dy*100,dz*100,sway>.01?-sway:face);
    if(!face)continue;
    const orbit=g(dx/.020,dy/.013),brow=g(dx/.028,(dy-.017)/.012);
    const cheek=g((x-.051)/.018,(dy+.044)/.021);
    const malar=g((x-.045)/.022,(dy+.020)/.014);
    const lip=g(x/.032,(y-my)/.007);
    const mask=name==='brute';
    const furrow=g((x-.015)/.004,(dy-.019)/.017);
    const nose=g(x/.009,(dy+.024)/.019),ala=g((x-.008)/.004,(dy+.036)/.004);
    const ridge=g((x-.025+(y-my)*.29)/.004,(y-my-.008)/.021);
    const amount=(.0058*brow-.0039*orbit+.0046*malar-.0087*cheek-.002*furrow+
      (mask?0:.0035*nose-.003*ala-.0018*ridge-.0016*lip)+.0019*Math.sign(sx)*cheek)*face;
    p.setZ(i,p.getZ(i)+amount);
    if(mask)continue;
    // Blend the lower face into the mandible. Exclude collar and nose.
    const a=zEase(my+.008-y,0,.023)*(1-zEase(x,.027,.069))*
      zEase(z-mz,-.058,-.019)*zEase(y-my,-.094,-.059);
    if(a>0){id.setXYZW(i,neck,jaw,0,0);w.setXYZW(i,1-a,a,0,0)}
  }
  return f;
}
// Measure the actual waveform once per decoded take. Use the same audio
// clock and playback rate as the spatial source, including a stolen voice.
const vocalShapes=new WeakMap();
function voiceShape(v,buffer,offset,duration,rate) {
  let reel=vocalShapes.get(buffer);
  if(!reel)vocalShapes.set(buffer,reel=new Map());
  let env=reel.get(offset);
  if(!env){
    const samples=buffer.getChannelData(0), n=Math.ceil(duration*50);
    env=new Float32Array(n);
    let peak=.00001;
    for(let i=0;i<n;i++){
      let sum=0;
      const lo=Math.floor((offset+i/50)*buffer.sampleRate),hi=Math.min(samples.length,lo+Math.floor(buffer.sampleRate/50));
      for(let j=lo;j<hi;j+=4)sum+=samples[j]*samples[j];
      env[i]=Math.sqrt(sum);peak=Math.max(peak,env[i]);
    }
    for(let i=0;i<n;i++)env[i]=Math.sqrt(env[i]/peak);
    reel.set(offset,env);
  }
  v.env=env;v.rate=rate;v.z.voice=v;
}
// Same oscillator as the planted walk and the attack clip. Pressure
// falls in two pulses as the harness takes the load. The smaller vent
// on the way up precedes the first long stride out of the stagger.
function maskPressure(z,r,time){
  if(z.dead||z.headless||z.jawGone||z.sleep>0)return 0;
  const left=z.braceEnd-GAME.playT;
  if(left>0){
    const t=z.braceTime-left;
    return zEase(t,.132,.216)*(1-zEase(t,.256,.47))+
      .59*zEase(t,.467,.551)*(1-zEase(t,.587,.76))+
      .71*zEase(.56-left,0,.178)*(1-zEase(.56-left,.234,.525));
  }
  const phase=time*2.1*z.breath+z.seed;
  const lift=r.driven?phase+.35*Math.sin(phase*.37):time*1.9*z.breath+z.seed;
  return .39*Math.max(0,Math.sin(lift-.38))**6;
}
// Emit on positive simulation steps only. A mirror, a shadow draw or
// a repeated render of an unchanged pose must never double the breath.
function valveMist(z,r,dt){
  if(!(dt>0&&r.valve>.01)||GAME.state!=='playing'||z.labClip||z.dead||z.headless||z.jawGone)return;
  const d2=(z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2;
  if(d2>25*25)return;
  const wet=Math.min(1,WX.precip*.94+WX.snow*.87+WX.wet*.31);
  const power=r.valve,cold=.1+.9*wet,fade=1-zEase(d2,256,625);
  if(fade*cold<.16)return;
  // Inherit the downward velocity of the animated seal. Leaving
  // the condensate at rest would obscure the face as the knees buckle.
  const y=r.B.neck.matrixWorld.elements[13];
  const fall=clamp((y-(z.valveY??y))/dt,-2.78,0);
  z.valveY=y;
  z.breathMist=(z.breathMist||0)+Math.min(.075,dt)*60*power*fxBudget()*fade;
  if(z.breathMist<1)return;
  const f=r.mz.face,M=r.B.neck.matrixWorld.elements;
  const tint=r.mistTint||(r.mistTint=[0,0,0]),out=r.vent||(r.vent=[0,0,0]);
  for(let i=0;i<3;i++)tint[i]=.144+THEME.fog[i]*.8+THEME.ambHi[i]*.81+THEME.sun[i]*.097;
  // A single exhaust valve between the two intakes. The baffle
  // splits the flow out and down, clear of the eyes.
  while(z.breathMist>=1){
    z.breathMist--;
    const side=z.draftSide=-(z.draftSide||1),x=side*fxRange(.01,.021);
    M4.pt(M,f[0]+x,f[5]+fxRange(-.017,-.003),f[6]+.015,out);
    const dx=side*fxRange(.25,.6),dy=fxRange(-.81,-.49),dz=fxRange(.78,1.16);
    const speed=.52+.67*power;
    const vel=k=>(M[k]*dx+M[k+4]*dy+M[k+8]*dz)*speed;
    fxVapour(out[0],out[1],out[2],vel(0)+.64*(z.mvx||0),fall+Math.min(-.52,vel(1)),
      vel(2)+.64*(z.mvz||0),fxRange(.26,.43),.086,1.01,tint,cold*(.306+.328*power)*fade);
  }
}
function animateFace(z,r,time,dt) {
  const f=r.mz.face, B=r.B;
  const v=z.voice, speaking=v&&v.pool.has(v);
  const voice=speaking?v.env[Math.floor((AUD.now()-v.start)*v.rate*50)]||0:0;
  const profile=INJURY[r.mz.name], cycle=time*z.breath*(z.type==='runner'?5.8:3.15)+z.seed;
  const breath=.5+.5*Math.sin(cycle+.32*Math.sin(cycle*.37));
  const bite=z.state==='attack'?zEase(z.atkT,.06,.43)*(1-zEase(z.atkT,.58,.83)):0;
  const flinch=Math.min(1,Math.abs(z.R.h)*2.4+z.flinch);
  const near=1-zEase(Math.hypot(z.x-PLAYER.x,z.z-PLAYER.z),.75,4);
  // A latched bite owns the jaw: wide as the head comes in, shut on contact.
  const gape=biteGape(z);
  const tension=gape>=0?gape:clamp(Math.max(voice,(z.jaw||0)*.86,bite,z.state==='roar'?1:0,flinch*.63),0,1);
  const want=z.dead?.115:.013+(.033*breath+.007*Math.sin(cycle*2.1)+near*.023)*profile[6]+profile[7]*tension;
  const dtEye=1-Math.exp(-dt*(z.type==='runner'?14.7:9));
  r.gazeStep=dtEye;
  const period=3.5+2.9*(.5+.5*Math.sin(z.seed*3.9)), t=(time+z.seed)%period;
  // Faster downward stroke, a short hold, then a slow reopening.
  // Rain and exertion narrow the lid independently of the eyeball.
  const rain=z.covered?0:WX.precip*(1-WX.snow);
  const squint=.057*tension+.083*rain+.041*(.5+.5*Math.sin(cycle*1.37));
  const close=k=>Math.max(squint,flinch*.76,
    zEase(t-k,.098,.174)*(1-zEase(t-k,.213,.365)));
  r.leftLid=z.dead?.66:close(0);
  r.rightLid=z.dead?.91:close(.023+.019*Math.sin(z.seed));
  r.urge=tension;
  r.open=lerp(r.open??want,want,1-Math.exp(-dt*27));
  r.valve=r.mz.name==='brute'?maskPressure(z,r,time):0;
  const a=r.open+.117*r.valve;
  driveFabric(z,r,time,dt);
  // The imported jaw pivot sits below the chin. Rotate about the ear instead.
  const h=f[5]+.046-r.mz.jaw.y,d=f[6]-.081-r.mz.jaw.z;
  B.jaw.position.set(r.mz.jaw.x,r.mz.jaw.y+h*(1-Math.cos(a))+d*Math.sin(a),r.mz.jaw.z+d*(1-Math.cos(a))-h*Math.sin(a));
  B.jaw.quaternion.copy(qEuler(a,0,0));
  if(!z.dead){
    addRot(B.neck,-.042*tension,0,.025*tension*Math.sin(z.seed));
    B.neck.scale.y*=1+.021*tension;
    addRot(B.neck,-.015*breath,.018*Math.sin(z.seed*19)*flinch,-.012*Math.sin(cycle*.43));
    addRot(B.jaw,0,.036*tension*Math.sin(z.seed),.021*breath*Math.sin(z.seed*5));
  }
}
// The camera target is projected into neck space after the head turn. Both
// eyes track the residual angle. Eyelid travel follows the animated neck
// basis and remains in mesh space for colour and shadow passes.
function focusEyes(z,r,eyes,dying,time){
  const M=r.B.neck.matrixWorld.elements,p=r.u.uPE.value;
  const target=z.signal||PLAYER;
  const vx=target.x-M[12],vy=(z.signal?ALARM.y:PLAYER.y+PLAYER.eyeH)-M[13],vz=target.z-M[14];
  const dist=Math.max(.1,Math.hypot(vx,vy,vz)*z.scale);
  const track=dying||(!z.los&&!z.signal)||z.headless?0:1;
  const local=k=>(M[k]*vx+M[k+1]*vy+M[k+2]*vz)/dist;
  const boss=z.type==='boss',alpha=r.mz.name==='alpha';
  const calm=dying?0:boss?.22:z.elite||alpha?.12:.034;
  const active=Math.max(calm,rouseAmount(z)*ROUSE.glow*(.8+.2*Math.sin(time*9+z.seed)));
  // Simulation owns the gaze clock. Extra shadow passes, paused
  // replays and a second draw at the same tick must not advance it.
  const lag=r.gazeStamp===r.poseN?0:r.gazeStep??1;
  r.gazeStamp=r.poseN;
  const twitch=Math.pow(Math.max(0,Math.sin(time*4.7+z.seed)),55);
  const centre=track*clamp(.052*z.scale/dist,0,.093);
  const seek=.121*Math.sin(time*2.2+z.seed)*Math.cos(time*3.95);
  r.gx=lerp(r.gx??0,track?clamp(local(0)*.94,-.34,.34):dying?0:seek,lag);
  r.gy=lerp(r.gy??0,track?clamp(local(4)*.72,-.147,.16):dying?.072:-.044,lag);
  r.u.uPS.value[9].set(dying?0:.037*twitch-centre,.018*Math.sin(time*1.8+z.seed),r.urge||0);
  const root=r.mesh.matrixWorld.elements,inv=1/(z.scale*z.scale);
  const up=k=>(root[k]*M[4]+root[k+1]*M[5]+root[k+2]*M[6])*inv;
  for(let i=0;i<2;i++){
    const blink=i?r.rightLid:r.leftLid;
    p[8+i].set(up(0),up(4),up(8)).multiplyScalar(blink||0);
  }
  p[3].set(r.gx,r.gy,active);
  p[4].set(boss?1.08:alpha?1.12:z.type==='climber'?1.04:.97,
    Math.sin(z.seed*6.17)>.28?.84:.21,dying?0:1);
  p[5].set(...eyes);
  p[6].set(r.clothX,r.clothY,r.clothZ);
}

// Critically damped attachment response in actor space. Using the
// closed-form step avoids oscillation when distant poses are sampled
// more sparsely. Rain adds drag, turning pulls a loose hem sideways.
function driveFabric(z,r,time,dt){
  if(!dt)return;
  const wet=z.damp??WX.wet,m=z.motion;
  const scale=z.dead?.12:z.covered?.094:1;
  const s=Math.sin(z.yaw),c=Math.cos(z.yaw),rate=17.8-wet*4.6;
  const flutter=1+.246*Math.sin(time*5.7+z.x*.39+z.z*.28);
  const x=WX.flowX*scale*.0139*flutter-clamp(z.mvx||0,-7,7)*.003;
  const z0=WX.flowZ*scale*.0139*flutter-clamp(z.mvz||0,-7,7)*.003;
  const heel=z.dead?0:(m?.strike||0);
  const turn=clamp((m?.turn||0)*-.0038,-.017,.017);
  const hit=Math.min(.017,Math.abs(z.R.h)*.028);
  const a=clamp(x*c-z0*s+turn+heel*.21,-.031,.031);
  const b=clamp(Math.abs(heel)*.33+Math.sin(time*8.2+z.seed)*scale*.0033,-.009,.013);
  const d=clamp(x*s+z0*c-hit,-.036,.027);
  const dx=r.clothX-a,dy=r.clothY-b,dz=r.clothZ-d;
  const vx=r.clothVX+rate*dx,vy=r.clothVY+rate*dy,vz=r.clothVZ+rate*dz;
  const k=Math.exp(-dt*rate);
  r.clothX=a+(dx+dt*vx)*k;r.clothVX=(r.clothVX-rate*dt*vx)*k;
  r.clothY=b+(dy+dt*vy)*k;r.clothVY=(r.clothVY-rate*dt*vy)*k;
  r.clothZ=d+(dz+dt*vz)*k;r.clothVZ=(r.clothVZ-rate*dt*vz)*k;
}
