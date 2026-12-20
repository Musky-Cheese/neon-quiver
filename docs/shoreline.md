# Shoreline

## How to see the changes

To check image clarity, choose High, set Resolution to 100% and start at 65% Sharpness. Pause the game. The two numbers after **Rendering at** are the scene dimensions. **Native** means they match the physical size of the game window to within a pixel. Amber text means a lower resolution scene is being enlarged. A value above 100% means the scene is being supersampled.

This percentage can differ from the menu setting. Auto adjusts the pixel budget as frame times change. Fixed Ultra can start at up to 1.5 times the window dimensions. The scene budget is 3,840 × 2,160 pixels with an 8,192 pixel limit on either dimension. At 250% display scaling a 1,536 × 864 CSS window can now reach 4K. The HUD and minimap use the same transform. Browser zoom and operating system scaling affect the physical size of a CSS pixel. Your saved resolution and sharpness preferences are preserved.

* **Brute armor.** Draw fully and land a Standard arrow or Piercer on a Brute's head. Watch the helmet separate from the neck as the head recoils. Listen for the landing. If the Brute survives, the next direct head hit and any later head hits deal 35% more damage. This bonus does not apply to the body or area damage. The Field guide shows the sequence.
* **Expressions.** Watch the Runner turn to bite or the Screamer lift her chin. Each exposed mouth has its own corner tension, canine exposure and lower lip shape. The same profile drives the skin cut, lip lining, jaw weights and wet strands. The profiles are fitted once per character model.
* **Armory.** Select Shock and click Inspect. Follow the tail and tip as the module separates, check that the rear edge remains visible and click Close. The outer frame already clips the drawing. Removing a second animated clip lets both pieces slide past the original SVG bounds as the whole module shrinks. The entrance animation keeps its scale change at full opacity.
* **Supply cases.** Follow a signal into a building and look up. The light starts at the case lamp and stops under a ceiling. Check a case outdoors too.
* **Sakura Gardens.** Look along the edge of the pond in daylight. Follow the dark band and water ripples around individual rocks. Walk up to a clipped hedge from the other side of the path. Crouch to see the stems, then step back until the cheaper mesh takes over. Compare the same route under Full Neon.
* **Cherry trees.** Look up through a canopy with the sun behind it. The twigs reach the bases of the flower sprays. The tips move in the wind. The grain wraps around the trunk and the flared roots follow its lean.

## Rendering choices

Sunlight now passes through the same shadowed air in the WebGPU and WebGL2 views on High and Ultra. The lighting changes gradually with distance. This preserves faces and other close detail when you aim into the sun. Performance uses the existing atmospheric fog.

Scattering uses nine shadow samples on High and 15 on Ultra. Its buffer follows the scene size up to a separate pixel budget. A 4K High scene gets a 1,280 × 720 light buffer. Under pressure the budget drops to 960 × 540 before Auto reduces the scene. The sample jitter uses the actual light-buffer pixels. The composite reads the attachment dimensions and rejects samples separated in depth, keeping light behind edges.

The WebGPU renderer combines consecutive, identical draw ranges in a batch. It retains the instance offset for each run. A change in the starting index or element count begins a new run. No visibility sort is added. The change to `vendor/three.webgpu.js` is local to this project. Recheck it and rerun `test/batched-ranges.cjs` when updating Three.js.

Two garden mesh layouts share the same park material. Only the inner garden has a UV chart. Loading draws a zero-area triangle with each layout in both the colour and shadow passes. This prepares the garden shadow programs even if the first view faces away from the park. The throwaway meshes and geometry are removed after loading.

Clustered lights are read two at a time on WebGPU. The light capacity and ordering stay the same. A planar water reflection hides some small objects. The main camera now drives steady lamp shadow refreshes so those temporary visibility changes cannot remove a shadow caster from the next normal view. Unused shadow maps are released on quality changes.

Ultra with WebGPU temporal antialiasing stores two components of an octahedrally encoded view normal in the spare channels of the half-float motion buffer. The ambient occlusion and denoise stages sample those channels without bilinear filtering. WebGL2 with multisampling reuses the resolved depth to estimate the normal from neighbouring pixels. One colour-only RGBA8 target supplies both contact shadows and denoising. It replaces the second render of the opaque geometry. Uncommon antialiasing overrides retain the separate geometry pass. The reference test deliberately adds a full normal target and a readback. Keep it off during timing runs.

On Ultra the surface receives contact shading after the world pass has added atmospheric fog. The renderer estimates how much of the pixel colour comes from the air in front of that surface and excludes it from contact shading. This keeps distant tree silhouettes from turning black against a bright sky.

The clipped privet uses one shared model. Its 22,380-triangle near mesh has nine main stems and 2,352 folded leaves. The far mesh uses 2,220 triangles. Small offsets and hysteresis spread changes over distance and avoid toggling on every step. Cherry sprays use nine arrangements on a single 768 × 768 atlas generated in the browser. Their base positions are also used when building the petal density field.

