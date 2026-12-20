// Run first in a fresh profile with test/rebirth.cjs. Measure browser frame
// intervals separately from the key handler. A cold GPU raster can stall
// the third frame even when the handler itself runs within the budget.
const assert = require('node:assert/strict');
module.exports = async (page, save) => {
  const data = await page.evaluate(async () => {
    const {GAME, AQ, ADS} = NQ, shop = document.getElementById('scr-shop');
    const before = {
      hidden: shop.hidden, inert: shop.inert, timer: AQ.sec, exposure: ADS.stats.armory,
      diagrams: shop.querySelectorAll('.aq-plate').length,
      controls: shop.querySelectorAll('[data-act]').length
    };
    NQ.noLoop(true);
    Object.assign(GAME, {wave: 4, intermission: true, interT: 38, scrap: 641});
    const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
    const visits = [];
    for (let i = 0; i < 2; ++i) {
      for (let f = 0; f < 15; ++f) await tick();
      let stamp = await tick();
      const start = performance.now(), intervals = [];
      GAME.openShop();
      const handler = performance.now() - start;
      for (let f = 0; f < 32; ++f) {
        const next = await tick();
        intervals.push(+(next - stamp).toFixed(2));
        stamp = next;
      }
      const text = id => document.getElementById(id).textContent;
      visits.push({
        handler: +handler.toFixed(2), worst: Math.max(...intervals), intervals,
        focus: document.activeElement.dataset.act,
        wave: text('aqWave'), scrap: text('aqScrap'), time: text('aqTimer'),
        diagrams: shop.querySelectorAll('.aq-plate').length,
        interactive: !shop.matches('[hidden], [inert]') && getComputedStyle(shop).transform === 'none'
      });
      if (!i) {
        shop.querySelector('[data-act="buy"]').click();
        GAME.closeShop();
        GAME.interT = 21;
      }
    }
    return {before, visits, piercer: NQ.upLv('piercer'), lost: NQ.GPU.lost};
  });
  save('first-armory', data);
  assert.deepEqual(data.before, {hidden:true, inert:false, timer:-1, exposure:0, diagrams:0, controls:0});
  assert.equal(data.piercer, 1);
  assert.ok(!data.lost);
  for (const [i, v] of data.visits.entries()) {
    assert.equal(v.focus, 'item:piercer');
    assert.equal(v.wave, 'Wave 04 cleared');
    assert.equal(v.time, i ? '0:21' : '0:38');
    assert.equal(v.scrap, i ? '521' : '641');
    assert.equal(v.diagrams, 7);
    assert.ok(v.interactive);
    console.log('Visit', i + 1, 'handler', v.handler, 'ms, longest interval', v.worst, 'ms');
    // Optional budget on a known machine. Uncapped shared runners vary.
    if (process.env.ARMORY_MS) assert.ok(v.worst <= +process.env.ARMORY_MS);
  }
};
