// Strike clock drives both the root step and the pose. Contact runs after
// pose sampling, including on simulation steps with no render.
const STRIKES = {
  rake: { length: 0.91, step: 0.38, power: 1 },
  snare: { length: 1.17, step: 0.42, power: 0.65 },
  drive: { length: 0.94, step: 1.75, power: 1.2 },
  maul: { length: 1.46, step: 0.78, power: 1 },
  hook: { length: 0.96, step: 0.23, power: 0.7 },
  // The second move of three breeds. A Runner dives at the legs of prey
  // that is backing away, a Brute scoops its prey up to throw it, and a
  // crawler closes both hands on an ankle.
  tackle: { length: 0.98, step: 2.5, power: 0.75 },
  // The step has to carry the largest Brute to arm's length of its prey.
  heave: { length: 1.5, step: 1.25, power: 0.3 },
  clutch: { length: 1.12, step: 0.3, power: 0.45 },
};
function zEase(t, a, b) {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}
function zClear(z, p, h) {
  const dx = p.x - z.x,
    dz = p.z - z.z,
    d = Math.hypot(dx, dz);
  return rayWorld(z.x, h, z.z, dx, 0, dz, d) === null;
}
// A snare that connects becomes a bite. The strike clock stops where both
// palms brace (hold) and the teeth land on a fixed beat: the first after
// `first` seconds, then every `beat`. Each one is cued by the head rearing
// back for `rear` seconds. The grip is spent after `count` bites and `out`
// seconds. A jump, an arrow in the captor or sprinting clear ends it early.
// While it lasts the player keeps `grip` of their speed and the body is
// hauled after them at up to `haul` metres a second.
const BITE = { hold: 0.72, first: 0.62, beat: 0.86, rear: 0.34, count: 2, out: 0.3, power: 0.85, grip: 0.22, haul: 1.4,
  hands: 0.38, hint: 'SPACE  /  BREAK FREE' };
// A crawler's hands on an ankle root the leg for one bite at the shin.
// The same jump tears the foot free.
// For the first `yank` seconds the eye is pulled down to `look`, to what
// has the leg. After that the aim is the player's own again.
const CLUTCH = { hold: 0.7, first: 0.95, beat: 0.8, rear: 0.36, count: 1, out: 0.4, power: 0.8, grip: 0.07, haul: 0.6,
  hands: 0.24, hint: 'SPACE  /  KICK FREE', low: true, look: -1.2, yank: 0.3 };
// A tackle is chosen over the shove when the prey is leaving at `flee`
// metres a second or more. It is aimed `lead` seconds ahead, stops `base`
// short of that point, passes under a jump of `clear` metres, and ends
// face down at `fall` on the strike clock whether it lands or not. Prey
// it brings down stays down for `floor` seconds.
const TACKLE = { flee: 2.4, lead: 0.45, base: 0.75, clear: 0.45, fall: 0.86, slide: 2.6, floor: 1.15 };
// A Brute's hands close, then the prey is lifted `lift` metres over
// `rise` seconds and held at arm's length (`carry` body scales) until
// `time`, when it is thrown the way the Brute faces. An arrow in the
// Brute before then opens its hands. The landing does the damage.
// The hands only take hold of prey in front of the chest (within the
// angle whose cosine is `arc`): an arm that clips someone beside it is a
// blow and nothing more. Held prey is drawn in at `pull` m/s at most.
const HEAVE = { base: 0.8, hold: 0.68, time: 1.1, rise: 0.42, lift: 0.56, carry: 0.8, speed: 9.5, up: 4.7, power: 0.7, floor: 1.05,
  arc: 0.5, pull: 6,
  hint: 'SHOOT IT  /  BREAK FREE' };
