// The laboratory never starts a game loop or loads a city.
async function launchAnimLab() {
  await loadZombieRig();
  await loadMeshyZombies();
  const { startLab } = await import('./src/animlab.js');
  await startLab({
    THREE,
    takes: CAPTURE_DATA.clips,
    GLTFLoader: GLBLoader,
    canvas,
    renderer,
    scene,
    carParts,
    WORLD,
    GAME,
    PLAYER,
    ZOMBIES,
    ZRIG,
    MZ,
    mulberry,
    STEPN,
    makeRig,
    syncRigs,
    spawnZombie,
    rebuildZombieGrid,
    buildWorldSpatialIndex,
    zLocomote,
    updateReact,
    updateDying,
    poseZombieRig,
    groundAt,
    mantle: typeof zMantle === 'function' ? zMantle : null,
    strike: typeof zStrike === 'function' ? zStrike : null,
    updateClimber,
  });
  window.NQ_READY = true;
}
