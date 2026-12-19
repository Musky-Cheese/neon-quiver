// Run from repo root, optionally with --tiles to refresh the static thumbnails.
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { chromium } = require('../fal_assets/node_modules/playwright');
const sharp = require('../fal_assets/node_modules/sharp'),
  validator = require('../fal_assets/node_modules/gltf-validator');
const serve = require('./server.cjs'),
  out = 'build/transit/test/';
const root = 'assets/last-transit/',
  m = JSON.parse(fs.readFileSync(root + 'manifest.json'));
const save = process.argv.includes('--tiles');
async function checkFile(x) {
  const data = fs.readFileSync(root + x.file);
  assert.equal(data.length, x.bytes);
  const r = await validator.validateBytes(data, {
    maxIssues: 40,
    externalResourceFunction: async (uri) => fs.promises.readFile(root + 'models/' + uri),
  });
  assert.equal(r.issues.numErrors, 0, x.id + ' ' + JSON.stringify(r.issues.messages.filter((q) => q.severity === 0)));
  if (x.slots) {
    assert(x.levels[0].triangles > x.levels[1].triangles && x.levels[1].triangles > x.levels[2].triangles);
    if (x.original) assert(m.references.some((r) => r.id === 'base-' + x.original));
  }
  return [...new Set(r.issues.messages.map((e) => e.code))];
}
async function exercise(b, url, api) {
  const p = await b.newPage({ viewport: { width: 1500, height: 910 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (v) => {
    if (v.type() === 'error' && !save) errors.push(v.text().slice(0, 164));
  });
  await p.goto(url + '?review&api=' + api);
  await p.waitForFunction(() => window.transit?.ready);
  const result = await p.evaluate(async () => {
    const { lib, T, scene, renderer } = transit;
    let levels = 0;
    for (const def of [...lib.manifest.assets, ...lib.manifest.references]) {
      const a = await lib.load(def.id);
      for (const [i, geo] of a.levels.entries()) {
        if (
          geo.index.count !== def.levels[i].triangles * 3 ||
          geo.attributes.position.count !== def.levels[i].vertices
        )
          throw Error(def.id + ' count');
        for (const field of ['position', 'normal', 'color', ...(def.slots ? ['uv'] : [])]) {
          if (!geo.attributes[field].array.every(Number.isFinite)) throw Error(def.id + ' invalid ' + field);
        }
        levels++;
      }
    }
    const c = await lib.cell('hydrant', [{ x: 0 }, { x: 2 }], [5, 15, 30]);
    scene.add(c.root);
    for (const [d, l] of [
      [1, 0],
      [10, 1],
      [20, 2],
      [40, -1],
      [2, 0],
    ]) {
      c.update(new T.Vector3(0, 0, d));
      transit.draw();
      if (c.root.children.some((b, i) => b.count !== (l === i ? 2 : 0))) throw Error('LOD transition failed');
    }
    c.dispose();
    return { levels, api: document.getElementById('gpu').textContent };
  });
  if (api === 'gl') assert.equal(result.api, 'WebGL2');
  let wait = async () => {
    await p.waitForFunction(() => window.transit?.ready);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  };
  await wait();
  await p.screenshot({ path: out + api + '-studio.png' });
  await p.locator('#modes button').last().click();
  await wait();
  await p.screenshot({ path: out + api + '-pair.png' });
  await p.locator('#scene').click();
  await wait();
  await p.locator('#modes button').last().click();
  await wait();
  await p.screenshot({ path: out + api + '-shelter.png' });
  await p.locator('#scene').click();
  await wait();
  for (let k of ['neon', 'noir', 'smog', 'amber', 'dawn', 'blackout', 'photo']) {
    await p.selectOption('#look', k);
    await wait();
    assert.equal(await p.evaluate(() => transit.ui.look), k);
  }
  await p.click('#wire');
  await p.locator('#lod button').last().click();
  await wait();
  assert.equal(await p.evaluate(() => transit.objects[0].triangles), m.assets[0].levels[2].triangles);
  await p.click('#wire');
  await p.locator('#lod button').first().click();
  await wait();
  await p.locator('#tabs button').last().click();
  await wait();
  for (const mat of JSON.parse(fs.readFileSync(root + 'surfaces.json')).slice(0, -1)) {
    await p.evaluate((id) => transit.choose(id), mat.id);
    await wait();
  }
  await p.click('#flat');
  for (let k of ['orm', 'n', 'h', 'c', 'pbr']) {
    await p.selectOption('#channel', k);
    await wait();
  }
  await p.screenshot({ path: out + api + '-material.png' });
  await p.locator('#tabs button').first().click();
  await wait();
  await p.selectOption('#filter', 'Nature');
  await wait();
  assert.equal(await p.locator('nav button').count(), 2);
  await p.selectOption('#filter', '');
  await wait();
  await p.setViewportSize({ width: 390, height: 844 });
  await wait();
  await p.screenshot({ path: out + api + '-mobile.png' });
  if (save && api === 'gl') {
    await p.addStyleTag({
      content:
        'body,main,#stage,canvas{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important}aside,header,#stage>div{display:none!important}',
    });
    await p.setViewportSize({ width: 500, height: 410 });
    await wait();
  }
  const tiles = [];
  for (const [k, x] of m.assets.entries()) {
    await p.evaluate((id) => transit.choose(id), x.id);
    await wait();
    if (save && api === 'gl') {
      const buf = await p.screenshot();
      await sharp(buf)
        .resize(156, 130)
        .webp({ quality: 85 })
        .toFile('showroom/tiles/' + x.id + '.webp');
      tiles.push({
        input: await sharp(buf).resize(320, 262).png().toBuffer(),
        left: (k % 5) * 320,
        top: Math.floor(k / 5) * 262,
      });
    }
    if (x.original)
      await p.evaluate(async () => {
        transit.ui.mode = 2;
        await transit.show();
        transit.draw();
      });
  }
  if (tiles.length)
    await sharp({
      create: { width: 1600, height: Math.ceil(tiles.length / 5) * 262, channels: 3, background: '#101519' },
    })
      .composite(tiles)
      .png()
      .toFile(out + 'sheet.png');
  await p.close();
  assert.deepEqual(errors, []);
  console.log(result);
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const hints = new Set();
  for (let x of [...m.assets, ...m.references]) for (let code of await checkFile(x)) hints.add(code);
  console.log('Khronos messages', ...hints);
  const { server, url } = await serve(),
    b = await chromium.launch({ channel: 'chrome' });
  try {
    await exercise(b, url, 'gl');
    await exercise(b, url, 'gpu');
  } finally {
    await b.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
