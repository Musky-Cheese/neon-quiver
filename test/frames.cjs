// node test/rebirth.cjs ../loadout webgpu test test/frames.cjs
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async (p,save)=>{
 const at=act=>p.locator('[data-act="'+act+'"]');
 const viewport=p.viewportSize();
 await p.evaluate(()=>{
   const N=NQ;
   N.noLoop(true);N.play();
   Object.assign(N.GAME,{wave:1,intermission:true,interT:45,scrap:800});
   N.GAME.openShop();
 });
 for(const item of ['piercer','drawspeed','quick']){
   await at('tab:'+(item==='piercer'?'arrows':'bow')).click();
   await at('item:'+item).click();
   await at('buy').click();
 }
 const status=()=>p.evaluate(()=>({
   recurve:NQ.BOW.recurve,draw:NQ.PLAYER.drawTime,nock:NQ.PLAYER.reloadTime,
   scrap:NQ.GAME.scrap,ammo:[...NQ.PLAYER.ammo],equipment:JSON.stringify(NQ.LOADOUT),
   selection:NQ.AQ.sel,focus:document.activeElement?.dataset?.act,
 }));
 const initial=await status();
 assert.equal(initial.scrap,475);
 assert.equal(initial.draw,.9);
 await at('tab:frames').click();
 assert.equal((await status()).selection,'compound');
 assert(await at('frame').isDisabled());
 await at('item:compound').press('ArrowRight');
 assert.equal((await status()).selection,'recurve');
 assert(!(await status()).recurve,'Preview changed frame');
 assert.equal(await p.evaluate(()=>NQ.armoryBuy()),false);
 const layouts=[];
 for(const [width,height] of [[1920,1080],[1440,688],[1366,768],[1280,720],[1024,640],[960,540],[800,600],[375,750]]){
   await p.setViewportSize({width,height});
   const report=await p.evaluate(()=>{
     const screen=document.querySelector('#scr-shop'),button=document.querySelector('[data-act=frame]');
     const bad=[...screen.querySelectorAll('button,.aq-compare,.aq-tabhead,.aq-ddesc,.aq-role')]
       .filter(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)
       .map(el=>el.dataset.act||el.className);
     if(screen.scrollWidth>screen.clientWidth)bad.push('width');
     if(innerWidth>=960&&button.getBoundingClientRect().bottom>innerHeight+1)bad.push('height');
     return {width:innerWidth,height:innerHeight,scroll:screen.scrollHeight,bad};
   });
   layouts.push(report);save('frame-layout',layouts);
   if([1920,960,375].includes(width)){
     await p.evaluate(()=>document.fonts.ready);
     await p.waitForTimeout(280);
     await p.screenshot({path:path.join(process.argv[2],'frames-'+width+'.png')});
   }
 }
 await p.setViewportSize(viewport);
 await at('frame').press('Enter');
 const current=await status();
 assert.deepEqual(current,{...initial,recurve:true,draw:.9*.76,nock:.54,selection:'recurve',focus:'item:recurve'});
 assert(await at('frame').isDisabled());
 await at('tab:bow').click();
 await at('item:drawspeed').click();
 assert.match(await p.locator('.aq-nn').textContent(),/0\.68 s.*0\.61 s/);
 await at('tab:frames').click();
 await at('slot:0').click();
 assert.equal((await status()).selection,'piercer');
 await at('tab:frames').click();
 assert.equal((await status()).selection,'recurve');
 await p.keyboard.press('Escape');
 const shots=await p.evaluate(()=>{
   const N=NQ,P=N.PLAYER,B=N.BOW,G=N.GAME;
   const test=ok=>{if(!ok)throw Error('Bad state '+G.state+' / '+B.state)};
   const run=[];
   for(let i=0;i<2;i++){
     test(G.state==='playing');test(N.bowStartDraw());N.run(Math.ceil(P.drawTime*60)+2);
     test(B.draw===1);N.renderOnce();
     test(B.recurve?B.limbs?.every(l=>l.contact===10):!B.limbs);
     dispatchEvent(new MouseEvent('mouseup'));
     const shot=N.PROJ.at(-1);
     run.push({frame:B.recurve,speed:Math.hypot(shot.vx,shot.vy,shot.vz),impact:shot.flight.impact,ammo:P.ammo[0]});
     test(B.state==='release'&&shot.quick?.tier===1);
     N.run(49);test(B.state==='ready');
     if(i===0){
       G.openShop();
       document.querySelector('[data-act="item:compound"]').click();
       document.querySelector('[data-act="frame"]').click();
       G.closeShop();
       test(!B.recurve&&P.reloadTime===.62&&P.drawTime===.9);
     }
   }
   G.openShop();
   document.querySelector('[data-act="item:recurve"]').click();
   document.querySelector('[data-act="frame"]').click();
   test(B.recurve);G.interT=.01;N.run(2);
   test(G.wave===2&&G.state==='playing'&&B.recurve&&P.drawTime===.76*.9);
   N.play();test(!B.recurve&&P.drawTime===1&&P.reloadTime===.62);
   return run;
 });
 assert.ok(Math.abs(shots[0].speed-104*.82)<1e-6&&Math.abs(shots[1].speed-104)<1e-6);
 assert.deepEqual(shots.map(s=>s.impact),[.82,1]);
 assert.deepEqual(shots.map(s=>s.ammo),[19,18]);
 console.log('Equipment',shots,layouts);
 save('frames',{initial,current,shots,layouts});
 assert.ok(layouts.every(v=>!v.bad.length),'Frame layout');
};
