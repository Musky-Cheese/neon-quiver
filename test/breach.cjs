// Real bow releases at a stationary armored target. Exercise the collision,
// damage, sound, recovery and skinned attachments together.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const result=await page.evaluate(()=>{
  const N=NQ,G=N.GAME,P=N.PLAYER,B=N.BOW,rows=[];
  const clock=[],bounds=[],hits=[];
  const levels={};
  if(N.MZ.brute){
    for(const key of ['close','mid','geo','far','remote']){
      const g=N.MZ.brute[key],part=g.attributes.part,a=g.index.array;
      let plates=0;
      for(let i=0;i<a.length;i+=3){
        const face=Number(part.getX(a[i])===8)+Number(part.getX(a[i+1])===8)+Number(part.getX(a[i+2])===8);
        if(face&&face!==3)throw Error('Mixed shell triangle '+key);
        if(face)plates++;
      }
      levels[key]=plates;
    }
  }
  const old=N.AUD.helmet;
  N.AUD.helmet=pos=>hits.push([pos.x,pos.y,pos.z]);
  function reset(kind='brute',named=false){
    N.play();resetScene([0,30,0,.093]);
    N.navUpdate(0,30);N.OBJ.armed=false;
    Object.assign(G,{wave:4,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false});
    const z=N.spawnZombie(kind,0,24,4);
    Object.assign(z,{mzAlpha:named,scale:kind==='brute'?1.55:1,speed:0,yaw:0,lane:0,flank:0,los:true,losT:5,seed:.41});
    for(let i=0;i<7;i++){
      N.step(1/60);
      Object.assign(z,{x:0,z:24,sp:0,speed:0,mvx:0,mvz:0});
    }
    return z;
  }
  function strike(z,power=1,type=0,part='head',bow=false,hz=60){
    B.recurve=bow;P.ammo[type]=7;
    const [x,y,w]=part==='head'?z.head:z.a.map((v,i)=>.63*v+.37*z.b[i]),d=Math.hypot(P.x-x,P.z-w);
    N.pose({yaw:Math.atan2(P.x-x,P.z-w),pitch:Math.atan2(y-P.y-P.eyeH+.065,d),swayX:0,swayY:0,sink:0});
    N.bow('drawing',power,type);
    const last=z.hp,mask=N.wearsHelmet(z);
    N.fire(type,N.bowRelease());
    const a=N.PROJ.at(-1),k=a.tok;
    for(let i=0;i<Math.ceil(hz*.18)&&!a.hits.includes(z);i++)N.step(1/hz);
    const hit=a.hits.includes(z),s=z.stuck.at(-1)?.surface;
    return {hit,damage:last-z.hp,part:z.cuts?.at(-1)?.part,mask,off:z.helmetGone,dead:z.dead,
      pieces:N.DEBRIS.filter(d=>d.shell).length,shots:G.shots,quiver:z.quiver,
      paid:k?!!(k.z===z&&!k.done&&k.proj===null):null,
      plateAnchor:s&&z.rig?.mz?s.points.some(i=>z.rig.mesh.geometry.attributes.part.getX(i)===8):false};
  }
  try{
   for(const [kind,pow,type,part] of [['partial',.92,0,'head'],['edge',.94,0,'head'],['body',1,0,'body'],['frost',1,4,'head'],['pierce',1,3,'head'],['walker',1,0,'head'],['named',1,0,'head']]){
    const z=reset(kind==='walker'?'walker':'brute',kind==='named');
    const shot=strike(z,pow,type,part);
    rows.push({kind,rig:z.rig?.mz?.name||'parts',...shot});
   }
   for(const hz of [20,24,30,40,60,90,120,144,240]){
    const z=reset(),first=hits.length,shots=[],heights=[];
    for(let j=0;j<3;j++){
      shots.push(strike(z,1,0,'head',true,hz));
      for(let i=0;i<Math.ceil(hz*1.42);i++){
        N.step(1/hz);
        const d=N.DEBRIS.find(d=>d.shell);
        if(d)heights.push(N.shellBottom(d.mesh,d.shell.frame.elements));
      }
    }
    const d=N.DEBRIS.find(d=>d.shell);
    if(!d)throw Error('Missing shell at '+hz+' Hz '+JSON.stringify(shots));
    // Follow the last bounce even when the closed mask rolls on a cheek.
    for(let i=0;i<Math.ceil(hz*2)&&!d.shell.sleep;i++){
      N.step(1/hz);
      heights.push(N.shellBottom(d.mesh,d.shell.frame.elements));
    }
    const [x,,w]=d.p;
    const floor=N.groundAt(x,w,0,.016);
    const face=N.contactSurface(x,floor+.04,w,[0,-1,0],.045);
    const surface=face?.ny>.85?Math.max(floor,face.y):floor;
    const shell={surface,sleep:d.shell.sleep,contacts:hits.length-first,low:Math.min(...heights),rest:heights.at(-1),
      point:d.p.slice(),delta:Math.abs(1-d.shell.q.length())};
    clock.push({hz,shots,shell});
    // A brute can also drop a six-arrow cache. Account only for spent shafts.
    N.PICKUPS.length=0;
    P.ammo[0]=0;
    N.pose({x:z.x,z:z.z,y:z.floor||0});
    N.run(4);
    const recovery=[P.ammo[0],z.quiver];N.run(3);
    bounds.push([hz,...recovery,P.ammo[0]]);
   }
  }finally{N.AUD.helmet=old}
  return {rows,levels,clock,bounds,hits,lost:N.GPU.lost};
 });
 save('breach',result);
 console.log(result.rows.map(x=>[x.kind,x.rig,x.part,x.damage.toFixed(2),x.off,x.pieces]));
 console.log(result.clock.map(x=>[x.hz,x.shots.map(y=>y.damage.toFixed()).join(' '),x.shell.low,x.shell.rest,x.shell.contacts,x.shell.sleep]));
 console.log(result.bounds);
 assert.ok(!result.lost);
 if(result.rows[0].rig==='brute'){
   const {close,mid,geo,far,remote}=result.levels;
   assert.ok(close>mid&&mid===geo&&geo>far&&far>remote&&remote>0,'shell must be visible across LODs');
 }
 for(const x of result.rows){
   assert.ok(x.hit&&!x.plateAnchor,x.kind);
   if(x.kind==='body')assert.equal(x.part,'body');
   const exposed=x.kind==='edge'||x.kind==='pierce'||x.kind==='named'&&x.rig==='parts';
   assert.equal(x.off,exposed,x.kind);
   assert.equal(x.pieces,Number(exposed),x.kind);
 }
 for(const {hz,shots,shell} of result.clock){
   const [a,b,c]=shots;
   assert.ok(Number.isFinite(shell.surface)&&Math.abs(shell.surface-.02)<.001,hz+' expected plaza paving');
   assert.ok(a.mask&&!b.mask&&!c.mask&&!a.dead&&!b.dead&&c.dead,hz+' states');
   assert.ok(shots.every(s=>s.hit&&s.off&&s.pieces===1&&s.paid&&!s.plateAnchor),hz+' follow-ups');
   assert.ok(Math.abs(b.damage/a.damage-1.35)<.001&&Math.abs(c.damage-b.damage)<.01,hz+' damage');
   assert.ok(shell.sleep&&shell.contacts===1&&shell.low>=shell.surface+.001&&shell.rest>shell.surface&&shell.rest-shell.surface<.004&&shell.delta<1e-6,hz+' landing');
 }
 for(const [x,y,z] of result.hits)assert.ok(Number.isFinite(x+y+z)&&y>.047&&y<.056,'spatial contact');
 for(const [hz,p,q,after] of result.bounds)assert.ok(p===3&&!q&&after===3,hz+' recovery');
};
