/* ============================================================
   District hazards. The Metro's flood water slows everyone who
   wades through it, and a Cryo Burst freezes a patch over. The
   Refinery's fuel tanks go up when a Blast Arrow or any other
   blast gets them; they set their neighbours off, and come back
   a few waves later. Plus the ambient life of both districts:
   water pouring from broken pipes, the flare stack, steam plumes.
   ============================================================ */
const HAZ = { ice: [], hinted: {}, tick: 0, wadeT: 0 };
const TANK_BLAST_R = 9, TANK_RESPAWN_WAVES = 3, TANK_COOK = 1.6, TANK_BURN = 26;

// 0 dry, 1 shallow water, 2 flood water (ice over it counts as dry)
function waterAt(x, z) {
  for (const f of WORLD.floods) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) {
    for (const i of HAZ.ice) if ((x - i.x) ** 2 + (z - i.z) ** 2 < i.r * i.r) return 0;
    return 2;
  }
  if(z>156 && z<161.5 && Math.abs(x)>1.84 && Math.abs(x)<62)return sakuraInside(SAKURA_STREAM,x,z)?1:0;
  if(z>230 && z<307 && Math.abs(x)<54 && !(x>=3.2 && x<=16.8 && z>=296.5))return sakuraInside(SAKURA_SHORE,x,z)?1:0;
  return inKoiPond(x, z) ? 1 : 0;
}

function hazReset() {
  HAZ.ice.length = 0;
  for (const t of WORLD.tanks) { t.alive = true; t.fuse = 0; t.cooled=0; t.cook = null; t.scrap=null; t.burnT = 0; t.deadWave = -99; t.circle.h = t.h; }
}

/* ---------------- fuel tanks ---------------- */
function tankAt(x, y, z, pad) {
  for (const t of WORLD.tanks) if (t.alive && y < t.h + pad && (x - t.x) ** 2 + (z - t.z) ** 2 < (t.r + pad) ** 2) return t;
  return null;
}
function tankIgnite(t, fuse, cookAt) {
  if (!t.alive) return;
  if (t.fuse > 0 && t.fuse <= fuse) return;
  if(cookAt&&t.cooled>0)return;
  t.cook=cookAt;
  t.fuse=fuse;t.alert=0;
}
// any explosion (Plasma, the hive nest, another tank) sets off the tanks it reaches
function hazBlast(x, z, R, y = 0) {
  for (const t of WORLD.tanks) {
    if (!t.alive || y > t.h + 3) continue; const d = Math.hypot(t.x - x, t.z - z);
    const u=Math.max(0,1-(t.r+.046)/Math.max(d,.01));
    if (d < R + t.r && pressureLine(x,y,z,x+(t.x-x)*u,clamp(y,.5,t.h+.046),z+(t.z-z)*u)) tankIgnite(t, 0.18 + d * 0.035 + Math.random() * 0.12, null);
  }
}
// a Cryo Burst freezes the flood water over and cools a tank that's cooking
function hazFrost(x, z) {
  let wet = false;
  for (const f of WORLD.floods) if (x > f.x0 - 5 && x < f.x1 + 5 && z > f.z0 - 5 && z < f.z1 + 5) wet = true;
  if (wet) { HAZ.ice.push({ x, z, r: 5, t: 14 }); if (HAZ.ice.length > 6) HAZ.ice.shift(); }
  for (const t of WORLD.tanks) if (t.alive && t.cook && Math.hypot(t.x - x, t.z - z) < 5 + t.r) {
    if(t.cook.life)GAME.toast('GAUGE COOLED  ·  COUNTDOWN STOPPED','#83dcff');
    t.cooled=4.2;
    t.fuse = 0; t.cook = null; burst(t.x, 2.5, t.z, 30, [0.8, 1.6, 2.4], 3, 0.8, 0.12, 1, 1.5);
    for (const f of FIRES) if (Math.hypot(f.x - t.x, f.z - t.z) < t.r + 1.6) f.t = 0;   // and the fire at its foot, or it cooks again
  }
}
function tankBlast(t) {
  const x = t.x, z = t.z, R = TANK_BLAST_R, pd = Math.hypot(PLAYER.x - x, PLAYER.z - z);
  // Send both pressure fronts from inside the original shell before
  // the lower wreck can occlude a downward ray out of the blast core.
  t.alive = false; t.fuse = 0; t.cook = null; t.burnT = TANK_BURN; t.deadWave = GAME.wave;
  explode(x, 1.8, z,6,true,'Fuel tank',true);   // the blast core: flash, sound, the inner ring of damage, the hive nest
  AUD.tankBoom(PLAYER.at(x, z, 1.8)); shake(clamp(1.5 - pd / 26, 0.15, 1.1));
  // The gameplay core already emitted pressure, light and the first fireball.
  // This second, taller lobe is the fuel column above the tank.
  fxDetonate(x,4.1,z,R*.69,true);
  for (const zz of zombieCandidates(x - R, x + R, z - R, z + R)) {
    if (zz.dead) continue; const d = Math.hypot(zz.x - x, zz.z - z); if (d > R || !pressureHit(x,1.8,z,zz)) continue;
    const k = 1 - d / R, dir = [(zz.x - x) / (d || 1), 0, (zz.z - z) / (d || 1)];
    const killed = damageZombie(zz, (90 + 300 * k) * PLAYER.dmgMult, 'body', [zz.x, 1.1 * zz.scale, zz.z], dir, 2, 1, true);
    if (!killed) { zz.burn = Math.max(zz.burn, 5); zz.vx += dir[0] * 12 * k; zz.vz += dir[2] * 12 * k; }
    GAME.hitMarker(false, killed);
  }
  const hurt = pd < R ? Math.round(46 * (1 - pd / R) ** 1.2) : 0;
  if (hurt > 0 && GAME.state === 'playing' && !PLAYER.dead && pressureHit(x,1.8,z,PLAYER)) PLAYER.hurt(hurt, x, z,'Fuel tank');
  retireTankSkin(t);
  throwTankScrap(t);
  for (let i = 0; i < 7; i++) { const a = Math.random() * TAU, rr = rand(1.9, 5.5); FIRES.push({ x: x + Math.cos(a) * rr, z: z + Math.sin(a) * rr, t: rand(6, 11) }); }
  hazBlast(x,z,R-1.5,1.8);
  pressureGlass(x,1.8,z,R);
  t.circle.h=1.6;
}

