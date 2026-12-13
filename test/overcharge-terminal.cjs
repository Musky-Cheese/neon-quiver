// Capture a matched, real DOM shopping sequence. Both builds use the same
// budget, upgrade and tabs. Inspect is available only on the new terminal.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(p,save)=>{
 const out=path.resolve(process.argv[2],'terminal');fs.mkdirSync(out,{recursive:true});
 await p.evaluate(()=>{
   NQ.play();resetScene([0,26,0]);NQ.renderOnce();
   Object.assign(NQ.LOADOUT.levels,{piercer:1,cryo:1});NQ.LOADOUT.equipped=['piercer','cryo'];
   Object.assign(NQ.GAME,{wave:1,scrap:640,intermission:true,interT:60});
   NQ.GAME.openShop();
 });
 await p.evaluate(()=>document.fonts.ready);
 const controls={20:'item:cryo',43:'preview',71:'buy',98:'tab:bow',120:'tab:survival',142:'tab:arrows'};
 for(let i=0;i<166;i++){
   if(controls[i]){
     const btn=p.locator('[data-act="'+controls[i]+'"]');
     if(controls[i]!=='preview'||await btn.count())await btn.first().click();
   }
   await p.evaluate(()=>NQ.run(3,1/72));
   await p.screenshot({type:'jpeg',quality:94,path:path.join(out,String(i).padStart(5,'0')+'.jpg')});
 }
 const state=await p.evaluate(()=>({level:NQ.upLv('cryo'),balance:NQ.GAME.scrap,screen:NQ.GAME.state}));
 save('purchase',state);assert.equal(state.level,2);assert.equal(state.screen,'shop');
};
