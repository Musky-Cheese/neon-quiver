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
// The capsule still decides damage. For a nearby entry only, project the
// arrow onto the posed triangles. Scratch buffers grow to the largest rig
// once. Barycentrics on three shared vertices survive every LOD change.
const entryRay=new THREE.Ray(),entryV=new THREE.Vector3(),entryHit=new THREE.Vector3();
const entryTri=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
let entryCache=new Float32Array(0);
function surfaceEntry(z,hit,dir){
  const r=z.rig;
  if(!r?.mz||(z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2>100||z.headless)return null;
  const m=r.mesh,g=m.geometry,p=g.attributes.position,idx=g.index.array;
  const reach=.34*z.scale;
  entryRay.direction.fromArray(dir).normalize();
  entryRay.origin.fromArray(hit).addScaledVector(entryRay.direction,-reach);
  // SkinnedMesh.bindMatrixInverse removes the mesh transform in attached
  // mode. Compose the bone matrices once instead of once per triangle.
  const sk=m.skeleton,mat=sk.boneMatrices;
  sk.update();
  const id=g.attributes.skinIndex.array,w=g.attributes.skinWeight.array;
  if(entryCache.length<p.count*3)entryCache=new Float32Array(p.count*3);
  const q=entryCache;
  for(let i=0;i<p.count;i++){
    entryV.fromBufferAttribute(p,i).applyMatrix4(m.bindMatrix);
    const x=entryV.x,y=entryV.y,b=entryV.z;
    let X=0,Y=0,Z=0;
    for(let j=i*4;j<i*4+4;j++){
      if(!w[j])continue;
      const k=id[j]*16;
      X+=w[j]*(mat[k]*x+mat[k+4]*y+mat[k+8]*b+mat[k+12]);
      Y+=w[j]*(mat[k+1]*x+mat[k+5]*y+mat[k+9]*b+mat[k+13]);
      Z+=w[j]*(mat[k+2]*x+mat[k+6]*y+mat[k+10]*b+mat[k+14]);
    }
    q[i*3]=X;q[i*3+1]=Y;q[i*3+2]=Z;
  }
  // A penetrating arrow stays with the body after the shell comes off.
  const plate=z.type==='brute'?g.attributes.part.array:null;
  const [a,b,c]=entryTri;
  let best=reach*1.37,result=null;
  for(let i=0;i<idx.length;i+=3){
    if(plate&&plate[idx[i]]===8)continue;
    a.fromArray(q,3*idx[i]);b.fromArray(q,3*idx[i+1]);c.fromArray(q,3*idx[i+2]);
    if(!entryRay.intersectTriangle(a,b,c,true,entryHit))continue;
    const d=entryRay.origin.distanceTo(entryHit);
    if(d>=best)continue;
    if(!THREE.Triangle.getBarycoord(entryHit,a,b,c,entryV))continue;
    best=d;result={points:[idx[i],idx[i+1],idx[i+2]],bary:entryV.toArray()};
  }
  return result;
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
  // The collision test reports the point nearest the axis of a capsule.
  // Project back to the entry side, then retain the hit in bone space.
  const depth=(part==='head'?.096:part==='legs'?.054:part==='core'?0:.123)*z.scale;
  const loc=localize(z,bone,hit.map((v,i)=>v-dir[i]*depth),dir,a.flight?.up);
  if(!loc)return;
  const surface=surfaceEntry(z,hit,dir);
  if(surface)surface.rig=z.rig.mz;
  const wound={surface,part:bone,lp:loc.lp,ld:loc.ld,lu:loc.lu,spin:shaftSpin(a),type:a.type,since:GAME.time,medium};
  const cuts=z.cuts||(z.cuts=[]);
  if(cuts.length===3)cuts.shift();
  cuts.push(wound);
  if(a.type!==3&&a.type!==2&&a.type!==AT.SCATTER&&a.type!==AT.FROST&&z.stuck.length<8)z.stuck.push(wound);
  return entryPosition(z,wound,[]);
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
