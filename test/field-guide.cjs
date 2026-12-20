// Use the normal Playwright launch page with the real clock and controls.
const assert=require('node:assert/strict');
module.exports=async(p,shot)=>{
 const dims=p.viewportSize(),button=id=>p.locator('#'+id);
 const count=()=>p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/textures/field/')).length);
 const key=k=>p.keyboard.press(k);
 const focus=()=>p.evaluate(()=>document.activeElement.id);
 const wait=async name=>{
   await p.waitForFunction(id=>{
     const img=document.getElementById('guideView');
     return img.src.includes('/'+id+'.webp?')&&img.complete&&img.naturalWidth>0&&img.style.visibility!=='hidden';
   },name,{timeout:12000});
   assert.ok(await button('guide-'+name).getAttribute('aria-selected')==='true');
 };
 const screen=async(id,allowY=false)=>{
   const bounds=await button(id).evaluate(el=>{
     const visible=Array.from(el.querySelectorAll('button,select,img')).filter(x=>x.clientWidth>0);
     return {x:el.scrollWidth-el.clientWidth,y:el.scrollHeight-el.clientHeight,overlap:visible.filter(e=>{
       const r=e.getBoundingClientRect();return r.x<0||r.right>innerWidth+.5;
     }).map(b=>b.id)};
   });
   assert.ok(bounds.x<=1&&(allowY||bounds.y<=1)&&!bounds.overlap.length,id+' '+JSON.stringify(bounds));
   return bounds;
 };
 assert.equal(await count(),0,'Guide loaded before it was opened');
 await button('openGuide').click();
 await wait('draw');assert.equal(await focus(),'guide-draw');
 assert.equal(await count(),1,'More than the selected page was fetched');
 const pages=['draw','recurve','siren','window','pressure','helmet','nest','warden'];
 for(const [i,name] of pages.entries()){
   if(i)await key('ArrowDown');
   await wait(name);assert.equal(await focus(),'guide-'+name);
   await screen('details');
   await shot('guide-'+name);
 }
 await key('ArrowRight');assert.equal(await focus(),'guide-draw');
 await key('End');assert.equal(await focus(),'guide-warden');
 await key('Home');assert.equal(await focus(),'guide-draw');
 await key('ArrowUp');assert.equal(await focus(),'guide-warden');
 await key('Escape');assert.equal(await focus(),'openGuide');
 const heights={};
 for(const [width,height]of [[1600,900],[1366,768],[1024,576],[800,450],[390,844],[844,390],[1280,720]]){
   await p.setViewportSize({width,height});
   await screen('scr-title');
   await button('openGuide').click();await wait('warden');
   if(await button('guideIndex').isVisible())await button('guideIndex').selectOption(String(pages.indexOf('siren')));
   else await button('guide-siren').click();
   await wait('siren');
   const b=await screen('details');
   heights[width]=b.y;
   if([390,844,1280].includes(width))await shot('field-'+width);
   if(await button('guideIndex').isVisible())await button('guideIndex').selectOption(String(pages.indexOf('warden')));
   else await key('End');
   await wait('warden');await button('closeDetails').click();
 }
 await p.setViewportSize(dims);
 for(const [opener,panel]of [['openControls','controlsPanel'],['openSettings','optionsPanel']]){
   await button(opener).click();assert.ok(await button(panel).isVisible());
   assert.ok(!await button('guidePanel').isVisible());await key('Escape');
 }
 await button('playBtn').click();await p.waitForFunction(()=>NQ.GAME.state==='playing');
 await key('n');await p.waitForFunction(()=>NQ.GAME.wave===1&&NQ.ZOMBIES.length>0);
 await key('p');
 const record=()=>p.evaluate(()=>[NQ.GAME.state,NQ.GAME.playT,NQ.GAME.shots,NQ.GAME.wave,NQ.PLAYER.hp,NQ.PLAYER.ammo[0],NQ.PLAYER.yaw,NQ.BOW.type]);
 const before=await record();
 assert.equal(before[0],'paused');
 await button('pausedGuide').click();await wait('warden');
 await key('p');await key('n');await key('ArrowUp');await wait('nest');
 await shot('guide-paused');await key('Escape');
 assert.equal(await focus(),'pausedGuide');
 assert.deepEqual(await record(),before);
 await button('resumeBtn').click();
 assert.equal((await record())[0],'playing');
 console.log('Field guide',pages.length,'pages, overflow',heights,'pause',before);
};
