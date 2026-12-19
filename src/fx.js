/* ============================================================
   Particles, dynamic lights, floating damage numbers
   ============================================================ */
const MAXP = 5000;
// Reserve a tail for continuously burning sources, even if a chain detonation fills the simulation pool.
const FX_STRIDE = 12, FX_RESERVE = 256;
const PART = { n: 0, alive: 0, data: new Float32Array((MAXP + FX_RESERVE) * FX_STRIDE), p: [] };
const FX_SMOKE = 1, FX_FLAME = 2, FX_BALL = 3, FX_WAVE = 4, FX_ICE = 5, FX_BEAM = 6, FX_DROP = 6.25, FX_CHIP = 7, FX_GLASS = 8;
// Independent dice. Changing the graphics preset must not roll the AI's or Splitter's random stream.
const fxRand = mulberry(0xf192ea);
const fxRange = (a, b) => a + (b - a) * fxRand();
const fxBudget = () => (SETTINGS.quality === 1 ? .48 : SETTINGS.quality === 2 ? .82 : 1) * (1 - .33 * PERF.pressure);
for (let i = 0; i < MAXP; i++) PART.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, r: 1, g: 1, b: 1, a: 1, size: 0.1, grav: 0, drag: 0, grow: 0, alive: false });
let _pi = 0;
function emit(x, y, z, vx, vy, vz, life, col, size, grav = 0, drag = 0, grow = 0, a = 1) {
  const p = PART.p[_pi]; _pi = (_pi + 1) % MAXP;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.r = col[0]; p.g = col[1]; p.b = col[2]; p.a = a;
  p.size = size; p.grav = grav; p.drag = drag; p.grow = grow; if (!p.alive) { p.alive = true; PART.alive++; } p.blood = false;
  p.mode = 0; p.seed = 0;p.floor=.03; p.ember = false; p.rise = false;
  return p;
}
function burst(x, y, z, n, col, speed, life, size, grav = 9, drag = 1, up = 0) {
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * TAU, s = Math.sqrt(1 - u * u), sp = speed * (0.3 + Math.random() * 0.7);
    emit(x, y, z, Math.cos(th) * s * sp, u * sp + up, Math.sin(th) * s * sp, life * (0.5 + Math.random() * 0.5), col, size * (0.6 + Math.random() * 0.8), grav, drag);
  }
}
function resetImpacts(){
  // Retry can arrive in the middle of a detonation. Retire the live
  // prefix and the lights together before taking another camera pose.
  for(const p of PART.p)p.alive=false;
  _pi=PART.n=PART.alive=DLIGHTS.length=FLOATS.length=ARCS.length=0;
  SHAKE.amt=0;GAME.hm.t=0;HOOK.aiming=false;
}
function updateParticles(dt) {
  let n = 0; const d = PART.data, P = PART.p, live = PART.alive; let seen = 0;
  for (let i = 0; i < MAXP && seen < live; i++) {   // stop once every live particle has been seen: the pool is mostly dead slots
    const p = P[i];
    if (!p.alive) continue;
    seen++;
    p.life -= dt; if (p.life <= 0) { p.alive = false; PART.alive--; continue; }
    p.vy -= p.grav * dt; const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k;
    if (p.rise) {
      const phase = p.seed + p.life * (p.ember ? 9 : 3);
      p.vx += ((WX.flowX ?? WX.wind + WX.gust) * .69 + Math.sin(phase) * .62) * dt;
      p.vz += ((WX.flowZ || 0) * .69 + Math.cos(phase * .81) * .58) * dt;
    }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < p.floor && p.grav > 0) {
      if (p.blood) { if (Math.random() < 0.3) addDecal(p.x, p.z, Math.abs(p.size) * rand(2.5, 5)); p.alive = false; PART.alive--; continue; }
      p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6;
    }
    p.size += p.grow * dt * Math.sign(p.size || 1);
    const t = p.life / p.max; const a = p.a * Math.min(1, t * 2.5);
    const o = n * FX_STRIDE; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.r; d[o + 4] = p.g; d[o + 5] = p.b; d[o + 6] = a; d[o + 7] = p.size;
    d[o + 8] = p.mode; d[o + 9] = p.seed; d[o + 10] = 1 - t; d[o + 11] = 1;
    if (p.ember) { d[o + 3] *= .15 + .85 * t; d[o + 4] *= t * t; d[o + 5] *= t * t * t; d[o + 7] *= .5 + .5 * t; }
    if (p.mode === FX_SMOKE) d[o + 6] = p.a * Math.min(1, (1 - t) * 6) * t * Math.sqrt(t);
    if (p.mode === FX_WAVE) { d[o + 7] *= 1 - t * t * t; d[o + 6] = p.a * t; }
    if (p.mode === FX_BALL) d[o + 7] *= 1 - t ** 8;
    if (p.ember && p.grav>5 && p.vx*p.vx+p.vy*p.vy+p.vz*p.vz>5) {
      d[o+7] *= .46; d[o+8] = FX_BEAM;
      d[o+9] = -.033*p.vx; d[o+10] = -.033*p.vy; d[o+11] = -.033*p.vz;
    } else if (p.mode === FX_BEAM) {
      d[o+9] = p.dx; d[o+10] = p.dy; d[o+11] = p.dz;
      d[o+6] *= t;
    }
    n++;
  }
  PART.n = n;
}
// A smoke puff's seed moves the noise independently of its neighbours. The colour is
// its unlit soot / vapour tint. The fragment shader adds firelight near its base.
const FX_SOOT = [.043, .038, .041], FX_COLD = [.44, .72, .86], FX_SPARK = [5.6, 2.1, .39];
function fxSmoke(x, y, z, vx, vy, vz, life, size, spread, tint = FX_SOOT, alpha = .55) {
  const p = emit(x,y,z,vx,vy,vz,life,tint,-size,-.17,.48,spread,alpha);
  p.mode = FX_SMOKE; p.rise = true; p.seed = fxRand() * 80;
}
// Steam and exhaust share the smoke renderer, with a distinct phase band
// for water vapour. Use separate random numbers so weather and quality
// cannot change the sequence of attacks.
function fxVapour(x,y,z,vx,vy,vz,life,size,spread,tint,opacity,swirl=true){
  const p=emit(x,y,z,vx,vy,vz,life,tint,-size,-.08,swirl?.61:.86,spread,opacity);
  p.mode=FX_SMOKE;p.rise=swirl;p.seed=96+fxRand()*65;
}
function fxEmber(x, y, z, vx, vy, vz, life, size, grav, col = FX_SPARK) {
  const p = emit(x,y,z,vx,vy,vz,life,col,size,grav,.54);
  p.seed = fxRand() * 80; p.ember = true; p.rise = grav < 2;
}
function fxWave(x,y,z,r,life,c,alpha=1) {
  emit(x,y,z,0,0,0,life,c,2*r,0,0,0,alpha).mode = FX_WAVE;
}
function fxBeam(x,y,z,dx,dy,dz,w,life,c,a=1) {
  const p=emit(x,y,z,0,0,0,life,c,w,0,0,0,a);
  p.mode=FX_BEAM; p.dx=dx; p.dy=dy; p.dz=dz;
}
function fxChip(x,y,z,vx,vy,vz,tint,size,life) {
  const p=emit(x,y,z,vx,vy,vz,life,tint,size,9.8,.73);
  p.mode=FX_CHIP; p.seed=fxRand()*TAU;
  return p;
}
function fxDetonate(x,y,z,r,fuel=false) {
  const k=fxBudget(), range=Math.hypot(PLAYER.x-x,PLAYER.z-z);
  if (range>128) return;
  const scale=Math.min(1,r/5)*k*(range > 38 ? .5 : 1), color=fuel?[3.6,1.6,.39]:[3.5,.62,2.68];
  // First frame has the characteristic plasma spike. Its visible pressure front
  // runs over the surface below, never projected down onto a street from a roof.
  flashLight(x,y+.43,z,color,4+r,.095);
  flashLight(x,y+.81,z,[3.1,.86,.16],4+r*1.93,.51,r*.89);
  const floor=groundAt(x,z,y,.08);
  if (Math.abs(y-floor)<r) {
    const foot=Math.sqrt(Math.max(0,r*r-(y-floor)**2));
    fxWave(x,floor+.098,z,foot,.41,color,.55);
    if (r>3) fxWave(x,floor+.09,z,.79*foot,.49,[1.14,.58,.21],.38);
    for (let i=0;i<9*scale;i++) {
      const a=TAU*fxRand(), v=fxRange(1.1,2.7)*foot;
      fxSmoke(x,floor+.14,z,Math.cos(a)*v,.15,Math.sin(a)*v,.52,.16*r,.44*r,[.124,.108,.103],.43);
    }
  }
  const lobes=1+Math.ceil(7*scale);
  for (let i=0;i<lobes;i++) {
    const a=TAU*i/lobes, speed=i ? fxRange(.94,2.4)*r : 0;
    const dx=Math.sin(a)*speed,dz=Math.cos(a)*speed,vy=fxRange(.28,1.83)*r;
    const p=emit(x,y,z,dx,vy,dz,fxRange(.48,.72),FX_SPARK,r*(i?fxRange(.65,1.08):1.34),-.7,4.8,.51,.97);
    p.seed=fxRand()*64; p.mode=FX_BALL;
    fxSmoke(x,y+.22,z,dx*.29,vy*.33,dz*.29,fxRange(2.2,3.25),r*.81,r*.26,FX_SOOT,.8);
  }
  for (let i=0;i<72*scale;i++) {
    const a=fxRand()*TAU, v=r*fxRange(.77,3.5), dx=Math.cos(a)*v, dz=Math.sin(a)*v, vy=fxRange(-.55,2.8)*r;
    fxEmber(x,y,z,dx,vy,dz,fxRange(.35,1.11),fxRange(.027,.084),7.45);
    if (i%3===0) fxChip(x,y,z,dx*.76,vy*.84,dz*.76,[.088,.066,.055],fxRange(.056,.154),fxRange(.66,1.42));
    if (i%4===0) fxBeam(x,y,z,dx*.24,vy*.24,dz*.24,.039,.21,color,.75);
  }
}
function fxFireAir(x, y, z, s, dt, heavy = false) {
  const d2 = (PLAYER.x-x)**2 + (PLAYER.z-z)**2;
  if (d2 > (heavy ? 260**2 : 54**2)) return;
  const near = d2 < 26**2, k = fxBudget() * dt * (near ? 1 : heavy ? .7 : .42);
  if (fxRand() < k * (heavy ? 13 : 8)) {
    fxSmoke(x+fxRange(-.14,.14)*s, y+.39*s, z+fxRange(-.14,.14)*s,
      (WX.flowX??WX.wind+WX.gust)*.51+fxRange(-.22,.22), fxRange(.93,1.47)*Math.sqrt(s),
      (WX.flowZ||0)*.51+fxRange(-.21,.21),
      fxRange(2.6,4.5),fxRange(.55,.86)*s,fxRange(.57,.9)*Math.sqrt(s),FX_SOOT,heavy ? .88 : .72);
  }
  if (!near && !(heavy && d2<60**2)) return;
  const pop = fxRand() < k * .56, n = pop ? 5 : fxRand() < k * 11 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const v = pop ? 1.3 : .39;
    fxEmber(x+fxRange(-.17,.17)*s,y+.11*s,z+fxRange(-.17,.17)*s,fxRange(-v,v)+(WX.flowX??WX.wind+WX.gust)*.44,
      fxRange(1.1,3.8)*Math.sqrt(s),fxRange(-v,v)+(WX.flowZ||0)*.44,
      pop?fxRange(.43,1.1):fxRange(.84,2.3),fxRange(.018,.044)*Math.sqrt(s),pop?5.2:-.4);
  }
}
function fxCombustion(time, cam, fov, aspect) {
  // The vertex shader anchors each tongue to the world, even when looking down into a barrel.
  // Emit render-only quads after the simulated prefix. No mutation of pool state at render time.
  let n = PART.n;
  const d = PART.data, heat = FX_HEAT.value;
  heat.set(0,0,0,0);
  let nearest = 28**2;
  function quad(x,y,z,w,h,mode,seed,alpha,lean,leanZ=0) {
    if (n >= MAXP + FX_RESERVE) return;
    const i = n++ * FX_STRIDE;
    d[i]=x; d[i+1]=y; d[i+2]=z; d[i+3]=1; d[i+4]=1; d[i+5]=1; d[i+6]=alpha; d[i+7]=w;
    // Fire has procedural colour. Use its spare red component for crosswind.
    if(mode===FX_FLAME)d[i+3]=leanZ;
    d[i+8]=mode; d[i+9]=seed; d[i+10]=lean; d[i+11]=h;
  }
  function heatAt(x,y,z,h,ratio,d2) {
    if (SETTINGS.quality===1 || PERF.pressure>=.67 || d2>=nearest || d2<=.9) return;
    const p=toScreen(x,y,z,1,1,false);   // heat haze is applied before the lens
    if (!p || p[0]<-.1 || p[0]>1.1 || p[1]<-.1 || p[1]>1.1) return;
    const u=x-cam[0],v=y-cam[1],w=z-cam[2];
    if (rayWorld(...cam,u,v,w,Math.hypot(u,v,w)-.18)!==null) return;
    const sy=Math.min(.22,h/(2*Math.tan(fov*Math.PI/360)*p[2]));
    if (sy>.012) { heat.set(p[0],p[1],sy*ratio/aspect,sy); nearest=d2; }
  }
  function plume(x, y, z, w, h, seed, alpha = 1, hot = true) {
    const dx=x-cam[0], dy=y-cam[1], dz=z-cam[2], d2=dx*dx+dy*dy+dz*dz;
    if (d2 > (h > 4 ? 300**2 : 74**2)) return;
    const drift=.175+.029*Math.sin(time*4.1+seed);
    const lean=clamp((WX.flowX??WX.wind+WX.gust)*drift,-.43,.43),leanZ=clamp((WX.flowZ||0)*drift,-.43,.43);
    const k = .99 + .07*Math.sin(time*9.8+seed) + .041*Math.sin(time*15.2+seed*2);
    quad(x,y,z,w,k*h,FX_FLAME,seed,alpha,lean,leanZ);
    if (SETTINGS.quality > 1 && d2 < 22**2 && hot) {
      const a = seed * .91;
      quad(x+Math.cos(a)*w*.14,y,z+Math.sin(a)*w*.14,w*.64,h*(1.26-k*.5),FX_FLAME,seed+17.3,.68*alpha,lean*.8,leanZ*.8);
    }
    if (hot && alpha>.4) heatAt(x+lean*h,y+h*.98,z+leanZ*h,h*.43,.71,d2);
  }
  for (const light of DLIGHTS) if (light.heat) {
    const k=light.life/light.max, [x,y,z]=light.p;
    heatAt(x,y+light.heat*(1-k)*.43,z,light.heat*Math.sqrt(k),1.15,(x-cam[0])**2+(y-cam[1])**2+(z-cam[2])**2);
  }
  // Match the waterAt() intersection even when Cryo lands on the dry bank.
  // Use the four unused colour channels as local clipping bounds for ice.
  for (const c of HAZ.ice) if (c.r>0 && (c.x-cam[0])**2 + (c.z-cam[2])**2 < 80**2) {
    for (const f of WORLD.floods) {
      if (c.x+c.r<f.x0 || c.x-c.r>f.x1 || c.z+c.r<f.z0 || c.z-c.r>f.z1 || n>=MAXP+FX_RESERVE) continue;
      const i=n*FX_STRIDE;
      quad(c.x,.071,c.z,c.r*2,1,FX_ICE,c.x*.7+c.z,.84,Math.min(1,(14-c.t)*3.5));
      d[i+3]=(f.x0-c.x)/c.r; d[i+4]=(f.x1-c.x)/c.r;
      d[i+5]=(f.z0-c.z)/c.r; d[i+6]=(f.z1-c.z)/c.r;
    }
  }
  for (const f of nearbyWorld('fires',cam[0],cam[2],56))
    plume(f.x,f.y-.053,f.z,.87,1.22,f.x*1.7+f.z*3.1);
  for (const f of WORLD.flares) plume(f[0],f[1]-.2,f[2],4.9,9.8,f[0]+f[2]);
  for (const t of WORLD.tanks) if (!t.alive && t.burnT>0) {
    const k = Math.min(1,t.burnT/6);
    plume(t.x,1.38,t.z,3.8,4.8*k,t.x,k);
  }
  for (const f of FIRES) {
    const k = Math.min(1,f.t*1.5);
    plume(f.x,.01,f.z,1.82,1.51*k,f.z+f.x,k);
  }
  for (const z of ZOMBIES) if (z.burn>0 && z.b) {
    const k = Math.min(1,z.burn*2.7), s = z.scale;
    plume(z.b[0],z.b[1]-.23*s,z.b[2],.9*s,1.11*s,z.seed,.87*k,false);
    if (SETTINGS.quality > 1 && !z.dead) plume(z.a[0],z.a[1]-.23*s,z.a[2],.84*s,.85*s,z.seed+2,.82*k,false);
  }
  return sakuraHearthFX(cam, time, n);
}
// Every ribbon ends at the resolved collision, never at a predicted point behind it.
function fxTrail(a, x, y, z) {
  const dx=x-a.x, dy=y-a.y, dz=z-a.z, length=Math.hypot(dx,dy,dz);
  if (length<.01 || (a.x-PLAYER.x)**2+(a.z-PLAYER.z)**2>120**2) return;
  const rail=a.type===AT.PIERCE, split=a.type===AT.SCATTER, scan=a.type===AT.TRACER, frost=a.type===AT.FROST;
  const glow=ARROWS[a.type].glow, n=Math.max(1,Math.round(Math.min(8,length*1.6)*fxBudget()));
  if (a.type) {
    const w=rail ? .062 : split ? .027 : .036;
    fxBeam(a.x,a.y,a.z,dx,dy,dz,w,rail ? .23 : .125,glow,rail ? .67 : .34);
    if (rail && SETTINGS.quality>1) {
      fxBeam(a.x,a.y,a.z,dx,dy,dz,w*.41,.108,[4.7,5,5.4],.76);
      const L=upLv('piercer');
      if (L>1 && a.age>.03) for (let i=0;i<n;i++) {
        const t=i/n, r=a.age*63+t*3;
        const vx=Math.cos(r)*.15, vz=Math.sin(r)*.15;
        fxBeam(a.x+dx*t+vx,a.y+dy*t+vz,a.z+dz*t,dx*.55/n,dy*.55/n,dz*.55/n,.018,.185,glow,.34);
        if (L>2) fxBeam(a.x+dx*t-vx,a.y+dy*t-vz,a.z+dz*t,dx*.55/n,dy*.55/n,dz*.55/n,.018,.185,glow,.34);
      }
    }
  }
  for (let i=0;i<(a.type?n:1);i++) {
    const t=(i+fxRand())/(a.type?n:1), px=a.x+t*dx, py=a.y+t*dy, pz=a.z+t*dz;
    if (frost) fxSmoke(px,py,pz,0,-.19,0,.39,.055,.56,FX_COLD,.32);
    else if (scan) fxBeam(px-.039,py,pz,.078,0,0,.019,.32,glow,.38);
    else {
      const p=emit(px,py,pz,fxRange(-.31,.31),fxRange(-.19,.31),fxRange(-.31,.31),a.type ? .29 : .18,
        glow,a.type ? .052 : .037,.28,1,.036,a.type ? .54 : .22);
      if (split) p.ember=true;
    }
  }
}
function fxFan(a, rx, rz) {
  const g=ARROWS[AT.SCATTER].glow;
  flashLight(a.x,a.y,a.z,[1.41,.69,.24],2.3,.096);
  for (let i=0;i<2*a.split;i++) {
    const k=i*TAU/(a.split*2), c=Math.cos(k), s=Math.sin(k);
    fxChip(a.x,a.y,a.z,rx*c*3.2,s*2.5+.51,rz*c*3.2,[1.44,.73,.28],.082,.37);
    fxBeam(a.x,a.y,a.z,rx*c*.25,s*.25,rz*c*.25,.019,.145,g,.8);
  }
}
function fxPierce(x,y,z,dir,through) {
  const g=ARROWS[AT.PIERCE].glow, k=through?1:-1;
  flashLight(x,y,z,g,3.4,.096);
  for (let i=0;i<14*fxBudget();i++) {
    const sp=fxRange(2.9,9.1)*k;
    const vx=dir[0]*sp+fxRange(-1.8,1.8),vy=dir[1]*sp+fxRange(-.8,2.1),vz=dir[2]*sp+fxRange(-1.8,1.8);
    fxBeam(x,y,z,vx*.074,vy*.074,vz*.074,.017,.126,g,.73);
    emit(x,y,z,vx,vy,vz,.35,g,.046,4.4,1.6);
  }
}
function fxDischarge(x,y,z) {
  const c=ARROWS[AT.SHOCK].glow;
  for (let k=0;k<10*fxBudget();k++) {
    const dx=fxRange(-3.7,3.7),dy=fxRange(-1.4,4.7),dz=fxRange(-3.7,3.7);
    fxBeam(x,y,z,dx*.088,dy*.088,dz*.088,.014,.12,c);
    emit(x,y,z,dx,dy,dz,.35,c,.058,9.3,1.19);
  }
}
function fxCrystalBurst(x,y,z,k) {
  for (let i=0;i<k*fxBudget();i++) {
    const a=fxRand()*TAU,v=fxRange(.74,3.61);
    fxChip(x,y,z,Math.sin(a)*v,fxRange(.21,2.83),Math.cos(a)*v,[.72,1.62,2.31],fxRange(.056,.169),fxRange(.5,.83));
    if (i%3===0) fxSmoke(x,y,z,Math.sin(a)*v*.61,-.31,Math.cos(a)*v*.61,1.09,.48,.59,FX_COLD,.49);
  }
}
// Collision snapshots predate material tags. Match real glass panels in panel-local
// space at the hit only. Decorative panes never change the collision or stop a shot.
function fxSurface(hit,x,y,z) {
  if (hit?.surface) return hit.surface;
  if (!hit) {
    if (waterAt(x,z)) return 'water';
    if (HAZ.ice.some(c=>(x-c.x)**2+(z-c.z)**2<c.r*c.r) &&
      WORLD.floods.some(f=>x>f.x0&&x<f.x1&&z>f.z0&&z<f.z1)) return 'ice';
    return 'asphalt';
  }
  for (const {m,broken} of WORLD.glass) {
    if(broken)continue;
    const dx=x-m[12],dy=y-m[13],dz=z-m[14];
    if (Math.abs(dx)>Math.abs(m[0])*.5+Math.abs(m[4])*.5+Math.abs(m[8])*.5+.16 ||
        Math.abs(dz)>Math.abs(m[2])*.5+Math.abs(m[6])*.5+Math.abs(m[10])*.5+.16) continue;
    let inside=true;
    for (let j=0;j<=8;j+=4) {
      const d=m[j]**2+m[j+1]**2+m[j+2]**2;
      if (Math.abs(dx*m[j]+dy*m[j+1]+dz*m[j+2])>d*.5+.16*Math.sqrt(d)) { inside=false; break; }
    }
    if (inside) return 'glass';
  }
  if (hit.r) {
    if (hit.x===0 && hit.z===0 || WORLD.propSpots.some(p=>p.x===hit.x && p.z===hit.z)) return 'concrete';
    return 'metal';
  }
  return 'concrete';
}
const FX_CHIPS = {asphalt:[.051,.054,.061], concrete:[.34,.32,.29], wood:[.52,.29,.13],
  glass:[.51,1.22,1.48], metal:[.19,.21,.24], ice:[.86,1.46,1.77]};
