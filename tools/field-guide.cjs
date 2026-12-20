// Capture the actual current HUD-free renderer. From the repo root run
// H=648 LOOK=noir Q=3 node test/rebirth.cjs ../field webgpu test tools/field-guide.cjs
// Review the files before placing the WebPs in textures/field/.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const scenes={draw:'noir',recurve:'photo',siren:'noir',window:'amber',pressure:'photo',helmet:'photo',nest:'neon',warden:'noir'};
  const log=[];
  for(const [name,look] of Object.entries(scenes)){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(name))continue;
    await page.evaluate(k=>{const n=NQ;n.SETTINGS.look=k;n.setTheme(k);n.renderOnce()},look);
    await page.waitForFunction(k=>NQ.REFLECT.key===k&&NQ.REFLECT.ready&&NQ.CLOUDS.state==='ready'&&(k!=='photo'||NQ.PR.state==='ready'),look,{timeout:120000});
    const {data,...r}=await page.evaluate(({name,look})=>{
      const n=NQ,p=n.PLAYER,g=n.GAME,b=n.BOW,saved=performance.now,random=Math.random;
      let t=2e6,seed=88309;
      try{
        performance.now=()=>t;
        Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        n.play();n.HUDVIS.on=false;n.DREAD.on=false;n.DREAD.next=1e6;
        n.PR.k=1;n.EYE.live=true;n.EYE.look=null;
        const view=(x,z,yaw,pitch,fov=62,y=0)=>{
          resetScene([x,z,yaw,pitch,y]);
          n.particles(25);n.navUpdate(x,z);
          Object.assign(g,{wave:5,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
          Object.assign(home,{fov,eyeH:1.615,swayX:0,swayY:0});
          n.pose(home);n.OBJ.armed=false;n.DBG.noVM=true;
          const rain=['noir','neon'].includes(look);
          Object.assign(n.WX,{state:rain?'rain':'dry',forced:rain?'rain':'dry',precip:rain?.48:0,
            snow:0,wet:rain?1:.36,wind:.4,gust:0,flowX:.4,flowZ:.11,cover:0,flash:0});
          n.bow('ready',0,0);
        };
        const weapon=(field,draw,arrow)=>{
          n.DBG.noVM=false;
          Object.assign(b,{recurve:field,lagX:0,lagY:0,walkPhase:0,walkAmt:0,sprintAmt:0,kick:0,hold:0,swayT:0});
          n.bow('drawing',draw,arrow);
        };
        if(name==='draw'){
          view(0,21,.01,-.061,59);
          for(const [dx,d,type]of [[.26,2.37,'walker'],[2.21,7.1,'runner'],[-2.05,10,'walker']]){
            const z=n.spawnZombie(type,dx,21-d,4);
            Object.assign(z,{yaw:Math.atan2(-dx,d),scale:z.T.scale,seed:dx>0?.342:.784,outfit:type,phase:1.72+dx,los:true,losT:1,speed:0,sleep:0});
          }
          n.run(13);weapon(false,1,0);
        }
        if(name==='recurve'){
          view(-.87,183,Math.PI-.05,-.085,74);
          weapon(true,.48,2);
        }
        if(name==='siren'){
          const a=n.rescueBars[0],k=2.841,d=5.13;
          view(a.x+d*Math.sin(k),a.z+d*Math.cos(k),k,Math.atan((n.ALARM.y-1.572)/d),52);
          n.fire(0);n.run(22);
          if(!(a.active>0))throw Error('Missed light bar');
          home.pitch=.102;
        }
        if(name==='window'){
          const q=n.GLASS_BAYS[3];
          view(q.x-q.s*3.21,q.z-q.c*3.21,Math.atan2(q.s,q.c)+Math.PI,-.013,61);
          n.bow('drawing',.45,0);n.fire(0,n.bowRelease());n.run(30);
          if(!q.cracked||q.broken)throw Error('Pane must be cracked');
        }
        if(name==='pressure'){
          const q=n.WORLD.tanks[7],k=q.yaw,d=3.64,a=.34,
            x=q.x+d*Math.sin(k+a),z=q.z+d*Math.cos(k+a);
          const dx=q.x+1.66*Math.sin(k)-x,dz=q.z+1.66*Math.cos(k)-z;
          view(x,z,Math.atan2(-dx,-dz),.073,45);
        }
        if(name==='helmet'){
          view(0,185,0,.1,53);
          const z=n.spawnZombie('brute',0,179,4);
          Object.assign(z,{scale:1.55,speed:0,yaw:0,seed:.41,los:true,losT:2});
          n.run(7);
          if(!n.wearsHelmet(z))throw Error('Missing helmet');
          const angle=.68,d=1.046;
          Object.assign(home,{x:z.head[0]+Math.sin(angle)*d,z:z.head[2]+Math.cos(angle)*d,
            y:z.head[1]+.14-home.eyeH,yaw:angle-.074,pitch:-.131,fov:49});
        }
        if(name==='nest'){
          const d=3.51,k=-.27,x=0,z=25;
          view(x+d*Math.sin(k),z+d*Math.cos(k),k,-.195,53);
          n.objStart('nest');Object.assign(n.OBJ.cur,{x,z,t:4.5,spawnT:1.53,phase:0});n.run(19);
        }
        if(name==='warden'){
          view(0,30,0,-.06,60);
          const z=g.boss=n.spawnZombie('boss',0,24,5);
          Object.assign(z,{state:'walk',y:0,vy:0,yaw:0,slamCd:0,summonCd:200,los:true,losT:2});
          n.run(1);p.x=1.52;n.run(40);
          if(!z.slamMark||z.state!=='slam')throw Error('Slam timing');
          Object.assign(home,{x:4.7,z:32.7,y:.76,yaw:.614,pitch:-.038,fov:63});
        }
        Object.assign(n.LENS,{t:-1,chk:0,wet:0,run:0,frost:0,shell:0,powder:0});
        for(let j=0;j<42;j++){t+=71;n.pose(home);n.renderOnce()}
        const cv=document.querySelector('#gl'),data=cv.toDataURL('image/webp',.921);
        return {name,look,width:cv.width,height:cv.height,data};
      }finally{n.DBG.noVM=false;n.EYE.live=false;performance.now=saved;Math.random=random}
    },{name,look});
    assert.ok(data.startsWith('data:image/webp;base64,')&&data.length>10000,name);
    const img=Buffer.from(data.split(',')[1],'base64');
    fs.writeFileSync(path.join(process.argv[2],name+'.webp'),img);
    log.push({...r,bytes:img.length});save('guide',log);
    console.log(name,r.width,r.height,img.length);
  }
};
