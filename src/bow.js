/* ============================================================
   First-person compound bow: draw, release, retract & reload
   ============================================================ */
// Index order is load-bearing (hazards, audio and the rig refer to types by number), so new arrows are appended.
// Standard is always in the quiver; the six armory specials go in the 3 loadout slots (game.js: ARMORY / LOADOUT).
// Slots 1 and 5 held the retired Incendiary and Tether arrows; they stay empty so saved loadouts and the numbered types keep their meaning.
const ARROWS = [
  { key: 'std', name: 'Standard', color: hex('#dff3ff'), glow: [1.6, 2.2, 2.6], dmg: 1, speed: 1 },
  null,
  { key: 'boom', name: 'Blast Arrow', color: hex('#ff3df0'), glow: [3.5, 0.6, 3.2], dmg: 0.6, speed: 0.85 },       // detonates on impact (radius by level)
  { key: 'rail', name: 'Piercer', color: hex('#37f3ff'), glow: [0.5, 3.2, 4], dmg: 1.25, speed: 1.45 },            // flat and fast, passes through 2/3/5 bodies
  { key: 'frost', name: 'Cryo Arrow', color: hex('#9fe8ff'), glow: [1.2, 2.6, 4.2], dmg: 0.5, speed: 1 },          // slows (then freezes) what it hits
  null,
  { key: 'scatter', name: 'Splitter', color: hex('#ffd9a0'), glow: [3.4, 2.2, 1.2], dmg: 0.55, speed: 0.9 },       // breaks into 3/4/5 bolts mid-flight
  { key: 'shock', name: 'Shock Arrow', color: hex('#8fa8ff'), glow: [1.4, 1.9, 4.6], dmg: 0.8, speed: 1.05 },      // arcs to 2/3/5 neighbours
  { key: 'tracer', name: 'Tracer', color: hex('#7cff6b'), glow: [1.2, 4.2, 1], dmg: 0.6, speed: 1.15 },            // marks the infected through walls
];
const AT = { STD: 0, BLAST: 2, PIERCE: 3, FROST: 4, SCATTER: 6, SHOCK: 7, TRACER: 8 };
const BOW = {
  draw: 0, state: 'ready', t: 0, relFrom: 0, type: 0, nextType: -1, carryOld: false, hold: 0,
  swayT: 0, lagX: 0, lagY: 0, walkPhase: 0, walkAmt: 0, sprintAmt: 0, kick: 0, tipWorld: [0, 0, 0], handWorld: [0, 0, 0],
};
const BRACE = 0.13, DRAWLEN = 0.42, ARROW_LEN = 0.78, VM_SCALE = 0.92;
const LIMB_L = [0.1, 0.1, 0.095, 0.09, 0.085, 0.075];
const LIMB_REST = [0.10, 0.16, 0.22, 0.30, 0.38, -0.6];
const LIMB_BEND = [0.05, 0.11, 0.19, 0.27, 0.36, 0.22];
const LIMB_W = [0.032, 0.03, 0.027, 0.024, 0.021, 0.018];

function bowStartDraw() {
  if (BOW.state !== 'ready' || HOOK.state === 'reel' || HOOK.state === 'fly') return false;
  if (PLAYER.ammo[BOW.type] <= 0) { outOfArrows(); return false; }
  BOW.state = 'drawing'; BOW.hold = 0; AUD.drawStart(PLAYER.drawTime * (1 - BOW.draw)); return true;
}
function bowRelease() {
  if (BOW.state !== 'drawing') return null;
  if (BOW.draw < 0.2) { BOW.state = 'letdown'; AUD.drawStop(); return null; }
  const power = BOW.draw; BOW.relFrom = BOW.draw; BOW.state = 'release'; BOW.t = 0; BOW.kick = 1;
  return power;
}
function bowCancel() { if (BOW.state === 'drawing') { BOW.state = 'letdown'; AUD.drawStop(); } }
function bowSwap(type) {
  if (type === BOW.type && BOW.nextType < 0) return;
  if (BOW.state === 'ready' || BOW.state === 'drawing' || BOW.state === 'letdown') {
    AUD.drawStop(); BOW.nextType = type; BOW.state = 'reload'; BOW.t = 0; BOW.carryOld = true; BOW.draw = 0; AUD.swap();
  } else { BOW.nextType = type; }
}

