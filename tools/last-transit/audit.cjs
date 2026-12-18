// Audit the source tree as shipped on main. Excludes this optional pack.
const fs = require('node:fs'),
  cp = require('node:child_process'),
  sharp = require('../fal_assets/node_modules/sharp');
const files = cp
  .execFileSync('git', ['ls-tree', '-r', '--name-only', '54c0008'], { encoding: 'utf8' })
  .trim()
  .split('\n');
const root = 'docs/last-transit';
fs.mkdirSync(root, { recursive: true });
const rows = ['file,bytes,dimensions_or_scene_triangles,material_count,encoding_or_features'];
const refs = ['file,lines,geometry_calls,material_or_texture_terms,asset_terms'];
const groups = [
  'car',
  'barrier',
  'bench',
  'bin',
  'kit',
  'cargo',
  'condenser',
  'hydrant',
  'crane',
  'cabinet',
  'train',
  'glass',
  'lamp',
  'furniture',
  'shelf',
  'hospital',
  'gate',
  'tank',
  'crate',
  'signal',
  'valve',
  'pump',
  'bike',
  'scooter',
  'manhole',
  'machine',
  'vending',
  'chair',
  'plant',
  'moss',
  'bark',
  'shrub',
  'tree',
  'grass',
  'rock',
  'water',
  'litter',
  'drain',
  'paper',
  'power',
  'light',
  'LOD',
  'texture',
  'shader',
  'collision',
  'nav',
];
(async () => {
  for (const file of files) {
    const bytes = fs.statSync(file).size;
    if (/\.glb$/.test(file)) {
      const data = fs.readFileSync(file),
        g = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
      function triangles(i) {
        let n = g.nodes[i];
        return (
          (n.children || []).reduce((sum, k) => sum + triangles(k), 0) +
          (n.mesh === undefined
            ? 0
            : g.meshes[n.mesh].primitives.reduce(
                (s, p) => s + g.accessors[p.indices ?? p.attributes.POSITION].count / 3,
                0
              ))
        );
      }
      rows.push(
        [
          file,
          bytes,
          (g.scenes || []).map((s) => (s.nodes || []).reduce((v, id) => v + triangles(id), 0)).join(' / '),
          g.materials?.length || 0,
          g.extensionsUsed?.join(' '),
        ].join(',')
      );
    } else if (/\.(webp|jpg|png)$/.test(file)) {
      const meta = await sharp(file).metadata();
      rows.push([file, bytes, meta.width + 'x' + meta.height, '', meta.format].join(','));
    } else if (/^(models|textures|baked)\//.test(file)) {
      rows.push([file, bytes, '', '', file.split('.').at(-1)].join(','));
    }
    if (
      /^(src\/|tools\/|test\/|build\.py|play-local\.py|game\.js|index\.html)/.test(file) &&
      /\.(html|js|cjs|py|mjs|cpp|css)$/.test(file)
    ) {
      const t = fs.readFileSync(file, 'utf8'),
        matches = (pattern) => (t.match(pattern) || []).length;
      refs.push(
        [
          file,
          t.split('\n').length,
          matches(/\b(?:B|box|rb|rbox|tube|blob|lathe|extrude|quad|cyl|ring|roll|beam|pipe)\s*\(/g),
          matches(/texture|material|\.glb|\.webp|\.jpg|sampler|Shader/gi),
          groups.filter((k) => t.toLowerCase().includes(k.toLowerCase())).join(' '),
        ].join(',')
      );
    }
  }
  fs.writeFileSync(root + '/inventory.csv', rows.join('\n') + '\n');
  fs.writeFileSync(root + '/coverage.csv', refs.join('\n') + '\n');
  console.log(rows.length - 1, 'assets', refs.length - 1, 'source files');
})();
