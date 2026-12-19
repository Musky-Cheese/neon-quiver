# Last Transit · Neon Quiver asset handoff

**Owner** Chat 3 on `feature/asset-overhaul`, isolated from main at `54c0008229834ec6a8092ffe1613ef62c288dc29`. Only this file and files under `assets/last-transit/`, `tools/last-transit/`, `docs/last-transit/` and `showroom/` belong to this change. Main's game and build files are untouched. Import the commit into an isolated integration branch. No production release has been made.

The map and zombie chats were contacted by their active chat IDs. Their actual checkouts had different names from the original plan. The zombie chat subsequently identified itself as the combined release integrator. This handoff does not assume either chat has activated the assets. Recheck moved props and renderer changes on that branch.

| Resource | Purpose |
|---|---|
| [Manifest](assets/last-transit/manifest.json) | Model paths, dimensions, local bounds, placement, collision, target, material slots, all LOD triangle and vertex counts and bytes |
| [Surfaces](assets/last-transit/surfaces.json) | Tile sizes in metres, maps and per-set sizes |
| [Placement module](assets/last-transit/library.js) · [Plaza adapter](assets/last-transit/plaza.js) | Optional loaders and a tested first swap |
| [Audit and priorities](docs/last-transit/AUDIT.md) · [Timings](docs/last-transit/PERFORMANCE.md) · [Rights](docs/last-transit/SOURCES.md) | Review before increasing placement density |

## Inspect without integration

