/* ============================================================
   Game: player, arrows, waves, shop, HUD, render loop
   ============================================================ */
/* ---------------- draw lists ---------------- */
const MPOOL = []; let mpi = 0;
function poolM() { if (mpi >= MPOOL.length) MPOOL.push(new Float32Array(16)); return MPOOL[mpi++]; }
class DrawList { constructor() { this.a = []; this.n = 0; } push(mesh, m, col, emit, flash, skin) { let it = this.a[this.n]; if (!it) it = this.a[this.n] = {}; it.mesh = mesh; it.m = m; it.col = col; it.emit = emit; it.flash = flash; it.skin = skin; this.n++; } }
const WORLD_ITEMS = new DrawList(), VM_ITEMS = new DrawList();
const DRAW_SUPPRESS = { on: false };
const ZERO3 = [0, 0, 0];
const DEF_SKIN = [0.5, 0.5, 0.5];
function drawItem(mesh, m, col, emit, flash = 0, list = WORLD_ITEMS, skin) { if (DRAW_SUPPRESS.on || !mesh) return; list.push(mesh, m, col, emit || ZERO3, flash || 0, skin || DEF_SKIN); }

/* ---------------- settings (per-viewer) ---------------- */
// quality: 1 = Performance, 2 = High, 3 = Ultra. res: 'auto' (resolution scales itself when frames run slow) or a fixed percentage
const SETTINGS = { sens: 1, sharpness: .65, music: true, volMaster: 1, volSfx: 1, volMusic: 1, volAmb: 1, quality: 2, res: 'auto', look: 'noir', difficulty:'standard', readout: 'field', camera: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'steady' : 'body', v: 2 };
const QUALITY_NAMES = { 1: 'Performance', 2: 'High', 3: 'Ultra' }, RES_STEPS = [100, 85, 75, 67, 50];
function loadLS(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
function saveLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
const SAVED_SETTINGS = ((s) => s && typeof s === 'object' && !Array.isArray(s) ? s : {})(loadLS('nq_settings', {}));
Object.assign(SETTINGS, SAVED_SETTINGS);
if (SAVED_SETTINGS.v !== 2) {   // from the Fast/Laptop/Balanced/Sharp/Ultra + Auto ladder: Ultra stays Ultra, everything else is High now
  SETTINGS.quality = SAVED_SETTINGS.quality >= 3 && !SAVED_SETTINGS.auto ? 3 : 2; SETTINGS.res = 'auto'; SETTINGS.v = 2;
  delete SETTINGS.laptop; delete SETTINGS.auto; if ('quality' in SAVED_SETTINGS) saveLS('nq_settings', SETTINGS);
}
if (![1, 2, 3].includes(SETTINGS.quality)) SETTINGS.quality = 2;
if (SETTINGS.res !== 'auto' && !RES_STEPS.includes(SETTINGS.res)) SETTINGS.res = 'auto';
if (!['body','steady','classic'].includes(SETTINGS.camera)) SETTINGS.camera='steady';
if (typeof SETTINGS.difficulty!=='string'||!Object.hasOwn(ENCOUNTER,SETTINGS.difficulty)) SETTINGS.difficulty='standard';
if (!['field','full','minimal'].includes(SETTINGS.readout)) SETTINGS.readout='field';
if (!Number.isFinite(SETTINGS.sharpness) || SETTINGS.sharpness < 0 || SETTINGS.sharpness > 1) SETTINGS.sharpness=.65;
if (!THEME_ORDER.includes(SETTINGS.look)) SETTINGS.look = 'noir';
if (!(+SETTINGS.sens > 0 && +SETTINGS.sens < 100)) SETTINGS.sens = 1;
// A Look preview link must not change the player's preference on the next settings save.
const previewLook = new URLSearchParams(location.search).get('look');
const initialLook = THEME_ORDER.includes(previewLook) ? previewLook : SETTINGS.look;
setTheme(initialLook);
const VOLS = [['volMaster', 'master'], ['volSfx', 'sfx'], ['volMusic', 'music'], ['volAmb', 'amb']];
for (const [k, b] of VOLS) AUD.vol[b] = clamp(+SETTINGS[k] || 0, 0, 1);

/* ---------------- player ---------------- */
const REGEN = { delay: 6 };   // out of combat = 6 s without taking a hit; the rate (1 HP every 4 s at base) comes from the armory
const INTERMISSION = 60;      // seconds between waves, shown in the Armory and the HUD (Start wave / N skips it)
const EYE = 1.62, CROUCH_DROP = 0.55;
function newAmmo() { const a = ARROWS.map(() => 0); a[0] = 20; return a; }
const PLAYER = {
  x: 0, y: 0, z: 14, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, roll: 0, grounded: true,
  lastHit:null, hp: 100, maxHp: 100, speedMult: 1, drawTime: 1, reloadTime: 0.62, dmgMult: 1, powerMult: 1, armor: 0, quiverMax: 20, regenInt: 4, swayK: 1, recoverR: 1.3,
  stam: 5, stamMax: 5, stamT: 0, winded: false, crouch: 0, eyeH: EYE, swayX: 0, swayY: 0, ammo: newAmmo(),
  dmgFlash: 0, hurtDirs: [], vmIn: 0, fov: 78, lastHurt: 0, dead: false, deathT: 0, beat: 0,
  // a heavy blow's shove (kx, kz: m/s, dies away in a fraction of a second) and blood thrown on the lens (gore 0..1;
  // goreAt: which side of the frame it landed on, and a seed so no two hits leave the same pattern)
  kx: 0, kz: 0, gore: 0, goreAt: [0, 0, 0],
  // off their feet (floorD: seconds it lasts, 0 standing; floorT: seconds so far; which side they fell to, and
  // whether onto the back or the face) and thrown by a Brute, with the damage the landing owes
  floorD: 0, floorT: 0, floorSide: 1, floorFace: 1, thrown: null,
  // where a sound happens, for AUD's 3D panner (height defaults to roughly head level)
  at(x, z, y) { return { x, y: y === undefined ? this.y + 1.4 : y, z }; },
  hurt(d, fx, fz, cause='Infected', contact, move) {
    if (this.dead || GAME.state !== 'playing') return;
    d *= (1-this.armor)*encounterRules().damage;   // Armor Plating
    this.lastHit={cause,damage:Math.ceil(d),t:GAME.playT};
    this.hp -= d; this.lastHurt = GAME.playT; this.dmgFlash = Math.min(1, this.dmgFlash + 0.35 + d / 60); shake(0.25 + d / 80); AUD.hurt(contact,move);
    const ang = Math.atan2(fx - this.x, fz - this.z); this.hurtDirs.push({ ang, t: 1.2 });
    hitReel(this, d, fx, fz, cause, move, ang, contact);
    if (this.hp <= 0) { this.hp = 0; GAME.gameOver(); }
  },
};
// What a hit does to the body besides the health bar. The view is wrenched away from the blow and springs back; the
// heavy ones (a Brute's maul, a Runner's charge, a pounce, the Warden's slam) throw the player off their feet's line;
// hands and teeth leave blood on the lens. Sources with no direction (a fall, standing in fire) only widen the view.
const HIT_SHOVE = { maul: 7.4, drive: 5.2, tackle: 2.4, 'Climber pounce': 4.6, 'Warden slam': 8.8 };
const HIT_GORE = { bite: 0.8, maul: 0.46, drive: 0.28, rake: 0.2, hook: 0.12, snare: 0.1, 'Climber pounce': 0.36,
  gnaw: 0.22, tackle: 0.14, heave: 0.1, clutch: 0.08 };
// Knocked down (a Runner's tackle, the end of a Brute's throw): the eye drops `drop` metres in `fall` seconds, the
// view rolls and tips with the body, and the legs give `crawl` of their speed until it is most of the way back up.
// The bow can be drawn again at once, from the ground.
const FLOOR = { drop: 0.98, fall: 0.2, roll: 0.42, pitch: 0.2, crawl: 0.16 };
function floorPlayer(P, time, side = 1, face = 1) {
  if (P.dead || GAME.state !== 'playing') return;
  P.floorD = Math.max(time, P.floorD - P.floorT); P.floorT = 0; P.floorSide = side; P.floorFace = face;
  if (BOW.state === 'drawing') bowCancel();
  P.vmIn = 0; AUD.land(1.25);
  if (SETTINGS.camera === 'body') FIELD_CAM.step = 2.2;
}
// 1 on the ground, 0 standing
function floorAmount(P) {
  const d = P.floorD;
  return d ? zEase(P.floorT, 0, FLOOR.fall) * (1 - zEase(P.floorT, d * 0.56, d)) : 0;
}
// off their feet: from the first moment of the fall until most of the way back up
function floorHeld(P) { return P.floorD > 0 && (P.floorT < FLOOR.fall || floorAmount(P) >= 0.3); }
// the end of a Brute's throw: the ground does what the hands did not
function throwLanded(P) {
  const t = P.thrown; P.thrown = null;
  if (HOOK.state !== 'idle' || P.dead) return;
  const face = (t.x - P.x) * Math.sin(P.yaw) + (t.z - P.z) * Math.cos(P.yaw) <= 0 ? 1 : -1;
  P.hurt(t.damage, t.x, t.z, t.cause, undefined, 'throw');
  floorPlayer(P, HEAVE.floor, (t.x - P.x) * Math.cos(P.yaw) - (t.z - P.z) * Math.sin(P.yaw) >= 0 ? -1 : 1, face);
}
function hitReel(P, d, fx, fz, cause, move, ang, contact) {
  const dx = fx - P.x, dz = fz - P.z, dist = Math.hypot(dx, dz);
  const steady = SETTINGS.camera === 'steady';
  P.fov = Math.min(P.fov + (steady ? 0.4 : 1.5) + d * (steady ? 0.04 : 0.16), 94);
  if (dist < 0.05) return;
  let side = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / dist, front = -(dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw)) / dist;
  // a hand or a mouth lands on one side of the body even when its owner stands square in front; an overhead maul drives the head down
  if (contact) side = clamp(side + (contact.side ?? ((contact.x - P.x) * Math.cos(P.yaw) - (contact.z - P.z) * Math.sin(P.yaw)) * 2.54), -1, 1);
  if (move === 'maul') front *= -0.8;
  else if (move === 'clutch' || move === 'gnaw') front = -1.2;   // what has the leg pulls the eye down to it
  const shove = HIT_SHOVE[move] || HIT_SHOVE[cause] || 0;
  kickCamera(side, front, clamp(0.4 + d / 24, 0.5, 1.5) + shove * 0.05);
  if (shove && HOOK.state === 'idle') { P.kx -= dx / dist * shove; P.kz -= dz / dist * shove; }
  const gore = HIT_GORE[move] || HIT_GORE[cause] || 0;
  if (gore) {
    // blood already on the glass stays where it landed: a second hit adds to it, only a clean lens takes a new pattern
    if (P.gore < 0.03) { P.goreAt[0] = Math.sin(ang - P.yaw); P.goreAt[1] = Math.cos(ang - P.yaw); P.goreAt[2] = (GAME.playT * 7.31) % 61; }
    P.gore = Math.min(1, P.gore + gore);
  }
}
// armory levels -> live player numbers (tables in armory.js: UPG)
function applyUpgrades() {
  const P = PLAYER;
  P.drawTime = UPG.draw[upLv('drawspeed')]; P.powerMult = UPG.power[upLv('power')]; P.quiverMax = UPG.quiver[upLv('quiver')];
  P.reloadTime=BOW.recurve?FIELD_BOW.nock:.62;
  if(BOW.recurve)P.drawTime*=FIELD_BOW.draw;
  P.swayK = UPG.sway[upLv('aim')]; P.recoverR = UPG.recover[upLv('recovery')];
  P.regenInt = UPG.regen[upLv('regen')]; P.maxHp = UPG.maxhp[upLv('maxhp')]; P.armor = UPG.armor[upLv('armor')]; P.stamMax = UPG.stamina[upLv('stamina')];
}
/* ---------------- quiver: standard + up to 3 equipped specials ---------------- */
function arrowAvailable(t) { return t === 0 || LOADOUT.equipped.some((id) => SPECIAL_AT[id] === t); }
function availTypes() { const a = [0]; for (const id of LOADOUT.equipped) a.push(SPECIAL_AT[id]); return a; }
function slotType(n) { const id = LOADOUT.equipped[n]; return id ? SPECIAL_AT[id] : -1; }
function firstLoaded() { for (const t of availTypes()) if (PLAYER.ammo[t] > 0) return t; return 0; }
let _oooT = -9;
function outOfArrows() { AUD.deny(); flashQuiver(0); if (GAME.time - _oooT > 2.5) { _oooT = GAME.time; GAME.toast('OUT OF ARROWS · HOLD M TO FIND SHAFTS', '#ff6fb4'); } }
// every wave starts with a full quiver of standard arrows and each equipped special topped up to its allotment
function refillForWave() {
  const P = PLAYER; P.ammo[0] = Math.max(P.ammo[0], P.quiverMax);
  for (const t of availTypes()) if (t) P.ammo[t] = Math.max(P.ammo[t], ALLOT[t]);
  updateQuiverHUD();
}
// supply caches (world.js)
function supplyRefill() {
  const P = PLAYER; P.ammo[0] = Math.min(P.quiverMax, P.ammo[0] + 10);
  for (const t of availTypes()) if (t) P.ammo[t] += Math.ceil(ALLOT[t] / 2);
  P.hp = Math.min(P.maxHp, P.hp + 15); updateQuiverHUD();
}

/* ---------------- input ---------------- */
const INPUT = { keys: {}, mouseDown: false, dx: 0, dy: 0, locked: false, freeLook: false };
const gameEl = document.getElementById('game');
addEventListener('keydown', (e) => {
  if ($('details').open || changingQuality) return;
  const k = e.code; INPUT.keys[k] = true;
  if (k==='KeyM' && !e.repeat) syncReadout();
  if (GAME.state === 'playing') {
    const dn = /^Digit([1-3])$/.exec(k); if (dn) selectSlot(+dn[1] - 1);
    if (k === 'Backquote') selectArrow(0);
    if (k === 'KeyF' && !e.repeat) { DREAD.on=!DREAD.on; if(AUD.ctx)AUD.click(); }
    if (k === 'KeyX') selectArrow(GAME.lastType);
    // grapple: hold Q to preview the anchor and fall risk, release to fire; Q while reeling cuts the rope
    if (k === 'KeyQ' && !e.repeat) { if (HOOK.state === 'reel') hookFire(); else if (HOOK.state === 'idle') { HOOK.aiming = true; HOOK.aimT = 0; } }
    if (!e.repeat && (k === 'KeyP' || k === 'Escape')) GAME.pause();
    if (k === 'Space') e.preventDefault();
    if (k === 'KeyE' && GAME.nearTerminal) GAME.openShop();
    if (k === 'KeyN' && GAME.intermission) { GAME.interT = 0; }
  } else if (GAME.state === 'paused' && !e.repeat && k === 'KeyP') GAME.resume();
  else if (GAME.state === 'shop' && k === 'Escape') { e.preventDefault(); GAME.closeShop(); }   // back to the street; the countdown keeps running
});
addEventListener('keyup', (e) => { INPUT.keys[e.code] = false; if(e.code==='KeyM')syncReadout(); if (e.code === 'KeyQ' && HOOK.aiming) { HOOK.aiming = false; HOOK.aim = null; if (GAME.state === 'playing') hookFire(); } });
addEventListener('blur', () => { INPUT.keys = {}; syncReadout(); HOOK.aiming = false; if (INPUT.mouseDown) { INPUT.mouseDown = false; } if (GAME.state === 'playing') GAME.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && GAME.state === 'playing') GAME.pause(); });
addEventListener('pagehide', () => { if (GAME.state !== 'title') GAME.saveBest(); });
addEventListener('mousemove', (e) => { if (GAME.state !== 'playing') return; if (INPUT.locked || INPUT.freeLook) { INPUT.dx += e.movementX || 0; INPUT.dy += e.movementY || 0; } });
gameEl.addEventListener('mousedown', (e) => {
  if (GAME.state !== 'playing') return;
  if (!INPUT.locked && !INPUT.freeLook) { requestLock(); return; }
  if (INPUT.freeLook && !INPUT.locked) requestLock(true);
  if (e.button === 0) { INPUT.mouseDown = true; if (BOW.state === 'ready' && PLAYER.ammo[BOW.type] <= 0) { const t = firstLoaded(); if (t !== BOW.type && PLAYER.ammo[t] > 0) { selectArrow(t); return; } } bowStartDraw(); }
  if (e.button === 2) { bowCancel(); }
});
addEventListener('mouseup', (e) => { if (e.button === 0) { INPUT.mouseDown = false; if (GAME.state === 'playing') { const p = bowRelease(); if (p) fireArrow(p); } } });
gameEl.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => {
  if (GAME.state !== 'playing') return; const dir = e.deltaY > 0 ? 1 : -1, L = availTypes(), N = L.length;
  let i = Math.max(0, L.indexOf(BOW.nextType >= 0 ? BOW.nextType : BOW.type));
  for (let k = 0; k < N; k++) { i = (i + dir + N) % N; if (PLAYER.ammo[L[i]] > 0) break; }
  selectArrow(L[i]);
}, { passive: true });
function requestLock(quiet) {
  try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { INPUT.freeLook = true; }); } catch (e) { INPUT.freeLook = true; }
  if (!quiet) setTimeout(() => { if (!INPUT.locked) INPUT.freeLook = true; }, 1500);
}
document.addEventListener('pointerlockchange', () => {
  INPUT.locked = document.pointerLockElement === canvas;
  if (INPUT.locked) INPUT.freeLook = false;
  if (!INPUT.locked && GAME.state === 'playing') GAME.pause();   // Esc (or alt-tab) always pauses
});
function selectArrow(t) {
  if (!ARROWS[t] || !arrowAvailable(t)) return;
  if (PLAYER.ammo[t] <= 0) { AUD.deny(); flashQuiver(t); return; }
  const cur = BOW.nextType >= 0 ? BOW.nextType : BOW.type; if (cur === t) return;
  GAME.lastType = cur; bowSwap(t);
}
// keys 1–3: the special in that loadout slot; pressing the active slot again goes back to standard arrows
function selectSlot(n) {
  const t = slotType(n); if (t < 0) { AUD.deny(); flashQuiver('e' + n); return; }
  const cur = BOW.nextType >= 0 ? BOW.nextType : BOW.type;
  selectArrow(cur === t ? 0 : t);
}

