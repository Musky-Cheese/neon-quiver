// Steam volumes for street drains. Reuse the sunlight pass's primary
// ray, depth, target and bilateral gather. No extra scene draw or copies.
const STEAM_MAX=8;
const STEAM={
  // R8, sixty 56 × 80 × 48 density fields tiled 4 × 3 × 5.
  state:'idle',
  site:Array.from({length:STEAM_MAX},()=>new THREE.Vector4()),
  light:Array.from({length:STEAM_MAX},()=>new THREE.Vector4()),
  count:uniform(0,'int').setGroup(renderGroup),
  gust:uniform(new THREE.Vector2()),
  active:[]
};
STEAM.place=uniformArray(STEAM.site,'vec4').setGroup(renderGroup);
STEAM.colour=uniformArray(STEAM.light,'vec4').setGroup(renderGroup);
function steamVolume(data){
  const tex=data?new THREE.Data3DTexture(data,224,240,240):new THREE.Data3DTexture(new Uint8Array(1),1,1,1);
  tex.format=THREE.RedFormat;
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
STEAM.volume=THREE.TSL.texture3D(steamVolume());
async function loadSteam(){
  if(STEAM.state!=='idle')return;
  if(!window.DecompressionStream){STEAM.state='fallback';return}
  STEAM.state='loading';
  try{
    const r=await fetch('baked/steam.bin?v='+STEAM_VER);
    if(!r.ok)throw Error('HTTP '+r.status);
    const stream=r.body.pipeThrough(new DecompressionStream('gzip'));
    const data=new Uint8Array(await new Response(stream).arrayBuffer());
    if(data.length!==224*240*240)throw Error('Wrong size');
    const tex=steamVolume(data);
    tex.onUpdate=releaseStaticPixels;
    STEAM.volume.value=tex;
    STEAM.state='ready';
  }catch{
    STEAM.state='fallback';
  }
}
STEAM.points=Array.from({length:STEAM_MAX},()=>new THREE.Vector4());
STEAM.axes=Array.from({length:STEAM_MAX},()=>new THREE.Vector4());
STEAM.push=Array.from({length:STEAM_MAX},()=>new THREE.Vector2());
STEAM.cut=uniformArray(STEAM.points,'vec4').setGroup(renderGroup);
STEAM.axis=uniformArray(STEAM.axes,'vec4').setGroup(renderGroup);
STEAM.motion=uniformArray(STEAM.push,'vec2').setGroup(renderGroup);
const STEAM_WAKE=.46;
function resetSteam(){
  STEAM.cuts=new WeakMap();
  STEAM.flow=new WeakMap();
}
resetSteam();
// This is fed the finite, swept segment. Stop precisely where the
// arrow stops. No disturbance on the far side of a wall or victim.
function stirSteam(a,x,y,z){
  if(!a.flight||STEAM.state!=='ready'||SETTINGS.quality<2||Math.min(y,a.y)>3.4)return;
  const dx=x-a.x,dy=y-a.y,dz=z-a.z,d2=dx*dx+dy*dy+dz*dz;
  if(d2<1e-8)return;
  for(const s of WORLD.steam){
    if(s[1]>.85||Math.abs(s[0]-x)>3+Math.abs(dx)||Math.abs(s[2]-z)>3+Math.abs(dz))continue;
    const u=clamp(((s[0]-a.x)*dx+(1-a.y)*dy+(s[2]-a.z)*dz)/d2,0,1);
    if((a.x+dx*u-s[0])**2+(a.z+dz*u-s[2])**2>2.5)continue;
    let w=STEAM.cuts.get(s);
    const token=(a.wake??={});
    if(w?.owner!==token){
      w={owner:token,x:a.x,y:a.y,z:a.z,at:GAME.time};
      STEAM.cuts.set(s,w);
    }
    w.dx=x-w.x;w.dy=y-w.y;w.dz=z-w.z;
    w.length=Math.hypot(w.dx,w.dy,w.dz);
  }
}
// A passing body draws the column with it. The grate stays fixed.
// Integrate on simulation time, including frames that do not render.
function pushSteam(s,dt){
  let f=STEAM.flow.get(s),x=0,z=0;
  const wake=p=>{
    if(p.dead||p.y>1.22||Math.abs(p.x-s[0])>1.3||Math.abs(p.z-s[2])>1.3)return;
    const r=(p.x-s[0])**2+(p.z-s[2])**2;
    const k=.157*Math.max(0,1-r/1.69)**2;
    x+=((p.mvx||0)+(p.vx||0))*k;
    z+=((p.mvz||0)+(p.vz||0))*k;
  };
  wake(PLAYER);
  for(const enemy of ZOMBIES)wake(enemy);
  if(!f){
    if(!x&&!z)return;
    STEAM.flow.set(s,f=new THREE.Vector2());
  }
  const amount=1-Math.exp(-dt*(x||z?13:5.32));
  f.x+=(x-f.x)*amount;f.y+=(z-f.y)*amount;
  if(f.lengthSq()>.36)f.setLength(.6);
  if(!x&&!z&&f.lengthSq()<1e-7)STEAM.flow.delete(s);
}
function steamMotion(s,i){
  const gust=STEAM.push[i],cut=STEAM.points[i],axis=STEAM.axes[i];
  const f=STEAM.flow.get(s);
  if(f)gust.copy(f);else gust.set(0,0);
  const w=STEAM.cuts.get(s),t=GAME.time;
  if(!w||t-w.at<0||t-w.at>=STEAM_WAKE||w.length<1e-5){
    cut.set(0,0,0,-1);axis.set(0,0,0,0);
    return;
  }
  const age=t-w.at;
  cut.set(w.x+age*WX.flowX*.76,w.y+age*.81,w.z+age*WX.flowZ*.76,age/STEAM_WAKE);
  axis.set(w.dx/w.length,w.dy/w.length,w.dz/w.length,w.length);
}
function steamLight(s,T,i){
  const [x,y,z]=s,low=T.ambHi,sun=T.sun;
  const col=STEAM.light[i];
  col.set(low[0]*2.27+sun[0]*.116,low[1]*2.27+sun[1]*.116,low[2]*2.27+sun[2]*.116,0);
  // Use live intensity after blackout, falloff, weather and fade.
  for(const l of PL){
    const k=l.intensity;
    if(!k)continue;
    const p=l.position,c=l.color;
    const d=Math.sqrt((p.x-x)**2+(p.y-y-1.15)**2+(p.z-z)**2+.85);
    if(d>=l.distance)continue;
    const v=.267*k/d*(1-(d/l.distance)**2)**2;
    col.x+=v*c.r;col.y+=v*c.g;col.z+=v*c.b;
  }
  for(const host of SPOTS){
    const l=host.s;
    if(!l.intensity||!host.lamp||T.pr)continue;
    const p=l.position,c=l.color,h=p.y-y-1;
    const d=(p.x-x)**2+(p.z-z)**2;
    if(host.lamp===GANTRY){
      const power=gantryFootprint({x,y:y+1,z})*l.intensity*.167/(h*h+d+1);
      col.x+=power*c.r;col.y+=power*c.g;col.z+=power*c.b;
      continue;
    }
    if(d>=h*h*1.48)continue;
    const v=l.intensity*.204*(1-d/(h*h*1.48))**2/Math.sqrt(h*h+d+1);
    col.x+=v*c.r;col.y+=v*c.g;col.z+=v*c.b;
  }
  const limit=T.pr?1.37:.52;
  col.multiplyScalar((1+WX.flash*.55)/(1+Math.max(col.x,col.y,col.z)/limit));
}
function steamUpdate(T,cam){
  const A=STEAM.active;
  A.length=0;
  if(STEAM.state!=='ready'||!GPOST.shaft||WORLD.labGround){STEAM.count.value=0;return}
  const pr=camera.projectionMatrix.elements;
  const wx=WX.flowX*.849,wz=WX.flowZ*.849;
  STEAM.gust.value.set(wx,wz);
  for(const s of WORLD.steam){
    if(s[1]>.85)continue;
    const x=s[0]+1.5*wx-cam[12],y=s[1]+1.5-cam[13],z=s[2]+1.5*wz-cam[14];
    const d=x*x+y*y+z*z;
    if(d>40*40)continue;
    const f=-(x*cam[8]+y*cam[9]+z*cam[10]);
    if(f<-3.5)continue;
    if(Math.abs(x*cam[0]+y*cam[1]+z*cam[2])>f/pr[0]+7.9||
      Math.abs(x*cam[4]+y*cam[5]+z*cam[6])>f/pr[5]+5.9)continue;
    s.steamDistance=d;
    A.push(s);
  }
  if(A.length>STEAM_MAX)A.sort((a,b)=>a.steamDistance-b.steamDistance);
  const count=Math.min(A.length,STEAM_MAX);
  for(let i=0;i<count;i++){
    const s=A[i],seed=Math.sin(s[0]*4.351-s[2]*1.487);
    const pulse=.864+.63*Math.max(0,Math.sin(GAME.time*.769+seed*11))**2;
    const fade=smooth((40-Math.sqrt(s.steamDistance))/10);
    STEAM.site[i].set(s[0],Math.max(.035,s[1]-.046),s[2],(seed*39+60+GAME.time*(16.3+seed*.95))%60);
    steamLight(s,T,i);
    steamMotion(s,i);
    STEAM.light[i].w=pulse*fade*(1+WX.snow*.53);
  }
  STEAM.count.value=count;
}
function steamIntegrate(field,eye,ray,travel,jitter,steps){
  const total=vec3(0).toVar();
  Loop(STEAM.count,({i})=>{
    const wind=STEAM.gust.add(STEAM.motion.element(i)).toVar();
    // Inverse shear keeps the full velocity field attached to the grate.
    const lean=v=>vec3(v.x.sub(v.y.mul(wind.x)),v.y,v.z.sub(v.y.mul(wind.y)));
    const unit=vec3(.418, .307, .515);
    const path=lean(ray).mul(unit).toVar();
    const inv=stepT(vec3(0),path).mul(2).sub(1).div(max(abs(path),vec3(.00001))).toVar();
    const lut=f=>vec3(gmod(f,float(4)),gmod(floor(f.div(4)),float(3)),floor(f.div(12)));
    const src=STEAM.place.element(i).toVar();
    const base=lean(eye.sub(src.xyz)).mul(unit).add(vec3(.5,0,.5)).toVar();
    const a=base.negate().mul(inv).toVar(),b=base.oneMinus().mul(inv).toVar();
    const entry=min(a,b).toVar(),exit=max(a,b).toVar();
    const begin=max(.055,max(entry.x,max(entry.y,entry.z))).toVar();
    const end=min(travel,min(exit.x,min(exit.y,exit.z))).toVar();
    If(begin.lessThan(end),()=>{
      const light=STEAM.colour.element(i).toVar(),rho=float(0).toVar();
      const step=end.sub(begin).div(steps).toVar();
      const origin=begin.add(step.mul(jitter.mul(.281).add(.3595))).toVar();
      const index=floor(src.w).toVar(),u=fract(src.w).toVar();
      // Interpolate across time even at the seam. Sample each tile half
      // a texel inside its boundary so trilinear filtering cannot leak.
      const l=lut(index).toVar(),r=lut(gmod(index.add(1),float(60))).toVar();
      const scale=vec3(.25,1/3,.2);
      const cut=STEAM.cut.element(i).toVar(),axis=STEAM.axis.element(i).toVar();
      const wake=clampT(cut.w,0,1).toVar();
      Loop(steps,({i:j})=>{
        const t=origin.add(step.mul(float(j))).toVar();
        const p=base.add(path.mul(t)).toVar();
        const gain=float(1).toVar();
        If(cut.w.greaterThanEqual(0),()=>{
          const q=eye.add(ray.mul(t)).sub(cut.xyz).toVar();
          // Follow the finite capsule. Redistribute density into a rim
          // while it rises with the column and fades.
          const normal=q.sub(axis.xyz.mul(clampT(dot(q,axis.xyz),0,axis.w))).toVar();
          const radius=wake.mul(.128).add(.071).toVar();
          // Scale before squaring. The equivalent quotient with a
          // squared radius widened the wake on ANGLE's D3D11 path.
          const radial=normal.div(radius).toVar();
          const r=dot(radial,radial).toVar();
          const strength=exp(r.negate()).mul(wake.oneMinus()).toVar();
          p.subAssign(lean(normal).mul(unit).mul(strength).mul(1.27));
          gain.addAssign(r.mul(1.68).sub(1.35).mul(strength));
        });
        const margin=vec3(.5/56,.5/80,.5/48);
        const coord=clampT(p,margin,margin.oneMinus()).toVar();
        const current=field.sample(coord.add(l).mul(scale)).level(0).x;
        const next=field.sample(coord.add(r).mul(scale)).level(0).x;
        const v=mix(current,next,u);
        const fade=smoothstep(.15,.91,t).mul(smoothstep(.46,.943,p.y).oneMinus()).mul(p.y.mul(1.61).add(.912));
        rho.addAssign(v.mul(fade).mul(max(0,gain)));
      });
      const alpha=exp(rho.mul(step).mul(light.w).mul(-3.47)).oneMinus();
      const beam=smoothstep(.902,.99,dot(ray,DREAD.beam.xyz)).mul(DREAD.beam.w);
      const lit=light.rgb.add(vec3(.231,.278,.361).mul(beam));
      total.addAssign(lit.mul(alpha));
    });
  });
  return total;
}
