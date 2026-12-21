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
  recurve:false,limbs:null,impact:null,transfer:null,pinWorld:[0,0,0],
  draw: 0, swapFrom:0, redrawing:false, quick:null, releaseSlope:[0,0], state: 'ready', t: 0, relFrom: 0, type: 0, nextType: -1, carryOld: false, hold: 0,
  swayT: 0, lagX: 0, lagY: 0, walkPhase: 0, walkAmt: 0, sprintAmt: 0, kick: 0, tipWorld: [0, 0, 0], handWorld: [0, 0, 0],
};
// Both bows share the grip, arrow shelf and serving. The field bow trades
// speed at impact for a faster shot cycle and a shorter audible radius.
const FIELD_BOW={draw:.76,nock:.54,speed:.82,impact:.82,noise:7};
const BRACE = 0.13, DRAWLEN = 0.42, ARROW_LEN = 0.78, VM_SCALE = 0.92;
const LIMB_L = [.100,.095,.090,.085];
const LIMB_REST = [.109,.191,.266,.352];
const LIMB_BEND = [.129,.214,.314,.428];

// Both rims and cable segments meet the same guide on the riser.
function cableGuide(side){return [-.072+side*.005,-.124,.035]}
// The cams pick up quickly and slow as the limbs load. Keep the last
// third of the stroke visible. Only the viewmodel uses this curve.
function bowPull(d){return d*(1.33-.33*d);}
function bowStartDraw() {
  if(BOW.state==='letdown')BOW.redrawing=true;
  if (BOW.state !== 'ready' || HOOK.state === 'reel' || HOOK.state === 'fly') return false;
  if (PLAYER.ammo[BOW.type] <= 0) { outOfArrows(); return false; }
  BOW.state = 'drawing'; BOW.quick=null; BOW.hold = 0; AUD.drawStart(PLAYER.drawTime * (1 - BOW.draw),BOW.recurve); return true;
}
function bowRelease() {
  if (BOW.state !== 'drawing') return null;
  if (BOW.draw < 0.2) { bowCancel(); return null; }
  // Keep the hand where the string was under load. The freed string
  // moves much farther than the fingertips in the first 16 ms.
  const power = BOW.draw; BOW.relFrom = BOW.draw; BOW.state = 'release'; BOW.t = 0; BOW.kick = 1;
  // A successful follow-up belongs to this one release. Piercing a
  // second body or landing five splitter fragments cannot stack the perk.
  const tier=upLv('quick');
  BOW.quick=tier && inQuickWindow(BOW) ? {tier,rate:1} : null;
  return power;
}
function inQuickWindow(b){return b.draw===1&&b.hold<=.25;}
function quickHit(arrow){
  const token=arrow.quick,b=BOW;
  if(!token||token!==b.quick||token.rate!==1||b.carryOld||!(b.state==='release'||b.state==='reload'))return;
  token.rate=1/(1-UPG.quick[token.tier]);
  gearReceipt([3.8,1.7,.43]);
  AUD.ratchet();
}
function bowCancel() {
  BOW.redrawing=false;
  if (BOW.state !== 'drawing') return;
  BOW.state='letdown'; BOW.hold=0;
  AUD.letDown(BOW.draw);
}
function bowSwap(type) {
  if (type === BOW.type && BOW.nextType < 0) return;
  if (BOW.state === 'ready' || BOW.state === 'drawing' || BOW.state === 'letdown') {
    BOW.swapFrom=BOW.draw; BOW.relFrom=0; BOW.quick=null; BOW.hold=0; BOW.redrawing=false;
    if(BOW.draw)AUD.letDown(BOW.draw); else AUD.drawStop();
    BOW.nextType = type; BOW.state = 'reload'; BOW.t = 0; BOW.carryOld = true; BOW.draw = 0; AUD.swap();
  } else { BOW.nextType = type; }
}

