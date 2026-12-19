// node test/rebirth.cjs build/forecourt webgpu test test/forecourt.cjs
// Run with webgl as well to cover the non-clustered lights.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

module.exports = async (p, save) => {
  const scene = await p.evaluate(() => {
    const N = NQ, W = N.WORLD;
    resetScene([16, 92, Math.PI]);
    N.DREAD.on = false;
    const walk = key => {
      N.INPUT.keys[key] = true;
      N.run(112);
      N.INPUT.keys[key] = false;
      return N.PLAYER.z;
    };
    const inside = walk('KeyW'), outside = walk('KeyS');
    const panels = W.emit.filter(e => e.room === 'kiosk' || e.canopy === 'kiosk');
    const largest = Math.max(...panels.map(({m}) => {
      const dims = [0,4,8].map(i => Math.hypot(m[i],m[i+1],m[i+2])).sort((a,b) => b-a);
      return dims[0]*dims[1];
    }));
    const doors = W.glass.filter(({m}) => m[12]>12.5 && m[12]<19.5 && m[14]>100 && m[14]<101.5);
    const meters = W.signs.filter(s => s.store === 'kiosk' && s.m[14]<97 && s.m[13]<2);
    return {inside,outside,largest,doors:doors.length,meters:meters.length,
      islands:[14,18].map(x => N.NAV.block[N.navIdx(x,95)]),
      lane:[92,94,96,97].map(z => N.NAV.block[N.navIdx(16,z)])};
  });
  save('forecourt', scene);
  console.log(scene);
  assert.ok(scene.inside>99 && scene.inside<100.55 && scene.outside<93, 'Walk to the coolers and back');
  assert.deepEqual(scene.lane, [0,0,0,0]);
  assert.deepEqual(scene.islands, [1,1]);
  assert.equal(scene.doors, 3);
  assert.equal(scene.meters, 8);
  assert.ok(scene.largest>0 && scene.largest<.5, 'Only strip lights should cast light');

  const cover=await p.evaluate(()=>{
    const N=NQ;
    return [[16,95,0,0,0],[16,95,0,0,5.1],[16,89,0,0,0],[3.4,12.5,0,0,0]].map(p=>{
      resetScene(p); N.LENS.chk=0; N.pose(home); N.renderOnce();
      return {covered:N.LENS.cover, camera:Array.from(N.camera.matrixWorld.elements.slice(12,15))};
    });
  });
  save('cover',cover);
  assert.deepEqual(cover.map(v=>v.covered),[1,0,0,1],'Lens cover follows open-sided shelters and roof height');

  for (const look of ['photo','neon']) {
    await p.evaluate(look => {
      NQ.SETTINGS.look=look;
      NQ.setTheme(look);
      resetScene([16,93.45,Math.PI]);
      NQ.renderOnce();
    }, look);
    if (look==='photo') await p.waitForFunction(() => NQ.PR.state==='ready');
    for (const [name,coords] of Object.entries({
      pumps:[16,93.45,Math.PI,0], side:[17.03,93.7,Math.PI-.11,.01],
      shop:[16.25,97.24,Math.PI-.14,-.067], road:[21.2,85.7,Math.PI-.42,.115],
    })) {
      const data = await p.evaluate(coords => {
        const N=NQ;
        N.PR.k=1;
        resetScene(coords);
        N.bow('ready',0,0);
        Object.assign(N.WX,{state:'dry',forced:'dry',precip:0,snow:0,wet:.4,cover:0,flash:0});
        for (let i=0;i<24;i++) { N.run(1); N.pose(home); N.renderOnce(); }
        return document.querySelector('#gl').toDataURL('image/jpeg',.985).split(',')[1];
      },coords);
      fs.writeFileSync(path.join(process.argv[2],look+'-'+name+'.jpg'),Buffer.from(data,'base64'));
    }
  }
};
