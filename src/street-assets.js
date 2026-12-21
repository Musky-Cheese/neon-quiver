/* Textured street props. Keep registration separate from collision and navigation.
   The city builder uses its original visuals when an optional file is missing. */
const STREET_ASSETS = new Map();
const STREET_MODELS = ['police', 'vending', 'cart', 'forklift', 'ambulance', 'chair', 'scanner', 'gurney', 'scooter', 'pump'];

// Load the shared atlas once. Keep the surface samples and the showroom out of game boot.
// Each entry has an LOD size factor. Solid props keep their distant silhouette.
const TRANSIT_MODELS = {
  rescue: 1.3, courier: 1.3, sedan: 1.2, bench: .72, 'bench-broken': .72,
  mast: 1, bin: .46, cordon: .84, barrier: .84, freight: .58,
  hydrant: .42, 'hydrant-oxide': .42, trauma: .36, kit: .36, case: .36,
  grid: .45, 'grid-rust': .45, drain: .4
};
// Carry the atlas tile through the same weather and lighting path as other
// street equipment. The shared pages retain their original UVs and stay
// compatible with the stand-alone asset viewer.
function transitFinish(m){
  const mat=nqMaterial('static');
  mat.defines.NQ_STREET=1;mat.defines.NQ_TRANSIT=1;
  for(const name of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap'])mat[name]=m[name];
  mat.normalScale.setScalar(.429);
  return mat;
}
function transitTags(g,kind){
  const uv=g.attributes.uv,tags=new Float32Array(2*uv.count);
  const family=kind==='sedan'?33:kind==='courier'||kind==='rescue'?32:34;
  for(let i=0;i<uv.count;i++){
    tags[2*i]=Math.floor(4*uv.getX(i))+4*Math.floor(4*uv.getY(i));
    tags[2*i+1]=family;
  }
  g.setAttribute('nqm',new THREE.BufferAttribute(tags,2));
}
async function loadTransitAssets() {
  if (new URLSearchParams(location.search).get('transit') === '0') return;
  try {
    const { openTransit } = await import('./assets/last-transit/library.js');
    const lib = await openTransit();
    let shared;
    await Promise.all(Object.entries(TRANSIT_MODELS).map(async ([kind, size]) => {
      try {
        const { levels, material } = await lib.load(kind);
        if (levels.length !== 3 || levels.some(g => !g.attributes.uv)) throw Error('Incomplete LODs');
        const range = ['trauma','kit','case','grid','grid-rust','drain'].includes(kind) ? 46 : 165;
        shared ||= transitFinish(material);
        for(const geo of levels)transitTags(geo,kind);
        STREET_ASSETS.set('transit-' + kind, { geos: levels, mat: shared, size, range, spots: [] });
      } catch (err) { console.warn('Using original street prop', kind, err.message); }
    }));
  } catch (err) { console.warn('Using original street props', err.message); }
}

function loadStreetAssets() {
  return Promise.all([loadTransitAssets(), loadStreetModels(), loadPackaging()]);
}
async function loadStreetModels() {
  const loader = new GLBLoader();
  await Promise.all(STREET_MODELS.map(async kind => {
    const key = 'street_' + kind;
    if (!MODEL_VER[key]) return;
    try {
      const gltf = await loader.loadAsync('models/' + key + '.glb?v=' + MODEL_VER[key]);
      let src;
      const geos = [0, 1, 2].map(i => {
        const mesh = gltf.scenes[i]?.children[0];
        if (!mesh?.isMesh || !mesh.geometry.index || !mesh.geometry.attributes.uv ||
            !mesh.geometry.attributes.normal || !mesh.material.map || !mesh.material.roughnessMap)
          throw new Error('Incomplete LOD or PBR maps');
        src = mesh.material;
        const g = mesh.geometry, pos = g.attributes.position, n = pos.count;
        // nqm.x is a local emissive mask. The MR map keeps its two physical channels.
        const meta = new Float32Array(n * 2);
        for (let k = 0; k < n; k++) {
          const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
          let power = 0;
          if (kind === 'police') {
            if (y > 1.49 && Math.abs(x) < 0.72) power = 1.1;
            else if (Math.abs(z) > 2.17 && Math.abs(x) > 0.55 && y > 0.52 && y < 0.88) power = 0.26;
          } else if (kind === 'vending') {
            if (y > 1.91) power = 0.56;
            else if (z > 0.31 && y > 0.58 && y < 1.88) power = 0.28;
          } else if (kind === 'cart' && y > 1.78 && y < 2.5 && Math.abs(x) > 0.76) power = 1.48;
          else if (kind === 'ambulance' && y>2.65 && z>.62) power=.62;
          meta[k * 2] = power; meta[k * 2 + 1] = 32;
        }
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
        g.setAttribute('nqm', new THREE.BufferAttribute(meta, 2));
        g.computeBoundingBox(); g.computeBoundingSphere();
        return g;
      });
      const mat = nqMaterial('static');
      mat.defines.NQ_STREET = 1;
      mat.map = src.map; mat.map.anisotropy = 8;
      mat.roughnessMap = mat.metalnessMap = src.roughnessMap;
      if (src.normalMap) { mat.normalMap = src.normalMap; mat.normalScale.set(0.75, 0.75); }
      mat.needsUpdate = true;
      STREET_ASSETS.set(kind, { geos, mat, spots: [] });
    } catch (err) {
      console.warn('Using original street prop', kind, err.message);
    }
  }));
}

// Use cool reflected light at the two abandoned checkpoints. Register it before
// the world index and the indirect light bake, without modifying the vehicle colliders.
function lightCheckpoints() {
  if (!STREET_ASSETS.has('police')) return;
  for (const s of WORLD.carSpots) if (isCheckpoint(s))
    WORLD.lights.push({p: [s.x - 2.5, 3.7, s.z - 1.6], r: 8.4, c: [0.58, 0.84, 1.13], shop: true});
}
function isCheckpoint(s) {
  return (s.x === 15 && s.z === -17) || (s.x === -2.8 && s.z === -58);
}

// Exact slots keep both police checkpoints and the rest of the wreck fleet intact.
function transitVehicle(s) {
  if (s.kind === 'van') {
    if ((s.x === -21 && s.z === 12)||(s.x === -5.5 && s.z === 84.2)) return 'rescue';
    if (s.x === 57 && s.z === 2.6) return 'courier';
  }
  if (s.kind === 'sedan' && ((s.x === 24 && s.z === 22) || (s.x === -55 && s.z === -3))) return 'sedan';
}

function placeTransit(kind, x, z, yaw = 0, y = 0, scale = 1) {
  return placeStreetAsset('transit-' + kind, x, z, yaw, y, scale);
}

function placeRebirth(kind,x,z,yaw=0,y=0) {
  return placeStreetAsset(kind,x,z,yaw,y);
}
function placeStreetAsset(kind, x, z, yaw, y=0, scale=1) {
  const model = STREET_ASSETS.get(kind);
  if (!model) return false;
  model.spots.push({ x, z, yaw, y, scale, level: 2 });
  return true;
}

function buildStreetAssets() {
  buildPackaging();
  // All Last Transit models share one material and vertex format, so use one batch.
  function build(kind, keys) {
    const models = keys.map(k => STREET_ASSETS.get(k)).filter(m => m?.spots.length);
    if (!models.length) return;
    const geos = models.flatMap(m => m.geos);
    const vertices = geos.reduce((s, g) => s + g.attributes.position.count, 0);
    const indices = geos.reduce((s, g) => s + g.index.count, 0);
    const count = models.reduce((s, m) => s + m.spots.length, 0);
    const batch = new THREE.BatchedMesh(count, vertices, indices, models[0].mat);
    const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
    for (const model of models) {
      model.ids = model.geos.map(g => batch.addGeometry(g));
      for (const spot of model.spots) {
        spot.id = batch.addInstance(model.ids[spot.level]);
        matrix.makeRotationY(spot.yaw).scale(scale.setScalar(spot.scale));
        batch.setMatrixAt(spot.id, matrix.setPosition(spot.x, spot.y, spot.z));
      }
      model.batch = batch;
      model.geos = null; // BatchedMesh owns copies of the attributes now.
    }
    batch.nqFixedBatch = true;
    batch.name = 'street-asset-' + kind;
    batch.matrixAutoUpdate = false; batch.castShadow = true; batch.receiveShadow = true;
    batch.computeBoundingSphere(); batch.userData.streamRadius = 1e5;
    scene.add(batch); WORLD_MESHES.push(batch);
  }
  for (const kind of STREET_MODELS) build(kind, [kind]);
  build('transit', Object.keys(TRANSIT_MODELS).map(k => 'transit-' + k));
}

function updateStreetLODs(cam) {
  stockDistance(cam);
  // Hysteresis keeps the main, mirror and shadow passes on the same mesh at a boundary.
  const factor = SETTINGS.quality === 1 ? 0.72 : SETTINGS.quality === 3 ? 1.24 : 1;
  for (const [kind, model] of STREET_ASSETS) {
    if (!model.batch) continue;
    const size = factor * (model.size || (kind === 'police' ? 1.45 : 1));
    for (const s of model.spots) {
      const distance = Math.hypot(s.x - cam[0], s.z - cam[2], cam[1] - s.y - 1);
      const d = distance / size;
      const visible = model.range ? distance < model.range : d < (kind==='ambulance' || kind==='forklift' ? 115 : 78);
      if (visible !== s.visible) { model.batch.setVisibleAt(s.id,visible); s.visible=visible; }
      if (!visible) continue;
      const next = d < (s.level === 0 ? 12 : 10) ? 0 : d < (s.level === 2 ? 29 : 34) ? 1 : 2;
      if (s.level !== next) {
        s.level = next;
        model.batch.setGeometryIdAt(s.id, model.ids[next]);
      }
    }
  }
}
