# City visual review

Local branch `review/city-visuals` starts at `54c0008229834ec6a8092ffe1613ef62c288dc29`. The comparison uses that build of main, including its reworked gas station. The screenshots are local review files outside the game repository.

## Changes to review

1. Check the four end plots of the shopping streets first. Two shop rows had their entrances hidden behind the perpendicular block. In `src/city.js`, `cornerPassage`, `cutReturn` and `fitPassage` split five rectangular solids into thirteen, retain the upper floors and add four indoor volumes. The new player routes go to Hotel Orbit, Memory Shop, Ramen and Ink + Steel. The last lane is only about 1.43 m wide. Preserve the empty floor area.
2. `src/crossings.js` joins the existing street batch through `src/streets.js`. It details the freeway, checkpoint, suburban roads, Nexus gate and both Metro links. `src/props.js` adds depth to residential fronts, changes freeway details and removes an obsolete clinic screen. No new bridge traversal or grapple targets. The elevated freeway remains scenery.
3. `src/interiors.js` and `src/shop-art.js` supply the room fixtures, illustrated signs and cached display surfaces. `src/shopfronts.js` and `src/city.js` configure local fixture, sign and daylight gains. Existing material, reflection, shadow, sign and lighting systems render the new surfaces. No global Look or renderer changes.
4. `src/rebirth-rail.js` adds Freight Line and Metro structures and equipment. `src/districts.js` retains the signal masts and buffer collision and removes the superseded block geometry.
5. `build.py` includes both new source modules. Run `python build.py` after combining source changes to regenerate `game.js` and `index.html`. Keep the module ordering in the source list. No changes to enemies, combat, locomotion, core navigation or renderer code.

## Reproduce

Run from the revised checkout with Python 3, Node, the Playwright package available to Node, and Chrome with a working GPU. The Rebirth harness uses a fresh local browser context. It serves the selected checkout from disk, with no remote assets or gameplay server. Paths in the PowerShell examples are relative to this checkout. The baseline can be a clean checkout at the commit above or an existing copy of its built game and assets. The following commands create a separate detached worktree for the example.

```powershell
git worktree add --detach ../nq-original 54c0008
python build.py
node --check game.js
node test/central.cjs
node test/commerce.cjs
node test/warrens.cjs

$env:H='720'
$env:Q='2'
$env:LOOK='photo'
$env:ORIGINAL='../nq-original'
node test/rebirth.cjs build/before webgpu test test/city-audit.cjs
$env:ORIGINAL=''
node test/rebirth.cjs build/after webgpu test test/city-audit.cjs
```

The camera list extends `test/rebirth-cameras.json`. Each camera gives X, Z, yaw, pitch and optional floor height. The figures in the gallery use 110 views in each of seven Looks, 770 pairs in all. The elevated deck is an inspection pose. The bow stays visible in `contact` and `ambush` with three actual enemies. The fixed pose is for visual comparison only. Use the independent walking suite to verify access. Ordinary frames use dry weather with residual wetness, and Rain Noir uses rain. The capture driver records pose displacement and actor counts in `frames.json`. The runner writes the actual renderer, resolution, device and console errors to `test-meta.json`.

For a quick cross-renderer check, use a subset of cameras. The WebGL argument selects WebGL2 and fails if the backend does not match.

```powershell
$env:LOOKS='photo,neon,blackout'
$env:VIEWS='freeway,passage,tunnel,ambush,contact,garage,hotel,karaoke,cyberdoc,tattoo,hardware,diner,wharf,curve,coolers,marketLane,yard,flat,lake,ship,stacks,carriage,transfer,triage'
foreach ($api in 'webgpu','webgl') {
  foreach ($quality in 1,3) {
    $env:Q=$quality
    node test/rebirth.cjs "build/$api-$quality" $api test test/city-audit.cjs
  }
}
$env:VIEWS=''
$env:LOOKS=''
$env:Q='1'
node test/rebirth.cjs build/switch webgl test test/city-switch.cjs
```

Run the layout, route, movement, AI, combat and gas station checks from a clean shell or clear `ONLY`, `PATHS` and `CHECK_AGAINST` first. Both baseline and candidate use the same driver from this branch. The movement tests expect the original player physics.

```powershell
$env:H='720'
$env:Q='2'
$env:LOOK='neon'
$env:SUITE='1'
$env:ORIGINAL='../nq-original'
node test/rebirth.cjs build/check-main webgpu test test/city-check.cjs
$env:ORIGINAL=''
$env:CHECK_AGAINST='build/check-main'
node test/rebirth.cjs build/check-gpu webgpu test test/city-check.cjs
node test/rebirth.cjs build/check-gl webgl test test/city-check.cjs
$env:CHECK_AGAINST=''
$env:SUITE=''
```

`city-check` records geometry, ground navigation and supply signatures before stepping play. Its differential check allows changed solids only on the two sets of end plots. It checks original grapple landings and barrier stops and tests deterministic direct pursuit with the random flank role disabled. The slower Metro crawler needs roughly 20 seconds at the recorded seed. Additional multi-floor pursuits use the game's usual behaviours. On the isolated map revision both renderers passed the 35 existing routes, four new approaches, five direct chases, five arrow hits, four grapples, the seven Rebirth play groups and the forecourt tests. The 26,364 ground navigation cells were preserved. The grid alone cannot establish reachability within every shop.

For comparable frame times, run the following tests in sequence, keeping the browser size and settings from the play checks. Each camera warms for 20 renders then measures 120 animation intervals.

```powershell
$env:ONLY='plaza,freeway,tunnel,street,cut,metro,freight,suburbs,horde,transition'
foreach ($api in 'webgpu','webgl') {
  $env:ORIGINAL='../nq-original'
  node test/rebirth.cjs "build/bench-before-$api" $api test test/rebirth-perf.cjs
  $env:ORIGINAL=''
  node test/rebirth.cjs "build/bench-after-$api" $api test test/rebirth-perf.cjs
}
$env:ONLY=''
```

## Asset placement and handoff

No external prop adapter is activated here. The planned plaza vehicle near X −21, Z 12 lies outside the changed collision regions. Check for a duplicate in the old vehicle batch and review the combined vehicle, lighting and shadow in the plaza before accepting the placement. Keep the underpass lane, gate mouths, new shop returns, path around each traction transformer and gate to Nexus clear. Existing props and corner dimensions should be treated as the clearance reference. Do not layer another display over the new in-room sign surfaces. Rolling stock, gas station, main plaza landmarks and the detailed station, hospital and garden interiors remain the reference assets.

Review the combined build independently. The attached local gallery and tests describe the map branch alone. For another renderer or gameplay change, use the same checks against the appropriate baseline and investigate any differences in the player or enemy traces.
