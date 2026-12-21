// At street-block distances a 43 mm cell is about 1.4 pixels at 1080p.
// Collapse only within the same limb. Keep a representative scan vertex,
// its UVs and all four influences. No second skeleton or position upload.
function clusterSilhouette(far) {
  const {position:p,skinIndex:id,part}=far.attributes;
  const cells=new Map(),src=far.index.array,dst=[];
  const remap=new Uint16Array(p.count);
  for(let j=0;j<src.length;j++){
    const i=src[j];
    if(remap[i])continue;
    const x=Math.round(p.getX(i)/.043),y=Math.round(p.getY(i)/.043),z=Math.round(p.getZ(i)/.043);
    const key=((((part.getX(i)*32+id.getX(i))*128+x)*128+y)*128+z);
    let v=cells.get(key);
    if(v===undefined)cells.set(key,v=i);
    remap[i]=v+1;
  }
  for(let j=0;j<src.length;j+=3){
    const a=remap[src[j]]-1,b=remap[src[j+1]]-1,c=remap[src[j+2]]-1;
    if(a!==b&&b!==c&&a!==c)dst.push(a,b,c);
  }
  if(!dst.length)return far;
  const g=new THREE.BufferGeometry();
  for(const [k,v] of Object.entries(far.attributes))g.setAttribute(k,v);
  g.setIndex(dst);g.boundingSphere=far.boundingSphere;
  return g;
}
// Index-only LOD shares skinning, normals, UVs and animation history.
async function fetchBodyLOD(t){
  const res=await fetch('models/mz_'+t+'.lod?v='+BODY_VER[t]);
  if(!res.ok)throw Error('missing LOD '+t);
  return res.arrayBuffer();
}
async function streamBodyLOD(t,geo,indices){
  const buf=await indices;
  if(!buf)return null;
  const n=new DataView(buf).getUint32(0,true);
  if(n%3||n>geo.index.count||!n)throw Error('invalid LOD '+t);
  const outline=geo.userData.shell;
  const dst=new Uint16Array(n+(outline?.length||0));
  if(outline)dst.set(outline,n);
  await MeshoptDecoder.ready;
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(dst.buffer,0,n*2),n,2,new Uint8Array(buf,4));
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
  r.mesh.castShadow=d2<(q===1?13:q===2?29:50)**2||z.type==='boss';
  if(r.mz){
    const m=r.mz,g=r.mesh.geometry;
    // Use angular size, bounded so aiming cannot promote a whole horde.
    const magnification=clamp(.7/Math.tan(camera.fov*Math.PI/360),.91,1.29);
    const d=Math.sqrt(d2)/(z.scale*magnification);
    const near=(q===3?3.84:3.55)+(g===m.close?.32:-.32);
    const hero=5.2+(g===m.mid||g===m.close?.36:-.36);
    const far=(q===3?12.65:q===2?12:9)+(g===m.far||g===m.remote?-1:1);
    const rear=(q===3?36:q===2?32:25)+(g===m.remote?-2:2);
    r.mesh.geometry=q>1&&m.close&&d<near?m.close:
      m.mid&&(q===3&&d<hero||q===1&&d<(g===m.mid?2.15:1.7))?m.mid:
      m.remote&&d>rear?m.remote:m.far&&d>far?m.far:m.geo;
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
  const k=R3.inputScale;
  if(GPOST.world.nqScale!==k){
    GPOST.world.nqScale=k;
    GPOST.world.setResolutionScale(k);
    GPOST.vm.setResolutionScale(k);
    GPOST.pre?.setResolutionScale(k);
    GPOST.san?.setResolutionScale(k);
    GPOST.comb.setResolutionScale(k);
    GPOST.bloom.setResolutionScale(k*.5);
    GPOST.contact?.raw.setResolutionScale(k*.5);
    for(const band of GPOST.streak)band.setResolutionScale(k*.5);
  }
  const shaft=GPOST.shaft?.light;
  if(shaft){
    // Bound scattering independently of the scene. At 4K this saves
    // samples on the broad haze without softening the view or the bow.
    const ultra=SETTINGS.quality===3;
    const pixels=PERF.reduced?960*540:ultra?1920*1080:1280*720;
    const cap=Math.sqrt(pixels/(R3.outW*R3.outH));
    const scale=Math.min(k*(PERF.reduced?.33:ultra?.625:.5),cap);
    if(shaft.nqScale!==scale){shaft.setResolutionScale(scale);shaft.nqScale=scale}
  }
}
