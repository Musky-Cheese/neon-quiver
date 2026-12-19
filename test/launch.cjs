// Exercise the actual launch controls and pointer-locked HUD, without
// pausing the game clock or constructing an artificial wave.
const assert=require('node:assert/strict');
module.exports=async(p,shot)=>{
  const click=id=>p.locator('#'+id).click();
  const select=(id,v)=>p.selectOption('#'+id,v);
  const key=k=>p.keyboard.press(k);
  const state=()=>p.evaluate(()=>NQ.GAME.state);
  const mode=()=>p.locator('#hud').getAttribute('data-mode');
  const lookIndex=()=>p.evaluate(()=>{
    const meter=document.querySelector('#lookMeter');
    const i=Array.from(meter.children).indexOf(meter.querySelector('.active'));
    return [i,document.querySelector('#look').selectedIndex,document.querySelector('#look2').selectedIndex];
  });
  assert.equal(await state(),'title');
  const dims=p.viewportSize(), order=await p.locator('#look option').evaluateAll(o=>o.map(x=>x.value));
  assert.equal(order.length,7);
  const start=(await lookIndex())[0];
  assert.ok(start>=0);
  for(let i=1;i<=order.length;i++){
    await click('lookNext');
    const j=(start+i)%order.length;
    assert.deepEqual(await lookIndex(),[j,j,j]);
    await p.waitForTimeout(660);
    await shot('opening-'+order[j]);
  }
  await click('lookPrev');await click('lookNext');
  assert.deepEqual(await lookIndex(),[start,start,start]);
  const music=p.locator('#musicBtn'), on=await music.getAttribute('aria-pressed');
  await click('musicBtn');assert.notEqual(await music.getAttribute('aria-pressed'),on);
  await click('musicBtn');assert.equal(await music.getAttribute('aria-pressed'),on);
  for(const [width,height] of [[1024,576],[800,450],[390,844],[844,390],[1280,720]]){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(185);
    const overflow=await p.locator('#scr-title').evaluate(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
    assert.deepEqual(overflow,[0,0],width+'x'+height);
    await shot('launch-'+width);
    await click('openSettings');
    assert.ok(await p.locator('#optionsPanel').isVisible());
    if([390,844,1280].includes(width))await shot('settings-'+width);
    await key('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'openSettings');
    await click('openControls');
    assert.ok(await p.locator('#controlsPanel').isVisible());
    if([390,1280].includes(width))await shot('controls-'+width);
    await click('closeDetails');
  }
  await p.setViewportSize(dims);
  await click('openSettings');
  for(const k of ['sens','volMaster','volSfx','volMusic','volAmb']){
    const slider=p.locator('#'+k), was=+await slider.inputValue();
    await slider.press('ArrowLeft');
    const actual=+await slider.inputValue();
    assert.ok(actual<was);
    assert.equal(+await p.locator('#'+k+'2').inputValue(),actual);
    assert.equal(await p.locator('#'+k+'2Value').textContent(),k==='sens'?actual.toFixed(2):Math.round(actual*100)+'%');
    await slider.press('ArrowRight');
  }
  for(const val of ['classic','steady','body']){
    await select('camera',val);
    assert.equal(await p.locator('#camera2').inputValue(),val);
  }
  await select('readout','minimal');await click('closeDetails');
  await click('playBtn');
  assert.equal(await state(),'playing');
  assert.equal(await p.evaluate(()=>NQ.ZOMBIES.some(z=>z.titleYaw!==undefined)),false);
  assert.equal(await mode(),'minimal');
  await p.waitForTimeout(405);
  await shot('minimal');
  await p.keyboard.down('m');assert.equal(await mode(),'full');
  await shot('full');await p.keyboard.up('m');assert.equal(await mode(),'minimal');
  await key('p');assert.equal(await state(),'paused');
  assert.equal(await p.locator('#readout2').inputValue(),'minimal');
  await select('readout2','field');await click('pausedControls');
  await key('p');assert.equal(await state(),'paused');
  await key('Escape');assert.equal(await state(),'paused');
  await click('resumeBtn');
  assert.equal(await state(),'playing');assert.equal(await mode(),'field');
  await key('n');await p.waitForFunction(()=>NQ.GAME.wave===1&&NQ.ZOMBIES.length>0);
  await p.mouse.down();await p.waitForTimeout(836);
  await shot('compact-action');
  await p.mouse.up();await p.waitForFunction(()=>NQ.GAME.shots===1);
  await key('p');await click('quitBtn');
  assert.equal(await state(),'title');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.nq_settings).readout),'field');
  assert.equal(await p.locator('#readout').inputValue(),'field');
  await shot('returned');
};
