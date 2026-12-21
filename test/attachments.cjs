// Q=2, standard AA. Exercise the real camera passes and a shrinking and
// growing viewport. Only their disposable multisample storage may alias.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const rows=await page.evaluate(async()=>{
    const n=NQ,G=n.GPOST,r=n.renderer,b=r.backend,gl=b.gl;
    if(n.SETTINGS.quality!==2)throw Error('Expected High');
    const old={capture:window.__NQ_CAPTURE,res:n.SETTINGS.res,hide:n.DBG.noVM};
    n.noLoop(true);n.play();resetScene([0,21,0,-.06]);n.DBG.noVM=false;
    n.bow('drawing',.97,0);n.DREAD.on=false;
    const rows=[];
    let held;
    window.__NQ_CAPTURE=0;
    try{
      for(const scale of [100,85,75,67,100,50,85,100,85,100]){
        n.SETTINGS.res=scale;
        n.pose(home);n.renderOnce();n.renderOnce();
        const A=G.world.renderTarget,C=G.vm.renderTarget;
        if(A.width!==C.width||A.height!==C.height||A.samples!==4||C.samples!==4)
          throw Error('Camera layout '+A.width+' '+C.width);
        const isGL=!!gl,ext=isGL&&b._useMultisampledExtension(A);
        const a=b.get(A.texture),c=b.get(C.texture);
        const qa=gl?b.get(A):a,qc=gl?b.get(C):c;
        const pair=qa.nqSamples;
        if((gl?a.textureGPU:a.texture)===(gl?c.textureGPU:c.texture))throw Error('Shared resolve target');
        const da=b.get(A.depthTexture),dc=b.get(C.depthTexture);
        if((gl?da.textureGPU:da.texture)===(gl?dc.textureGPU:dc.texture))throw Error('Shared resolved depth');
        if(!ext){
          if(!pair||pair!==qc.nqSamples||pair.users!==2||pair.samples!==4||!pair.color)
            throw Error('Camera pair not resident at '+scale);
          if(held&&held!==pair&&held.users!==0)throw Error('Old attachments leaked');
          held=pair;
          if(isGL){
            if(qa.msaaFrameBuffer!==qc.msaaFrameBuffer||qa.depthRenderbuffer!==qc.depthRenderbuffer||
               !gl.isFramebuffer(pair.framebuffer)||!gl.isRenderbuffer(pair.depth))
              throw Error('Invalid WebGL multisample buffers');
          }else if(a.msaaTexture!==c.msaaTexture||a.msaaTexture.width!==A.width||
                   a.msaaTexture.height!==A.height)throw Error('Wrong WebGPU attachment size');
          if(pair.width!==A.width||pair.height!==A.height)
            throw Error('Invalid allocation extent');
        }
        // A second bow pass changes temporary coverage and depth. Its
        // clear and resolve must leave the previous city result intact.
        const read=()=>r.readRenderTargetPixelsAsync(A,Math.floor(A.width/2)-64,Math.floor(A.height/2)-64,128,128);
        const before=await read();
        G.vm.updateBefore({renderer:r});
        const after=await read();
        let nonzero=0;
        for(let i=0;i<after.length;i++){
          if(before[i]!==after[i])throw Error('Crossed resolve at '+scale);
          if(i%4!==3&&after[i])nonzero++;
        }
        if(!nonzero||gl?.getError()||n.GPU.lost)throw Error('Invalid output at '+scale);
        rows.push({scale,isGL,ext,w:A.width,h:A.height,cap:pair&&[pair.width,pair.height],nonzero});
      }
    }finally{
      n.SETTINGS.res=old.res;window.__NQ_CAPTURE=old.capture;
      n.DBG.noVM=old.hide;n.renderOnce();
    }
    return rows;
  });
  save('attachments',rows);
  assert.equal(rows.length,10);
  console.log('Independent camera resolves at',rows.length,'sizes');
};