// A blow applies velocity to the bow arm. The two independent damped
// modes carry momentum between hits. Only a live grip can sustain load.
// This runs on the simulation clock, never on a render or mirror pass.
function bowImpact(z,side) {
  const b=BOW.impact??={x:0,y:0,vx:0,vy:0};
  const force=z.moveName==='maul'?1:z.moveName==='drive'?.83:z.moveName==='snare'?.46:z.crawl?.38:.59;
  b.vx=clamp(b.vx-side*force*34,-40,40);
  b.vy=clamp(b.vy+force*40,-48,48);
}
function bowRecover(B,dt) {
  const b=B.impact;
  if(!b)return;
  const held=PLAYER.captor?.moveName==='snare';
  const w=B.recurve?22.1:18.9,d=B.recurve?16.5:13.3;
  const decay=Math.exp(-dt*d),c=decay*Math.cos(dt*w),s=decay*Math.sin(dt*w)/w;
  const tx=held?-.217*PLAYER.captor.handSide:0,ty=held?.502:0;
  const x=b.x-tx,y=b.y-ty;
  b.x=tx+(c+d*s)*x+s*b.vx;
  b.y=ty+(c+d*s)*y+s*b.vy;
  b.vx=(c-d*s)*b.vx-s*(w*w+d*d)*x;
  b.vy=(c-d*s)*b.vy-s*(w*w+d*d)*y;
  if(!held&&Math.abs(b.x)+Math.abs(b.y)+.04*(Math.abs(b.vx)+Math.abs(b.vy))<.001)B.impact=null;
}
function updateBow(dt, input) {
  const B = BOW;
  bowRecover(B,dt);
  B.swayT += dt;
  if (B.state === 'drawing') {
    const last = B.draw;
    B.draw = Math.min(1, B.draw + dt / PLAYER.drawTime);
    if(last<1 && B.draw===1)AUD.anchor(B.type,B.recurve);
    if (B.draw >= 1) B.hold+=Math.max(0,dt-(1-last)*PLAYER.drawTime);
  } else if (B.state === 'letdown') {
    B.draw = Math.max(0, B.draw - dt * 3.5);
    if(B.draw<=0){
      B.state='ready';
      if(B.redrawing&&input.mouseDown&&GAME.state==='playing')bowStartDraw();
      B.redrawing=false;
    }
  } else if (B.state === 'release') {
    B.t += dt; B.draw = 0; B.hold=0;
    if (B.t > 0.14) { B.state = 'reload'; B.t = 0; B.transfer=null; B.carryOld = false; AUD.quiver(); }
  } else if (B.state === 'reload') {
    const before = B.t;
    B.t += dt*(B.quick?.rate||1)/PLAYER.reloadTime;
    if(before<.762 && B.t>=.762)AUD.slide(B.type);
    if (B.carryOld && B.t >= 0.45) { B.carryOld = false; if (B.nextType >= 0) { B.type = B.nextType; B.nextType = -1; } AUD.quiver(); }
    if (!B.carryOld && B.nextType >= 0 && B.t < 0.45) { B.type = B.nextType; B.nextType = -1; }
    if (B.t >= 1) {
      if (B.nextType >= 0 && B.nextType !== B.type) { B.t = 0; B.carryOld = true; B.swapFrom=0; B.relFrom=0; B.quick=null; return; }
      B.nextType = -1;
      B.state = 'ready'; B.t = 0; B.quick=null; AUD.nock(B.type);
      if (PLAYER.ammo[B.type] <= 0 || !arrowAvailable(B.type)) { B.type = firstLoaded(); }
      if (input.mouseDown && GAME.state === 'playing') bowStartDraw();
    }
  }
  B.kick = Math.max(0, B.kick - dt * 5);
}

