// Use real heel strikes, projectiles and material shaders. No injected hits.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const shots=process.argv[2],out=[];
  for(const name of ['snow','tracks','rain','boot','day','ground','wall']){
    const {data,...sample}=await p.evaluate(name=>{
      const N=NQ,P=N.PLAYER,C=N.CONTACTS,B=N.BOW;
      N.DBG.noVM=name!=='boot';N.DREAD.on=false;N.DREAD.next=1e6;
      const walk=!['wall','ground'].includes(name),snow=['snow','tracks','boot'].includes(name);
      const dry=name==='day'||!walk;
      const look=dry?'photo':name==='rain'?'noir':'dawn';
      N.SETTINGS.look=look;N.setTheme(look);N.PR.k=1;
      for(const k in N.INPUT.keys)N.INPUT.keys[k]=false;
      resetScene(walk?[.3,30,0,-.09]:name==='ground'?[.3,31.1,0,-.45]:[0,10,0,-.196]);
      Object.assign(N.WX,{state:snow?'snow':dry?'dry':'rain',forced:snow?'snow':dry?'dry':'rain',wet:dry?.29:snow?.42:1,
        cover:snow?.93:0,snow:snow?1:0,precip:dry?0:snow?.39:.51,flash:0});
      Object.assign(B,{walkAmt:0,sprintAmt:0,walkPhase:0,hold:0,kick:0});
      N.bow('ready',0,0);C.marks.length=0;P.lastSoak=-30;P.ammo[0]=18;
      for(let j=0;j<8;j++)N.renderOnce();
      const programs=N.renderer.info.memory.programs;
      let pin=null;
      if(walk){
        N.INPUT.keys.KeyW=true;
        for(let j=0;j<106;j++){N.step(1/60);N.renderOnce()}
        N.INPUT.keys.KeyW=false;
        if(name==='boot'){P.pitch=-1.45;for(let j=0;j<18;j++)N.step(1/60)}
        else{
          const mark=C.marks.at(-2);
          N.pose({x:mark?.x??P.x,z:(mark?.z??P.z)-1.26,yaw:Math.PI,pitch:name==='tracks'?-.44:-.96,crouch:1,eyeH:1.11,roll:0,vx:0,vy:0,vz:0});
        }
      }else{
        N.fire(0,1);
        for(let i=0;i<26;i++){N.step(1/60);N.renderOnce()}
        const a=N.PROJ.find(q=>q.stuck);
        if(!a)throw Error('Arrow did not stop at '+name);
        const h=a.contact||a;
        pin={xyz:[a.x,a.y,a.z],h:a.contact,depth:a.embed,dir:a.dir};
        const ox=.841,oz=.389,dy=name==='ground'?-.818:-.494;
        N.pose({x:h.x+ox,z:h.z+oz,yaw:Math.atan2(ox,oz),pitch:dy,eyeH:1.025,crouch:1,roll:0});
      }
      for(let j=0;j<15;j++)N.renderOnce();
      const t=performance.now();
      let count=0;
      for(let i=0;i<256;i++)if(N.contactSurface((i%8)*.21-1,.02,7+i*.1,[0,-1,0],.105))count++;
      const rayMs=(performance.now()-t)/256;
      return {name,data:snap(),pos:[P.x,P.z],pin,blocks:C.blocks,rays:count,rayMs,instances:C.mesh.count,
        marks:C.marks.map(m=>[m.tile,m.side,m.x,m.y,m.z]),late:N.renderer.info.memory.programs-programs};
    },name);
    out.push(sample);save('prints',out);console.log(name,sample.instances,sample.rays,sample.rayMs.toFixed(4),sample.pin?.h?.kind||'',sample.late);
    fs.writeFileSync(path.join(shots,name+'.jpg'),Buffer.from(data,'base64'));
  }
  for(const s of out){
    assert.ok(s.rays>215&&s.blocks>2000);assert.equal(s.late,0);
    assert.ok(s.marks.flat().every(Number.isFinite));
    if(s.name==='day')assert.equal(s.instances,0);
    if(s.name==='snow'||s.name==='tracks'||s.name==='rain'){
      assert.ok(s.instances>=5);
      assert.ok(s.marks.every((m,i)=>m[0]===(s.name==='rain'?2:0)&&(!i||m[1]!==s.marks[i-1][1])));
    }
    if(s.name==='wall'){assert.ok(s.pin.h?.nz>.95);assert.equal(s.instances,1)}
    if(s.name==='ground'){
      assert.ok(s.pin.h?.ny>.98);assert.equal(s.instances,1);
      const h=s.pin.h;
      assert.ok(Math.hypot(s.marks[0][2]-h.x,s.marks[0][3]-h.y,s.marks[0][4]-h.z)<.001);
    }
  }
};
