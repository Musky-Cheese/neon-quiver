// Cold file reads over intercepted localhost, no internet or simulated latency.
const fs = require('node:fs'),
  path = require('node:path'),
  { chromium } = require('../fal_assets/node_modules/playwright');
(async () => {
  const root = process.cwd(),
    browser = await chromium.launch({ channel: 'chrome' }),
    rows = [];
  try {
    const imports = fs.readFileSync('showroom/index.html', 'utf8').match(/<script type="importmap">.*?<\/script>/)[0];
    for (const upgrade of [false, true, true, false, false, true, true, false, false, true, true, false]) {
      const p = await browser.newPage();
      let bytes = 0;
      await p.route('**/*', (r) => {
        const u = new URL(r.request().url()),
          file = path.resolve(root, '.' + u.pathname);
        if (u.hostname !== 'localhost' || !file.startsWith(root + path.sep)) return r.abort();
        if (u.pathname === '/showroom/') return r.fulfill({ contentType: 'text/html', body: imports });
        if (!fs.existsSync(file)) return r.abort();
        if (/\.(webp|glb|json)$/.test(file)) bytes += fs.statSync(file).size;
        return r.fulfill({ path: file });
      });
      await p.goto('http://localhost/showroom/');
      const stats = await p.evaluate(async (u) => {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
        const { openTransit } = await import('../assets/last-transit/library.js');
        await MeshoptDecoder.ready;
        const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
        const start = performance.now(),
          lib = u ? await openTransit() : null;
        if (u) await lib.load('rescue');
        else await loader.loadAsync('../models/car_van.glb');
        const first = performance.now();
        if (u) await lib.load('rescue');
        return { decode: first - start, memo: u ? performance.now() - first : null };
      }, upgrade);
      rows.push({ upgrade, bytes, ...stats });
      await p.close();
    }
    fs.writeFileSync('build/transit/city/load.json', JSON.stringify(rows, null, 2));
    console.log(rows);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