// ---- viewmodel rendering -------------------------------------------------
const _bc = M4.create(), _bm = M4.create(), _lm = M4.create();
function vm(mesh, local, col, emit, skin) { const m = poolM(); M4.mul(m, _bm, local); drawItem(mesh, m, col, emit, 0, VM_ITEMS, skin); return m; }
const GAUNT_DARK = [.041,.044,.04], GAUNT_PLATE = [.136,.149,.153], UNPAINTED=[1,1,1];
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
  const glow=A.glow.map(v=>v*(.35+.07*Math.sin(BOW.swayT*5))*emitBoost);
  vmSeg(nock,front,1,1,UNPAINTED,glow,MESH.nqNocked,up);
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
function drawSleeve(a,b,w,h,led,side,squeeze) {
  // The wrist follows the bow. As it turns, guide the elbow back towards
  // the shoulder in camera space so a sleeve never swings up past the lens.
  const end=M4.pt(_bc,...b,[]);
  const bend=clamp((end[1]-.72*Math.min(end[2],0)+.24)/.14,0,1);
  if(bend>0){
    const k=bend*bend*(3-2*bend);
    end[0]=lerp(end[0],side*(side<0?.276:.325),k);
    end[1]=lerp(end[1],-.408,k);
    end[2]=lerp(end[2],-.116,k);
    b=M4.pt(M4.invert(poolM(),_bc),...end,[]);
  }
  wristFold(a,b,squeeze);
  const arm = M4.align(poolM(),...a,...b,w,h,0,0,1);
  if(side>0){
    const turn=.053*handLoad(BOW)+.11*squeeze+.036*BOW.kick;
    const sleeve=M4.trs(poolM(),0,0,0,0,turn,0,1,1,1);
    vm(MESH.nqSleeve,M4.mul(poolM(),arm,sleeve),UNPAINTED,null);
    return;
  }
  const frame = vm(MODEL.g_forearm,arm,GAUNT_PLATE,led,GAUNT_DARK);
  drawItem(MESH.nqCuff,frame,UNPAINTED,null,0,VM_ITEMS);
  const elapsed = BOW.swayT - KIT_PULSE.t;
  for (let i=0;i<4;i++) {
    const k = elapsed>=0 && elapsed<.62 ? Math.max(0,1-Math.abs(elapsed-.10*i-.09)*4) : 0;
    const energy = clamp(4*BOW.draw-i,0,1);
    const light = led.map((v,j)=>v*(.10+.52*energy)*(1-k)+KIT_PULSE.colour[j]*k*.68);
    const panel = M4.trs(_lm,0,(-189+19.7*i)/550,.641,0,0,0,.219-i*.02,.012,.008);
    drawItem(MESH.box,M4.mul(poolM(),frame,panel),KIT.slate,light,0,VM_ITEMS);
  }
}

// Keep the sight picture through impact. The world projection and the
// harness use the same weight. Neither input nor launch waits for the rig.
function sightWeight(B){
  if(B.state==='drawing'||B.state==='letdown')return easeOut(B.draw);
  if(B.state==='release')return easeOut(B.relFrom);
  if(B.state!=='reload')return 0;
  if(B.carryOld)return easeOut(B.swapFrom)*(1-fingerEase(B.t,0,.31));
  return easeOut(B.relFrom)*(1-fingerEase(B.t,.122,.655));
}
// The HUD and the physical sight both converge on this point on the
// launch ray. Trajectory and spread are still solved entirely by fireArrow.
function sightPoint(p){
  const y=p.yaw+p.swayX,a=p.pitch+p.swayY,l=16*Math.cos(a);
  return [p.x-l*Math.sin(y),p.y+p.eyeH-(p.sink||0)+16*Math.sin(a),p.z-l*Math.cos(y)];
}
const COMPOUND_SIGHT=[.055,.084,-.002],FIELD_SIGHT=[.038,.088,.001];
function anchorSight(B,camM,p,lift){
  // Work in the camera's local frame first. Both passes see the same
  // lens warp, so only their pinhole fields of view need conversion.
  const dot=B.recurve?FIELD_SIGHT:COMPOUND_SIGHT;
  const weight=fingerEase(lift,.15,.98)*p.vmIn;
  if(weight>0){
    const aim=sightPoint(p),x=aim[0]-camM[12],y=aim[1]-camM[13],z=aim[2]-camM[14];
    const axis=i=>camM[i]*x+camM[i+1]*y+camM[i+2]*z;
    const depth=axis(8);
    if(depth<-.1){
      M4.pt(_bc,...dot,_vc);
      const k=_vc[2]*Math.tan(VM_FOV*Math.PI/360)/(depth*Math.tan(p.fov*Math.PI/360));
      _bc[12]+=(k*axis(0)-_vc[0])*weight;
      _bc[13]+=(k*axis(4)-_vc[1])*weight;
    }
  }
  vmToWorld(camM,dot,B.pinWorld);
}
function bowFollow(B){
  const elapsed=B.state==='release'?B.t:B.state==='reload'&&!B.carryOld?.14+B.t*PLAYER.reloadTime:1;
  const pull=bowPull(B.relFrom);
  const strength=pull*(SETTINGS.camera==='steady'?.31:1);
  const wave=strength*Math.exp(-elapsed*(B.recurve?15:12.6))*Math.sin(elapsed*(B.recurve?48:39));
  const lift=elapsed<.46?pull*(1-fingerEase(elapsed,.096,.46)):handLoad(B);
  return [wave,lift];
}
// A quarter cycle up to separation, followed by the free response of the
// string. A shorter pull stores less energy. The simulation ray is live
// immediately, even on a display fast enough to show an intermediate pose.
// The serving rolls sideways over the pads before the power stroke.
// Only the visual handoff uses this interval. Ballistics starts on input.
const FINGER_ROLL=.00176;
function stringStroke(power,type,recurve){
  return FINGER_ROLL+Math.PI*.5*DRAWLEN*bowPull(power)/((40+64*power)*ARROWS[type].speed*(recurve?FIELD_BOW.speed:1));
}
function servingDepth(B,load){
  if(B.state!=='release')return BRACE+load*DRAWLEN;
  const dt=stringStroke(B.relFrom,B.type,B.recurve), pull=bowPull(B.relFrom);
  if(B.t<dt){
    const roll=clamp(B.t/FINGER_ROLL,0,1);
    const drive=clamp((B.t-FINGER_ROLL)/(dt-FINGER_ROLL),0,1);
    return BRACE+(pull*DRAWLEN-.0002*fingerEase(roll,0,1))*Math.cos(drive*Math.PI*.5);
  }
  const t=B.t-dt;
  return BRACE-.021*pull*Math.exp(-t*25)*Math.sin(t*(B.recurve?139:165));
}
function looseHand(B,t){
  const k=1-(1-clamp((t-FINGER_ROLL)/.136,0,1))**3,pull=bowPull(B.relFrom);
  const roll=.005*fingerEase(t,0,FINGER_ROLL)*(1-fingerEase(t,.013,.083));
  // The fingers clear past the cheek, along the extension of the shaft.
  return [.014+roll+.016*k,.02-(.018+.017*pull)*k,BRACE+pull*DRAWLEN+(.036+.021*pull)*k];
}
// One continuous path to and from the right hip. Both swap and reload use
// the same off-screen pose. The tip levels first, the nock settles last.
function carryShaft(t,from,stow){
  const q=[.337,-.365,.31];
  const k=stow?1-fingerEase(t,.101,.45):fingerEase(t,.45,.913);
  const a=stow?1-fingerEase(t,.14,.45):fingerEase(t,.453,.85);
  const lift=stow?fingerEase(t,.008,.096):1-fingerEase(t,.909,.968);
  // First get the open end of the nock ahead of the string, then
  // bring it back along the shaft. Reverse the move for stowing.
  const ahead=stow?fingerEase(t,0,.083):1-fingerEase(t,.953,.995);
  const curve=Math.sin(k*Math.PI);
  const pos=[lerp(q[0],from[0],k)+.02*curve,
    lerp(q[1],from[1],k)+curve*(.083+.076*k)+.019*lift*fingerEase(k,.69,1),
    lerp(q[2],from[2],k)-.024*curve-.033*ahead*fingerEase(k,.42,.86)];
  const dir=norm3([.362*(1-a)-.094*curve,.484*(1-a)+.026*curve,-.798-.202*a]);
  return {pos,dir};
}

