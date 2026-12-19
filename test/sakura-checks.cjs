// Integration assertions using the built client. Run via test/rebirth.cjs.
const fs=require('node:fs'), path=require('node:path'),out=process.argv[2];
module.exports=async(p,save)=>{
  const result=await p.evaluate(()=>{
    const N=NQ,S=N.sakura,M=N.NAV,G=N.GAME,P=N.PLAYER,R=N.renderer;
    const tests={},errors=[],check=(key,val)=>{tests[key]=val;if(!val)errors.push(key);};
    const ready=R.info.memory.programs;
    const inside=(x,z)=>S.inside(S.deep,x,z);
    const areas={};
    for(const m of S.water.meshes){
      const g=m.geometry,a=g.attributes.position,b=g.attributes.basin,ix=g.index.array;
      let min=Infinity,max=0,area=0,bad=0;
      for(let i=0;i<a.count;i++){
        min=Math.min(min,b.getX(i));max=Math.max(max,b.getX(i));
        if(Math.abs(a.getY(i)-.035)>1e-6||g.attributes.normal.getY(i)!==1)bad++;
      }
      for(let i=0;i<ix.length;i+=3){
        const u=ix[i],v=ix[i+1],w=ix[i+2];
        const dy=(a.getZ(v)-a.getZ(u))*(a.getX(w)-a.getX(u))-(a.getX(v)-a.getX(u))*(a.getZ(w)-a.getZ(u));
        if(!(dy>0))bad++;area+=dy/2;
      }
      areas[m.name]={min,max,triangles:ix.length/3,area,bad};
      check(m.name,bad===0&&min>0&&max>.8&&m.material.depthWrite&&!m.material.transparent&&m.layers.isEnabled(8)&&!m.layers.isEnabled(0));
    }
    check('oneMaterial',S.water.meshes.length===3&&new Set(S.water.meshes.map(m=>m.material)).size===1);
    check('depth',N.waterAt(-11,195)===1&&N.waterAt(6,158)===1&&!N.waterAt(0,158)&&!N.waterAt(10,298)&&!N.waterAt(0,188));
    const route=[...S.trail,...S.links.flat()],districts=new Set(route.map(pt=>N.districtAt(...pt).id));
    check('district',districts.size===1&&districts.has('garden'));
    const walk=M.walk.filter(i=>M.z0+(Math.floor(i/M.w)+.5)*M.cell>226);
    const pt=i=>[M.x0+(i%M.w+.5)*M.cell,M.z0+(Math.floor(i/M.w)+.5)*M.cell];
    const deepSpawns=walk.filter(i=>inside(...pt(i)));
    check('noDeepSpawns',walk.length>1500&&!deepSpawns.length);
    let unreach=0,dist=0,spawned=0,spawnFailures=0,boss=0;
    for(let i=0;i<route.length;i++){
      const [x,z]=route[i];N.pose({x,z,y:0,yaw:Math.atan2(x,z-269),pitch:0});N.navUpdate(x,z);
      for(const [u,v] of route){
        const d=M.dist[M.free[N.navIdx(u,v)]];
        if(!(d<65535))unreach++;else dist=Math.max(dist,d/10*M.cell);
      }
      if(i%11===0){
        N.clear();G.wave=15;G.toSpawn=100;G.spawnBoss();
        const B=G.boss;
        if(!B||M.dist[N.navIdx(B.x,B.z)]===65535||inside(B.x,B.z)||Math.hypot(B.x-x,B.z-z)>45)spawnFailures++;
        boss++;G.boss=null;
        for(let j=0;j<12;j++)G.spawnOne();
        for(const Z of N.ZOMBIES){
          if(Z.z>225&&(inside(Z.x,Z.z)||M.block[N.navIdx(Z.x,Z.z)]))spawnFailures++;
          spawned++;
        }
      }
    }
    check('connected',!unreach);check('spawns',spawnFailures===0);
    N.clear();G.boss=null;G.wave=1;
    let grapple=0,unsafe=0;
    for(const [x,z] of [[-16,232],[10,298],[51,278],[2,208],[0,154],[-16,297]]){
      if(inside(x,z))throw Error('Invalid grapple test origin');
      N.pose({x,z,y:0,pitch:.09});
      for(let j=0;j<128;j++){
        P.yaw=j*Math.PI/64;
        const hit=N.hookAim();
        if(hit){
          if(S.crosses(x,z,hit.tx,hit.tz)||inside(hit.tx,hit.tz))unsafe++;
          grapple++;
        }
      }
    }
    check('grappleSightlines',grapple>10&&!unsafe&&S.crosses(-16,235,10,303));
    resetScene([-16,232,-2.8]);
    let shot=false;
    for(let i=0;i<160&&!shot;i++){
      P.yaw=i*.03927;P.pitch=.08;
      const anchor=N.hookAim();if(!anchor||anchor.t<4||anchor.t>25)continue;
      N.HOOK.cd=0;N.hookFire();N.run(145);shot=N.HOOK.state==='idle'&&!inside(P.x,P.z)&&Math.hypot(P.x+16,P.z-232)>1;
    }
    check('grappleReel',shot);
    resetScene([-16,232,-2.7]);N.INPUT.keys={KeyW:true};N.run(210);N.INPUT.keys={};
    check('bankStop',P.z>233&&P.z<247&&!inside(P.x,P.z));
    const stop=[P.x,P.z];N.INPUT.keys={KeyS:true};N.run(70);N.INPUT.keys={};
    check('return',Math.hypot(P.x-stop[0],P.z-stop[1])>2);
    resetScene([-98,-95,0,-1.34]);N.PLAYER.ammo[4]=8;
    check('wetBefore',N.waterAt(-98,-95)===2);N.fire(4);N.run(30);N.renderOnce();
    const ice=N.HAZ.ice[0];
    check('cryo',!!ice&&N.waterAt(ice.x,ice.z)===0&&N.waterAt(-98,-112)===2);
    N.run(920);check('thaw',N.HAZ.ice.length===0&&N.waterAt(-98,-95)===2);
    resetScene([-17.9,199,-.82,-.18]);const weather=[];
    // The fixed daylight bake keeps the garden clear, even with snow
    // requested. Exercise both that lock and the actual weather cycle.
    if(N.SETTINGS.look==='photo'){
      N.WX.forced='snow';N.run(60);N.renderOnce();
      check('constantDaylight',N.WX.precip===0&&N.WX.snow===0&&N.WX.cover===0);
      N.SETTINGS.look='noir';N.setTheme('noir');N.renderOnce();
    }
    for(const type of ['snow','rain','dry']){
      N.WX.forced=type;
      for(let i=0;i<5;i++){N.run(660);N.renderOnce();}
      weather.push([N.WX.precip,N.WX.snow,N.WX.cover]);
    }
    check('weather',weather[0][1]>.95&&weather[0][2]>.34&&weather[1][1]<.05&&weather[2][0]<.05);
    const end=R.info.memory.programs;check('warmPrograms',ready===end);
    return {errors,tests,ready,end,areas,wetTransition:weather,stop,grapple,unsafe,walk:walk.length,spawned,boss,spawnFailures,
      route:route.length,pairs:route.length**2,unreach,dist,deepSpawns:deepSpawns.length};
  });
  const map=await p.evaluate(()=>NQ.sakura.map.cv.toDataURL().split(',')[1]);
  fs.writeFileSync(path.join(out,'map.png'),Buffer.from(map,'base64'));save('checks',result);
  console.log(JSON.stringify(result));
  if(result.errors.length)throw Error(result.errors.join(', '));
};