/* ---------------- projectiles ---------------- */
const PROJ = [];
const GRAV = 9.5;
function shaftGravity(type){return GRAV*(type===AT.PIERCE?.35:1)}
const _cf = [0, 0, 0], _cr = [0, 0, 0], _cu = [0, 0, 0];
function camBasis(swX = 0, swY = 0) {
  const yaw = PLAYER.yaw + swX, pitch = PLAYER.pitch + swY;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  _cf[0] = -sy * cp; _cf[1] = sp; _cf[2] = -cy * cp; _cr[0] = cy; _cr[1] = 0; _cr[2] = -sy; _cu[0] = sy * sp; _cu[1] = cp; _cu[2] = cy * sp;
}
function fireArrow(power) {
  const type = BOW.type, A = ARROWS[type];
  if (PLAYER.ammo[type] <= 0) return;
  PLAYER.ammo[type]--;
  camBasis(PLAYER.swayX, PLAYER.swayY);   // the arrow goes where the swaying crosshair is
  const eye = [PLAYER.x, PLAYER.y + PLAYER.eyeH - (PLAYER.sink || 0), PLAYER.z];
  const spd = (40 + 64 * power) * A.speed*(BOW.recurve?FIELD_BOW.speed:1);
  const spr = (1 - power) * 0.012;   // tiny spread when not fully drawn
  const dx = _cf[0] + (Math.random() - 0.5) * spr, dy = _cf[1] + (Math.random() - 0.5) * spr, dz = _cf[2] + (Math.random() - 0.5) * spr, jl = Math.hypot(dx, dy, dz);
  const a = {
    x: eye[0] + _cf[0] * 0.4 - _cu[0] * 0.04, y: eye[1] + _cf[1] * 0.4 - _cu[1] * 0.04, z: eye[2] + _cf[2] * 0.4 - _cu[2] * 0.04,
    vx: dx / jl * spd, vy: dy / jl * spd, vz: dz / jl * spd, type, power, hits: [], age: 0, stuck: false, stuckT: 0, dir: [dx / jl, dy / jl, dz / jl], stuckZ: null, life: 6,
    pierce: type === AT.PIERCE ? UPG.pierce[upLv('piercer')] : 0,
    split: type === AT.SCATTER ? UPG.split[upLv('splitter')] : 0, tok: null,
  };
  a.flight={counted:false,up:_cu.slice(),impact:BOW.recurve?FIELD_BOW.impact:1};
  if(BOW.state==='release'){
    a.depart=stringStroke(power,type,BOW.recurve);
    BOW.transfer=a;
    if(power===1&&BOW.quick)a.quick=BOW.quick;
  }
  if (type === 0) a.tok = recToken(a);   // standard arrows can be picked up again
  PROJ.push(a);
  AUD.release(power,type,BOW.recurve,a);shake((.04+power*.05)*(BOW.recurve?.78:1));
  zNoise(PLAYER.x,PLAYER.z,BOW.recurve?FIELD_BOW.noise:11);
  GAME.shots++;
  if (PLAYER.ammo[type] <= 0) { const nx = firstLoaded(); if (nx !== type && PLAYER.ammo[nx] > 0) BOW.nextType = nx; }
  updateQuiverHUD();
}
// A fan of bolts and a through-shot are each one release. Preserve the
// per-contact hit count for combat diagnostics and cap accuracy at one
// direct hit per player shot. Synthetic test rays have no flight record.
function countShot(a){
  if(!a.flight||a.flight.counted)return;
  a.flight.counted=true;
  GAME.onTarget++;
}
// Splitter: one arrow leaves the bow and breaks into a fan of bolts ~4 m out
function splitArrow(a) {
  const n = a.split, wide = upLv('splitter') >= 3, cone = wide ? 0.085 : 0.05, sp = Math.hypot(a.vx, a.vy, a.vz), d = a.dir;
  const rl = Math.hypot(d[0], d[2]) || 1, rx = -d[2] / rl, rz = d[0] / rl;
  for (let k = 0; k < n; k++) {
    const off = (n === 1 ? 0 : (k / (n - 1) - 0.5) * 2) * cone + rand(-0.008, 0.008), up = rand(-0.3, 0.3) * cone;
    const jx = d[0] + rx * off, jy = d[1] + up, jz = d[2] + rz * off, jl = Math.hypot(jx, jy, jz);
    PROJ.push({ x: a.x, y: a.y, z: a.z, vx: jx / jl * sp, vy: jy / jl * sp, vz: jz / jl * sp, type: AT.SCATTER, power: a.power, flight:a.flight, quick:a.quick, hits: [], age: 0, stuck: false, stuckT: 0, dir: [jx / jl, jy / jl, jz / jl], stuckZ: null, life: 1.2, pierce: 0, split: 0, tok: null });
  }
  fxFan(a,rx,rz);
  AUD.split(PLAYER.at(a.x,a.z,a.y));
}
// level-aware special effects (armory.js UPG); a locked arrow never reaches these, but Lv 1 is the floor anyway
function arrowDamage(a, A) { return 52 * (0.3 + 0.7 * a.power) * A.dmg * (1 + (PLAYER.powerMult - 1) * a.power) * PLAYER.dmgMult * (a.flight?.impact??1); }
function blastAt(x, y, z) { const L = Math.max(1, upLv('blast')); explode(x, y, z, UPG.blastR[L], L >= 3); }
function cryoAt(x, y, z, t) { const c = UPG.cryo[Math.max(1, upLv('cryo'))]; cryoHit(x, y, z, t, c[0], c[1]); }
function shockAt(x, y, z, t, dmg) { const L = Math.max(1, upLv('shock')); shockChain(x, y, z, t, UPG.shock[L], Math.max(14, dmg * 0.45), L >= 3 ? 1 : 0); }
function tracerAt(x, z, t) { const L = Math.max(1, upLv('tracer')); tracerMark(x, z, t, UPG.tracer[L], L >= 3 ? 10 : 1.5); }

/* ---------------- arrow recovery ---------------- */
// one token per standard arrow fired, oldest first. Picking an arrow up spends its token; at Arrow Recovery Lv 4
// any token still unspent after 10 s brings that arrow home on its own.
const RECQ = [];
function recToken(proj) { const k = { t: GAME.playT, done: false, proj, z: null }; RECQ.push(k); return k; }
function dropZombieArrow(z) { const i = z.stuck.findIndex((sa) => sa.type === 0); if (i >= 0) z.stuck.splice(i, 1); }
function updateRecovery() {
  const P = PLAYER; let got = 0, back = 0;
  if (P.ammo[0] < P.quiverMax) {
    const r = P.recoverR, top = r > 1.5 ? 4 : 2.6;
    for (let i = PROJ.length - 1; i >= 0 && P.ammo[0] + got < P.quiverMax; i--) {
      const a = PROJ[i];
      if(!looseShaft(a)||!stowable(a.x,a.y,a.z,r,top))continue;
      a.tok.done = true; PROJ.splice(i, 1); got++;
    }
    const rc = r + 0.6;
    for (const z of ZOMBIES) {
      if (!z.dead || !z.quiver || P.ammo[0] + got >= P.quiverMax) continue;
      if(!stowable(z.x,(z.floor??0)+.38,z.z,rc,1.9))continue;
      const n = Math.min(z.quiver, P.quiverMax - P.ammo[0] - got);
      for (let k = 0; k < n; k++) { const t = z.toks && z.toks.pop(); if (t) t.done = true; dropZombieArrow(z); }
      z.quiver -= n; got += n;
    }
  }
  const ret = upLv('recovery') >= 4;
  while (RECQ.length && (RECQ[0].done || GAME.playT - RECQ[0].t >= 10)) {
    const k = RECQ.shift(); if (k.done || !ret) continue;   // below Lv 4 it simply stays where it fell
    if (P.ammo[0] + got + back >= P.quiverMax) { k.t = GAME.playT; RECQ.push(k); break; }   // quiver full: try again later
    k.done = true; back++;
    if (k.z) { k.z.quiver = Math.max(0, k.z.quiver - 1); const j = k.z.toks ? k.z.toks.indexOf(k) : -1; if (j >= 0) k.z.toks.splice(j, 1); dropZombieArrow(k.z); }
    else if (k.proj) { const j = PROJ.indexOf(k.proj); if (j >= 0) PROJ.splice(j, 1); }
  }
  if (got || back) {
    P.ammo[0] += got + back; AUD.quiver(); updateQuiverHUD(); gearReceipt(ARROWS[0].glow);
    GAME.toast(got && back ? `+${got + back} ARROWS` : got ? `+${got} ARROW${got > 1 ? 'S' : ''}` : `+${back} ARROW${back > 1 ? 'S' : ''} RETURNED`, '#dff3ff');
  }
}
const _seg0 = [0, 0, 0], _seg1 = [0, 0, 0], _so = { s: 0 };
function updateProjectiles(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const a = PROJ[i];
    if(a.stuck){
      a.stuckT+=dt;
      if(a.drop&&!a.drop.done){
        if(a.drop.flight!=null)updateFallingShaft(a);
        else updateAlarmArrow(a);
      }
      if(a.stuckT>(a.tok?40:14)||(a.stuckZ?.dead&&a.stuckZ.dieT>4))PROJ.splice(i,1);
      continue;
    }
    const active=flyShaft(a,dt);
    if(AUD.flight?.a===a)AUD.followShaft(!active||a.stuck);
    if(!active)PROJ.splice(i,1);
    else if(a.stuck){
      const trimmed=trimShafts(a);
      if(trimmed>=0&&trimmed<i)i--;
    }
  }
}
// Spend the entire interval in flight, including the part after a glass
// strike, a through-shot or a fan opening. Long frames trace short chords
// of the ballistic arc. Velocity and drop use the exact constant-g step.
function flyShaft(a,remaining,frame=remaining){
  const A=ARROWS[a.type],g=shaftGravity(a.type);
  if(a.age+remaining>(a.life||6))return false;
  while(remaining>1e-9){
    const dt=Math.min(remaining,1/60,a.split?Math.max(0,.04-a.age):Infinity);
    _seg0[0]=a.x;_seg0[1]=a.y;_seg0[2]=a.z;
    const nx=a.x+a.vx*dt,ny=a.y+(a.vy-.5*g*dt)*dt,nz=a.z+a.vz*dt;
    _seg1[0]=nx;_seg1[1]=ny;_seg1[2]=nz;
    let hitSurface=null,dial=null;
    // --- find earliest hit
    let best = 1.01, hitKind = null, hitZ = null, hitPart = null; const segL = Math.hypot(nx - a.x, ny - a.y, nz - a.z) || 1e-3;
    shotMatch.t=Infinity;shotMatch.z=null;
    const zPad=4;
    const from=(frame-remaining)/frame,span=dt/frame;
    for(const z of zombieCandidates(Math.min(a.x,nx)-zPad,Math.max(a.x,nx)+zPad,
        Math.min(a.z,nz)-zPad,Math.max(a.z,nz)+zPad)){
      if(z.dead||z.state==='drop'||a.hits.includes(z))continue;
      if(Math.abs(z.x-a.x)>8||Math.abs(z.z-a.z)>8)continue;
      ensurePose(z);
      shotTrace(z,_seg0,_seg1,from,span,segL,shotMatch);
    }
    // the hive nest (field objective)
    { const t=objNestHit(_seg0,_seg1,_so); if(t>=0&&t<best){best=t;hitKind='n';hitPart=_so.port} }
    // ground
    if (ny <= 0.02) { const t = (a.y - 0.02) / (a.y - ny); if (t < best) { best = t; hitKind = 'w'; } }
    // boxes (slab test)
    const [nearBoxes, nearCircles] = worldCandidates(Math.min(a.x, nx) - 0.2, Math.max(a.x, nx) + 0.2, Math.min(a.z, nz) - 0.2, Math.max(a.z, nz) + 0.2);
    for (const b of nearBoxes) {
      const t=boxHit(b,a.x,a.y,a.z,nx-a.x,ny-a.y,nz-a.z,1);
      if(t<best){best=t;hitKind='w';hitSurface=b}
    }
    // circles (vertical cylinders)
    for (const c of nearCircles) {
      const t=roundHit(c,a.x,a.y,a.z,nx-a.x,ny-a.y,nz-a.z,1);
      const tank=c.dial==null?null:WORLD.tanks[c.dial];
      const q=tank?tankDialHit(tank,a.x,a.y,a.z,nx-a.x,ny-a.y,nz-a.z,1):Infinity;
      if(Math.min(t,q)<=best){
        best=Math.min(t,q);hitKind='w';hitSurface=c;dial=q<=t?tank:null;
      }
    }
    let signal=null;
    if(Math.max(a.y,ny)>1.2)for(const van of rescueBars){
      const t=rescueHit(van,_seg0,_seg1,_so);
      if(t>=best)continue;
      best=t;hitKind='w';hitSurface=van;dial=null;signal=_so.bar?van:null;
    }
    if(Math.max(a.y,ny)>GANTRY.y-.82){
      const t=gantryHit(_seg0,_seg1);
      if(t<best){best=t;hitKind='w';hitSurface=GANTRY;signal=dial=null}
    }
    if(shotMatch.t<best&&(!shotMatch.hold||hitKind||a.held===shotMatch.z)){
      best=shotMatch.t;hitKind='z';hitZ=shotMatch.z;hitPart=shotMatch.part;
    }
    a.held=!hitKind&&shotMatch.t<=1&&shotMatch.hold?shotMatch.z:null;
    const elapsed=dt*(hitKind?clamp(best,0,1):1);
    if(ZPROJ.length)cutAcid(a,frame-remaining,elapsed,g);
    a.age+=elapsed;remaining-=elapsed;
    a.vy-=g*elapsed;
    const sl=Math.hypot(a.vx,a.vy,a.vz);
    a.dir[0]=a.vx/sl;a.dir[1]=a.vy/sl;a.dir[2]=a.vz/sl;
    if(!hitKind){
      stirSteam(a,nx,ny,nz);fxTrail(a,nx,ny,nz);a.x=nx;a.y=ny;a.z=nz;
      if(a.split&&a.age>=.04-1e-9){
        // Only the parent splits. Children inherit the release token and
        // run the fraction of this frame after the 40 ms fuse expires.
        const first=PROJ.length;
        splitArrow(a);
        for(let k=PROJ.length-1;k>=first;k--){
          if(!flyShaft(PROJ[k],remaining,frame))PROJ.splice(k,1);
        }
        return false;
      }
      continue;
    }
    const hx = a.x + (nx - a.x) * best, hy = a.y + (ny - a.y) * best, hz = a.z + (nz - a.z) * best;
    stirSteam(a,hx,hy,hz);fxTrail(a,hx,hy,hz);
    if(hitKind==='w'&&hitSurface?.pane){
      const b=GLASS_BAYS[hitSurface.pane-1];
      if(!b.broken&&hy>b.base+.004){
        if(strikeBay(b,a,hx,hy,hz))return false;
        if(a.stuck){a.stuckT=remaining;return true;}
        continue;
      }
    }
    if (hitKind === 'n') {
      const nd=arrowDamage(a,A);countShot(a);GAME.hits++;
      strikeHive(OBJ.cur,a,nd,hitPart,hx,hy,hz);
      if (a.type === AT.BLAST) blastAt(hx, hy, hz); else if (a.type === AT.FROST) cryoAt(hx, hy, hz, null); else if (a.type === AT.SHOCK) shockAt(hx, hy, hz, null, nd); else if (a.type === AT.TRACER) tracerAt(hx, hz, null);
      return false;
    }
    if (hitKind === 'z') {
      const z = hitZ; a.hits.push(z);
      countShot(a);quickHit(a);
      const dmgBase = arrowDamage(a, A);
      const mult = hitPart === 'head' ? (z.type === 'boss' ? 1.8 : 2.6) : hitPart === 'core' ? 2.2 : 1;
      const exposed=z.type==='brute'&&z.helmetGone&&hitPart==='head';
      const dmg = dmgBase * mult * (exposed?1.35:1);
      const dir = a.dir.slice();
      const wasAlive = !z.dead;
      const medium=impactMedium(z,hitPart),armor=medium==='plate';
      if (hitPart === 'head' || hitPart === 'core') GAME.hitMarker(true);
      else GAME.hitMarker(false);
      GAME.hits++;
      // stick arrow into zombie (not rail)
      const strike=shotMatch.point.slice();
      const entry=arrowContact(z,hitPart,strike,dir,a,sl,medium)||strike;
      if (a.tok) { a.tok.proj = null; a.tok.z = z; z.quiver++; (z.toks || (z.toks = [])).push(a.tok); a.tok = null; }   // carried until it drops
      const killed = damageZombie(z,dmg,hitPart,strike,dir,a.type,a.power);
      const stripped=armor&&hitPart==='head'&&z.helmetGone&&!killed;
      if(!stripped){
        const number=Math.round(dmg)+(exposed?'  +35%':'');
        floatText(hx,hy+(exposed?.46:.2),hz,number,hitPart!=='body'?'#ffd23a':'#ffffff',hitPart!=='body'?1.3:1);
      }
      if(armor||medium==='cloth')fxStrike(entry,dir,medium,a.power,stripped);
      if (z.chill>0 && a.type!==AT.FROST) fxCrystalBurst(hx,hy,hz,9);
      if (a.type===AT.PIERCE) fxPierce(hx,hy,hz,dir,a.pierce>0);
      if (a.type===AT.SCATTER) fxChip(hx,hy,hz,-dir[0]*2,1,-dir[2]*2,A.glow,.098,.28);
      AUD.hit(hitPart!=='body'&&hitPart!=='legs',PLAYER.at(entry[0],entry[2],entry[1]),armor,medium==='cloth',a.power);
      if (killed) { GAME.hitMarker(true, true); } else if (wasAlive && !z.dead && Math.random() < 0.6) infectedCall(z, z.type === 'brute' || z.type === 'boss' ? 'bellow' : 'choke', 2);
      // Effects on a direct hit keep the struck tissue as their origin.
      // The padded outer radius is only a timing and ordering boundary.
      if(a.type===AT.FROST){cryoAt(...strike,z);return false}
      if(a.type===AT.SHOCK){shockAt(...strike,z,dmg);return false}
      if(a.type===AT.TRACER){tracerAt(strike[0],strike[2],z);return false}
      if(a.type===AT.BLAST){blastAt(...strike);return false}
      if(a.type===AT.PIERCE&&a.pierce>0){
        AUD.pierce(PLAYER.at(hx,hz,hy));a.pierce--;
        // hits[] excludes this body on the next sweep, so a nearby
        // second target or thin wall cannot disappear into an offset.
        a.x=hx;a.y=hy;a.z=hz;
        continue;
      }
      return false; // arrow now drawn as stuck on zombie
    } else {
      a.x = hx - a.dir[0] * 0.05; a.y = hy - a.dir[1] * 0.05; a.z = hz - a.dir[2] * 0.05;
      a.stuck = true; a.stuckT = remaining;
      const material = fxSurface(hitSurface,hx,hy,hz);
      if(hy<.68&&a.type!==AT.BLAST)stirWindfall(hx,hy,hz,.81,.776+1.78*a.power);
      if(hitSurface?.dial!=null)a.tank=hitSurface.dial;
      const spot=a.contact=signal||dial||hitSurface===GANTRY?{x:hx,y:hy,z:hz}:impactSite(hx,hy,hz,a.dir,material,hitSurface);
      if(hitSurface===GANTRY)tripGantry(a,hx,hy,hz);
      if(dial)tripDial(dial,a,hx,hy,hz);
      if(signal){countShot(a);hitAlarm(signal,a,hx,hy,hz)}
      a.embed=spot?.edge ? .041 : material==='wood'?.115:material==='metal'?.031:.058;
      const response=groundResponse(spot,hx,hy,hz,material);
      fxSurfaceHit(spot?.x??hx,spot?.y??hy,spot?.z??hz,a.dir,response);
      if (a.type===AT.PIERCE) fxPierce(hx,hy,hz,a.dir,false);
      if (a.type===AT.SCATTER) fxChip(hx,hy,hz,-a.dir[0]*2,1,-a.dir[2]*2,A.glow,.098,.29);
      if (a.type === AT.BLAST) { blastAt(a.x,Math.max(.12,a.y),a.z); return false; }
      if (a.type === AT.FROST) { cryoAt(hx, hy + 0.2, hz, null); return false; }
      if (a.type === AT.SHOCK) shockAt(hx, hy + 0.2, hz, null, arrowDamage(a, A));
      if (a.type === AT.TRACER) tracerAt(hx, hz, null);
      if (a.type === AT.SCATTER) { return false; }   // shards shatter on walls
      const call=hitSurface?.handset&&callBox(hitSurface,hx,hy,hz);
      zNoise(hx,hz,call?19:14);
      AUD.thunk(PLAYER.at(spot?.x??hx,spot?.z??hz,spot?.y??hy),response==='water'&&hitSurface?.fountain?'basin':response);
      return true;
    }
  }
  return true;
}
/* height of the highest walkable top under a footprint of radius rad. Only tops you are already level
   with (or just below, so a jump that clips an edge still lands) count; taller things stay walls. */
