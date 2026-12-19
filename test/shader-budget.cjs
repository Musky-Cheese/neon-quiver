// Run with SHADER_STATS=1 and Q=3 for the full spotlight configuration.
// Optional instrumentation only. Set SHADER_STATS=1 with test/rebirth.cjs.
module.exports=async(p,save)=>{
  const r=await p.evaluate(()=>window.nqShaderStats);
  save('shaders',r);
  if(!r.length||r.some(s=>s.samplers>16))throw Error('Check sampler budget');
  const caps=await p.evaluate(()=>{
    const L=NQ.renderer.backend.device?.limits;
    return L&&{textures:L.maxSampledTexturesPerShaderStage,samplers:L.maxSamplersPerShaderStage};
  });
  if(caps){
    save('device-budget',caps);
    if(process.env.BASE_LIMITS&&(caps.textures!==16||caps.samplers!==16))throw Error('Default WebGPU limits not exercised');
    if(r.some(s=>s.textures>caps.textures||s.samplers>caps.samplers))throw Error('Exceeded WebGPU device texture budget');
  }
  console.log(caps,r.length,'shaders',r.sort((a,b)=>b.textures-a.textures||b.samplers-a.samplers).slice(0,5));
};
module.exports.install=base=>{
  window.nqShaderStats=[];
  function record(s){
    const gl=s.includes('#version 300');
    const samplers=(s.match(gl?/uniform\s+(?:[ui])?sampler/g:/\b(?:sampler|sampler_comparison)\s*;/g)||[]).length;
    const textures=gl?samplers:(s.match(/:\s*texture_/g)||[]).length;
    if(textures)nqShaderStats.push({samplers,textures,sz:s.length,world:s.includes('nqWetRefl'),lights:(s.match(/texture_depth/g)||[]).length});
  }
  if(window.GPUAdapter&&base){
    // Request a real device at the WebGPU baseline even on a larger adapter.
    const create=GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice=function(options){
      const requiredLimits={...options?.requiredLimits,maxSampledTexturesPerShaderStage:16,maxSamplersPerShaderStage:16};
      return create.call(this,{...options,requiredLimits});
    };
  }
  if(window.GPUDevice){
    const original=GPUDevice.prototype.createShaderModule;
    GPUDevice.prototype.createShaderModule=function(...args){record(args[0].code);return original.apply(this,args)};
  }
  const original=WebGL2RenderingContext.prototype.shaderSource;
  WebGL2RenderingContext.prototype.shaderSource=function(shader,source){record(source);return original.call(this,shader,source)};
};
