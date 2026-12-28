// Marks use the existing instanced decal batches. Keep a separate random
// sequence so a wet footstep never changes a spawn or arrow roll.
function shelteredAt(x,y,z) {
  const index=WORLD_INDEX,S=index.cell;
  const roofs=index.ready?index.roofs.get(worldCellKey(Math.floor(x/S),Math.floor(z/S))):weatherRoofs();
  if(!roofs)return false;
  for(const q of roofs)if(x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1&&y<q.y1)return true;
  return false;
}
function lensUnderRoof(x,y,z){
  if(shelteredAt(x,y,z))return true;
  const index=WORLD_INDEX,S=index.cell;
  const boxes=index.ready?index.boxes.get(worldCellKey(Math.floor(x/S),Math.floor(z/S))):WORLD.boxes;
  if(!boxes)return false;
  for(const b of boxes)if(b.y0>y&&b.y0<y+14&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)return true;
  return false;
}
function mark(x,y,z,w,h,rot,wall=false,kind=0){
  if(!Number.isFinite(x+y+z)||Math.abs(x-PLAYER.x)>85||Math.abs(z-PLAYER.z)>85)return;
  const m=M4.trs(new Float32Array(16),x,y,z,wall?0:-Math.PI/2,rot,0,w,h,1);
  const d={x,z,m,t:0,v:kind,cover:shelteredAt(x,y,z),wash:0};
  if(DECALS.length>=DECAL_CAP)DECALS.shift();
  DECALS.push(d);
  return d;
}
function floorStain(x,y,z,r) {
  return mark(x,groundAt(x,z,y,.012)+.034,z,r*2,r*2,fxRange(0,TAU),false,Math.floor(fxRand()*4));
}
function sprayWall(hit,dir,size){
  const [x,y,z]=hit;
  const t=rayWorld(x,y,z,...dir,3.8);
  if(t===null||t<.025)return;
  const px=x+t*dir[0],py=y+t*dir[1],pz=z+t*dir[2];
  const [boxes]=worldCandidates(px-.04,px+.04,pz-.04,pz+.04);
  for(const a of boxes){
    if(py<a.y0+.04||py>a.y1-.04||px<a.x0-.01||px>a.x1+.01||pz<a.z0-.01||pz>a.z1+.01)continue;
    const nx=Math.abs(px-a.x0)<.002?-1:Math.abs(px-a.x1)<.002?1:0;
    const nz=Math.abs(pz-a.z0)<.002?-1:Math.abs(pz-a.z1)<.002?1:0;
    if(!nx&&!nz)continue;
    const width=nx?Math.min(pz-a.z0,a.z1-pz):Math.min(px-a.x0,a.x1-px);
    const radius=Math.min(size,width,py-a.y0,a.y1-py);
    if(radius>.05)mark(px+nx*.016,py,pz+nz*.016,radius*1.65,radius*2,Math.atan2(nx,nz),true,2);
    return;
  }
}
// Resolve a hit on the visible skin. Project the struck part into shaft
// space once. Intersect it along Z, or seat a grazing shot on the nearest
// silhouette edge. All LODs share the three vertex addresses and weights.
const entryV=new THREE.Vector3();
const ENTRY={
  space:new THREE.Matrix4(),bind:new THREE.Matrix4(),turn:new THREE.Matrix4(),
  palette:new Float64Array(0),points:new Float32Array(0),marks:new Uint32Array(0),step:0
};
// The dense body keeps no copy of its vertices here. It begins with the close mesh's own, so ask that one.
function bodySkin(mesh){return mesh.geometry.userData.scan||mesh.geometry}
function prepareEntry(mesh,p,dir){
  const sk=mesh.skeleton,E=ENTRY,n=bodySkin(mesh).attributes.position.count;
  if(E.marks.length<n){
    E.points=new Float32Array(n*3);
    E.marks=new Uint32Array(n);
  }
  if(!(E.step=(E.step+1)>>>0)){E.marks.fill(0);E.step=1}
  const [x,y,z]=dir,s=Math.hypot(x,z);
  const u=s>1e-7?z/s:1,v=s>1e-7?-x/s:0;
  const a=y*v,b=z*u-x*v,c=-y*u;
  E.space.set(u,0,v,-u*p[0]-v*p[2],
    a,b,c,-a*p[0]-b*p[1]-c*p[2],
    x,y,z,-x*p[0]-y*p[1]-z*p[2],0,0,0,1);
  if(E.palette.length<sk.bones.length*16)E.palette=new Float64Array(sk.bones.length*16);
  for(let j=0;j<sk.bones.length;j++){
    E.bind.multiplyMatrices(sk.boneInverses[j],mesh.bindMatrix);
    E.turn.multiplyMatrices(E.space,sk.bones[j].matrixWorld);
    E.turn.multiply(E.bind).toArray(E.palette,j*16);
  }
}
function entryVertex(i,p,id,w){
  const {points:q,palette:m,marks,step}=ENTRY;
  if(marks[i]===step)return;
  marks[i]=step;
  const j=i*3,x=p[j],y=p[j+1],z=p[j+2];
  let u=0,v=0,d=0;
  for(let k=i*4;k<i*4+4;k++){
    const gain=w[k];if(!gain)continue;
    const t=id[k]*16;
    u+=gain*(m[t]*x+m[t+4]*y+m[t+8]*z+m[t+12]);
    v+=gain*(m[t+1]*x+m[t+5]*y+m[t+9]*z+m[t+13]);
    d+=gain*(m[t+2]*x+m[t+6]*y+m[t+10]*z+m[t+14]);
  }
  q[j]=u;q[j+1]=v;q[j+2]=d;
}
function entryRim(q,i,j,k,best){
  const x=q[i],y=q[i+1],u=q[j]-x,v=q[j+1]-y;
  const h=u*u+v*v;
  if(h<1e-18)return;
  const t=clamp(-(x*u+y*v)/h,0,1),r=(x+u*t)**2+(y+v*t)**2;
  if(r>=best.r)return;
  const d=lerp(q[i+2],q[j+2],t);
  if(d<best.lo||d>best.hi)return;
  best.r=r;best.i=i;best.j=j;best.k=k;
  best.u=1-t;best.v=t;best.d=d;
}
function surfaceEntry(z,hit,dir,part){
  const r=z.rig;
  if(!r?.mz)return null;
  const m=r.mesh,g=bodySkin(m),A=g.attributes,idx=g.index.array;
  const p=A.position.array,id=A.skinIndex.array,w=A.skinWeight.array,F=A.part.array;
  const face=part==='head',leg=part==='legs';
  prepareEntry(m,hit,dir);
  const q=ENTRY.points;
  const best={r:Infinity,d:Infinity,lo:-.39*z.scale,hi:.21*z.scale};
  for(let t=0;t<idx.length;t+=3){
    const x=idx[t],y=idx[t+1],zv=idx[t+2],tag=F[x];
    if(face?(tag!==5&&tag!==6):leg?(tag!==3&&tag!==4):tag>2)continue;
    entryVertex(x,p,id,w);entryVertex(y,p,id,w);entryVertex(zv,p,id,w);
    const i=x*3,j=y*3,k=zv*3;
    const a=q[j]*q[k+1]-q[k]*q[j+1];
    const b=q[k]*q[i+1]-q[i]*q[k+1];
    const c=q[i]*q[j+1]-q[j]*q[i+1];
    const det=a+b+c;
    if(det>=-1e-14)continue;
    if(a<=0&&b<=0&&c<=0){
      const d=(a*q[i+2]+b*q[j+2]+c*q[k+2])/det;
      if(d<best.lo||d>best.hi||best.r===0&&d>=best.d)continue;
      best.r=0;best.d=d;best.i=i;best.j=j;best.k=k;
      best.u=a/det;best.v=b/det;
    }else if(best.r>0){
      if(a>0)entryRim(q,j,k,i,best);
      if(b>0)entryRim(q,k,i,j,best);
      if(c>0)entryRim(q,i,j,k,best);
    }
  }
  if(!Number.isFinite(best.r))return null;
  return {points:[best.i/3,best.j/3,best.k/3],bary:[best.u,best.v,1-best.u-best.v]};
}
// The clamp follows the triangle. Carry the shaft's direction with
// the same blend of bones. A sleeve can turn away from the ribcage.
function pinShaft(z,w,p,hit,dir,flight,speed){
  const s=w.surface;
  const drive=clamp((speed/104)**2,.08,1.3);
  const depth=w.medium==='plate'?.013+.024*drive:
    w.part==='head'?.062+.082*drive:w.part!=='body'?.038+.064*drive:
    w.medium==='cloth'?.043+.108*drive:.066+.114*drive;
  if(!s){w.embed=depth;return}
  const x=p[0]-hit[0],y=p[1]-hit[1],b=p[2]-hit[2];
  const h=x*dir[0]+y*dir[1]+b*dir[2];
  const u=x-dir[0]*h,v=y-dir[1]*h,l=b-dir[2]*h;
  // On a glancing contact the tip seats shallowly and the tail
  // finishes on the line it was following at the instant of impact.
  const skid=Math.hypot(u,v,l);
  w.embed=lerp(depth,Math.min(.022,depth),smooth(skid/.034));
  const free=ARROW_LEN-w.embed,span=Math.sqrt(Math.max(.01,free*free-skid*skid));
  const D=[dir[0]*span+u,dir[1]*span+v,dir[2]*span+l];
  const m=z.rig.mesh,A=bodySkin(m).attributes;
  const bones=m.skeleton.bones;
  const support=new Map();
  for(let j=0;j<3;j++)for(let k=0;k<4;k++){
    const id=4*s.points[j]+k;
    const a=A.skinWeight.array[id]*s.bary[j];
    if(a<=0)continue;
    const i=A.skinIndex.array[id];
    support.set(i,(support.get(i)||0)+a);
  }
  const inv=M4.create();
  w.hold=[];
  for(const [i,weight] of support){
    if(weight<1e-5||!M4.invert(inv,bones[i].matrixWorld.elements))continue;
    const d=M4.dir(inv,...D,[0,0,0]),t=M4.dir(inv,...(flight?.up||SHAFT_UP),[0,0,0]);
    w.hold.push({i,weight,d,t});
  }
}
const pinDir=[0,0,0],pinUp=[0,0,0],pinLocal=[0,0,0];
function aimEmbeddedShaft(z,w){
  if(w.hold?.length&&w.surface.rig===z.rig.mz){
    pinDir.fill(0);pinUp.fill(0);
    for(const q of w.hold){
      const matrix=z.rig.mesh.skeleton.bones[q.i].matrixWorld.elements;
      M4.dir(matrix,...q.d,pinLocal);
      for(let j=0;j<3;j++)pinDir[j]+=q.weight*pinLocal[j];
      M4.dir(matrix,...q.t,pinLocal);
      for(let j=0;j<3;j++)pinUp[j]+=q.weight*pinLocal[j];
    }
    if(Math.hypot(...pinDir)>.02)return;
  }
  const m=zFrame(z,w.part);
  M4.dir(m,...w.ld,pinDir);
  M4.dir(m,...(w.lu||SHAFT_UP),pinUp);
}

