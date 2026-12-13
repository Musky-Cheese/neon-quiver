// Run with node test/rebirth.cjs build/sky webgpu test test/rebirth-aurora.cjs
// Compare the light in the same patch of sky with and without the curtains.
// Subtracting the second render removes the moving clouds and stars.
module.exports = async (page, save) => {
  const result = await page.evaluate(() => {
    const N = NQ, canvas = document.querySelector('#gl');
    const mesh = N.scene.getObjectByName('aurora');
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.canvas.width = 240;
    ctx.canvas.height = 65;
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const settle = () => { for (let i = 0; i < 10; i++) N.renderOnce(); };
    const read = () => {
      settle();
      ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height * .48, 0, 0, w, h);
      return ctx.getImageData(0, 0, w, h).data;
    };
    const measure = t => {
      N.GAME.time = t;
      const normal = read();
      const layers = mesh.layers.mask;
      mesh.layers.disableAll();
      const sky = read();
      mesh.layers.mask = layers;
      return Float32Array.from(normal, (v, i) => v - sky[i]);
    };
    // An opaque dark strip would also change pixels. Check the net gain in light.
    const gain = a => a.reduce((sum, v) => sum + v, 0) / a.length;
    const diff = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    resetScene([2, 132, 3.28, .239]);
    N.setTheme('neon');
    Object.assign(N.WX, { precip: 0, snow: 0, storm: 0, flash: 0, cover: 0 });
    const start = measure(7), adjacent = measure(7 + 1/60), later = measure(13);
    const clear = gain(start), frameChange = diff(start, adjacent), drift = diff(start, later);
    Object.assign(N.WX, { precip: 1, storm: 1 });
    const storm = gain(measure(7));
    const visibility = {};
    for (const look of [...Object.keys(N.THEMES), 'neon']) {
      N.setTheme(look);
      N.renderOnce();
      visibility[look] = mesh.visible;
    }
    return { clear, frameChange, drift, storm, visibility };
  });
  console.log(result);
  save('aurora', result);
  const { clear, frameChange, drift, storm, visibility } = result;
  if (!(clear > 1 && drift > .5 && frameChange < drift * .25 && storm > 0 && storm < clear) ||
      Object.keys(visibility).some(k => visibility[k] !== (k === 'neon')))
    throw Error('Unexpected sky brightness, motion or theme visibility');
};
