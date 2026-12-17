module.exports=async(page,save)=>{
  await page.evaluate(()=>{
    const N=NQ;N.AUD.init();N.AUD.setMusic(false);
  });
  await page.waitForFunction(()=>NQ.AUD.smp.horde?.b.length && (!NQ.AUD.smp.infected || NQ.AUD.smp.infected.b.length));
  const data=await page.evaluate(async()=>{
    const N=NQ,G=N.GAME,A=N.AUD,P=N.PLAYER;
    const results=[];
    await A.ctx.resume();
    function spawn(count){
      resetScene([0,30,0,-.115]);Object.assign(P,{hp:100,dead:false,captor:null});
      let seed=837;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      for(let i=0;i<count;i++){
        const a=i*2.39996,r=5+Math.sqrt(i)*1.78;
        const z=N.spawnZombie(i%4?'walker':'runner',Math.sin(a)*r,30-r*Math.cos(a),4);
        z.yaw=-a;
      }
    }
    let calls=0;
    const at=A.at;
    A.at=function(...args){calls++;return at.apply(this,args)};
    const render=i=>{
      P.hp=100;
      P.yaw=.36*Math.sin(i*.031);
      N.step(1/60);
      N.renderOnce();
    };
    const raf=()=>new Promise(r=>requestAnimationFrame(r));
    const stats=arr=>{
      let mean=arr.reduce((a,b)=>a+b)/arr.length;
      let sorted=arr.slice().sort((a,b)=>a-b);
      return {mean,p95:sorted[Math.ceil(sorted.length*.95)-1],p99:sorted[Math.ceil(sorted.length*.99)-1],worst:sorted.at(-1)};
    };
    for(const count of [36,48]){
      spawn(count);
      for(let i=0;i<126;i++){await raf();render(i)}
      calls=0;
      spawn(count);
      let stamp=await raf(),frames=[],steps=[];
      for(let i=0;i<360;i++){
        P.hp=100; P.yaw=.36*Math.sin(i*.031);
        const a=performance.now();
        N.step(1/60);steps.push(performance.now()-a);
        N.renderOnce();
        const b=await raf();frames.push(b-stamp);stamp=b;
      }
      results.push({count,frames:stats(frames),fps:1000/stats(frames).mean,over25:frames.filter(t=>t>25).length,simulation:stats(steps),calls,state:A.ctx.state,intervals:frames});
    }
    return results;
  });
  save('audio-bench',data);
  for(const {intervals,...stats} of data)console.log(stats);
};
