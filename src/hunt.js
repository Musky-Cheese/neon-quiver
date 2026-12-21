// Give each body a recognisable approach. Its spawn seed also sets the
// voice, the distance of the first break in pace and the length of the hold.
// These choices never consume random numbers from the wave generator.
function initHunt(z) {
  const k = (z.seed * 3.37) % 1;
  const style = z.type === 'walker'
    ? (k < .29 ? 'watch' : k < .55 ? 'drag' : k < .81 ? 'veer' : 'press')
    : z.type === 'runner' ? (k < .56 ? 'cut' : 'coil')
    : z.type === 'brute' ? 'heave' : '';
  z.hunt = {
    avoid:0,yield:0,bankStep:0,scan:(z.seed%1)*.173,pass:0,passT:0,style, time: 0, rest: 0, load: 0, push: 0, bank: 0, probe: 0, clear: false,
    range: (z.type === 'runner' ? 8.6 : 5.65) + (z.seed * 2.07 % 1) * 3.3,
    hold: (style === 'coil' ? .43 : style === 'heave' ? .68 : .84) + z.holdR * .49,
    voice: .88 + .23 * (z.seed * 1.73 % 1), calls: 0, steps: 0, stepAt: 0, warned: false,
  };
}

// Some Runners read a steady crossing on their normal sight checks.
// Forget the line after a break in contact. A change of pace or a feint
// costs them several observations before they trust the new heading.
function readStride(z,p,dist){
  if(!z.los||dist>16||z.crawl||z.stun||z.chill||z.balance||z.moveName||
     z.signal||z.vault||z.down||z.sleep>0||z.wakeBlend>0||z.escort||
     Math.abs(p.y-z.y)>.38||Math.abs(p.vy)>1.9||!p.grounded||
     SETTINGS.difficulty==='assisted'){
    z.intercept=null;
    return;
  }
  const now=GAME.playT,a=z.intercept;
  if(!a||now<=a.time||now-a.time>.36){
    z.intercept={x:p.x,z:p.z,time:now,vx:0,vz:0,run:0,confidence:0,offset:0,applied:-1};
    return;
  }
  const dt=now-a.time,vx=(p.x-a.x)/dt,vz=(p.z-a.z)/dt;
  const s=Math.hypot(vx,vz),previous=Math.hypot(a.vx,a.vz);
  const align=vx*a.vx+vz*a.vz;
  const steady=s>.89&&s<6.65&&previous>.79&&align>.957*s*previous&&Math.abs(previous-s)<1.51;
  a.x=p.x;a.z=p.z;a.time=now;
  a.run=steady?a.run+dt:0;
  a.confidence=zEase(a.run,.084,.292);
  a.vx=steady?lerp(a.vx,vx,.68):vx;
  a.vz=steady?lerp(a.vz,vz,.68):vz;
}
// Bend an available approach, never the actual strike. Keep the assigned
// side in a pack. A blocked lane falls back to the ordinary ring slot.
function leadStride(z,d,ux,uz,dt){
  const a=z.intercept;
  if(!a||z.moveName||z.atkCd>.29||z.stuckT>.085||z.escort||
     z.crawl||z.signal||z.stun||z.chill||z.balance||z.vault||z.down||
     z.flinch||z.detour?.active||z.pathMetres!=null||d<1.91||
     SETTINGS.difficulty==='assisted'||GAME.playT-a.time>.3)return;
  const lateral=a.vx*uz-a.vz*ux;
  const advance=Math.max(1.81,d+(a.vx*ux+a.vz*uz)*.55);
  const goal=d*a.confidence*clamp(lateral*.612/advance,-.508,.508);
  a.offset=lerp(a.offset,goal,Math.min(1,dt*12));
  if(Math.abs(a.offset)<.02)return;
  const tangent=(_rt[0]-z.x)*uz-(_rt[1]-z.z)*ux;
  const radius=Math.max(.3,(_rt[0]-z.x)*ux+(_rt[1]-z.z)*uz);
  const w=a.offset*radius/d-(MELEE.held.length===1?tangent*.65*a.confidence:0);
  const x=_rt[0]+uz*w,y=_rt[1]-ux*w;
  // Sweep the whole approach at shoulder width. A 1.5 m navigation
  // cell can include both the edge of a barrier and a clear lane.
  if(walkLane(z.x,z.z,z.y,x,y,.32*z.scale)&&
     Math.abs(groundAt(x,y,z.y+.25,.23)-z.y)<.25){
    _rt[0]=x;_rt[1]=y;
    a.applied=STEPN.n;
  }
}

