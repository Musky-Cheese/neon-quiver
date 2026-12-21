/* Surface maps. Fetch on the page so the normal cache, connection pool
   and asset paths are shared with the city. Keep compressed strips for
   quality changes. There is only one resident pair of GPU array textures. */
const ULTRA={state:'none',size:0,job:null,queue:null,sources:null,worker:false};
function fetchSurfaceStrips(){
  if(ULTRA.sources)return ULTRA.sources;
  const names=['albedo','normal','orm'];
  const files=[...names.map(n=>n+'.jpg'),...names.map(n=>'garden-'+n+'.webp'),
    ...names.map(n=>'ground-'+n+'.webp'),'weathering.webp','window-bays.webp','plaza.webp'];
  const job=Promise.all(files.map(async file=>{
    try{
      const r=await fetch('textures/'+file+'?v='+TEX_VER,{priority:'low'});
      if(r.ok)return await r.blob();
    }catch{}
    return null;
  }));
  ULTRA.sources=job;
  job.then(strips=>{
    // Never cache a missing file across quality switches.
    if(strips.includes(null)&&ULTRA.sources===job)ULTRA.sources=null;
  });
  return job;
}

// This function is shared verbatim by the worker and the fallback path.
// Decode one strip at a time. Read a single square from it into scratch
// storage, pack the spare channels, then close the bitmap before the next
// strip. The original colour, normal and calibrated mean conventions stay
// identical across both renderers.
async function packSurfaces(strips,w,layers){
  const host=typeof document!=='undefined';
  const cv=host?document.createElement('canvas'):new OffscreenCanvas(w,w);
  cv.width=cv.height=w;
  const cx=cv.getContext('2d',{willReadFrequently:true});
  const decode=async(index,count)=>{
    const blob=strips[index];
    if(!blob)return null;
    let im;
    try{
      if(!host)im=await createImageBitmap(blob);
      else{
        const url=URL.createObjectURL(blob);
        try{
          im=new Image();
          await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url});
        }finally{URL.revokeObjectURL(url)}
      }
      if(im.width>0&&im.height===count*im.width)return im;
      im.close?.();
    }catch(e){if(!host)throw e}
    return null;
  };
  const read=(im,i)=>{
    const s=im.width;
    cx.drawImage(im,0,i*s,s,s,0,0,w,w);
    return cx.getImageData(0,0,w,w).data;
  };
  const row=4*w,tile=row*w;
  const depth0=strips.slice(3,6).includes(null)?8:strips.slice(6,9).includes(null)?16:layers;
  const A=new Uint8Array(depth0*tile),N=new Uint8Array((depth0+1)*tile);
  let depth=depth0;
  const targets=[A,N];
  const pause=()=>new Promise(r=>setTimeout(r,0));
  // The top of each source tile is the bottom row of its texture layer.
  for(let first=0;first<depth;first+=8){
    const n=Math.min(depth-first,8);
    for(let i=0;i<3;i++){
      const im=await decode((first/8)*3+i,n);
      if(!im){
        if(!first)throw Error('Missing base surface strip');
        depth=first;
        break;
      }
      for(let j=0;j<n;j++){
        const L=first+j,src=read(im,j);
        if(i<2){
          const dst=targets[i];
          for(let y=0;y<w;y++)dst.set(src.subarray(y*row,(y+1)*row),L*tile+(w-1-y)*row);
        }else{
          // Derive Z from tangent XY in the shader. The freed BA holds
          // occlusion and roughness. Slate alone uses the height channel.
          for(let y=0;y<w;y++){
            let p=L*tile+(w-1-y)*row;
            const end=(y+1)*row;
            for(let t=y*row;t<end;t+=4,p+=4){
              N[p+2]=src[t];N[p+3]=src[t+1];
              if(L===12)A[p+3]=src[t+2];
            }
          }
        }
        if(host&&j%2)await pause();
      }
      im.close?.();
    }
  }
  const stamp=(L,src,channel,empty)=>{
    for(let y=0;y<w;y++){
      let p=L*tile+(w-1-y)*row+3;
      if(src)for(let x=0;x<row;x+=4)A[p+x]=src[y*row+x+channel];
      else for(let x=0;x<row;x+=4)A[p+x]=empty;
    }
  };
  const wear=await decode(9,4);
  for(let L=0;L<4;L++)stamp(L,wear&&read(wear,L),0,L===1?0:127);
  wear?.close?.();
  // Grime and cracks are sampled at different scales and rotations on
  // walls and streets. Differentiate in the original wrapping image,
  // then let anisotropic filtering integrate each slope over the pixel.
  // Use one extra normal slice, retaining all colour and mask channels.
  const gradient=depth*tile;
  for(let layer=0;layer<2;layer++){
    const start=layer*tile+3;
    for(let y=0;y<w;y++){
      let px=start+y*row,to=gradient+y*row+layer*2;
      const up=y?-row:tile-row,down=y===w-1?row-tile:row;
      for(let x=0;x<w;x++,px+=4,to+=4){
        const dx=A[x===w-1?px-row+4:px+4]-A[x?px-4:px+row-4];
        const dy=A[px+down]-A[px+up];
        N[to]=Math.min(255,Math.max(0,dx+128));
        N[to+1]=Math.min(255,Math.max(0,dy+128));
      }
    }
    if(host)await pause();
  }
  if(host)await pause();
  const bays=await decode(10,1),windows=bays?.width===1024;
  if(windows){
    const src=read(bays,0);
    for(let L=4;L<=6;L++)stamp(L,src,L-4);
  }
  bays?.close?.();
  const traces=await decode(11,8),tracks=traces?.width===1024;
  for(let L=7;L<=15&&L<depth;L++){
    if(L===12)continue;
    stamp(L,tracks&&read(traces,L<12?L-7:L-8),0,0);
    if(host&&L%2)await pause();
  }
  traces?.close?.();
  cv.width=cv.height=1;
  const means=[],linear=Float64Array.from({length:256},(_,i)=>(i/255)**2.2);
  for(let L=0;L<depth;L++){
    let r=0,g=0,b=0,ro=0,c=0;
    for(let y=0;y<w;y+=8)for(let x=0;x<w;x+=8){
      const p=L*tile+y*row+x*4;
      r+=linear[A[p]];g+=linear[A[p+1]];b+=linear[A[p+2]];ro+=N[p+3]/255;c++;
    }
    means.push([r/c,g/c,b/c,ro/c]);
  }
  return {a:A.subarray(0,depth*tile),n:N.subarray(0,(depth+1)*tile),w,depth,means,
    wear:!!wear,windows,tracks:tracks&&depth>=16};
}

