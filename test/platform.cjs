// Shoot both sides of each shelter in the current world. Recover the
// audio position and the exact mark left on the visible face.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const report=await page.evaluate(()=>{
  const n=NQ,P=n.PLAYER,G=n.GAME,I=n.INPUT,shots=[],paths=[],events=[];
  const tone=n.AUD.busyLine,hitSound=n.AUD.thunk;
  n.AUD.busyLine=p=>events.push(['bell',p]);
  n.AUD.thunk=(p,s)=>events.push([s,p]);
  n.noLoop(true);n.play();n.DREAD.on=false;
  function reset(x,z,yaw=0,pitch=0,y=0){
    n.clear();
    Object.assign(G,{time:42,wave:2,playT:0,intermission:true,interT:9e4,bannerT:0,toSpawn:0});
    n.pose({x,z,y,yaw,pitch,vx:0,vy:0,vz:0,swayX:0,swayY:0,sink:0,stam:5,winded:false,crouch:0,eyeH:1.62,grounded:true});
    n.navUpdate(x,z);I.keys={};I.mouseDown=false;n.bow('ready',0,0);P.ammo[0]=20;
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=t*3.4,z=s*12.5,b=s===1&&t<0;
    function hit(k,u,v,h,expected,side=1){
      const pitch=h===null?Math.PI/2:Math.atan2(h-1.58,4-side*v);
      reset(x+u,z+s*(h===null?v:4*side),s*side===1?0:Math.PI,pitch);
      if(k==='rearm')G.time+=1.4;
      const first=events.length,before=n.CONTACTS.seed;
      n.bow('drawing',1,0);n.fire(0,1);
      const a=n.PROJ.at(-1);
      n.run(3);
      const c=a.contact,mark=n.CONTACTS.seed!==before?n.CONTACTS.marks.at(-1):null;
      shots.push({s,t,k,expected,evt:events.slice(first),side,stamp:mark&&mark.tile,normal:c?.nz,kind:c?.kind,stuck:a.stuck,hit:c&&[c.x,c.y,c.z],embed:a.embed,
        depth:((a.z+.05*a.dir[2])-z)*s,height:a.y+.05*a.dir[1]});
    }
    hit('through',0,.24,1.44,false);
    hit('map',(b?-.442:.488)*s,.29,b?1.37:1.52,true);
    hit('mast',-.82,.27,1.21,true);
    hit('plate',.01,.46,2.24,s>0||t>0);
    hit('span',.47,.7,null,true);
    hit('gap',-.36,.747,null,!b);
    const map=(b?-.442:.488)*s,call=-.755*Math.sign(map);
    hit('switch',call,.49,1.324,true);
    hit('debounce',call,.49,1.324,true);
    hit('rearm',call,.49,1.324,true);
    hit('grille',call,.489,1.523,true);
    hit('switch-back',call,.299,1.324,true,-1);
    hit('map-back',map,.231,b?1.37:1.52,true,-1);
    hit('plate-back',.08,.12,2.35,s>0||t>0,-1);
    reset(x,z+s*3,s===1?0:Math.PI);
    I.keys={KeyW:true,ShiftLeft:true};n.run(56);
    paths.push({s,t,k:'front',x:P.x,y:P.y,z:P.z});
    reset(x,z-s*3,s===1?Math.PI:0);
    I.keys={KeyW:true,ShiftLeft:true};n.run(56);
    paths.push({s,t,k:'back',x:P.x,y:P.y,z:P.z});
  }
  for(const x of [0,-1.36,1.36]){
    reset(x,18);I.keys={KeyW:true,ShiftLeft:true};n.run(68);
    paths.push({k:'lane',from:x,x:P.x,z:P.z,y:P.y});
  }
  for(const [x,z] of [[-3.4,12.5],[3.4,12.5],[-3.76,13.21],[3.76,13.21]]){
    reset(x,z,0,0,4.1);P.grounded=false;n.run(61);
    paths.push({k:'land',from:[x,z],x:P.x,z:P.z,y:P.y});
  }
  n.AUD.busyLine=tone;n.AUD.thunk=hitSound;
  return {shots,paths};
 });
 save('platform',report);
 const glass=/^(plate|map)/;
 for(const v of report.shots){
   const name=[v.s,v.t,v.k].join('/');
   assert.equal(v.stuck,v.expected,name);
   if(!v.expected){
     assert.equal(v.stamp,null,name);
     assert.equal(v.evt.length,0,name);
     continue;
   }
   const cover=glass.test(v.k);
   assert.equal(v.stamp,cover?6:5,name);
   const [medium,p]=v.evt.at(-1);
   assert.equal(medium,cover?'glass':'metal',name);
   assert.ok(Math.hypot(p.x-v.hit[0],p.y-v.hit[1],p.z-v.hit[2])<.002,name);
   assert.equal(v.evt.filter(e=>e[0]==='bell').length,/^(switch|rearm)$/.test(v.k)?1:0,name);
   if(cover){
     assert.ok(v.normal*v.side*v.s>.999,name);
     assert.ok(Math.abs(v.hit[2]*v.s-12.5-v.depth)<.001,name);
   }
 }
 for(const a of report.paths){
   if(a.k==='land')assert.ok(a.y>3.01&&a.y<3.16,'canopy');
   else if(a.k==='lane')assert.ok(Math.abs(a.from-a.x)<.03&&a.z<9.21,'spawn lane');
   else assert.ok(Math.abs(a.z*a.s-12.5-(a.k==='front'?.81:-.67))<.09,'bench footprint');
 }
 console.log(report.shots.length,'arrows over four stops and',report.paths.length,'player paths');
};
