// Matched gameplay and lighting cameras for test/rebirth.cjs. The test uses real
// game pose, weapon, weather, action and projection, with no renderer patches.
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const views={
  spawn:[0,14,0,.02],shelter:[.2,15,-.81,-.014],bus:[-2,15,.56,-.13],
  deck:[-7,4,-.89,.13],civic:[.32,11,.025,.16],edge:[-19,36,2.818,-.23],
  plaza:[0,26,0,-.04],crossing:[-3,39.3,2.92,.016], canopies:[80,1,-1.61,.01],
  gate:[0,69,Math.PI,-.04],street:[-15,116,1.55,.07],pump:[14,87.4,-2.9,.11],
  stair:[-67,0,1.57,.09],passage:[-91,-34,0,.07],platform:[-111.35,-94,-.69,-.06,.44],
  ramen:[-12,43.7,3.14,-.06],lobby:[46.77,46.02,2.93,.055],
  docks:[208,0,-1.27,.13],garden:[0,196,0,.05],torii:require('./rebirth-cameras.json').torii,
  draw:[0,26,0,-.03], gear:[-4.6,16,.78,-.062],cargo:[183,-7,.59,.03],
  cloud:[-1,113,-2.6,.39],signal:[1,-55,0,.13],crane:[213,-15,-1.01,.34],
  shot:[0,20,0,-.07],reach:[0,20,0,-.075],aim:[0,20,0,-.095],
  concourse:[1,-141,.91,.025,.44],nexus:[-104,93,Math.PI,.06],
  backstreet:[38.28,40.04,-1.65,.11], clinic:[-15.95,-43.6,0,-.045],
  pavement:[2,29,.02,-.56], road:[0,88,Math.PI,-.385],
  ...JSON.parse(process.env.EXTRA||'{}')
};
module.exports=async (p,save)=>{
  const results=[],folder=process.argv[2], looks=(process.env.LOOKS||process.env.LOOK||'neon').split(',');
  const names=(process.env.VIEWS||'plaza,gate,street,ramen,torii,draw,gear,shot,reach,cloud').split(',');
  for(const look of looks) {
    await p.evaluate(({look,camera})=>{
      const N=NQ;
      if(!N.THEMES[look])throw Error(look);
      if(camera)N.SETTINGS.camera=camera;
      N.SETTINGS.look=look;N.setTheme(look);resetScene([0,25,0,-.04]);N.renderOnce();
    },{look,camera:process.env.CAMERA});
    await p.waitForFunction(k=>!NQ.REFLECT || (NQ.REFLECT.key===k && NQ.REFLECT.ready),look,{timeout:95000});
    if(look==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready',null,{timeout:120000});
    for(const name of names){
      assert.ok(views[name],name);
      const {data,...meta}=await p.evaluate(({name,pos,wet,hud,vm,light})=>{
        const N=NQ;
        N.DREAD.on=light;N.DREAD.next=1e6;N.PR.k=1;
        N.HUDVIS.on=hud;
        Object.assign(N.BOW,{lagX:0,lagY:0,walkPhase:0,walkAmt:0,sprintAmt:0,kick:0,hold:0,swayT:0});
        N.bow('ready',0,0);
        resetScene(pos);
        Object.assign(N.PLAYER,{fov:78,dmgFlash:0,dead:false,swayX:0,swayY:0});
        if(!wet)Object.assign(N.WX,{state:'dry',forced:'dry',precip:0,wet:.29,snow:0,cover:0,flash:0});
        if(wet==='snow')Object.assign(N.WX,{state:'snow',forced:'snow',snow:1,precip:.65,cover:.87,wet:.26,flash:0});
        Object.assign(N.LENS,{t:-1,chk:0,wet:0,run:0,frost:0,shell:wet==='snow'?.15:wet?.56:0,powder:wet==='snow'?.79:0});
        N.DBG.noVM=vm==='off'||(!vm&&!['spawn','gate','plaza','street','gear','draw','reach','shot','aim'].includes(name));
        if(['gate','shot','aim','reach'].includes(name)){
          const a=name==='reach'?2.8:name==='gate'?9:5.6;
          for(const [dx,dz,kind] of [[.07,a,'walker'],[1.64,a+3.2,'walker'],[-1.63,a+3.85,'runner']]){
            const z=N.spawnZombie(kind,home.x+dx*Math.cos(home.yaw)-dz*Math.sin(home.yaw),home.z-dx*Math.sin(home.yaw)-dz*Math.cos(home.yaw),5);
            // An alerted group approaching the player. Keep the same costumes,
            // stride phases and headings as the light changes between shots.
            Object.assign(z,{yaw:Math.atan2(home.x-z.x,home.z-z.z),los:true,losT:1,
              seed:dx>1?.623:dx<0?.481:.318,phase:dx+1.89,scale:z.T.scale,
              outfit:dx>1?'walker_dock':kind});
          }
        }
        if(name==='draw'||name==='aim')N.bow('drawing',1,0);
        if(name==='gear')N.bow('ready',0,3);
        for(let i=0;i<16;i++){N.run(1);N.pose(home);N.renderOnce()}
        return {data:snap(),name,actors:N.ZOMBIES.length,look:N.SETTINGS.look,pose:pos,vm:!N.DBG.noVM,expo:N.GRADE_U.uExpo.value,settings:N.SETTINGS};
      },{name,pos:views[name],wet:process.env.WX??(['neon','noir','blackout'].includes(look)?'rain':''),hud:!!process.env.HUD,vm:process.env.VM,light:!!process.env.LIGHT});
      assert.ok(data.length>6000,'blank '+name);
      fs.writeFileSync(path.join(folder,look+'-'+name+'.jpg'),Buffer.from(data,'base64'));
      if(process.env.HUD)await p.screenshot({path:path.join(folder,look+'-'+name+'-ui.png')});
      results.push(meta);
    }
    console.log(look,names.length);save('views',results);
  }
};
