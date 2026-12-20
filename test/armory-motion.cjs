// Start this on a fresh profile to include the first expanded arrow.
// H=1080 Q=2 LOOK=noir node test/rebirth.cjs ../qa/diagram webgpu test test/armory-motion.cjs
const assert = require('node:assert/strict');

module.exports = async (page, save) => {
  const result = await page.evaluate(async () => {
    const {GAME, AQ} = NQ;
    const shop = document.getElementById('scr-shop');
    const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
    const action = id => shop.querySelector('[data-act="' + id + '"]');
    NQ.noLoop(true);
    Object.assign(GAME, {wave:4, intermission:true, interT:38, scrap:641});
    for (let i = 0; i < 15; ++i) await tick();
    const stages = [];
    async function watch(name, change) {
      const first = await tick(), intervals = [];
      let stamp = first;
      const begin = performance.now();
      change();
      const handler = +(performance.now() - begin).toFixed(2);
      // Wait for the 380 ms transition to finish, even on a 240 Hz screen.
      while (stamp - first < 500 || intervals.length < 32) {
        const now = await tick();
        intervals.push(+(now - stamp).toFixed(2));
        stamp = now;
      }
      const diagram = action('preview');
      const bounds = c => diagram.querySelector(c).getBoundingClientRect();
      const shaft = bounds('.aq-shaft'), tip = bounds('.aq-tip');
      const gap = tip.left - shaft.right;
      const panel = diagram.getBoundingClientRect(), svg = diagram.querySelector('.aq-plate');
      const view = getComputedStyle(svg).overflow === 'visible' ? panel : svg.getBoundingClientRect();
      const clearance = Math.min(shaft.left - Math.max(panel.left,view.left),
        Math.min(panel.right,view.right) - tip.right);
      stages.push({
        name, handler, intervals, worst:Math.max(...intervals), selected:AQ.sel,
        expanded:diagram.getAttribute('aria-pressed'), label:diagram.getAttribute('aria-label'),
        gap, clearance, level:NQ.upLv('piercer'), scrap:GAME.scrap,
        visible:shop.querySelectorAll('.aq-plate').length
      });
    }
    await watch('open', () => GAME.openShop());
    for (const id of ['item:shock','preview','preview','item:piercer','buy']) {
      await watch(id, () => action(id).click());
    }
    return {stages, lost:NQ.GPU.lost};
  });
  save('armory-motion', result);
  assert.equal(result.lost, false);
  const {stages} = result;
  assert.deepEqual(stages.map(q => q.selected), ['piercer','shock','shock','shock','piercer','piercer']);
  assert.deepEqual(stages.map(q => q.expanded), ['false','false','true','false','false','false']);
  assert.ok(stages[2].gap > stages[1].gap + 2, 'Tip and shaft did not separate');
  assert.ok(Math.abs(stages[3].gap - stages[1].gap) < .25, 'Arrow failed to reassemble');
  assert.equal(stages[2].label, 'Close module diagram');
  assert.equal(stages[3].label, 'Expand module diagram');
  assert.equal(stages[5].level, 1);
  assert.equal(stages[5].scrap, 521);
  for (const s of stages) {
    assert.equal(s.visible, 7);
    assert.ok(s.clearance > 0, s.name + ' arrow crosses diagram edge');
    console.log(s.name, s.expanded, s.handler, 'ms handler,', s.worst, 'ms peak interval');
    if (process.env.ARMORY_MS) assert.ok(s.worst <= +process.env.ARMORY_MS, s.name + ' interval');
  }
};