function updateBow(dt, input) {
  const B = BOW;
  B.swayT += dt;
  if (B.state === 'drawing') {
    B.draw = Math.min(1, B.draw + dt / PLAYER.drawTime);
    if (B.draw >= 1) B.hold += dt;
  } else if (B.state === 'letdown') {
    B.draw = Math.max(0, B.draw - dt * 3.5); if (B.draw <= 0) B.state = 'ready';
  } else if (B.state === 'release') {
    B.t += dt; B.draw = 0;
    if (B.t > 0.14) { B.state = 'reload'; B.t = 0; B.carryOld = false; AUD.quiver(); }
  } else if (B.state === 'reload') {
    B.t += dt / PLAYER.reloadTime;
    if (B.carryOld && B.t >= 0.45) { B.carryOld = false; if (B.nextType >= 0) { B.type = B.nextType; B.nextType = -1; } AUD.quiver(); }
    if (!B.carryOld && B.nextType >= 0 && B.t < 0.45) { B.type = B.nextType; B.nextType = -1; }
    if (B.t >= 1) {
      if (B.nextType >= 0 && B.nextType !== B.type) { B.t = 0; B.carryOld = true; return; }
      B.nextType = -1;
      B.state = 'ready'; B.t = 0; AUD.nock();
      if (PLAYER.ammo[B.type] <= 0 || !arrowAvailable(B.type)) { B.type = firstLoaded(); }
      if (input.mouseDown && GAME.state === 'playing') bowStartDraw();
    }
  }
  B.kick = Math.max(0, B.kick - dt * 5);
}

// ---- viewmodel rendering -------------------------------------------------
const _bc = M4.create(), _bm = M4.create(), _lm = M4.create();
function vm(mesh, local, col, emit, skin) { const m = poolM(); M4.mul(m, _bm, local); drawItem(mesh, m, col, emit, 0, VM_ITEMS, skin); return m; }
const GAUNT_DARK = [.038,.044,.058], GAUNT_PLATE = [.27,.327,.392];
function vmBox(x, y, z, sx, sy, sz, col, emit, rx = 0, ry = 0, rz = 0, mesh = MESH.box) { M4.trs(_lm, x, y, z, rx, ry, rz, sx, sy, sz); return vm(mesh, _lm, col, emit); }
function vmSeg(a, b, w, t, col, emit, mesh = MESH.box, ref) { if (ref) M4.align(_lm, a[0], a[1], a[2], b[0], b[1], b[2], w, t, ref[0], ref[1], ref[2]); else M4.align(_lm, a[0], a[1], a[2], b[0], b[1], b[2], w, t, 1, 0, 0); return vm(mesh, _lm, col, emit); }

