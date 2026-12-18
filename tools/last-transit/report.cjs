const fs = require('node:fs'),
  sharp = require('../fal_assets/node_modules/sharp'),
  assert = require('node:assert/strict');
const dest = 'docs/last-transit/',
  source = 'build/transit/city/',
  pack = 'assets/last-transit/';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')),
  m = read(pack + 'manifest.json'),
  samples = read(source + 'load.json');
const mib = (b) => (b / 1048576).toFixed(2),
  avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const median = (a) => {
  const sorted = [...a].sort((a, b) => a - b);
  return avg(sorted.slice(a.length / 2 - 1, a.length / 2 + 1));
};
const bytes = (n) => n.toLocaleString('en-US'),
  sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
const table = [],
  memory = [],
  raw = ['api,look,condition,block,ms_per_frame,renderer_calls,renderer_triangles'];
for (const file of ['webgpu', 'webgl']) {
  const info = read(source + file + '.json'),
    api = info.scene.api === 'webgpu' ? 'WebGPU' : 'WebGL2';
  assert(info.worldUnchanged && !info.errors.length && info.load.modelBytes === m.assets[0].bytes);
  fs.copyFileSync(source + file + '.json', dest + file + '.json');
  for (const { look, runs } of info.timing) {
    assert.equal(runs.length, 40);
    const sub = (k) => runs.filter((r) => r.upgraded === k);
    const b = sub(0),
      a = sub(1),
      times = (rows) => rows.map((r) => r.msPerFrame),
      mid = (rows) => median(times(rows));
    const pair = (key, dp) => [b, a].map((rows) => avg(rows.map((r) => r[key])).toFixed(dp)).join(' → ');
    const p95 = (rows) =>
      times(rows)
        .sort((x, y) => x - y)[18]
        .toFixed(2);
    table.push(
      '| ' +
        api +
        ' | ' +
        (look === 'neon' ? 'Full Neon' : 'Photorealism') +
        ' | ' +
        mid(b).toFixed(2) +
        ' → ' +
        mid(a).toFixed(2) +
        ' | ' +
        (mid(a) - mid(b)).toFixed(2) +
        ' | ' +
        p95(b) +
        ' → ' +
        p95(a) +
        ' | ' +
        pair('drawCalls', 1) +
        ' | ' +
        pair('triangles', 0) +
        ' |'
    );
    runs.forEach((r, i) =>
      raw.push(
        [api, look, r.upgraded ? 'van' : 'main', i, r.msPerFrame.toFixed(5), r.drawCalls, r.triangles].join(',')
      )
    );
  }
  const b = info.beforeMemory,
    a = info.afterMemory;
  memory.push(
    '| ' +
      api +
      ' | ' +
      mib(b.total) +
      ' → ' +
      mib(a.total) +
      ' | +' +
      mib(a.total - b.total) +
      ' | ' +
      mib(b.usedSize) +
      ' → ' +
      mib(a.usedSize) +
      ' | ' +
      b.textures +
      ' → ' +
      a.textures +
      ' | ' +
      (info.readyMs / 1000).toFixed(2) +
      ' s | ' +
      info.load.loadMs.toFixed(1) +
      ' ms |'
  );
}
fs.copyFileSync(source + 'load.json', dest + 'load.json');
fs.writeFileSync(dest + 'samples.csv', raw.join('\n') + '\n');
const total = sum(m.assets, 'bytes'),
  original = sum(m.assets, 'rawBytes'),
  surfaces = sum(read(pack + 'surfaces.json').slice(0, -1), 'bytes');
