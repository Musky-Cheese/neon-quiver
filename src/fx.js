/* ============================================================
   Particles, dynamic lights, floating damage numbers
   ============================================================ */
const MAXP = 5000;
// Reserve a tail for continuously burning sources, even if a chain detonation fills the simulation pool.
const FX_STRIDE = 12, FX_RESERVE = 256;
const PART = { n: 0, alive: 0, data: new Float32Array((MAXP + FX_RESERVE) * FX_STRIDE), p: [] };
const FX_SMOKE = 1, FX_FLAME = 2, FX_BALL = 3, FX_WAVE = 4, FX_ICE = 5, FX_BEAM = 6, FX_DROP = 6.25, FX_CHIP = 7, FX_GLASS = 8, FX_SPRAY = 9;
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
    if(p.blood&&p.y<p.floor){
      // Re-evaluate support at touchdown. Drops passing over an edge
      // keep falling instead of leaving a mark suspended in the air.
      const h=groundAt(p.x,p.z,p.floor-.296,.006);
      p.floor=h+.012;
      if(p.y<=p.floor){
        if(fxRand()<.165)addDecal(p.x,p.z,p.size*fxRange(3.2,6.1),h);
        p.alive=false;PART.alive--;continue;
      }
    }
    if (p.y < p.floor && p.grav > 0) {
      if(p.mode===FX_SPRAY){p.alive=false;PART.alive--;continue}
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
    if(p.mode===FX_SPRAY){
      // A short exposure along the trajectory. Independent of display Hz.
      const trace=-.0124;
      d[o+9]=trace*p.vx;d[o+10]=trace*p.vy;d[o+11]=trace*p.vz;
    }else if (p.ember && p.grav>5 && p.vx*p.vx+p.vy*p.vy+p.vz*p.vz>5) {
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
  // The standard shaft carries its own light pipe. A particle per
  // physics step would leave a stationary bright disc near the eye.
  if(!a.type)return;
  const dx=x-a.x, dy=y-a.y, dz=z-a.z, length=Math.hypot(dx,dy,dz);
  if (length<.01 || (a.x-PLAYER.x)**2+(a.z-PLAYER.z)**2>120**2) return;
  const rail=a.type===AT.PIERCE, split=a.type===AT.SCATTER, scan=a.type===AT.TRACER, frost=a.type===AT.FROST;
  const glow=ARROWS[a.type].glow, n=Math.max(1,Math.round(Math.min(8,length*1.6)*fxBudget()));
  {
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
  for (let i=0;i<n;i++) {
    const t=(i+fxRand())/n, px=a.x+t*dx, py=a.y+t*dy, pz=a.z+t*dz;
    if (frost) fxSmoke(px,py,pz,0,-.19,0,.39,.055,.56,FX_COLD,.32);
    else if (scan) fxBeam(px-.039,py,pz,.078,0,0,.019,.32,glow,.38);
    else {
      const p=emit(px,py,pz,fxRange(-.31,.31),fxRange(-.19,.31),fxRange(-.31,.31),.29,
        glow,.052,.28,1,.036,.54);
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
function inBasin(x,y,z){
  if(y<.931||y>1.041||WORLD.labGround)return false;
  const r2=x*x+z*z;
  return r2>1.314**2&&r2<3.48**2;
}
// Collision snapshots predate material tags. Match real glass panels in panel-local
// space at the hit only. Decorative panes never change the collision or stop a shot.
function fxSurface(hit,x,y,z) {
  if(hit?.fountain)return inBasin(x,y,z)?'water':'metal';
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
// Use the same confirmed contact for the visible reaction and the spatial
// source. Rain on the road still carries a short strike against the stone.
function groundResponse(spot,x,y,z,material){
  if(spot?.kind==='glass')return 'glass';
  if(material!=='asphalt'&&material!=='concrete')return material;
  const deck=spot?spot.ny>.76&&spot.y<.43:y<.09;
  if(!deck||WX.cover>.15||WX.wet<.53||THEME.rain<.18||shelteredAt(x,y,z))return material;
  return 'wet';
}
function fxStrike([x,y,z],dir,medium,power,stripped){
  const steel=medium==='plate',force=.47+.53*power;
  const count=(steel?stripped?19:12:9)*fxBudget();
  for(let i=0;i<count;i++){
    const v=force*(steel?fxRange(1.54,5.6):fxRange(.46,1.82));
    const s=fxRange(-1,1),a=fxRange(.19,.64);
    const dx=v*(s*dir[2]-dir[0]*a),dz=v*(-s*dir[0]-dir[2]*a);
    const dy=v*(fxRange(-.31,.91)-dir[1]*.43);
    if(steel&&i%3!==1){
      // A very short fan beyond the entry point. Clear the head before
      // the wearer plants his feet, even with a piercing arrow.
      const white=i%4===0?[4.36,3.87,2.61]:FX_SPARK;
      fxBeam(x,y,z,dx*.038,dy*.038,dz*.038,.013,.071,white,.89);
      fxEmber(x,y,z,dx,dy,dz,fxRange(.12,.29),fxRange(.017,.035),10,white);
    }else{
      const c=steel?i%2?[.41,.372,.31]:[.08,.09,.11]:i%3?[.039,.041,.045]:[.414,.371,.304];
      const p=fxChip(x,y,z,dx,dy,dz,c,fxRange(.012,.039),fxRange(.19,.45));
      if(!steel){p.drag=4.12;p.grav=3.41;p.a=.89}
    }
  }
  if(stripped)flashLight(x,y,z,[1.62,.893,.319],1.27,.058);
}
const FX_SPLASH=[.206,.326,.421],FX_GLINT=[.68,.889,.963];
function waterFleck(x,y,z,vx,vy,vz,glint){
  // A short, tapered droplet follows its actual velocity through the
  // frame. End on contact with the street, including on raised walkways.
  const life=Math.min(.43,vy*.201+.018);
  const p=emit(x,y+.022,z,vx,vy,vz,life,glint?FX_GLINT:FX_SPLASH,
    fxRange(.007,.018),9.81,.58,0,glint?.83:.73);
  p.mode=FX_SPRAY;p.floor=y+.001;
}
function fxSurfaceHit(x,y,z,dir,material) {
  if(material==='water'&&inBasin(x,y,z)){
    // A broad crown, with a narrower column over the head of the arrow.
    // The drop underneath is only a few centimetres, not a flooded road.
    disturbFilm(x,.992,z,dir[0],dir[2],-1.62);
    const n=41*fxBudget();
    for(let i=0;i<n;i++){
      const a=i*2.39996,column=i%4===0;
      const speed=fxRange(.41,1.39)*(column?.36:1);
      const push=column?.116:.634;
      const dx=Math.sin(a)*speed+dir[0]*push,dz=Math.cos(a)*speed+dir[2]*push;
      const up=(column?fxRange(2.28,3.02):fxRange(.41,2.04))-dir[1]*.377;
      waterFleck(x,.996,z,dx,up,dz,i%3===1);
    }
    return;
  }
  if(material==='wet'){
    disturbFilm(x,y,z,dir[0],dir[2],-1.27);
    const n=23*fxBudget();
    for(let i=0;i<n;i++){
      const a=i*2.4,r=fxRange(.25,1.5);
      const dx=Math.sin(a)*r+dir[0]*1.11,dz=Math.cos(a)*r+dir[2]*1.11;
      const dy=fxRange(.34,1.68)-dir[1]*.68;
      waterFleck(x,y,z,dx,dy,dz,i%3===0);
      if(i%4===0)fxChip(x,y,z,dx*.47,dy*.69,dz*.47,FX_CHIPS.asphalt,fxRange(.015,.042),.22);
    }
    return;
  }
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

/* ---------------- directional impact spray and contact marks ---------------- */
const FX_SANGUINE=[.143,.005,.006];
function impactDrop(x,y,z,vx,vy,vz,r,life,h){
  const p=emit(x,y,z,vx,vy,vz,life,FX_SANGUINE,r,9.81,.69,0,.89);
  const shade=fxRange(.61,1.43);
  p.r*=shade;p.g*=shade;p.b*=shade;
  p.blood=true;p.mode=FX_SPRAY;
  p.floor=(h??groundAt(x,z,y-.312,.006))+.012;
  return p;
}
function bloodBurst(x,y,z,dir,n,spread=1,scale=1){
  const k=fxBudget(),count=Math.ceil(n*.82*k),size=Math.sqrt(scale);
  const dx=dir?.[0]||0,dy=dir?.[1]||0,dz=dir?.[2]||0;
  const h=groundAt(x,z,y-.312,.006);
  for(let i=0;i<count;i++){
    const speed=fxRange(1.9,5.12)*spread*(fxRand()<.73?1:-.427);
    const wide=fxRange(.46,1.59)*spread;
    const r=fxRand();
    impactDrop(x,y,z,dx*speed+fxRange(-wide,wide),dy*speed+fxRange(-.54,1.98)*spread,
      dz*speed+fxRange(-wide,wide),(.0072+.017*r*r)*size,fxRange(.27,.83),h);
  }
  // A few low-opacity eddies follow the wound. Keep a clear sight line
  // to the actor whose pose describes the hit. No extra draw or atlas.
  const plumes=Math.ceil(n*k/19);
  for(let i=0;i<plumes;i++){
    const sp=fxRange(.61,1.63)*(i===1?-.47:1)*spread;
    const p=emit(x,y,z,dx*sp+fxRange(-.48,.48),dy*sp+fxRange(-.12,.53),dz*sp+fxRange(-.48,.48),
      fxRange(.18,.39),FX_SANGUINE,-fxRange(.14,.33)*size,.67,2.8,1.57,fxRange(.344,.562));
    p.mode=FX_SMOKE;p.seed=204+fxRand()*39;p.rise=true;
  }
}
const DECALS = [];
const DECAL_LIFE = 110;   // blood pools linger a lot longer before they fade (was 45s)
const DECAL_CAP = 150;    // and more of them can be on the ground at once (was 90)
function addDecal(x,z,r,surface){
  if (Math.abs(x-PLAYER.x)>75 || Math.abs(z-PLAYER.z)>75) return;
  const rr=clamp(r,.048,.19),rot=fxRand()*TAU;
  DECALS.push({ x, z, cover:shelteredAt(x,surface,z), wash:0, r: rr, rot, t: 0, v: Math.floor(fxRand() * 4), m: M4.trs(new Float32Array(16), x, Math.max(.035,surface+.006), z, -Math.PI / 2, rot, 0, rr * 2, rr * 2, 1) });   // placed once, drawn from this matrix
  if (DECALS.length > DECAL_CAP) DECALS.shift();
}
function updateDecals(dt) { for (let i = DECALS.length - 1; i >= 0; i--) { const d = DECALS[i]; d.t += dt;
    if(!d.cover)d.wash+=dt*wxRainK()*.047;
    if (d.t > DECAL_LIFE||d.wash>=1) DECALS.splice(i, 1); } }
const DECAL_TEX = [];
function makeDecalTextures() {
  for (let v = 0; v < 4; v++) {
    const cv=document.createElement('canvas');cv.width=cv.height=192;
    const x=cv.getContext('2d'),R=mulberry(31+v*17);
    // Capillary edges and satellite drops. Vary lobes, not just rotation.
    const stain=(cx,cy,r,aspect,angle,alpha,main)=>{
      const n=main?144:15,k=R()*TAU,p=R()*TAU;
      x.save();x.translate(cx,cy);x.rotate(angle);x.scale(1,aspect);
      const g=x.createRadialGradient(0,0,r*.31,0,0,r*1.33);
      g.addColorStop(0,'rgba(31,4,5,'+alpha+')');
      g.addColorStop(.64,'rgba(42,3,4,'+alpha*.93+')');
      g.addColorStop(1,'rgba(60,4,6,'+alpha*.42+')');
      x.fillStyle=g;x.beginPath();
      for(let j=0;j<n;j++){
        const a=j*TAU/n,edge=1+.137*Math.cos(3*a+k)+.091*Math.sin(7*a+p)
          +.046*Math.sin(13*a+p)+.035*Math.sin(21*a+k)+.13*(R()-.5);
        const u=r*edge*Math.cos(a),t=r*edge*Math.sin(a);
        if(j)x.lineTo(u,t);else x.moveTo(u,t);
      }
      x.closePath();x.fill();x.restore();
    };
    stain(96,96,46+R()*7,.68+R()*.28,R()*TAU,.94,true);
    for(let j=0;j<8;j++){
      const theta=TAU*R(),arm=34+R()*41,dx=Math.cos(theta),dy=Math.sin(theta);
      stain(96+dx*arm*.66,96+dy*arm*.66,.43*arm,.105+.19*R(),theta,.82,false);
      for(let i=0;i<10;i++){
        const d=arm*(.63+R()*.5),w=(R()-.5)*31;
        stain(96+d*dx-w*dy,96+d*dy+w*dx,.8+R()**3*4.3,.45+.54*R(),theta,.9,false);
      }
    }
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
  DEBRIS.push({ mesh, p: pos.slice(), v: vel.slice(), r: [fxRange(0, TAU), fxRange(0, TAU), 0], w: [fxRange(-9, 9), fxRange(-9, 9), fxRange(-9, 9)], s: scale, tint, skin, emit: emit || null, t: 0 });
  if (DEBRIS.length > 24) DEBRIS.shift();
}
function updateDebris(dt) {
  for (let i = DEBRIS.length - 1; i >= 0; i--) {
    const d = DEBRIS[i]; d.t += dt;
    if(d.shell){
      if(d.t>20)DEBRIS.splice(i,1);
      else stepHelmet(d,dt);
      continue;
    }
    d.v[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) { d.p[k] += d.v[k] * dt; d.r[k] += d.w[k] * dt; }
    const h=groundAt(d.p[0],d.p[2],d.p[1]-.297-Math.min(0,d.v[1])*dt,.016);
    if (d.p[1] < h+.04) { d.p[1] = h+.04; d.v[1] *= -0.3; d.v[0] *= 0.6; d.v[2] *= 0.6; for (let k = 0; k < 3; k++) d.w[k] *= 0.6; if (Math.abs(d.v[1]) < 0.3) d.v[1] = 0; }
    if(d.t<.51&&fxRand()<dt*12*fxBudget())
      impactDrop(...d.p,.3*d.v[0],-.086,.3*d.v[2],.011,.51,h);
    if (d.t > 20) DEBRIS.splice(i, 1);
  }
}
