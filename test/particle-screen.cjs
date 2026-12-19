// Check the effects at the actual lens output. A particle can have valid
// CPU data, and still disappear when the vertex builder reuses a value
// calculated inside another effect's conditional.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(async()=>{
    resetScene([0,25,0,0]);
    const N=NQ,p=N.PLAYER,buffer=N.PART;
    const hidden=N.DBG.noVM,cv=document.querySelector('#gl'),W=cv.width,H=cv.height;
    const sample=document.createElement('canvas');
    sample.width=W;sample.height=H;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    const pixels=async()=>{
      for(let i=0;i<6;i++)N.renderOnce();
      const im=new Image();
      im.src=cv.toDataURL('image/png');
      await im.decode();
      ctx.drawImage(im,0,0);
      return ctx.getImageData(0,0,W,H).data;
    };
    N.DBG.noVM=true;
    N.particles(100);
    const a=await pixels(),sources=[];
    // Use a black-free palette over the street. The particles sit at
    // eye level on one plane so their screen-space regions are disjoint.
    try{
      for(const [i,mode] of [0,1,3,7,8,9,6].entries()){
        const x=p.x+(i-3)*.71,y=p.y+p.eyeH,z=p.z-3.7;
        const params=mode>=9?[.044,.111,0]:mode===6?[0,.182,0]:[.32,.24,1];
        const size=mode===6?.078:mode===9?.103:.484;
        buffer.data.set([x,y,z,3.2,.21,1.8,1,size,mode,...params],i*12);
        sources.push({mode,x,y,z});
      }
      buffer.n=sources.length;
      const b=await pixels();
      return sources.map(({mode,x,y,z})=>{
        const [u,v]=N.toScreen(x,y,z,W,H);
        const r=Math.max(10,Math.floor(H*.041));
        let strong=0,peak=0,sum=0;
        for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
          const k=4*((Math.round(v)+j)*W+Math.round(u)+i);
          const d=Math.max(...[0,1,2].map(c=>Math.abs(a[k+c]-b[k+c])));
          if(d>=31)strong++;
          peak=Math.max(peak,d);sum+=d;
        }
        return {mode,u:Math.round(u),v:Math.round(v),peak,strong,mean:sum/(2*r+1)**2};
      });
    }finally{N.DBG.noVM=hidden;N.particles(100)}
  });
  save('particles',report);
  console.table(report);
  for(const r of report){
    assert.ok(r.strong>=16&&r.peak>41,'missing particle at the lens '+JSON.stringify(r));
  }
};