// One short diversion, checked on the same side throughout. Test the next
// couple of metres, not an imaginary path all the way across the player.
function huntBend(z, p, d, amount, dt) {
  const h = z.hunt, dx = (p.x - z.x) / d, dz = (p.z - z.z) / d;
  const x = dx + dz * amount, y = dz - dx * amount;
  if ((h.probe -= dt) <= 0) {
    h.probe = .135;
    const reach = z.type === 'runner' ? 2.8 : 1.85;
    const l = reach / Math.hypot(x, y);
    const tx = z.x + x * l, tz = z.z + y * l;
    h.clear = navOpen(tx, tz) && Math.abs(groundAt(tx, tz, z.y + .23, .22) - z.y) < .33 &&
      rayWorld(z.x, z.y + .55, z.z, x, 0, y, reach + .28) === null;
  }
  if (h.clear) {
    _rt[0] += dz * amount * d;
    _rt[1] -= dx * amount * d;
  }
  return h.clear ? amount : 0;
}

function huntApproach(z, p, d, reach, dt) {
  const h = z.hunt;
  if (!h.style) return 1;
  h.rest = Math.max(0, h.rest - dt);
  const ok = !z.balance && z.los && z.mode === 'pursue' && z.state === 'walk' && d < 19 &&
    d > reach + (z.type === 'runner' ? 2.28 : .91) && !_rt[2] && !z.down && !z.crawl &&
    !(z.sleep > 0) && !z.wakeBlend && !z.stumble && !z.stun && !z.chill && !z.flinch &&
    // Getting back up to speed from a stop also trips the stall timer.
    // Allow for acceleration here. Collision and mantle tests still run.
    !(z.burn > 0) && (z.stuckT < .24 || (h.time && h.released && h.time < h.hold + .65)) &&
    z.pathMetres == null && z.y - z.floor < .2 &&
    !(z.z > 201 && sakuraCrosses(z.x, z.z, p.x, p.z));
  let load = 0, push = 0, bank = 0, speed = 1;
  if (!ok) {
    h.time = 0;
  } else if (h.style === 'drag') {
    // The weak leg catches, the other one has to haul it through.
    const a = Math.sin(z.phase * .66 + z.seed);
    load = zEase(a, -.3, .94);
    speed = 1.28 - .76 * load;
  } else if (h.style !== 'press') {
    const side = z.side;
    const runner = z.type === 'runner';
    const bend = h.style === 'veer' || h.style === 'cut';
    if (!h.time && !h.rest && d <= h.range && d > (runner ? 7.25 : reach + 2.45)) {
      h.time = dt;
      h.rest = 5.4 + 4 * z.holdR;
      h.probe = 0;
      h.released = false;
      h.watched = false;
      if (!bend) infectedCall(z, h.style === 'heave' ? 'bellow' : 'inhale', 2);
    } else if (h.time) h.time += dt;
    if (h.time) {
      if (bend) {
        const t = h.time / (runner ? .83 : 1.52);
        // The shoulder moves first, followed by a single angled step.
        const lean = zEase(t, 0, .23) * (1 - zEase(t, .48, .88));
        const cut = zEase(t, .05, .32) * (1 - zEase(t, .52, .95));
        bank = huntBend(z, p, d, side * cut * (runner ? .86 : .73), dt);
        load = h.clear ? lean : 0;
        speed = 1 - .19 * load + .14 * zEase(t, .64, .9);
        if (t >= 1) h.time = 0;
      } else {
        // A watcher holds eye contact. Turning away releases it early,
        // but even a player who stands perfectly still can never pin it.
        if (h.style === 'watch' && h.time < h.hold) {
          const dot = ((p.x - z.x) * Math.sin(p.yaw) + (p.z - z.z) * Math.cos(p.yaw)) / d;
          if (dot > .84) h.watched = true;
          if (h.watched && dot < .45 && h.time > .55) h.time = h.hold;
        }
        const t = h.time - h.hold;
        load = zEase(h.time, 0, .28) * (1 - zEase(t, -.065, .23));
        push = zEase(t, -.04, .22) * (1 - zEase(t, runner ? .44 : 1.02, runner ? .7 : 1.38));
        if (!h.released && t >= 0) {
          h.released = true;
          if (h.style !== 'heave') infectedCall(z, runner ? 'shriek' : 'snarl', 2);
        }
        speed = 1 - load * (runner ? .78 : .99) + push * (runner ? .14 : h.style === 'heave' ? .39 : .64);
        if (t > (runner ? .7 : 1.38)) h.time = 0;
      }
    }
  }
  // Soften interruptions without carrying momentum into an attack.
  const a = Math.min(1, dt * 14);
  h.load += (load - h.load) * a;
  h.push += (push - h.push) * a;
  h.bank += (bank - h.bank) * a;
  if(h.style==='cut'){
    const t=z.intercept?.applied===STEPN.n?clamp(z.intercept.offset*2/d,-1,1):0;
    h.cross=lerp(h.cross||0,t,Math.min(1,dt*10.5));
  }
  return speed;
}