// The tip, the charge inside the field cartridge and its inventory colour
// use a single profile. Parts are baked once in +Y space. Only the transform
// and the pulse change per frame and use the existing instanced draw lists.
const KIT = {
  coal: [.026,.032,.044], slate: [.095,.13,.17], shell: [.28,.34,.40],
  foil: [.62,.71,.75], brass: [.64,.265,.078], ivory: [.64,.66,.59],
};
const KIT_IDS = [null,null,'blast','piercer','cryo',null,'splitter','shock','tracer'];
const KIT_HEADS = [], KIT_DROPS = [];
function kitParts() {
  const parts = [];
  function add(mesh, x,y,z, w,h,d, c, powered=false, rx=0,ry=0,rz=0) {
    parts.push({mesh, m:M4.trs(M4.create(), x,y,z, rx,ry,rz, w,h,d), c, powered});
  }
  return {parts, add};
}
function kitDraw(parts, frame, glow, list) {
  for (const it of parts)
    drawItem(it.mesh, M4.mul(poolM(),frame,it.m), it.c, it.powered ? glow : null, 0, list);
}
function chargeProfile(type) {
  if (KIT_HEADS[type]) return KIT_HEADS[type];
  const {parts,add} = kitParts(), {slate,coal,brass,foil,shell} = KIT, c = ARROWS[type].color;
  const band = (y,d,h,col,on=false) => add(MESH.cyl,0,y,0,d,h,d,col,on);
  const tip = (y,d,h,col,on=false) => add(MESH.cone,0,y,0,d,h,d,col,on);
  if (type === AT.STD) {
    band(-.34,.14,.30,slate); band(-.21,.18,.042,brass);
    tip(.145,.23,.71,foil);
  } else {
    band(-.425,.28,.15,slate); band(-.39,.285,.048,c,true);
    if (type === AT.BLAST) { // vented magenta drum
      band(-.08,.31,.54,c,true);
      for (const h of [-.30,.15]) band(h,.41,.104,shell);
      for (let i=0; i<5; i++) {
        const a = TAU*i/5;
        add(MESH.metal,.169*Math.sin(a),-.08,.169*Math.cos(a),.085,.43,.065,coal,false,0,a);
      }
      band(.212,.247,.06,brass); tip(.365,.246,.27,foil);
    } else if (type === AT.PIERCE) { // split rails about a fine, continuous line
      band(-.08,.102,.62,c,true); tip(.35,.104,.30,c,true);
      for (const s of [-1,1]) {
        add(MESH.metal,.102*s,-.08,0,.068,.61,.139,shell);
        add(MESH.cone,.102*s,.307,0,.097,.21,.157,foil);
      }
    } else if (type === AT.FROST) { // staggered bank of pale crystals
      band(-.24,.293,.28,foil); band(-.17,.31,.09,c,true);
      tip(.125,.24,.75,c,true);
      for (let j=0; j<5; j++) {
        const a=TAU*j/5;
        add(MESH.cone,.137*Math.sin(a),.08,.137*Math.cos(a),.137,.43+.095*(j%2),.15,
            j%2 ? c : [.34,.63,.86], j%2, .24,a);
      }
    } else if (type === AT.SCATTER) { // three independently capped petals
      band(-.272,.31,.21,brass);
      for (let j=0; j<3; j++) {
        const a=TAU*j/3, x=.13*Math.sin(a), z=.13*Math.cos(a);
        add(MESH.cyl,x,-.05,z,.14,.43,.14,coal);
        add(MESH.cyl,x,.12,z,.158,.09,.158,c,true);
        add(MESH.cone,x,.332,z,.176,.336,.176,foil,false,0,a);
      }
    } else if (type === AT.SHOCK) { // copper ribs and two violet prongs
      band(-.08,.17,.54,coal);
      for (let i=0; i<4; i++) band(-.30+i*.11,.322,.052,i%2?c:brass,i%2);
      for (const s of [-1,1]) {
        add(MESH.metal,s*.101,.212,0,.066,.40,.064,foil);
        add(MESH.cone,s*.101,.44,0,.088,.12,.088,c,true);
      }
    } else if (type === AT.TRACER) { // optical emitter in two crossed gimbals
      band(-.248,.21,.217,shell);
      add(MESH.sphere,0,.005,0,.264,.285,.264,c,true);
      add(MESH.ring,0,.005,0,.212,.45,.212,slate,false,1.18);
      add(MESH.ring,0,.005,0,.234,.44,.234,foil,false,-1.18,1.5);
      band(.208,.152,.177,slate); tip(.385,.176,.23,c,true);
    }
  }
  return KIT_HEADS[type] = parts;
}

