// Compare frozen frames on the real output surface, including the lens pass.
// Left, right, front and rear must rotate with the player. Near the reticle
// the colour channels must stay registered under a hit.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,canvas=document.getElementById('gl');
    const w=canvas.width,h=canvas.height;
    const c=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
    n.noLoop(true);n.play();n.DREAD.on=false;
    resetScene([0,26,.38,.04]);
    const rows=[];
    function pixels(){
      c.drawImage(canvas,0,0);
      return c.getImageData(0,0,w,h).data;
    }
    function red(a,b,x0,y0,x1,y1){
      let sum=0,count=0,peak=0;
      for(let j=Math.floor(y0*h);j<Math.ceil(y1*h);j+=3)
        for(let i=Math.floor(x0*w);i<Math.ceil(x1*w);i+=3){
          const k=4*(j*w+i);
          sum+=b[k]-a[k]-.5*(b[k+1]-a[k+1]+b[k+2]-a[k+2]);
          for(let l=0;l<3;l++)peak=Math.max(peak,Math.abs(a[k+l]-b[k+l]));
          count++;
        }
      return {mean:sum/count,peak};
    }
    for(const yaw of [.38,-2.045]){
      n.pose({...home,x:0,y:0,z:26,yaw,pitch:.04,hp:100,dmgFlash:0,hurtDirs:[],vmIn:1});
      n.renderOnce();
      for(const [name,angle] of [['front',Math.PI],['right',Math.PI/2],['rear',0],['left',-Math.PI/2]]){
        p.hp=100;p.dmgFlash=0;p.hurtDirs.length=0;
        p.hurt(24,p.x+Math.sin(yaw+angle),p.z+Math.cos(yaw+angle));
        n.SHAKE.amt=0;
        n.renderOnce();
        const hit=pixels();
        // Replay the final pass alone. A full scene draw also updates
        // auto exposure, which could otherwise mask a small channel offset.
        n.GRADE_U.uDmg.value=0;
        n.GPOST.pipe.render();
        const base=pixels();
        const ring=[red(base,hit,.4,.01,.6,.08),red(base,hit,.92,.4,.99,.6),
          red(base,hit,.4,.92,.6,.99),red(base,hit,.01,.4,.08,.6)];
        rows.push({yaw,name,ring:ring.map(k=>k.mean),centre:red(base,hit,.312,.312,.688,.688)});
      }
    }
    n.play();resetScene([0,14,0,.02]);
    return rows;
  });
  save('direction',data);
  for(const [i,r] of data.entries()){
    const msg=JSON.stringify(r);
    assert(r.ring[i%4]>25&&r.ring[i%4]>2.5*r.ring[(i+2)%4],msg);
    assert.equal(r.ring.indexOf(Math.max(...r.ring)),i%4,msg);
    assert(r.centre.peak<=1,msg);
  }
  console.log('Direction',data.length,'hit comparisons');
};
