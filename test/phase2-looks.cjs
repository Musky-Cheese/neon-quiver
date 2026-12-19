// H=1080 LOOK=photo Q=2 node test/rebirth.cjs build/looks webgpu test test/phase2-looks.cjs
const fs=require('node:fs'), path=require('node:path');
module.exports=async (page,save)=>{
  const views={hall:[0,213.92,Math.PI,-.14,1.16],gate:[0,202.5,Math.PI,.05],pond:[-19.7,198.9,-.886,-.279],path:[0,170,Math.PI,-.18],city:[0,26,0,-.04]};
  const results={};
  for(const look of ['photo','neon','noir','blackout','dawn','amber','smog']){
    await page.evaluate(look=>{
      NQ.SETTINGS.look=look;NQ.setTheme(look);resetScene([0,170,Math.PI]);NQ.renderOnce();
    },look);
    await page.waitForFunction(k=>NQ.REFLECT.ready&&NQ.REFLECT.key===k&&(k!=='photo'||NQ.PR.state==='ready'),look,{timeout:120000});
    results[look]=await page.evaluate(look=>{
      const {PR,NQU}=NQ;
      if(PR.on!==(look==='photo')||PR.note)throw Error('Lighting mismatch '+PR.note);
      if(PR.on)PR.k=1;
      if(NQU.uTexA.value.image.depth!==18 || NQU.uTexN.value.image.depth!==18 || NQU.uTexOn.value!==2.25)throw Error('Missing surface layers');
      if(!NQ.ULTRA.tracks||!NQ.ULTRA.wear)throw Error('Missing street textures');
      if(!NQ.ULTRA.windows||NQU.uWindowTile.value!==NQU.uTexA.value.image.width/4)throw Error('Missing window radiance');
      if(NQU.uTexA.value.image.width!==(NQ.SETTINGS.quality===1?512:1024))throw Error('Unexpected texture resolution');
      return {name:NQ.THEMES[look].name,baked:PR.on,layers:NQU.uTexA.value.image.depth,width:NQU.uTexA.value.image.width};
    },look);
    for(const [key,at] of Object.entries(views)){
      const jpg=await page.evaluate(at=>{
        resetScene(at);NQ.pose(home);
        for(let i=0;i<14;i++)NQ.renderOnce();
        return snap();
      },at);
      fs.writeFileSync(path.join(process.argv[2],look+'-'+key+'.jpg'),Buffer.from(jpg,'base64'));
    }
    save('looks',results); console.log(look,results[look]);
  }
};