// Layer over the captured upper body before the terrain and foot solve.
// No root translations here. Hit boxes follow the same skeleton as the mesh.
function huntPose(z, B, m, dt) {
  const h = z.hunt;
  if (!h?.style || z.burn > 0 || z.stun || z.chill || z.flinch || GAME.state !== 'playing') return;
  const free = z.moveName ? 1 - zEase(z.atkT, 0, .18) * (1 - zEase(z.atkT, .81, 1)) : 1;
  // Let the dragging shoulder settle after the weak foot releases. The
  // underlying body speed still follows the unfiltered attack clock.
  if (h.style === 'drag') m.dragging = lerp(m.dragging, h.load, 1 - Math.exp(-dt * 12));
  if (!free) return;
  const s = z.side, a = (h.style === 'drag' ? m.dragging : h.load) * free;
  const b = h.push * free, w = m.energy * free;
  const arm = s > 0 ? B.shoulderR : B.shoulderL, elbow = s > 0 ? B.elbowR : B.elbowL;
  if (h.style === 'press') {
    const reach = w * (.65 + .18 * Math.cos(TAU * m.phase - .25));
    blendRot(arm, reach, -1.45, s * .14, s * .19);
    addRot(B.neck, -.1 * w, .09 * s * w, -.16 * s * w);
    return;
  }
  if(h.style==='cut'){
    // Lead with the near shoulder but keep watching the player. This
    // unloads before either hand can reach the player's collision shape.
    const bank=(h.cross||0)*free;
    if(Math.abs(bank)>.005){
      const along=bank>0?B.shoulderR:B.shoulderL;
      const trail=bank>0?B.shoulderL:B.shoulderR;
      addRot(B.spine,.087*Math.abs(bank),.141*bank,-.235*bank);
      addRot(B.neck,-.091*Math.abs(bank),-.369*bank,.153*bank);
      addRot(along,.236*Math.abs(bank),-.108*bank,.215*bank);
      addRot(trail,-.264*Math.abs(bank),.105*bank,-.127*bank);
    }
  }
  if (a + b + Math.abs(h.bank) < .005) return;
  if (h.style === 'drag') {
    B.pelvis.position.y -= .047 * a;
    addRot(B.spine, .21 * a, -.13 * s * a, .17 * s * a);
    addRot(B.neck, -.13 * a, .11 * s * a, .18 * s * a);
    blendRot(arm, .78 * a, -.38, s * .12, .2 * s);
    blendRot(elbow, .7 * a, -.12, 0, 0);
  } else if (h.style === 'veer' || h.style === 'cut') {
    addRot(B.spine, .115 * a, s * .2 * a, -.16 * h.bank);
    addRot(B.neck, -.12 * a, -s * .19 * a, -.16 * s * a);
    addRot(arm, .36 * a, 0, .23 * s * a);
    addRot(elbow, -.41 * a, 0, 0);
  } else {
    const watch = h.style === 'watch';
    const coil = watch ? -.18 : .23;
    const snap = watch ? zEase(h.time, .19, .31) * (1 - zEase(h.time, .34, .56)) : 0;
    B.pelvis.position.y -= (watch ? .016 : .085) * a;
    addRot(B.spine, coil * a + .23 * b, .16 * s * a, -.11 * s * a);
    addRot(B.neck, -coil * a - .17 * b - .19 * snap, s * (-.15 * a + .23 * snap), s * (.44 * a - .16 * b));
    addRot(B.jaw, .12 * a + .19 * b, 0, 0);
    blendRot(arm, .78 * a, watch ? -.1 : .43, .12 * s, .2 * s);
    blendRot(elbow, .7 * a, watch ? -.12 : -1.25, 0, 0);
    addRot(arm, -.54 * b, 0, .19 * s * b);
  }
}

