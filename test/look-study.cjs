// Comparable views for material, lighting and resolution review. Let the
// same GPU meter and lamp fades settle at each position, independently of
// load time and the rendering rate. These are never used for FPS timing.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const poses={
  spawn:[0,14,0,.02],plaza:[0,26,0,-.045],gear:[-4.6,16,.78,-.062],
  aim:[0,20,0,-.065],reach:[0,22,.035,-.03],gate:[0,69,Math.PI,-.047],
  span:[-.12,77,3.12,-.021],exit:[.6,84,3.166,.048],entrance:[.5,64,3.094,.073],
  fuel:[16.4,89.9,Math.PI,.067],cab:[-7.8,88,.846,-.071],
  street:[-15,116,1.55,.014],alley:[35.06,40.93,-1.56,.069],
  door:[18.32,113.4,.028,-.233],cottage:[28.22,136.41,.086,-.133],
  market:[80,1,-1.61,.021],counter:[-12.43,44.4,3.35,-.18],
  ward:[-112,111,1.57,-.1],passage:[-91,-34,0,.07],sky:[-1,113,-2.6,.39],
  torii:require('./rebirth-cameras.json').torii,shrine:[-.44,213.4,Math.PI,.06,1.16],
  ...JSON.parse(process.env.EXTRA||'{}')
};
module.exports=async(page,save)=>{
  const log=[],output=process.argv[2],q=+(process.env.Q||2);
  const views=process.env.VIEWS?.split(',')||Object.keys(poses);
  for(const [j,look] of (process.env.LOOKS||'photo,dawn,amber,smog,noir,neon,blackout').split(',').entries()){
    await page.evaluate(look=>{
      const N=NQ;
      N.SETTINGS.look=look;N.setTheme(look);resetScene([0,25,0]);N.renderOnce();
    },look);
    await page.waitForFunction(k=>NQ.REFLECT.key===k&&NQ.REFLECT.ready&&NQ.CLOUDS.state==='ready'&&(k!=='photo'||NQ.PR.state==='ready'),look,{timeout:120000});
    for(const [i,key] of views.entries()){
      assert.ok(poses[key],key);
      const {image,...data}=await page.evaluate(async({i,j,key,look,pt,torch,frames,raw,weather,sharp,show,without})=>{
        const N=NQ,prev=performance.now,native=Math.random,b=N.BOW;
        let s=51162,t=1e6+j*400000+i*10000;
        const restore=N.SKY_VOLUME?.ready.value;
        for(const c of key)s=(s*13+c.charCodeAt(0))>>>0;
        try{
          performance.now=()=>t;
          Math.random=()=> (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
          if(without&&N.SKY_VOLUME)N.SKY_VOLUME.ready.value=0;
          N.EYE.live=true;N.EYE.look=null;N.PR.k=1;
          N.DREAD.on=torch;N.DREAD.next=1e6;N.DREAD.outage.value.set(0,0,0,0);
          N.HUDVIS.on=false;N.bow('ready',0,0);
          Object.assign(b,{lagX:0,lagY:0,walkPhase:0,walkAmt:0,sprintAmt:0,kick:0,hold:0,swayT:0});
          resetScene(pt);N.particles(21);
          if(sharp!=null)N.SETTINGS.sharpness=Number(sharp);
          const wet=weather||(['neon','noir','blackout'].includes(look)?'rain':'dry');
          Object.assign(N.WX,{forced:wet,state:wet,precip:wet==='rain'?.64:wet==='snow'?.49:0,snow:wet==='snow'?1:0,
            flash:0,wet:wet==='rain'?1:look==='photo'?.45:.31,wind:.29,gust:0,flowX:.278,flowZ:.084,cover:wet==='snow'?.72:0});
          Object.assign(N.LENS,{t:-1,chk:0,wet:0,run:0,frost:0,shell:wet==='rain'?.59:0,powder:wet==='snow'?.56:0});
          const encounter=['gate','aim','reach','span'].includes(key);
          N.DBG.noVM=show?show==='off':!encounter&&!['spawn','plaza','gear','street'].includes(key);
          if(encounter){
            const a=key==='gate'?9.2:key==='reach'?2.38:5.74;
            for(const [dx,dz,kind] of [[.09,a,'walker'],[1.69,a+2.73,'walker'],[-1.69,a+3.84,'runner']]){
              const z=N.spawnZombie(kind,home.x+dx*Math.cos(home.yaw)-dz*Math.sin(home.yaw),
                home.z-dx*Math.sin(home.yaw)-dz*Math.cos(home.yaw),5);
              Object.assign(z,{yaw:Math.atan2(home.x-z.x,home.z-z.z),speed:0,sleep:0,los:true,losT:.67,
                seed:dx>1?.623:dx<0?.481:.318,phase:dx+1.89,scale:z.T.scale,outfit:dx>1?'walker_dock':kind});
            }
          }
          if(key==='gear')N.bow('ready',0,3);
          if(key==='aim')N.bow('drawing',.97,0);
          for(let n=0;n<12;n++){N.run(1);N.pose(home)}
          for(let n=0;n<frames;n++){t+=100;N.pose(home);N.renderOnce()}
          const cv=document.querySelector('#gl');
          const image=(raw?cv.toDataURL('image/png'):cv.toDataURL('image/jpeg',.971)).split(',')[1];
          return {image,key,look,pose:pt,weather:wet,actors:N.ZOMBIES.length,lens:N.EYE.inside,shade:N.EYE.shade,exposure:N.GRADE_U.uExpo.value,
            meter:await N.GPOST.meter.sample(),width:cv.width,height:cv.height,detail:N.SETTINGS.sharpness,
            api:N.backend(),q:N.SETTINGS.quality,light:!!(N.SKY_VOLUME?.ready.value>0)};
        }finally{
          if(N.SKY_VOLUME)N.SKY_VOLUME.ready.value=restore;
          N.DBG.noVM=false;N.EYE.live=false;performance.now=prev;Math.random=native;
        }
      },{i,j,key,pt:poses[key],look,frames:+(process.env.FRAMES||32),raw:!!process.env.PNG,torch:!!process.env.LIGHT,weather:process.env.WX,
          sharp:process.env.SHARP,show:process.env.VM,without:!!process.env.WITHOUT});
      assert.equal(data.q,q);assert.equal(data.look,look);
      assert.ok(data.meter.every(Number.isFinite)&&data.meter[0]>0&&data.meter[1]>.72&&data.meter[1]<1.61,key+' exposure');
      assert.ok(image.length>8000,'empty '+key);
      fs.writeFileSync(path.join(output,look+'-'+key+(process.env.PNG?'.png':'.jpg')),Buffer.from(image,'base64'));
      log.push(data);
    }
    console.log('Settled',look,views.length);save('study',log);
  }
};
