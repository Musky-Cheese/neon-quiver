/* ============================================================
   Looks: switchable art directions for the whole city
   thr and streakThr are linear HDR thresholds before exposure. airK
   controls local light scattering in rain, independently of distance fog.
   ============================================================ */
const THEMES = {
  noir: {
    name: 'Rain Noir', paper: 0.026,
    fog: [0.045, 0.05, 0.062], fogDen: 0.011,
    zen: [0.008, 0.009, 0.013], mid: [0.03, 0.034, 0.044], glow: [0.14, 0.1, 0.06], cloud: [0.06, 0.062, 0.072], stars: 0.2, disc: [0.25, 0.28, 0.32], discDir: [-0.55, 0.42, -0.72],
    ambLo: [0.02, 0.021, 0.026], ambHi: [0.05, 0.056, 0.072], sun: [0.05, 0.06, 0.08], sunDir: [-0.35, 0.75, 0.25], rim: [0.12, 0.13, 0.16],
    neon: 0.22, win: 0.5, winWarm: 0.85, grid: 0.05, dyn: 0.35, sign: 0.45, wet: 1.25,
    streak: 0.17, streakThr: 1.65, halation: 1.2, white: 0.23, airK: 0.87,
    bloom: 0.42, thr: 0.79, expo: 1.15, sat: 0.75, grade: [1.0, 0.98, 0.95], lift: [0.01, 0.012, 0.016],
    rain: 0.7, rainCol: [0.5, 0.55, 0.65], lamp: [2.0, 1.2, 0.5], fountain: [0.21, 0.5, 0.6], shop: 0.45,
  },
  neon: {
    name: 'Full Neon', paper: 0.048,
    aurora: 1,
    fog: [0.078, 0.042, 0.108], fogDen: 0.0085,
    zen: [0.012, 0.008, 0.03], mid: [0.09, 0.025, 0.12], glow: [0.35, 0.08, 0.25], cloud: [0.16, 0.05, 0.2], stars: 1, disc: [0.75, 0.9, 1.0], discDir: [-0.55, 0.42, -0.72],
    ambLo: [0.03, 0.02, 0.05], ambHi: [0.06, 0.07, 0.14], sun: [0.1, 0.12, 0.22], sunDir: [-0.35, 0.75, 0.25], rim: [0.3, 0.16, 0.42],
    neon: 0.68, win: 0.6, winWarm: 0.15, grid: 0.13, dyn: 0.75, sign: 0.71, wet: 0.86, zRim: 0.32,
    streak: 0.24, streakThr: 1.3, halation: 1.09, white: 0.14, airK: 0.73,
    bloom: 0.46, thr: 0.68, expo: 0.96, sat: 0.93, grade: [0.99, 1.02, 1], lift: [0.006, 0.009, 0.014],
    rain: 0.55, rainCol: [0.45, 0.55, 0.9], lamp: [0.92, 1.15, 1.48], fountain: [0.1, 0.64, 0.81], shop: 0.65,
  },
  smog: {
    name: 'Brutalist Smog', paper: 0.037,
    fog: [0.125, 0.14, 0.127], fogDen: 0.016,
    zen: [0.08, 0.09, 0.085], mid: [0.13, 0.14, 0.125], glow: [0.05, 0.05, 0.03], cloud: [0.17, 0.18, 0.165], stars: 0, disc: [0, 0, 0], discDir: [-0.55, 0.42, -0.72],
    ambLo: [0.05, 0.057, 0.058], ambHi: [0.12, 0.14, 0.144], sun: [0.16, 0.14, 0.103], sunDir: [-0.35, 0.75, 0.25], rim: [0.08, 0.09, 0.08],
    neon: 0.08, win: 0.22, winWarm: 1, grid: 0.015, dyn: 0.2, sign: 0.22, wet: 0.6,
    streak: 0.075, streakThr: 1.95, halation: 0.85, white: 0.26, airK: 0.9,
    bloom: 0.31, thr: 0.94, expo: 1, sat: 0.58, grade: [1, 1.01, 0.975], lift: [0.012, 0.015, 0.014],
    rain: 0.25, rainCol: [0.5, 0.52, 0.5], lamp: [1.45, 1.12, 0.7], fountain: [0.3, 0.45, 0.45], shop: 0.3,
  },
  amber: {
    name: 'Amber Haze', paper: 0.067,
    fog: [0.266, 0.103, 0.045], fogDen: 0.012,
    zen: [0.08, 0.035, 0.012], mid: [0.24, 0.09, 0.025], glow: [0.4, 0.15, 0.03], cloud: [0.34, 0.14, 0.04], stars: 0, disc: [1.2, 0.7, 0.3], discDir: [0.5, 0.12, -0.85],
    ambLo: [0.052, 0.04, 0.042], ambHi: [0.135, 0.096, 0.077], sun: [0.4, 0.18, 0.05], sunDir: [0.5, 0.25, -0.83], rim: [0.3, 0.14, 0.04],
    neon: 0.14, win: 0.28, winWarm: 1, grid: 0.02, dyn: 0.25, sign: 0.35, wet: 0.25,
    streak: 0.13, streakThr: 1.75, halation: 1.5, white: 0.2, airK: 0.78,
    bloom: 0.36, thr: 0.96, expo: 1.0, sat: 0.81, grade: [1.045, 0.958, 0.935], lift: [0.012, 0.009, 0.01],
    rain: 0.12, rainCol: [0.7, 0.45, 0.2], lamp: [1.6, 0.9, 0.4], fountain: [0.6, 0.45, 0.25], shop: 0.35,
  },
  dawn: {
    name: 'Cold Dawn', paper: 0.094,
    fog: [0.34, 0.392, 0.48], fogDen: 0.005,
    zen: [0.22, 0.3, 0.42], mid: [0.42, 0.46, 0.53], glow: [0.32, 0.155, 0.13], cloud: [0.58, 0.6, 0.65], stars: 0, disc: [1.0, 0.85, 0.75], discDir: [0.6, 0.16, -0.78],
    ambLo: [0.093, 0.1, 0.124], ambHi: [0.28, 0.32, 0.415], sun: [0.66, 0.47, 0.336], sunDir: [0.55, 0.45, -0.7], rim: [0.1, 0.1, 0.12],
    neon: 0.05, win: 0.04, winWarm: 1, grid: 0.015, dyn: 0.15, sign: 0.3, wet: 0.5,
    streak: 0.055, streakThr: 2.15, halation: 0.62, white: 0.22, airK: 0.7,
    bloom: 0.24, thr: 1.12, expo: 0.96, sat: 0.79, grade: [1, 1, 1.02], lift: [0, 0, 0],
    rain: 0.25, rainCol: [0.6, 0.62, 0.68], lamp: [0.22, 0.16, 0.12], fountain: [0.15, 0.3, 0.4], shop: 0.12,
  },
  blackout: {
    name: 'Blackout', paper: 0.008,
    fog: [0.016, 0.021, 0.034], fogDen: 0.012,
    zen: [0.004, 0.005, 0.01], mid: [0.012, 0.014, 0.024], glow: [0.08, 0.012, 0.01], cloud: [0.02, 0.022, 0.035], stars: 1.3, disc: [0.9, 0.95, 1.05], discDir: [-0.55, 0.42, -0.72],
    ambLo: [0.016, 0.02, 0.032], ambHi: [0.042, 0.055, 0.086], sun: [0.11, 0.135, 0.205], sunDir: [-0.45, 0.6, -0.6], rim: [0.08, 0.1, 0.18],
    neon: 0.03, win: 0.07, winWarm: 1, grid: 0.0, dyn: 0.4, sign: 0.05, wet: 1.1,
    streak: 0.16, streakThr: 1.64, halation: 0.82, white: 0.13, airK: 0.84, zFill: 0.165, zRim: 0.27,
    bloom: 0.42, thr: 0.84, expo: 1.27, sat: 0.83, grade: [1.0, 0.975, 0.98], lift: [0.008, 0.009, 0.014],
    rain: 0.45, rainCol: [0.45, 0.5, 0.6], lamp: [2.4, 0.12, 0.08], fountain: [0, 0, 0], shop: 0.04,
  },
};
// Photorealism (PHOTOREALISM.md): one locked lighting setup, late afternoon after a shower. `pr` switches on the Look's
// own material variant, post grade and baked data (src/photoreal.js); no other Look sets it, so none of them changes.
THEMES.photo = {
  name: 'Photorealism', paper: 0.19, pr: 1,
  fog: [0.5, 0.53, 0.56], fogDen: 0.0032,
  zen: [0.17, 0.3, 0.56], mid: [0.6, 0.66, 0.74], glow: [0.05, 0.045, 0.04], cloud: [0.9, 0.84, 0.76], stars: 0, disc: [9, 7.2, 5], discDir: [0.83, 0.342, -0.441],
  ambLo: [0.2, 0.17, 0.14], ambHi: [0.42, 0.52, 0.7], sun: [3.3, 2.5, 1.65], sunDir: [0.83, 0.342, -0.441], rim: [0, 0, 0],
  neon: 0.02, win: 0.03, winWarm: 1, grid: 0, dyn: 0.5, sign: 0.12, wet: 1, zFill: 0, zRim: 0,
  streak: 0, streakThr: 9, halation: 0, white: 0, airK: 0.3,
  bloom: 0.07, thr: 1.6, expo: 0.52, sat: 1, grade: [1, 1, 1], lift: [0, 0, 0],
  rain: 0, rainCol: [0.6, 0.62, 0.68], lamp: [0, 0, 0], fountain: [0.15, 0.3, 0.4], shop: 0.05,
};
for(const [key,reflection,envK] of [
  ['photo',1,.49],['neon',1,.61],['noir',.98,.55],['blackout',.88,.33],
  ['dawn',.91,.48],['amber',.88,.47],['smog',.76,.38]
])Object.assign(THEMES[key],{reflection,envK});
// Sensor contrast, highlight desaturation, shadow floor and read noise.
// Every setting uses the same response curve. Only calibration changes.
for(const [key,profile] of Object.entries({
  photo:[.32,.46,.011,.009], dawn:[.34,.4,.015,.011],
  noir:[.33,.25,.018,.018], neon:[.29,.17,.016,.014],
  blackout:[.14,.25,.006,.023], smog:[.26,.39,.014,.013], amber:[.34,.36,.017,.013]
}))THEMES[key].sensor=profile;
// The visible celestial body and cast shadows share one vector. Only
// Photorealism uses the fixed solar elevation from the lightmap bake.
for(const [key,altitude] of Object.entries({dawn:15,amber:12,smog:43,noir:24,neon:25,blackout:35})){
  const t=THEMES[key],[x,,z]=t.discDir;
  t.sunDir=t.discDir=[x,Math.hypot(x,z)*Math.tan(altitude*Math.PI/180),z];
}
const THEME_ORDER = ['noir', 'smog', 'amber', 'dawn', 'blackout', 'neon', 'photo'];
let THEME = THEMES.noir;
function setTheme(k) { const prev = THEME; THEME = THEMES[k] || THEMES.noir; if (prev !== THEME && typeof onThemeChanged === 'function') onThemeChanged(); }
// pushes the current look into the shared shader uniforms (lights, sky and post are handled in r3.js)
function applyThemeUniforms() {
  const T = THEME;
  // Also used for the diffuse sky bounce on uncharted props at night.
  PRU.ambHi.value.setRGB(...T.ambHi); PRU.ambLo.value.setRGB(...T.ambLo);
  const sd = T.sunDir, sl = Math.hypot(sd[0], sd[1], sd[2]) || 1;
  NQU.uSunDir.value.set(sd[0] / sl, sd[1] / sl, sd[2] / sl);
  NQU.uSunCol.value.setRGB(T.sun[0], T.sun[1], T.sun[2]);
  NQU.uFogCol.value.setRGB(T.fog[0], T.fog[1], T.fog[2]); NQU.uFogDen.value = T.fogDen;
  NQU.uUpCol.value.setRGB(T.glow[0], T.glow[1], T.glow[2]);   // the street's glow on the lower floors of every tower (gpu.js facades)
  NQU.uPaper.value = T.paper;
  NQU.uNeon.value = T.neon; NQU.uWin.value = T.win; NQU.uWinWarm.value = T.winWarm; NQU.uGrid.value = T.grid; NQU.uWet.value = T.wet;
  NQU.uDyn.value = T.dyn; NQU.uDynVM.value = 0.5 + 0.5 * Math.max(T.neon, 0.2);
  NQU.uRimCol.value.setRGB(T.rim[0], T.rim[1], T.rim[2]);
  // the infected stay readable in every look: more fill and neon rim the darker and more neon the look is
  const amb = T.ambHi[0] * 0.3 + T.ambHi[1] * 0.55 + T.ambHi[2] * 0.15;
  NQU.uZFill.value = T.zFill ?? clamp(0.14 - amb * 0.5, 0.03, 0.14);
  NQU.uZRim.value = T.zRim ?? (0.12 + 0.3 * T.neon) * (1 - clamp(amb * 2, 0, 0.8));
}

