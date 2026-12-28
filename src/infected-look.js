/* ============================================================
   Who each of the infected was. A breed has one scan (the walkers
   three), so a street of them was a street of the same person. Each
   body now draws its own clothes, hair, complexion and old blood from
   its seed. Everything here is a product over the scan or a mark laid
   on it (gpu.js, the NQ_ZTEX branch): no textures, meshes or draws.
   Colours are multipliers on the scan's own albedo, so 1 is the scan
   as it was made and a dark garment needs more than 2 to read as grey.
   ============================================================ */
const COMPLEXION = [
  [4, [1.06, 1.08, 1.1]], [2, [1.16, 1.15, 1.13]], [2, [1.05, 1.07, .93]], [2, [.88, .97, 1.08]],
  [1.5, [.88, .8, .66]], [2, [.76, .63, .53]], [1.5, [.63, .5, .43]], [1, [.92, .78, .86]]
];
// The breeds with a colouring of their own keep it: a Spitter is told by its green.
const COMPLEXION_BREED = [[3, [1, 1, 1]], [1, [1.08, 1.07, 1.05]], [1, [.86, .93, 1.02]], [1, [1.02, 1.03, .86]], [1, [.84, .76, .68]]];
const HAIR = [[3, [1, 1, 1]], [1.5, [.55, .55, .6]], [1.5, [1.9, 1.4, .95]], [1, [2.2, 1.15, .7]], [1.5, [2.4, 2.4, 2.5]], [1, [2.7, 2.2, 1.35]]];
const CHARCOAL = [.944, .936, 1.011], BLACK_DYE = [.5, .5, .52], NAVY = [.76, .9, 1.4], GREY_DYE = [2.6, 2.6, 2.7];
// waist: centimetres below the eye line where the upper garment ends (none: one cloth from collar to hem).
// match: how often the lower garment is the same cloth. feeder: how many carry blood at the mouth.
// cough: whether a dying one brings blood up (not through a mask). marks: 0 leaves the armoured breeds as scanned.
const INFECTED_LOOK = {
  walker: {
    waist: -79, match: .6, feeder: .38, cough: 1, complexion: COMPLEXION, hair: HAIR,
    upper: [[3, CHARCOAL], [2, [1.9, 1.3, .8]], [2, NAVY], [1, [1.9, .8, .7]], [1, [.7, 1.2, 1.1]], [2, GREY_DYE], [1.5, [3.2, 2.6, 1.8]], [1.5, BLACK_DYE], [1, [1.35, 1.4, .9]]],
    lower: [[2, CHARCOAL], [2, BLACK_DYE], [1.5, [3, 2.6, 1.8]], [1, NAVY], [1, [1.9, 1.4, .95]], [1, [2.3, 2.3, 2.4]]],
    light: [[4, [1, 1, 1]], [2, [.62, .78, 1]], [1.5, [1, .92, .74]], [1.5, [.62, .62, .65]], [1, [1, .72, .74]], [1, [.66, .92, .74]], [1, [.5, .56, .72]]]
  },
  // The hard hat sits where hair would: the dock crews wore yellow, white and orange.
  walker_dock: {
    waist: -76, match: .5, feeder: .3, cough: 1, complexion: COMPLEXION,
    hair: [[5, [1, 1, 1]], [2, [1.2, 1.3, 3.4]], [1.5, [1.15, .52, .4]]],
    upper: [[2, [.96, .78, .58]], [2, [1, 1, 1]], [1.5, [1.013, 1.71, .606]], [2, [1.21, .923, .861]], [1.5, NAVY], [1.5, [2.2, 2.2, 2.3]], [1, BLACK_DYE]],
    lower: [[2, [1, 1, 1]], [1.5, BLACK_DYE], [1, NAVY], [1, [1.7, 1.3, .9]], [1, [2, 2, 2.1]]],
    light: [[5, [1, 1, 1]], [2, [.95, 1.36, .8]], [1, [1.04, 1.18, 1.4]]]
  },
  // Her apron is mid-toned and crosses the waist, so the dark cloth is dyed as one piece.
  walker_vendor: {
    waist: -999, match: 1, feeder: .34, cough: 1, complexion: COMPLEXION, hair: HAIR,
    upper: [[2, [1.06, .85, .668]], [2, [.759, 1.036, 1.158]], [2, [1, 1, 1]], [1.5, [1.17, 1.04, 1.14]], [1, [.6, .6, .63]], [1, [1.5, .85, .8]], [1, [.85, 1.2, .9]], [1, [1.6, 1.6, 1.65]]],
    light: [[4, [1, 1, 1]], [1.5, [.8, .89, 1]], [1.5, [.84, .96, .84]], [1, [1, .85, .86]], [1, [.75, .75, .78]], [1, [1, .94, .74]]]
  },
  runner: {
    waist: -68, match: 0, feeder: .42, cough: 1, complexion: COMPLEXION,
    upper: [[2, [1, 1, 1]], [1.5, [.86, 1.04, 1.14]], [1.5, [1.31, .97, .83]], [1.5, GREY_DYE], [1.5, [2, .92, .82]], [1.5, [.86, 1, 1.55]], [1, [1.8, 2, .95]], [1, [2.4, 2, 1.45]]],
    lower: [[3, [1, 1, 1]], [1, [1.9, 1.9, 2]], [1, [.86, .98, 1.42]], [1, [1.9, 1.6, 1.15]]]
  },
  spitter: { feeder: 0, cough: 1, complexion: COMPLEXION_BREED },
  screamer: { feeder: .3, cough: 1, complexion: COMPLEXION_BREED },
  // Its scan is near black, and wet black skin reads as cast metal. Bring it up to drained grey.
  climber: { feeder: .4, cough: 1, complexion: [[3, [1.95, 1.98, 1.95]], [1, [2.2, 2.12, 1.98]], [1, [1.6, 1.76, 1.92]], [1, [2, 1.86, 1.6]]] },
  brute: { feeder: 0, cough: 0, marks: 0 }, alpha: { feeder: 0, cough: 0, marks: 0 }, boss: { feeder: 0, cough: 0, marks: 0 }
};
// Where old blood sits: part way from one joint to the next in the bind pose, offset and sized in metres.
const LOOK_SITES = [
  ['elbowL', 'wristL', .5, 0, 0, 0, .12], ['elbowR', 'wristR', .5, 0, 0, 0, .12],
  ['shoulderL', 'elbowL', .5, 0, 0, 0, .125], ['shoulderR', 'elbowR', .5, 0, 0, 0, .125],
  ['shoulderL', 'neck', .15, 0, .03, 0, .15], ['shoulderR', 'neck', .15, 0, .03, 0, .15],
  ['spine', 'pelvis', .45, .15, 0, .03, .17], ['spine', 'pelvis', .45, -.15, 0, .03, .17],
  ['spine', 'pelvis', .6, 0, 0, .11, .19], ['spine', 'neck', .35, 0, 0, -.12, .2],
  ['hipL', 'kneeL', .5, 0, 0, .02, .14], ['hipR', 'kneeR', .5, 0, 0, .02, .14],
  ['kneeL', 'ankleL', .5, 0, 0, 0, .13], ['kneeR', 'ankleR', .5, 0, 0, 0, .13],
  ['neck', 'spine', .2, 0, 0, .07, .12]
];
const lookRest = new THREE.Matrix4();
function lookSites(r) {
  const mz = r.mz;
  if (mz.sites) return mz.sites;
  const sk = r.mesh.skeleton, at = {};
  for (const k in r.B) {
    const i = sk.bones.indexOf(r.B[k]);
    if (i < 0) continue;
    const e = lookRest.copy(sk.boneInverses[i]).invert().elements;
    at[k] = [e[12], e[13], e[14]];
  }
  return mz.sites = LOOK_SITES.map(([a, b, t, x, y, z, radius]) => at[a] && at[b] &&
    { at: [lerp(at[a][0], at[b][0], t) + x, lerp(at[a][1], at[b][1], t) + y, lerp(at[a][2], at[b][2], t) + z], radius }).filter(Boolean);
}
const LOOK_PLAIN = [1, 1, 1];
// One cast per body and scan. It reads nothing but the seed, so a body keeps its clothes
// through a pooled rig, a level of detail or an Alpha's scan arriving late.
function infectedLook(z, r) {
  const name = r.mz.name;
  if (z.cast && z.cast.name === name && z.cast.seed === z.seed) return z.cast;
  const T = INFECTED_LOOK[name] || {}, random = mulberry(Math.floor(z.seed * 0x1000000) ^ 0x2545f491);
  const pickOf = list => {
    if (!list) return LOOK_PLAIN;
    let total = 0; for (const e of list) total += e[0];
    let x = random() * total;
    for (const e of list) { x -= e[0]; if (x <= 0) return e[1]; }
    return list[list.length - 1][1];
  };
  const upper = pickOf(T.upper), suit = random() < (T.match || 0), other = pickOf(T.lower);
  const cast = {
    name, seed: z.seed, waist: T.waist ?? -80, cough: T.cough ?? 1, upper, lower: suit ? upper : other,
    light: pickOf(T.light), hair: pickOf(T.hair), flesh: pickOf(T.complexion), stains: [], old: 0, feeder: 0
  };
  const fed = random(), amount = random(), n = random(), strength = random();
  if (fed < (T.feeder || 0)) cast.feeder = .55 + .45 * amount;
  if (T.marks !== 0) {
    const sites = lookSites(r).slice(), count = n < .22 ? 0 : n < .58 ? 1 : n < .86 ? 2 : 3;
    for (let i = 0; i < count && sites.length; i++) {
      const s = sites.splice(Math.floor(random() * sites.length), 1)[0];
      cast.stains.push({ at: s.at, radius: s.radius * (.8 + .45 * random()) });
    }
    if (count) cast.old = .6 + .4 * strength;
  }
  return z.cast = cast;
}
// How badly it is hurt, as the body shows it: nothing for a graze, everything near the end.
function infectedHurt(z, dt) {
  const lost = z.maxHp > 0 ? clamp(1 - z.hp / z.maxHp, 0, 1) : 0;
  z.hurt = (z.hurt || 0) + (smooth((lost - .25) / .6) - (z.hurt || 0)) * (1 - Math.exp(-dt * 2.5));
  return z.hurt;
}
function syncLook(z, r) {
  const c = infectedLook(z, r), u = r.u;
  u.uDye.value.fromArray(c.upper); u.uDye2.value.fromArray(c.lower); u.uShirt.value.fromArray(c.light);
  u.uFlesh.value.fromArray(c.flesh); u.uHair.value.fromArray(c.hair);
  u.uGarb.value.set(c.waist, c.old, Math.max(c.feeder, c.cough * smooth(((z.hurt || 0) - .45) / .45)));
  for (let i = 0; i < 3; i++) {
    const s = c.stains[i];
    if (s) u.uMarks.value[i].fromArray(s.at);
    u.uStainR.value.setComponent(i, s ? s.radius : 0);
  }
}