const BITE_POSE = { close: 0, rear: 0, lunge: 0, worry: 0, gape: 0 };
function biteLead(rule = BITE) {
  return rule.first * (SETTINGS.difficulty === 'assisted' ? 1.35 : 1);
}
function zBreak(z) {
  if (PLAYER.captor === z) PLAYER.captor = null;
  z.bite = null;
  z.hoist = null;
  z.lost = false;
  if (!z.moveName) return;
  z.moveName = null;
  z.atkCd = 0.65;
  if (!z.dead) z.state = 'walk';
}
function zStrike(z, dt, p, reach) {
  if (GAME.state !== 'playing') return;
  if (z.braceEnd>GAME.playT || z.wakeBlend > 0 || z.sleep > 0 || zSlowK(z) <= 0 || z.down > 0 || z.stumble > 0.42) {
    zBreak(z);
    return;
  }
  if (
    z.state === 'walk' &&
    z.atkCd <= 0 && z.detour?.active!==DETOUR.OVER &&
    (!MELEE_TYPES[z.type] || z.tok || z.crawl) &&
    (!z.crawl || z.crawlT > 0.82)
  ) {
    const dx = p.x - z.x,
      dz = p.z - z.z,
      d = Math.hypot(dx, dz);
    const charge = z.type === 'runner' && !z.crawl && d > 1.8 && z.mv > 2.2;
    const turn = Math.floor(z.seed) + z.atkN;
    let commit=d,dive=false;
    if(charge&&!p.floorD&&(p.vx*dx+p.vz*dz)/d>=TACKLE.flee){
      // Prey backing away in a straight line is run down and taken at the
      // legs. The dive is aimed at where it will be, and is held until
      // that is inside its reach: a shove from here would fall short.
      const lead=Math.hypot(dx+p.vx*TACKLE.lead,dz+p.vz*TACKLE.lead);
      if(lead-TACKLE.base*z.scale<=STRIKES.tackle.step*1.28){dive=true;commit=lead}
      else if(d>1.98)return;
    }
    if(!dive&&charge&&z.intercept?.applied===STEPN.n){
      const a=z.intercept,t=.512*a.confidence;
      const lead=Math.hypot(dx+a.vx*t,dz+a.vz*t);
      // Take the extra stride if the crossing will open the range.
      // Keep both the normal maximum charge and its warning time.
      if(lead>3.27&&d>1.98)return;
      commit=Math.max(d,lead);
    }
    if (
      d > (charge ? 3.35 : reach) ||
      Math.abs(wrapA(Math.atan2(dx, dz) - z.yaw)) > 0.53 ||
      Math.abs(p.y - z.y) > (z.crawl ? 0.45 : 1.05) ||
      !zClear(z, p, z.y + (z.crawl ? 0.28 : 0.87))
    )
      return;
    // Cap overlapping commitments independently of the approach slots.
    let active = 0;
    for (const other of ZOMBIES)
      // A body holding its bite has already spent its swing.
      if (other.moveName && !other.dead && other.atkT < 0.75 && !(other.bite && other.bite.gone === undefined)) {
        if (++active >= 3 || other.atkT < 0.14) return;
      }
    z.moveName = z.crawl
      ? turn % 2 === 1 && !p.captor ? 'clutch' : 'hook'
      : z.type === 'brute'
        ? turn % 3 === 2 && !p.captor && !p.floorD && HOOK.state === 'idle' ? 'heave' : 'maul'
        : charge
          ? dive ? 'tackle' : 'drive'
          : z.type === 'walker' && (Math.floor(z.seed) + z.atkN) % 3 === 1
            ? 'snare'
            : 'rake';
    z.handSide = (z.atkN++ % 2 ? 1 : -1) * z.side;
    // Sample the endpoint once, before commitment. Collision can shorten
    // the step, but a dodge can never move the endpoint afterwards.
    const cap=STRIKES[z.moveName].step;
    const base=z.moveName==='drive'?1.15:z.moveName==='tackle'?TACKLE.base:z.moveName==='heave'?HEAVE.base:1.01;
    z.stepDistance=clamp(commit-base*z.scale,0,cap*(charge?1.28:1.14));
    z.state = 'attack';
    z.atkT = 0;
    z.hitDone = false;z.touchPoint=null;
    z.prevHand = null;z.overreach=0;z.obstructed=false;z.lost=false;
    z.duration = STRIKES[z.moveName].length * (0.94 + 0.12 * z.holdR) * (z.fury > 0 ? 0.9 : 1);
    z.mvx *= 0.2;
    z.mvz *= 0.2;
    z.sp *= 0.2;
    z.jaw = 1;
    const cue = z.moveName === 'clutch' ? 'rasp' : z.crawl ? 'rattle' : z.moveName === 'maul' ? 'bellow' :
      z.moveName === 'drive' ? 'shriek' : z.moveName === 'snare' || z.moveName === 'heave' ? 'inhale' : 'snarl';
    infectedCall(z, cue, 3);
  }
  if (!z.moveName) return;
  const t=z.atkT;
  z.atkT += (dt * zAtkK(z)) / z.duration;
  if(z.hoist){
    const h=z.hoist,step=dt*zAtkK(z);
    if(h.gone===undefined&&p.captor===z){
      z.atkT=Math.min(z.atkT,Math.max(t,HEAVE.hold));
      zHoist(z,step,p);
    }else{
      // Hands opened early: the prey drops where it was held.
      if(h.gone===undefined)h.gone=h.t;
      h.t+=step;
    }
  }
  if(z.bite){
    const b=z.bite,step=dt*zAtkK(z);
    if(b.gone===undefined&&p.captor===z){
      z.atkT=Math.min(z.atkT,Math.max(t,b.rule.hold));
      zBite(z,step,p);
    }else{
      if(b.gone===undefined){
        // The pose is let go over a few frames, never dropped in one.
        b.gone=b.t;
        // Wrenched free with teeth still owed: it pitches after its prey.
        if(!b.spent){z.lost=true;z.overreach=.72;z.obstructed=false}
      }
      b.t+=step;
      if(b.spent){
        // Done feeding, it rocks back to where it took hold. Left inside
        // its own reach it would turn its back to make room.
        const dx=z.x-p.x,dz=z.z-p.z,d=Math.hypot(dx,dz)||1,back=Math.min(b.from-d,step*1.3);
        if(back>0){z.x+=dx/d*back;z.z+=dz/d*back;pushOutCircle(z,.32*z.scale)}
      }
    }
  }
  if(t<.323&&z.atkT>=.323)AUD.swing(p.at(z.x,z.z,z.y+(z.crawl?.32:1.2)),z.moveName==='maul'||z.moveName==='heave');
  if(z.moveName==='tackle'&&z.atkT>=TACKLE.fall){
    // It lands on its front either way and has to get up again. Brought
    // down, the prey has that long; missed, it is a shot at a still body.
    const hit=z.hitDone;
    zBreak(z);
    z.down=1.45;z.downBack=false;z.downSide=z.handSide;
    z.vx+=Math.sin(z.yaw)*TACKLE.slide*(hit?.4:1);z.vz+=Math.cos(z.yaw)*TACKLE.slide*(hit?.4:1);
    z.sp=z.mvx=z.mvz=0;
    z.atkCd=rand(.5,.8);z.tok=false;z.tokCd=Math.max(z.tokCd||0,1.6);
    AUD.miss(p.at(z.x,z.z,z.y+.2),true);
    return;
  }
  if(!z.hitDone&&t<=.76&&z.atkT>.76){
    const dx=Math.sin(z.yaw),dz=Math.cos(z.yaw);
    const blocked=rayWorld(z.x,z.y+(z.crawl?.27:.78),z.z,dx,0,dz,.87*z.scale);
    z.obstructed=blocked!==null;
    z.overreach=z.moveName==='drive'||z.moveName==='tackle'?1:z.moveName==='maul'||z.moveName==='heave'?.86:.54;
    AUD.miss(p.at(z.x+.43*dx,z.z+.43*dz,z.y+.6),z.obstructed);
  }
  if (z.atkT >= 1) {
    const missed=!z.hitDone||z.lost;
    zBreak(z);
    z.atkCd = rand(0.38, 0.75);
    if(missed){
      // A missed commitment costs balance. Yield the inside lane and
      // brake before turning. The case where a hit lands is unchanged.
      z.balance=z.balanceTime=.22+.25*z.overreach;
      z.atkCd+=z.balance*.8;
      z.tok=false;z.tokCd=Math.max(z.tokCd||0,z.balance+.08);
      z.flank=-z.handSide;
    }
  }
}
function stepFraction(z,t) {
  return zEase(t,z.moveName==='drive'||z.moveName==='tackle'?.225:.29,z.moveName==='tackle'?.66:.61);
}
function zDrive(z, dt) {
  const t = z.atkT,
    u = t + (dt * zAtkK(z)) / z.duration;
  const miss=z.overreach&&!z.obstructed&&!z.crawl?(z.moveName==='drive'?.354:.132)*z.overreach:0;
  const step=z.stepDistance*(stepFraction(z,u)-stepFraction(z,t))+
    miss*(zEase(u,.76,.997)-zEase(t,.76,.997));
  z.x += Math.sin(z.yaw) * step;
  z.z += Math.cos(z.yaw) * step;
}
// The held body is dragged along with its prey, slower than a sprint, and
// keeps its face to the player. Damage comes on the beat, never on contact.
function zBite(z,dt,p){
  const b=z.bite,was=b.t,rule=b.rule;
  b.t+=dt;
  const dx=p.x-z.x,dz=p.z-z.z,d=Math.hypot(dx,dz)||1,keep=rule.low?.98*z.scale:.52+.4*z.scale;
  // Out of arm's reach or off the ground, however the player got there
  // (the grapple hook included): there is nothing left to bite.
  if(d>1.55||p.y>z.y+.4){p.captor=null;return}
  if(d>keep){
    const s=Math.min(d-keep,dt*rule.haul);
    z.x+=dx/d*s;z.z+=dz/d*s;
    pushOutCircle(z,.32*z.scale);
  }
  const turn=dt*4.5;
  z.yaw+=clamp(wrapA(Math.atan2(dx,dz)-z.yaw),-turn,turn);
  if(rule.low&&b.t<rule.yank&&p.pitch>rule.look)
    p.pitch+=(rule.look-p.pitch)*Math.min(1,dt*(SETTINGS.camera==='steady'?4.5:9));
  if(b.n>=rule.count){
    if(b.t>=b.last+rule.out){b.spent=true;p.captor=null}
    return;
  }
  const at=b.at;
  if(was<at-rule.rear&&b.t>=at-rule.rear)infectedCall(z,'snarl',3);
  if(b.t<at)return;
  b.n++;b.last=at;b.at=at+rule.beat;
  z.jaw=0;
  // The mouth lands on the shoulder its head is turned to, or on the shin
  // of the leg a crawler holds.
  const u=dx/d,w=dz/d,y=rule.low?p.y+.3:p.y+p.eyeH-.17,s=z.handSide*(rule.low?.1:.3);
  const hp=p.hp;
  p.hurt(z.T.dmg*z.dmgK*rule.power*(z.buffT>0?1.2:1),z.x,z.z,attackSource(z,'bite'),
    p.at(p.x-u*.2-w*s,p.z-w*.2+u*s,y),rule.low?'gnaw':'bite');
  if(hp>p.hp){
    if(!rule.low)bowImpact(z,-z.handSide*.6);
    bloodBurst(p.x-u*(rule.low?.2:.34),y-.05,p.z-w*(rule.low?.2:.34),[-u,.25,-w],9,.8);
  }
}
// Lifted off the ground and carried in front of the chest, then thrown.
// The legs have nothing to push on, so only an arrow gets the prey out.
function zHoist(z,dt,p){
  const h=z.hoist,sy=Math.sin(z.yaw),cy=Math.cos(z.yaw);
  h.t+=dt;
  // The hook pulls harder than the Brute holds.
  if(HOOK.state!=='idle'){p.captor=null;return}
  const d=HEAVE.carry*z.scale,tx=z.x+sy*d-p.x,tz=z.z+cy*d-p.z;
  const k=Math.min(1,dt*9,dt*HEAVE.pull/(Math.hypot(tx,tz)||1));
  p.x+=tx*k;p.z+=tz*k;
  p.vx=p.vz=p.kx=p.kz=0;
  p.y=Math.max(p.y,h.base+HEAVE.lift*zEase(h.t,0,HEAVE.rise));
  p.vy=0;p.grounded=false;
  if(h.t<HEAVE.time)return;
  h.gone=h.t;p.captor=null;
  p.vx=sy*HEAVE.speed;p.vz=cy*HEAVE.speed;p.vy=HEAVE.up;p.fling=true;
  p.thrown={x:z.x,z:z.z,cause:attackSource(z,'throw'),
    damage:z.T.dmg*z.dmgK*HEAVE.power*(z.buffT>0?1.2:1)};
  kickCamera(z.handSide*.7,.9,1.5);
  infectedCall(z,'bellow',3);
  AUD.swing(p.at(z.x,z.z,z.y+1.5*z.scale),true);
}
// The Brute settles back under the weight as it lifts, then whips the
// trunk through the throw.
function hoistPose(z,B){
  const h=z.hoist,s=z.handSide,gone=h.gone!==undefined,since=gone?h.t-h.gone:0;
  const thrown=gone&&h.gone>=HEAVE.time;
  const up=zEase(h.t,0,HEAVE.rise)*(gone?1-zEase(since,0,thrown?.16:.3):1);
  const load=gone?0:zEase(h.t,HEAVE.time-.3,HEAVE.time-.06);
  const whip=thrown?zEase(since,0,.13)*(1-zEase(since,.2,.62)):0;
  B.pelvis.position.z+=.07*up-.1*load+.16*whip;
  B.pelvis.position.y-=.05*load-.03*up;
  addRot(B.pelvis,0,s*(.16*load-.2*whip),0);
  addRot(B.spine,-.18*up-.13*load+.72*whip,s*(.2*load-.3*whip),0);
  addRot(B.neck,-.1*up+.1*load-.3*whip,0,s*.08*up);
}
// Rear, lunge and the shake that follows each bite, from the bite clock.
// The same curve drives the jaw, so the mouth is widest as the head comes in.
function biteCurve(b){
  const o=BITE_POSE,t=b.t,rule=b.rule,more=b.n<rule.count,at=b.at,since=b.n?t-b.last:9;
  const fade=b.gone===undefined?1:1-zEase(t-b.gone,0,.2);
  o.close=zEase(t,0,.3)*fade;
  o.rear=(more?zEase(t,at-rule.rear,at-.12)*(1-zEase(t,at-.09,at-.01)):0)*fade;
  o.lunge=Math.max(more?zEase(t,at-.09,at):0,1-zEase(since,.24,.5))*fade;
  o.worry=zEase(since,0,.04)*(1-zEase(since,.18,.44))*fade;
  const open=more?zEase(t,at-rule.rear,at-.17):0;
  o.gape=Math.max(open,o.worry*(.16+.2*Math.sin(since*41)**2),.1);
  return o;
}
// Mouth opening for the face rig while latched, or -1 to leave it alone.
function biteGape(z){
  return z.bite&&z.bite.gone===undefined&&!z.dead?biteCurve(z.bite).gape:-1;
}
function bitePose(z,B){
  const b=z.bite,s=z.handSide,{close,rear,lunge,worry}=biteCurve(b);
  const shake=Math.sin(b.t*37);
  if(z.crawl){
    // Prone, it drags itself up the leg it holds. Both hands stay on the
    // ankle while the head rears off the ground and comes down on the shin.
    const p=PLAYER,dx=p.x-z.x,dz=p.z-z.z,d=Math.hypot(dx,dz)||1;
    B.pelvis.position.z+=.1*close+.09*lunge-.04*rear;
    addRot(B.spine,-.2*close-.2*rear+.12*lunge,.1*s*rear,0);
    addRot(B.neck,-.16*close-.42*rear+.3*lunge,s*(.2*lunge-.1*rear)+.16*worry*shake,
      s*.25*lunge+.1*worry*Math.sin(b.t*29+1.3));
    if(b.gone===undefined)for(const k of LEG_SIDES){
      const side=k==='L'?-1:1,reach=z.type==='runner'?.406:.36;
      braceHand(z,B,k,p.x-dx/d*.02,p.y+.11+.04*side*s,p.z-dz/d*.02,close,.07,reach,.2);
    }
    return;
  }
  // The grab leaves the trunk bent over its own arms. To bite it has to
  // come up and in: the hips close the distance, the back straightens and
  // the neck keeps the face on its prey, turned to the shoulder it wants.
  B.pelvis.position.z+=.07*close+.2*lunge-.07*rear;
  B.pelvis.position.y+=.05*close+.035*lunge;
  addRot(B.spine,-.17*close-.16*rear+.1*lunge,.08*s*rear,0);
  addRot(B.neck,-.1*close-.3*rear-.1*lunge,s*(.3*lunge-.12*rear)+.15*worry*shake,
    s*(.4*lunge-.1*rear)+.1*worry*Math.sin(b.t*29+1.3));
}
// A scream goes through the pack like a current. Heads snap up as it
// lands, then the neck keeps ticking for as long as the effect lasts.
// The eyes burn the Screamer's violet and motes of it lift off the body,
// so a driven pack reads from across a street.
const ROUSE = { eyes: [0.85, 0.25, 1], glow: 1.2, mote: 0.11 };
function rouseMotes(z,dt){
  z.mote=(z.mote||0)-dt;
  if(z.mote>0)return;
  z.mote=ROUSE.mote;
  // Golden-angle steps around the head and shoulders. No random draws.
  const n=z.moteN=(z.moteN||0)+1,a=n*2.399+z.seed*7,h=(n*.618+z.seed)%1,r=.17*z.scale;
  emit(z.x+Math.cos(a)*r,z.y+(z.crawl?.3:1.18+.5*h)*z.scale,z.z+Math.sin(a)*r,
    Math.cos(a)*.22,.45+.5*h,Math.sin(a)*.22,.6,ROUSE.eyes,.034,-.5,1.6,0,.85);
}
function rouseAmount(z){
  return z.dead||!(z.buffT>0)?0:clamp(z.buffT/.7,0,1);
}
function rousePose(z,B,time){
  const k=rouseAmount(z);
  if(!k)return;
  const since=6-z.buffT,s=Math.sin(z.seed*9.7)<0?-1:1;
  const jolt=zEase(since,0,.09)*(1-zEase(since,.16,.62));
  const tick=Math.pow(Math.max(0,Math.sin(time*6.1+z.seed*5)),18)*k;
  addRot(B.spine,.07*k-.16*jolt,0,0);
  addRot(B.neck,-.07*k-.3*jolt-.1*tick,s*.2*tick,s*(.16*tick+.1*jolt));
}
// Elbow -> fingertip capsule, plus previous fingertip -> fingertip sweep.
// No render dependency. Only the unloaded-rig fallback uses a local arm proxy.
const zPalm = V0(),
  zElbow = V0(),
  zLow = V0(),
  zHigh = V0();