// Keep a short-lived passing side when a slower neighbour fills a lane.
// Only probe a local pair of footholds. A blocked door becomes single file.
// Existing flow, pursuit, mantle and strike ownership remain authoritative.
function packStep(z,dx,dz,side,heavy){
  const span=heavy?1.03:1.36,reach=z.type==='runner'?2.33:1.86;
  const x=dx*reach+dz*side*span,y=dz*reach-dx*side*span;
  const tx=z.x+x,tz=z.z+y;
  if(!navOpen(tx,tz)||!navOpen(z.x+x*.54,z.z+y*.54))return false;
  if(Math.abs(groundAt(tx,tz,z.y+.24,.24)-z.y)>.33)return false;
  return rayWorld(z.x,z.y+.48,z.z,x,0,y,Math.hypot(x,y)+.27)===null;
}
function packApproach(z,dt,d){
  const h=z.hunt;
  if(!h||z.mode==='divert'||z.moveName||z.crawl||z.tok||z.balance||z.down||z.stun||z.wakeBlend||
    z.vault||z.pathMetres!=null||d<5.4||d>24||z.sleep>0||z.state!=='walk'||_rt[2]||
    z.mode==='search'||z.mode==='investigate'){
    if(h)h.bankStep=h.pass=h.passT=h.avoid=h.yield=0;
    return 1;
  }
  const x=_rt[0]-z.x,y=_rt[1]-z.z,len=Math.hypot(x,y);
  if(len<.84)return 1;
  const dx=x/len,dz=y/len;
  if(h.passT>0)h.passT-=dt;
  if((h.scan-=dt)<=0){
    h.scan=.185+.064*z.holdR;
    let ahead=false,left=0,right=0;
    for(const q of zombieCandidates(z.x-4.2,z.x+4.2,z.z-4.2,z.z+4.2)){
      if(q===z||q.dead||Math.abs(q.y-z.y)>1.12)continue;
      const ax=q.x-z.x,az=q.z-z.z,long=ax*dx+az*dz;
      if(long<-.65||long>3.76)continue;
      const lat=ax*dz-az*dx,r=Math.abs(lat);
      if(r>2.87)continue;
      const weight=(4-long)/(1+Math.abs(r-1.34));
      if(lat<0)left+=weight;else right+=weight;
      if(long>.55&&r<.52*(z.scale+q.scale)&&(q.mv||0)<z.speed*1.26)ahead=true;
    }
    const obstacle=z.stuckT>.31&&!h.time;
    h.avoid=h.yield=0;
    if(ahead||obstacle){
      let side=h.passT>0&&h.pass?h.pass:Math.abs(left-right)<.27?z.side:left<right?-1:1;
      const heavy=z.type==='brute';
      if(!packStep(z,dx,dz,side,heavy)){
        side=-side;
        if(!packStep(z,dx,dz,side,heavy))side=0;
      }
      if(side){
        h.pass=side;h.passT=.93;
        h.avoid=side*(obstacle?.688:z.type==='runner'?.493:heavy?.291:.424);
      }else if(ahead)h.yield=.205;
    }
  }
  h.bankStep=lerp(h.bankStep||0,h.avoid,Math.min(1,dt*7.4));
  if(Math.abs(h.bankStep)>.005){
    const offset=Math.min(len,4.77)*h.bankStep*(1-.64*Math.abs(h.bank));
    _rt[0]+=dz*offset;_rt[1]-=dx*offset;
  }
  return 1-h.yield;
}
