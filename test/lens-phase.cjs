// High / native 1920 x 1080, Noir. Move the projection by eighths
// of a pixel without advancing the simulation. Measure display luma,
// including the lens. Distinguish a moving edge from an edge that
// brightens and darkens repeatedly as it crosses a single pixel.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,c=n.camera,gl=document.getElementById('gl');
    const W=gl.width,H=gl.height,old=n.DBG.noVM,rows=[];
    n.noLoop(true);n.DBG.noVM=true;n.DREAD.on=false;
    const views=[
      ['screen',0,30,-.10661,.18,50,1564,69,248,237],
      ['water',.8,15.4,-.80554,.027,72,43,490,368,140]
    ];
    try{
      for(const [name,x,z,yaw,pitch,fov,l,t,w,h] of views){
        n.play();n.clear();c.clearViewOffset();
        n.DREAD.on=false;n.navUpdate(x,z);
        Object.assign(n.GAME,{time:12.35,playT:0,intermission:true,interT:1e6,wave:3,bannerT:0,toSpawn:0});
        Object.assign(n.WX,{state:'rain',forced:'rain',precip:.72,snow:0,wet:1,cover:0,flash:0});
        n.pose({x,z,yaw,pitch,y:0,eyeH:1.62,fov,vmIn:1,grounded:true,vx:0,vy:0,vz:0});
        n.run(7);
        n.pose({x,z,yaw,pitch,y:0,eyeH:1.62,fov});
        for(let i=0;i<18;i++)n.renderOnce();
        const ctx=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
        function sample(dx,dy){
          c.setViewOffset(W,H,dx,dy,W,H);
          // A new projection is a new node frame, even if all the
          // samples happen before the browser's next animation tick.
          const R=n.renderer,nf=R._nodes.nodeFrame;
          nf.update();R.info.frame=nf.frameId;
          n.GPOST.pipe.render();
          ctx.drawImage(gl,l,t,w,h,0,0,w,h);
          const rgb=ctx.getImageData(0,0,w,h).data;
          const y=new Uint8Array(w*h);
          for(let i=0;i<y.length;i++)y[i]=Math.round(.2126*rgb[4*i]+.7152*rgb[4*i+1]+.0722*rgb[4*i+2]);
          return y;
        }
        sample(0,0);
        const base=sample(0,0),control=sample(0,0);
        let changed=0,brightness=0,contrast=0;
        for(let i=0;i<base.length;i++){
          if(base[i]!==control[i])changed++;
          brightness+=base[i];
          if(i>w&&i%w)contrast+=Math.hypot(base[i]-base[i-1],base[i]-base[i-w]);
        }
        const axes=[];
        for(const [dx,dy] of [[1,0],[0,1]]){
          const frames=[base];
          for(let j=1;j<=8;j++){
            frames.push(sample(dx*j/8,dy*j/8));
            if(!(j%4))await new Promise(requestAnimationFrame);
          }
          const delta=frames.slice(1).map((a,j)=>{
            let err=0;
            for(let i=0;i<a.length;i++)err+=Math.abs(a[i]-frames[j][i]);
            return err/a.length;
          });
          let count=0,variation=0,movement=0,large=0;
          for(let i=0;i<base.length;i++){
            let path=0;
            for(let j=1;j<=8;j++)path+=Math.abs(frames[j][i]-frames[j-1][i]);
            const move=Math.abs(base[i]-frames[8][i]),excess=path-move;
            movement+=move;variation+=excess;
            if(excess>40)large++;
            count++;
          }
          axes.push({dx,dy,count,large,delta,excess:variation/count,movement:movement/count});
        }
        rows.push({name,axes,changed,brightness:brightness/base.length,contrast:contrast/base.length});
      }
    }finally{c.clearViewOffset();n.DBG.noVM=old;n.renderOnce()}
    return {api:n.backend(),look:n.SETTINGS.look,quality:n.SETTINGS.quality,w:n.R3.W,h:n.R3.H,rows};
  });
  save('lens-phase',data);
  assert.deepEqual([data.look,data.quality,data.w,data.h],['noir',2,1920,1080]);
  for(const r of data.rows){
    assert.ok(r.brightness>30&&r.brightness<160&&r.contrast>7,r.name+' missing');
    assert.ok(r.changed<3,r.name+' drifted on repeat');
    for(const a of r.axes)assert.ok(a.delta.every(x=>x>.05),r.name+' duplicate rendered phase');
    const large=r.axes.reduce((s,x)=>s+x.large,0);
    const count=r.axes.reduce((s,x)=>s+x.count,0);
    // Fewer than 4.1% of the billboard samples and 5.8% of the jet
    // samples may reverse by more than twenty luma codes and return.
    const limit=r.name==='screen'?.041:.058;
    assert.ok(large/count<limit,r.name+' unstable '+large+'/'+count);
  }
};