function zContact(z, p) {
  if (!z.moveName || z.dead || z.hitDone || z.atkT < 0.32 || z.atkT > 0.76 || GAME.state !== 'playing') return;
  // A dive at the legs goes under prey that has left the ground.
  if (z.moveName === 'tackle' && p.y > z.y + TACKLE.clear) return;
  const B = z.rig?.B,
    t = z.atkT;
  zLow[0] = zHigh[0] = p.x;
  zLow[2] = zHigh[2] = p.z;
  zLow[1] = p.y + 0.28;
  zHigh[1] = p.y + p.eyeH - 0.09;
  let swing = 0;
  for (let i = 0; i < 2; i++) {
    const sign = i ? -z.handSide : z.handSide;
    if (i && (z.moveName === 'rake' || z.crawl)) break;
    if (B) {
      const m = (sign < 0 ? B.elbowL : B.elbowR).matrixWorld.elements;
      M4.pt(m, 0, 0, 0, zElbow);
      M4.pt(m, 0, -0.405, 0, zPalm);
    } else {
      const d = z.scale * (0.48 + 0.65 * Math.sin(Math.PI * zEase(t, 0.31, 0.8)));
      zPalm[0] = z.x + Math.sin(z.yaw) * d;
      zPalm[1] = z.y + (z.crawl ? 0.25 : 1);
      zPalm[2] = z.z + Math.cos(z.yaw) * d;
      zElbow[0] = (zPalm[0] + z.x) / 2;
      zElbow[1] = zPalm[1];
      zElbow[2] = (zPalm[2] + z.z) / 2;
    }
    const r2 = (0.32 + 0.145 * z.scale) ** 2;
    const touch =
      segSegDist2(zElbow, zPalm, zLow, zHigh) < r2 ||
      (!i && z.prevHand && segSegDist2(z.prevHand, zPalm, zLow, zHigh) < r2);
    if (!i) {
      // Sideways travel of the leading hand across the player's view.
      if (z.prevHand) swing = (zPalm[0] - z.prevHand[0]) * Math.cos(p.yaw) - (zPalm[2] - z.prevHand[2]) * Math.sin(p.yaw);
      z.prevHand = z.sweep;
      for (let j = 0; j < 3; j++) z.sweep[j] = zPalm[j];
    }
    if (
      touch &&
      t >= 0.42 &&
      zClear(z, p, clamp(zPalm[1], zLow[1], zHigh[1])) &&
      zClear(z, p, z.y + (z.crawl ? 0.25 : 0.86))
    ) {
      z.hitDone = true;
      if(z.rig?.mz&&!z.crawl&&z.moveName!=='rake'&&z.moveName!=='tackle'){
        const hit=z.touchPoint={phase:t,last:t,x:p.x,y:p.y+p.eyeH,z:p.z};
        for(const {k} of z.rig.mz.hands){
          const p=B['finger'+k];
          hit[k]=pressIK.tip.set(0,-.083,0).sub(p.position).applyMatrix4(p.matrixWorld).y;
        }
      }
      const hp = p.hp;
      const side=(zPalm[0]-p.x)*Math.cos(p.yaw)-(zPalm[2]-p.z)*Math.sin(p.yaw);
      const contact=p.at(zPalm[0],zPalm[2],clamp(zPalm[1],zLow[1],zHigh[1]));
      // A one-handed sweep knocks the head the way the hand is going.
      if(z.moveName==='rake'||z.moveName==='hook')contact.side=swing>1e-4?-.85:swing<-1e-4?.85:0;
      p.hurt(z.T.dmg * z.dmgK * STRIKES[z.moveName].power * (z.buffT > 0 ? 1.2 : 1),
        z.x,z.z,attackSource(z),contact,z.moveName);
      if(hp>p.hp)bowImpact(z,clamp(side*2.54,-1,1));
      const low = z.moveName === 'clutch';
      if ((z.moveName === 'snare' || low && p.y <= z.y + TACKLE.clear) && hp > p.hp && !p.captor) {
        p.captor = z;
        const rule = low ? CLUTCH : BITE;
        z.bite = { t: 0, n: 0, at: biteLead(rule), last: 0, spent: false, from: Math.hypot(z.x - p.x, z.z - p.z), rule };
      }
      if (z.moveName === 'heave' && hp > p.hp && !p.captor && !p.floorD && HOOK.state === 'idle' &&
          (p.x - z.x) * Math.sin(z.yaw) + (p.z - z.z) * Math.cos(z.yaw) >= HEAVE.arc * Math.hypot(p.x - z.x, p.z - z.z)) {
        p.captor = z;
        z.hoist = { t: 0, base: p.y };
      }
      // Taken from the front the prey goes over backwards, from behind onto its face.
      if (z.moveName === 'tackle' && hp > p.hp)
        floorPlayer(p, TACKLE.floor, side >= 0 ? 1 : -1,
          (z.x - p.x) * Math.sin(p.yaw) + (z.z - p.z) * Math.cos(p.yaw) <= 0 ? 1 : -1);
      return;
    }
  }
}
// After contact the palms brace on the target and the elbows absorb
// the rest of the step. The attack has already scored. A miss never
// changes direction, and the hand cannot pull the target onto the swing.
const pressIK={
  frame:new THREE.Matrix4(),inverse:new THREE.Matrix4(),
  goal:new THREE.Vector3(),tip:new THREE.Vector3(),hinge:new THREE.Vector3(),
  high:new THREE.Vector3(),low:new THREE.Vector3(),direction:new THREE.Vector3(),pole:new THREE.Vector3(),
  turn:new THREE.Quaternion(),upper:new THREE.Quaternion(),lower:new THREE.Quaternion()
};
function pressStrike(z,r){
  const hit=z.touchPoint,move=z.moveName;
  if(!z.hitDone||!hit||!move||!r.mz||z.dead||z.crawl||z.vault)return;
  const lift=move==='heave',catchHold=move==='snare'||lift,heavy=move==='maul';
  if(!catchHold&&!heavy&&move!=='drive')return;
  // Seconds since contact. A bite stops the strike clock, so the time it
  // has been held is counted separately and kept after the grip opens.
  const hold=z.bite||z.hoist;
  const held=hold?hold.gone??hold.t:hit.held||0;
  // A thrown body takes the hands with it for the first moment of flight.
  const pushing=lift&&hold&&hold.gone>=HEAVE.time&&hold.t-hold.gone<.13;
  const time=(z.atkT-hit.phase)*z.duration+held;
  const step=(z.atkT-hit.last)*z.duration+held-(hit.held||0);
  if(catchHold&&(PLAYER.captor===z||pushing)&&step>0){
    const dt=step,x=PLAYER.x-hit.x,y=PLAYER.y+PLAYER.eyeH-hit.y,l=PLAYER.z-hit.z;
    const k=Math.min(1-Math.exp(-dt*22),dt*(lift?6.5:3.67)/Math.max(.0001,Math.hypot(x,y,l)));
    hit.x+=x*k;hit.y+=y*k;hit.z+=l*k;
  }
  hit.last=z.atkT;hit.held=held;
  const stop=1-(1-clamp(time/(catchHold?.125:heavy?.105:.086),0,1))**2;
  if(!stop||z.atkT>.991)return;
  const {frame,inverse,goal,tip,hinge,high,low,direction,pole,turn,upper,lower}=pressIK;
  const B=r.B,dx=Math.sin(z.yaw),dz=Math.cos(z.yaw);
  const recoil=zEase(time,.057,heavy?.37:.278),drag=zEase(time,.055,.34);
  for(const {k} of r.mz.hands){
    const side=k==='L'?-1:1,first=side===z.handSide;
    const w=stop*(1-zEase(z.atkT,(catchHold?.799:.695)+(first?.024:-.016),first?.994:.976));
    if(w<.0001)continue;
    const arm=B['shoulder'+k],el=B['elbow'+k],p=B['finger'+k];
    // Track the two long fingers. All rotations are local to the
    // shoulder socket, including the scanned body's nonuniform scale.
    tip.set(0,-.083,0).sub(p.position).applyMatrix4(p.matrixWorld);
    inverse.copy(el.matrixWorld).invert();
    low.copy(tip).applyMatrix4(inverse).multiply(el.scale).applyQuaternion(el.quaternion);
    const wide=side*(lift?.25:catchHold?.176:heavy?.238+.115*recoil:.195+.126*recoil);
    const front=(lift?.2:catchHold?.254:heavy?.313+.062*recoil:.331+.042*recoil)+(first?-.009:.017);
    const down=(lift?.4:catchHold?.264+.091*drag:heavy?.37+.313*recoil:.391+.098*recoil)+(first?-.052:.061);
    const duration=catchHold?.166:heavy?.114:.136;
    const height=lerp(hit[k],hit.y-down,zEase(time,-.012,duration));
    goal.set(hit.x+dz*wide-dx*front,height,hit.z-dx*wide-dz*front);
    frame.copy(arm.parent.matrixWorld).invert();
    goal.applyMatrix4(frame).sub(arm.position);
    const l=goal.length();
    if(l<.0001)continue;
    direction.copy(goal).multiplyScalar(1/l);
    pole.set(dz*side*.839,-.964,-dx*side*.839).transformDirection(frame);
    pole.addScaledVector(direction,-pole.dot(direction)).normalize();
    high.copy(el.position).multiply(arm.scale).applyQuaternion(arm.quaternion);
    const a=high.length(),b=low.length();
    let span=hinge.copy(low).multiply(arm.scale).length();
    const slide=Math.min(.058,Math.max(0,l-a-span+.015));
    if(slide){
      arm.socket??=arm.position.clone();
      r.reachingGrip=true;
      arm.position.addScaledVector(direction,slide*w);
    }
    // The effective lower length varies with the direction through a
    // scaled parent. Correct it after each change of the elbow plane.
    for(let j=0;j<3;j++){
      const target=l-slide;
      const margin=a+span-target;
      const d=margin<.044?a+span-.004-.04*Math.exp((margin-.044)/.04):Math.max(target,Math.abs(a-span)+.018);
      const along=(a*a+d*d-span*span)/(2*d);
      const height=Math.sqrt(Math.max(0,a*a-along*along));
      hinge.copy(direction).multiplyScalar(along).addScaledVector(pole,height);
      turn.setFromUnitVectors(goal.copy(high).normalize(),tip.copy(hinge).normalize());
      upper.multiplyQuaternions(turn,arm.quaternion);
      goal.copy(direction).multiplyScalar(d).sub(hinge).normalize()
        .applyQuaternion(turn.copy(upper).invert()).divide(arm.scale);
      span=b/goal.length();
    }
    turn.setFromUnitVectors(low.normalize(),goal.normalize());
    lower.multiplyQuaternions(turn,el.quaternion);
    arm.quaternion.slerp(upper,w);el.quaternion.slerp(lower,w);
    arm.updateMatrix();el.updateMatrix();arm.updateMatrixWorld(true);
  }
}
function zGrip(p) {
  const z = p.captor;
  if (!z) return 1;
  // Carried by a Brute, the prey is off the ground by its doing and comes
  // in from wherever the hands closed.
  const carried = z.hoist && z.hoist.gone === undefined;
  if (
    z.dead ||
    !z.moveName ||
    z.atkT > 0.87 ||
    zSlowK(z) <= 0 ||
    !carried && (p.y > z.y + 0.4 || Math.hypot(z.x - p.x, z.z - p.z) > 1.55) ||
    !zClear(z, p, z.y + 0.9)
  ) {
    p.captor = null;
    return 1;
  }
  if (carried) return 0;
  // Hands alone slow a step. Once the teeth are coming the body is pinned.
  return z.bite ? lerp(z.bite.rule.hands, z.bite.rule.grip, zEase(z.bite.t, 0, 0.25)) : 0.38;
}
// One line under the sight while held. The counter is the jump that already
// clears a grab. The bar runs down to the next bite.
function drawGrabHint(ctx,W,H){
  const z=PLAYER.captor,h=z?.hoist;
  let b=z?.bite,msg,left;
  if(h){
    if(h.gone!==undefined)return false;
    msg=HEAVE.hint;left=clamp(1-h.t/HEAVE.time,0,1);
  }else{
    if(!b||b.n>=b.rule.count)return false;
    msg=b.rule.hint;
    const from=b.n?b.last:0;left=clamp((b.at-b.t)/(b.at-from),0,1);
  }
  ctx.save();
  ctx.font='600 11px "IBM Plex Mono", monospace';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const width=ctx.measureText(msg).width+18,x=(W-width)/2,cy=H*.5+69;
  ctx.fillStyle='#071319d6';ctx.fillRect(x,cy-11,width,22);
  ctx.fillStyle='#ffc9bd';ctx.fillText(msg,W/2,cy);
  ctx.fillStyle='#ff6a5c';ctx.fillRect(x,cy+11,width*left,2);
  ctx.restore();
  return true;
}
// Procedural attack clips layered over the existing lower-body step.
function zStrikePose(z, B) {
  const t = z.atkT,
    name = z.moveName,
    s = z.handSide;
  const w = zEase(t, 0, 0.22) * (1 - zEase(t, 0.69, 1));
  const snap = zEase(t, name === 'snare' ? 0.43 : 0.35, 0.58),
    across = zEase(t, 0.45, 0.73);
  if (name === 'tackle') return tacklePose(B, t, s);
  if (name === 'heave') {
    heavePose(B, t, s);
    if (z.hoist) hoistPose(z, B);
    return;
  }
  const heavy = name === 'maul',
    low = name === 'hook' || name === 'clutch',
    drive = name === 'drive';
  const twist = name === 'rake' ? s * (0.53 - 1.02 * across) : 0;
  // Unload the driving side before the step. Return the other shoulder
  // only after commitment. The contact clock and sweep stay unchanged.
  const load = zEase(t, 0, 0.24) * (1 - zEase(t, 0.26, 0.45));
  const settle = zEase(t, 0.69, 0.79) * (1 - zEase(t, 0.8, 1));
  if (!low) {
    addRot(B.pelvis, 0, s * (0.147 * load - 0.094 * settle), 0.053 * load * s);
    B.pelvis.position.y -= (heavy ? 0.043 : 0.024) * load + 0.038 * settle;
    B.pelvis.position.z += 0.042 * settle;
    addRot(B.neck, -0.14 * load + 0.12 * settle, -s * 0.15 * load, 0);
  }
  if (!low) {
    blendRot(B.spine, w, lerp(drive ? 0.47 : -0.18, heavy ? 0.88 : 0.56, snap), twist, -twist * 0.32);
    blendRot(B.neck, w, lerp(drive ? -.391 : .12, drive ? -.575 : -.4, snap), -.45*twist, 0);
    B.pelvis.position.z-=.084*w*(1-snap);
    B.pelvis.position.x-=s*.055*w*(1-snap);
    B.pelvis.position.y -= w * (drive ? 0.14 : heavy ? 0.09 : 0.05) * (1 - 0.6 * snap);
    if (drive) {
      // Rise off the braced leg, then absorb the landing through the
      // hips. Leave the axis, distance and time of the attack untouched.
      const flight = zEase(t,.238,.372)*(1-zEase(t,.397,.568));
      const land = zEase(t,.527,.622)*(1-zEase(t,.627,.781));
      B.pelvis.position.y += .083*flight - .044*land;
      addRot(B.spine,.078*load,0,0);
      addRot(B.neck,-.076*load,0,0);
    }
  }
  for (const side of [-1, 1]) {
    const arm = side < 0 ? B.shoulderL : B.shoulderR,
      el = side < 0 ? B.elbowL : B.elbowR;
    if ((name === 'rake' || name === 'hook') && side !== s) {
      if (!low) blendRot(arm, w, -1 + snap * 1.25, 0, side * 0.55);
      continue;
    }
    const cock = heavy ? -2.88 : drive ? 0.54 : low ? -1.6 : -1.05;
    const end = low ? -2.56 : heavy ? -1.78 : -2.02;
    const yaw = side * (name === 'rake' ? 1.08 - 1.98 * across : lerp(0.44, -0.27, snap));
    if (drive && t < .5) {
      // A tucked guard unfolds into the two-handed shove. Both paths
      // join at half time, before a full length charge reaches contact.
      const front = side === s;
      const hold = 1 - zEase(t,.348,.5);
      const guard = front ? 1.35 + .24*load : .19 - .11*load;
      const pitch = lerp(cock,end,snap) - guard*hold;
      const bend = lerp(-1.02,-.1,snap) - (front ? .624 : .231)*hold;
      blendRot(arm,w,pitch,yaw-side*(front ? .32 : .398)*hold,
        side*(.09+(front ? .516 : .486)*hold));
      blendRot(el,w,bend,front ? -.236*side*hold : 0,0);
      continue;
    }
    if(heavy&&t<.27){
      // Pass through the front guard on the way overhead. Some trailing
      // shoulders start more than half a turn away. A direct spherical
      // blend switches hemispheres there and flips the arm behind the back.
      const first=zEase(t,0,.158),lift=zEase(t,.07,.27);
      blendRot(arm,first,-1.47,side*.34,side*.385);
      blendRot(arm,lift,cock,yaw,side*.09);
    }else blendRot(arm, w, lerp(cock, end, snap), yaw, side * 0.09);
    blendRot(el, w, lerp(-1.02, -0.1, snap), 0, 0);
    if (!low) {
      addRot(arm, (side === s ? 0.24 : -0.11) * load, 0, side * 0.12 * settle);
      addRot(el, -0.39 * settle, 0, 0);
    }
  }
  if (z.bite) bitePose(z, B);
}
// A dive at the legs: it drops under its own shoulders, the arms open wide
// and close round the knees, and the trunk is level by the time it arrives.
function tacklePose(B, t, s) {
  const w = zEase(t, 0, 0.2) * (1 - zEase(t, 0.8, 1));
  const load = zEase(t, 0, 0.2) * (1 - zEase(t, 0.22, 0.4));
  const dive = zEase(t, 0.24, 0.56), wrap = zEase(t, 0.44, 0.7);
  addRot(B.pelvis, w * (0.1 * load + 0.3 * dive), s * 0.1 * load, 0);
  B.pelvis.position.y -= w * (0.1 * load + 0.34 * dive);
  B.pelvis.position.z += w * (0.2 * dive - 0.06 * load);
  blendRot(B.spine, w, lerp(0.5, 1.02, dive), s * 0.1 * (1 - wrap), 0);
  blendRot(B.neck, w, lerp(-0.4, -0.78, dive), 0, 0);
  for (const side of [-1, 1]) {
    const arm = side < 0 ? B.shoulderL : B.shoulderR, el = side < 0 ? B.elbowL : B.elbowR;
    blendRot(arm, w, lerp(-0.5, -2.2, dive), side * lerp(0.95, -0.3, wrap), side * lerp(0.5, 0.1, dive));
    blendRot(el, w, lerp(-1.1, -0.35, dive) - 0.55 * wrap, 0, 0);
  }
}
// Both arms go out low and wide, then scoop in and up under the prey.
function heavePose(B, t, s) {
  const w = zEase(t, 0, 0.2) * (1 - zEase(t, 0.72, 1));
  const load = zEase(t, 0, 0.26) * (1 - zEase(t, 0.34, 0.5));
  const scoop = zEase(t, 0.36, 0.6);
  addRot(B.pelvis, 0, s * 0.08 * load, 0);
  B.pelvis.position.y -= w * (0.1 * load + 0.05 * (1 - scoop));
  B.pelvis.position.z += w * (0.06 * scoop - 0.05 * load);
  blendRot(B.spine, w, lerp(0.5, 0.3, scoop), 0, 0);
  blendRot(B.neck, w, lerp(-0.3, -0.1, scoop), 0, 0);
  for (const side of [-1, 1]) {
    const arm = side < 0 ? B.shoulderL : B.shoulderR, el = side < 0 ? B.elbowL : B.elbowR;
    // Its shoulders are above the prey's head: the hands come in at chest height.
    blendRot(arm, w, lerp(-0.3, -0.85, scoop), side * lerp(0.9, -0.08, scoop), side * lerp(0.7, 0.04, scoop));
    blendRot(el, w, lerp(-0.35, -0.55, scoop), 0, 0);
  }
}

// The wrist falls first, then a delayed recovery through hips and
// shoulder. This layer runs after attack sampling, before foot support.
function missPose(z,B){
  if(!z.overreach||(!z.moveName&&!z.balance))return;
  const s=z.handSide,a=z.moveName?zEase(z.atkT,.762,1):zEase(z.balance/z.balanceTime,0,1);
  const w=a*z.overreach;
  if(!w)return;
  const arm=s<0?B.shoulderL:B.shoulderR;
  const elbow=s<0?B.elbowL:B.elbowR;
  const lean=z.obstructed?-.156:.224;
  B.pelvis.position.z+=lean*w*.17;
  B.pelvis.position.y-=.053*w;
  addRot(B.pelvis,.069*w,-.097*s*w,.06*s*w);
  addRot(B.spine,lean*w,-.227*s*w,-.126*s*w);
  addRot(B.neck,-.4*lean*w,.12*s*w,.07*s*w);
  addRot(arm,(z.obstructed?-.35:.3)*w,-.19*s*w,.21*s*w);
  addRot(elbow,-(z.obstructed?.88:.21)*w,0,0);
}
