// Optional boot probe, installed by the Rebirth browser runner before navigation.
module.exports=()=>{
  const t=performance.now.bind(performance),marks=[],calls={},sources=new Map();
  window.bootTrace={marks,calls};
  const observer=new MutationObserver(()=>{
    const s=document.getElementById('ldStep')?.textContent;
    if(s&&s!==marks.at(-1)?.[0])marks.push([s,t()]);
    if(window.NQ_READY)observer.disconnect();
  });
  observer.observe(document,{childList:true,subtree:true});
  if(!window.WebGL2RenderingContext)return;
  const proto=WebGL2RenderingContext.prototype;
  for(const key of ['shaderSource','compileShader','getProgramParameter','getShaderParameter','getUniformLocation','getActiveUniform','linkProgram','useProgram','drawArrays','drawElements','drawElementsInstanced','texImage2D','bufferData','readPixels','getError']){
    const raw=proto[key]; if(!raw)continue;
    proto[key]=function(...args){
      if(window.NQ_READY)return raw.apply(this,args);
      const a=t(),v=raw.apply(this,args),dt=t()-a, c=calls[key]??={n:0,ms:0,max:0};
      c.n++; c.ms+=dt; c.max=Math.max(c.max,dt);
      if(key==='shaderSource')sources.set(args[1],(sources.get(args[1])||0)+1);
      if(dt>150)marks.push([key,Math.round(t()),Math.round(dt),args[1],new Error().stack.split('\n').slice(2,8).join(' ')]);
      return v;
    };
  }
  window.bootReport=()=>({...bootTrace,sources:[...sources].map(([s,n])=>[s.length,n]),timings:window.NQ_BOOT});
};