function groundAt(x, z, y, rad, near) {
  if (WORLD.labGround) return WORLD.labGround(x,z,y);
  let h = 0; const lim = y + 0.32;
  // Adjacent shoe samples may share one broad query until the next world lookup.
  const [boxes, circles] = near || worldCandidates(x - rad, x + rad, z - rad, z + rad);
  for (const b of boxes) {
    if (b.y1 > lim || (!b.walkable && b.y1 > 2.5) || b.y1 <= h) continue;
    if (x + rad < b.x0 || x - rad > b.x1 || z + rad < b.z0 || z - rad > b.z1) continue;
    h = b.y1;
  }
  for (const c of circles) {
    if (c.h > lim || c.h > 2.5 || c.h <= h) continue;
    const dx = x - c.x, dz = z - c.z, R = c.r + rad * 0.5;
    if (dx * dx + dz * dz < R * R) h = c.h;
  }
  return h;
}
// Entry through a cylinder's side or lid. A descending ray may be
// directly over its footprint, even when the horizontal velocity is zero.
// A source inside the body (e.g. an exploding tank) may radiate out.
function roundHit(c,x,y,z,dx,dy,dz,limit){
  const ox=x-c.x,oz=z-c.z,r2=c.r*c.r;
  if(y>=c.h){
    if(dy>=0)return Infinity;
    const top=(c.h-y)/dy;
    if(top>limit)return Infinity;
    const rx=ox+top*dx,rz=oz+top*dz;
    if(rx*rx+rz*rz<=r2)return top;
  }
  const a=dx*dx+dz*dz,b=ox*dx+oz*dz;
  if(a<1e-14||b>=0)return Infinity;
  const disc=b*b-a*(ox*ox+oz*oz-r2);
  if(disc<0)return Infinity;
  const t=(-b-Math.sqrt(disc))/a;
  return t>=0&&t<=limit&&y+dy*t<=c.h?t:Infinity;
}
// Clip the interval in the original units (seconds, metres or a fraction).
// Keep the entry and exit scalar. Repeated visibility queries and every
// arrow microstep used to allocate up to four vectors per nearby box.
function boxHit(b,x,y,z,dx,dy,dz,limit){
  let entry=0,exit=limit;
  if(Math.abs(dx)<1e-9){if(x<b.x0||x>b.x1)return Infinity}
  else{
    const u=(b.x0-x)/dx,v=(b.x1-x)/dx;
    entry=Math.max(entry,Math.min(u,v));exit=Math.min(exit,Math.max(u,v));
    if(entry>exit)return Infinity;
  }
  if(Math.abs(dz)<1e-9){if(z<b.z0||z>b.z1)return Infinity}
  else{
    const u=(b.z0-z)/dz,v=(b.z1-z)/dz;
    entry=Math.max(entry,Math.min(u,v));exit=Math.min(exit,Math.max(u,v));
    if(entry>exit)return Infinity;
  }
  if(Math.abs(dy)<1e-9){if(y<b.y0||y>b.y1)return Infinity}
  else{
    const u=(b.y0-y)/dy,v=(b.y1-y)/dy;
    entry=Math.max(entry,Math.min(u,v));exit=Math.min(exit,Math.max(u,v));
    if(entry>exit)return Infinity;
  }
  return entry;
}
// Optional private scratch prevents a sound emitted by a collision from
// overwriting the set of surfaces still being walked by that collision.
function rayWorld(ox,oy,oz,dx,dy,dz,maxD,info=null){
  const L=Math.hypot(dx,dy,dz)||1;dx/=L;dy/=L;dz/=L;
  let best=Infinity,body=null;
  const ex=ox+dx*maxD,ez=oz+dz*maxD;
  const near=worldCandidates(Math.min(ox,ex),Math.max(ox,ex),Math.min(oz,ez),Math.max(oz,ez),info?.batches);
  for(const b of near[0]){
    const t=boxHit(b,ox,oy,oz,dx,dy,dz,maxD);
    if(t<best){best=t;body=b}
  }
  for(const c of near[1]){
    const t=roundHit(c,ox,oy,oz,dx,dy,dz,maxD);
    if(t<best){best=t;body=c}
  }
  if(info)info.body=body;
  return body?best:null;
}
const FIRES = [];
function updateFires(dt) {
  for (let i = FIRES.length - 1; i >= 0; i--) {
    const f = FIRES[i]; f.t -= dt; if (f.t <= 0) { FIRES.splice(i, 1); continue; }
    fxFireAir(f.x, .04, f.z, 1.12, dt * .7 * Math.min(1,f.t));
    for (const z of zombieCandidates(f.x - 1.8, f.x + 1.8, f.z - 1.8, f.z + 1.8)) if (!z.dead && Math.hypot(z.x - f.x, z.z - f.z) < 1.8) z.burn = Math.max(z.burn, 2);
  }
}
// A blast is evaluated against the intact scene first. Use the round's
// contact point for visibility, with a small skin for flush surface hits.
function pressureLine(x,y,z,x1,y1,z1,pad=.035){
  const dx=x1-x,dy=y1-y,dz=z1-z,d=Math.hypot(dx,dy,dz);
  if(d<=pad+.026)return true;
  const k=.023/d;
  return rayWorld(x+dx*k,y+dy*k,z+dz*k,dx,dy,dz,d-pad-.023)===null;
}
function pressureHit(x,y,z,p){
  return pressureLine(x,y,z,p.x,p.y+(p.crawl?.42:.96),p.z);
}
// R: damage radius (Blast Arrow 2–4 m by level; tanks, the nest and the Warden's death use the full 6 m). knock: hard shove for survivors
function explode(x, y, z, R = 6, knock = true, source='Blast arrow', tank=false) {
  const q = clamp(R / 6, 0.35, 1);   // smaller blasts spend fewer particles
  zNoise(x,z,28);
  objBlast(x, y, z, R, 160 * PLAYER.dmgMult);
  AUD.explode(PLAYER.at(x, z, y), q); shake(clamp(1.2 - Math.hypot(x - PLAYER.x, z - PLAYER.z) / 30, 0.15, 0.9) * (0.5 + 0.5 * q));
  fxDetonate(x,y,z,R);
  stirWindfall(x,y,z,R*1.14,7.38,true);
  for (const zz of zombieCandidates(x - R * 1.4, x + R * 1.4, z - R * 1.4, z + R * 1.4)) {
    if (zz.dead) continue; const d = Math.hypot(zz.x - x, (zz.y + 1) - y, zz.z - z);
    if (d < R * (zz.type === 'boss' ? 1.4 : 1) && pressureHit(x,y,z,zz)) { const k = 1 - d / (R * 1.4); const dir = [(zz.x - x) / (d || 1), 0, (zz.z - z) / (d || 1)];
      const killed = damageZombie(zz, (70 + 110 * k) * PLAYER.dmgMult, 'body', [zz.x, 1.1 * zz.scale, zz.z], dir, 2, 1, true);
      if (!killed) { const kb = knock ? 12 : 3; zz.vx += dir[0] * kb * k; zz.vz += dir[2] * kb * k; if (knock && zz.type !== 'boss') zz.stumble = Math.max(zz.stumble, 0.8); }
      GAME.hitMarker(false, killed); }
  }
  const pd = Math.hypot(PLAYER.x - x, PLAYER.z - z);
  if (pd < Math.min(BREACH_EDGE, R * .6) && GAME.state === 'playing' && pressureHit(x,y,z,PLAYER))
    PLAYER.hurt(8, x, z, source);
  hazBlast(x, z, R, y);
  if(!tank)pressureGlass(x,y,z,R);   // the tank's larger outer front goes last
}

/* ---------------- pickups ---------------- */
const PICKUPS = [];
function dropPickup(x, z, forceType, std = false, dropY = 0) {
  const r = Math.random();
  const kind = forceType || (r < 0.55 ? 'ammo' : 'health');
  // arrow drops: standard arrows, or one of the specials you have equipped
  const sp = availTypes().slice(1), at = kind === 'ammo' && !std && sp.length && Math.random() < 0.45 ? pick(sp) : 0;
  // Visual floor only. Preserve the existing horizontal collection radius.
  PICKUPS.push({ x, z, kind, at, t: 0, heading: Math.atan2(PLAYER.x-x,PLAYER.z-z), floor: groundAt(x,z,dropY,.09) });
}
function updatePickups(dt) {
  for (let i = PICKUPS.length - 1; i >= 0; i--) {
    const p = PICKUPS[i]; p.t += dt;
    if (p.t > 25) { PICKUPS.splice(i, 1); continue; }
    if (GAME.state === 'playing' && Math.hypot(p.x - PLAYER.x, p.z - PLAYER.z) < 1.7) {
      if (p.kind === 'health') {
        if (PLAYER.hp >= PLAYER.maxHp) continue;
        const before = PLAYER.hp, h = Math.round(Math.max(25, PLAYER.maxHp * .25));
        PLAYER.hp = Math.min(PLAYER.maxHp, PLAYER.hp+h);
        AUD.heal(); GAME.toast(`+${Math.ceil(PLAYER.hp-before)} HEALTH`, '#6dff9a');
      } else if (p.at === 0) {
        const n = Math.min(6, PLAYER.quiverMax - PLAYER.ammo[0]);
        if (n <= 0) continue;
        PLAYER.ammo[0] += n; AUD.pickup(p.at); GAME.toast(`+${n} ARROWS`, '#dff3ff'); updateQuiverHUD();
      } else {
        const n = p.at === AT.BLAST || p.at === AT.FROST || p.at === AT.SHOCK ? 2 : 3;
        PLAYER.ammo[p.at] += n; AUD.pickup(p.at);
        GAME.toast(`+${n} ${ARROWS[p.at].name.toUpperCase()}`, rgbHex(ARROWS[p.at].color)); updateQuiverHUD();
      }
      const light = p.kind === 'health' ? MED_GLOW : ARROWS[p.at].glow;
      gearReceipt(light);
      burst(p.x, (p.floor || 0)+.9, p.z, 15, light, 2.2, .36, .046, 0, 2.6, 1.05);
      PICKUPS.splice(i, 1);
    }
  }
}
const MED_GLOW = [.22,2.4,.83], MED_LABEL = [.16,.97,.49], MED_CASE = [.34,.064,.028];
// A clipped rubber foot loses most of its speed on each bounce. Derive the
// pose from age so a pause or a different frame rate never changes the fall.
function supplyLift(t) {
  if (t >= .84) return 0;
  let speed=.68, h=.73;
  for(let i=0; i<3; i++) {
    const impact=Math.sqrt(speed*speed+19.62*h), flight=(speed+impact)/9.81;
    if (t < flight) return Math.max(0,h+t*(speed-4.905*t));
    t-=flight;
    h=0; speed=impact*.26;
  }
  return 0;
}
function dropProfile(type) {
  if (KIT_DROPS[type]) return KIT_DROPS[type];
  const {parts,add} = kitParts();
  const c = type < 0 ? MED_LABEL : ARROWS[type].color;
  const body = type < 0 ? MESH.medPouch : type === AT.STD ? MESH.quiverBag : MESH.chargeCage;
  parts.push({mesh:body, m:M4.create(), c:[1,1,1]});
  if (type < 0) {
    // Silicone patches on both faces and a fibre strip along each end.
    for(const side of [-1,1]) {
      add(MESH.box,0,.104,side*.147,.116,.032,.004,c,true);
      add(MESH.box,0,.104,side*.148,.032,.101,.004,c,true);
      for (const s of [-1,1]) add(MESH.box,s*.097,.205,side*.111,.039,.012,.003,c,true);
      add(MESH.cyl,side*.18,.186,.007,.064,.012,.064,c,true);
    }
    add(MESH.box,0,.318,0,.049,.004,.015,c,true);
  } else if(type === AT.STD) {
    for (const side of [-1,1]) for(const sign of [-1,1]) {
      add(MESH.box,sign*.029,.155,side*.111,.078,.019,.005,c,true,0,0,-sign*.57);
      add(MESH.box,sign*.055,.306,side*.089,.039,.008,.004,c,true);
    }
    for(let j=-1;j<=1;j++) {
      const h = j ? .589 : .641;
      add(MESH.cyl,j*.1,h-.003,0,.025,.017,.025,c,true,0,0,-j*.171);
      add(MESH.cyl,j*.084,h-.106,0,.019,.027,.019,c,true,0,0,-j*.171);
    }
  } else {
    add(MESH.cyl,0,.071,0,.277,.019,.277,c,true);
    for(const s of [-1,1]) for(let j=-1;j<=1;j++)
      add(MESH.box,j*.021,.129,s*.138,.012,.048,.006,c,true);
    const seat = M4.trs(M4.create(),0,.366,0,0,0,0,.697,.319,.697);
    for (const part of chargeProfile(type))
      parts.push({...part,m:M4.mul(M4.create(),seat,part.m)});
  }
  return KIT_DROPS[type] = parts;
}

