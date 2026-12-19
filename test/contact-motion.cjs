// Exercise real simulation and pooled rigs at several graphics settings.
// Run after test/rebirth.cjs <out> webgpu test
module.exports=async(page,save)=>{
  const report=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME;
    const check=(v,label,state)=>{if(!v)throw Error(label+' '+JSON.stringify(state))};
    const setup=()=>{
      n.play();resetScene([0,30,0,-.111]);n.navUpdate(0,30);
      Object.assign(g,{wave:5,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false});
      n.OBJ.armed=false;
    };
    const weights=[];
    for(const type of ['walker','runner','brute']){
      setup();
      const z=n.spawnZombie(type,0,14,3);
      Object.assign(z,{yaw:0,lane:0,flank:0,los:true,losT:6,side:-1});
      z.hunt.style='';z.speed=type==='runner'?4.42:type==='walker'?1.6:1.47;
      let steps=0,low=0,high=0,footDrop=0,drape=0,maxDelta=0,last=0,maxLoad=0;
      for(let i=0;i<302;i++){
        n.run(1);
        if(z.moveName||p.z-z.z<4)break;
        const m=z.motion,r=z.rig;
        check(r&&m&&Number.isFinite(m.strike+m.strikeVelocity+r.clothX+r.clothY+r.clothZ),'invalid pose',type);
        if(m.strike*last<0)steps++;
        if(i)maxDelta=Math.max(maxDelta,Math.abs(m.strike-last));
        last=m.strike;high=Math.max(high,m.strike);low=Math.min(low,m.strike);
        maxLoad=Math.max(maxLoad,Math.abs(m.support));
        drape=Math.max(drape,Math.hypot(r.clothX,r.clothY,r.clothZ));
        for(const side of ['L','R'])if(m[side].locked)
          footDrop=Math.max(footDrop,z.y-m[side].anchor.y);
        if(i%29===0)n.renderOnce();
      }
      const row={type,steps,low,high,maxDelta,drape,maxLoad,footDrop};
      check(low<-.002&&high>.002&&steps>=2&&maxDelta<.027&&maxLoad<=1,'missing load transfer',row);
      check(drape>.001&&drape<.056&&footDrop<.21,'cloth or ground instability',row);
      weights.push(row);
    }
    const faces=[];
    for(const name of Object.keys(n.MZ)){
      setup();
      const boss=name==='boss',type=name==='alpha'||name.startsWith('walker')?'walker':name;
      const z=n.spawnZombie(type,0,30-(boss?4:1.94),5);
      Object.assign(z,{state:'walk',y:0,yaw:0,los:true,losT:4,atkCd:70,slamCd:100,summonCd:99,
        speed:0,outfit:name,mzAlpha:name==='alpha',flank:0});
      n.run(4);n.renderOnce();p.x=.71;n.run(1);n.renderOnce();
      const r=z.rig;
      check(r.mz?.name===name,'wrong model',name);
      const sample=()=>[r.poseN,r.open,r.leftLid,r.rightLid,r.gx,r.gy,r.clothX,r.clothY,r.clothZ];
      const first=sample();
      for(let i=0;i<4;i++)n.renderOnce();
      check(first.every((v,i)=>Number.isFinite(v)&&v===sample()[i]),'duplicate render changed pose',[name,first,sample()]);
      let left=0,right=0,asym=0,open=0,closed=100,slip=0;
      for(let j=0;j<416;j++){
        z.jaw=j%90>60?.81:0;
        if(j>3)z.atkCd=z.spitCd=z.screamCd=z.climbCd=z.slamCd=100;
        n.run(1);
        left=Math.max(left,r.leftLid);right=Math.max(right,r.rightLid);
        asym=Math.max(asym,Math.abs(r.leftLid-r.rightLid));
        open=Math.max(open,r.open);closed=Math.min(closed,r.open);
        if((j%51===0||r.leftLid>.962)&&!z.dead){
          n.renderOnce();
          const root=r.mesh.matrixWorld.elements,neck=r.B.neck.matrixWorld.elements;
          const lid=r.u.uPE.value[8];
          for(let a=0;a<3;a++){
            const loss=root[a]*lid.x+root[4+a]*lid.y+root[8+a]*lid.z-neck[4+a]*r.leftLid;
            slip=Math.max(slip,Math.abs(loss));
          }
        }
      }
      const offset=.023+.019*Math.sin(z.seed);
      const row={name,left,right,asym,offset,open,closed,slip};
      check(left>.97&&right>.97&&asym>offset*9&&open>closed+.026&&slip<.0001,'lid/jaw response',row);
      faces.push(row);
    }
    return {weights,faces};
  });
  save('contact-motion',report);console.table(report.weights);console.table(report.faces);
};