// Transfer the completed pixel buffers once. No second upload copy is
// retained on either side. A blocked, interrupted or hung worker falls
// back to the same packer on the page with small yields between layers.
async function prepareSurfaces(size){
  const strips=await fetchSurfaceStrips();
  const args=[strips,size,TEX_LAYERS.length];
  if(typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
    let worker,url,timer;
    try{
      const code=packSurfaces.toString()+'\nself.onmessage=async({data})=>{try{const p=await packSurfaces(...data);self.postMessage(p,[p.a.buffer,p.n.buffer])}catch{self.postMessage(null)}}';
      url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      worker=new Worker(url,{name:'NQ materials'});
      const packed=await new Promise(resolve=>{
        worker.onmessage=e=>resolve(e.data);
        worker.onerror=e=>{e.preventDefault();resolve(null)};
        worker.onmessageerror=()=>resolve(null);
        timer=setTimeout(()=>resolve(null),15000);
        worker.postMessage(args);
      });
      if(packed){
        ULTRA.worker=true;
        if(packed.depth!==TEX_LAYERS.length||!packed.wear||!packed.windows||!packed.tracks)ULTRA.sources=null;
        return packed;
      }
    }catch{}
    finally{
      clearTimeout(timer);
      worker?.terminate();
      if(url)URL.revokeObjectURL(url);
    }
  }
  ULTRA.worker=false;
  const packed=await packSurfaces(...args);
  if(packed.depth!==TEX_LAYERS.length||!packed.wear||!packed.windows||!packed.tracks)ULTRA.sources=null;
  return packed;
}
function surfaceSize(q){return q===1?512:1024}
function queueSurfaces(){
  const size=surfaceSize(SETTINGS.quality);
  // Download and pack alongside pipeline creation. Do not bind textures
  // until the last dry pass, or the graph can group their UUIDs differently.
  const job=prepareSurfaces(size).catch(error=>({error}));
  ULTRA.queue={size,job};
}
async function changeSurfaceDetail(q){
  if(ULTRA.job)await ULTRA.job;
  const size=surfaceSize(q);
  if(ULTRA.size!==size)await loadUltraTextures(size);
}
function loadUltraTextures(size=0){
  if(ULTRA.job||(!size&&ULTRA.state!=='none'))return ULTRA.job;
  if(!size)size=surfaceSize(SETTINGS.quality);
  ULTRA.state='loading';
  const queue=ULTRA.queue;
  ULTRA.queue=null;
  const job=queue?.size===size?queue.job:prepareSurfaces(size);
  ULTRA.job=job.then(data=>{
    if(data.error)throw data.error;
    const {a,n,w,depth,means,wear,tracks,windows}=data;
    for(let L=0;L<depth;L++)NQU.uTexM.value[L].fromArray(means[L]);
    for(const [pixels,slot,slices] of [[a,NQU.uTexA,depth],[n,NQU.uTexN,depth+1]]){
      // Inactive variants can still hold references to the original
      // texture. Preserve the object, replace only its GPU allocation.
      let resident=slot.value;
      if(ULTRA.size){
        resident.dispose();
        resident.image={data:pixels,width:w,height:w,depth:slices};
      }else{
        resident=new THREE.DataArrayTexture(pixels,w,w,slices);
        resident.format=THREE.RGBAFormat;
        resident.type=THREE.UnsignedByteType;
        resident.generateMipmaps=true;
        resident.minFilter=THREE.LinearMipmapLinearFilter;
        resident.magFilter=THREE.LinearFilter;
        resident.wrapS=resident.wrapT=THREE.RepeatWrapping;
        resident.anisotropy=Math.min(8,renderer.getMaxAnisotropy());
      }
      resident.needsUpdate=true;
      resident.onUpdate=releaseStaticPixels;
      renderer.initTexture(resident);
      slot.value=resident;
    }
    gpuSyncTextures();
    ULTRA.size=w;
    ULTRA.wear=wear;ULTRA.tracks=tracks;ULTRA.windows=windows;
    NQU.uWindowTile.value=windows?w/4:0;
    ULTRA.state = 'ready'; NQU.uTexOn.value=depth/8;
  }).catch(e=>{
    // Leave a complete resident pair bound if a later decode fails.
    ULTRA.state=ULTRA.size?'ready':'failed';
    ULTRA.sources=null;
    console.warn('surface textures failed to load',e);
  }).finally(()=>{ULTRA.job=null});
  return ULTRA.job;
}
