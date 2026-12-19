// Optional activation for main 54c0008. Does not import the game or write gameplay state.
import { openTransit } from './library.js';
const installations = new WeakMap();
export function mountPlaza(N) {
  const scene = N.scene;
  if (installations.has(scene)) return installations.get(scene);
  const pending = install(N).catch((e) => {
    installations.delete(scene);
    throw e;
  });
  installations.set(scene, pending);
  return pending;
}

async function install({ scene }) {
  const cars = scene.getObjectByName('meshy-cars');
  const index = cars?.userData.wrecks?.findIndex((s) => s.kind === 'van' && s.x === -21 && s.z === 12);
  if (!(index >= 0) || !cars.getVisibleAt(index))
    throw Error('Transit skipped. Original Plaza van missing or already replaced.');
  const spot = cars.userData.wrecks[index],
    lib = await openTransit();
  try {
    const { levels } = await lib.load('rescue');
    const mesh = await lib.place('rescue', { x: spot.x, z: spot.z, yaw: spot.ry + Math.PI });
    if (!cars.getVisibleAt(index) || scene.getObjectByName('meshy-cars') !== cars)
      throw Error('Plaza batch changed during load');
    let level = 0,
      disposed = false;
    scene.add(mesh);
    cars.setVisibleAt(index, false);
    // Keep this particular occluder visible from every distance, as the source was.
    function update(eye) {
      if (disposed) return;
      const d = Math.hypot(eye[0] - spot.x, eye[1] - 1.3, eye[2] - spot.z);
      const next = d < (level === 0 ? 15 : 12) ? 0 : d < (level === 2 ? 34 : 40) ? 1 : 2;
      if (next !== level) {
        mesh.geometry = levels[next];
        level = next;
      }
    }
    return {
      lib,
      mesh,
      update,
      async dispose() {
        if (disposed) return;
        disposed = true;
        installations.delete(scene);
        mesh.removeFromParent();
        cars.setVisibleAt(index, true);
        await lib.dispose();
      },
    };
  } catch (e) {
    await lib.dispose();
    throw e;
  }
}