// Scene-referred light, scattering, metering and output transforms. The baked
// daylight sun and albedos are unchanged. Meter targets are linear luminance.
// Each Look is calibrated for a distinct, photographic lighting signature.
Object.assign(THEMES.photo,{
  // Crisp golden-afternoon daylight after a rain shower: azure Rayleigh zenith,
  // warm sunlight, cool blue shadow fill, clean aerial depth and subtle sun shafts.
  zen:[.13,.29,.60],mid:[.54,.64,.77],cloud:[.94,.89,.82],fog:[.46,.52,.59],
  sun:[3.45,2.56,1.62],ambHi:[.40,.52,.74],ambLo:[.21,.175,.142],
  middle:.124,interior:1.93,shaft:[.175,.134,.082],dust:1.5,mist:.032,horizon:1.52,expo:.635,thr:1.26,
  bloom:.112,sat:1.068,airK:.175,grade:[1.022,1.006,.986],practical:.46,fogDen:.00215,envK:.56,zFill:.154,zRim:.064,
  sensor:[.36,.42,.010,.008]
});
Object.assign(THEMES.neon,{
  // Electric cyberpunk night: vivid aurora skies, deep violet-indigo shadows,
  // lush wet reflections and crisp cyan/magenta neon separation.
  zen:[.009,.007,.028],mid:[.072,.024,.115],cloud:[.13,.048,.195],
  zFill:.134,middle:.054,interior:1.09,shaft:[.036,.058,.165],mist:.098,horizon:1.02,fog:[.050,.036,.088],
  ambLo:[.022,.022,.042],neon:.94,sign:.96,shop:.76,wet:1.08,lamp:[.84,1.22,1.88],bloom:.38,
  thr:.74,expo:1.04,sat:1.08,halation:.62,streak:.145,lift:[.001,.002,.0055],
  grade:[1.02,1.015,1.045],airK:.72,practical:.46,fogDen:.0062,ambHi:[.064,.086,.138],white:.32,
  sensor:[.34,.15,.014,.012]
});
Object.assign(THEMES.noir,{
  // Cinema neo-noir rain: cold moonlit slate-indigo sky and silver clouds,
  // deep velvet shadows, drenched mirror asphalt, warm sodium streetlamps.
  zen:[.006,.009,.018],mid:[.022,.030,.048],glow:[.095,.072,.050],cloud:[.048,.058,.082],
  zFill:.150,middle:.040,interior:1.27,shaft:[.030,.048,.076],mist:.142,horizon:1.36,fog:[.030,.046,.068],
  ambHi:[.038,.056,.082],lamp:[2.42,1.38,.66],rain:.94,airK:.90,neon:.28,sign:.50,expo:1.18,
  sat:.88,grade:[1.01,1.012,1.042],lift:[.0005,.0015,.0035],bloom:.38,halation:.78,thr:.78,
  streak:.118,practical:.55,fogDen:.0082,ambLo:[.014,.017,.023],sun:[.076,.096,.122],wet:1.22,
  sensor:[.38,.23,.014,.015]
});
Object.assign(THEMES.blackout,{
  // Pitch-black grid failure: starry midnight sky, crisp silver moonlight on
  // wet stone and water, stark crimson emergency pools, zero muddy wash.
  zen:[.003,.005,.012],mid:[.009,.014,.028],glow:[.018,.014,.024],cloud:[.018,.024,.044],stars:1.55,
  middle:.018,interior:1.18,shaft:[.022,.034,.068],mist:.095,horizon:.62,fog:[.008,.014,.030],
  ambLo:[.005,.008,.016],ambHi:[.024,.036,.068],sun:[.115,.148,.245],lamp:[2.65,.135,.065],shop:.14,
  expo:1.14,sat:.96,bloom:.36,thr:.90,streak:.065,halation:.48,lift:[.0002,.0005,.0012],
  zFill:.165,zRim:.29,practical:.15,fogDen:.0094,airK:.76,wet:1.18,
  sensor:[.22,.22,.005,.018]
});
Object.assign(THEMES.dawn,{
  // Alpine Cold Dawn: glacier-blue zenith & cool morning shadows paired with a
  // delicate rose-apricot sunrise horizon, silver ground mist and dewy crispness.
  zen:[.14,.25,.48],mid:[.36,.44,.58],glow:[.68,.27,.18],cloud:[.56,.58,.68],disc:[1.8,1.25,.88],
  middle:.106,interior:1.32,shaft:[.165,.132,.128],mist:.135,horizon:1.88,fog:[.29,.37,.50],
  sun:[1.22,.84,.60],ambLo:[.125,.142,.182],expo:.88,sat:.93,grade:[.985,1.005,1.045],bloom:.22,
  halation:.40,streak:.042,practical:.38,zFill:.154,zRim:.151,fogDen:.0039,ambHi:[.26,.33,.45],win:.11,wet:.58,
  sensor:[.38,.36,.012,.009]
});
Object.assign(THEMES.amber,{
  // Golden-hour dust & sunset: deep twilight-indigo zenith contrasting against
  // blazing molten copper-gold horizon, long raking sun shafts and warm clouds.
  zFill:.153,zRim:.168,zen:[.062,.092,.195],mid:[.29,.145,.092],glow:[.64,.22,.045],cloud:[.34,.195,.135],
  disc:[2.2,1.18,.40],ambLo:[.088,.070,.082],middle:.066,interior:1.29,shaft:[.215,.102,.034],mist:.118,horizon:1.62,
  sun:[1.14,.52,.162],fog:[.255,.120,.054],expo:1.01,sat:.94,grade:[1.030,.990,.968],lift:[.0018,.0016,.0026],bloom:.32,
  halation:.78,streak:.105,practical:.38,fogDen:.0084,ambHi:[.175,.152,.172],wet:.32,
  sensor:[.40,.32,.014,.011]
});
Object.assign(THEMES.smog,{
  // Brutalist Smog: sculpted industrial storm-overcast with tactile foreground
  // contrast, deep sulfur-olive atmospheric perspective and cutting sodium lamps.
  zen:[.055,.068,.062],mid:[.105,.122,.106],glow:[.075,.062,.032],cloud:[.15,.168,.146],
  zFill:.150,zRim:.142,middle:.074,interior:1.27,shaft:[.115,.112,.072],mist:.162,horizon:.86,fog:[.122,.138,.104],
  fogDen:.0122,ambLo:[.052,.058,.060],ambHi:[.128,.154,.152],sun:[.34,.29,.185],expo:1.04,sat:.74,
  grade:[1.022,1.022,.955],lift:[.0008,.0012,.001],bloom:.25,halation:.48,streak:.062,practical:.42,
  lamp:[1.82,1.34,.78],shop:.34,wet:.68,
  sensor:[.36,.34,.010,.012]
});
