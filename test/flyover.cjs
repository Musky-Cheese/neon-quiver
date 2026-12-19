// Launch from the south gate, fire at the viaduct, grapple along both
// spans and walk underneath. Check sky visibility above and below it.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const result=await p.evaluate(async()=>{
    const N=NQ,{GAME:G,PLAYER:P,HOOK:H}=N,M=N.occMap().image,B=N.NQU.uOccB.value;
    const read=(x,z)=>M.data[(Math.floor((x-B.x)*B.z*M.width)+M.width*Math.floor((z-B.y)*B.w*M.height))*4+1]*.1;
    const failures=[],hooks=[],arrows=[],check=(ok,...t)=>{if(!ok)failures.push(t)};
    const roofs=N.WORLD.roofs.filter(b=>b.z1>75&&b.z0<85&&b.x0<5&&b.x1>-5);
    const floors=N.WORLD.boxes.filter(b=>b.z1>75&&b.z0<85&&b.x0<5&&b.x1>-5);
    function place(x,z,yaw,pitch,y=0){
      Object.assign(H,{state:'idle',cd:0,t:0});N.INPUT.keys={};
      resetScene([x,z,yaw,pitch,y]);P.hp=100;
      Object.assign(N.LENS,{chk:0,t:-1,cover:0});G.interT=1e5;
    }
    N.play();
    for(const [x,z,top] of [[0,74,6.5],[0,75,5.85],[0,77.6,6.5],[1.28,80,5.85],[0,85,5.85],[-2.2,86.34,6.5]]){
      place(x,z,0,1.546);N.renderOnce();
      const h=N.hookAim();
      check(N.LENS.cover===1&&read(x,z)>6,'weather gap',x,z,read(x,z),N.LENS.cover);
      check(h&&Math.abs(h.y-top)<.074,'anchor gap',x,z,h);
      N.fire(0);const a=N.PROJ.at(-1);
      N.run(12);
      arrows.push([x,z,a.y,a.stuck]);
      check(a.stuck&&Math.abs(top-a.y)<.19,'arrow escaped',x,z,a.y,a.stuck);
    }
    for(const [z,y] of [[72.4,0],[87.6,0],[76,7.54],[80,7.54],[86,7.54]]){
      place(0,z,0,0,y);N.renderOnce();
      check(!N.LENS.cover,'false shelter',z,y);
    }
    for(const rate of [30,60,120])for(const [z,dir,tilt] of [[74,1,1.538],[76,-1,1.5],[82,1,1.431],[86,1,1.535],[69,-1,.65],[90,1,.69]]){
      place(.05,z,dir>0?0:Math.PI,tilt);
      const aim=N.hookAim();
      N.hookFire();
      let step=0,peak=0;
      for(let i=0;i<rate*3.3;i++){
        const x=P.x,v=P.z;
        N.run(1,1/rate);
        step=Math.max(step,Math.hypot(x-P.x,v-P.z));peak=Math.max(peak,P.y);
        if(i>rate&&H.state==='idle'&&P.grounded)break;
      }
      hooks.push([rate,z,step,peak,P.hp,P.x,P.y,P.z]);
      check(aim&&peak>2&&peak<6.6&&P.grounded&&P.y<1&&step<28/rate,'failed hook',hooks.at(-1));
    }
    place(0,66,Math.PI,0);N.INPUT.keys={KeyW:true};N.run(306);
    check(P.z>90&&Math.abs(P.x)<.15,'blocked road',P.x,P.z);
    N.INPUT.keys={};N.play();
    return {roofs,floors,arrows,hooks,failures};
  });
  save('flyover',result);
  console.log(result.arrows.length,'shots',result.hooks.length,'hooks',result.failures.length,'failures',result.failures.slice(0,4));
  assert.equal(result.failures.length,0);
};
