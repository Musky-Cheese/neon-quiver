/* ============================================================
   Armory: the between-waves upgrade shop and quiver loadout.
   Opens only at an Armory Terminal (E) between waves. Scrap from kills buys arrow unlocks and levels,
   bow tuning and survival perks; up to 3 special arrows ride in the quiver (keys 1–3), standard arrows always do.
   Responsive terminal with local SVG cutaways. Opening a diagram never changes the equipped item.
   ============================================================ */

// ---- catalog ----
const ARMORY = [
  { id: 'piercer', cat: 'arrows', name: 'Piercer', tag: 'Special arrow', desc: 'Pierces a line of infected. Wait for a group to bunch up in a narrow passage.', base: 'Not owned', effects: ['Passes through 2 zombies', 'Passes through 3 zombies', 'Passes through 5 zombies'], costs: [120, 180, 260], icon: 'M3 12h16M15 8l4 4-4 4M8 6v12M12 6v12' },
  { id: 'blast', cat: 'arrows', name: 'Blast Arrow', tag: 'Special arrow', desc: 'An impact blast catches nearby infected. The final upgrade pushes survivors back.', base: 'Not owned', effects: ['Explodes on impact, 2 m radius', 'Explodes on impact, 3 m radius', '4 m radius with knockback'], costs: [200, 280, 380], icon: 'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8' },
  { id: 'shock', cat: 'arrows', name: 'Shock Arrow', tag: 'Special arrow', desc: 'A bolt of electricity jumps from one infected to the next. Each jump can reach 6.5 m.', base: 'Not owned', effects: ['Chains to 2 nearby zombies', 'Chains to 3 nearby zombies', 'Chains to 5 and stuns for 1 s'], costs: [180, 250, 340], icon: 'M13 2L4 14h7l-1 8 9-12h-7z' },
  { id: 'cryo', cat: 'arrows', name: 'Cryo Arrow', tag: 'Special arrow', desc: 'Slows the infected and freezes water on the flooded tracks. At level 3, targets freeze in place.', base: 'Not owned', effects: ['Slows target 40% for 2 s', 'Slows target 50% for 3 s', 'Freezes target solid for 1.5 s'], costs: [150, 210, 300], icon: 'M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 4l3 3 3-3M9 20l3-3 3 3' },
  { id: 'splitter', cat: 'arrows', name: 'Splitter', tag: 'Special arrow', desc: 'Splits into a fan of bolts after a short flight. Covers a wider group at level 3.', base: 'Not owned', effects: ['Splits into 3 mid-flight', 'Splits into 4 mid-flight', 'Splits into 5 with a wider spread'], costs: [220, 300, 400], icon: 'M3 12h7M10 12l10-7M10 12h10M10 12l10 7' },
  { id: 'tracer', cat: 'arrows', name: 'Tracer', tag: 'Special arrow', desc: 'Track marked infected through walls. The last upgrade scans a 10 m radius around the impact.', base: 'Not owned', effects: ['Marks zombies through walls for 4 s', 'Marks for 6 s', 'Marks the whole group for 8 s'], costs: [90, 140, 200], icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6' },

  { id: 'drawspeed', cat: 'bow', name: 'Draw Speed', tag: 'Bow', desc: 'Reach full draw sooner. Both bows benefit from each upgrade.', base: 'Full draw in 1.0 s', effects: ['Full draw in 0.9 s', 'Full draw in 0.8 s', 'Full draw in 0.7 s', 'Full draw in 0.6 s'], costs: [100, 160, 240, 340], icon: 'M4 18a8 8 0 1 1 16 0M12 18l4-6' },
  { id: 'power', cat: 'bow', name: 'Draw Power', tag: 'Bow', desc: 'A full draw gets the largest damage bonus. Partial draws get a smaller boost.', base: '100% damage at full draw', effects: ['115% damage at full draw', '130% damage at full draw', '150% damage at full draw', '175% damage at full draw'], costs: [120, 190, 280, 400], icon: 'M7 3c8 4 8 14 0 18M7 3v18M7 12h14M18 9l3 3-3 3' },
  { id: 'quiver', cat: 'bow', name: 'Quiver Size', tag: 'Bow', desc: 'Carry more standard arrows into each wave before you need to scavenge the street.', base: '20 arrows', effects: ['25 arrows', '30 arrows', '36 arrows', '42 arrows'], costs: [80, 130, 200, 290], icon: 'M7 21V8M12 21V5M17 21V8M5 10l2-3 2 3M10 7l2-3 2 3M15 10l2-3 2 3' },
  { id: 'aim', cat: 'bow', name: 'Steady Aim', tag: 'Bow', desc: 'Less sway while holding a full draw, so long shots across the plaza actually land.', base: 'Normal sway', effects: ['Sway reduced 20%', 'Sway reduced 35%', 'Sway reduced 50%', 'No sway while crouched'], costs: [90, 150, 220, 320], icon: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8' },
  { id: 'recovery', cat: 'bow', name: 'Arrow Recovery', tag: 'Bow', desc: 'Pull spent arrows back into the quiver without walking over every single one.', base: 'Pick up arrows by hand', effects: ['Auto-collect within 2 m', 'Auto-collect within 4 m', 'Auto-collect within 6 m', 'Spent arrows return after 10 s'], costs: [70, 120, 180, 260], icon: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4' },

  { id: 'quick', cat: 'bow', name: 'Quick Nock', tag: 'Bow', desc: 'Fire during the gold quarter-second at full draw. Hit an infected before the next arrow seats to shorten the reload.', base: 'Normal reload', effects: ['Cut remaining reload by 10%', 'Cut remaining reload by 20%', 'Cut remaining reload by 30%'], costs: [105, 175, 255], icon: 'M3 6l6 6-6 6M10 6l6 6-6 6M21 5v14' },

  { id: 'regen', cat: 'survival', name: 'Slow Regen', tag: 'Survival', desc: 'Regain health after six seconds without taking damage. A fresh hit resets the delay.', base: '1 HP every 4 s after 6 s out of combat', effects: ['1 HP every 3.5 s', '1 HP every 3 s', '1 HP every 2.5 s'], costs: [150, 240, 360], icon: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10zM12 9v6M9 12h6' },
  { id: 'maxhp', cat: 'survival', name: 'Max Health', tag: 'Survival', desc: 'Raises your health ceiling so one surprise bite from behind is not the end of the run.', base: '100 HP', effects: ['115 HP', '130 HP', '150 HP'], costs: [120, 200, 300], icon: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z' },
  { id: 'armor', cat: 'survival', name: 'Armor Plating', tag: 'Survival', desc: 'Lightweight plates under the jacket that soak part of every bite and swipe.', base: 'No armor', effects: ['Blocks 10% of damage', 'Blocks 20% of damage', 'Blocks 30% of damage'], costs: [140, 220, 330], icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z' },
  { id: 'stamina', cat: 'survival', name: 'Sprint Stamina', tag: 'Survival', desc: 'Sprint for longer before you need to catch your breath.', base: 'Sprint for 5 s', effects: ['Sprint for 6 s', 'Sprint for 7.5 s', 'Sprint for 9 s'], costs: [80, 140, 210], icon: 'M5 6l6 6-6 6M12 6l6 6-6 6' },
];
const ARMORY_TABS = [
  { id: 'arrows', label: 'Arrows', title: 'Special arrows', blurb: 'Unlock with scrap. Equip up to three specials.' },
  { id:'frames', label:'Bows', title:'Choose a bow', blurb:'Switch for free at any terminal between waves.' },
  { id: 'bow', label: 'Tuning', title: 'Bow upgrades', blurb: 'Tune both bows for this run.' },
  { id: 'survival', label: 'Survival', title: 'Survival', blurb: 'Increase health, protection and endurance.' },
];
const SPECIAL_AT = { piercer: AT.PIERCE, blast: AT.BLAST, shock: AT.SHOCK, cryo: AT.FROST, splitter: AT.SCATTER, tracer: AT.TRACER };
const SLOT_COUNT = 3;
// special arrows topped up at the start of every wave for each equipped type (supply caches and drops add more)
const ALLOT = { [AT.PIERCE]: 4, [AT.BLAST]: 2, [AT.SHOCK]: 3, [AT.FROST]: 3, [AT.SCATTER]: 4, [AT.TRACER]: 5 };

// ---- what each level actually does in game (index = level; matches the Now / Next copy above) ----
const UPG = {
  draw: [1.0, 0.9, 0.8, 0.7, 0.6],          // seconds to full draw
  quick: [0, .10, .20, .30],               // fraction of remaining nocking time saved by a timed hit
  power: [1, 1.15, 1.3, 1.5, 1.75],         // full-draw damage multiplier (scales with how far you drew)
  quiver: [20, 25, 30, 36, 42],             // standard arrows carried into each wave
  sway: [1, 0.8, 0.65, 0.5, 0.5],           // aim sway at full draw (Lv 4: none while crouched)
  recover: [1.3, 2, 4, 6, 6],               // pick-up radius in metres (Lv 0 is walking over them)
  regen: [4, 3.5, 3, 2.5],                  // seconds per HP once out of combat for 6 s
  maxhp: [100, 115, 130, 150],
  armor: [0, 0.1, 0.2, 0.3],                // share of incoming damage blocked
  stamina: [5, 6, 7.5, 9],                  // seconds of sprint
  pierce: [2, 2, 3, 5],                     // bodies a Piercer passes through
  blastR: [2, 2, 3, 4],                     // Blast radius in metres (Lv 3 adds knockback)
  shock: [2, 2, 3, 5],                      // zombies a Shock arc jumps to (Lv 3 stuns 1 s)
  cryo: [[0.6, 2], [0.6, 2], [0.5, 3], [0, 1.5]],   // [speed left, seconds]; 0 = frozen solid
  split: [3, 3, 4, 5],                      // bolts a Splitter breaks into (Lv 3: wider spread)
  tracer: [4, 4, 6, 8],                     // seconds a Tracer mark lasts (Lv 3: the whole group)
};
const LOADOUT = { levels: {}, equipped: [] };
const upLv = (id) => LOADOUT.levels[id] || 0;
function loadoutReset() { BOW.recurve=false;BOW.limbs=null;LOADOUT.levels = {}; LOADOUT.equipped = []; AQ.tab = 'arrows'; AQ.sel = 'piercer'; AQ.msg = ''; }

// ---- screen state + design tokens ----
const AQ = { tab: 'arrows', sel: 'piercer', msg: '', sec: -1 };
const AQC = { accent: '#38E1F2', dim: '#A3AAC2', gold: '#FFC857', pink: '#FF6FB4' };
const aqItem = (id) => ARMORY.find(i => i.id === id) || BOW_OPTIONS.find(i => i.id === id);
const aqPad = (n) => String(n).padStart(2, '0');

function aqDerive(it, selected) {
  const A = AQC, scrap = GAME.scrap, level = upLv(it.id), max = it.effects.length, maxed = level >= max;
  const cost = maxed ? 0 : it.costs[level], affordable = !maxed && scrap >= cost, isArrow = it.cat === 'arrows';
  const equipped = LOADOUT.equipped.includes(it.id);
  const effect = n => BOW.recurve && it.id==='drawspeed'
    ? 'Full draw in '+(UPG.draw[n]*FIELD_BOW.draw).toFixed(2)+' s'
    : n ? it.effects[n-1] : it.base;
  let status = 'Lv ' + level;
  if (level === 0) status = isArrow ? 'Locked' : 'Base';
  if (maxed) status = 'Max';
  if (equipped) status = 'Equipped';
  return {
    it, level, max, maxed, cost, affordable, isArrow, equipped, status, selected,
    pips: it.effects.map((_, i) => i < level),
    statusColor: maxed || equipped ? A.accent : A.dim,
    costLabel: maxed ? 'MAXED' : String(cost),
    costCaption: maxed ? 'Fully upgraded' : (level === 0 && isArrow ? 'Unlock' : 'Next level'),
    costColor: maxed ? A.accent : (affordable ? A.gold : A.pink),
    now: effect(level),
    next: maxed ? 'Fully upgraded' : effect(level+1),
  };
}
// Shared stroke vocabulary for the terminal, loadout and in-game readout. All SVG sources are local.
const AQ_SIGNS = {
  arrows: 'M4 20L20 4M4 16l4-4M8 20l4-4M12 5l8-1-1 8',
  frames: 'M6 3q16 9 0 18V3M3 12h18M18 9l3 3-3 3',
  bow: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
  survival: 'M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM12 7v9M8 11.5h8',
  scrap: 'M12 2l8 5v10l-8 5-8-5V7zM12 7l4 2.5v5L12 17l-4-2.5v-5z',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  empty: 'M6 12h12M12 6v12',
  lock: 'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
  check: 'M4 12l5 5L20 6',
  scope: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 12h8M12 8v8',
};
const aqIcon = (d, size = 20, sw = 1.7) => `<svg class="nq-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const aqColor = it => it.cat === 'arrows' ? rgbHex(ARROWS[SPECIAL_AT[it.id]].color) : it.cat === 'survival' ? '#77efad' : '#ffc67c';
const aqPips = (pips, cls) => pips.map(on => `<i class="${cls}${on ? ' on' : ''}"></i>`).join('');

// Side elevations of fictional arrow modules. Each component has its own silhouette and reflected
// light strip. The detail view separates the shell and core without running a second 3D renderer.
function aqModule(d, detail = false) {
  const {it, level} = d, id = it.id, prefix = 'aq-' + (detail ? 'view-' : 'mini-') + id;
  const ref = key => 'url(#' + prefix + key + ')';
  const steel = ref('edge'), dark = ref('dark'), light = ref('light');
  const gradient = (key, stops) => `<linearGradient id="${prefix + key}" x2="0" y2="1">${stops.map(([k,c]) => `<stop offset="${k}%" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const path = (points, fill = steel) => `<path d="${points}" fill="${fill}"/>`;
  const band = (x, r, w, fill = steel) => `<rect x="${x}" y="${-r}" width="${w}" height="${2*r}" rx="1.2" fill="${fill}"/>`;
  const mirror = layer => layer + '<g transform="scale(1 -1)">' + layer + '</g>';
  const foil = (x, y) => `<circle cx="${x}" cy="${y}" r="2.8" fill="#060b12" stroke="#a6b3ca" stroke-width=".9"/><path d="M${x-1.4} ${y+1}l2.8-2" stroke="#c4d1de"/>`;
  const rings = (x, radius, n, fill) => Array.from({ length:n }, (_,i) => band(x+i*7, radius, 3.8, fill)).join('');
  const ticks = detail ? '<g fill="none" stroke="currentColor" opacity=".32"><circle cx="280" cy="82" r="68" stroke-dasharray="1 6"/><circle cx="280" cy="82" r="56"/><path d="M0 82h440M280 0v164" stroke-dasharray="8 5"/></g>' : '';
  if (!d.isArrow) {
    // A circuit built around the upgrade's own icon. Extra signal paths close with each level.
    const wires = d.pips.map((on, n) => `<path d="M-40 ${n*13-19}h-39l-24 -21h-48" stroke="${on ? 'currentColor' : '#4c6071'}"/>`).join('');
    return `<svg class="aq-plate" viewBox="0 0 440 164" aria-hidden="true"><g transform="translate(220 82)" fill="none" stroke="currentColor"><g stroke-width="3">${wires}<g transform="rotate(180)">${wires}</g></g><circle r="78" stroke-dasharray="1 7" stroke-width="3"/><circle r="62" opacity=".35"/><rect width="94" height="94" x="-47" y="-47" rx="17" fill="#0f1d26" stroke-width="3"/><rect width="86" height="86" x="-43" y="-43" rx="13" opacity=".3"/><path transform="translate(-36 -36) scale(3)" d="${it.icon}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  }
  let nose;
  switch (id) {
    case 'piercer':
      nose = path('M255-18L345-16 435 0 345 16 255 18Z') + path('M286 0L348-8 435 0 348 8Z', dark)
        + path('M302 0L366-2 431 0 366 2Z', light) + mirror(path('M270-15L253-28 320-20 360-13 308-11Z',dark) + path('M266-23L336-16 301-16Z',light));
      break;
    case 'blast':
      nose = path('M256-27H364L383-15V15L364 27H256Z') + band(368,19,14,dark) + band(382,12,9,light)
        + path('M391-11L414 0 391 11Z') + band(277,28,75,dark) + rings(282,30,9,steel)
        + band(350,29,7,light) + mirror(path('M278-30L302-36H339L347-29 340-25H284Z') + foil(311,-30))
        + path('M267-9H366L375 0 366 9H267Z',dark) + path('M293-4H353L359 0 353 4H293Z', light);
      break;
    case 'shock':
      nose = path('M259-12H360L421 0 360 12H259Z') + band(273,16,80,dark) + rings(277,20,10,light)
        + mirror(path('M257-28H309L337-35 386-34 399-27H357L331-18H257Z') + path('M300-24L340-32H381L327-24Z',light) + foil(277,-23))
        + '<path d="M348 -12l12-7-2 7 28-15M332 13l14 4-4-6 23 15" fill="none" stroke="currentColor" stroke-width="2"/>';
      break;
    case 'cryo':
      nose = path('M254-23H367L415 0 367 23H254Z') + band(265,24,84,light) + band(344,26,15,dark)
        + mirror(path('M264-17L284-34 323-39 348-29 367-29 403-9 336-14 319-25 282-14Z') + path('M284-32L321-37 338-30 316-32 289-23Z',light))
        + path('M270-7L292-3 316-13 333-7 344-9 318-7 303 4 287 8Z','#dfffff')
        + path('M355 0L386-8 422 0 386 8Z', light) + rings(275,26,2,dark) + rings(330,26,2,dark);
      break;
    case 'splitter':
      nose = mirror(path('M256-28L324-27 393-38 351-20 319-11H256Z') + path('M275-23L328-22 367-31 326-17H275Z',dark) + path('M288-21L350-26 321-19Z', light) + foil(271,-20))
        + path('M261-11L368-13 429 0 368 13 261 11Z') + band(273,12,29,dark) + band(301,13,7,light)
        + path('M321-4H370L412 0 370 4H321Z',dark) + rings(329,6,3,light);
      break;
    default: // Tracer optical housing
      nose = path('M259-15H374L416 0 374 15H259Z') + band(280,24,65,dark) + band(345,24,7,light) + rings(362,17,3,steel)
        + '<circle cx="312" r="32" fill="'+steel+'"/><circle cx="312" r="28" fill="#071422"/><circle cx="312" r="21" stroke-width="3.5" stroke="currentColor" fill="#193e42"/><circle cx="312" r="13" fill="'+light+'"/><circle cx="307" cy="-5" r="5" fill="white"/>' + mirror(path('M281-20L264-40 291-27Z',light));
  }
  const body = band(-8,10,202,dark) + band(28,11,74,steel) + band(32,11,61,dark) + band(89,11,6,light)
    + rings(113,11,4,steel) + band(144,14,40,dark) + rings(150,15,level,light)
    + '<path d="M0-3H82M98-3H112" stroke="currentColor" stroke-width="1.8"/>';
  const core = band(181,16,87,dark) + band(187,18,61,light) + band(180,21,11,steel) + band(251,23,13,steel)
    + mirror(path('M189-18L203-25H243L254-17V-6H236L228-11H202L189-6Z') + foil(218,-17))
    + path('M197-2H240L246 0 240 2H197Z','#fff');
  return `<svg class="aq-plate" viewBox="-15 -6 470 176" aria-hidden="true"><defs>
    ${gradient('edge',[[0,'#617184'],[11,'#f8ffff'],[28,'#9cacc1'],[46,'#5f7388'],[51,'#374859'],[74,'#162630'],[100,'#8597ae']])}
    ${gradient('dark',[[0,'#243141'],[19,'#586676'],[37,'#202c39'],[74,'#080c14'],[100,'#546175']])}
    ${gradient('light',[[0,'#2c4653'],[17,'currentColor'],[34,'#ffffff'],[50,'currentColor'],[85,'currentColor'],[100,'#28404d']])}
    </defs>${ticks}<g transform="translate(0 82) rotate(-14 220 0)"><g class="aq-shaft">${body}</g><g>${core}</g><g class="aq-tip">${nose}</g></g></svg>`;
}


// Prime the browser's SVG and gradient raster paths under the opaque loading
// screen. Use the existing model-loading interval, with no additional wait.
// Never open the shop, focus a control or run its countdown during boot.
function prepareArmoryArt() {
  if (document.hidden || $('loading').hidden) return;
  const shop = $('scr-shop');
  shop.inert = true;
  armoryRender();
  shop.hidden = false;
  return () => {
    shop.hidden = true;
    shop.inert = false;
    // Discard the diagrams. Opening the shop builds fresh cards from the player's loadout.
    for (const id of ['aqTabs', 'aqGrid', 'aqSlots', 'aqDetail']) $(id).replaceChildren();
  };
}

function armoryRender() {
  const s = AQ, $a = id => document.getElementById(id);
  const focusAct = document.activeElement?.dataset?.act;
  const tab = ARMORY_TABS.find(t => t.id === s.tab);
  const frames=s.tab==='frames', group = frames ? BOW_OPTIONS : ARMORY.filter(i => i.cat === s.tab);
  $a('aqGrid').classList.toggle('frames',frames);
  $a('aqWave').textContent = `Wave ${aqPad(GAME.wave)} cleared`;
  $a('aqStartLbl').textContent = `Start wave ${aqPad(GAME.wave + 1)}`;
  $a('aqScrap').textContent = GAME.scrap.toLocaleString();
  $a('aqTabs').innerHTML = ARMORY_TABS.map(t => {
    const on = t.id === s.tab;
    return `<button type="button" class="aq-tab" data-act="tab:${t.id}" aria-pressed="${on}">${aqIcon(AQ_SIGNS[t.id],24)}<span>${t.label}</span></button>`;
  }).join('');
  $a('aqTabTitle').textContent = tab.title; $a('aqTabBlurb').textContent = tab.blurb;
  $a('aqGrid').innerHTML = group.map(i => {
    if(frames)return frameCard(i);
    const d = aqDerive(i, i.id === s.sel);
    const status = d.equipped ? aqIcon(AQ_SIGNS.check,15,2.5) : d.isArrow && !d.level ? aqIcon(AQ_SIGNS.lock,15) : '';
    return `<button type="button" class="aq-card" data-act="item:${i.id}" aria-pressed="${d.selected}" style="--signal:${aqColor(i)}">
      <span class="aq-cardtop">${aqIcon(i.icon,23)}<span class="aq-status">${status}${d.status}</span></span>
      ${aqModule(d)}
      <span class="aq-cname">${i.name}</span>
      <span class="aq-pips">${aqPips(d.pips, 'aq-pip')}</span>
      <span class="aq-costrow"><span class="aq-cap">${d.costCaption}</span><span class="aq-cost" style="color:${d.costColor}">${d.maxed ? aqIcon(AQ_SIGNS.check,18) : aqIcon(AQ_SIGNS.scrap,17)}${d.maxed ? '' : d.costLabel}</span></span>
    </button>`;
  }).join('');
  let slots = '';
  for (let n = 0; n < SLOT_COUNT; n++) {
    const id = LOADOUT.equipped[n], it = id ? aqItem(id) : null;
    const lab = it ? `Slot ${n + 1}: ${it.name}. Select to view` : `Slot ${n + 1}: empty. Browse arrows`;
    slots += `<button type="button" class="aq-slot${it ? '' : ' empty'}" data-act="slot:${n}" aria-label="${lab}" aria-pressed="${id === s.sel}" style="--signal:${it ? aqColor(it) : AQC.dim}">
      <span class="aq-key">${n + 1}</span>
      ${it ? `${aqIcon(it.icon,26)}<span class="aq-slottx"><b>${it.name}</b><small>Lv ${upLv(id)} / ${it.effects.length}</small></span>` : aqIcon(AQ_SIGNS.empty,17) + '<span>Empty</span>'}
    </button>`;
  }
  $a('aqSlots').innerHTML = slots;
  $a('aqSlotsUsed').textContent = `${equippedFrame().name} · ${LOADOUT.equipped.length} / ${SLOT_COUNT} special`;
  const it=aqItem(s.sel)||group[0], panel=$a('aqDetail');
  if(frames){
    panel.style.setProperty('--signal',it.id==='recurve'?AQC.gold:AQC.accent);
    panel.innerHTML=frameDetails(it);
  }else{
    armoryDetails(panel,it,s);
  }
  // Keep keyboard position on the active control. A buy can disable itself once maxed.
  if (focusAct) {
    const match = $a('aqStage').querySelector(`[data-act="${focusAct}"]:enabled`);
    (match || $a('aqGrid').querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
  }
}


function armoryDetails(panel,it,s){
  const d = aqDerive(it,true), cant = d.maxed || !d.affordable;
  const buyLabel = d.maxed ? 'Fully upgraded' : !d.affordable ? `Need ${d.cost - GAME.scrap} more scrap` : `${d.level === 0 && d.isArrow ? 'Unlock' : 'Upgrade'} · ${d.cost} scrap`;
  panel.style.setProperty('--signal',aqColor(it));
  const head = `<div class="aq-dhead">${aqIcon(it.icon,34)}<div><div class="aq-dtag">${it.tag}</div><h2>${it.name}</h2></div></div>`;
  const ammo = d.isArrow ? `<span>Wave refill · ${ALLOT[SPECIAL_AT[it.id]]}</span>` : '';
  const preview = d.isArrow
    ? `<button type="button" class="aq-preview" data-act="preview" aria-label="Expand module diagram" aria-pressed="false">${aqModule(d,true)}<span class="aq-inspect">${aqIcon(AQ_SIGNS.scope,16)}<span>Inspect</span></span></button>`
    : `<div class="aq-preview">${aqModule(d,true)}</div>`;
  panel.innerHTML = `${head}${preview}
    <div class="aq-dlevel"><div class="aq-dlvrow"><span>Level ${d.level} / ${d.max}</span>${ammo}</div><div class="aq-dpips">${aqPips(d.pips,'aq-dpip')}</div></div>
    <p class="aq-ddesc">${it.desc}</p>
    <div class="aq-nn"><div><span>Now</span>${d.now}</div><div class="${d.maxed ? '' : 'next'}"><span>Next</span>${d.next}</div></div>
    <div class="aq-actions">
      ${s.msg ? `<div role="status" class="aq-msg">${s.msg}</div>` : ''}
      ${d.isArrow && d.level > 0 ? `<button type="button" class="aq-equip" data-act="equip" ${!d.equipped && LOADOUT.equipped.length>=SLOT_COUNT?'disabled':''}>${d.equipped ? 'Remove from quiver' : LOADOUT.equipped.length>=SLOT_COUNT?'Quiver full · remove one first':'Equip to quiver'}</button>` : ''}
      <button type="button" class="aq-buy" data-act="buy"${cant ? ' disabled' : ''}>${buyLabel}</button>
    </div>`;
}

// countdown: touch the DOM only when the shown second changes
function armoryTick() {
  const left = Math.max(0, Math.ceil(GAME.interT));
  if (left === AQ.sec) return; AQ.sec = left;
  const el = document.getElementById('aqTimer');
  el.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  el.style.color = left <= 10 ? AQC.pink : '#EEF1F8';
}
function armoryOpen() {
  if (!aqItem(AQ.sel)) AQ.sel = 'piercer';
  AQ.msg = ''; AQ.sec = -1;
  armoryRender(); armoryTick();
  document.getElementById('scr-shop').scrollTop = 0;
  document.querySelector('#aqGrid [aria-pressed=true]')?.focus({preventScroll:true});
}

// ---- actions ----
function armoryPickTab(id) { const first = id==='frames'?equippedFrame():ARMORY.find((i) => i.cat === id); AQ.tab = id; AQ.sel = first.id; AQ.msg = ''; AUD.click(); armoryRender(); }
function armoryPick(id) { AQ.tab = aqItem(id).cat; AQ.sel = id; AQ.msg = ''; AUD.click(); armoryRender(); }
function armoryBuy() {
  const it = aqItem(AQ.sel);
  if(!it||it.cat==='frames')return false;
  const d = aqDerive(it, true);
  if (d.maxed || !d.affordable) { AUD.deny(); return false; }
  const P = PLAYER, hp0 = P.maxHp, q0 = P.quiverMax, st0 = P.stamMax;
  GAME.scrap -= d.cost; LOADOUT.levels[it.id] = d.level + 1;
  let msg = it.name + ' upgraded to level ' + (d.level + 1);
  if (d.level === 0 && d.isArrow) {
    const t = SPECIAL_AT[it.id]; P.ammo[t] = Math.max(P.ammo[t], ALLOT[t]);
    if (LOADOUT.equipped.length < SLOT_COUNT) { LOADOUT.equipped.push(it.id); msg = it.name + ' unlocked and equipped'; }
    else msg = it.name + ' unlocked. Quiver is full: remove an arrow to equip it.';
  }
  // new ceilings take effect now: the extra health, arrows and stamina come with them
  applyUpgrades();
  P.hp = Math.min(P.maxHp, P.hp + (P.maxHp - hp0)); P.ammo[0] += P.quiverMax - q0; P.stam += P.stamMax - st0;
  AQ.msg = msg; AUD.buy(); hudScore(); loadoutChanged(); armoryRender();
  return true;
}
function armoryToggleEquip() {
  const id = AQ.sel, it = aqItem(id), eq = LOADOUT.equipped;
  if (!it || it.cat !== 'arrows') return;
  if (eq.includes(id)) { LOADOUT.equipped = eq.filter((x) => x !== id); AQ.msg = it.name + ' removed from quiver'; AUD.swap(); }
  else if (upLv(id) === 0) return;
  else if (eq.length >= SLOT_COUNT) { AQ.msg = 'Quiver is full: remove an arrow first'; AUD.deny(); }
  else { LOADOUT.equipped = [...eq, id]; AQ.msg = it.name + ' equipped'; AUD.swap(); }
  loadoutChanged(); armoryRender();
}
function armorySlot(n) {
  const id = LOADOUT.equipped[n];
  AQ.tab = 'arrows'; if (id) AQ.sel = id; else if (aqItem(AQ.sel).cat !== 'arrows') AQ.sel = 'piercer';
  AQ.msg = ''; AUD.click(); armoryRender();
}
// a slot's arrow left the quiver: never keep a bow nocked with something you can't fire
function loadoutChanged() {
  if (!arrowAvailable(BOW.type)) { BOW.type = firstLoaded(); BOW.nextType = -1; }
  if (BOW.nextType >= 0 && !arrowAvailable(BOW.nextType)) BOW.nextType = -1;
  if (!arrowAvailable(GAME.lastType)) GAME.lastType = 0;
  updateQuiverHUD();
}
function armoryWire() {
  const st = document.getElementById('aqStage');
  st.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled || GAME.state !== 'shop') return;
    const [act, arg] = b.dataset.act.split(':');
    if (act === 'tab') armoryPickTab(arg);
    else if (act === 'item') armoryPick(arg);
    else if (act === 'slot') armorySlot(+arg);
    else if (act === 'preview') {
      const expanded = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed',String(expanded));
      b.setAttribute('aria-label', expanded ? 'Close module diagram' : 'Expand module diagram');
      b.querySelector('.aq-inspect span').textContent = expanded ? 'Close' : 'Inspect';
      AUD.click();
    }
    else if (act === 'frame') armoryFrame();
    else if (act === 'buy') armoryBuy();
    else if (act === 'equip') armoryToggleEquip();
  });
  document.getElementById('aqStart').addEventListener('click', () => { if (GAME.state !== 'shop') return; AUD.click(); GAME.startNow(); });
  st.addEventListener('keydown', e => {
    if (GAME.state !== 'shop' || e.ctrlKey || e.metaKey || e.altKey) return;
    const grid = document.getElementById('aqGrid'), tabs = document.getElementById('aqTabs');
    const list = grid.contains(e.target) ? grid : tabs.contains(e.target) ? tabs : null;
    if (!list) return;
    const keys = Array.from(list.children), index = keys.indexOf(e.target);
    const stride = list === grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1;
    const next = {ArrowRight:index+1, ArrowLeft:index-1, ArrowDown:index+stride,
      ArrowUp:index-stride, Home:0, End:keys.length-1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    if (!keys[next] || next === index) return;
    keys[next].focus(); keys[next].click();
  });
}
