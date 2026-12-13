// node test/rebirth.cjs ../review webgpu test test/overcharge-interface.cjs
// Optional UI_STILLS directory for full viewport images (canvas + DOM together).
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

module.exports = async (p, save) => {
  const result = { layouts: [], audio: {} };
  const shot = async name => {
    if (!process.env.UI_STILLS) return;
    fs.mkdirSync(process.env.UI_STILLS, {recursive:true});
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(420);
    await p.screenshot({path:path.join(process.env.UI_STILLS, name + '.png')});
  };
  await p.evaluate(() => {
    NQ.play();
    Object.assign(NQ.GAME, {wave:7, intermission:true, interT:59, scrap:640});
    Object.assign(NQ.LOADOUT.levels, {piercer:1,cryo:2,drawspeed:2,quiver:1,maxhp:1});
    NQ.LOADOUT.equipped.push('piercer', 'cryo');
    NQ.GAME.openShop();
  });
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => NQ.AQ.sel), 'cryo');
  assert.equal(await p.locator('#aqTimer').textContent(), '0:59');
  await shot('armory');
  await p.locator('[data-act="preview"]').click();
  assert.equal(await p.locator('[data-act="preview"]').getAttribute('aria-pressed'), 'true');
  await shot('inspect');
  await p.locator('[data-act="buy"]').click();
  assert.deepEqual(await p.evaluate(() => [NQ.upLv('cryo'),NQ.GAME.scrap,document.activeElement.dataset.act]), [3,340,'item:cryo']);
  assert(await p.locator('.aq-buy').isDisabled());
  await p.locator('[data-act="equip"]').click();
  assert.deepEqual(await p.evaluate(() => NQ.LOADOUT.equipped), ['piercer']);
  await p.locator('[data-act="equip"]').press('Enter');
  assert.deepEqual(await p.evaluate(() => NQ.LOADOUT.equipped), ['piercer','cryo']);
  await p.locator('[data-act="item:blast"]').click();
  await p.locator('.aq-buy').click();
  assert(await p.locator('.aq-buy').isDisabled());
  assert.deepEqual(await p.evaluate(() => [NQ.GAME.scrap,...NQ.LOADOUT.equipped]),[140,'piercer','cryo','blast']);
  await p.locator('[data-act="item:tracer"]').click();
  await p.locator('.aq-buy').click();
  assert.match(await p.locator('.aq-msg').textContent(),/Quiver is full/);
  assert.deepEqual(await p.evaluate(() => [NQ.GAME.scrap,...NQ.LOADOUT.equipped]),[50,'piercer','cryo','blast']);
  await shot('full');
  const original = p.viewportSize();
  for (const [width,height] of [[1920,1080],[1440,688],[1366,768],[1280,720],[1024,640],[960,540],[800,600],[375,750]]) {
    await p.setViewportSize({width,height});
    const diag = await p.evaluate(() => {
      const $ = name => document.querySelector(name);
      const screen = $('#scr-shop'), ad = $('#aqSpon .aq-sponart').getBoundingClientRect();
      const overlap = [];
      for (const cat of ['arrows','bow','survival']) {
        NQ.armoryPickTab(cat);
        for (const item of NQ.ARMORY.filter(it=>it.cat===cat)) {
          NQ.armoryPick(item.id);
          NQ.AQ.msg = item.cat==='arrows' ? item.name + ' unlocked. Quiver is full: remove an arrow to equip it.' : item.name + ' upgraded to level 1';
          NQ.armoryRender();
          const btn = $('.aq-buy').getBoundingClientRect(), c = $('.aq-card').getBoundingClientRect();
          const bad = Array.from(document.querySelectorAll('#aqStage button, .aq-nn div, .aq-msg, .aq-ddesc, .aq-status'))
            .filter(x => x.scrollWidth > x.clientWidth+2 || x.scrollHeight > x.clientHeight+2);
          if (bad.length || screen.scrollWidth>screen.clientWidth || (innerWidth>=960 && btn.bottom>innerHeight+1) || c.width<100) {
            overlap.push([item.id,bad.map(x=>x.className),btn.bottom,screen.scrollWidth]);
          }
        }
      }
      return {width:innerWidth,height:innerHeight,ad:[ad.width,ad.height],overlap};
    });
    assert(diag.ad[0]>0 && Math.abs(diag.ad[0]-diag.ad[1]*2)<3);
    result.layouts.push(diag); save('interface',result);
  }
  await p.setViewportSize(original);
  await p.locator('[data-act="tab:bow"]').click();
  await shot('bow');
  await p.locator('[data-act="tab:survival"]').click();
  await shot('survival');
  const progress = await p.evaluate(() => {
    const {GAME:G,PLAYER:P,ARMORY,armoryBuy,armoryPick,armoryPickTab,upLv} = NQ;
    G.scrap = 30000; let purchases=0;
    for (const item of ARMORY) {
      armoryPickTab(item.cat); armoryPick(item.id);
      while (upLv(item.id)<item.costs.length) {
        const cost = item.costs[upLv(item.id)], wallet = G.scrap;
        if (!armoryBuy() || G.scrap !== wallet-cost) throw Error(item.id);
        purchases++;
      }
      if (armoryBuy()) throw Error('Over max ' + item.id);
    }
    return {purchases,values:[P.drawTime,P.quiverMax,P.maxHp,P.armor,P.stamMax,P.regenInt,P.recoverR]};
  });
  assert.deepEqual(progress.values,[.6,42,150,.3,9,2.5,6]); result.progress = progress;
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => NQ.GAME.state), 'playing');
  await p.evaluate(() => NQ.GAME.openShop());
  await p.locator('#aqStart').click();
  assert.equal(await p.evaluate(() => NQ.GAME.wave),8);
  await p.evaluate(() => {
    NQ.run(22); NQ.GAME.toast('+3 ARROWS','#dff3ff'); NQ.renderOnce();
  });
  await shot('slots');
  await p.evaluate(()=>{NQ.GAME.pause()}); await shot('pause');
  await p.evaluate(() => {NQ.play(); NQ.run(26); NQ.renderOnce()});
  await shot('ready');
  assert.deepEqual(await p.evaluate(() => ['score','waveNum','scrap'].map(id=>document.getElementById(id).textContent)), ['0','1','0']);
  await p.evaluate(() => {
    const g = NQ.GAME;
    Object.assign(g,{wave:1,intermission:true,interT:48});
    g.showBanner('WAVE CLEARED', '+26 SCRAP · ARMORY TERMINALS ONLINE','#29e7ff');
    NQ.run(23); NQ.renderOnce();
  });
  await shot('cleared');

  // Synthetic paths in a real offline Web Audio graph, no live device or sample requests.
  result.audio = await p.evaluate(async () => {
    const ambience = (a,kind) => {
      const s = kind === 'terminal' ? NQ.WORLD.supplies.find(x=>x.kind==='terminal') : NQ.WORLD[kind][0];
      a.listen((s.x ?? s[0])+1,s.y ?? s[1] ?? 1.6,s.z ?? s[2],0);
      a._crackleAt = kind === 'fires' ? 0 : 1;
      a._valveAt = kind === 'steam' ? 0 : 1;
      a._relayAt = kind === 'terminal' ? 0 : 1;
      a.detailAmbience();
    };
    const tests = [
      ...['wood','metal','asphalt','concrete','glass','ice','water'].map(s=>[s,a=>a.thunk(undefined,s)]),
      ['head', a=>a.hit(true)], ['armor',a=>a.hit(false,undefined,true)], ['body',a=>a.hit(false)],
      ['split',a=>a.split()], ['pierce',a=>a.pierce()], ['shock',a=>a.zap(undefined,3)],
      ['blast',a=>a.explode({x:0,y:1.6,z:0},.6)], ['frost',a=>a.frost()], ['tracer',a=>a.tag()],
      ['draw',a=>a.drawStart(.6)], ['release',a=>a.release(1,0)], ['health',a=>a.heal()],
      ['cache',a=>a.pickup('cache')], ['ammo',a=>a.pickup(0)], ['special',a=>a.pickup(4)],
      ['armory',a=>a.armory()], ['buy',a=>a.buy()], ['click',a=>a.click()],
      ['fire',a=>ambience(a,'fires')], ['steam',a=>ambience(a,'steam')], ['terminal',a=>ambience(a,'terminal')],
      ['muted-amb',a=>ambience(a,'fires')],
      ['muted-sfx',a=>{a.release(1,0);a.buy();a.heal()}], ['muted-master',a=>a.pickup(0)],
    ];
    const stats = {};
    for (const [name, trigger] of tests) {
      const c = new OfflineAudioContext(2, 24000, 48000);
      const bus = () => c.createGain();
      const a = Object.assign(Object.create(NQ.AUD),{ctx:c,smp:{},master:bus(),sfx:bus(),amb:bus(),ui:bus(),music:bus(),duckM:bus(),duckA:bus(),
        vol:{master:name==='muted-master'?0:1,sfx:name==='muted-sfx'?0:1,amb:name==='muted-amb'?0:1,music:0},
        lis:{x:0,y:1.6,z:0},_detailAt:0,drawNode:null});
      a.master.connect(c.destination); for(const b of [a.sfx,a.amb,a.ui]) b.connect(a.master);
      a.applyVol(true);
      a.noise = a.pink = c.createBuffer(1,96000,48000);
      const ch = a.noise.getChannelData(0);
      for (let j=0;j<ch.length;j++) ch[j] = Math.random()*2-1;
      trigger(a);
      const out = await c.startRendering(), x = out.getChannelData(0);
      let energy = 0, peak = 0;
      for (const v of x) { energy += v*v; peak = Math.max(peak,Math.abs(v)); }
      if (!Number.isFinite(energy) || (name.startsWith('muted-') ? peak>0 : peak<1e-5)) throw Error('Unexpected output for '+name);
      stats[name] = {peak, rms:Math.sqrt(energy/x.length)};
    }
    return stats;
  });
  save('interface',result);
  console.log(result.layouts, 'Offline checks:',Object.keys(result.audio).length);
  assert.deepEqual(result.layouts.flatMap(x=>x.overlap),[]);
};
