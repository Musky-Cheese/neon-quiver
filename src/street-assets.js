/* Textured street props. Keep registration separate from collision and navigation.
   The city builder uses its original visuals when an optional file is missing. */
const STREET_ASSETS = new Map();
const STREET_MODELS = ['police', 'vending', 'cart', 'forklift', 'ambulance', 'chair', 'scanner', 'gurney', 'scooter', 'pump'];

async function loadStreetAssets() {
  const loader = new GLTFLoader();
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

function placeRebirth(kind,x,z,yaw=0,y=0) {
  return placeStreetAsset(kind,x,z,yaw,y);
}
function placeStreetAsset(kind, x, z, yaw, y=0) {
  const model = STREET_ASSETS.get(kind);
  if (!model) return false;
  model.spots.push({ x, z, yaw, y, level: 2 });
  return true;
}

function buildStreetAssets() {
  for (const kind of STREET_MODELS) {
    const model = STREET_ASSETS.get(kind);
    if (!model?.spots.length) continue;
    const { geos, mat, spots } = model;
    const vertices = geos.reduce((s, g) => s + g.attributes.position.count, 0);
    const indices = geos.reduce((s, g) => s + g.index.count, 0);
    const batch = new THREE.BatchedMesh(spots.length, vertices, indices, mat);
    model.ids = geos.map(g => batch.addGeometry(g));
    for (const spot of spots) {
      const id = batch.addInstance(model.ids[spot.level]);
      batch.setMatrixAt(id, new THREE.Matrix4().makeRotationY(spot.yaw).setPosition(spot.x, spot.y, spot.z));
      spot.id = id;
    }
    batch.name = 'street-asset-' + kind;
    batch.matrixAutoUpdate = false; batch.castShadow = true; batch.receiveShadow = true;
    batch.computeBoundingSphere(); batch.userData.streamRadius = 1e5;
    scene.add(batch); WORLD_MESHES.push(batch);
    model.batch = batch;
    // BatchedMesh owns copies of the attributes now.
    model.geos = null;
  }
}

function updateStreetLODs(cam) {
  // Hysteresis keeps the main, mirror and shadow passes on the same mesh at a boundary.
  const factor = SETTINGS.quality === 1 ? 0.72 : SETTINGS.quality === 3 ? 1.24 : 1;
  for (const [kind, model] of STREET_ASSETS) {
    if (!model.batch) continue;
    const size = factor * (kind === 'police' ? 1.45 : 1);
    for (const s of model.spots) {
      const d = Math.hypot(s.x - cam[0], s.z - cam[2], cam[1] - s.y - 1) / size;
      const visible = d < (kind==='ambulance' || kind==='forklift' ? 115 : 78);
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