/* ---------------- per frame ---------------- */
function updateHazards(dt) {
  const px = PLAYER.x, pz = PLAYER.z, T = GAME.time;
  for (let i = HAZ.ice.length - 1; i >= 0; i--) { const c = HAZ.ice[i]; c.t -= dt; if (c.t <= 0) HAZ.ice.splice(i, 1); else if (c.t < 2) c.r = 5 * c.t / 2; }
  HAZ.tick -= dt; const slow = HAZ.tick <= 0; if (slow) HAZ.tick = 1;
  for (const t of WORLD.tanks) {
    const d2 = (t.x - px) ** 2 + (t.z - pz) ** 2;
    if (t.alive) {
      if(t.cooled>0)t.cooled=Math.max(0,t.cooled-dt);
      if (!(t.fuse > 0)) {   // ground fire lapping at the base starts one cooking
        if (slow) for (const f of FIRES) if (Math.hypot(f.x - t.x, f.z - t.z) < t.r + 1.3) { tankIgnite(t, TANK_COOK, { x: f.x, y: 0.9, z: f.z, nx: 0, nz: 0 }); break; }
        continue;
      }
      t.fuse -= dt;
      const c = t.cook;
      if(c&&d2<90*90){
        const budget=fxBudget(),speed=fxRange(1.83,3.22);
        if(fxRand()<dt*31*budget)fxVapour(c.x,c.y,c.z,c.nx*speed,fxRange(.01,.3),c.nz*speed,
          fxRange(.33,.56),.12,.639,[.423,.346,.237],.42);
        if(fxRand()<dt*21*budget)fxEmber(c.x,c.y,c.z,c.nx*speed+fxRange(-.6,.6),
          fxRange(.41,2.27),c.nz*speed+fxRange(-.6,.6),.314,.016,5.2,[2.56,.754,.1]);
      }
      if(c&&d2<70*70&&(t.alert-=dt)<=0&&t.fuse>0){
        const delay=t.fuse<.61?.163:.351;
        t.alert+=delay;
        AUD.tankHiss(PLAYER.at(c.x,c.z,c.y),1-Math.sqrt(d2)/80,Math.min(delay,t.fuse));
      }
      if (t.fuse <= 0) tankBlast(t);
    } else {
      if (t.burnT > 0) {
        t.burnT -= dt;
        if (d2 < 90**2) fxFireAir(t.x,1.44,t.z,3.2,dt*Math.min(1,t.burnT/6),true);
      } else if (slow && GAME.wave >= t.deadWave + TANK_RESPAWN_WAVES && d2 > 30 * 30) { retireTankSkin(t); t.scrap=null; t.alive = true; t.circle.h = t.h; }
    }
  }
  // water pouring out of the Metro's broken pipes
  for (const c of WORLD.cascades) {
    if (Math.abs(c[0] - px) > 45 || Math.abs(c[2] - pz) > 45) continue;
    const v = 1.3, lx = c[0] + c[3] * v * Math.sqrt(2 * c[1] / 9.8), lz = c[2] + c[4] * v * Math.sqrt(2 * c[1] / 9.8);
    for (let k = 0; k < 2; k++) if (Math.random() < dt * 30) emit(c[0] + rand(-0.12, 0.12), c[1], c[2] + rand(-0.12, 0.12), c[3] * rand(1.1, 1.5) + rand(-0.08, 0.08), rand(-0.3, 0.2), c[4] * rand(1.1, 1.5) + rand(-0.08, 0.08), Math.sqrt(2 * c[1] / 9.8) + 0.05, [0.32, 0.38, 0.44], rand(0.04, 0.07), 9.8, 0.05, 0, 0.75);
    if (Math.random() < dt * 22) emit(lx + rand(-0.3, 0.3), 0.06, lz + rand(-0.3, 0.3), rand(-0.9, 0.9), rand(1, 2.4), rand(-0.9, 0.9), 0.35, [0.4, 0.46, 0.52], 0.04, 9, 0, 0, 0.7);
    if (Math.random() < dt * 3) emit(lx, 0.2, lz, rand(-0.3, 0.3), rand(0.2, 0.5), rand(-0.3, 0.3), rand(1.5, 2.5), THEME.fog.map(v => v * 1.2 + 0.05), -rand(0.4, 0.7), -0.05, 0.5, 0.6, 0.12);
  }
  // wading: splashes round anyone moving through the flood, a slosh with each of your strides
  for (const z of zombieCandidates(px - 35, px + 35, pz - 35, pz + 35)) if (z.wade < 1 && !z.dead && z.mv > 0.4 && Math.random() < dt * 12) emit(z.x + rand(-0.35, 0.35), 0.06, z.z + rand(-0.35, 0.35), rand(-0.8, 0.8), rand(1, 2.2), rand(-0.8, 0.8), 0.35, [0.4, 0.47, 0.53], 0.045, 9, 0, 0, 0.7);
  const hs = Math.hypot(PLAYER.vx, PLAYER.vz);
  if (GAME.state === 'playing' && PLAYER.wading && PLAYER.grounded && hs > 1) { HAZ.wadeT -= dt * hs / 5.4; if (HAZ.wadeT <= 0) { HAZ.wadeT = 0.42; AUD.wade(clamp(hs / 5.4, 0.5, 1.3)); } }
  // the flare stack and the cooling towers, seen from across the city
  for (const f of WORLD.flares) fxFireAir(f[0], f[1], f[2], 6.4, dt, true);
  for (const p of WORLD.plumes) { const d2 = (p[0] - px) ** 2 + (p[2] - pz) ** 2; if (d2 < 280 * 280 && Math.random() < dt * 5) { const a = Math.random() * TAU, r = Math.random() * p[3] * 0.8, fc = THEME.fog; emit(p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r, rand(-0.3, 0.3) + (WX.wind + WX.gust) * 1.5, rand(1.8, 3.2), rand(-0.3, 0.3), rand(7, 11), [fc[0] * 1.4 + 0.08, fc[1] * 1.4 + 0.08, fc[2] * 1.4 + 0.09], -rand(3.5, 5.5), -0.1, 0.2, 0.9, 0.3); } }
  // first time in: what's different here
  const d = PLAYER.district;
  if (GAME.state === 'playing' && d && !HAZ.hinted[d.id]) {
    if (d.id === 'metro' && PLAYER.wading) { HAZ.hinted.metro = true; GAME.toast('FLOOD WATER SLOWS EVERYONE · CRYO FREEZES IT OVER', '#9fe7ff'); }
    if (d.id === 'refinery') { HAZ.hinted.refinery = true; GAME.toast('FULL DRAW AT AMBER GAUGES  ·  BLAST ARROWS IGNITE THE SHELL', '#ffb52e'); }
  }
  const id = GAME.state === 'title' ? '' : districtAt(px, pz).id;
  AUD.hazAmb(id === 'metro' ? 1 : 0, id === 'refinery' ? 1 : 0, dt);
  if (id && GAME.state==='playing') AUD.districtSound(id,dt);
}