function drawPickups(time) {
  for (const p of PICKUPS) {
    const type = p.kind === 'health' ? -1 : p.at;
    const c = type<0 ? MED_LABEL : ARROWS[type].color, g = type<0 ? MED_GLOW : ARROWS[type].glow;
    const dx = PLAYER.x-p.x, dz = PLAYER.z-p.z, d2 = dx*dx+dz*dz;
    // Sample once, including small kerbs and tile lips that do not block walking.
    if (p.surface === undefined) {
      const floor=p.floor || 0, at=contactSurface(p.x,floor,p.z,verticalRay,.105);
      p.surface=at && at.ny>.96 ? at.y : floor;
      p.heading ??= Math.atan2(dx,dz);
    }
    const phase = time*(type<0 ? 2.45 : 2.04)+p.x+p.z*.26;
    const strength = p.t>20 ? .58+.31*Math.sin(time*13) : .73+.055*Math.sin(phase);
    const reach = smooth((d2-10)/64);
    const light = g.map(v=>v*strength*(.86+.52*reach));
    const lift = supplyLift(p.t), twist = Math.sin(p.x*3.544+p.z*2.81);
    const yaw = p.heading + twist*(.39+lift*.91);
    const pitch = lift*.363, roll = lift*twist*.61;
    const y = p.surface+lift+.16*(Math.abs(Math.sin(pitch))+Math.abs(Math.sin(roll)));
    const high = type<0 ? .321 : type===AT.STD ? .644 : .531;
    p.lightY = y + high*.54;
    p.angle = yaw;
    p.lift = lift;
    if (d2 < (SETTINGS.quality===1 ? 289 : 676)) {
      const pose = M4.trs(poolM(),p.x,y,p.z,pitch,yaw,roll,1,1,1);
      kitDraw(dropProfile(type),pose,light,WORLD_ITEMS);
    } else {
      const mesh = type>0 ? MESH.cyl : MESH.box;
      drawItem(mesh,M4.trs(poolM(),p.x,y+high*.5,p.z,0,yaw,0,.312,high,.223),type<0?MED_CASE:KIT.slate);
      drawItem(mesh,M4.trs(poolM(),p.x,y+high*.73,p.z,0,yaw,0,.321,.066,.234),c,light);
    }
    // The finder comes on as the case hits the street. Lighting it on
    // spawn would send a vertical beam through the collapsing torso.
    p.beacon=reach*smooth((p.t-.46)/.31);
    p.sourceY = y + high;
  }
}
// The vanes spin up over the first metres. Anchor the phase to
// flight time so a through-shot or a low refresh rate can't change it.
// The near lens projects the serving at brace height and the tip at
// the front of the shaft. Capture both just once at string separation,
// even if the archer keeps turning. Positions in the simulation never
// follow the camera, and a contact always wins over this correction.
const REST_BLEND=1.92;
function leaveRest(a,cam){
  const t=a.age-a.depart;
  if(t<0||a.exit||a.hits.length||a.stuck)return;
  const g=shaftGravity(a.type),v=[a.vx,a.vy+g*t,a.vz],speed=Math.hypot(...v);
  if(t*speed>=REST_BLEND)return;
  const head=[],rear=[];
  vmToWorld(cam,[.014,.02,BRACE-ARROW_LEN],head);
  vmToWorld(cam,[.014,.02,BRACE],rear);
  // Rewind the free flight to the instant of separation, not to the
  // beginning of the current display frame.
  const tip=[a.x-v[0]*t,a.y-v[1]*t+.5*g*t*t,a.z-v[2]*t];
  const shift=head.map((x,i)=>x-tip[i]);
  const end=rear.map((x,i)=>x-tip[i]+v[i]*ARROW_LEN/speed);
  if(Math.hypot(...shift)>ARROW_LEN||Math.hypot(...end)>.92)return;
  const width=VM_SCALE*Math.tan(PLAYER.fov*Math.PI/360)/Math.tan(VM_FOV*Math.PI/360);
  a.exit={shift,end,speed,width,up:[_bm[4]/VM_SCALE,_bm[5]/VM_SCALE,_bm[6]/VM_SCALE]};
}
function clearRest(a){
  const {shift,end,up,speed,width}=a.exit;
  const k=1-fingerEase((a.age-a.depart)*speed,0,REST_BLEND);
  if(!k||a.hits.length)return;
  const d=a.dir.map((x,i)=>x+(shift[i]-end[i])*k/ARROW_LEN);
  const basis=a.flight.up.map((x,i)=>lerp(x,up[i],k));
  return {x:a.x+shift[0]*k,y:a.y+shift[1]*k,z:a.z+shift[2]*k,
    d,up:basis,span:ARROW_LEN*Math.hypot(...d),width:lerp(1,width,k),spin:1-k};
}
function shaftSpin(a){
  const age=a.age||0;
  return (.312*Math.hypot(a.vx||0,a.vz||0,a.vy||0))*(age+.052*Math.expm1(-age/.052));
}
const SHAFT_UP=[0,1,0];
// Keep the arrow's centreline and feather basis in the impacted
// object's frame. Only the free part bends, including on moving bones.
// The affine rows still put the contact exactly on the surface.
function drawShaft(x,y,z,d,type,age,depth=0,spin=0,up=SHAFT_UP,length=ARROW_LEN,width=1,bed=-Infinity){
  const k=1/(Math.hypot(...d)||1),dx=d[0]*k,dy=d[1]*k,dz=d[2]*k;
  const len=length-depth,bx=x-dx*len,by=y-dy*len,bz=z-dz*len;
  const m=M4.align(poolM(),bx,by,bz,x+depth*dx,y+depth*dy,z+depth*dz,width,width,...up);
  const s=Math.sin(spin),c=Math.cos(spin);
  for(let i=0;i<3;i++){
    const a=m[i],b=m[8+i];
    m[i]=a*c-b*s;m[8+i]=a*s+b*c;
  }
  if(depth>0&&age>=0&&age<.72){
    // A shorter free span rings faster. Two transverse modes decay
    // independently. The last row carries the curvature and station of
    // the clamp to the shared world and shadow vertex program.
    const span=len/.78,rate=.85/(span*span);
    const v=.043*span*Math.exp(-9.81*age)*Math.sin(86*age*rate);
    const u=.023*span*Math.exp(-12.2*age)*Math.sin(73*age*rate);
    for(let i=0;i<3;i++)m[4*i+3]=(u*m[i]+v*m[8+i])/(span*span);
    // Limit the downward lobe by the remaining fletching clearance.
    m[7]=Math.max(m[7],(bed-by)/(span*span));
    m[15]=span-.5;
  }
  drawItem(MESH.nqShaft,m,UNPAINTED);
  const A=ARROWS[type],fl=depth?Math.max(.29,1-age/14):1;
  drawItem(MESH.nqTail,m,A.color,A.glow.map(v=>v*(type?.41:.248)*fl));
  if(!depth&&type)drawItem(MESH.cyl,M4.align(poolM(),x-dx*.076,y-dy*.076,z-dz*.076,
    x-dx*.052,y-dy*.052,z-dz*.052,.024,.024),A.color,A.glow);
}
function drawProjectiles() {
  for(const a of PROJ){
    const d=a.dir;
    if(!a.stuck&&a.age<a.depart&&!a.hits.length)continue;
    const spin=shaftSpin(a),up=a.flight?.up;
    if(a===BOW.transfer&&!a.stuck){
      leaveRest(a,camM);
      const p=a.exit&&clearRest(a);
      if(p){drawShaft(p.x,p.y,p.z,p.d,a.type,0,0,spin*p.spin,p.up,p.span,p.width);continue}
    }
    if(!a.stuck||a.drop){drawShaft(a.x,a.y,a.z,d,a.type,0,0,spin,up);continue}
    const h=a.contact;
    drawShaft(h?.x??a.x+d[0]*.05,h?.y??a.y+d[1]*.05,h?.z??a.z+d[2]*.05,d,a.type,a.stuckT,a.embed||.048,spin,up);
  }
}

/* ---------------- game state ---------------- */
const GAME = {
  state: 'title', wave: 0, toSpawn: 0, spawnT: 0, score: 0, scrap: 0, kills: 0, headshots: 0, shots: 0, hits: 0, onTarget:0, combo: 0, comboT: 0,
  best: loadLS('nq_best', 0), bestWave: loadLS('nq_bestwave', 0), time: 0, playT: 0, bossCount: 0, clearT: 0, bannerT: 0, banner: null, lastType: 0, frozen: false,
  boss: null, bossPending: 0, breach:null, hm: { t: 0, head: false, kill: false }, startT: 0, toasts: [],
  newGame() {
    resetBudget();
    infectedReset(); resetCameraRig(); resetAlarms(); resetSteam(); resetGlassBays(); resetWindfall(); resetImpacts();
    AUD.setMusicScreen(false);
    for (const k of ['wave', 'score', 'scrap', 'kills', 'headshots', 'shots', 'hits', 'onTarget', 'combo', 'comboT', 'bossCount']) this[k] = 0;
    PLAYER.lastHit=null;PLAYER.captor=null;this.front=this.previousFront=null;this.breach=null;
    this.finishPursuit=false;this.lastKillAt=this.playT;this.offerEscort=false;
    loadoutReset(); RECQ.length = 0; ARCS.length = 0; this.lastType = 0;
    ZOMBIES.length = 0; PROJ.length = 0; ZPROJ.length = 0; PICKUPS.length = 0; FIRES.length = 0; DECALS.length = 0; resetImprints(); DEBRIS.length = 0; this.boss = null; this.intermission = false; this.interT = 0; for (const sp of WORLD.supplies) sp.cd = 0; this.clearedShown = false; this.bossPending = 0; this.toasts = []; this.bannerT = 0; this.toSpawn = 0; document.getElementById('bossbar').hidden = true;
    Object.assign(PLAYER, { x: 0, y: 0, z: 14, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0.02, dead: false, deathT: 0, dmgFlash: 0, vmIn: 0, hurtDirs: [], kx: 0, kz: 0, gore: 0, floorD: 0, floorT: 0, thrown: null }); resetKick(); MELEE.press = 0;
    // Local review links use normal Play, input and wave timing.
    if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
      const visit = new URLSearchParams(location.search).get('visit');
      if (visit === 'aurora') Object.assign(PLAYER, { x: 2, z: 132, yaw: 3.28, pitch: .239 });
      if (visit === 'petrochem') Object.assign(PLAYER, { x: 204, z: 123, yaw: -2.14, pitch: .15 });
      if (visit === 'lake') Object.assign(PLAYER, { x: -16, z: 233.3, yaw: -2.70, pitch: .04 });
      if (visit === 'pond') Object.assign(PLAYER, { x: -19.7, z: 198.9, yaw: -.886, pitch: -.279 });
      if (visit === 'house') Object.assign(PLAYER, { x: 0, z: 210.6, yaw: Math.PI, pitch: .125 });
      if (visit === 'river') Object.assign(PLAYER, { x: 0, z: 150, yaw: Math.PI, pitch: -.03 });
      if (visit === 'grove') Object.assign(PLAYER, { x: 54, z: 161.3, yaw: -1.63, pitch: .05 });
    }
    applyUpgrades(); PLAYER.hp = PLAYER.maxHp; PLAYER.lastHurt = -99; PLAYER.captor=null; PLAYER.fling = false; PLAYER.peakY = 0; HOOK.state = 'idle'; HOOK.cd = 0;
    PLAYER.ammo = newAmmo(); PLAYER.ammo[0] = PLAYER.quiverMax; Object.assign(PLAYER, { stam: PLAYER.stamMax, stamT: 0, winded: false, crouch: 0, eyeH: EYE, swayX: 0, swayY: 0 });
    Object.assign(BOW, { draw: 0, redrawing:false, swapFrom:0, quick:null, impact:null, transfer:null, carryOld:false, relFrom:0, state: 'ready', t: 0, type: 0, nextType: -1, hold: 0, walkPhase:0, walkAmt:0, sprintAmt:0, lagX:0,lagY:0,kick:0 });
    PLAYER.fov=78; PLAYER.roll=0; resetArcher();
    this.state = 'playing'; this.startT = this.time; setScreen(null); updateQuiverHUD(); hudScore(); hudWave();
    objReset(); wxReset(); resetBlackout(); hazReset(); PLAYER.sink = 0;
    this.intermission = true; this.interT = 8; this.showBanner('GET READY', 'FIRST WAVE INBOUND', '#29e7ff');
  },
  startWave() {
    if (this.state !== 'playing') return;
    this.intermission = false; this.clearedShown = false;
    this.wave++;
    refillForWave();
    const boss = this.wave % 5 === 0, M = mutRoll(this.wave);   // a sector alert bends this wave (objectives.js)
    const n = Math.round((10 + this.wave * 5) * (boss ? (this.wave >= 10 ? 0.75 : 0.55) : 1) * (M ? M.count : 1));
    Object.assign(PACE,{rest:0,lastPeak:-99,stamp:this.playT,shots:this.shots,heat:0});
    this.front=chooseFront(this,M);
    this.offerEscort=!boss&&!M&&(this.wave===1||this.wave%3===0);
    this.lastKillAt=this.playT; this.finishPursuit=false;
    this.toSpawn = n; this.spawnT = 1.2; this.clearT = 0;
    this.showBanner(`WAVE ${this.wave}`, boss ? 'THE WARDEN IS COMING' : M ? `SECTOR ALERT · ${M.name} · ${M.sub}` : this.wave === 1 ? 'AIM FOR THE HEAD  ·  HOLD TO DRAW' : this.front ? `${this.front.name} · ${n} INFECTED` : `${n} INFECTED INBOUND`, boss ? '#ff3df0' : M ? M.col : '#ff2e88');
    AUD.waveHorn(boss); AUD.intensity = boss ? 1 : Math.min(0.9, 0.55 + this.wave * 0.05);
    if (boss) this.bossPending = 4;
    objWaveStart(this.wave);
    hudWave();
  },
  spawnOne() {
    if(this.offerEscort&&openEscort(this))return;
    const w = this.wave;
    const r = Math.random();
    // the mix keeps shifting toward runners and brutes well past wave 10, and elites start showing up from wave 8
    const pRun = w >= 2 ? Math.min(0.45, 0.1 + (w - 2) * 0.045) : 0, pBrute = w >= 3 ? Math.min(0.3, 0.06 + (w - 3) * 0.022) : 0;
    // spitters and screamers start from wave 4, climbers from wave 5 — all stay a rare mix-in
    const pSpit = w >= 4 ? Math.min(0.14, (w - 4) * 0.012) : 0, pScream = w >= 5 ? Math.min(0.1, (w - 5) * 0.01) : 0, pClimb = w >= 5 ? Math.min(0.14, (w - 5) * 0.013) : 0;
    const pElite = mutElite(w >= 8 ? Math.min(0.35, (w - 7) * 0.03) : 0);
    let type;
    if (r < pBrute) type = 'brute';
    else if (r < pBrute + pSpit) type = 'spitter';
    else if (r < pBrute + pSpit + pScream) type = 'screamer';
    else if (r < pBrute + pSpit + pScream + pClimb) type = 'climber';
    else if (r < pBrute + pSpit + pScream + pClimb + pRun) type = 'runner';
    else type = 'walker';
    type = mutType(zMix(type,w));
    // pick a spawn out of sight but not far off (18-44 m of walking), so a wave is on top of the player quickly
    const s = frontSpawn(this.front,PLAYER);
    const spawnOffset = (kind,r) => {
      const x=s[0]+rand(-r,r), z=s[1]+rand(-r,r);
      // Members of one pack can straddle a cell edge at the waterline.
      if (!navOpen(x,z) || (z>225 && sakuraInside(SAKURA_DEEP,x,z))) return spawnZombie(kind,s[0],s[1],w);
      return spawnZombie(kind,x,z,w);
    };
    const z = spawnOffset(type,.4);
    if (Math.random() < pElite) makeElite(z);
    mutSpawned(z);
    // from wave 6, runners sometimes come as a pack from the same spot
    if (type === 'runner' && w >= 6 && this.toSpawn > 2 && Math.random() < Math.min(0.35, 0.1 + (w - 6) * 0.03)) {
      const extra = Math.min(this.toSpawn - 1, this.maxAlive()-this.aliveCount(), w >= 14 ? 3 : 2);
      for (let k = 0; k < extra; k++) { const pack=spawnOffset('runner',1.2);
        pack.flank=k%2?z.side:-z.side; pack.lane=pack.flank*.9; mutSpawned(pack); this.toSpawn--; }
    }
  },
  spawnExtra(type, x, z) { spawnZombie(type, x, z, this.wave); },
  maxAlive() { return Math.min(48, 14 + Math.round(this.wave * 3)); },   // how many may be up at once (objectives' extra spawns respect it too)
  aliveCount() { let n = 0; for (const z of ZOMBIES) if (!z.dead) n++; return n; },
  update(dt) {
    if (this.state === 'playing') {
      if(this.breach){
        stepCore(dt);
        if(this.state!=='playing')return;
      }
      const maxAlive = this.maxAlive();
      if (this.toSpawn > 0) { this.spawnT -= dt; if (this.spawnT <= 0 && this.aliveCount() < maxAlive) { this.spawnOne(); this.toSpawn--; this.spawnT = frontPace(this,PLAYER)*Math.max(0.3, 1.4 - this.wave * 0.09) * rand(0.6, 1.3) * ((mutDef() || {}).spawnK || 1); } }
      if (this.bossPending > 0) { this.bossPending -= dt; if (this.bossPending <= 0) this.spawnBoss(); }
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; hudScore(); } }
      if (!this.breach && !MUT.pops.length && this.wave > 0 && this.toSpawn === 0 && this.bossPending <= 0 && this.aliveCount() === 0 && !objNestAlive()) {
        this.clearT += dt;
        if (this.clearT > 0.4 && !this.clearedShown) {
          const M = mutDef(); this.clearedShown = true; const bonus = Math.round((20 + this.wave * 6) * (M ? M.bonus : 1)); this.scrap += bonus; this.score += bonus * 12;
          this.showBanner('WAVE CLEARED', M ? `+${bonus} SCRAP · ${M.name} BONUS · ARMORY TERMINALS ONLINE` : `+${bonus} SCRAP · ARMORY TERMINALS ONLINE`, '#29e7ff'); AUD.cleared(); AUD.intensity = 0.35; hudScore();
          this.intermission = true; this.interT = INTERMISSION;   // the Armory only opens at a terminal (E), never on its own
        }
      }
    }
    // INTERMISSION seconds between waves; the clock keeps running while you shop, and the next wave kicks you out of the armory
    if (this.intermission && (this.state === 'playing' || this.state === 'shop')) { const t0 = this.interT; this.interT -= dt; if (this.state === 'playing' && Math.ceil(t0) !== Math.ceil(this.interT) && this.interT > 0 && this.interT <= 5) AUD.tick(); if (this.interT <= 0) { this.intermission = false; this.clearedShown = false; if (this.state === 'shop') this.closeShop(); else this.startWave(); } }
    if (this.state === 'shop') armoryTick();
    if (this.bannerT > 0) this.bannerT -= dt;
    this.hm.t = Math.max(0, this.hm.t - dt);
    for (let i = this.toasts.length - 1; i >= 0; i--) { this.toasts[i].t -= dt; if (this.toasts[i].t <= 0) this.toasts.splice(i, 1); }
  },
  spawnBoss() {
    this.bossCount++;
    // A point aimed across the lake can be deep inside blocked water.
    // Use the local spawn ring when the projected position is unreachable.
    camBasis(); let [x, z] = navNearestPoint(PLAYER.x + _cf[0] * 18, PLAYER.z + _cf[2] * 18);
    if (Math.hypot(x - PLAYER.x, z - PLAYER.z) < 8 || (PLAYER.z>210 && navDistAt(x,z)>45)) [x, z] = navSpawnPoint(10, 24);
    this.boss = spawnZombie('boss', x, z, this.wave);
    this.showBanner('THE WARDEN', 'AIM FOR THE GLOWING CORE', '#ff3df0');
    document.getElementById('bossbar').hidden = false;
  },
  onKill(z, part, arrowType) {
    if (this.state !== 'playing') return;   // fires, tanks and bursting bodies can still drop them after you're overrun
    const head = part === 'head';
    this.lastKillAt=this.playT;
    this.combo++; this.comboT = 3.5;
    const mult = 1 + Math.min(8, Math.floor(this.combo / 3)) * 0.25;
    const pts = Math.round(z.T.score * (z.elite ? 2 : 1) * (head ? 1.5 : 1) * mult);
    const scrap = z.T.scrap * (z.elite ? 2 : 1) + (head ? 2 : 0);   // scrap per kill: see ZTYPES in zombies.js
    this.score += pts; this.scrap += scrap; this.kills++; if (head) this.headshots++;
    AUD.kill(); objOnKill(z); mutOnKill(z);
    // Move kill confirmations up to the scrap readout, leaving room
    // for the damage amount and a second pursuer at the point of aim.
    if(head)this.toast(`HEADSHOT  +${pts}`,'#ffd23a',true);
    else if(z.elite)this.toast(`ELITE DOWN  +${pts}`,'#f4f0ff',true);
    else if(z.type==='brute')this.toast(`BRUTE DOWN  +${pts}`,'#ff8ca4',true);
    else floatText(z.x,z.y+2.1,z.z,`+${pts}`,'#29e7ff',1,1.2);
    // drops
    const r = Math.random();
    if (z.type === 'boss') {
      armCore(z,pts);
      this.boss=null;
      document.getElementById('bossbar').hidden=true;
    }
    else if (z.type === 'brute' ? r < 0.75 : r < 0.16) dropPickup(z.x, z.z, undefined, false, z.y);
    else if (PLAYER.ammo[0] < PLAYER.quiverMax * 0.3 && Math.random() < 0.3) dropPickup(z.x, z.z, 'ammo', true, z.y);   // running dry: the dead give back arrows
    hudScore();
  },
  hitMarker(head, kill) { this.hm.t = 0.18; this.hm.head = !!head; this.hm.kill = !!kill; },
  toast(text, color, score=false) { this.toasts.unshift({ text, color, score, t: 1.6 }); if (this.toasts.length > 4) this.toasts.pop(); },
  showBanner(title, sub, color) { this.banner = { title, sub, color }; this.bannerT = 3; },
  openShop() {
    if (this.state !== 'playing') return;
    this.state = 'shop'; AUD.drawStop(); INPUT.mouseDown = false; INPUT.keys = {}; syncReadout(); HOOK.aiming = false; HOOK.aim = null; BOW.state = 'ready'; BOW.draw = 0; BOW.quick=null; BOW.hold=0;
    if (BOW.nextType >= 0) { BOW.type = BOW.nextType; BOW.nextType = -1; } BOW.carryOld = false;   // finish a half-done arrow swap
    if (document.exitPointerLock) document.exitPointerLock(); setScreen('shop'); armoryOpen(); AUD.armory();
  },
  closeShop() { if (this.state !== 'shop') return; setScreen(null); this.state = 'playing'; requestLock(); if (!this.intermission) this.startWave(); },   // Esc keeps the countdown running
  startNow() { this.intermission = false; this.interT = 0; this.closeShop(); },
  pause() { if (this.state !== 'playing') return; this.state = 'paused'; AUD.drawStop(); INPUT.mouseDown = false; BOW.redrawing=false; BOW.hold=0; if (BOW.state === 'drawing') BOW.state = 'letdown'; setScreen('pause'); if (document.exitPointerLock && INPUT.locked) document.exitPointerLock(); },
  // best score and wave: on death, and whenever a run is left (quit, graphics reset, closing the tab)
  saveBest() {
    if (this.score > this.best) { this.best = this.score; saveLS('nq_best', this.best); }
    if (this.wave > this.bestWave) { this.bestWave = this.wave; saveLS('nq_bestwave', this.bestWave); }
  },
  resume() { if (this.state !== 'paused') return; this.state = 'playing'; setScreen(null); requestLock(); },
  gameOver() {
    this.breach=null;
    this.state = 'over'; PLAYER.dead = true; AUD.drawStop(); AUD.gameOver(); AUD.intensity = 0.2; INPUT.mouseDown = false;
    const newBest = this.score > this.best; this.saveBest();
    const cause=PLAYER.lastHit;
    setTimeout(() => {
      if(this.state!=='over'||cause!==PLAYER.lastHit)return;
      const clue=defeatClue(cause?.cause);
      $('goCause').hidden=!cause;
      $('goSource').textContent=cause?cause.cause.toUpperCase()+'   /   '+cause.damage+' DAMAGE':'';
      $('goCounter').textContent=clue;
      if (document.exitPointerLock) document.exitPointerLock();
      document.getElementById('goStats').innerHTML = [['Wave reached', this.wave], ['Score', this.score.toLocaleString()], ['Kills', this.kills], ['Headshots', this.headshots], ['Accuracy', this.shots ? Math.round(this.onTarget / this.shots * 100) + '%' : '—'], ['Best', this.best.toLocaleString()]]
        .map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
      document.getElementById('goBest').hidden = !newBest;
      setScreen('over');
    }, 1600);
  },
};

