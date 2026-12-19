// Export a standalone, local-only inspection file with all dependencies embedded.
const fs = require('node:fs'),
  path = require('node:path');
const read = (f) => fs.readFileSync(f, 'utf8'),
  base = 'assets/last-transit/',
  dst = process.argv[2] || 'build/transit/Showroom.html';
const modules = {
  core: read('vendor/three.core.js'),
  three: read('vendor/three.webgpu.js')
    .replaceAll("'./three.core.js'", "'core'")
    .replaceAll('"./three.core.js"', '"core"'),
  utils: read('vendor/addons/utils/BufferGeometryUtils.js'),
  skeleton: read('vendor/addons/utils/SkeletonUtils.js'),
  'three/addons/loaders/GLTFLoader.js': read('vendor/addons/loaders/GLTFLoader.js')
    .replaceAll('../utils/BufferGeometryUtils.js', 'utils')
    .replaceAll('../utils/SkeletonUtils.js', 'skeleton'),
  'three/addons/libs/meshopt_decoder.module.js': read('vendor/addons/libs/meshopt_decoder.module.js'),
  library: read(base + 'library.js')
    .replace('new URL(path, import.meta.url).href', 'window.offline(path)')
    .replaceAll(" + '?v=' + revision", ''),
  studio: read('showroom/studio.js')
    .replace('../assets/last-transit/library.js', 'library')
    .replace(
      "ui.mat ? '../assets/last-transit/' + x.files.c : 'tiles/' + x.id + '.webp'",
      "window.offline(ui.mat?x.files.c:'tiles/'+x.id+'.webp')"
    )
    .replace("prefix + '-before.webp'", "window.offline(prefix + '-before.webp')")
    .replace("prefix + '-after.webp'", "window.offline(prefix + '-after.webp')"),
};
const files = {};
for (let dir of ['models', 'maps', 'reference', 'tiles', 'captures']) {
  const folder = (['tiles', 'captures'].includes(dir) ? 'showroom/' : base) + dir;
  for (const f of fs.readdirSync(folder)) files[dir + '/' + f] = fs.readFileSync(folder + '/' + f).toString('base64');
}
for (const f of ['manifest.json', 'surfaces.json']) files[f] = fs.readFileSync(base + f).toString('base64');
const notices = [
  'LICENSE',
  'vendor/LICENSE-three.js.txt',
  'tools/fal_assets/node_modules/meshoptimizer/LICENSE.md',
  'fonts/OFL-ChakraPetch.txt',
  'fonts/OFL-IBMPlexMono.txt',
  'docs/last-transit/SOURCES.md',
]
  .map((f) => read(f))
  .join('\n\n');
let html = read('showroom/index.html')
  .replace(
    '<link rel="stylesheet" href="studio.css">',
    () =>
      '<style>' +
      read('showroom/studio.css').replace(
        /\.\.\/fonts\/([\w-]+\.woff)/g,
        (_, f) => 'data:font/woff;base64,' + fs.readFileSync('fonts/' + f).toString('base64')
      ) +
      '</style>'
  )
  .replace('../favicon-64.png', 'data:image/png;base64,' + fs.readFileSync('favicon-64.png').toString('base64'))
  .replace(/<script type="importmap">.*?<\/script>/, '')
  .replace('<script src="../src/theme.js"></script>', () => '<script>' + read('src/theme.js') + '</script>')
  .replace('<script type="module" src="./studio.js"></script>', () => {
    const json = (o) => JSON.stringify(o).replaceAll('<', '\\u003c');
    return (
      '<script type="application/json" id="credits">' +
      json(notices) +
      '</script><script>\n' +
      'const payload=' +
      json(files) +
      ', cache={};\n' +
      'window.offline=k=>cache[k]??=URL.createObjectURL(new Blob([Uint8Array.from(atob(payload[k]),c=>c.charCodeAt(0))],{type:k.endsWith(".webp")?"image/webp":k.endsWith(".json")?"application/json":"model/gltf-binary"}));\n' +
      'const modules=' +
      json(modules) +
      ',imports={};for(let [key,code] of Object.entries(modules))imports[key]=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));imports["three/webgpu"]=imports.three;\n' +
      'const map=document.createElement("script");map.type="importmap";map.textContent=JSON.stringify({imports});document.head.appendChild(map);\n' +
      'import("studio").catch(e=>document.getElementById("loading").textContent=e.message);\n</script>'
    );
  });
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, html);
console.log(dst, fs.statSync(dst).size);
