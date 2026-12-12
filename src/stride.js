// Body-space impulse and one-sided leg damage. Keep the ordinary head,
// spine and knee springs as the first response, then release into a fall.
function zImpulse(z,part,hit,dir,power,blast){
  const s=Math.sin(z.yaw),c=Math.cos(z.yaw);
  const side=hit?Math.sign((hit[0]-z.x)*c-(hit[2]-z.z)*s):0;
  if(part==='legs')z.lame=side||z.side;
  if(!dir||z.type==='boss')return;
  const lateral=dir[0]*c-dir[2]*s,along=dir[0]*s+dir[2]*c;
  z.R.rv-=clamp(6*lateral+side*2,-8,8)*power;
  if(along>0)z.R.tv+=along*power*9;
  if(z.hp>0&&z.hp<z.maxHp*.52)z.fury=2.2;
  if(!z.crawl&&(z.type==='walker'||z.type==='runner')&&
     (blast||(part==='legs'&&power>.78&&z.mv>2.5))){
    zBreak(z);z.down=1.45;z.sp=z.mvx=z.mvz=0;
  }
}
// Mantle onto waist-high solids. Rise first, advance only above the lip,
// leave collision resolution active during the entire step.
function zMantle(z,p,dt,d){
  if(!z.vault && d<13 && d>2 && z.stuckT>.26 && !z.crawl && !z.down &&
    !z.moveName && zSlowK(z)>0 && (z.type==='runner'||z.type==='walker') && z.vaultCd<=0){
    z.vaultCd=.45;
    const dx=(p.x-z.x)/d,dz=(p.z-z.z)/d;
    const x=z.x+dx*.83,y=z.z+dz*.83;
    const top=groundAt(x,y,z.y+1.15,.09);
    if(top-z.y>.45&&top-z.y<=1.46&&
       rayWorld(z.x,top+.16,z.z,dx,0,dz,1.2)===null&&
       rayWorld(x,top+.05,y,0,1,0,1.95)===null&&
       rayWorld(z.x,z.y+1.4,z.z,0,1,0,top-z.y+.45)===null){
      z.vault={t:0,dx,dz,from:z.y,top};z.sp=z.mvx=z.mvz=0;
    }
  }
  const v=z.vault;
  if(!v)return false;
  if(z.down||z.crawl||zSlowK(z)<=0||z.flinch>.35){z.vault=null;z.vaultCd=1;return false}
  const old=v.t;
  v.t+=dt*zSlowK(z)/(z.type==='runner'?.68:1.04);
  z.y=lerp(v.from,v.top,zEase(v.t,.12,.55));
  const move=(zEase(v.t,.55,.92)-zEase(old,.55,.92))*.99;
  z.yaw+=clamp(wrapA(Math.atan2(v.dx,v.dz)-z.yaw),-dt*5,dt*5);
  z.x+=v.dx*move;z.z+=v.dz*move;pushOutCircle(z,.32*z.scale);
  if(v.t>=1){z.vault=null;z.stuckT=0;z.vaultCd=1.4}
  return true;
}
function zStride(z,B,dt,time){
  if(z.type==='boss'||z.dead)return;
  const u=z.gaitU*TAU||0,beat=Math.sin(u),tilt=Math.sin(u-.42);
  const moving=clamp((z.mv||0)/Math.max(.5,z.speed),0,1)*(1-(z.atkW||0));
  const r=z.R;
  addRot(B.spine,0,0,r.roll);addRot(B.neck,0,0,-r.roll*.62);
  addRot(r.roll>0?B.shoulderL:B.shoulderR,-Math.abs(r.roll)*.7,0,r.roll);
  if(z.stun||z.spark>0){
    const j=Math.sin(49*time+z.seed);
    addRot(B.neck,j*.14,.08*j,0);addRot(B.elbowL,-.5+.21*j,0,0);addRot(B.elbowR,-.6-.17*j,0,0);
  }else if(z.burn>0){
    addRot(B.spine,.18,.21*Math.sin(13*time+z.seed),0);
    addRot(B.shoulderL,-.72,0,-.38);addRot(B.shoulderR,-.8,0,.5);
  }
  if(z.climbState!=='ground'){
    const climb=z.climbState==='climb',leap=z.climbState==='pounce';
    const swing=climb?Math.sin(z.climbT*11)*.62:0;
    blendRot(B.spine,.85,leap?.81:.35,0,.16*swing);
    for(const side of [-1,1]){
      const l=side<0;
      blendRot(l?B.shoulderL:B.shoulderR,.9,(leap?-2.32:-2.58)+side*swing,0,side*.28);
      blendRot(l?B.hipL:B.hipR,.9,(leap?.18:-1.1)-side*swing,0,side*.14);
      blendRot(l?B.kneeL:B.kneeR,.9,leap?.68:1.4,0,0);
    }
    return;
  }
  if(z.vault){
    const t=z.vault.t,w=zEase(t,0,.23)*(1-zEase(t,.66,1));
    blendRot(B.spine,w,.81,0,.14);
    blendRot(B.shoulderR,w,-1.28,0,.17);blendRot(B.shoulderL,w,-1.65,0,-.2);
    blendRot(B.hipL,w,-1.62,0,0);blendRot(B.kneeL,w,1.41,0,0);
    blendRot(B.kneeR,w,.93,0,0);return;
  }
  if(z.down>0&&!z.crawl){
    const w=zEase(1.45-z.down,0,.34)*zEase(z.down,0,.72);
    B.pelvis.position.y=lerp(B.pelvis.position.y,.28,w);
    blendRot(B.spine,w,1.06,0,.18*z.side);
    blendRot(B.neck,w,-.33,0,-.23*z.side);
    for(const side of [-1,1]){
      blendRot(side<0?B.hipL:B.hipR,w,-.86+.22*side,0,side*.24);
      blendRot(side<0?B.kneeL:B.kneeR,w,2.36,0,0);
      blendRot(side<0?B.shoulderL:B.shoulderR,w,-1.26+.26*side,0,side*.28);
    }
    return;
  }
  if(z.crawl){addRot(B.spine,0,tilt*.15*z.side*moving,.1*beat*moving);return}
  if(moving<.03)return;
  const drift=clamp((z.mvx*Math.cos(z.yaw)-z.mvz*Math.sin(z.yaw))/z.speed,-1,1);
  const limp=clamp(z.legDmg/z.maxHp*2.5,0,1);
  const buckle=Math.max(0,z.lame*beat)*limp;
  B.pelvis.position.x+=moving*beat*.042;
  B.pelvis.position.y-=moving*buckle*.115;
  addRot(B.pelvis,0,drift*.32*moving,(.06*beat-.14*buckle*z.lame)*moving);
  addRot(B.spine,.24*buckle*moving,-.19*drift*moving,(-.1*tilt-.19*drift)*moving);
  addRot(B.neck,-.14*buckle*moving,0,.05*tilt*moving);
  const near=(PLAYER.x-z.x)**2+(PLAYER.z-z.z)**2<144;
  for(const side of [-1,1]){
    const l=side<0,foot=l?z.ftL:z.ftR;
    // Capped two-link bend using previous planted foot's terrain sample.
    let bend=side===z.lame?buckle*.75:0;
    if(near&&foot[1] < z.y+.32 && Math.abs(foot[0]-z.x)<1.5 && Math.abs(foot[2]-z.z)<1.5){
      const rise=clamp(groundAt(foot[0],foot[2],z.y+.13,.06)-z.y,0,.28);
      bend+=Math.acos(clamp(1-rise/(.86*z.scale),0,1))*1.45;
    }
    const key=l?'bendL':'bendR';
    z[key]=lerp(z[key],bend,1-Math.exp(-dt*16));
    addRot(l?B.hipL:B.hipR,-.52*z[key]*moving,0,side*.18*drift*beat*moving);
    addRot(l?B.kneeL:B.kneeR,z[key]*moving,0,0);
  }
}