function drawHazards(time) {
  const px = PLAYER.x, pz = PLAYER.z;
  for (const t of WORLD.tanks) {
    if ((t.x - px) ** 2 + (t.z - pz) ** 2 > 170 * 170) continue;
    if (t.alive) {
      drawTankDial(t,(t.x-px)**2+(t.z-pz)**2,time);
      const heat = t.fuse > 0 ? clamp(1 - t.fuse / (t.cook?.life||TANK_COOK), 0, 1) : 0, g = heat * heat, E = [2.4 * g, 0.7 * g, 0.12 * g];
      // The cool shell and its fittings use the city's batched steel shader.
      if (heat > 0) {
        for (const y of [.96, 3.24, 3.96])
          drawItem(MESH.ring, M4.trs(poolM(), t.x, y, t.z, 0, 0, 0, 1.52, 1.02, 1.52), PC7.red, E);
      }
      const on = t.fuse > 0 ? Math.sin(time * 34) > 0 : Math.sin(time * 2.2 + t.x) > 0.75;
      drawItem(MESH.sphere, M4.trs(poolM(), t.x - .5 * Math.cos(t.yaw), 5.02, t.z + .5 * Math.sin(t.yaw), 0, 0, 0, .22, .22, .22),
        [1, .15, .1], on ? [4, .4, .3] : [.3, .02, .02]);
    } else {
      drawTankRuin(t);
    }
  }
  // Ice, flares and burning hulls share the particle batch in fxCombustion.
}