/* ---------------- HUD (DOM) ---------------- */
const $ = (id) => document.getElementById(id);
function rgbHex(c) { return '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join(''); }
function hudScore() { $('score').textContent = GAME.score.toLocaleString(); $('scrap').textContent = GAME.scrap.toLocaleString(); const m = 1 + Math.min(8, Math.floor(GAME.combo / 3)) * 0.25; $('combo').textContent = GAME.combo >= 3 ? `×${m.toFixed(2)} COMBO` : ''; }
function hudWave() { $('waveNum').textContent = Math.max(1,GAME.wave); } // show the upcoming first wave during its countdown
// bottom-right quiver: standard arrows (` key) and the three loadout slots (1–3); rebuilt only when the loadout changes
let _qSig = '';
function updateQuiverHUD() {
  const el = $('quiver'), sig = LOADOUT.equipped.join(',');
  if (sig !== _qSig || !el.children.length) {
    _qSig = sig;
    if (!$('hpGlyph').firstChild) {
      $('hpGlyph').innerHTML = aqIcon(AQ_SIGNS.health, 22, 2.4);
      $('scrapGlyph').innerHTML = aqIcon(AQ_SIGNS.scrap, 16);
    }
    const row = (id, key, A, empty) => {
      const item = key === '`' ? null : aqItem(LOADOUT.equipped[key - 1]);
      const glyph = empty ? AQ_SIGNS.empty : item ? item.icon : AQ_SIGNS.arrows;
      return `<div class="slot${empty ? ' none' : ''}" id="${id}" style="--c:${A ? rgbHex(A.color) : '#a8bdd6'}"><span class="k">${key}</span>${aqIcon(glyph, empty ? 14 : 19)}<span class="nm">${A ? A.name : 'Empty slot'}</span><span class="ct"></span></div>`;
    };
    let h = row('slot0', '`', ARROWS[0]);
    for (let n = 0; n < SLOT_COUNT; n++) { const t = slotType(n); h += t >= 0 ? row('slot' + t, n + 1, ARROWS[t]) : row('slote' + n, n + 1, null, true); }
    el.innerHTML = h;
  }
  const cur = BOW.nextType >= 0 ? BOW.nextType : BOW.type;
  for (const t of availTypes()) { const d = $('slot' + t); if (!d) continue; d.classList.toggle('sel', cur === t); d.classList.toggle('empty', PLAYER.ammo[t] <= 0); d.querySelector('.ct').textContent = t === 0 ? `${PLAYER.ammo[0]} / ${PLAYER.quiverMax}` : PLAYER.ammo[t]; }
}
function flashQuiver(i) { const d = $('slot' + i); if (!d) return; d.classList.remove('deny'); void d.offsetWidth; d.classList.add('deny'); }
let _lastSel = -1;
// per-frame HUD: write to the DOM only when a value actually changes (each write can cost a style recalc)
const _hudC = new Map();
function hudSet(id, prop, v) { const k = id + prop, c = _hudC.get(k); if (c === v) return; _hudC.set(k, v); const el = $(id); if (prop === 't') el.textContent = v; else el.style.transform = v; }
function hudCls(id, cls, on) { const k = id + '.' + cls, c = _hudC.get(k); if (c === on) return; _hudC.set(k, on); $(id).classList.toggle(cls, on); }
function hudFrame() {
  const hpK = PLAYER.hp / PLAYER.maxHp;
  hudSet('hpFill', 's', `scaleX(${clamp(hpK, 0, 1)})`); hudSet('hpText', 't', String(Math.ceil(PLAYER.hp))); hudSet('hpMax', 't', '/ ' + PLAYER.maxHp);
  hudCls('hp', 'low', hpK < 0.3);
  let alive = 0; for (const z of ZOMBIES) if (!z.dead) alive++;
  if (GAME.intermission) { const t = Math.max(0, Math.ceil(GAME.interT)); hudSet('remain', 't', `${GAME.wave ? 'NEXT WAVE' : 'STARTS'} IN ${t}s · N TO START NOW`); hudCls('remain', 'soon', t <= 5); hudCls('remain', 'count', true); }
  else if(GAME.breach&&!alive&&!GAME.toSpawn){
    hudSet('remain','t','CORE UNSTABLE');hudCls('remain','soon',true);hudCls('remain','count',true);
  }
  else { hudSet('remain', 't', GAME.wave ? `${alive + GAME.toSpawn} INFECTED` : ''); hudCls('remain', 'soon', false); hudCls('remain', 'count', false); }
  hudCls('hp', 'regen', !!PLAYER.regen);
  hudSet('stFill', 's', `scaleX(${clamp(PLAYER.stam / PLAYER.stamMax, 0, 1).toFixed(3)})`); hudCls('stam', 'winded', PLAYER.winded); hudCls('stam', 'full', PLAYER.stam >= PLAYER.stamMax);
  const sel = BOW.nextType >= 0 ? BOW.nextType : BOW.type; if (sel !== _lastSel) { _lastSel = sel; updateQuiverHUD(); }
  if (GAME.boss) hudSet('bossFill', 's', `scaleX(${clamp(GAME.boss.hp / GAME.boss.maxHp, 0, 1)})`);
}
// Frames the browser actually delivered, averaged over half a second so the number can be read. The counter only runs
// while the HUD is up: a gap (menu, hidden tab, preset change) starts a new window instead of showing as a slow frame.
const FPS = { t0: 0, last: 0, n: 0 };
function fpsFrame(now) {
  if (now - FPS.last > 1) { FPS.t0 = now; FPS.n = 0; }
  else FPS.n++;
  FPS.last = now;
  const span = now - FPS.t0;
  if (span < .5) return;
  const v = Math.round(FPS.n / span);
  hudSet('fps', 't', v + ' FPS'); hudCls('fps', 'low', v < 30); hudCls('fps', 'fair', v >= 30 && v < 50);
  FPS.t0 = now; FPS.n = 0;
}
function setScreen(name) {
  if($('details').open)$('details').close();
  if (name === null && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  for (const s of ['title', 'pause', 'shop', 'over']) $('scr-' + s).hidden = s !== name;
  $('hud').hidden = !(name === null && GAME.state !== 'title');
  document.body.classList.toggle('ingame', name === null && GAME.state === 'playing');
}

/* ---------------- HUD (canvas) ---------------- */
const hud = $('hud2d'), hx = hud.getContext('2d');
const _vp = M4.create(), _clip = [0, 0, 0, 0];
function toScreen(x, y, z, W, H, distort=true) {
  const m = _vp; const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw <= 0.1) return null;
  const s=distort?lensProject(cx/cw,cy/cw):1;
  return [(cx / cw * s + 1) * W * .5, (1 - cy / cw * s) * H * .5, cw];
}
// Apply the pixel budget to window area, not desktop scale. A 1536 × 864
// window on a 250% display needs 3840 × 2160 pixels, even at 1:1 resolution.
function sceneDensityLimit(w,h){
  return Math.min(Math.sqrt((3840*2160)/Math.max(1,w*h)),8192/Math.max(1,w,h));
}
// Put the tension indicator below the flight line. A full circle can cover
// the brim of a helmet and the next target at the same time.
function tensionSight(cx,cy,col,full,minimal){
  const b=BOW, draw=b.state==='drawing'?b.draw:0, d=easeOut(draw);
  const gap=lerp(full?17:12,full?6:5,d), len=full?6:4;
  hx.save();
  hx.shadowBlur=0;
  if(!minimal){
    hx.beginPath();
    for(const side of [-1,1]){
      hx.moveTo(cx+side*gap,cy);hx.lineTo(cx+side*(gap+len),cy);
    }
    hx.moveTo(cx,cy+gap);hx.lineTo(cx,cy+gap+len);
    hx.strokeStyle='#020a11bb';hx.lineWidth=3.36;hx.stroke();
    hx.strokeStyle=col;hx.lineWidth=full?1.8:1.38;hx.stroke();
  }
  hx.beginPath();hx.arc(cx,cy,minimal?1.76:1.43,0,TAU);
  hx.strokeStyle='#01090dc7';hx.lineWidth=1.95;hx.stroke();
  hx.fillStyle='#fff';hx.fill();
  const r=full?37:minimal?20:29;
  if(draw>0){
    const span=minimal?.665:.992,mid=Math.PI*.5;
    const angle=k=>mid+span*(1-2*k);
    const arc=(k,width,ink)=>{
      hx.beginPath();hx.arc(cx,cy,r,angle(0),angle(k),true);
      hx.lineWidth=width;hx.strokeStyle=ink;hx.stroke();
    };
    const notch=(k,h,ink)=>{
      const a=angle(k),x=Math.cos(a),y=Math.sin(a);
      hx.beginPath();hx.moveTo(cx+x*(r-h),cy+y*(r-h));hx.lineTo(cx+x*(r+h),cy+y*(r+h));
      hx.strokeStyle=ink;hx.lineWidth=1.46;hx.stroke();
    };
    const fatigued=b.hold>2.2, tone=fatigued?'#ffc78d':col;
    const width=full?2.42:1.83;
    hx.globalAlpha=draw<1?1:lerp(1,full?.83:.61,smooth(clamp((b.hold-.126)*4,0,1)));
    arc(1,width+2,'#00080db5');arc(1,width,'#eeeefa46');
    arc(draw,width,tone);
    if(draw<1)notch(.2,2.65,draw<.2?'#fffa':'#e8fcff');
    if(draw===1&&!minimal){
      const height=2.45+2.45*(1-clamp(b.hold/.22,0,1));
      notch(0,height,tone);notch(1,height,tone);
    }
    if(inQuickWindow(b)&&upLv('quick'))arc(1-b.hold*4,width+.4,'#ffb752');
    if(full||fatigued&&!minimal){
      const message=draw<1?'':fatigued?'STEADY…':'FULL DRAW';
      if(message){
        hx.font='700 11px "Quiver Cn", sans-serif';hx.fillStyle=tone;
        hx.shadowBlur=3;hx.shadowColor='#020609';hx.globalAlpha=.94;
        hx.fillText(message,cx,cy+r+13);
      }
    }
  }
  if(b.quick?.rate>1&&!minimal){
    hx.fillStyle='#ffc175';hx.font='700 11px "Quiver Cn", sans-serif';
    hx.fillText('QUICK NOCK',cx,cy+r+13);
  }
  hx.restore();
}
function drawHUD2D(time) {
  const W = hud.clientWidth, H = hud.clientHeight;
  // Match high-density desktops up through 4K without reducing the HUD
  // resolution on larger monitors already using 1× or 2× scaling.
  const dpr=Math.min(devicePixelRatio||1,Math.max(2,sceneDensityLimit(W,H)),8192/Math.max(1,W,H));
  if (hud.width !== Math.round(W * dpr) || hud.height !== Math.round(H * dpr)) { hud.width = Math.round(W * dpr); hud.height = Math.round(H * dpr); }
  hx.setTransform(dpr, 0, 0, dpr, 0, 0); hx.clearRect(0, 0, W, H);
  if (GAME.state === 'title' || !HUDVIS.on) return;
  const cx = W / 2, cy = H / 2;
  const A = ARROWS[BOW.type], col = rgbHex(A.color);
  const mode=readoutMode(), full=mode==='full', minimal=mode==='minimal';
  // hp bars over damaged zombies
  if(!minimal) for (const z of ZOMBIES) {
    if (z.dead || z.hpBarT <= 0 || z.type === 'boss') continue;
    const brace=z.braceEnd>GAME.playT&&z.los;
    const p=toScreen(z.x,z.y+2.15*z.scale,z.z,W,H);
    if(!p)continue;
    const w=clamp(600/p[2],brace?50:18,70), k=clamp(z.hp/z.maxHp,0,1);
    const x=Math.round(p[0]-w*.5),y=Math.round(p[1]);
    hx.globalAlpha=brace?1:Math.min(1,z.hpBarT);
    hx.fillStyle='rgba(8,6,16,0.76)';hx.fillRect(x-1,y-1,w+2,brace?9:5);
    hx.fillStyle=k>.5?'#a6ff3a':k>.25?'#ffb52e':'#ff3040';hx.fillRect(x,y,w*k,3);
    if(brace){
      // The brace runs out. Extra head damage lasts for the rest of its life.
      const remaining=z.braceEnd-GAME.playT;
      const text=z.braceTime-remaining<.84?'HELMET OFF':'HEAD  +35%';
      hx.fillStyle='#ffc570';hx.fillRect(x,y+5,w*remaining/z.braceTime,2);
      hx.font='700 12px "Quiver Cn", sans-serif';
      hx.fillStyle='#071019de';hx.fillRect(x+w*.5-36,y-18,72,17);
      hx.textAlign='center';hx.textBaseline='middle';
      hx.fillStyle='#ffd38e';hx.fillText(text,x+w*.5,y-9);
    }
  }
  hx.globalAlpha = 1;
  let actionHint=false;
  if(!minimal&&GAME.state==='playing'){
    drawAlarmHints(hx,W,H);
    drawSpentHint(hx,W,H);
    actionHint=drawGrabHint(hx,W,H)||dialHint(hx,W,H)||drawGlassHint(hx,W,H);
  }
  drawMarks(W, H);
  // floating numbers
  hx.textAlign = 'center'; hx.textBaseline = 'middle';
  if(!minimal) for (const f of FLOATS) {
    const p = toScreen(f.x, f.y, f.z, W, H); if (!p) continue;
    const a = Math.min(1, f.life / f.max * 2); const s = clamp(26 / Math.sqrt(p[2]), 12, 26) * f.size * (1 + (1 - f.life / f.max) * 0.1);
    hx.font = `700 ${s}px "Quiver Cn", "TeX Gyre Heros Cn", sans-serif`; hx.globalAlpha = a;
    hx.fillStyle = 'rgba(0,0,0,0.6)'; hx.fillText(f.text, p[0] + 1.5, p[1] + 1.5); hx.fillStyle = f.color; hx.fillText(f.text, p[0], p[1]);
  }
  hx.globalAlpha = 1;
  // crosshair
  if (GAME.state === 'playing') {
    // the crosshair rides the aim sway, so what you see is where the arrow goes
    const [cx,cy] = reticlePosition(W,H);
    tensionSight(cx,cy,col,full,minimal);
    // hit marker
    if (GAME.hm.t > 0) { const k = GAME.hm.t / 0.18, r0 = 8 + (1 - k) * 4, r1 = r0 + 7; hx.strokeStyle = GAME.hm.kill ? '#ff3040' : GAME.hm.head ? '#ffd23a' : '#ffffff'; hx.lineWidth = GAME.hm.kill ? 3 : 2; hx.globalAlpha = k;
      hx.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { hx.moveTo(cx + sx * r0, cy + sy * r0); hx.lineTo(cx + sx * r1, cy + sy * r1); } hx.stroke(); hx.globalAlpha = 1; }
    if(!minimal)warnOffscreen(hx,cx,cy,W,H);
    // damage direction arcs
    for (const h of PLAYER.hurtDirs) {
      const rel = h.ang - Math.atan2(-Math.sin(PLAYER.yaw), -Math.cos(PLAYER.yaw)), a = -rel - Math.PI / 2;
      const r = clamp(H * .15, 70, 130);
      hx.save(); hx.translate(cx,cy); hx.rotate(a); hx.globalAlpha = clamp(h.t,0,1);
      hx.strokeStyle = '#480b21'; hx.lineWidth = 7; hx.beginPath(); hx.arc(0,0,r,-.32,.32); hx.stroke();
      hx.strokeStyle = '#ff546b'; hx.lineWidth = 3; hx.stroke();
      hx.fillStyle = '#ffd0d5'; hx.beginPath(); hx.moveTo(r+9,0); hx.lineTo(r-3,7); hx.lineTo(r-3,-7); hx.fill();
      hx.restore();
    }
    drawHookHUD(hx, W / 2, H / 2, W, H);
    // toasts
    hx.font = '600 13px "IBM Plex Mono", monospace';
    let points=0,hints=0;
    GAME.toasts.forEach(t=>{
      if(minimal&&t.score)return;
      const side=t.score&&W>=650;
      const i=side?points++:hints++;
      const w=Math.min(side?W*.285:W*.78,hx.measureText(t.text).width+22);
      const x=side?W-24-w/2:cx;
      const top=side?(full||W<=800?94:66):H/2+Math.max(actionHint?101:84,Math.min(H*.18,H/2-171));
      const y=top+i*25+Math.max(0,t.t-1.45)*30;
      hx.globalAlpha=Math.min(1,t.t*3)*(1-i*.12);
      hx.fillStyle='#071220d9';hx.fillRect(x-w/2,y-11,w,22);
      hx.fillStyle=t.color;hx.fillRect(x+(side?w/2-2:-w/2),y-11,2,22);
      hx.fillText(t.text,x,y,w-14);
    });
    hx.globalAlpha = 1;
  }
  if(!minimal)drawMinimap(hx,W,H,time,!full);
  drawObjective(hx, W, H); drawFieldObjectiveHUD(hx, W, H);
  // banners
  const banner=GAME.breach||GAME.banner;
  if (banner&&(GAME.bannerT>0||GAME.breach)) {
    const t = 3 - GAME.bannerT; const a = GAME.breach?1:Math.min(1, t * 4, GAME.bannerT * 2);
    const h=full?clamp(H*.055,25,62):clamp(H*.035,20,45);
    const y=full?Math.max(137,H*.265):Math.max(GAME.boss?119:85,H*.164);
    hx.save(); hx.globalAlpha = a; hx.textAlign = 'center'; hx.textBaseline = 'middle';
    hx.font = `700 ${Math.round(h)}px "Chakra Petch", sans-serif`;
    const edge = Math.min(W*.29,hx.measureText(banner.title).width/2)+14;
    hx.fillStyle = banner.color;
    for (const side of [-1,1]) hx.fillRect(cx+side*edge,y-1,side*h*.84*a,2);
    hx.shadowColor = '#030b13'; hx.shadowBlur = 6; hx.lineWidth = 3; hx.strokeStyle = '#071321de';
    hx.strokeText(banner.title,cx,y,W*.58); hx.fillText(banner.title,cx,y,W*.58);
    if (banner.sub) {
      hx.font = `600 ${Math.max(12,Math.round(h*.31))}px "IBM Plex Mono", monospace`;
      const width = Math.min(W*.67,hx.measureText(banner.sub).width+22), sy = y+h*.63+10;
      hx.shadowBlur = 0; hx.fillStyle = '#081321d6'; hx.fillRect(cx-width/2,sy-h*.17-5,width,h*.34+10);
      hx.fillStyle = '#e9f6ff'; hx.fillText(banner.sub,cx,sy,width-14);
      if(GAME.breach){
        hx.fillStyle=banner.color;
        hx.fillRect(cx-width/2,sy+h*.17+5,width*(1-GAME.breach.t/BREACH_TIME),2);
      }
    }
    hx.restore();
  }
}
// Tracer brackets stay on the tagged torso through cover. Always draw each lock,
// then place labels nearest-first so a crowd does not turn into stacked text.
function drawMarks(W,H) {
  let tags;
  for (const z of ZOMBIES) {
    if (z.dead || !(z.markT>0)) continue;
    const p=toScreen(z.x,z.y+1.25*z.scale*(z.crawl ? .35 : 1),z.z,W,H);
    if (!p || p[0]<-24 || p[0]>W+24 || p[1]<-24 || p[1]>H+24) continue;
    (tags ||= []).push({z,p});
  }
  if (!tags) return;
  tags.sort((a,b)=>Number(!!b.z.alpha)-Number(!!a.z.alpha) || a.p[2]-b.p[2]);
  const labels=[], level=upLv('tracer'), tone=rgbHex(ARROWS[AT.TRACER].color);
  hx.save(); hx.font='600 10px "IBM Plex Mono", monospace'; hx.textAlign='center'; hx.textBaseline='middle';
  for (const {z,p:[x,y,d]} of tags) {
    const r=clamp(158/d,6,20)*(z.alpha ? 1.19 : 1), fade=Math.min(1,z.markT/.56);
    const c=z.alpha ? OBJ_COL.bounty : tone, sweep=(GAME.time*1.44+z.seed*.1)%1;
    hx.beginPath();
    for (const i of [-1,1]) for (const j of [-1,1]) {
      hx.moveTo(x+i*r*.44,y+j*r); hx.lineTo(x+i*r*.78,y+j*r); hx.lineTo(x+i*r*.78,y+j*r*.56);
    }
    hx.globalAlpha=fade; hx.lineWidth=3.5; hx.strokeStyle='#05131dca'; hx.stroke();
    hx.lineWidth=1.45; hx.strokeStyle=c; hx.stroke(); hx.fillStyle=c;
    hx.globalAlpha=fade*Math.sin(Math.PI*sweep)*.76;
    hx.fillRect(x-r*.68,y+(sweep*2-1)*r,r*1.36,1.4);
    if (labels.length>=6 || (!z.alpha && d<4)) continue;
    const text=(z.alpha || (level>=2 || d<16 ? z.type.toUpperCase() : ''))+' '+Math.round(d)+'m';
    const w=hx.measureText(text).width+9, ty=y-r-11;
    if (!z.alpha && labels.some(b=>Math.abs(b.y-ty)<17 && Math.abs(b.x-x)<(b.w+w)*.5+4)) continue;
    labels.push({x,y:ty,w}); hx.globalAlpha=fade; hx.fillStyle='#05131ed8';
    hx.fillRect(x-w*.5,ty-7,w,14); hx.fillStyle=c; hx.fillText(text.trim(),x,ty);
    if (level>=3 && !z.alpha) hx.fillRect(x-w*.5,ty+7,w*clamp(z.markT/UPG.tracer[3],0,1),1);
  }
  hx.restore();
}
const HUDVIS = { on: true };
const DBG = {};

/* ---------------- logo ---------------- */
function drawLogo(cv, text = 'NEON QUIVER', color = '#ff2e88', sub = true, left = false) {
  const dpr = Math.min(2, devicePixelRatio || 1); const W = cv.clientWidth || 600, H = cv.clientHeight || 160;
  cv.width = W * dpr; cv.height = H * dpr; const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const words = text.split(' ');
  if (words.length === 2 && sub) {
    const h = Math.min(H * 0.4, (W - 40) / (segWidth(words[1], 1) + 0.1));
    const ax = left ? h * 0.25 : W / 2, al = left ? 'left' : 'center';
    segText(x, words[0], ax + (left ? h * 0.12 : 0), H * 0.26, h * 0.5, { color: '#29e7ff', align: al, glow: 1, core: '#effdff', track: 0.6 });
    segText(x, words[1], ax, H * 0.66, h, { color, align: al, glow: 1.1 });
  } else {
    const h = Math.min(H * 0.6, W / (text.length * 0.5 * 1.42 + 1));
    segText(x, text, W / 2, H / 2, h, { color, align: 'center', glow: .47 });
  }
}

/* ---------------- main update ---------------- */
function updatePlayer(dt) {
  const P = PLAYER,fromX=P.x,fromZ=P.z;
  // look
  const drawSlow = BOW.state === 'drawing' && BOW.draw >= 1 ? 0.7 : 1;
  const sens = 0.0022 * SETTINGS.sens * drawSlow;
  P.yaw -= INPUT.dx * sens; P.pitch = clamp(P.pitch - INPUT.dy * sens, -1.45, 1.45);
  const turnX=INPUT.dx*sens, turnY=INPUT.dy*sens;
  BOW.lagX = clamp(BOW.lagX + INPUT.dx * 0.00005, -0.03, 0.03); BOW.lagY = clamp(BOW.lagY - INPUT.dy * 0.00005, -0.03, 0.03);
  BOW.lagX *= Math.max(0, 1 - dt * 8); BOW.lagY *= Math.max(0, 1 - dt * 8);
  INPUT.dx = 0; INPUT.dy = 0;
  // move
  const K = INPUT.keys;
  let fx = 0, fz = 0;
  if (K.KeyW || K.ArrowUp) fz -= 1; if (K.KeyS || K.ArrowDown) fz += 1; if (K.KeyA || K.ArrowLeft) fx -= 1; if (K.KeyD || K.ArrowRight) fx += 1;
  const l = Math.hypot(fx, fz); if (l > 0) { fx /= l; fz /= l; }
  const drawing = BOW.state === 'drawing';
  // crouch (hold C): lower and slower, and with Steady Aim Lv 4 the bow stops swaying
  if (P.floorD && (P.floorT += dt) >= P.floorD) P.floorD = P.floorT = 0;
  if (P.thrown && HOOK.state !== 'idle') P.thrown = null;   // the rope caught the fall
  const floor = floorAmount(P), downed = floorHeld(P);
  P.crouch = lerp(P.crouch, K.KeyC && P.grounded && HOOK.state === 'idle' ? 1 : 0, Math.min(1, dt * 10));
  P.eyeH = Math.max(0.5, EYE - CROUCH_DROP * P.crouch - FLOOR.drop * floor);
  // sprint stamina: drains while sprinting, refills after a short breather; run it dry and you're winded until 30%
  if (P.winded && P.stam >= P.stamMax * 0.3) P.winded = false;
  const sprint = (K.ShiftLeft || K.ShiftRight) && fz < 0 && !drawing && P.crouch < 0.3 && !downed && !P.winded && P.stam > 0;
  if (sprint && l > 0) { P.stam -= dt; P.stamT = 0; if (P.stam <= 0) { P.stam = 0; P.winded = true; } }
  else { P.stamT += dt; if (P.stamT > 0.8) P.stam = Math.min(P.stamMax, P.stam + dt * P.stamMax / 4); }
  const water = P.y < 0.05 ? waterAt(P.x, P.z) : 0; P.wading = water > 0;   // knee-deep in the koi pond, or the Metro's flooded track beds
  P.sink = lerp(P.sink || 0, P.wading ? 0.26 : 0, Math.min(1, dt * 6));
  const spd = 5.4 * P.speedMult * (sprint ? 1.55 : 1) * (drawing ? 0.55 : 1) * (1 - 0.5 * P.crouch) * (water === 1 ? 0.62 : water === 2 ? 0.7 : 1);
  const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);
  const wx = (fx * cy + fz * sy) * spd, wz = (-fx * sy + fz * cy) * spd;
  const prevY = P.y;
  const hooked = updateHook(dt);   // while reeling in, the grapple owns the movement
  if (!hooked) {
    const acc = P.grounded ? 12 : P.fling ? 0.8 : 3;   // flung off the hook: keep the momentum
    const grip=zGrip(P)*lerp(1,FLOOR.crawl,floor);
    P.vx = lerp(P.vx, wx*grip, Math.min(1, acc * dt)); P.vz = lerp(P.vz, wz*grip, Math.min(1, acc * dt));
    P.x += (P.vx + P.kx) * dt; P.z += (P.vz + P.kz) * dt;
    if (K.Space && P.grounded && P.crouch < 0.3 && !downed) { P.vy = 6.6; P.grounded = false; }
    P.vy -= 20 * dt; P.y += P.vy * dt;
  }
  // Resolve vertical contact first. A jump beneath a mezzanine must not
  // resolve as penetration of the slab's nearest horizontal edge.
  if (P.y > prevY) {
    const [boxes] = worldCandidates(P.x-.42,P.x+.42,P.z-.42,P.z+.42);
    for(const b of boxes) {
      if(b.y0<=prevY+2.2 || b.y0>P.y+2.2 || P.x+.42<=b.x0 || P.x-.42>=b.x1 ||
         P.z+.42<=b.z0 || P.z-.42>=b.z1) continue;
      P.y = Math.max(prevY,b.y0-2.201); P.vy = 0;
      if (hooked) hookRelease();
    }
  }
  if (!P.grounded) P.peakY = Math.max(P.peakY ?? P.y, P.y);
  // land on whatever is under your feet: benches, planters, barriers, the fountain rim
  const gy = groundAt(P.x, P.z, P.y, 0.26);
  if (!hooked && P.y <= gy && P.vy <= 0) {
    if (!P.grounded) { if (P.vy < -3) {
        if(SETTINGS.camera==='body')FIELD_CAM.step=clamp(-P.vy*.28,0,2.85);
        AUD.land(Math.min(1.5, -P.vy / 6));
      } hookLanded((P.peakY ?? gy) - gy); P.fling = false; if (P.thrown) throwLanded(P); }
    P.y = gy; P.vy = 0; P.grounded = true; P.peakY = gy;
  }
  else if (P.y > gy + 0.03) P.grounded = false;
  // A long frame can step past the nearest face of a narrow corner.
  // Slide along the solids in increments smaller than the body radius.
  const travel=Math.hypot(P.x-fromX,P.z-fromZ);
  if(!hooked&&P.grounded&&travel>.149){
    const n=Math.min(8,Math.ceil(travel/.148));
    const sx=(P.x-fromX)/n,sz=(P.z-fromZ)/n;
    P.x=fromX;P.z=fromZ;
    for(let j=0;j<n;j++){
      P.x+=sx;P.z+=sz;
      pushOutCircle(P,.42);
    }
  }else pushOutCircle(P, 0.42);
  if(hooked)settleHook(P,dt);
  P.x = clamp(P.x, WORLD_BOUNDS.x0, WORLD_BOUNDS.x1); P.z = clamp(P.z, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1);
  if (P.x > 226.5) clampPortEdge(P);
  if (P.z < -140) P.x = clamp(P.x, -59.5, 59.5);
  if (P.z >= 226) P.x = clamp(P.x, -60, 60);    // lake and return trail
  else if (P.z > 165.5) P.x = clamp(P.x, -31, 31);   // the grove's treeline
  else if (P.x < -58 && P.z <= 151) P.x = Math.max(P.x, -139.5);
  else if (P.z > 75.5 && !(P.x > 50 && P.z > 110.3 && P.z < 121.7)) {   // the suburbs' woods; east of them, the refinery road and the plant inside its fence
    if (P.x > 104) { P.x = Math.max(P.x, 108.4); P.z = Math.min(P.z, 143.6); } else P.x = clamp(P.x, -59, 59);
  }
  if(P.blockedAt!=null&&P.blockedAt===STEPN.n-1&&P.grounded&&!hooked)pinchStep(P,fromX,fromZ);
  const hs = Math.hypot(P.vx, P.vz);
  // aim sway at draw: grows if you hold a full draw too long; Steady Aim scales it down
  { const dk = BOW.state === 'drawing' ? easeOut(BOW.draw) : 0, hold = BOW.hold > 2.2 ? Math.min(1, (BOW.hold - 2.2) / 2) : 0;
    const amp = upLv('aim') >= 4 && P.crouch > 0.8 ? 0 : (0.0045 + 0.007 * hold) * dk * P.swayK * (1 + Math.min(1, hs / 5) * 0.6), t = GAME.time;
    P.swayX = amp * (Math.sin(t * 1.15) * 0.75 + Math.sin(t * 2.7 + 1.3) * 0.25); P.swayY = amp * (Math.sin(t * 1.6 + 2.1) * 0.6 + Math.sin(t * 0.85 + 0.4) * 0.4); }
  BOW.walkAmt = lerp(BOW.walkAmt, P.grounded ? clamp(hs / 5.4, 0, 1.3) : 0, Math.min(1, dt * 8));
  BOW.sprintAmt = lerp(BOW.sprintAmt, sprint && hs > 3 ? 1 : 0, Math.min(1, dt * 6));
  const ph0 = BOW.walkPhase; BOW.walkPhase += dt*hs*TAU/strideDistance(hs);
  if (P.grounded && hs > 1.5 && Math.floor(ph0 / Math.PI) !== Math.floor(BOW.walkPhase / Math.PI)) { AUD.step(0.5 + BOW.sprintAmt * 0.7); P.stepSide=Math.floor(BOW.walkPhase/Math.PI)%2?1:-1; }   // footsteps
  cameraMotion(dt,turnX,turnY);
  settleKick(dt);
  { const k = Math.exp(-dt * 7); P.kx *= k; P.kz *= k; if (Math.abs(P.kx) + Math.abs(P.kz) < 0.02) P.kx = P.kz = 0; }
  P.roll = lerp(P.roll, -fx * 0.012 + Math.sin(BOW.walkPhase) * 0.014 * BOW.sprintAmt, Math.min(1, dt * 6));
  P.fov = lerp(P.fov, 78 - sightWeight(BOW)*14 + BOW.sprintAmt * 6, Math.min(1, dt * 10));
  P.dmgFlash = Math.max(0, P.dmgFlash - dt * 1.4);
  if (P.gore > 0) P.gore = Math.max(0, P.gore - dt * (0.16 + 0.42 * P.gore));   // fresh blood runs off fast, the last of it dries slowly
  for (let i = P.hurtDirs.length - 1; i >= 0; i--) { P.hurtDirs[i].t -= dt; if (P.hurtDirs[i].t <= 0) P.hurtDirs.splice(i, 1); }
  P.vmIn = Math.min(1, P.vmIn + dt * 2.5);
  // slow regen, on purpose: 6 s after the last hit, 1 HP every 4 s (Slow Regen: down to every 2.5 s)
  P.regen = GAME.state === 'playing' && !P.dead && P.hp < P.maxHp && GAME.playT - P.lastHurt > REGEN.delay;
  if (P.regen) P.hp = Math.min(P.maxHp, P.hp + dt / P.regenInt);
  if (GAME.state === 'playing' && !P.dead) updateRecovery();
  if (P.hp / P.maxHp < 0.3) { P.beat -= dt; if (P.beat <= 0) { P.beat = 0.9; AUD.heartbeat(); } }
}

