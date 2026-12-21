// Follow the live catchment across pressure phases, shoot its floor, rim
// and centre and check that a footfall cannot erase a fresh arrow wake.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const report=await page.evaluate(async()=>{
    const n=NQ,G=n.GAME,C=n.CASCADE,P=n.PLAYER,I=n.INPUT;
    const hit=n.AUD.thunk,events=[],shots=[],original=n.SETTINGS.look;
    n.noLoop(true);n.play();n.clear();n.DREAD.on=false;
    n.AUD.thunk=(at,kind)=>events.push({at,kind});
    function reset(x,z,y,yaw,pitch){
      n.clear();
      Object.assign(G,{intermission:true,interT:1e5,bannerT:0,toSpawn:0,time:13});
      n.pose({x,z,y,yaw,pitch,eyeH:1.62,vx:0,vy:0,vz:0,sink:0,swayX:0,swayY:0,grounded:true,
        vmIn:1,winded:false,stam:5,crouch:0});
      n.navUpdate(x,z);n.bow('ready',0,0);P.ammo[0]=20;I.mouseDown=false;I.keys={};
    }
    try{
      reset(0,7,0,0,-.123);
      let min=10,max=0,maxError=0,farthest=0,nearest=6,phase=0;
      for(let i=0;i<32;i++){
        G.time=i*.469;
        n.WX.flowX=Math.sin(i*.418)*1.21;n.WX.flowZ=Math.cos(i*.418)*1.21;
        n.renderOnce();
        for(const [j,p] of C.ends.entries()){
          const t=p.z,launch=G.time-t;
          const actual=3.251+.613*Math.sin(launch*1.31-j*Math.PI/2)+.26*Math.sin(launch*.82+j*Math.PI*7/6);
          const y=1.068+actual*t-4.905*t*t;
          const x=(1.397+t*2.064)*Math.sin(j*Math.PI/6)+C.wind.value.x*t*t;
          const z=(1.397+t*2.064)*Math.cos(j*Math.PI/6)+C.wind.value.y*t*t;
          maxError=Math.max(maxError,Math.abs(y-.992),Math.hypot(x-p.x,z-p.y),Math.abs(p.w-actual));
          min=Math.min(min,p.w);max=Math.max(max,p.w);
          farthest=Math.max(farthest,Math.hypot(p.x,p.y));nearest=Math.min(nearest,Math.hypot(p.x,p.y));
          if(p.w<9.81*t)phase++;
        }
      }
      const shoot=kind=>{
        const i=events.length,before=n.CONTACTS.seed;
        n.bow('drawing',1,0);n.fire(0,1);
        const arrow=n.PROJ.at(-1);
        n.run(7);
        const {x,y,z,dir,contact,stuck}=arrow,px=x+.05*dir[0],pz=z+.05*dir[2];
        const impact=n.stepRings[0].origin.value,spot=events[i]?.at;
        shots.push({kind,sound:events[i]?.kind,stuck,px,pz,height:y+.05*dir[1],mark:n.CONTACTS.seed-before,
          count:events.length-i,contact:contact?.kind,r:Math.hypot(px,pz),active:G.time-impact.z,
          acousticError:spot?Math.hypot(spot.x-px,spot.z-pz):null,
          wakeError:Math.hypot(px-impact.x,pz-impact.y),level:impact.w});
      };
      for(let side=0;side<8;side++){
        const a=side*Math.PI/4;
        for(const r of [1.78,2.34,3.08,3.997]){
          reset(r*Math.sin(a),r*Math.cos(a),1,a,-Math.PI/2);
          shoot(r<3.4?'basin':'metal');
        }
        reset(7*Math.sin(a),7*Math.cos(a),0,a,-.119);shoot('basin');
        reset(6*Math.sin(a),6*Math.cos(a),0,a,-.231);shoot('metal');
      }
      reset(0,2.54,1,0,-Math.PI/2);
      shoot('basin');
      const at=n.stepRings[0].origin.value.clone();
      I.keys.KeyD=true;
      let steps=0;
      for(let i=0;i<26;i++){
        n.step(1/60);
        if(n.stepRings.slice(1).some(q=>q.origin.value.z>at.z&&q.origin.value.w===.992))steps++;
      }
      I.keys.KeyD=false;
      const same=n.stepRings[0].origin.value.equals(at);
      reset(0,7,0,0,-.119);
      n.SETTINGS.look='blackout';n.setTheme('blackout');n.renderOnce();
      const dark=C.running.value;shoot('basin');
      n.SETTINGS.look=original;n.setTheme(original);n.renderOnce();
      return {shots,dark,lit:C.running.value,steps,same,min,max,maxError,nearest,farthest,phase,
        depth:C.surface.renderOrder,objects:[C.surface,C.spray,C.jets].map(m=>[m.layers.mask,m.visible,m.geometry.index.count])};
    }finally{
      n.AUD.thunk=hit;I.keys={};n.clear();
      if(n.SETTINGS.look!==original){n.SETTINGS.look=original;n.setTheme(original);n.renderOnce()}
    }
  });
  save('cascade',report);
  const {shots,dark,lit,steps,same,min,max,maxError,nearest,farthest,phase,depth,objects}=report;
  const failed=shots.filter(s=>s.count!==1||!s.stuck||s.sound!==s.kind||Math.abs(s.height-1)>.0001||
    s.kind==='basin'&&(s.contact!=='water'||s.mark!==0||s.active>.13||s.active<0||
        s.wakeError>.0001||s.acousticError===null||s.acousticError>.0001||s.level!==.992));
  console.log({shots:shots.length,bad:failed.length,first:failed[0],maxError,min,max,nearest,farthest,phase,dark,lit,steps,same,depth,objects});
  assert.equal(failed.length,0);assert.equal(shots.length,50);
  assert.ok(same&&steps>0);
  assert.ok(min<2.6&&max>3.9&&maxError<.0002&&phase===384);
  assert.ok(nearest>1.5&&farthest<3.44);
  assert.equal(dark,0);assert.equal(lit,1);
  assert.ok(depth<0&&objects.every(([mask,visible,count])=>mask===256&&visible&&count>0));
};
