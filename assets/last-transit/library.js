import * as T from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const url = (path) => new URL(path, import.meta.url).href;
async function json(path) {
  const r = await fetch(url(path), { cache: 'no-cache' });
  if (!r.ok) throw Error(path + ' ' + r.status);
  return r.json();
}
const once = (map, key, fn) => {
  if (!map.has(key))
    map.set(
      key,
      fn().catch((e) => {
        map.delete(key);
        throw e;
      })
    );
  return map.get(key);
};

// No dependencies on the game's mutable registries. One library per renderer.
// A loaded cell owns its instance buffers. The library owns textures and geometry.
export async function openTransit() {
  const manifest = await json('manifest.json'),
    { assets, references, revision, atlas } = manifest;
  const models = new Map(),
    materials = new Map(),
    textures = new Map(),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const get = (id) => assets.find((x) => x.id === id) || references.find((x) => x.id === id);
  function texture(path, repeat = false) {
    return once(textures, path, async () => {
      const t = await new T.TextureLoader().loadAsync(url(path) + '?v=' + revision);
      t.colorSpace = /-[ce]\.webp/.test(path) ? T.SRGBColorSpace : T.NoColorSpace;
      t.flipY = false;
      t.anisotropy = 4;
      if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
      return t;
    });
  }
  function material(surface = atlas) {
    return once(materials, surface.id, async () => {
      const f = surface.files,
        load = (k) => (f[k] ? texture(f[k], surface !== atlas) : null);
      const [map, normalMap, orm, emissiveMap] = await Promise.all(['c', 'n', 'orm', 'e'].map(load));
      const m = new T.MeshStandardMaterial({
        map,
        normalMap,
        aoMap: orm,
        metalnessMap: orm,
        roughnessMap: orm,
        roughness: 1,
        metalness: 1,
        vertexColors: surface === atlas,
        emissiveMap,
        emissive: emissiveMap ? 0x98b5bb : 0,
      });
      m.normalScale.setScalar(surface === atlas ? 0.68 : 1);
      m.name = surface.id;
      return m;
    });
  }
  // Avoid decoding and uploading a fresh set of atlas maps per GLB.
  loader.register(() => ({ name: 'NQ_shared_transit_material', loadMaterial: () => material() }));
  const base = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.73,
    metalness: 0.12,
    side: T.DoubleSide,
  });
  function load(id) {
    return once(models, id, async () => {
      const def = get(id);
      if (!def) throw Error('Unknown asset ' + id);
      const gltf = await loader.loadAsync(url(def.file) + '?v=' + revision);
      const levels = gltf.scenes.map((scene) => {
        const mesh = scene.children[0],
          g = mesh.geometry;
        g.computeBoundingBox();
        g.computeBoundingSphere();
        if (!g.index || !g.attributes.color || !g.attributes.normal) throw Error('Incomplete mesh ' + id);
        return g;
      });
      return { def, levels, material: def.slots ? await material() : base };
    });
  }
  async function place(id, { x = 0, y = 0, z = 0, yaw = 0, scale = 1, level = 0 } = {}) {
    const asset = await load(id);
    const mesh = new T.Mesh(asset.levels[level] ?? asset.levels[0], asset.material);
    mesh.name = 'transit/' + id;
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.scale.setScalar(scale);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  // Create one local batch per occupied level. Matrices are in parent space.
  // Call update after attaching the group and on camera moves, e.g. at 10 Hz.
  async function cell(id, spots, ranges) {
    const { levels, material, def } = await load(id);
    if (!spots.length || !def.slots) throw Error('cell needs upgraded assets and at least one position');
    const root = new T.Group(),
      size = Math.min(3, Math.max(0.45, ...def.dimensions));
    const limits = ranges ?? [size * 5, size * 13, size * 34];
    const batches = levels.map((geo) => {
      const batch = new T.InstancedMesh(geo, material, spots.length);
      batch.count = 0;
      batch.receiveShadow = true;
      batch.castShadow = true;
      root.add(batch);
      return batch;
    });
    const matrices = spots.map(({ x = 0, y = 0, z = 0, yaw = 0, scale = 1 }) =>
      new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3().setScalar(scale)).setPosition(x, y, z)
    );
    const last = new Int8Array(spots.length).fill(-1),
      p = new T.Vector3();
    function update(eye) {
      let changed = false;
      root.updateWorldMatrix(true, false);
      matrices.forEach((m, i) => {
        const d = p.setFromMatrixPosition(m).applyMatrix4(root.matrixWorld).distanceTo(eye);
        let l = 0;
        while (l < 3 && d > limits[l] * (last[i] === l ? 1.08 : 1)) l++;
        if (last[i] !== l) {
          last[i] = l;
          changed = true;
        }
      });
      if (!changed) return;
      batches.forEach((b) => (b.count = 0));
      matrices.forEach((m, i) => {
        const b = batches[last[i]];
        if (b) b.setMatrixAt(b.count++, m);
      });
      batches.forEach((b) => {
        b.visible = b.count > 0;
        if (b.visible) {
          b.instanceMatrix.needsUpdate = true;
          b.computeBoundingSphere();
        }
      });
    }
    return {
      root,
      update,
      dispose() {
        root.removeFromParent();
        batches.forEach((b) => b.dispose());
      },
    };
  }
  async function dispose() {
    for (const x of await Promise.allSettled(models.values())) x.value?.levels.forEach((g) => g.dispose());
    for (const x of await Promise.allSettled([...materials.values(), ...textures.values()])) x.value?.dispose();
    base.dispose();
    models.clear();
    materials.clear();
    textures.clear();
  }
  return { manifest, load, place, cell, material, texture, dispose, surfaces: () => json('surfaces.json') };
}