// the horde's crowd bed and the near-death muffle, every frame. Each zombie within 45 m adds weight (1 - d/45)^2 (the
// Warden has its own sounds); the bed swells with the total past the first one or two, opens up as the nearest closes
// in, and leans to the side the weight is on (right = forward turned a quarter clockwise). Levels move in 1/50 steps,
// so one that hasn't changed isn't re-sent to the audio thread.
function audioFrame() {
  localReturns(AUD);
  infectedTrack();
  const P = PLAYER, rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), q = x => Math.round(x * 50) / 50;
  if (GAME.state === 'playing') AUD.detailAmbience();
  let W = 0, side = 0, near = 0;
  if (GAME.state === 'playing') for (const z of ZOMBIES) {
    if (infectedQuiet(z) || z.type === 'boss') continue;
    const dx = z.x - P.x, dz = z.z - P.z, d = Math.hypot(dx, dz); if (d > 45) continue;
    const w = (1 - d / 45) ** 2; W += w; side += w * (dx * rx + dz * rz) / (d + 1e-3); near = Math.max(near, w);
  }
  AUD.horde(q(1 - Math.exp(-Math.max(0, W - 0.5) / 2.5)), q(Math.sqrt(near)), W > 0 ? q(side / W) : 0);
  AUD.danger(GAME.state === 'over' ? 1 : GAME.state === 'playing' ? q(clamp(1 - P.hp / P.maxHp / 0.3, 0, 1)) : 0);
}
let lastT = performance.now() / 1000, acc = 0;
const camM = M4.create();
function step(dt) {
  GAME.time += dt; STEPN.n++;
  if (GAME.state === 'playing' || GAME.state === 'shop') GAME.playT += dt;   // the run's own clock: stops while paused
  const t = GAME.time;
  const startX=PLAYER.x,startY=PLAYER.y,startZ=PLAYER.z,eye=PLAYER.eyeH;
  AUD.listen(PLAYER.x, PLAYER.y + PLAYER.eyeH, PLAYER.z, PLAYER.yaw); audioFrame();
  if (GAME.state === 'playing') { updatePlayer(dt); updateBow(dt, INPUT); archerStride(dt); stepFromBoot(); }
  else if (GAME.state === 'over') { PLAYER.deathT += dt; }
  else if (GAME.state === 'title') { updateBow(dt, INPUT); }
  if (GAME.state !== 'paused' && GAME.state !== 'shop') {
    sampleShotVolumes(dt);
    updateZombies(dt, t); if (ZRIG.ready) { syncRigs(); for (const z of ZOMBIES) if (z.state !== 'drop' || z.y < 30) {
      // Animation LOD: full rate close up; progressively lower only where distance and fog hide the difference.
      z._pdt = (z._pdt || 0) + dt;
      const zd2 = (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2, phase = STEPN.n + (z.seed * 10 | 0);
      if(z.rig&&z.state==='dying'){
        // Clothing and facial motion finish after the contact springs.
        // Leave the final palette on the GPU until the rig is recycled.
        if(z.settled&&z.dieT>2.16&&(z.sink<.0005||z.sink>.4995)){
          const detail=zd2<18**2?3:zd2<=26**2?2:1;
          if(z.restDetail>=detail&&z.restY===z.y){z._pdt=0;continue}
          z.restDetail=detail;z.restY=z.y;
        }else if(z.dieT>4&&phase%12)continue;
      }
      if(z.rig && zd2>144 && phase%2 && z.state==='walk' &&
        (z.x-PLAYER.x)*Math.sin(PLAYER.yaw)+(z.z-PLAYER.z)*Math.cos(PLAYER.yaw)>3) continue;
      // Keep active strikes, falls and fresh hits on the simulation clock.
      if(z.rig&&z.state==='walk'&&!z.moveName&&!z.vault&&!z.crawl&&z.climbState==='ground'&&
          !(t-z.snapAt<.45)&&((zd2>58**2&&phase%4)||(zd2>(SETTINGS.quality===1?21:31)**2&&phase%2)))continue;
      poseZombieRig(z, z.chill > 0 && z.chillK <= 0 && !z.dead ? 0 : z._pdt, t); z._pdt = 0; } }
    for (const z of ZOMBIES){
      if(z.moveName)zContact(z,PLAYER);
      if(z.spitDelay!=null)releaseSpit(z);
    }
    if(GAME.state==='playing')tickAlarms(dt);
    if(ZPROJ.length)prepareAcid(dt,startX,startY,startZ,eye);
    updateProjectiles(dt); updateArcs(dt); updateZProj(); updateFires(dt); updatePickups(dt); updateDebris(dt);
    updateWindfall(dt);
  }
  if (GAME.state !== 'paused') { updateParticles(dt); updateLights(dt); updateFloats(dt); updateDecals(dt); }
  if (NAV.ready) { NAV.t -= dt; if (NAV.t <= 0 && GAME.state !== 'title') { NAV.t = 0.3; navUpdate(PLAYER.x, PLAYER.z, PLAYER.y); } }
  if (GAME.state !== 'paused' && GAME.state !== 'shop') { updateSupplies(dt); updateAmbient(dt); updateObjectives(dt); updateWeather(dt); blackoutFrame(dt); updateHazards(dt); }
  const dnow = districtAt(PLAYER.x, PLAYER.z); if (dnow !== PLAYER.district) { const first = !PLAYER.district; PLAYER.district = dnow; if (!first && GAME.state === 'playing') GAME.toast(dnow.name, '#bff6ff'); }
  GAME.update(dt);
  SHAKE.amt = Math.max(0, SHAKE.amt - dt * 2.2);
  // fire arrow nocked: flames at tip
  if ((GAME.state === 'playing') && BOW.hasVisibleArrow && BOW.type === 2 && Math.random() < dt * 20) { const p = BOW.tipWorld; emit(p[0], p[1], p[2], rand(-0.2, 0.2), rand(-0.2, 0.2), rand(-0.2, 0.2), 0.2, [2, 0.3, 2], 0.03, 0, 3); }
}

// Auto starts at native density. Spend the first step of headroom on
// reflections, shafts and shadow updates before resampling the main image.
// These are pixel ratios, not area ratios. Keep resolution changes discrete
// so a stable workload doesn't constantly reset temporal history.
const AUTO_RATIOS = [1,1,.92,.84,.76,.68,.59,.5];
const PERF = { scale: 1, pressure: 0, reduced: false };
function resetBudget(q=SETTINGS.quality,res=SETTINGS.res) {
  Object.assign(PERF,{q,res,scale:1,pressure:0,reduced:false,level:0,acc:0,n:0,late:0,calm:0,hold:6,probe:false,slip:0,slow:0,prior:0,plateau:0,
    steady:0,period:0,lastPeriod:0,paced:0,locked:false,floor:0,delay:0});
}
function trackBudget(raw) {
  const p=PERF;
  if(p.q!==SETTINGS.quality||p.res!==SETTINGS.res)resetBudget();
  if(p.res!=='auto'||window.__NQ_CAPTURE||GAME.state!=='playing'||raw<=0||raw>=.5||document.hidden)return;
  // A fixed output cadence from 24 to 54 Hz can look like an overloaded
  // GPU. Vote on the dominant interval so one doubled frame doesn't
  // replace it. A mixed 16.7/33.3 ms cadence should still seek 60 Hz.
  const possible=raw>=.0184&&raw<=.0423;
  if(possible&&!p.steady)p.period=raw;
  if(possible&&Math.abs(raw-p.period)<=.00065)p.steady++;
  else if(p.steady)p.steady--;
  p.acc+=Math.min(raw,.052);p.n++;
  if(raw>.0181)p.late++;
  const mean=p.acc/p.n;
  // If nearly every frame misses 30 fps, react in the first short window.
  const urgent=p.n===20&&p.late>=16&&p.steady<16&&mean>.034;
  if(!urgent&&p.n<60)return;
  // Several isolated misses in consecutive windows can add up to a
  // persistent slowdown. A single bad frame in an otherwise clean run
  // should never cause a resize or look like spare time for an upgrade.
  const busy=p.late&&mean>.01685;
  p.slip=busy?p.slip+Math.min(2,p.late):0;
  // A vote of 56 allows two misses in a 60-frame window. Require
  // matching means and several windows at different internal sizes.
  const even=p.n===60&&p.steady>=56&&Math.abs(mean-p.period)<.00055&&
    (!p.lastPeriod||Math.abs(p.period-p.lastPeriod)<.00065);
  p.steady=0;
  p.paced=even?p.paced+1:0;
  if(p.locked&&!even){
    // If recovering detail causes real misses, keep the last successful
    // step. Retry cautiously. Faster pacing releases the limit immediately.
    if(urgent||mean>p.lastPeriod+.00055){
      p.floor=Math.min(AUTO_RATIOS.length-1,p.level+1);
      p.delay=16;
    }else p.floor=p.delay=0;
    p.locked=false;
  }
  p.lastPeriod=p.n===60?p.period:0;
  p.period=0;
  if(even&&p.paced>=5){
    p.locked=true;
    if(p.delay&&!--p.delay)p.floor=0;
    p.level=Math.max(p.floor,p.level-1);
    p.probe=false;p.calm=0;p.hold=6;p.prior=0;p.slip=0;p.slow=0;p.plateau=0;
  }else if(urgent||(p.late>=4&&mean>.0176)||p.slip>=4){
    p.slip=0;
    // On a CPU-bound turn, an obscured tab or a momentary GPU spike,
    // blindly chasing missed vblanks all the way to 50% only loses detail.
    // Track benefit per step. Below 84%, give weak gains time to settle.
    // A genuine sub-30 FPS load can still use the entire ladder.
    const stalled=p.level>=3 && p.prior>0 && mean>=p.prior*.953;
    p.plateau=stalled?p.plateau+1:0;
    p.slow=mean>.0208?p.slow+1:0;
    const shortfall=mean>.024 || p.slow>=2;
    const floor=p.basePixels>3.9e6?6:p.basePixels>2.6e6?5:4;
    const limit=mean>=.031||urgent?7:shortfall?(p.plateau>=2?floor:6):floor;
    if(p.probe)p.hold=Math.min(30,p.hold*2);
    if(p.level<limit||p.probe||urgent){
      p.prior=mean;
      p.level=Math.min(AUTO_RATIOS.length-1,p.level+(urgent?2:1));
    }
    p.calm=0;p.probe=false;
  }else if(mean<.0173&&!p.late){
    // Spare frames can fund an immediate step up. At a capped refresh rate,
    // probe slowly and back off exponentially if the faster setting fails.
    // Keep counting at native resolution so a later scene change can't
    // be mistaken for an unsuccessful probe.
    if(p.level||p.probe)p.calm++;
    p.plateau=0;p.slow=0;p.prior=0;p.floor=p.delay=0;
    // Restore a heavily undersampled scene promptly after the load leaves.
    const recover=p.level>=4?Math.min(p.hold,2+Math.floor(p.hold/9)):p.hold;
    if(p.level&&(mean<.0125||p.calm>=recover)){
      p.level--;p.probe=true;p.calm=0;
    }else if(p.calm>=3){
      p.probe=false;
      if(!p.level)p.hold=6;
    }
  }else p.calm=0;
  p.pressure=p.level?Math.min(1,.5+.077*p.level):0;
  p.scale=AUTO_RATIOS[p.level]**2;
  p.acc=0;p.n=0;p.late=0;
}
const FRAME_ERR = { n: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  now /= 1000; const raw = now - lastT; let dt = Math.min(0.05, raw); lastT = now;
  if (changingQuality) return;
  trackBudget(raw);
  if (GAME.noLoop) return;
  const c0 = performance.now();
  try {
    if (!GAME.frozen) { step(dt); adsTick(dt); }
    // the Armory is an opaque full-screen board, and a lost GPU context can't draw: skip the 3D frame and the HUD
    // the canvas HUD measures its element before the DOM HUD writes its text, so a changed number never forces a synchronous layout mid-frame
    if (GAME.state !== 'shop' && !GPU.lost) { render(GAME.time); drawHUD2D(GAME.time); if (GAME.state !== 'title') { hudFrame(); fpsFrame(now); } }
    FRAME_ERR.n = 0;
  } catch (e) {
    // one bad frame is survivable; three in a row means the game is wedged: stop and say so instead of freezing silently
    console.error(e); if (++FRAME_ERR.n >= 3) { GAME.noLoop = true; if (window.NQ_FATAL) window.NQ_FATAL(e); }
  }
  profFrame(performance.now() - c0);
}

/* ---------------- render ---------------- */
function setCamera(time) {
  const P = PLAYER;
  let x = P.x, y = P.y + P.eyeH - (P.sink || 0), z = P.z, yaw = P.yaw, pitch = P.pitch, roll = P.roll;
  if (GAME.state === 'title') {
    const a=OPENING, t=SETTINGS.camera==='steady'?0:time-a.start;
    const dolly=.22*Math.sin(t*.154)+.074*Math.sin(t*.33);
    x=a.x+dolly; z=a.z-.153*Math.sin(t*.154); y=a.eye+.038*Math.sin(t*.192);
    yaw=a.yaw+dolly*.164; pitch=a.pitch-.006*Math.sin(t*.192); roll=0;
    // Keep the foreground walker framed on narrow screens.
    yaw-=clamp(1.55-FIELD_CAM.aspect,0,1.23)*.26;
  } else if (GAME.state === 'over') {
    const k = easeOut(Math.min(1, P.deathT / 1.2)); y = lerp(P.y + 1.62, 0.35, k); roll = k * 1.2; pitch = lerp(P.pitch, 0.3, k);
  }
  let bob = 0;
  const steady=SETTINGS.camera==='steady';
  if (GAME.state!=='title' && GAME.state!=='over') {
    if(SETTINGS.camera==='body'){
      const c=FIELD_CAM;
      x+=Math.cos(yaw)*c.left; z-=Math.sin(yaw)*c.left; y+=c.lift;
      pitch+=c.pitch; yaw+=c.yaw; roll+=c.roll;
    }else if(steady)roll*=.16;
    else bob=Math.sin(BOW.walkPhase*2)*.03*BOW.walkAmt*(1+BOW.sprintAmt);
    // The wrench from a blow. The steady camera keeps a fifth of it.
    const kick=steady?.2:1;
    yaw+=CAM_KICK.yaw*kick; pitch+=CAM_KICK.pitch*kick; roll+=CAM_KICK.roll*kick;
    // On the ground the head lies the way the body fell.
    const floor=floorAmount(P);
    if(floor){ roll+=P.floorSide*FLOOR.roll*floor*kick; pitch+=P.floorFace*FLOOR.pitch*floor*kick; }
  }
  const sh = SHAKE.amt * SHAKE.amt * (steady?.012:.06);
  M4.trs(camM, x + (Math.random() - 0.5) * sh, y + bob + (Math.random() - 0.5) * sh, z, pitch + (Math.random() - 0.5) * sh * 0.5, yaw + (Math.random() - 0.5) * sh * 0.5, roll, 1, 1, 1);
  return [x, y, z];
}
function render(time) {
  // resolution: up to native 4K (fixed Ultra supersamples by up to 1.5x), times the Resolution setting: Auto scales the pixel
  // count down when frames run slow and back up when they don't; a fixed percentage scales width and height.
  // Auto scales this screen's own pixel count: scaling the 4K cap instead only ever bit on screens near 4K, so a slow
  // laptop's 1-2 MP window never got a pixel fewer however far PERF.scale fell
  const q = SETTINGS.quality, auto = SETTINGS.res === 'auto';
  const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
  const dpr=devicePixelRatio||1;
  const cap=sceneDensityLimit(cw,ch);
  const native=Math.min(cap,dpr);
  const base=q===1&&auto?Math.min(native,Math.sqrt(921600/(cw*ch))):
    q>=3&&!auto?Math.min(cap,Math.max(dpr,2.25),dpr*1.5):native;
  const pixels=cw*ch*native*native;
  if(auto&&PERF.viewport&&Math.abs(pixels/PERF.viewport-1)>.28)resetBudget();
  PERF.viewport=pixels;PERF.basePixels=cw*ch*base*base;
  const scene=base*(auto?Math.sqrt(PERF.scale):SETTINGS.res/100);
  // Evaluate the lens transform and reconstruct from linear HDR in one
  // sampling step. A browser resize after gamma and grain loses fine detail.
  // Leave supersampling intact. On Performance, the full-size lens is
  // the first thing to give up when over budget on a 1080p screen.
  const capture=window.__NQ_CAPTURE;
  const cheap=auto&&q===1&&(PERF.level>0||native*native*cw*ch>2.36e6);
  const out=capture?window.__NQ_CAPTURE_DPR||1:cheap?scene:native;
  const k=capture?1:scene/out;
  R3.outW=Math.max(1,Math.round(cw*out));
  R3.outH=Math.max(1,Math.round(ch*out));
  R3.inputScale=k;
  const W=Math.max(1,Math.floor(R3.outW*k)),H=Math.max(1,Math.floor(R3.outH*k));
  mpi = 0; WORLD_ITEMS.n = 0; VM_ITEMS.n = 0;
  // The displayed rectangle determines the ray through a pixel. A
  // fractional scene scale can round each axis in a different direction.
  // Let the render targets resize without widening the field of view.
  setOptics(cw,ch);
  const cam = setCamera(time);
  const fov = GAME.state === 'title' ? OPENING.fov : PLAYER.fov;
  // ---- collect draws (rigs of zombies that left the list were released in step's syncRigs)
  drawCityDynamic(time);
  for (const z of ZOMBIES) if(bodyLOD(z,cam))drawZombie(z, time);
  drawDebris(); drawWindfall(cam);
  drawArcs(); drawZProj(); drawSlamWarning(); drawCoreWarning(); drawPickups(time); drawSupplies(time); drawObjectives(time); drawHazards(time); drawHook();
  if (GAME.state === 'playing' || GAME.state === 'paused' || GAME.state === 'shop' || (GAME.state === 'over' && PLAYER.deathT < 0.6) || GAME.showBowInTitle) drawBowViewmodel(camM, time, PLAYER);
  drawProjectiles();
  drawArcher();
  // Measure against physical window pixels, even if Performance or the
  // resolution cap has made the final canvas itself smaller.
  render3(time,W,H,cameraFov(fov),cam,Math.round(cw*dpr),Math.round(ch*dpr));
}
/* ---------------- UI wiring ---------------- */
// quality (Performance / High / Ultra) and resolution (Auto / fixed %) dropdowns, on the title screen and in the pause menu
function syncQualityUI() {
  for (const id of ['quality', 'quality2']) { const s = $(id); if (s) s.value = String(SETTINGS.quality); }
  for (const id of ['res', 'res2']) { const s = $(id); if (s) s.value = String(SETTINGS.res); }
  for (const id of ['backend', 'backend2']) { const e = $(id); if (!e) continue; e.textContent = BACKEND_NAME(); e.title = NQ_BACKEND === 'webgpu' ? '' : 'WebGPU isn\u2019t available here, so the game draws through WebGL2. ' + ((window.NQ_BOOT && window.NQ_BOOT.why) || ''); }
}
function syncMusicBtn() {
  $('musicBtn').setAttribute('aria-pressed',String(SETTINGS.music));
  $('musicState').textContent=SETTINGS.music?'Music on':'Music off';
}
function wireUI() {
  $('playBtn').addEventListener('click', () => { AUD.init(); AUD.setMusic(SETTINGS.music); AUD.click(); ZOMBIES.length = 0; GAME.newGame(); requestLock(); });
  $('resumeBtn').addEventListener('click', () => { AUD.click(); GAME.resume(); });
  $('quitBtn').addEventListener('click', () => { AUD.click(); toTitle(); });
  $('againBtn').addEventListener('click', () => { AUD.click(); ZOMBIES.length = 0; GAME.newGame(); requestLock(); });
  $('menuBtn').addEventListener('click', () => { AUD.click(); toTitle(); });
  armoryWire();
  $('musicBtn').addEventListener('click', () => { AUD.init(); SETTINGS.music = !SETTINGS.music; AUD.setMusic(SETTINGS.music); saveLS('nq_settings', SETTINGS); syncMusicBtn(); });
  for (const [k, b] of VOLS) for (const id of [k, k + '2']) { const s = $(id); s.value = SETTINGS[k];
    s.addEventListener('input', () => { AUD.init(); SETTINGS[k] = +s.value; $(k).value = $(k + '2').value = s.value; AUD.setVolume(b, s.value); saveLS('nq_settings', SETTINGS); });
    if (b === 'sfx' || b === 'master') s.addEventListener('change', () => AUD.thunk()); }   // a sample hit to judge the level by
  for (const key of ['sens','sharpness']) for (const id of [key,key+'2']) {
    const s = $(id); s.value = SETTINGS[key];
    s.addEventListener('input', () => {
      SETTINGS[key] = +s.value;
      $(key).value = $(key+'2').value = s.value;
      saveLS('nq_settings',SETTINGS);
    });
  }
  for (const id of ['look', 'look2']) { const s = $(id); s.innerHTML = THEME_ORDER.map(k => `<option value="${k}">${THEMES[k].name}</option>`).join(''); s.value = initialLook; s.addEventListener('change', () => { SETTINGS.look = s.value; setTheme(s.value); $('look').value = $('look2').value = s.value; saveLS('nq_settings', SETTINGS); }); }
  function difficultyInfo(){
    const rule=encounterRules();
    const message=Math.round(rule.damage*100)+'% damage taken · Brute stagger '+rule.brace.toFixed(2)+' s';
    for(const suffix of ['', '2']){
      $('difficulty'+suffix).value=SETTINGS.difficulty;
      $('damageInfo'+suffix).textContent=message;
    }
  }
  difficultyInfo();
  for(const id of ['difficulty','difficulty2']){
    const picker=$(id);
    picker.addEventListener('change',()=>{
      SETTINGS.difficulty=picker.value;
      difficultyInfo();
      saveLS('nq_settings',SETTINGS);
    });
  }
  for (const id of ['camera','camera2']) {
    const select=$(id); select.value=SETTINGS.camera;
    select.addEventListener('change',()=>{
      SETTINGS.camera=select.value;
      $('camera').value=$('camera2').value=SETTINGS.camera;
      resetCameraRig(); saveLS('nq_settings',SETTINGS);
    });
  }
  $('graphicsChange').addEventListener('cancel', e => e.preventDefault());
  for (const id of ['quality', 'quality2']) $(id).addEventListener('change', e => {
    changeQuality(+e.target.value).catch(err => {
      if (GPU.lost) return;
      console.error(err);
      if ($('details').open) $('details').close();
      window.NQ_FATAL?.(err);
    });
  });
  for (const id of ['res', 'res2']) { const s = $(id); s.addEventListener('change', () => { SETTINGS.res = s.value === 'auto' ? 'auto' : +s.value; resetBudget(); saveLS('nq_settings', SETTINGS); syncQualityUI(); }); }
  syncQualityUI();
  syncMusicBtn();
  wireMenu();
}
function toTitle() {
  GAME.saveBest(); objReset(); GAME.intermission = false; GAME.interT = 0; GAME.toSpawn = 0; GAME.bossPending = 0; GAME.breach=null; HOOK.state = 'idle'; HOOK.aiming = false;
  GAME.state = 'title'; resetAlarms(); resetSteam(); resetGlassBays(); resetWindfall(); resetImpacts(); ZOMBIES.length = 0; DECALS.length = 0; resetImprints(); DEBRIS.length = 0; PROJ.length = 0; ZPROJ.length = 0; PICKUPS.length = 0; FIRES.length = 0; GAME.boss = null; $('bossbar').hidden = true; hazReset();
  stagePlaza();
  setScreen('title'); updateTitleStats(); AUD.intensity = 0.35; AUD.setMusicScreen(true);
}
function updateTitleStats() { $('bestScore').textContent = GAME.best ? GAME.best.toLocaleString() : '—'; $('bestWave').textContent = GAME.bestWave || '—'; }

/* ---------------- GPU check: software-rendering warning ---------------- */
function gpuName() {
  try {
    if (NQ_BACKEND === 'webgpu') { const i = renderer.backend.device.adapterInfo || {}; return [i.vendor, i.architecture, i.description].filter(Boolean).join(' '); }
    const gl = renderer.backend.gl, ext = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch (e) { return ''; }
}
function gpuCheck() {
  const g = gpuName(), q = new URLSearchParams(location.search);
  const soft = /swiftshader|llvmpipe|softpipe|microsoft basic render|software/i.test(g);
  if (soft && !q.has('nowarn') && !window.__NQ_CAPTURE) { $('swWarn').hidden = false; $('swWarnX').addEventListener('click', () => { $('swWarn').hidden = true; }); }
  GPU.name = g; GPU.soft = soft;
}
// renderer.onDeviceLost (engine.js), on either backend: before the game is up that's a fatal error; mid-game, pause and
// explain. A lost device doesn't come back by itself, so the way on is a reload.
function gpuDeviceLost(info) {
  const why = 'Device lost' + (info && info.message ? ': ' + info.message : '') + (info && info.reason ? ' (' + info.reason + ')' : '');
  if (!window.NQ_READY) { if (window.NQ_FATAL) window.NQ_FATAL(new Error(why)); return; }
  GPU.lost = true; GAME.saveBest(); if (GAME.state === 'playing') GAME.pause();
  if (window.NQ_SYS) window.NQ_SYS.show('GRAPHICS', 'Graphics were reset', 'Your browser reset the graphics card, which can happen after sleep or when the GPU is busy. Reload to pick up again: your best score is saved.', why);
}
const GPU = { name: '', soft: false, lost: false };

/* ---------------- boot ---------------- */
// the loading screen: name the step, and ease the bar toward `to` over roughly how long the step takes (measured on an
// integrated laptop GPU, where boot is slowest). The steps between them run without yielding, so let one frame paint
// the new label and start the transition first. A hidden tab skips the wait: nothing would paint, and rAF never fires there
function bootStep(label, to, secs) {
  $('ldStep').textContent = label;
  if ($('playBtn').disabled) $('playBtn').textContent=label;
  const f = $('ldFill'); f.style.transitionDuration = secs + 's'; f.style.transform = 'scaleX(' + to + ')';
  return paintProgress();
}
function paintProgress() {
  if (document.hidden) return Promise.resolve();
  return new Promise(r => { let done = false; const go = () => { if (!done) { done = true; setTimeout(r, 0); } }; requestAnimationFrame(go); setTimeout(go, 100); });
}
async function boot() {
  // Decode the actor rig while the street GLBs and title fonts are loading.
  // Keep walker selection in its original phase, after the rig is available.
  const rigReady=loadZombieRig(window.__NQ_RIG_URL || 'models/zombie.glb?v=' + (typeof RIG_VER === 'string' ? RIG_VER : '0'));
  const firstAssets=Promise.all([loadModels(), loadAdArt(), loadStreetAssets(), rigReady]);
  try { await Promise.race([Promise.all([document.fonts.load('700 40px "Quiver Cn"'), document.fonts.load('400 40px "Quiver Cn"')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  await firstAssets; queueSurfaces(); makeDecalTextures();
  AUD.standby();
  await bootStep('Building the city', 0.16, 1.5);
  buildCity();
  const skyline=prepareSkyline();
  const districts=prepareWorldCells({
    far:WORLD.meshFar,garden:WORLD.meshGarden,forest:WORLD.meshForest,suburbs:WORLD.meshSub
  });
  await bootStep('Fitting the street lights',.26,.78);
  preparePublicLight();
  preparePublicLight(COURT_LIGHT);
  // Lighting wrote the final chart coordinates for these two meshes.
  const streets=prepareWorldCells({props:WORLD.meshProps,near:WORLD.mesh});
  // Sheltered lights and steam must be present when the tile lists are built.
  if (!WORLD.labGround) buildStreetDetail();
  lightCheckpoints(); buildWorldSpatialIndex(); buildNav(); prepareGlassBays(); prepareAlarms();
  const walkers=loadMeshyZombies(t => t.startsWith('walker'));
  await bootStep('Wiring the neon', 0.34, .85);
  await buildWorld3(skyline,new Map([...(await streets),...(await districts)]));
  // Deriving the chart coordinates changes the garden vertex buffers.
  // Do it before the renderer sees them, including for later Look swaps.
  const daylight=prepareDaylight();
  const releaseArt = prepareArmoryArt();
  await bootStep('Loading models', 0.44, 1.5);
  await Promise.all([
    walkers, daylight, ROOM_LIGHT.job, STREET_LIGHT.job, PUBLIC_LIGHT.job, STALL_LIGHT.job, COURT_LIGHT.job, SKY_VOLUME.job, REFLECT.job,
    loadMeshyCars(),
    loadMeshyTrees(),
    loadMeshyProps(),
  ]).finally(releaseArt);
  buildStreetAssets();
  indexContacts();seedWindfall();indexShopViews();
  const breeds=loadMeshyZombies();
  await bootStep('Preparing graphics', .50, 3);
  gpuCheck();
  wireUI(); adsInit();
  // the Armory's faces are only used on that screen: fetch them in the background so it never opens in a fallback font
  try { for (const f of ['400 20px "Chakra Petch"', '500 20px "Chakra Petch"', '600 20px "Chakra Petch"', '700 20px "Chakra Petch"', '400 20px "IBM Plex Mono"', '500 20px "IBM Plex Mono"', '600 20px "IBM Plex Mono"']) document.fonts.load(f).catch(() => { }); } catch (e) { }
  toTitle();
  if (new URLSearchParams(location.search).has('tree')) { GAME.newGame(); PLAYER.x = -18; PLAYER.z = 166; PLAYER.yaw = -2.2; PLAYER.pitch = 0.02; }
  const compat=NQ_BACKEND==='webgl2', playLabel=$('playBtn').textContent;
  setMenuBusy(true);
  // First raster of the SVG glyphs, outlined type and translucent bars
  // can stall the compositor. Paint the real HUD under the opaque splash.
  const panel=$('hud'), preview=GAME.state==='title';
  if(preview){
    panel.inert=true;
    // Isolate this layer even when the browser flattens the splash.
    panel.style.opacity='.006';
    panel.hidden=false;
    updateQuiverHUD(); hudWave(); hudScore(); hudFrame();
  }
  await bootStep('Preparing city lighting',.50,.1);
  const warmStart=performance.now(), initialPrograms=renderer.info.memory.programs;
  await prepareTitle(breeds);
  const prepared=performance.now(), preparedPrograms=renderer.info.memory.programs;
  render(GAME.time);
  const replay=performance.now();
  warmShaders();
  await bootStep('Finishing character uploads',.97,.18);
  await breeds;
  // Allow a slow decode to finish before input opens. A stalled optional
  // map must still leave a playable city and may complete in the background.
  if(ULTRA.job)await Promise.race([ULTRA.job,new Promise(r=>setTimeout(r,1800))]);
  warmMeshyZombies();
  if(compat){
    // ANGLE defers some first-person work until the actual eye,
    // near rig and shadow casters have all been drawn together.
    // No step, input, wave or camera animation runs during these draws.
    if(preview){
      const saved={...PLAYER};
      try{
        GAME.state='playing';
        Object.assign(PLAYER,{x:0,y:0,z:14,yaw:0,pitch:.02,vmIn:1,fov:78,eyeH:EYE,roll:0});
        render(GAME.time);
      }finally{
        GAME.state='title';
        Object.assign(PLAYER,saved);
        resetArcher(); REFL_CACHE.valid=false; warmShadows();
        render(GAME.time);
      }
    }
    await waitForPlazaGL();
  }
  R3.warm={ms:Math.round(performance.now()-warmStart),programs:renderer.info.memory.programs-initialPrograms,
    prepareMs:Math.round(prepared-warmStart),replayMs:Math.round(performance.now()-replay),
    latePrograms:renderer.info.memory.programs-preparedPrograms};
  REFL_CACHE.valid=false; warmShadows();
  if(preview){
    panel.hidden=true;
    panel.style.opacity='';
    panel.inert=false;
  }
  window.NQ_MZ_READY=true;
  $('playBtn').textContent=playLabel;
  setMenuBusy(false);
  requestAnimationFrame(frame);
  window.NQ_READY = true;
}
/* ---------------- capture / debug API (used to render ad assets) ---------------- */
window.NQ = {
  sakura: {shore:SAKURA_SHORE, deep:SAKURA_DEEP, trail:SAKURA_TRAIL, links:SAKURA_LINKS, crosses:sakuraCrosses, inside:sakuraInside, limit:sakuraLimit, water:SAKURA_WATER, map:MINI},
  rainClock,RAIN_U,rainLines,STEAM,CASCADE,stepRings,PART,DLIGHTS,FLOATS,SHAKE,WINDFALL,resetWindfall,stirWindfall,scuffWindfall,updateWindfall,looseClear,looseHeight,
  FLOOR_NAV, groundAt, buildWorldSpatialIndex, acidMouth, navUpdate, navIdx, navSpawnPoint, INPUT, rescueBars, ALARM, rescueHit, GLASS_BAYS,
  ARCHER, ARCHER_LIGHT, RIG_LIGHT, CONTACTS, contactSurface, SKY_VOLUME, COURT_LIGHT, STALL_LIGHT, PUBLIC_LIGHT, SHOP_VIEW, STREET_CAST, STREET_ASSETS, UNDERGROWTH, STREET_LIGHT, ROOM_LIGHT, STREET_DETAIL, CLOUDS, FIELD_CAM, CAM_KICK, BITE, CLUTCH, TACKLE, HEAVE, FLOOR, STRIKES, MELEE, floorPlayer, floorAmount, defeatClue, ROUSE, OPTICS, CONTACT, toScreen, lensProject, reticlePosition, DREAD, DBG, GAME, THREE, scene, renderer, camera, vmCamera, WORLD_ITEMS, GPU, gpuCheck, R3, warmShaders, nqMaterial, surfaceIDs, backend: () => NQ_BACKEND, ZRIG, MZ, WORLD, NAV, PLAYER, BOW, ZOMBIES, PROJ, ZPROJ, PICKUPS, emit, burst, explode, flashLight, spawnZombie, setScreen, step, drawLogo, segText, HUDVIS, SETTINGS,
  play() { GAME.newGame(); },
  fire(t, power = 1) { BOW.type = t; fireArrow(power); },
  OBJ, objStart, MUT, MUTS, mutRoll, AUD, infectedCall, infectedDeath, infectedMurmur, infectedHeight, INFECTED_MIX, BREED_VOICE, INFECTED_LOOK, LOOK_SITES, SEEP, infectedLook, infectedHurt, ADS, HOOK, hookFire, hookAim, ULTRA, NQU, WX, LENS, HAZ, waterAt, districtAt, DISTRICTS, WORLD_BOUNDS,
  killTest(z, part, dir, hit, power, ex) { killZombie(z, part, dir, 0, hit, power, ex); },
  dmgTest(z, d, part, hit, dir) { return damageZombie(z, d, part, hit, dir, 0, 1); },
  DECALS, decalCount() { return DECALS.length; },
  setTheme, THEMES, PR, PRU, PRT, prLayout, prExportList, prExportMesh, prSetLightmap, prSetProbes, prUseCharts, prProbeDims, PR_PROBES, PR_SECTION, PR_GROUND, PR_HALL,
  renderOnce() { render(GAME.time); drawHUD2D(GAME.time); if (GAME.state !== 'title') hudFrame(); },
  noLoop(b) { GAME.noLoop = b; },
  particles(dt = 0.001) { updateParticles(dt); },
  bowStartDraw, bowRelease, fireArrow, selectArrow, selectSlot, camBasis, PERF, ARMORY, LOADOUT, UPG, AQ, armoryBuy, armoryPick, armoryPickTab, armoryToggleEquip, armoryRender, updateQuiverHUD, upLv, RECQ, ARCS,
  freeze(b) { GAME.frozen = b; },
  run(n, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); },
  pose(o) { Object.assign(PLAYER, o); },
  occMap() { return NQU.uOcc.value; },
  bow(state, draw, type) { Object.assign(BOW, { state, draw, type, nextType: -1, t: 0, hold: 0 }); },
  AIR, streetScatter, GPOST, SHAFT, GRADE_U, NEON_L, CL, GL_BINS, EYE:ADAPT, REFLECT, TEXN, NQP, NQN, GPU_PROF, FASTDRAW, GEOFREE, TSL: THREE.TSL, buildPostGPU, BLACK_TEX: () => GPU_BLACK,
  // With nothing left to hold the player down, a knockdown or a throw in progress ends too.
  clear() { GAME.breach=null; ZOMBIES.length = 0; PROJ.length = 0; ZPROJ.length = 0; PICKUPS.length = 0;
    PLAYER.floorD = PLAYER.floorT = 0; PLAYER.thrown = null; MELEE.press = 0; },
  DEBRIS, wearsHelmet, shellBottom, LAMP, GANTRY,
  shootAt(x, y, z, type = 0, power = 1) { const d = [x - PLAYER.x, y - (PLAYER.y + PLAYER.eyeH), z - PLAYER.z]; const L = Math.hypot(...d); const spd = (40 + 64 * power) * ARROWS[type].speed; PROJ.push({ x: PLAYER.x + d[0] / L * 2, y: PLAYER.y + 1.5 + d[1] / L * 2, z: PLAYER.z + d[2] / L * 2, vx: d[0] / L * spd, vy: d[1] / L * spd, vz: d[2] / L * spd, type, power, pierce: 5, hits: [], age: 0, stuck: false, stuckT: 0, dir: [d[0] / L, d[1] / L, d[2] / L] }); },
};
if (new URLSearchParams(location.search).get('animlab')==='1') launchAnimLab().catch(e=>{console.error(e);window.NQ_FATAL?.(e)});
else boot();
