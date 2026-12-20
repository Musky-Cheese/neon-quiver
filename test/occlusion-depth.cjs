// Q=3 LOOK=photo H=1080 node test/rebirth.cjs build/webgl-ao webgl test test/occlusion-depth.cjs
// Inspect the normal texture that actually drives Ultra ambient occlusion.
const assert = require('node:assert/strict');
const places = {
  plaza: [0,26,0,-.18], crowd: [0,30,0,-.17], arch: [-99,-105.37,Math.PI,-.168,.44],
  shop: [-12.8,44.4,3.35,-.24], rails: [-15,116,1.56,.07],
  canopy: [-6.25,233.35,-2.857,-.19], pond: [-19.31,196.1,-1.46,-.32],
};
module.exports = async (page, save) => {
  const samples = [];
  for (const [name, view] of Object.entries(places)) {
    const s = await page.evaluate(async ({name, view}) => {
      const N = NQ, R = N.renderer, G = N.GPOST, T = N.THREE;
      if (N.backend() !== 'webgl2' || N.R3.quality !== 3 || G.taa || !G.ao || !G.pre)
        throw Error('Use WebGL2 Ultra with MSAA');
      resetScene(view);
      N.PR.k = 1;
      if (name === 'crowd') for (let i=0; i<24; i++) {
        const type = ['walker','runner','brute','spitter'][i%4];
        N.spawnZombie(type, (i%6 - 2.5)*1.44, 24.2 - Math.floor(i/6)*2.6, 5);
      }
      N.DBG.noVM = true;
      for (let j=0; j<12; j++) { N.step(1/60); N.pose(home); N.renderOnce(); }
      const rt = G.pre.renderTarget, {width, height} = rt;
      const packed = await R.readRenderTargetPixelsAsync(rt, 0, 0, width, height);
      if (rt.texture.type !== T.UnsignedByteType || !(packed instanceof Uint8Array) || rt.depthBuffer)
        throw Error('Expected a colour-only RGBA8 target');
      const axis = new T.Vector3(0, 1, 0).transformDirection(N.camera.matrixWorldInverse);
      let invalid = 0, maxError = 0, up = 0, down = 0, straight = 0, opaque = 0;
      for (let i=0; i<packed.length; i+=4) {
        const x = packed[i]/127.5-1, y = packed[i+1]/127.5-1, z = packed[i+2]/127.5-1;
        const error = Math.abs(Math.sqrt(x*x + y*y + z*z) - 1);
        const dot = axis.x*x + axis.y*y + axis.z*z;
        if (!(error <= .008)) invalid++;
        maxError = Math.max(maxError,error);
        if (dot > .98) up++;
        if (dot < -.98) down++;
        if (z > .9) straight++;
        if (packed[i+3] === 255) opaque++;
      }
      return {name, width, height, scene: [N.R3.W, N.R3.H], values: packed.length,
        invalid, maxError, up, down, straight, opaque, lost: N.GPU.lost, error: R.backend.gl.getError()};
    }, {name, view});
    samples.push(s);
    console.log(name, s.width, s.height, s.invalid, s.maxError.toFixed(6), s.up, s.down, s.straight);
    save('normals', samples);
    assert.ok(!s.error && !s.lost);
    assert.deepEqual([s.width,s.height], s.scene);
    assert.equal(s.values, 4*s.width*s.height);
    assert.equal(s.opaque, s.width*s.height);
    assert.equal(s.invalid, 0);
    // The foreground paving faces up in camera space. This also guards
    // against swapped neighbours and the WebGL texture origin flipping Y.
    if (name === 'plaza') assert.ok(s.up > s.width*s.height*.12 && s.up > 3*s.down);
  }
};