// All three strings leave a tangent to their own groove. Work in the
// plane of the wheel. The centre serving also crosses 14 mm in X.
const CAM_R=.038;
function camTrack(p,y,z,side){
  const h=Math.abs(y-p[1]),dz=z-p[2];
  return Math.atan2(dz,h)-Math.asin(side*CAM_R/Math.hypot(h,dz));
}
function camPayout(p,sign,nockZ,nockX=.014){
  const a=camTrack(p,.02,nockZ,1);
  const tip=[0,p[1]+sign*CAM_R*Math.sin(a),p[2]+CAM_R*Math.cos(a)];
  // Subtract what the moving point of tangency peels off the spool.
  const span=Math.hypot(nockX,tip[1]-.02,tip[2]-nockZ);
  return {tip,turn:span/CAM_R-a};
}
function camRest(sign){
  const p=[0,sign*.211,.011];
  for(let i=0;i<LIMB_L.length;i++){
    p[1]+=sign*LIMB_L[i]*Math.cos(LIMB_REST[i]);
    p[2]+=LIMB_L[i]*Math.sin(LIMB_REST[i]);
  }
  return camPayout(p,sign,BRACE).turn;
}
const CAM_REST_TOP=camRest(1),CAM_REST_BOTTOM=camRest(-1);
function compoundLimbs(tips,nockZ,bend,led,limbGlow,nockX){
  vmBox(0,0,0,1,1,1,UNPAINTED,led,0,0,0,MESH.nqRiser);
  for(const s of [1,-1]){
    let p=[0,s*.211,.011];
    for(let i=0;i<LIMB_L.length;i++){
      // Load builds progressively. Early flex would shorten the limbs
      // faster than the string pays out and reverse both cam rotations.
      const th=LIMB_REST[i]+LIMB_BEND[i]*bend*Math.abs(bend);
      const q=[0,p[1]+s*LIMB_L[i]*Math.cos(th),p[2]+LIMB_L[i]*Math.sin(th)];
      const frame=M4.align(_lm,...p,...q,1,1);
      // align normally stretches the unit Y axis. These meshes have
      // physical lengths so only their centre and rotation change.
      for(let j=4;j<7;j++)frame[j]/=LIMB_L[i];
      vm(MESH['nqLeaf'+i],frame,UNPAINTED,limbGlow);
      p=q;
    }
    const track=camPayout(p,s,nockZ,nockX),rest=s>0?CAM_REST_TOP:CAM_REST_BOTTOM;
    const spin=s*(.31+track.turn-rest);
    vmBox(...p,1,1,1,UNPAINTED,null,spin,0,Math.PI/2,MESH.nqCam);
    tips.push(track.tip);
    for(const u of [-1,1]){
      const eye=cableGuide(u),a=camTrack(p,eye[1],eye[2],-1);
      const end=[u*.0045,p[1]-s*CAM_R*Math.sin(a),p[2]-CAM_R*Math.cos(a)];
      vmSeg(end,eye,.0022,.0022,u<0?KIT.coal:KIT.slate,null,MESH.cyl);
    }
  }
}