Serve the repo root with `node tools/last-transit/server.cjs` and open [the showroom](http://127.0.0.1:8916/showroom/). Pass a different port after the script if that port is busy. The server is loopback only and serves the showroom dependencies. A normal root static server also works. Append `?api=gl` to force WebGL2. The separately exported HTML can open directly from disk.

Drag, pinch or scroll. Right-drag pans. R resets, the arrow keys move between objects, and Space rotates with the canvas focused. Original and Compare appear for 22 model entries. Sector 7 reconstructs a shelter subset with the actual broken roof, two cases, a bench, a kit and a nearby bin. Its bin has been brought closer for review. In game opens a divider over matched game captures. The seven showroom Looks reuse the actual theme definitions and renderer with studio lights. The captures include the game post chain, scene shadows, camera and weather.

## Activate the first vehicle

For a reversible preview in a running game, wait for `window.NQ_READY`. From the same origin, run the following in the game's browser console. Only the Sector 7 van at (−21, 12) should change. Run this once per session.

```js
const {mountPlaza} = await import('./assets/last-transit/plaza.js');
const transitPreview = await mountPlaza(window.NQ);
const transitTick = setInterval(() => {
  const p = NQ.PLAYER;
  transitPreview.update([p.x, p.y + p.eyeH, p.z]);
}, 100);
```

Undo with `clearInterval(transitTick)` and `await transitPreview.dispose()`. Reloading also restores the unmodified game. The adapter fails closed when the original van is absent, hidden or moved. It hides the single original batch instance only after loading. It retains the original batch for rollback and keeps the vehicle visible through switches at 12–15 and 34–40 metres. The van uses a level chassis, so it does not inherit the small randomized tilt of the old body.

**For the release integrator only**, the equivalent gated change in a combined checkout is below. At module scope in `src/game.js`, before startup, declare `let transitPlaza;`. In the startup function after `buildStreetAssets();` and before warm-up, add

```js
if (new URLSearchParams(location.search).get('transit') === '1') {
  try {
    const { mountPlaza } = await import('./assets/last-transit/plaza.js');
    transitPlaza = await mountPlaza({ scene });
  } catch (err) {
    console.warn('Keeping original Sector 7 van', err);
  }
}
```

Next to `updateStreetLODs(cam)` in `src/r3.js` call `transitPlaza?.update(cam)`. Rebuild with `python build.py`. The dynamic import resolves relative to root `game.js`. Test both `?transit=1` and the unflagged URL. This recipe describes future changes only. The measured tests called the adapter via the public capture API. No shared files were patched for testing.

The existing red band, warning cross and light-bar overlays come from `evacuation` and `warningBars` separately. The adapter's body covers most of these, and the mount matches the original bar. The old light may shine from inside the new housing. For permanent adoption, suppress redundant stripe, cross and static bar geometry at that one spot and preserve the existing light cue. Leave the associated kit, seeded rolls and dynamic light logic intact. The baked static geometry remains in the preview, so confirm the final lighting and edge alignment after integration.

## Place the rest

```js
// Use a single library per scene. Reuse transitPlaza.lib if it is already mounted.
const { openTransit } = await import('./assets/last-transit/library.js');
const transit = await openTransit();
const kit = await transit.place('trauma', {x:-3.46, y:0.02, z:13.12, yaw:0});
scene.add(kit); // after omitting the old kit body, retaining its loose debris
const barriers = await transit.cell('barrier', [
  {x:-9,z:24}, {x:-5.5,z:24.6}
], [6,18,52]);
scene.add(barriers.root);
barriers.update(camera.position); // repeat after camera moves
const wall = (await transit.surfaces()).find(x=>x.id==='facade');
const plaster = await transit.material(wall); // one repeat per wall.metres
// On unload, remove meshes, dispose each cell and finally await transit.dispose().
```

- Use the manifest's relative paths from `assets/last-transit/`. One metre per unit, Y up and front +Z. `yaw` is in radians. The model origin is a placement datum. Account for negative cable tails, projecting mirrors, vents and debris using `bounds`. Both car shapes face opposite to the game's default vehicle axis. Add π to `s.ry`. Never replace either police checkpoint. The road dividers run along X at yaw zero.
- Use `place` for a few hero props and `cell` for repeated IDs in a district. Each cell draws at most one batch per occupied LOD. Distance gates use world-space camera positions, asymmetry on exit and a final cutoff. Suggested start distances in metres are 3/8/20 for small debris, 5/14/32 for street equipment and 10/28/70 for vehicles. Keep original low-cost far geometry for objects needed beyond the cutoff. For lifts, doors, level boundaries or other solid landmarks, avoid disappearing collision proxies.
- Use `src/props.js` and `src/city.js` to separate visual emission from the original collision, RNG, light and halo side effects. Keep those side effects on both success and fallback. Never skip the original car builder's RNG path. Keep the two bench step heights. Where an old model is merged into a chunk, stage the new assets first and conditionally omit **only** the corresponding visual geometry while constructing that chunk. Avoid layering a new model over an existing one.
- These meshes use one shared standard PBR material with vertex tint, distinct from the custom `NQ_STREET` material. They receive Three lights and post effects. The custom shader's localized wetness, mask and probe behavior would need a separate coordinated port. Do not register these as `street_*` or feed them into the routine that overwrites vertex colors. They use separate GLB scenes 0, 1 and 2. The geometry is downloaded together per ID and the atlas is shared across all IDs. The atlas contributes four 1024² WebPs and occupies about 21.3 MiB as mipmapped RGBA8. WebP reduces transfer size, not decoded GPU allocation. Avoid loading the independent surface library at startup.
- Treat the shared materials and maps as immutable. Clone a material before a local override. For conventional upward V surface UVs, set the sign and origin consistently with the intended map orientation. Use the material's baked ORM channels R for AO, G for roughness and B for metal. Height is opt-in, never applied to collision. The standard loader skips height unless requested.
- For the map chat, first pilot the two Plaza barriers above, benches at (±3.4, ±12.5), bin at (0, −12.7), then the two Nexus kits at (−104.92, 97.4) and (−109.21, 102). Recheck every location against updated architecture. Never place solids into spawn, transit, pickup or door clearances. The zombie chat should keep all original collision and pathing, including the upper floor navigation, hazards and original climbable heights.
- Only `assets/last-transit/library.js`, `plaza.js`, `manifest.json`, selected GLBs and the four `maps/transit-*.webp` files are needed for a vehicle-only game pilot. The showroom references, gallery and tools can stay out of a game-only deployment. Serve the files with normal same-origin module and GLB access. No external API key or CDN is required.

## Reproduce

Run at the repository root with Node 24 and local Chrome. The project pins development tools under `tools/fal_assets`. No generation service is called.

```sh
npm ci --prefix tools/fal_assets --ignore-scripts --no-audit --no-fund
node tools/last-transit/audit.cjs
node tools/last-transit/surfaces.cjs
node tools/last-transit/forge.cjs
node tools/last-transit/verify.cjs --tiles
node tools/last-transit/verify.cjs
node tools/last-transit/load-check.cjs
node tools/last-transit/city-check.cjs webgpu
node tools/last-transit/city-check.cjs webgl
node tools/last-transit/report.cjs
node tools/last-transit/portable.cjs
```

The first surface build fetches the public source JPGs, or accepts an existing scan directory as its first argument. Check the source hashes for drift when fetching later. Geometry reference extraction is pinned to source anchors on the audited main commit. Regenerate there before integrating divergent builders. The repo compressor verifies each stream through the shipped decoder. Commit generated assets and manifests together. Run the test after modifying source or replacing maps. The standalone HTML and raw test runs go into ignored `build/transit/`.