// Pivot a slung shaft at its entry when a bent knee or falling body
// would put the fletching through the street. Sample the support under
// the nock, including landings. Preserve the shaft length and azimuth.
function shaftBed(z,w,at){
  const free=ARROW_LEN-(w.embed??.175);
  const inv=1/(Math.hypot(...pinDir)||1);
  const x=pinDir[0]*inv,y=pinDir[1]*inv,v=pinDir[2]*inv;
  if(at[1]-y*free>(z.floor||0)+.39||z.sink>.025)return -Infinity;
  const tx=at[0]-x*free,tz=at[2]-v*free;
  let base=groundAt(tx,tz,at[1]-.32,.021);
  // The visible tiles sit above the broad collision floor. Reuse
  // the last patch as the shaft comes to rest.
  if(at[1]-y*free<base+.16){
    if(w.tx===undefined||w.base!==base||Math.abs(w.tx-tx)+Math.abs(w.tz-tz)>.038){
      const face=contactSurface(tx,base+.04,tz,verticalRay,.052);
      w.tx=tx;w.tz=tz;w.base=base;
      w.tile=face?.ny>.8?Math.max(base,face.y):base;
    }
    base=w.tile;
  }
  const bed=base+.020;
  const rise=clamp((at[1]-bed)/free,-1,1);
  if(y>rise){
    const h=Math.hypot(x,v),k=Math.sqrt(1-rise*rise);
    pinDir[0]=h>1e-7?x*k/h:Math.sin(z.yaw)*k;
    pinDir[1]=rise;
    pinDir[2]=h>1e-7?v*k/h:Math.cos(z.yaw)*k;
  }
  return bed;
}
function entryPosition(z,w,out){
  const anchor=w.surface,m=z.rig?.mesh;
  if(!anchor||!m||anchor.rig!==z.rig.mz){
    M4.pt(zFrame(z,w.part),w.lp[0],w.lp[1],w.lp[2],out);return out;
  }
  out[0]=out[1]=out[2]=0;
  for(let j=0;j<3;j++){
    m.getVertexPosition(anchor.points[j],entryV).applyMatrix4(m.matrixWorld);
    out[0]+=anchor.bary[j]*entryV.x;out[1]+=anchor.bary[j]*entryV.y;out[2]+=anchor.bary[j]*entryV.z;
  }
  return out;
}
function impactMedium(z,part){
  if(z.type==='brute'&&(part==='body'||part==='head'&&wearsHelmet(z)))return 'plate';
  if((part==='body'&&(!z.bare||z.rig?.mz)||part==='legs')&&(z.type==='walker'||z.type==='runner'))return 'cloth';
  return 'flesh';
}
function arrowContact(z,part,hit,dir,a,speed,medium=impactMedium(z,part)){
  const side=(hit[0]-z.x)*Math.cos(z.yaw)-(hit[2]-z.z)*Math.sin(z.yaw);
  const k=clamp(speed/104,.35,1.5)*(z.type==='boss'?.18:z.type==='brute'?.5:1);
  const height=clamp((hit[1]-z.y)/z.scale,.1,1.95);
  z.R.rv+=clamp((dir[0]*Math.cos(z.yaw)-dir[2]*Math.sin(z.yaw))*(height-.84)*4.6,-4,4)*k;
  z.R.yv+=clamp(side*dir[2]*6,-2,2)*k;
  if(part==='head')z.R.hv-=k*dir[1]*3;
  z.snapAt=GAME.time;z.snapForce=k;z.snapSide=Math.sign(side)||1;
  if(medium!=='plate'){
    z.bleedUntil=GAME.time+6;
    sprayWall(hit,dir,(.23+.31*k)*(medium==='cloth'?.63:1));
  }
  let bone=part==='head'?'head':'body';
  if(part==='legs'&&z.rig){
    let best=Infinity;
    for(const s of LEG_SIDES){
      for(const [key,p,q] of [['hip',z['hip'+s],z['kn'+s]],['knee',z['kn'+s],z['ft'+s]]]){
        const d=segPointDist2(p,q,hit);
        if(d<best){bone=key+s;best=d}
      }
    }
  }
  // The sweep provides a point at the capsule axis depth in the final
  // pose. Back up to the entry side before binding the wound.
  const depth=(part==='head'?.096:part==='legs'?.054:part==='core'?0:.123)*z.scale;
  const loc=localize(z,bone,hit.map((v,i)=>v-dir[i]*depth),dir,a.flight?.up);
  if(!loc)return;
  const surface=surfaceEntry(z,hit,dir,part);
  if(surface)surface.rig=z.rig.mz;
  const wound={surface,part:bone,lp:loc.lp,ld:loc.ld,lu:loc.lu,spin:shaftSpin(a),type:a.type,since:GAME.time,medium,force:k};
  const cuts=z.cuts||(z.cuts=[]);
  if(cuts.length===3)cuts.shift();
  cuts.push(wound);
  if(a.type!==3&&a.type!==2&&a.type!==AT.SCATTER&&a.type!==AT.FROST&&z.stuck.length<8)z.stuck.push(wound);
  const at=entryPosition(z,wound,[]);
  pinShaft(z,wound,at,hit,dir,a.flight,speed);
  bindWound(z,wound);
  return at;
}
// Where the wound sits on the unposed scan, and which way is down across
// the skin there at the moment of the hit. Blood is drawn in that frame,
// so it stays with the skin through every pose and never crosses to a
// limb that only happens to be near.
// Metres on a body of scale 1, at rest and per unit of the arrow's force: how far a wound soaks and how far it
// runs, in cloth and on skin. Seconds for the soak to spread, the run to lengthen and the blood to start and finish drying.
const SEEP={soak:{cloth:[.06,.05],flesh:[.03,.02]},run:{cloth:[.1,.1],flesh:[.2,.16]},spread:1.5,flow:3.2,dryFrom:5,dryOver:22};
const seepInv=M4.create(),seepBind=M4.create(),seepLocal=[0,0,0],seepDir=[0,0,0];
function bindWound(z,w){
  const s=w.surface,m=z.rig?.mesh;
  if(!s||!m||s.rig!==z.rig.mz)return;
  const A=bodySkin(m).attributes,P=A.position.array,N=A.normal.array,bones=m.skeleton.bones,rest=m.skeleton.boneInverses;
  const at=[0,0,0],n=[0,0,0],g=[0,0,0];
  for(let j=0;j<3;j++){
    const v=3*s.points[j],b=s.bary[j];
    for(let c=0;c<3;c++){at[c]+=b*P[v+c];n[c]+=b*N[v+c]}
    for(let k=0;k<4;k++){
      const id=4*s.points[j]+k,weight=A.skinWeight.array[id]*b;
      if(weight<=0)continue;
      const i=A.skinIndex.array[id];
      if(!M4.invert(seepInv,bones[i].matrixWorld.elements)||!M4.invert(seepBind,rest[i].elements))continue;
      M4.dir(seepInv,0,-1,0,seepLocal);M4.dir(seepBind,...seepLocal,seepDir);
      const size=Math.hypot(...seepDir)||1;
      for(let c=0;c<3;c++)g[c]+=weight*seepDir[c]/size;
    }
  }
  const nl=Math.hypot(...n)||1;for(let c=0;c<3;c++)n[c]/=nl;
  const gl=Math.hypot(...g);
  if(gl<1e-4){g[0]=0;g[1]=-1;g[2]=0}else for(let c=0;c<3;c++)g[c]/=gl;
  // Blood follows the surface. Level skin holds a pool and no run.
  const into=g[0]*n[0]+g[1]*n[1]+g[2]*n[2];
  const run=[g[0]-n[0]*into,g[1]-n[1]*into,g[2]-n[2]*into],slope=Math.hypot(...run);
  if(slope<.05){run[0]=n[1];run[1]=-n[0];run[2]=0;if(Math.hypot(...run)<.05){run[0]=0;run[1]=n[2];run[2]=-n[1]}}
  const rl=Math.hypot(...run);for(let c=0;c<3;c++)run[c]/=rl;
  w.bind={at,run,side:[run[1]*n[2]-run[2]*n[1],run[2]*n[0]-run[0]*n[2],run[0]*n[1]-run[1]*n[0]],slope:slope<.05?0:slope};
}
function syncSeep(z,r){
  const u=r.u,hurt=z.hurt||0;
  for(let i=0;i<3;i++){
    const w=z.cuts?.[i],b=w?.bind,M=u.uMarks.value,K=M[12+i];
    if(!b||w.surface.rig!==r.mz||w.medium==='plate'||w.part==='head'&&z.headless){K.set(0,0,0);M[3+i].set(0,-200,0);continue}
    const age=Math.max(0,GAME.time-w.since),kind=w.medium==='cloth'?'cloth':'flesh',f=clamp(w.force??1,.35,1.5);
    // It stops running once the body is down: down is no longer down.
    const dead=z.state==='dying'?z.dieT||0:0,lived=Math.max(0,age-dead)+Math.min(dead,.4);
    const soak=SEEP.soak[kind],flow=SEEP.run[kind];
    K.set((flow[0]+flow[1]*f)*(1-Math.exp(-lived/SEEP.flow))*b.slope*(1+.5*hurt),
      (soak[0]+soak[1]*f)*(.4+.6*(1-Math.exp(-lived/SEEP.spread)))*(1+.35*hurt),
      1-smooth((age-SEEP.dryFrom)/SEEP.dryOver));
    M[3+i].fromArray(b.at);M[6+i].fromArray(b.run);M[9+i].fromArray(b.side);
  }
}
const woundPos=[0,0,0];
function syncWounds(z,r) {
  // The textured branch has no per-part emission. Reuse its first three
  // vectors for entry positions instead of binding another skeleton block.
  for(let i=0;i<3;i++){
    const w=z.cuts?.[i],out=r.u.uPE.value[i];
    if(!w||w.part==='head'&&(z.headless||w.medium==='plate'&&z.helmetGone)){out.set(0,-200,0);continue}
    entryPosition(z,w,woundPos);
    // The sign of the age selects a chipped plate in the same three
    // uniform slots as tissue. A removed helmet takes its mark with it.
    const age=Math.max(0,GAME.time-w.since);
    r.u.uPE.value[7].setComponent(i,w.medium==='plate'?-age-1:age);
    out.set(...woundPos);
  }
  r.u.uDamp.value=z.damp??WX.wet;
  syncSeep(z,r);
}
// Protect a fresh arrow strike from a group of running feet. Reuse
// the farthest fading wake first. No view change can move a contact.
const stepRings=Array.from({length:4},()=>({
  origin:uniform(new THREE.Vector4(0,0,-10,0)),drive:uniform(new THREE.Vector4())
}));
function disturbFilm(x,y,z,dx,dz,power){
  const arrow=power<0;
  let pick=0,weak=Infinity;
  for(let i=1;!arrow&&i<stepRings.length;i++){
    const v=stepRings[i].origin.value,age=GAME.time-v.z;
    if(age>=.641||age<0){pick=i;weak=-1;break}
    const d=(v.x-PLAYER.x)**2+(v.y-PLAYER.z)**2;
    const score=(.641-age)/(1+.136*d);
    if(score<weak){pick=i;weak=score}
  }
  if(!arrow&&weak>.62/(1+.136*((x-PLAYER.x)**2+(z-PLAYER.z)**2)))return;
  const slot=stepRings[pick],len=Math.hypot(dx,dz);
  const inv=len>.001?1/len:0;
  slot.origin.value.set(x,z,GAME.time,y);
  slot.drive.value.set(dx*inv,dz*inv,arrow?.49*len:.611,power);
}
function wetStep(x,y,z,yaw,body=null,side=1){
  if((x-PLAYER.x)**2+(z-PLAYER.z)**2>225)return;
  const inside=shelteredAt(x,y,z);
  if(body&&body.bleedUntil>GAME.time&&fxRand()<.62){
    if(body.crawl||body.lame)mark(x,y+.034,z,.114,.52,yaw,false,1);
    else mark(x,y+.034,z,.148,.29,yaw,false,4);
  }
  const basin=inBasin(x,y,z),flooded=basin||waterAt(x,z);
  if(!flooded){placeTread(x,y,z,yaw,body,side,inside);scuffWindfall(x,y,z,body)}
  if(inside||(!flooded&&(WX.wet<.61||THEME.rain<.2||WX.cover>.21)))return;
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  const weight=body?clamp(body.scale*.94,.72,1.35):1;
  if(basin)disturbFilm(x,.992,z,dx,dz,weight*1.22);
  else if(flooded)fxWave(x,.086,z,.41*weight,.42,[.147,.21,.245],.42);
  else disturbFilm(x,y,z,dx,dz,weight);
  const n=Math.ceil(10*weight*fxBudget());
  for(let i=0;i<n;i++){
    // Heel and toe push two short fans away from the edges of the sole.
    const s=i%2?1:-1,along=fxRange(-.122,.131)*weight;
    const v=fxRange(.33,1.12)*s*weight,a=fxRange(-.52,.661);
    const px=x+along*dx+dz*.068*s*weight,pz=z+along*dz-dx*.068*s*weight;
    const up=fxRange(.36,1.45)*weight;
    waterFleck(px,y,pz,v*dz+a*dx,up,-v*dx+a*dz,i%4===0);
  }
}
function traceBody(z,dt){
  if((z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2>900)return;
  if((z.coverTick=(z.coverTick||0)-dt)<=0){
    z.coverTick=.38;z.covered=shelteredAt(z.x,z.y+.5,z.z);
  }
  z.damp=lerp(z.damp??WX.wet,z.covered?.06:WX.wet,dt*(z.covered?.12:1.3));
  if(z.dead){
    if(z.dieT>.85&&!z.pooled&&z.y<z.floor+.18&&!z.wallPin){
      z.pooled=true;
      const [x,,p]=z.b;
      const d=floorStain(x,z.y,p,.67*z.scale);
      if(d)d.grow=true;
    }
    if(z.dv&&z.dieT>.22&&z.dieT<1.1&&Math.hypot(z.dv[0],z.dv[2])>.96&&fxRand()<dt*8)
      mark(z.x,z.floor+.036,z.z,.25,.61,Math.atan2(z.dv[0],z.dv[2]));
  }else if(z.bleedUntil>GAME.time&&fxRand()<dt*3.3)
    floorStain(z.x+fxRange(-.14,.14),z.y,z.z,fxRange(.065,.154));
}
