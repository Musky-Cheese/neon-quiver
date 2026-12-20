// Q=2 LOOK=photo node test/rebirth.cjs build/air webgl test test/light-scatter.cjs
// Read the actual sunlight buffer before tonemapping. Keep the scene at
// native resolution while the automatic budget changes its secondary passes.
const assert = require('node:assert/strict');

module.exports = async (page, save) => {
  const data = await page.evaluate(async () => {
    const N = NQ, q = N.R3.quality, gl = N.renderer.backend.gl;
    const post = N.GPOST.shaft;
    const results = {api: N.backend(), q, active: !!post, samples: [],
      taa: !!N.GPOST.taa, msaa: N.GPOST.world.options.samples,
      ao: !!N.GPOST.ao, normals: N.GPOST.pre?.name || null};
    if (!post) return results;
    const {light, map} = post;
    const pressure = N.PERF.pressure, reduced = N.PERF.reduced;
    const pose = [-18.87, 195.49, -1.23, -.09];
    const settle = () => {
      for (let n = 0; n < 9; n++) { N.pose(home); N.renderOnce(); }
    };
    try {
      resetScene(pose);
      N.PR.k = 1;
      for (const level of [0, .7, .4, .1]) {
        N.PERF.pressure = level;
        settle();
        const {renderTarget: rt} = light, {width, height} = rt;
        const pixels = await N.renderer.readRenderTargetPixelsAsync(rt, 0, 0, width, height);
        const decode = pixels instanceof Uint16Array ? N.THREE.DataUtils.fromHalfFloat : x => x;
        let sum = 0, peak = 0, minDepth = Infinity, maxDepth = 0;
        // WebGPU pads each row but the last to 256 bytes. Read exactly
        // the visible pixels even at fractional scales and odd widths.
        const row = width * 4;
        const align = 256 / pixels.BYTES_PER_ELEMENT;
        const stride = gl || pixels.length === row * height ? row : Math.ceil(row / align) * align;
        if (pixels.length !== stride * (height - 1) + row) throw Error('Unknown light buffer layout');
        let count = 0;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const i = y * stride + x * 4;
          count++;
          const energy = decode(pixels[i]) + decode(pixels[i+1]) + decode(pixels[i+2]);
          const z = decode(pixels[i+3]);
          if (!(energy >= 0 && z > 0 && z <= 100.01)) throw Error('Bad scattering sample ' + [x, y, energy, z, width, height]);
          sum += energy;
          peak = Math.max(peak, energy);
          minDepth = Math.min(minDepth, z);
          maxDepth = Math.max(maxDepth, z);
        }
        results.samples.push({width, height, level, minDepth, maxDepth, peak,
          mean: sum / count, count, reduced: N.PERF.reduced,
          scene: [N.R3.W,N.R3.H], output: [N.R3.outW,N.R3.outH], scale: light.getResolutionScale(),
          shadow: map.value?.image?.width, lost: N.GPU.lost, error: gl?.getError() || 0});
      }
    } finally {
      N.PERF.pressure = pressure;
      N.PERF.reduced = reduced;
      settle();
    }
    return results;
  });
  save('scattering', data);
  assert.equal(data.active, data.q >= 2, data.api);
  const temporal = data.q === 3 && (process.env.AA || (data.api === 'webgpu' ? 'taa' : 'msaa')) === 'taa';
  assert.equal(data.taa, temporal);
  assert.equal(data.msaa, temporal || data.q === 1 ? 0 : 4);
  assert.equal(data.ao, data.q === 3);
  if (data.q === 3) {
    const standard = data.api === 'webgpu' ? null : 'Surface from depth';
    const override = temporal !== (data.api === 'webgpu');
    assert.equal(data.normals, override ? 'aoPrepass' : standard);
  }
  if (!data.active) return;
  const [full, reduced, held, restored] = data.samples;
  assert.deepEqual(data.samples.map(f => f.reduced), [false, true, true, false]);
  for (const r of data.samples) {
    assert.ok(!r.lost && !r.error && r.shadow > 1);
    assert.ok(Number.isFinite(r.mean) && r.mean > 0 && r.peak > r.mean);
    assert.ok(r.maxDepth > r.minDepth && r.count === r.width * r.height);
    assert.deepEqual(r.scene, full.scene);
    assert.equal(r.width, Math.floor(r.output[0] * r.scale));
    assert.equal(r.height, Math.floor(r.output[1] * r.scale));
    assert.ok(Math.abs(r.mean / full.mean - 1) < .12, 'Brightness jump at ' + r.level);
  }
  assert.ok(full.scale > reduced.scale && full.scale <= .625);
  assert.ok(full.width*full.height <= (data.q === 3 ? 1920*1080 : 1280*720));
  assert.ok(reduced.width*reduced.height <= 960*540);
  assert.equal(held.scale, reduced.scale);
  assert.equal(restored.scale, full.scale);
  console.log(data.api, data.q, data.samples.map(r => [r.width, r.height, r.mean.toFixed(6)]));
};
