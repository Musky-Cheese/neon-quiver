// Shooting the raised emergency beacon spends a real arrow. All times
// use simulation seconds. No timers, follow nodes or listeners outlive a run.
const ALARM={range:24,seconds:7,cooldown:24,y:2.902,next:0};
function resetAlarms(){
  for(const a of rescueBars)Object.assign(a,{active:0,cool:0,pulse:0,age:0,seconds:0,shards:0,cryo:false});
}
// Compute short routes to a walkable perimeter once, after the ordinary
// navigation mesh has settled. This never replaces the player flow field.
// A local multi-source flood gives crowds separate, reachable destinations.
function prepareAlarms(){
  resetAlarms();
  const p=[0,0],c=NAV.cell,w=NAV.w;
  for(const a of rescueBars){
    const route=a.route=new Map(),queue=[];
    const start=navIdx(a.x,a.z);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const k=start+i*w+j;
      if(k<0||k>=NAV.block.length||NAV.block[k])continue;
      navCenter(k,p);
      if((p[0]-a.x)**2+(p[1]-a.z)**2>4.45**2)continue;
      const root={k,x:p[0],z:p[1],next:null,steps:0};
      route.set(k,root);queue.push(root);
    }
    const bound=(ALARM.range+5*c)**2;
    for(let i=0;i<queue.length;i++){
      const prev=queue[i], k=prev.k;
      for(let t=0;t<8;t++){
        const dx=NB_DI[t],dz=NB_DJ[t]*w,idx=k+dx+dz;
        if(route.has(idx)||NAV.block[idx]!==0||
           (t>3&&(NAV.block[k+dx]||NAV.block[k+dz])))continue;
        navCenter(idx,p);
        if((p[0]-a.x)**2+(p[1]-a.z)**2>bound)continue;
        const u={k:idx,x:p[0],z:p[1],next:prev,steps:prev.steps+1};
        route.set(idx,u);queue.push(u);
      }
    }
  }
}
function alarmNode(a,z){
  const k=navIdx(z.x,z.z);
  return k>=0?a.route.get(NAV.free[k]):null;
}
function hearAlarm(z,a){
  if(z.heardAlarm===a.serial||z.signal||z.dead)return;
  z.heardAlarm=a.serial;
  // Special attacks, guards, wounded pursuers and the close ring always
  // stay on task. An already committed charge cannot be cancelled.
  if((z.type!=='walker'&&z.type!=='runner')||z.alpha||z.elite||
    z.moveName||z.tok||z.state!=='walk'||z.down||z.vault||z.flinch>0||z.hp<z.maxHp||
    z.y>1.38||z.buffT>0||z.hunt?.push>.39||!alarmNode(a,z))return;
  const near=(z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2;
  if(near<(z.los||z.mode==='pursue'?11:6.4)**2)return;
  z.signal=a;z.mode='divert';z.focus=0;z.sleep=0;
  z.mx=a.x;z.mz=a.z;z.progT=0;z.stuckT=0;
}
function dropSignal(z){
  z.signal=null;z.mode='trail';z.focus=0;z.losT=0;z.bestD=1e9;z.progT=0;
}
// Called inside zSense. Normal sensing resumes on the same tick if the
// player gets too close, an arrow hits, or a route becomes obstructed.
function followSignal(z,p,dist){
  const a=z.signal,cell=alarmNode(a,z);
  const breakAt=p.crouch>.72?3.95:Math.hypot(p.vx,p.vz)>6.15?10:6.3;
  if(!a.active||!cell||z.hp<z.maxHp||z.moveName||z.buffT>0||
    dist<breakAt||z.stuckT>1.36||GAME.state!=='playing'){
    dropSignal(z);return null;
  }
  z.mode='divert';z.tok=false;
  let node=cell.next||cell;
  // See one cell ahead along a straight, checked section, never across
  // a corner or a solid. Ease apart on the final approach to the van.
  if(node.next&&node.k-cell.k===node.next.k-node.k)node=node.next;
  const k=node.next?.12:.44;
  _rt[0]=node.x+z.lane*k;_rt[1]=node.z+z.holdR*k;
  const d=Math.hypot(_rt[0]-z.x,_rt[1]-z.z);
  _rt[3]=node.next?Infinity:d;
  if(!node.next && d<.53){
    _rt[0]=a.x;_rt[1]=a.z;_rt[3]=0;return 0;
  }
  return node.next?.97:.72;
}
function alarmPulse(a){
  zNoise(a.x,a.z,ALARM.range,null,a);
  if(Math.abs(a.x-PLAYER.x)+Math.abs(a.z-PLAYER.z)<87)
    AUD.siren(PLAYER.at(a.x,a.z,ALARM.y),a.pulse%2,a.active);
  a.pulse++;
}
function tickAlarms(dt){
  for(const a of rescueBars){
    if(a.shards>0)a.shards=Math.max(0,a.shards-dt);
    if(a.active>0){
      a.active=Math.max(0,a.active-dt);a.age+=dt;
      if(!a.active){
        a.cool=ALARM.cooldown;
        if(Math.hypot(a.x-PLAYER.x,a.z-PLAYER.z)<45)AUD.sirenOff(PLAYER.at(a.x,a.z,ALARM.y));
      }else if(a.age>=a.pulse*.62)alarmPulse(a);
    }else if(a.cool>0){
      a.cool=Math.max(0,a.cool-dt);
      if(!a.cool)a.cryo=false;
    }
  }
}
// Local oriented boxes for the two light bars and the taller part of
// their vehicle bodies. Return entry time on this finite segment only.
function signalSlab(x,y,z,u,v,w,rx,ry,rz){
  let lo=0,hi=1;
  for(let i=0;i<3;i++){
    const p=i===0?x:i===1?y:z, d=i===0?u:i===1?v:w, r=i===0?rx:i===1?ry:rz;
    if(Math.abs(d)<1e-8){if(Math.abs(p)>r)return Infinity;continue}
    const m=(-r-p)/d,n=(r-p)/d;
    lo=Math.max(lo,Math.min(m,n));hi=Math.min(hi,Math.max(m,n));
    if(lo>hi)return Infinity;
  }
  return lo;
}
function rescueHit(a,start,end,out){
  const dx=start[0]-a.x,dz=start[2]-a.z,ux=end[0]-start[0],uz=end[2]-start[2];
  if(Math.abs(dx)>3.4+Math.abs(ux)||Math.abs(dz)>3.4+Math.abs(uz))return Infinity;
  const x=dx*a.c-dz*a.s,y=start[1],z=dx*a.s+dz*a.c;
  const u=ux*a.c-uz*a.s,v=end[1]-y,w=ux*a.s+uz*a.c;
  const bar=signalSlab(x,y-ALARM.y,z,u,v,w,.906,.133,.184);
  const roof=a.mounted?Math.min(
    signalSlab(x,y-1.95,z-1.35,u,v,w,1.077,.798,1.554),
    signalSlab(x,y-1.761,z+.69,u,v,w,.844,.536,.544)):Infinity;
  out.bar=bar<roof;
  return Math.min(bar,roof);
}
function hitAlarm(a,arrow,x,y,z){
  if(GAME.state!=='playing')return;
  if(arrow.type===AT.STD&&arrow.tok)dropAlarmArrow(a,arrow,x,y,z);
  if(a.cool)return;
  if(arrow.type===AT.FROST){
    if(a.active>0){
      a.active=0;a.cool=ALARM.cooldown;a.cryo=true;
      AUD.sirenOff(PLAYER.at(a.x,a.z,ALARM.y));
      GAME.toast('SIREN MUTED  ·  24 s RESET','#acddf1');
    }
    return;
  }
  if(a.active>0)return;
  a.serial=++ALARM.next;a.age=0;a.pulse=0;
  a.seconds=a.active=ALARM.seconds+(arrow.type===AT.SHOCK?3:0);
  a.shards=.94;
  fxSurfaceHit(x,y,z,arrow.dir,'glass');
  alarmPulse(a);
  const n=ZOMBIES.reduce((sum,q)=>sum+Number(!q.dead&&q.signal===a),0);
  GAME.toast('SIREN  ·  '+a.active+' s  /  '+n+' DIVERTED','#ffbf72');
}
// The casing kicks a spent shaft out to the nearest side. Its one
// existing recovery token follows it. Drop to the road, rebound, settle.
function dropAlarmArrow(a,p,x,y,z){
  const offset=(x-a.x)*a.c-(z-a.z)*a.s;
  const dir=Math.sign(Math.abs(offset)>.23?offset:-p.dir[0]*a.c+p.dir[2]*a.s)||1;
  const tx=a.x+2.18*a.c*dir,tz=a.z-2.18*a.s*dir;
  p.drop={a,x,y,z,tx,tz,dir,axis:p.dir.slice(),floor:groundAt(tx,tz,.17,.08)+.045,done:false};
  p.contact=null;
}
function updateAlarmArrow(p){
  const q=p.drop,t=p.stuckT-.108;
  if(!q||t<0||q.done)return;
  const fall=Math.max(0,t-.251),u=clamp(fall/.782,0,1),r=clamp(t/.41,0,1);
  const slide=1-(1-r)**2,s=clamp(t/.28,0,1);
  const bounce=clamp((fall-.782)/.284,0,1);
  const turn=smooth(t/.58),{a,dir}=q;
  p.x=lerp(q.x,q.tx,slide);p.z=lerp(q.z,q.tz,slide);
  p.y=lerp(q.y,3.02,s)+.123*Math.sin(s*Math.PI)-(3.02-q.floor)*u*u+.392*bounce*(1-bounce);
  const lean=-Math.sin(u*Math.PI)*.67+.09*Math.sin(bounce*TAU);
  const dx=lerp(q.axis[0],a.s*dir,turn),dz=lerp(q.axis[2],a.c*dir,turn),dy=lerp(q.axis[1],lean,turn);
  const len=Math.hypot(dx,dy,dz)||1;
  p.dir[0]=dx/len;p.dir[1]=dy/len;p.dir[2]=dz/len;
  if(fall>=.782&&!q.bounced){
    q.bounced=true;
    if((PLAYER.x-p.x)**2+(PLAYER.z-p.z)**2<18**2)AUD.spent(PLAYER.at(p.x,p.z,p.y));
  }
  q.done=bounce>=1;
}

function drawAlarmMap(hx,map,s,R){
  hx.save();
  for(const a of rescueBars){
    const d=Math.hypot(a.x-PLAYER.x,a.z-PLAYER.z);
    if(d>R/s+(a.active?ALARM.range:3))continue;
    const [x,y]=map(a.x,a.z);
    const c=a.active?'#ffad5c':a.cool?'#86949b':'#aeeeff';
    hx.strokeStyle=hx.fillStyle=c;hx.lineWidth=1.25;
    if(a.active){
      hx.globalAlpha=.36;
      hx.beginPath();hx.arc(x,y,s*ALARM.range,0,TAU);hx.stroke();
      hx.globalAlpha=.085;hx.fill();
      hx.globalAlpha=.66;hx.beginPath();hx.arc(x,y,s*ALARM.range*(a.age%1),0,TAU);hx.stroke();
      hx.globalAlpha=1;
    }
    hx.fillStyle='#031220';hx.fillRect(x-6,y-5,12,10);
    hx.fillStyle=c;hx.fillRect(x-4,y-2,3,4);hx.fillRect(x+1,y-2,3,4);
    if(a.active||a.cool){
      const k=a.active?a.active/a.seconds:1-a.cool/ALARM.cooldown;
      hx.beginPath();hx.arc(x,y,8,-TAU/4,(k-.25)*TAU);hx.stroke();
    }
  }
  hx.restore();
}
function drawAlarmHints(hx,W,H){
  const p=PLAYER,eye=p.y+p.eyeH-(p.sink||0);
  for(const a of rescueBars){
    const dx=a.x-p.x,dz=a.z-p.z,dy=ALARM.y-eye;
    if(dx*dx+dz*dz>36**2)continue;
    const at=toScreen(a.x,ALARM.y,a.z,W,H);
    if(!at||Math.hypot(at[0]-W*.5,at[1]-H*.5)>H*(at[2]<13?.172:.104))continue;
    const end=[a.x,ALARM.y,a.z],check={};
    rescueHit(a,[p.x,eye,p.z],end,check);
    if(!check.bar||rayWorld(p.x,eye,p.z,dx,dy,dz,Math.hypot(dx,dy,dz)-.27)!==null)continue;
    const ice=BOW.type===AT.FROST,arc=BOW.type===AT.SHOCK;
    const msg=a.active?(ice?'CRYO  /  MUTE SIREN':OBJ.cur?.van===a?'REACH THE SIDE PANEL':'CROUCH TO SLIP PAST')+'   '+a.active.toFixed(1)+' s':
      a.cool?'SIREN RESET   '+Math.ceil(a.cool)+' s':ice?'CRYO  /  MUTES ACTIVE SIRENS':
      'SHOOT SIREN   '+ALARM.range+' m   /   '+(ALARM.seconds+(arc?3:0))+' s';
    hx.save();
    hx.font='600 11px "IBM Plex Mono", monospace';
    hx.textAlign='center';hx.textBaseline='middle';
    const c=a.active?'#ffbd79':a.cool?'#b7c4cf':'#d9faff';
    const w=hx.measureText(msg).width+20,x=clamp(at[0],w/2+8,W-w/2-8),y=Math.max(62,Math.min(at[1]-33,H*.5-63));
    hx.fillStyle='#02121dde';hx.fillRect(x-w/2,y-11,w,22);
    hx.fillStyle=c;hx.fillText(msg,x,y);
    const k=a.active?a.active/a.seconds:a.cool?1-a.cool/ALARM.cooldown:1;
    hx.fillRect(x-w/2,y+10,k*w,1.6);
    hx.restore();
  }
  // One spent-arrow marker, only on a visible van drop and never on the
  // crosshair. Keep the recovery decision legible in the darkest Looks.
  let drop=null,nearest=13**2;
  for(const arrow of PROJ){
    if(!arrow.drop?.done||arrow.tok?.done)continue;
    const d=(p.x-arrow.x)**2+(p.z-arrow.z)**2;
    if(d<nearest){drop=arrow;nearest=d}
  }
  if(!drop)return;
  const x=drop.x,y=drop.y,z=drop.z,at=toScreen(x,y+.13,z,W,H);
  if(!at||at[0]<20||at[0]>W-20||at[1]<50||at[1]>H-24||
      rayWorld(p.x,eye,p.z,x-p.x,y+.1-eye,z-p.z,Math.hypot(x-p.x,y+.1-eye,z-p.z)-.16)!==null)return;
  hx.save();
  hx.translate(at[0],at[1]);hx.strokeStyle='#101d27';hx.lineWidth=4;
  hx.beginPath();hx.moveTo(-5,-5);hx.lineTo(0,0);hx.lineTo(5,-5);hx.stroke();
  hx.lineWidth=1.5;hx.strokeStyle='#d5f6ff';hx.stroke();
  hx.font='600 10px "IBM Plex Mono", monospace';hx.fillStyle='#deefff';
  hx.textAlign='center';hx.textBaseline='middle';hx.shadowBlur=4;hx.shadowColor='#04050a';
  hx.fillText('ARROW  '+Math.round(Math.sqrt(nearest))+' m',0,-14);
  hx.restore();
}
