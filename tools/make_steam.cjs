// node tools/make_steam.cjs [output.bin]
// 112×160×96 buoyant jets with limited MacCormack correction on density,
// vorticity confinement, divergence projection and 12 Jacobi iterations.
// Offline only. Floating-point results may vary across GPU drivers. Run on a desktop with WebGPU and Playwright.
const fs=require('node:fs'),zlib=require('node:zlib');
const path=require('node:path');
const {chromium}=require('playwright');
function pack(raw){
  const width=56,height=80,depth=48;
  const stride=width*height*depth;
  const output=Buffer.alloc(60*stride);
  if(raw.length!==76*stride)throw Error('short read');
  // Temporal overlap keeps values and velocities continuous across the loop.
  for(let i=0;i<60;i++){
    const t=Math.min(1,i/16),k=t*t*(3-2*t);
    const ox=(i%4)*width,oy=(Math.floor(i/4)%3)*height,oz=Math.floor(i/12)*depth;
    for(let z=0;z<depth;z++)for(let y=0;y<height;y++){
      const at=(i*depth+z)*height*width+y*width;
      const target=((z+oz)*height*3+y+oy)*width*4+ox;
      for(let x=0;x<width;x++){
        const j=at+x;
        const rho=i<16?Math.round(k*raw[j]+(1-k)*raw[j+60*stride]):raw[j];
        output[target+x]=rho;
      }
    }
  }
  const compressed=zlib.gzipSync(output,{level:9});
  console.log(raw.length,'->',output.length,'->',compressed.length);
  return compressed;
}
async function solve(){
  const adapter=await navigator.gpu.requestAdapter();
  if(!adapter)throw Error('No WebGPU compute adapter');
  const dev=await adapter.requestDevice(),queue=dev.queue;
  const faults=[];
  dev.onuncapturederror=e=>faults.push(e.error.message);
  const X=112,Y=160,Z=96,S=4;
  const count=60,blend=16,warm=213,spacing=3;
  const n=count+blend,budget=n*X*Y*Z/8;
  const tick=dev.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM});
  const store=dev.createBuffer({size:budget,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const read=dev.createBuffer({size:budget,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  const tex=format=>dev.createTexture({dimension:'3d',format:format||'rgba16float',
    size:[X,Y,Z],usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}).createView();
  const air=tex(),predict=tex(),curl=tex(),moved=tex(),div=tex('r32float');
  const odd=tex('r32float'),even=tex('r32float');
  const linear=dev.createSampler({minFilter:'linear',magFilter:'linear'});
  const head=[
    'const extent=vec3f(112,160,96);',
    'const grid=vec3i(112,160,96);',
    'const dx=vec3i(1,0,0); const dy=vec3i(0,1,0); const dz=vec3i(0,0,1);',
    '@group(0) @binding(0) var<uniform> params:vec4f;',
    '@group(0) @binding(1) var linearClip:sampler;',
    '@group(0) @binding(2) var a:texture_3d<f32>;',
    '@group(0) @binding(3) var b:texture_3d<f32>;',
    '@group(0) @binding(4) var c:texture_3d<f32>;',
    '@group(0) @binding(5) var field:texture_storage_3d<rgba16float,write>;',
    '@group(0) @binding(6) var scalar:texture_storage_3d<r32float,write>;',
    '@group(0) @binding(7) var<storage,read_write> volumes:array<u32>;',
    'fn at(p:vec3i)->vec4f {return textureLoad(a,clamp(p,vec3i(0),grid-1),0);}',
    'fn cs(p:vec3i)->vec4f {return textureLoad(c,clamp(p,vec3i(0),grid-1),0);}',
    'fn pressure(p:vec3i)->f32 { if(any(p<vec3i(0))||any(p>=grid)){return 0.;} return textureLoad(b,p,0).x; }',
    'fn sd(p:vec3f)->vec4f {return textureSampleLevel(a,linearClip,p/extent,0.);}',
    'fn valve(r:vec2f,spread:vec2f)->f32 {let q=r/spread;return exp(-dot(q,q));}',
    '@compute @workgroup_size(4,4,4) fn main(@builtin(global_invocation_id) id:vec3u){',
    'let p=vec3i(id); let u=vec3f(id)+.5; let t=params.x;'
  ].join('\n');
  async function kernel(label,body,resources,small=false){
    const module=dev.createShaderModule({label,code:head+'\n'+body+'\n}'});
    const bad=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
    if(bad.length)throw Error(label+' '+bad.map(m=>[m.lineNum,m.message]));
    const pipe=await dev.createComputePipelineAsync({label,layout:'auto',compute:{module,entryPoint:'main'}});
    const entries=Object.entries({0:{buffer:tick},...resources}).map(([i,v])=>({binding:Number(i),resource:v}));
    const bind=dev.createBindGroup({layout:pipe.getBindGroupLayout(0),entries});
    return enc=>{
      const pass=enc.beginComputePass({label});pass.setPipeline(pipe);pass.setBindGroup(0,bind);
      if(small)pass.dispatchWorkgroups(Math.ceil(X/(S*8)),Y/(S*2),Z/(S*2));
      else pass.dispatchWorkgroups(X/S,Y/S,Z/S);
      pass.end();
    };
  }
  // Midpoint backtrace. Carry momentum and the vapour fraction together.
  const advance=await kernel('advect',[
    'let mid=sd(u-.5*at(p).xyz).xyz;',
    'textureStore(field,p,sd(u-mid));'
  ].join('\n'),{1:linear,2:air,5:predict});
  const vorticity=await kernel('vorticity',[
    'let x=at(p+dx).xyz-at(p-dx).xyz;',
    'let y=at(p+dy).xyz-at(p-dy).xyz;',
    'let z=at(p+dz).xyz-at(p-dz).xyz;',
    'let w=.5*vec3f(y.z-z.y,z.x-x.z,x.y-y.x);',
    'textureStore(field,p,vec4f(w,length(w)));'
  ].join('\n'),{2:predict,5:curl});
  const force=await kernel('force',[
    'let next=at(p); var v=next.xyz;',
    'let back=sd(u+v).w; let prev=textureLoad(b,p,0).w;',
    'let corrected=next.w+.479*(prev-back);',
    'let at0=vec3i(floor(u-v-.5)); var lo=1.; var hi=0.;',
    'for(var i=0;i<8;i++){',
    '  let offset=vec3i(i&1,(i>>1)&1,(i>>2)&1);',
    '  let rho=textureLoad(b,clamp(at0+offset,vec3i(0),grid-1),0).w;',
    '  lo=min(lo,rho); hi=max(hi,rho);',
    '}',
    'var q=clamp(corrected,lo,hi)*.992;',
    'let grad=vec3f(cs(p+dx).w-cs(p-dx).w,cs(p+dy).w-cs(p-dy).w,cs(p+dz).w-cs(p-dz).w);',
    'v+=.091*cross(grad/(length(grad)+.0001),cs(p).xyz);',
    'v*=.996; v.y+=.031*q;',
    'let s=(u.xz-extent.xz*.5)*.02;',
    'let edge=max(abs(s.x)/1.12,abs(s.y)/.96);',
    'let damp=(1.-.087*smoothstep(.82,1.,edge))*(1.-.031*smoothstep(137.,160.,u.y));',
    'v*=damp; q*=damp;',
    'if(p.y<6){',
    '  let a0=valve(s+vec2f(.32,.057),vec2f(.114,.073));',
    '  let a1=valve(s-vec2f(.062,.041),vec2f(.135,.103));',
    '  let a2=valve(s-vec2f(.418,-.021),vec2f(.069,.084));',
    '  let k=(1.-smoothstep(1.,6.,u.y));',
    '  let pulse=.63+.32*sin(t*3.3)+.293*sin(t*8.4);',
    '  let flow=a0*(.54+.328*cos(t*7.33))+a1*pulse+a2*(.477+.303*sin(t*4.81));',
    '  let bend=vec2f(sin(t*8.+s.y*21.),cos(t*9.+s.x*19.))*.226;',
    '  let jet=vec3f(bend.x+.089*sin(t*4.),1.165+.23*sin(s.x*27.+t*9.),bend.y);',
    '  v=mix(v,jet*min(1.,flow*1.2),k);',
    '  q=max(q,k*min(1.,flow*1.44));',
    '}',
    'textureStore(field,p,vec4f(clamp(v,vec3f(-1.91),vec3f(1.91)),q));'
  ].join('\n'),{0:{buffer:tick},1:linear,2:predict,3:air,4:curl,5:moved});
  const divergence=await kernel('divergence',[
    'let d=.5*(at(p+dx).x-at(p-dx).x+at(p+dy).y-at(p-dy).y+at(p+dz).z-at(p-dz).z);',
    'textureStore(scalar,p,vec4f(d));'
  ].join('\n'),{2:moved,6:div});
  const jacobi=(a,b)=>kernel('poisson',[
    'let rhs=textureLoad(a,p,0).x;',
    'let sum=pressure(p+dx)+pressure(p-dx)+pressure(p+dy)+pressure(p-dy)+pressure(p+dz)+pressure(p-dz);',
    'textureStore(scalar,p,vec4f((sum-rhs)/6.));'
  ].join('\n'),{2:div,3:a,6:b});
  const p0=await jacobi(even,odd),p1=await jacobi(odd,even);
  const project=await kernel('project',[
    'let src=at(p);let grad=vec3f(pressure(p+dx)-pressure(p-dx),pressure(p+dy)-pressure(p-dy),pressure(p+dz)-pressure(p-dz));',
    'textureStore(field,p,vec4f(src.xyz-.5*grad,src.w));'
  ].join('\n'),{2:moved,3:even,5:air});
  const extract=await kernel('reduce',[
    'if(id.x>=14u){return;}',
    'var vox=vec4f(0.);',
    'for(var i=0;i<4;i++){',
    ' let coord=vec3f(f32(4*p.x+i)+.5,u.yz)*2.;',
    ' let f=abs(coord/extent*2.-1.);',
    ' let bound=(1.-smoothstep(.77,.993,max(f.x,f.z)))*(1.-smoothstep(.69,1.,coord.y/160.));',
    ' let f0=sd(coord).w*bound;',
    ' vox[i]=smoothstep(.011,.758,f0);',
    '}',
    'let index=(u32(params.y)*48u+id.z)*80u*14u+id.y*14u+id.x;',
    'volumes[index]=pack4x8unorm(vox);'
  ].join('\n'),{0:{buffer:tick},1:linear,2:air,7:{buffer:store}},true);
  const t0=performance.now();
  let saved=0;
  for(let i=0;i<warm+n*spacing;i++){
    queue.writeBuffer(tick,0,new Float32Array([i/60,saved,0,0]));
    const enc=dev.createCommandEncoder();
    advance(enc);vorticity(enc);force(enc);divergence(enc);
    for(let j=0;j<6;j++){p0(enc);p1(enc)}
    project(enc);
    if(i>=warm&&(i-warm)%spacing===0){extract(enc);saved++}
    queue.submit([enc.finish()]);
    if(i%24===0){
      await queue.onSubmittedWorkDone();
      if(faults.length)throw Error(faults[0]);
      if(i%72===0)console.log('Step',i,((performance.now()-t0)/1000).toFixed(2));
    }
  }
  const final=dev.createCommandEncoder();final.copyBufferToBuffer(store,0,read,0,budget);queue.submit([final.finish()]);
  await read.mapAsync(GPUMapMode.READ);
  if(faults.length)throw Error(faults[0]);
  const result=new Uint8Array(read.getMappedRange());
  console.log('Saved',saved,'voxels',result.length,'seconds',((performance.now()-t0)/1000).toFixed(3));
  for(let i=0;i<result.length;i+=262144){
    let s='';
    for(let j=i;j<i+262144&&j<result.length;j+=8192)s+=String.fromCharCode(...result.subarray(j,j+8192));
    await window.writeVolume(btoa(s));
  }
  read.unmap();dev.destroy();
}
(async()=>{
  const out=process.argv[2]||path.resolve(__dirname,'../baked/steam.bin');
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
  try{
    const p=await browser.newPage(),buffers=[];
    p.on('console',m=>console.log(m.text()));
    await p.route('http://localhost/bake',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Volume</title>'}));
    await p.goto('http://localhost/bake');
    await p.exposeFunction('writeVolume',b=>buffers.push(Buffer.from(b,'base64')));
    await p.evaluate(solve);
    const raw=Buffer.concat(buffers);
    if(raw.length!==56*80*48*76)throw Error('short read');
    fs.writeFileSync(path.resolve(out),pack(raw));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