function drawArrowModel(nock, dir, type, up, alpha = 1, emitBoost = 1) {
  const A = ARROWS[type], level = type ? Math.max(1,upLv(KIT_IDS[type])) : 0;
  const at = t => [nock[0]+dir[0]*t,nock[1]+dir[1]*t,nock[2]+dir[2]*t];
  const tip = at(ARROW_LEN), front = at(ARROW_LEN-.10);
  const cross = norm3([up[1]*dir[2]-up[2]*dir[1],up[2]*dir[0]-up[0]*dir[2],up[0]*dir[1]-up[1]*dir[0]]);
  const glow = A.glow.map(v=>v*(.35+.07*Math.sin(BOW.swayT*5))*emitBoost);
  vmSeg(nock, front, .010,.010, KIT.slate,null,MESH.cyl);
  // Three swept sails and a copper end cap. Keep the centre of the sight clear.
  for (let i=0; i<3; i++) {
    const a = i/3*TAU+.52;
    const radial = up.map((v,j)=>v*Math.cos(a)+cross[j]*Math.sin(a));
    const vane = (t,r)=>at(t).map((v,j)=>v+radial[j]*r);
    vmSeg(vane(.013,.012),vane(.084,.010),.0018,.014,i ? KIT.shell : A.color,
          i ? null : glow,MESH.box,radial);
    vmSeg(vane(.08,.010),vane(.116,.005),.0018,.009,KIT.coal,null,MESH.box,radial);
  }
  vmSeg(at(-.010),at(.011),.015,.015,KIT.brass,null,MESH.cyl);
  vmSeg(at(.115),at(.154),.013,.013,KIT.shell,null,MESH.cyl);
  vmSeg(at(.151),at(.161),.014,.014,A.color,glow,MESH.cyl);
  // Rank teeth read at the near end, even with the far end foreshortened.
  for (let i=0; i<level; i++) {
    const t=.172+.014*i;
    vmSeg(at(t),at(t+.006),.014,.014,A.color,glow,MESH.cyl);
  }
  const frame = M4.align(poolM(),...front,...tip,.104,.104,...up);
  kitDraw(chargeProfile(type),M4.mul(poolM(),_bm,frame),glow,VM_ITEMS);
  return tip;
}

// Four small strips advance across the inset cut into the Blender wrist
// shell. A collection briefly sweeps its colour through the same strips.
const KIT_PULSE = { t:-10, colour:KIT.foil };
function gearReceipt(colour) { KIT_PULSE.t = BOW.swayT; KIT_PULSE.colour = colour; }
function drawSleeve(a,b,w,h,led) {
  const arm = M4.align(poolM(),...a,...b,w,h,0,0,1);
  const frame = vm(MODEL.g_forearm,arm,GAUNT_PLATE,led,GAUNT_DARK);
  const elapsed = BOW.swayT - KIT_PULSE.t;
  for (let i=0;i<4;i++) {
    const k = elapsed>=0 && elapsed<.62 ? Math.max(0,1-Math.abs(elapsed-.10*i-.09)*4) : 0;
    const energy = clamp(4*BOW.draw-i,0,1);
    const light = led.map((v,j)=>v*(.10+.52*energy)*(1-k)+KIT_PULSE.colour[j]*k*.68);
    const panel = M4.trs(_lm,0,-.345+i*.036,.568,0,0,0,.273-i*.036,.016,.008);
    drawItem(MESH.box,M4.mul(poolM(),frame,panel),KIT.slate,light,0,VM_ITEMS);
  }
}

function drawHand(pos, carrying, led) {
  // right cyber gauntlet, fingers hooked on the string at pos; armoured forearm runs back out of view
  const S = .92, roll = carrying ? .24 * Math.sin(BOW.t*Math.PI) : -.14*BOW.kick;
  M4.trs(_lm,...pos,0,0,roll,S,S,S);
  const wrist = M4.pt(_lm,.05,-.03,.075,[]);
  vm(MODEL.g_right,_lm,GAUNT_PLATE,led,GAUNT_DARK);
  drawSleeve(wrist,[pos[0]+.24,pos[1]-.22,pos[2]+.50],.084,.078,led);
}