const REC_LENGTH=.054,REC_ORIGIN=.168;
const REC_REST=[.147,.235,.331,.412,.462,.464,.399,.213,-.017,-.291];
const REC_BEND=[.061,.126,.214,.289,.379,.467,.551,.646,.663,.63];
// Solve for the tension at which the braced string retains its length.
// A recurve rolls the serving off the back of the limb as it is drawn.
function recurveSpan(sign,nock,k,out,nockX=.014){
  let y=REC_ORIGIN,z=-.014,y0=.02*sign,best=-Infinity,j=0,span=0;
  if(out)out[0]=[0,y*sign,z];
  for(let i=0;i<REC_REST.length;i++){
    const a=REC_REST[i]+REC_BEND[i]*k;
    y+=Math.cos(a)*REC_LENGTH;z+=Math.sin(a)*REC_LENGTH;
    const m=(z+.006-nock)/(y-y0);
    if(m>best){best=m;j=i+1;span=Math.hypot(y-y0,z+.006-nock,nockX)+(REC_REST.length-j)*REC_LENGTH}
    if(out)out[i+1]=[0,y*sign,z];
  }
  if(out)out.contact=j;
  return span;
}
function recurvePose(sign,nock,nockX){
  const span=recurveSpan(sign,.13,0);
  let a=-.16,b=1.44;
  for(let i=0;i<15;i++){
    const k=(a+b)*.5;
    if(recurveSpan(sign,nock,k,null,nockX)>span)a=k;else b=k;
  }
  const pts=[];
  recurveSpan(sign,nock,(a+b)*.5,pts,nockX);
  return pts;
}
function recurveLimbs(B,tips,nockZ,led,glow,nockX){
  vmBox(0,0,0,1,1,1,UNPAINTED,led,0,0,0,MESH.nqFieldRiser);
  B.limbs=[];
  for(const s of [1,-1]){
    const path=recurvePose(s,nockZ,nockX);
    B.limbs.push(path);
    for(let i=0;i<REC_REST.length;i++){
      const frame=M4.align(_lm,...path[i],...path[i+1],1,1);
      for(let j=4;j<7;j++)frame[j]/=REC_LENGTH;
      vm(MESH['nqFieldLimb'+i],frame,UNPAINTED,glow);
    }
    const guide=i=>[0,path[i][1],path[i][2]+.006];
    for(let i=path.contact;i<path.length-1;i++){
      vmSeg(guide(i),guide(i+1),.0025,.0025,KIT.ivory,null,MESH.cyl);
    }
    tips.push(guide(path.contact));
  }
}

