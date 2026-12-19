// Browser test of the walking kit in the world pass. Run through rebirth.cjs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const result={};
  const cases=['idle','crouch','sprint','rush','hop','strafe','draw','low','classic','shadow','shaft','run'];
  for(const name of cases){
    const {images,...stats}=await p.evaluate(name=>{
      const N=NQ,P=N.PLAYER,A=N.ARCHER,B=N.BOW,{keys}=N.INPUT;
      const shadow=name==='shadow'||name==='shaft',draw=name==='draw'||name==='shaft';
      N.SETTINGS.camera=name==='classic'?'classic':'body';
      const start=shadow?[3.1,24.8,2.326,-.489]:[0,31.44,0,name==='low'?-.855:name==='rush'?-.035:-1.45];
      for(const k of Object.keys(keys))keys[k]=false;
      N.DBG.noVM=false;N.DREAD.on=false;N.DREAD.next=1e5;
      N.bow('ready',0,0);
      Object.assign(B,{walkAmt:0,sprintAmt:0,walkPhase:0,hold:0,kick:0});
      resetScene(start);
      if(N.SETTINGS.look==='photo')Object.assign(N.WX,{state:'dry',forced:'dry',precip:0,wet:.3,snow:0,cover:0,flash:0});
      for(let i=0;i<6;i++)N.renderOnce();
      const programs=N.renderer.info.memory.programs;
      keys.KeyC=name==='crouch';keys.KeyA=name==='strafe';
      keys.KeyW=['sprint','rush','run','low'].includes(name);keys.ShiftLeft=['sprint','rush'].includes(name);
      if(draw)N.bowStartDraw();
      const images=[],poses=[],frames=draw?[17,40,60,70]:name==='hop'?[8,16,24,34,44]:
        ['run','rush','sprint','strafe'].includes(name)?[18,22,26,30,34,38,42,46,50,54,58,62]:[28];
      for(let i=1;i<=frames.at(-1);i++){
        keys.Space=name==='hop'&&i<=4;
        N.step(1/60);N.renderOnce();
        if(!frames.includes(i))continue;
        const feet=A.feet.map(f=>[...f.sole,...f.knee,...f.hip,f.plant]);
        poses.push({i,feet,draw:B.draw,y:P.y,x:P.x,z:P.z,crouch:P.crouch,amps:[B.walkAmt,B.sprintAmt]});
        images.push(snap());
      }
      return {images,poses,programs,end:N.renderer.info.memory.programs,active:A.active,shadow:A.shadow?.visible,n:A.shadow?.count};
    },name);
    for(const [i,data] of images.entries()){
      fs.writeFileSync(path.join(process.argv[2],name+'-'+i+'.jpg'),Buffer.from(data,'base64'));
    }
    result[name]=stats;
    save('archer',result);
    assert.equal(stats.programs,stats.end,'unexpected shader compile during '+name);
    assert.equal(stats.active,name!=='classic');
    assert.equal(stats.shadow,stats.active);
    assert.ok(stats.n<=40&&stats.n>12);
    for(const m of stats.poses)for(const f of m.feet)assert.ok(f.slice(0,-1).every(Number.isFinite));
    if(name==='hop')assert.ok(stats.poses.some(m=>m.y>.94));
    if(name==='crouch')assert.ok(stats.poses.some(m=>m.crouch>.94));
    if(name==='draw')assert.ok(stats.poses.at(-1).draw>.999);
    if(name==='sprint')assert.ok(stats.poses.at(-1).amps[1]>.9);
    console.log(name,images.length,'poses, new programs',stats.end-stats.programs);
  }
};