/* ---------------- sound ---------------- */
Object.assign(AUD, {
  // Staggered one-shots on the existing ambience bus. The ward monitor and
  // ferry are fixed emitters. Other sounds follow the nearest street frontage.
  districtSound(id,dt){
    if(!this.ctx||!this.amb)return;
    if(id!==this.area){this.area=id;this.areaT=.6}
    this.areaT-=dt;
    if(this.areaT>0)return;
    const t=this.now(), l=this.lis, n=(this.pulse=(this.pulse||0)+1);
    const pan=this.ctx.createStereoPanner();
    const source=(x,z)=>pan.pan.value=clamp(((x-l.x)*Math.cos(l.yaw)-(z-l.z)*Math.sin(l.yaw))/(.1+Math.hypot(x-l.x,z-l.z)),-.8,.8);
    source(l.x+Math.sin(n*2.73)*8,l.z+Math.cos(n*1.2)*7);pan.connect(this.amb);
    const note=(hz,dur,v,delay=0,end=hz)=>this.tone('sine',hz,end,dur,v,pan,t+delay,.016);
    const air=(hz,end,q,dur,v)=>this.burst('bandpass',hz,end,q,dur,v,pan,t);
    this.areaT=4.1+2.1*Math.sin(n*1.42);
    if(id==='nexus'){
      const x=l.x<-104?-118:-92;source(x,111);
      const gain=.047/(1+Math.hypot(l.x-x,l.z-111)/8);
      if(l.y<8){note(976,.128,gain);this.areaT=n%6?1.46:3.1}
      else {air(298,130,6,2.2,.025);note(228,1.2,.012,.4,212)}
    }else if(id==='station'||id==='yard'||id==='freight'){
      if(id==='station'&&n%2===0){note(659,.82,.043);note(494,1.36,.032,.32)}
      else{air(405,78,2,2.4,.057);for(const s of [0,.21,1.09,1.29])note(187,.32,.032,s,132)}
    }else if(id==='docks'){
      source(243,-15);air(550,180,.64,3.44,.084);
      if(n%3===0){note(102,2.83,.074,0,99);note(151,2.69,.029,.1,147)}
    }else if(id==='market'){air(3410,1940,.9,1.41,.023);note(2150,.27,.014,.14);note(1660,.35,.019,.29)}
    else if(id==='warrens'||id==='suburbs'){air(120,94,7,3.6,.067);if(n%2)note(341,.76,.016,.13,203)}
    else if(id==='garden'){for(const f of [1174,1568,2349])note(f,2.6,.011,(f%5)*.12)}
    setTimeout(()=>pan.disconnect(),5500);
  },
  wade(k = 1) { if (!this.ctx) return; this.burst('bandpass', 750, 280, 1.1, 0.24, 0.09 * k); this.burst('highpass', 2600, 1500, 0.8, 0.14, 0.035 * k); },
  // Schedule only the current pulse. The next one follows the listener,
  // speeds up near detonation and can be cancelled by a Cryo shot.
  tankHiss(pan,k=1,delay=.35) {
    if(!this.ctx)return;
    const o=this.out(pan),t=this.now();
    this.burst('highpass',3200,5500,1.2,delay,.18*k,o);
    this.tone('square',delay<.2?1610:1320,1320,.071,.041*k,o,t);
  },
  tankBoom(p) {   // p: the tank's position; on top of the blast core's own explode(), a bigger one and a long low boom
    if (!this.ctx) return; const o = this.out(p, 18);
    this.explode(p, 1.3); this.tone('sine', 48, 18, 2.2, 1.17, o); this.burst('lowpass', 700, 40, 0.7, 2.6, 0.9, o);
    this.burst('bandpass', 400, 120, 1.5, 3.5, 0.32 * (0.3 + 0.7 * this.near(p, 90)), this.amb, this.now() + 0.3);   // the roar of the fire after
  },
  hazAmb(metroK, refK, dt) {
    if (!this.ctx || !this.amb) return; const c = this.ctx;
    if (!this.hz) {
      const s = this.noiseSrc(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 850; f.Q.value = 0.5;
      const gw = c.createGain(); gw.gain.value = 0; s.connect(f); f.connect(gw); gw.connect(this.amb); s.start();   // running water
      const o1 = c.createOscillator(), o2 = c.createOscillator(), hf = c.createBiquadFilter(), gh = c.createGain();   // the plant's hum, beating slowly
      o1.type = 'sawtooth'; o1.frequency.value = 50; o2.type = 'sine'; o2.frequency.value = 100.6; hf.type = 'lowpass'; hf.frequency.value = 240; gh.gain.value = 0;
      o1.connect(hf); o2.connect(hf); hf.connect(gh); gh.connect(this.amb); o1.start(); o2.start();
      const s2 = this.noiseSrc(), f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 3800; const gv = c.createGain(); gv.gain.value = 0; s2.connect(f2); f2.connect(gv); gv.connect(this.amb); s2.start();   // venting gas
      this.hz = { gw, gh, gv, drip: 1 };
    }
    const H = this.hz, t = this.now();
    paramTarget(H.gw.gain, 0.14 * metroK, t, 0.8); paramTarget(H.gh.gain, 0.05 * refK, t, 0.8); paramTarget(H.gv.gain, 0.018 * refK, t, 0.8);
    if (metroK > 0) { H.drip -= dt; if (H.drip <= 0) { H.drip = rand(0.2, 1.1); this.tone('sine', rand(1000, 1800), rand(500, 800), 0.08, 0.035, this.amb, t, 0.003); } }
  },
});