const loads = [false, true].map((u) =>
  median(samples.filter((s) => s.upgrade === u).map((s) => s.decode)).toFixed(1)
);
const report = `# Performance · Sector 7 vehicle pilot

The normal game loads **zero additional files** on this branch. The opt-in adapter adds a second render path for one vehicle. The original van stays resident for the remaining fleet and rollback. Budget for the shared textures before approving broader use. The pilot alone cannot predict crowded battles, low-end phones or a wholesale city replacement.

## Matched city test

| API | Look | Median ms before → after | Δ ms | P95 ms before → after | Calls/frame | Triangles/frame |
|---|---|---:|---:|---:|---:|---:|
${table.join('\n')}

Chrome 159.0.8154.108, Windows, AMD Radeon RX 7900 GRE (RDNA 3), 1280 × 720, High quality, DPR 1, 100% resolution. The test serves the actual game via intercepted localhost requests. One unmodified city instance per backend, fixed seed, no active horde, bow hidden, same pose, materials and post chain. Only the original van at (−21, 12) or its replacement is visible at a time. The camera looks from (−19.41, 7.86) in XZ. Static legacy cab overlays remain in the city.

Each Look alternates A/B/B/A for ten cycles after warm-up. Each block uses three settling frames and eight timed renders. Median and nearest-rank P95 are over 20 block means per condition. The timings include submission and completion using WebGPU queue completion or a one-pixel WebGL2 readback. They are throughput measurements, not a VSync FPS counter. Renderer calls and triangles are averages of the engine's multi-pass counters. These counters include batched subdraws, vary by backend and pass, and do not equal unique geometry. Use the manifest for actual mesh counts. Small median differences overlap normal timing variance. Full Neon on WebGL2 had a worse P95 with the replacement. The machine was shared and the showroom checks also ran during part of the fallback session. The test cannot isolate the cause of that tail latency. Retest on an idle machine before expanding the rollout.

## Memory and delivery

| API | Three resource estimate MiB | Δ MiB | Used JS heap MiB | Textures | Base ready | Add-on load |
|---|---:|---:|---:|---:|---:|---:|
${memory.join('\n')}

Samples use Three renderer.info.memory.total after the city settles and after rendering the replacement, plus Chromium Runtime.getHeapUsage following garbage collection. The resource estimate includes render targets, buffers, textures and programs. It does not measure OS process memory or physical VRAM residency. Add-on load includes opening the library, manifest, GLB, decoding images and placing the mesh before first draw. Base ready is one cold test-tab launch per API. Shader caches and background work can change it. No concurrent release build is assumed.

- New response van mesh file **${bytes(m.assets[0].bytes)} B** across three levels versus 335,460 B for the existing single-scene van. Near triangles drop from 50,000 to ${bytes(m.assets[0].levels[0].triangles)}. Its distance levels are 3,468 and 762.
- Six fresh pages per variant, ABBA order, gave median local fetch and decode **${loads[0]} ms → ${loads[1]} ms**. Asset payload **335,460 B → ${bytes(samples.find((s) => s.upgrade).bytes)} B** including manifest and shared maps. Modules were already imported. The original load stops before the game's carParts classification. These are file sizes and local reads with no simulated network latency. A second request for the same ID returned the memoized result without another transfer. In the actual pilot the old files are retained, so the entire new payload plus module code is additive.
- All 27 three-level meshes **${bytes(original)} B → ${bytes(total)} B** from uncompressed geometry containers to shipped GLBs, including final material references. Four shared atlas files add **${bytes(m.atlas.bytes)} B**, bringing the complete object set to **${mib(total + m.atlas.bytes)} MiB** before metadata. Sixteen optional independent surfaces add **${mib(surfaces)} MiB** including their height maps. They are not part of the vehicle pilot. The offline showroom includes references, captures, engine and base64 overhead.
- A single asset renders as one indexed primitive per occupied level before extra passes. Very small equipment costs more triangles than procedural originals. Batch repeated IDs per nearby cell and prefer the middle model at ordinary street distance. A complete four-channel mip chain for one 1024² RGBA8 map is roughly 5.33 MiB. Avoid allocating separate copies per object.

## Validation and files

Both city runs checked unchanged boxes, circles, navigation blockers, car spots and walkability data, checked repeat installation, cycled all three van LODs, disposed the preview and restored the original instance. No page errors were reported. The showroom verified 98 mesh scenes, all 16 material samples, seven Look controls, wireframe, categories, a shelter pair and instanced switching through near / mid / far / culled / near on both backends. The Khronos validator reported no errors. Informational diagnostics include the unsupported meshopt extension, external image URIs, generated tangents and unused objects. The shipped decoder and rendered tests cover the compressed streams.

[Raw frame blocks](samples.csv) · [WebGPU run](webgpu.json) · [WebGL2 run](webgl.json) · [Load trials](load.json)

[Daylight before](../../showroom/captures/photo-before.webp) · [Daylight after](../../showroom/captures/photo-after.webp) · [Neon before](../../showroom/captures/neon-before.webp) · [Neon after](../../showroom/captures/neon-after.webp)
`;
fs.writeFileSync(dest + 'PERFORMANCE.md', report);
console.log(table, memory);
fs.mkdirSync('showroom/captures', { recursive: true });
for (const k of ['photo', 'neon'])
  for (const s of ['before', 'after']) {
    const name = k + '-' + s;
    sharp(source + 'webgpu-' + name + '.jpg')
      .webp({ quality: 92 })
      .toFile('showroom/captures/' + name + '.webp');
  }
