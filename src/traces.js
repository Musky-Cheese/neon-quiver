// Marks use the existing instanced decal batches. Keep a separate random
// sequence so a wet footstep never changes a spawn or arrow roll.
function shelteredAt(x,y,z) {
  for(const q of WORLD.indoor)if(x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1&&y<q.y1)return true;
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
function arrowContact(z,part,hit,dir,a,speed){
  const side=(hit[0]-z.x)*Math.cos(z.yaw)-(hit[2]-z.z)*Math.sin(z.yaw);
  const k=clamp(speed/104,.35,1.5)*(z.type==='boss'?.18:z.type==='brute'?.5:1);
  const height=clamp((hit[1]-z.y)/z.scale,.1,1.95);
  z.R.rv+=clamp((dir[0]*Math.cos(z.yaw)-dir[2]*Math.sin(z.yaw))*(height-.84)*4.6,-4,4)*k;
  z.R.yv+=clamp(side*dir[2]*6,-2,2)*k;
  if(part==='head')z.R.hv-=k*dir[1]*3;
  z.snapAt=GAME.time;z.snapForce=k;z.snapSide=Math.sign(side)||1;
  z.bleedUntil=GAME.time+6;
  sprayWall(hit,dir,.23+.31*k);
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
  const loc=localize(z,bone,hit.map((v,i)=>v-dir[i]*depth),dir);
  if(!loc)return;
  const wound={part:bone,lp:loc.lp,ld:loc.ld,type:a.type,since:GAME.time};
  const cuts=z.cuts||(z.cuts=[]);
  if(cuts.length===3)cuts.shift();
  cuts.push(wound);
  if(a.type!==3&&a.type!==2&&a.type!==AT.SCATTER&&a.type!==AT.FROST&&z.stuck.length<8)z.stuck.push(wound);
}
const woundPos=[0,0,0];
function syncWounds(z,r) {
  // The textured branch has no per-part emission. Reuse its first three
  // vectors for entry positions instead of binding another skeleton block.
  for(let i=0;i<3;i++){
    const w=z.cuts?.[i],out=r.u.uPE.value[i];
    if(!w||(z.headless&&w.part==='head')){out.set(0,-200,0);continue}
    M4.pt(zFrame(z,w.part),...w.lp,woundPos);
    out.set(...woundPos);
  }
  r.u.uDamp.value=z.damp??WX.wet;
}
const stepRings=Array.from({length:3},()=>uniform(new THREE.Vector4(0,0,-10,0)));
let stepIndex=0;
function wetStep(x,y,z,yaw,body=null){
  if((x-PLAYER.x)**2+(z-PLAYER.z)**2>225)return;
  const inside=shelteredAt(x,y,z);
  if(body&&body.bleedUntil>GAME.time&&fxRand()<.62){
    if(body.crawl||body.lame)mark(x,y+.034,z,.114,.52,yaw,false,1);
    else mark(x,y+.034,z,.148,.29,yaw,false,4);
  }
  if(inside||(!waterAt(x,z)&&(WX.wet<.61||THEME.rain<.2)))return;
  if(!body||fxRand()<.21){
    stepRings[stepIndex++%3].value.set(x,z,GAME.time,y);
  }
  for(let i=0;i<6*fxBudget();i++)emit(x,y+.04,z,fxRange(-.81,.81),fxRange(.37,1.5),fxRange(-.81,.81),
    .21,[.33,.48,.6],.033,10,1,.02,.7);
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