function fxSurfaceHit(x,y,z,dir,material) {
  const wet=material==='water', metal=material==='metal', wood=material==='wood', glass=material==='glass'||material==='ice';
  const k=fxBudget(), tint=FX_CHIPS[material];
  if (wet) fxWave(x,.084,z,.81,.56,[.24,.46,.61]);
  else if (!metal&&!glass) {
    const dust=wood?[.19,.126,.061]:material==='asphalt'?[.099,.104,.11]:[.29,.276,.253];
    for (let i=0;i<4*k;i++) fxSmoke(x,y,z,-dir[0]*fxRand(),fxRand()*.6,-dir[2]*fxRand(),.68,.18,.92,dust,.32);
  }
  for (let i=0;i<(wet?21:metal?15:10)*k;i++) {
    const s=fxRange(1.12,metal?5.3:3.4), d=wet ? .27 : 1;
    const dx=(fxRange(-.82,.82)-dir[0]*d)*s,dy=(fxRange(-.35,1.11)-dir[1]*d)*s,dz=(fxRange(-.82,.82)-dir[2]*d)*s;
    if (wet) emit(x,.064,z,dx*.48,Math.abs(dy)+.26,dz*.48,.49,[.54,.85,1.06],fxRange(.033,.075),9.8,1.22);
    else if (metal && i%4!==0) {
      fxBeam(x,y,z,dx*.068,dy*.068,dz*.068,.022,.14,FX_SPARK,.79);
      fxEmber(x,y,z,dx,dy,dz,fxRange(.21,.69),fxRange(.031,.056),8);
    } else {
      const chip=fxChip(x,y,z,dx,dy,dz,tint,fxRange(.039,wood||glass ? .132 : .076),fxRange(.27,.68));
      if(material==='glass'){chip.mode=FX_GLASS;chip.a=.556}
    }
  }
}
function fxFrostAmount(z,time) {
  if (!(z.chill>0)) return 0;
  const grow=clamp((time-(z.frostStart ?? time-.25))/.23,0,1);
  return Math.min(1,z.chill/.37) * (.21+.79*grow) * (z.chillK<=0 ? .96 : .61);
}
function fxFrostShards(z,time) {
  const k=fxFrostAmount(z,time);
  if (k<.17 || z.dead || (z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2>30**2) return;
  const n=SETTINGS.quality===1 ? 4 : z.chillK<=0 ? 13 : 7;
  for (let i=0;i<n;i++) {
    const h=i%3===1 ? z.a : z.b, a=z.seed+i*2.4;
    const r=(i%2===0 ? .196 : .143)*z.scale, s=Math.cos(a)*r, t=Math.sin(a)*r;
    const x=h[0]+s,y=h[1]+.068*Math.sin(a*2),p=h[2]+t;
    const len=(.39+.31*Math.sin(i*4.18))*k;
    const m=M4.align(poolM(),x,y,p,x+s*len*2,y+(.29+len*.54)*z.scale*k*.58,p+t*len*2,.098*k*z.scale,.064*k*z.scale);
    drawItem(MESH.cone,m,[.44,.68,.78],[.071,.35,.55]);
  }
}
// particle + rain GPU objects live in r3.js
const RAIN_N = 2600;

// dynamic lights (short-lived flashes + attached)
const DLIGHTS = [];
function flashLight(x, y, z, col, r, life, heat = 0) { DLIGHTS.push({ p: [x, y, z], c: col, r, life, max: life, heat }); }
function updateLights(dt) { for (let i = DLIGHTS.length - 1; i >= 0; i--) { DLIGHTS[i].life -= dt; if (DLIGHTS[i].life <= 0) DLIGHTS.splice(i, 1); } }

// floating texts (screen-projected)
const FLOATS = [];
function floatText(x, y, z, text, color, size = 1, life = 0.9) { FLOATS.push({ x, y, z, text, color, size, life, max: life, vy: 1.4 }); if (FLOATS.length > 40) FLOATS.shift(); }
function updateFloats(dt) { for (let i = FLOATS.length - 1; i >= 0; i--) { const f = FLOATS[i]; f.life -= dt; f.y += f.vy * dt; f.vy *= 0.96; if (f.life <= 0) FLOATS.splice(i, 1); } }

// camera shake
const SHAKE = { amt: 0 };
function shake(a) { SHAKE.amt = Math.min(1.2, SHAKE.amt + a); }

/* ---------------- gore: dark blood (alpha-blended particles) + ground decals ---------------- */
function bloodBurst(x, y, z, dir, n, spread = 1, scale = 1) {
  for (let i = 0; i < n; i++) {
    const sp = rand(1.5, 5) * spread;
    const back = Math.random() < 0.65 ? 1 : -0.6; // most spray exits along the arrow's path
    const vx = (dir ? dir[0] * sp * back : 0) + rand(-1.6, 1.6) * spread, vy = rand(-0.5, 2.5) * spread, vz = (dir ? dir[2] * sp * back : 0) + rand(-1.6, 1.6) * spread;
    const c = rand(0.55, 1);
    const p = emit(x, y, z, vx, vy, vz, rand(0.5, 1.1), [0.32 * c, 0.02 * c, 0.02 * c], -rand(0.03, 0.08) * scale, 9.8, 0.6, 0, 1);
    p.blood = true;
  }
  for (let i = 0; i < Math.ceil(n / 4); i++) emit(x, y, z, rand(-0.4, 0.4), rand(-0.1, 0.4), rand(-0.4, 0.4), rand(0.3, 0.6), [0.22, 0.015, 0.015], -rand(0.12, 0.22) * scale, 0.5, 2, 0.5, 0.8); // mist
}
const DECALS = [];
const DECAL_LIFE = 110;   // blood pools linger a lot longer before they fade (was 45s)
const DECAL_CAP = 150;    // and more of them can be on the ground at once (was 90)
function addDecal(x, z, r) {
  if (Math.abs(x-PLAYER.x)>75 || Math.abs(z-PLAYER.z)>75) return;
  const rr = clamp(r, 0.08, 1.4), rot = Math.random() * TAU;
  const surface=groundAt(x,z,.06,.006);
  DECALS.push({ x, z, cover:shelteredAt(x,surface,z), wash:0, r: rr, rot, t: 0, v: Math.floor(Math.random() * 4), m: M4.trs(new Float32Array(16), x, Math.max(.035,surface+.006), z, -Math.PI / 2, rot, 0, rr * 2, rr * 2, 1) });   // placed once, drawn from this matrix
  if (DECALS.length > DECAL_CAP) DECALS.shift();
}
function updateDecals(dt) { for (let i = DECALS.length - 1; i >= 0; i--) { const d = DECALS[i]; d.t += dt;
    if(!d.cover)d.wash+=dt*wxRainK()*.047;
    if (d.t > DECAL_LIFE||d.wash>=1) DECALS.splice(i, 1); } }
const DECAL_TEX = [];
function makeDecalTextures() {
  for (let v = 0; v < 4; v++) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    const R = mulberry(31 + v * 17);
    const blob = (cx, cy, r, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(42,2,2,${a})`); g.addColorStop(0.7, `rgba(34,2,2,${a * 0.9})`); g.addColorStop(1, "rgba(25,1,1,0)"); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
    blob(64, 64, 30 + R() * 10, 0.95);
    for (let i = 0; i < 14; i++) { const a = R() * TAU, d = 20 + R() * 36; blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 3 + R() * 9, 0.9); }
    for (let i = 0; i < 5; i++) { const a = R() * TAU; x.strokeStyle = 'rgba(38,2,2,0.8)'; x.lineWidth = 2 + R() * 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * (40 + R() * 20), 64 + Math.sin(a) * (40 + R() * 20)); x.stroke(); }
    DECAL_TEX.push(canvasTex(cv));
  }
  const sole=document.createElement('canvas'); sole.width=64;sole.height=128;
  const c=sole.getContext('2d');c.fillStyle='rgba(64,4,7,.81)';
  for(const [y,w,h] of [[41,24,36],[96,18,22]]){
    c.beginPath();c.ellipse(32,y,w,h,.045,0,TAU);c.fill();
  }
  for(let i=0;i<11;i++)c.clearRect(6,9+10*i,52,2.8);
  DECAL_TEX.push(canvasTex(sole));
}

/* ---------------- debris: jaws, helmets knocked off by headshots ---------------- */
const DEBRIS = [];
function spawnDebris(mesh, pos, vel, scale, tint, skin, emit) {
  DEBRIS.push({ mesh, p: pos.slice(), v: vel.slice(), r: [rand(0, TAU), rand(0, TAU), 0], w: [rand(-9, 9), rand(-9, 9), rand(-9, 9)], s: scale, tint, skin, emit: emit || null, t: 0 });
  if (DEBRIS.length > 24) DEBRIS.shift();
}
function updateDebris(dt) {
  for (let i = DEBRIS.length - 1; i >= 0; i--) {
    const d = DEBRIS[i]; d.t += dt;
    d.v[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) { d.p[k] += d.v[k] * dt; d.r[k] += d.w[k] * dt; }
    if (d.p[1] < 0.04) { d.p[1] = 0.04; d.v[1] *= -0.3; d.v[0] *= 0.6; d.v[2] *= 0.6; for (let k = 0; k < 3; k++) d.w[k] *= 0.6; if (Math.abs(d.v[1]) < 0.3) d.v[1] = 0; }
    if (d.t < 1 && Math.random() < dt * 25) { const p = emit(d.p[0], d.p[1], d.p[2], 0, 0, 0, 0.8, [0.3, 0.02, 0.02], -0.035, 9.8, 0.5); p.blood = true; }
    if (d.t > 20) DEBRIS.splice(i, 1);
  }
}
