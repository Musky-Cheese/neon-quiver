// Repeatable subject and backlight shots of the real moving rigs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const reports=[];
  for(const look of (process.env.LOOKS||'photo,neon,noir').split(',')){
    await p.evaluate(l=>{NQ.SETTINGS.look=l;NQ.setTheme(l);resetScene([0,26,0]);NQ.renderOnce()},look);
    if(look==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready');
    for(const scene of (process.env.SUBJECTS||'walker,dock,vendor,runner,climber,spitter,brute,screamer,boss,pack,sun,shade,back,torch,reach,ward,herd').split(',')){
      const {jpg,...data}=await p.evaluate(({look,scene,angle,zoom,torch})=>{
        const N=NQ;
        const oldRandom=Math.random;
        let seed=82451;
        Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        let yaw=0,x=0,z=30,pitch=-.069,group=['pack','herd'].includes(scene);
        let type=['runner','climber','brute','screamer','spitter','boss'].includes(scene)?scene:'walker';
        let d=scene==='boss'?5.4:scene==='reach'?1.94:scene==='shade'?3.12:scene==='back'?3.22:1.207;
        if(scene==='sun'){yaw=-.932;d=1.974}
        if(scene==='back'||scene==='shade'){x=1;z=scene==='back'?76:83;yaw=Math.PI}
        if(scene==='ward'){x=-104;z=94;yaw=Math.PI;d=1.762}
        if(scene==='boss')pitch=.334;
        if(scene==='brute')pitch=.211;
        d*=zoom;
        resetScene([x,z,yaw,pitch]);
        N.DREAD.on=torch||scene==='torch';N.DREAD.next=1e6;
        N.DBG.noVM=!group&&scene!=='reach';N.PR.k=1;
        if(look==='photo'||look==='dawn')Object.assign(N.WX,{state:'dry',forced:'dry',precip:0,wet:.229,snow:0,cover:0,flash:0});
        function spawn(k,side,dist){
          const host=N.spawnZombie(k,x+side*Math.cos(yaw)-dist*Math.sin(yaw),z-side*Math.sin(yaw)-dist*Math.cos(yaw),5);
          Object.assign(host,{yaw:yaw+angle,scale:k==='boss'?host.scale:1,speed:0,y:0,state:'walk'});
          if(!group)host.seed=2.461;
          if(k==='walker'&&!group)host.outfit=['vendor','dock'].includes(scene)?'walker_'+scene:'walker';
          return host;
        }
        if(group){
          for(let j=0;j<(scene==='herd'?15:4);j++)
            spawn(['walker','runner','walker','brute','spitter'][j%5],(j%4-1.5)*1.54,3.94+(j%2)*.6+Math.floor(j/4)*3.417);
        }else spawn(type,0,d);
        N.bow('ready',0,0);N.run(4);N.pose(home);
        if(angle)N.ZOMBIES.forEach(z=>z.yaw=yaw+angle);
        for(let i=0;i<10;i++)N.renderOnce();
        const actors=N.ZOMBIES.map(a=>({type:a.type,key:a.rig?.key,visible:a.rig?.mesh?.visible,d:Math.hypot(x-a.x,z-a.z)}));
        Math.random=oldRandom;
        return {jpg:snap(),look,scene,actors};
      },{look,scene,angle:Number(process.env.TURN||0),zoom:Number(process.env.DIST||1),torch:!!+process.env.TORCH});
      fs.writeFileSync(path.join(process.argv[2],look+'-'+scene+'.jpg'),Buffer.from(jpg,'base64'));
      assert.ok(data.actors.length && data.actors.some(a=>a.visible===true),look+' '+scene+' missing');
      reports.push(data);
    }
    save('subjects',reports);console.log(look,reports.length);
  }
}
