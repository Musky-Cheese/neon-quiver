// The fixed camera list for the Photorealism Look (PHOTOREALISM.md section 10): the same nine views before and after
// every phase. Run under test/rebirth.cjs, e.g.
//   Q=2 LOOK=photo H=1080 node test/rebirth.cjs test/out/photoreal-views webgpu test test/photoreal-views.cjs
// LOOK=noir gives the "before" set. VIEWS=E1,I1 captures a subset. Game time, weather and randomness are pinned by
// resetScene; the bow is hidden except in B1; lens water, shake and bob are off because the player is posed, not walking.
const fs=require('node:fs'),path=require('node:path');
const VIEWS={
  E1:[0,170,Math.PI,-.03],                 // the path from the torii to the manor
  E2:[-19.7,198.9,-.886,-.279],            // pond and stones
  E3:[0,202.5,Math.PI,.05],                // gate and compound wall
  E4:[-11,201,0,-.12],                     // across the pond, with the 36-infected block
  E5:[5.5,210.6,2.6,.08],                  // manor front, raking
  I1:[0,213.92,Math.PI,-.14,1.16],         // the hall from the entry
  I2:[2.85,216.25,2.395,-.29,1.16],        // the hearth
  I3:[-3.18,221.36,-.96,-.23,1.16],        // back toward the door from inside
  B1:[0,170,Math.PI,-.03],                 // E1 with the bow in view
};
module.exports=async(p,save)=>{
  const only=process.env.VIEWS?.split(','),dir=path.join(process.argv[2],'views');fs.mkdirSync(dir,{recursive:true});
  const meta={};
  // the baked light streams in after the first frame: wait for it, then skip the fade so every view is in the same state
  for(let i=0;i<40;i++){
    const st=await p.evaluate(()=>{const N=NQ;if(!N.PR||!N.THEMES[N.SETTINGS.look]?.pr)return 'off';if(!window.home)resetScene([0,170,Math.PI,-.03]);N.renderOnce();if(N.PR.state==='ready')N.PR.k=1;return N.PR.state+(N.PR.note?': '+N.PR.note:'')});
    if(!/^(idle|loading)/.test(st)){console.log('baked light:',st);meta.baked=st;break}
    await new Promise(r=>setTimeout(r,500));
  }
  for(const [name,c] of Object.entries(VIEWS)){
    if(only&&!only.includes(name))continue;
    const r=await p.evaluate(({c,name})=>{
      const N=NQ;resetScene(c);
      if(name==='E4')for(let i=0;i<36;i++)N.spawnZombie(i%4?'walker':'runner',-11+(i%9-4)*1.62,178+Math.floor(i/9)*2.21,5);
      N.run(4);N.pose(home);
      if(N.DBG)N.DBG.noVM=name!=='B1';
      for(let i=0;i<8;i++)N.renderOnce();
      return {jpg:snap(),look:N.SETTINGS.look,quality:N.SETTINGS.quality,api:N.backend()};
    },{c,name});
    fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(r.jpg,'base64'));delete r.jpg;meta[name]=r;console.log('shot',name);
  }
  save('photoreal-views',meta);
};