function drawBowViewmodel(camM, time, player) {
  const B = BOW, A = ARROWS[B.type];
  const d = B.state === 'release' ? 0 : B.draw;
  const dE = easeOut(d);
  // ---- place bow in camera space
  const breath = Math.sin(time * 1.3) * 0.004;
  const walk = B.walkAmt, spr = B.sprintAmt;
  const bobX = Math.sin(B.walkPhase) * 0.014 * walk * (1 + spr * 2.2), bobY = -Math.abs(Math.cos(B.walkPhase)) * 0.014 * walk * (1 + spr * 2.6);
  let tremX = 0, tremY = 0; if (B.hold > 2.2) { const k = Math.min(1, (B.hold - 2.2) / 2) * 0.004; tremX = (Math.random() - 0.5) * k; tremY = (Math.random() - 0.5) * k; }
  let gx = lerp(-0.12, -0.085, dE) + bobX + B.lagX * 0.6 + tremX, gy = lerp(-0.15, -0.098, dE) + bobY + breath + B.lagY * 0.6 + tremY - spr * 0.17, gz = -0.62 + B.kick * 0.03 + spr * 0.08;
  gx -= spr * 0.07;   // sprinting: bow swung low and out to the side
  let rx = 0.02 + spr * -0.95 + B.lagY * 1.2 + B.kick * 0.06, ry = 0.0 + B.lagX * -1.2 + spr * 0.55, rz = 0.4 - dE * 0.08 + spr * 0.85 + Math.sin(B.walkPhase) * 0.12 * spr;
  if(SETTINGS.camera==='body'){
    const c=FIELD_CAM, k=(1-.87*dE)*(1-.68*spr);
    // The archer's elbows trail a turn, then settle back into the aim line.
    gx-=c.angular.x*.009*k;
    gy+=(c.angular.y*.009+c.compression*.47-c.drive*.0022)*k;
    ry+=c.angular.x*.018*k; rx-=c.angular.y*.014*k;
    rz-=c.roll*.63+c.bank*.82*k;
  }
  // Small phase delay between breathing and the resting wrist, eased out while aiming.
  rz += Math.sin(time * 1.3 - 0.48) * 0.012 * (1 - dE) * (1 - spr);
  // reload: dip the bow slightly
  if (B.state === 'reload') { const k = Math.sin(clamp(B.t, 0, 1) * Math.PI); gy -= k * 0.02; rz -= k * 0.08; }
  // swap-in on game start / death anim
  gy -= (1 - player.vmIn) * 0.35; rx -= (1 - player.vmIn) * 0.6;
  M4.trs(_bc, gx, gy, gz, rx, ry, rz, VM_SCALE, VM_SCALE, VM_SCALE);
  M4.mul(_bm, camM, _bc);

  // ---- string / nock point
  let nockZ = BRACE + dE * DRAWLEN;
  if (B.state === 'release') { const t = B.t; nockZ = BRACE + B.relFrom * DRAWLEN * Math.exp(-t * 70) + 0.035 * Math.exp(-t * 16) * Math.sin(t * 95); }
  const bend = clamp((nockZ - BRACE) / DRAWLEN, -0.2, 1.1);
  // ---- limbs
  const tips = [];
  const glowK = 0.35 + d * 0.6 + (B.state === 'release' ? Math.exp(-B.t * 20) * 1.5 : 0);
  const limbGlow = A.glow.map(v=>v*glowK*.36);
  const led = A.glow.map(v=>v*(.27+.16*d));
  for (const s of [1, -1]) {
    let p = [0, s * 0.11, 0.008]; let camP = null;
    for (let i = 0; i < 6; i++) {
      const th = LIMB_REST[i] + LIMB_BEND[i] * bend;
      const q = [0, p[1] + s * LIMB_L[i] * Math.cos(th), p[2] + LIMB_L[i] * Math.sin(th)];
      // split limbs: two carbon blades with glowing belly strips
      const lw = LIMB_W[i], off = lw * 0.55;
      for (const sx of [-1, 1]) {
        const pa = [p[0] + sx * off, p[1], p[2]], qa = [q[0] + sx * off, q[1], q[2]];
        vmSeg(pa,qa,lw*.59,.022,KIT.coal,null,MESH.metal,[0,0,1]);
        if (i < 5) {
          const inset = t=>[pa[0],lerp(pa[1],qa[1],t)-s*Math.sin(th)*.0115,lerp(pa[2],qa[2],t)+Math.cos(th)*.0115];
          vmSeg(inset(.095),inset(.91),lw*.117,.002,A.color,limbGlow,MESH.box,[0,0,1]);
          vmSeg(inset(-.04),inset(.05),lw*.62,.003,i===0?KIT.brass:KIT.shell,null,MESH.metal,[0,0,1]);
        }
      }
      if (i === 4) camP = q;
      p = q;
    }
    // Openwork wheels. The spokes follow the existing limb bend.
    for (const side of [-1,1]) {
      vmBox(side*.006,camP[1],camP[2],.04,.080,.04,KIT.shell,null,0,0,Math.PI/2,MESH.ring);
      vmBox(side*.010,camP[1],camP[2],.039,.022,.039,A.color,limbGlow,0,0,Math.PI/2,MESH.ring);
    }
    for (let j=0;j<5;j++) {
      const a=TAU*j/5-s*bend*2;
      vmSeg(camP,[0,camP[1]+.04*Math.sin(a),camP[2]+.04*Math.cos(a)],.006,.016,
            j===0?KIT.brass:KIT.slate,null,MESH.metal);
    }
    vmBox(...camP,.022,.031,.022,KIT.brass,null,0,0,Math.PI/2,MESH.cyl);
    tips.push([camP[0], camP[1] + s * 0.005, camP[2] + 0.027]);
  }
  // ---- riser
  const rc = KIT.slate;
  vmBox(0, 0.1, -0.012, 0.03, 0.12, 0.05, rc, null, -0.25, 0, 0, MESH.metal);   // upper riser (sweeps forward)
  vmBox(0, -0.1, -0.012, 0.03, 0.12, 0.05, rc, null, 0.25, 0, 0, MESH.metal);   // lower riser
  vmBox(0, 0.01, -0.03, 0.026, 0.1, 0.03, rc, null, 0, 0, 0, MESH.metal);        // spine
  vmBox(0, 0.16, 0.004, 0.04, 0.03, 0.04, [0.08, 0.08, 0.1], null, 0, 0, 0, MESH.metal); // limb pockets
  vmBox(0, -0.16, 0.004, 0.04, 0.03, 0.04, [0.08, 0.08, 0.1], null, 0, 0, 0, MESH.metal);
  vmBox(0, -0.035, 0.012, 0.04, 0.1, 0.06, [0.05, 0.05, 0.06]);                   // grip
  for (const s of [-1,1]) {
    vmBox(.016,s*.105,-.012,.005,.085,.010,A.color,led,-s*.25);
    vmBox(0,s*.158,.016,.060,.033,.027,KIT.shell,null,0,0,0,MESH.metal);
    vmBox(0,s*.158,.030,.026,.016,.004,KIT.coal);
    for (const side of [-1,1]) {
      vmBox(.020*side,s*.158,.030,.010,.004,.010,KIT.brass,null,Math.PI/2,0,0,MESH.cyl);
      vmBox(.020*side,s*.158,.032,.005,.001,.005,KIT.coal,null,Math.PI/2,0,0,MESH.cyl);
    }
    vmBox(0,s*.158,.033,.016,.004,.002,A.color,led);
  }
  vmBox(0.012, 0.018, -0.004, 0.012, 0.008, 0.04, [0.2, 0.2, 0.22]);            // arrow shelf
  // sight
  vmBox(-0.035, 0.07, -0.03, 0.05, 0.012, 0.012, rc, null, 0, 0, 0, MESH.metal);
  vmBox(-.062,.07,-.03,.022,.11,.022,KIT.shell,null,Math.PI/2,0,0,MESH.ring);
  vmBox(-.062,.07,-.025,.020,.023,.020,KIT.brass,null,Math.PI/2,0,0,MESH.ring);
  vmBox(-.062,.059,-.03,.0018,.022,.0018,KIT.coal);
  vmBox(-.062,.07,-.03,.0035,.0035,.0035,A.color,led,0,0,0,MESH.sphere);
  // stabilizer
  vmSeg([0, -0.07, -0.02], [0, -0.075, -0.3], 0.012, 0.012, [0.08, 0.08, 0.09], null, MESH.cyl, [1, 0, 0]);
  vmSeg([0, -0.075, -0.3], [0, -0.076, -0.34], 0.028, 0.028, [0.12, 0.12, 0.14], A.glow.map(v => v * 0.35), MESH.cyl, [1, 0, 0]);
  // ---- left cyber gauntlet wrapped round the grip
  M4.trs(_lm,0,-.035,.012,0,0,0,1,1,1); vm(MODEL.g_left,_lm,GAUNT_PLATE,led,GAUNT_DARK);
  drawSleeve([-.006,-.101,.045],[-.16,-.34,.5],.086,.08,led);

  // ---- arrow + right hand
  const nock = [0.014, 0.02, nockZ];
  let handPos = nock.slice(); let arrowNock = null, arrowDir = [0, 0, -1], arrowUp = [0, 1, 0]; let carrying = false;
  const Q = [0.3, -0.36, 0.34];
  if (B.state === 'ready' || B.state === 'drawing' || B.state === 'letdown') { arrowNock = nock; }
  else if (B.state === 'release') {
    const k = easeOut(B.t / 0.14); handPos = [nock[0] + 0.05 * k, nock[1] - 0.01 * k, BRACE + B.relFrom * DRAWLEN + 0.06 * k];
  } else if (B.state === 'reload') {
    const t = clamp(B.t, 0, 1);
    const start = B.carryOld ? nock : [nock[0] + 0.05, nock[1] - 0.01, BRACE + DRAWLEN * 0.8];
    if (t < 0.45) { const k = easeInOut(t / 0.45); handPos = [lerp(start[0], Q[0], k), lerp(start[1], Q[1], k), lerp(start[2], Q[2], k)];
      if (B.carryOld) { arrowNock = handPos; const dk = k; arrowDir = norm3([lerp(0, 0.25, dk), lerp(0, 0.75, dk), lerp(-1, -0.6, dk)]); carrying = true; }
    } else {
      const k = easeInOut((t - 0.45) / 0.55);
      handPos = [lerp(Q[0], nock[0], k), lerp(Q[1], nock[1], k), lerp(Q[2], nock[2], k)];
      // arc over: lift slightly mid-way
      handPos[1] += Math.sin(k * Math.PI) * 0.08; handPos[0] += Math.sin(k * Math.PI) * 0.03;
      arrowNock = handPos; carrying = true;
      arrowDir = norm3([lerp(0.3, 0, k), lerp(0.85, 0, k), lerp(-0.45, -1, k)]);
      arrowUp = norm3([0, lerp(0.4, 1, k), lerp(0.9, 0, k)]);
    }
  }
  // string (two segments from cams to nock / hand)
  const sp = (B.state === 'ready' || B.state === 'drawing' || B.state === 'letdown') ? nock : [0.012, 0.02, nockZ];
  const strCol = [0.6, 0.65, 0.7], strE = [A.glow[0] * 0.2 * (0.5 + d), A.glow[1] * 0.2 * (0.5 + d), A.glow[2] * 0.2 * (0.5 + d)];
  for (const tip of tips) {
    const flutter = B.state==='release' ? .010*Math.sin(B.t*168)*Math.exp(-B.t*24) : 0;
    const mid = [(sp[0]+tip[0])*.5+flutter,(sp[1]+tip[1])*.5,(sp[2]+tip[2])*.5];
    vmSeg(tip,mid,.00235,.00235,strCol,strE);
    vmSeg(mid,sp,.00235,.00235,strCol,strE);
  }
  // cable guard
  vmSeg([tips[0][0] + 0.004, tips[0][1], tips[0][2] - 0.02], [tips[1][0] + 0.004, tips[1][1], tips[1][2] - 0.02], 0.002, 0.002, [0.25, 0.25, 0.28], null);
  if (arrowNock) {
    const tip = drawArrowModel(arrowNock, arrowDir, B.type, arrowUp, 1, carrying ? 0.7 : 1 + d);
    vmToWorld(camM, tip, B.tipWorld);
    B.hasVisibleArrow = true;
  } else B.hasVisibleArrow = false;
  drawHand(handPos,carrying,led);
  vmToWorld(camM, handPos, B.handWorld);
}

// viewmodel is drawn with its own FOV; map a bow-local point to the world point that lands on the same pixel
const VM_FOV = 60, _vc = [0, 0, 0];
function vmToWorld(camM, p, out) {
  M4.pt(_bc, p[0], p[1], p[2], _vc);
  const k = Math.tan(PLAYER.fov * Math.PI / 360) / Math.tan(VM_FOV * Math.PI / 360);
  M4.pt(camM, _vc[0] * k, _vc[1] * k, _vc[2], out);
}