function drawBowViewmodel(camM, time, player) {
  const B = BOW, A = ARROWS[B.type];
  const d = B.state === 'release' ? 0 : B.draw;
  const [settle,dE]=bowFollow(B);
  const load=handLoad(B);
  // ---- place bow in camera space
  const breath = Math.sin(time * 1.3) * 0.004;
  const walk = B.walkAmt, spr = B.sprintAmt;
  const bobX = Math.sin(B.walkPhase) * 0.014 * walk * (1 + spr * 2.2), bobY = -Math.abs(Math.cos(B.walkPhase)) * 0.014 * walk * (1 + spr * 2.6);
  let tremX=0,tremY=0;
  if(B.hold>2.2){
    const k=fingerEase(B.hold,2.2,4.2)*(SETTINGS.camera==='steady'?.0004:.0016);
    tremX=k*(.6*Math.sin(time*45.6)+.4*Math.sin(time*19.1));
    tremY=k*(.68*Math.sin(time*48.3)+.32*Math.sin(time*21.2));
  }
  let gx = lerp(-0.12, -0.095, dE) + bobX + B.lagX * 0.6 + tremX, gy = lerp(-0.15, -0.101, dE) + bobY + breath + B.lagY * 0.6 + tremY - spr * 0.17, gz = -0.62 - dE*.045 - settle*.023 + spr * 0.08;
  gx -= spr * 0.07;   // sprinting: bow swung low and out to the side
  let rx = 0.02 + spr * -0.95 + B.lagY * 1.2 + settle * 0.052, ry = 0.0 + B.lagX * -1.2 + spr * 0.55, rz = 0.4 - dE * 0.08 + .046*settle + spr * 0.85 + Math.sin(B.walkPhase) * 0.12 * spr;
  if(SETTINGS.camera==='body'){
    const c=FIELD_CAM, k=(1-.87*dE)*(1-.68*spr);
    // The archer's elbows trail a turn, then settle back into the aim line.
    gx-=c.angular.x*.009*k;
    gy+=(c.angular.y*.009+c.compression*.47-c.drive*.0022)*k;
    ry+=c.angular.x*.018*k; rx-=c.angular.y*.014*k;
    rz-=c.roll*.63+c.bank*.82*k;
  }
  if(SETTINGS.camera!=='classic'){
    // Carry the riser diagonally across the chest while sprinting.
    rx+=.632*spr; ry-=.295*spr; rz-=.28*spr;
    gy+=.064*spr; gz-=.041*spr;
  }
  if(SETTINGS.camera!=='classic'&&player.pitch<-.61){
    // Give the leading knee clearance. The bow returns to its point of
    // aim during the draw, irrespective of the angle of the camera.
    const lower=clamp((-player.pitch-.61)/.69,0,1), k=lower*lower*(3-2*lower)*(1-dE);
    gx-=.184*k*(1-.45*spr); gy-=.019*k; rz+=.27*k*(1-.45*spr); ry-=.117*k;
  }
  // Small phase delay between breathing and the resting wrist, eased out while aiming.
  rz += Math.sin(time * 1.3 - 0.48) * 0.012 * (1 - dE) * (1 - spr);
  // reload: dip the bow slightly
  if (B.state === 'reload') { const k = Math.sin(clamp(B.t, 0, 1) * Math.PI); gy -= k * 0.02; rz -= k * 0.08; }
  // swap-in on game start / death anim
  gy -= (1 - player.vmIn) * 0.35; rx -= (1 - player.vmIn) * 0.6;
  if(B.impact){
    const k=(SETTINGS.camera==='steady'?.24:1)*(1-.72*dE)*(1-.61*spr);
    const x=B.impact.x*k,y=B.impact.y*k;
    gx+=x*.041;gy-=y*.037;gz+=y*.019;
    rx-=y*.057;ry-=x*.072;rz+=x*.13+y*.049;
  }
  // Tremor rotates the rig around the pin when anchored.
  ry-=tremX*1.96*dE;rx-=tremY*1.96*dE;
  M4.trs(_bc, gx, gy, gz, rx, ry, rz, VM_SCALE, VM_SCALE, VM_SCALE);
  anchorSight(B,camM,player,dE);
  M4.mul(_bm, camM, _bc);

  // ---- string / nock point
  const nockZ=servingDepth(B,load);
  const roll=B.state==='release'?fingerEase(B.t,.00078,FINGER_ROLL)*
    (1-fingerEase(BRACE+DRAWLEN*bowPull(B.relFrom)-nockZ,.043,.102)):0;
  const nock=[.014-.03*roll,.02,nockZ];
  const bend = clamp((nockZ - BRACE) / DRAWLEN, -0.2, 1.1);
  // ---- limbs
  const tips = [];
  const glowK = 0.35 + d * 0.6 + (B.state === 'release' ? Math.exp(-B.t * 20) * 1.5 : 0);
  const limbGlow = A.glow.map(v=>v*glowK*.34);
  const led = A.glow.map(v=>v*(.22+.19*d));
  if(B.recurve)recurveLimbs(B,tips,nockZ,led,limbGlow,nock[0]);
  else compoundLimbs(tips,nockZ,bend,led,limbGlow,nock[0]);
  drawGripHand(B,led,dE,settle);

  // ---- arrow + right hand
  let handPos = nock.slice(); let arrowNock = null, arrowDir = [0, 0, -1], arrowUp = [0, 1, 0]; let carrying = false;
  if (B.state === 'ready' || B.state === 'drawing' || B.state === 'letdown') arrowNock=nock;
  else if(B.state==='release'){
    handPos=looseHand(B,B.t);
    const a=B.transfer;
    // At point-blank range the simulated arrow can strike before the
    // end of the power stroke. The impact owns the shaft immediately.
    if(B.t<stringStroke(B.relFrom,B.type,B.recurve)&&
      (!a||!a.stuck&&!a.hits.length&&PROJ.includes(a))){
      arrowNock=nock;
      // Keep the carbon on the rest as the tail moves away from the tab.
      arrowDir=norm3([.014-nock[0],0,-nock[2]]);
    }
  }else if(B.state==='reload'){
    const t=clamp(B.t,0,1);
    if(B.carryOld||t>=.45){
      const shaft=carryShaft(t,nock,B.carryOld);
      handPos=arrowNock=shaft.pos;
      arrowDir=shaft.dir;
      carrying=true;
    }else{
      const start=looseHand(B,.14),q=carryShaft(.45,nock,false).pos;
      const k=fingerEase(t,0,.45),arc=k*(1-k);
      handPos=[lerp(start[0],q[0],k)+.094*arc,lerp(start[1],q[1],k)-.219*arc,lerp(start[2],q[2],k)+.061*arc];
    }
  }
  // String contact is independent of the hand while reloading.
  B.restPoint=nock;
  B.contacts=tips;
  const sp = nock;
  const strCol=[.134,.119,.089];
  for(const tip of tips){
    const flutter=B.state==='release'?bowPull(B.relFrom)*(B.recurve?.009:.007)*Math.sin(B.t*(B.recurve?133:154))*Math.exp(-B.t*26):0;
    const mid=[(sp[0]+tip[0])*.5+flutter,(sp[1]+tip[1])*.5,(sp[2]+tip[2])*.5];
    // Keep the serving and the nocking points fixed as the limbs bend.
    const k=.088/Math.hypot(mid[0]-sp[0],mid[1]-sp[1],mid[2]-sp[2]);
    const end=sp.map((p,i)=>lerp(p,mid[i],k));
    vmSeg(tip,mid,.00215,.00215,strCol,null,MESH.cyl);
    vmSeg(mid,end,.00215,.00215,strCol,null,MESH.cyl);
    const binding=M4.align(_lm,...sp,...end,1,1,1,0,0);
    for(let j=4;j<7;j++)binding[j]/=.088;
    vm(MESH.nqServing,binding,UNPAINTED,led);
  }
  if (arrowNock) {
    const tip = drawArrowModel(arrowNock, arrowDir, B.type, arrowUp, 1, carrying ? .7+.3*fingerEase(B.t,.88,.985) : 1 + d);
    vmToWorld(camM, tip, B.tipWorld);
    B.hasVisibleArrow = true;
  } else B.hasVisibleArrow = false;
  if(B.state==='drawing')for(let j=0;j<2;j++){
    B.releaseSlope[j]=(tips[j][2]-nockZ)/Math.abs(tips[j][1]-nock[1]);
  }
  drawHand(handPos,carrying,led,tips,nock,arrowDir);
  vmToWorld(camM, handPos, B.handWorld);
}

// viewmodel is drawn with its own FOV; map a bow-local point to the world point that lands on the same pixel
const VM_FOV = 60, _vc = [0, 0, 0];
function vmToWorld(camM, p, out) {
  M4.pt(_bc, p[0], p[1], p[2], _vc);
  const k = Math.tan(PLAYER.fov * Math.PI / 360) / Math.tan(VM_FOV * Math.PI / 360);
  M4.pt(camM, _vc[0] * k, _vc[1] * k, _vc[2], out);
}