## Checking a build

From the repository root, use Node.js, Python and the Chrome Playwright runner described in [Clear Sight](clear-sight.md). The following PowerShell commands run a focused subset. Run the browser cases serially, with recording and other 3D applications off for timing comparisons.

```powershell
python build.py
node --check game.js
node test/breach-physics.cjs
node test/batched-ranges.cjs
node test/rounded-forms.cjs
node test/shoreline.cjs
node test/cherry.cjs
node test/avenue.cjs
node test/commerce.cjs

foreach ($api in 'webgpu','webgl') {
  $env:H = '1080'
  $env:Q = '2'
  $env:LOOK = 'photo'
  foreach ($case in 'breach','rig-attributes','material-turns','lens-resolution','signals','nightfall-modes','light-scatter','first-armory','armory-motion') {
    node test/rebirth.cjs "../qa/$api-$case" $api test "test/$case.cjs"
  }
  $env:H = '900'
  $env:LOOK = 'blackout'
  node test/rebirth.cjs "../qa/$api-mirror" $api test test/mirror-shadow.cjs
  $env:Q = '3'
  $env:LOOK = 'neon'
  node test/rebirth.cjs "../qa/$api-vegetation" $api test test/scenery.cjs
}

$env:H = '1080'
$env:LOOK = 'photo'
node test/rebirth.cjs ../qa/occlusion webgl test test/occlusion-depth.cjs
$env:AA = 'msaa'
node test/rebirth.cjs ../qa/alternate-gpu webgpu test test/light-scatter.cjs
$env:AA = 'taa'
node test/rebirth.cjs ../qa/alternate-gl webgl test test/light-scatter.cjs
Remove-Item Env:AA
$env:LOOK = 'neon'
$env:NORMAL_REFERENCE = '1'
node test/rebirth.cjs ../qa/normals webgpu test test/normal-packing.cjs
Remove-Item Env:NORMAL_REFERENCE
$env:SHORELINE = '1'
node test/rebirth.cjs ../qa/motion webgpu test test/rebirth-perf.cjs
Remove-Item Env:SHORELINE
```

The motion test warms each camera and times 240 animation frames. The pond crowd is staged. The other seven routes isolate the environment. Browser intervals include presentation pacing. Record the renderer, viewport, quality, Look and actual render size when comparing results. A 60 Hz display can hide improvements at the top of the frame rate range. Check draw calls, triangles and long frames too.

## Rebuilding the market lighting

The eight counters share 32 surface charts between shifts. The rest of the same texture stores visibility for small objects, indexed by vertex. Even a change in the shared mesh builder can change this order. `test/commerce.cjs` checks the layout before launching the game. A mismatch disables the old lighting at runtime so that one item's shadows never end up on another.

After a geometry edit, rebuild the game and export the current prototypes. The Python baker needs NumPy, Pillow with lossless WebP support and embreex.

```powershell
$env:H = '900'
$env:Q = '2'
$env:LOOK = 'photo'
node test/rebirth.cjs build/stalls webgpu test tools/photoreal/stalls.cjs
python tools/photoreal/bake_stalls.py build/stalls build/market --samples 640
```

Check the layout in `build/stalls/stalls.json` against the new filename. Copy the new WebP into `baked/market`, set `STALL_LIGHT.baked` in `src/stalls.js` to the corresponding layout and run `python build.py`. Retain the previous file for browsers with an older script. This release uses layout `50c5799` with 26 prototypes and 154,448 vertices. Check that all of them receive lighting in both render paths.

```powershell
node test/commerce.cjs
$env:VIEWS = 'market,noodles,fish'
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "../qa/$api-market" $api test test/street-light.cjs
}
Remove-Item Env:VIEWS
```

## Rebuilding the garden lighting

The shipping assets are already packed. To reproduce the lighting after a geometry edit, start with a fresh build, Blender with Cycles, Python with NumPy and Pillow, and the same capture runner.

```powershell
$env:H = '900'
$env:Q = '2'
$env:LOOK = 'photo'
node test/rebirth.cjs build/photoreal webgl test tools/photoreal/export_section.cjs
blender --background --factory-startup --python-exit-code 2 --python tools/photoreal/bake.py -- --dir build/photoreal --samples 2048
python tools/photoreal/pack.py --dir build/photoreal --out build/packed --sky 1 --local 1.6
```

Compare the layout in the packed manifest with the exported section. This version uses layout `9bd74655`, 6,813 lightmap charts and two ambient probe grids. Inspect the packed lightmap and the probe ranges. Replace the three files under `baked/garden` together and rerun `python build.py` so the cache keys also change. Run the daylight test on both renderers and check that the lighting reports ready with no fallback warning.

```powershell
$env:FRAMES = '0'
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "../qa/$api-light" $api test test/photoreal-check.cjs
}
Remove-Item Env:FRAMES
```
