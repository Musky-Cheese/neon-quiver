// Index-only LOD shares skinning, normals, UVs and animation history.
async function streamBodyLOD(t,geo){
  const res=await fetch('models/mz_'+t+'.lod?v='+BODY_VER[t]);
  if(!res.ok)throw Error('missing LOD '+t);
  const buf=await res.arrayBuffer(),n=new DataView(buf).getUint32(0,true);
  if(n%3||n>geo.index.count||!n)throw Error('invalid LOD '+t);
  const dst=new Uint16Array(n);
  await MeshoptDecoder.ready;
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(dst.buffer),n,2,new Uint8Array(buf,4));
  const far=new THREE.BufferGeometry();
  for(const k in geo.attributes)far.setAttribute(k,geo.attributes[k]);
  far.setIndex(new THREE.BufferAttribute(dst,1));
  far.boundingSphere=geo.boundingSphere;
  return far;
}
// Only a tall slab covering the whole projected body qualifies. Keep
// processing AI and skeletal hit volumes irrespective of visibility.
function behindSlab(z,cam){
  const [x,y,p]=cam,dx=z.x-x,dz=z.z-p,r=1.23*z.scale;
  const [blocks]=worldCandidates(Math.min(x,z.x),Math.max(x,z.x),Math.min(p,z.z),Math.max(p,z.z));
  for(const b of blocks){
    if(b.y1-b.y0<4||b.y0>.15)continue;
    const onX=b.x1-b.x0<b.z1-b.z0,d=onX?dx:dz;
    if(Math.abs(d)<4)continue;
    const plane=onX?(b.x1+b.x0)*.5:(b.z1+b.z0)*.5;
    const t=(plane-(onX?x:p))/d;
    if(t<.035||t>.9)continue;
    const width=r*(1+Math.abs((onX?dz:dx)/d));
    const mid=onX?p+dz*t:x+dx*t;
    if(mid-width<(onX?b.z0:b.x0)||mid+width>(onX?b.z1:b.x1))continue;
    if(y+(z.y+2.7*z.scale-y)*t<b.y1-.5&&y+(z.y-y)*t>b.y0+.01)return true;
  }
  return false;
}
function bodyLOD(z,cam){
  const r=z.rig;if(!r)return true;
  const d2=(z.x-cam[0])**2+(z.z-cam[2])**2,q=SETTINGS.quality;
  const far=q===3?27:q===2?15:9;
  r.mesh.castShadow=d2<(q===1?13:q===2?29:50)**2||z.type==='boss';
  if(r.mz){
    const threshold=far*z.scale+(r.mesh.geometry===r.mz.far?-1:1);
    const near=(q===3?5.3:3.55)*z.scale+(r.mesh.geometry===r.mz.close?.32:-.32);
    r.mesh.geometry=q>1&&r.mz.close&&d2<near**2?r.mz.close:
      r.mz.far&&d2>threshold**2?r.mz.far:r.mz.geo;
  }
  if(d2>28**2&&!z.los&&z.type!=='boss'&&GAME.state==='playing'){
    if(!z.slab||R3.tick-z.slab.tick>=5||Math.abs(z.slab.x-cam[0])+Math.abs(z.slab.z-cam[2])>.7){
      z.slab={tick:R3.tick,x:cam[0],z:cam[2],hidden:behindSlab(z,cam)};
    }
    if(z.slab.hidden){r.mesh.visible=false;return false}
  }
  return true;
}
function adaptPasses(){
  // Hysteresis keeps target reallocations away from short combat spikes.
  if(PERF.pressure>.55)PERF.reduced=true;
  if(PERF.pressure<.21)PERF.reduced=false;
  const shaft=GPOST.shaft?.light;
  if(shaft){
    const scale=PERF.reduced?.33:SETTINGS.quality===3?.625:.5;
    if(shaft.nqScale!==scale){shaft.setResolutionScale(scale);shaft.nqScale=scale}
  }
}
