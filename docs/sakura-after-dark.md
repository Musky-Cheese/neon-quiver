# Neon Quiver · Sakura After Dark

13 December 2026 · Local branch `sakura-water-overhaul` · Baseline `aa9e36d`

## Play and review

Run `python tools/review.py --port 58947` from the built checkout if the local preview has stopped. On the title screen choose Play. These loopback-only starting points use normal controls and wave timing.

[Lake](http://127.0.0.1:58947/?visit=lake&look=neon) · [Pond](http://127.0.0.1:58947/?visit=pond&look=neon) · [River](http://127.0.0.1:58947/?visit=river&look=noir) · [Manor](http://127.0.0.1:58947/?visit=house&look=neon) · [WebGL2 lake](http://127.0.0.1:58947/?visit=lake&look=neon&gpu=webgl) · [Route map](sakura-walk.svg)

The accompanying local review page contains the comparison slider, full-size stills and three silent 720p recordings. Its clips use continuous WASD movement at 24 captured frames per simulation second. Each has one starting pose and holds the game between waves. The lake walk covers 349.8 m from Sakura to the far pavilion and back. The manor walk covers 41.5 m. The rainy crossing covers 67.9 m. Footage and test captures stay outside the game download.

## What changed

- The old pond used the wet city shader on a flat fan at 20 mm. The river's 24 mm sheet crossed a 16 mm road and 30 mm sidewalks. Both used the same material 18 noise for petals, fish and wet highlights. That branch is gone. The new bridge spans an open channel, and the paving ends at its approaches.
- Three upward-facing meshes now carry depth and eddy attributes. A single opaque, depth-writing TSL material blends wind-driven slopes, Fresnel reflection, depth absorption and a procedurally sampled bed. The pond has small koi and drifting petals, the river carries debris downstream, and the lake has broader waves. The shader uses one generated 256² texture and the existing shared mirror. Layer 8 keeps the surface out of its own reflection. Lake views retain forest and garden reflections farther across the water. There is no extra scene render per basin.
- The water surface is 35 mm above the common ground plane. Shallow gravel, refraction and caustics are optical approximations. Rocks intersect the surface, but their submerged portions are approximated by the bed. The mirror remains anchored to ground level. Its existing reduced resolution and update cadence can cause short-lived shimmer in motion.
- The 4,592 m² lake adds a wooded loop and timber pavilion. The bank, rope and rocks mark the edge of walkable shallows. The deep center blocks players, infected and grapple routes. The same outline feeds the minimap and navigation grid. Both paths connect back to the manor. Longer navigation searches apply near Sakura, and invalid lake spawns fall back to reachable cells.
- The manor now has a timber entry, raised floor, shoji, tatami, an original pine and moon screen, shelving, ceramics, cushions and an irori. The kettle, embers, smoke and steam use local geometry and capped visual effects. Collision, overhead cover and room navigation follow the new plan. Fire is decorative. No new combat hazard was introduced.

## Measurements

Chrome 158.0.8127.108 on the test machine, Radeon RX 7900 GRE, 1280 × 720, High, 100% render scale, Full Neon. Each entry compares the production archive with the branch. The lake is new. A single startup run per build and backend cannot establish a speedup.

| API | Production ready, warm, programs | Sakura ready, warm, programs |
|---|---|---|
| WebGPU | 15.39 s, 9.32 s, 139 | 15.69 s, 9.22 s, 141 |
| WebGL2 | 23.25 s, 17.70 s, 112 | 21.89 s, 15.79 s, 114 |

Requested local file bytes grew from 34,724,941 to 34,771,665 (+46,724, 0.13%). These are summed request sizes before HTTP compression. The local game.js gzip estimate grew 25,799 bytes at level 9. Existing model, Meshopt, WebP and vendor files are unchanged.

| View | CPU mean | CPU p95 | GPU mean | GPU p95 | Frame p95 | Renderer MiB | JS heap MiB |
|---|---:|---:|---:|---:|---:|---:|---:|
| WebGPU Pond | 5.37 → 5.60 | 7.1 → 7.4 | 9.94 → 10.02 | 12.45 → 12.39 | 16.8 → 16.8 | 1041.0 → 1035.8 | 607.1 → 603.6 |
| WebGPU River | 4.97 → 4.64 | 7.3 → 6.2 | 7.95 → 9.03 | 9.90 → 11.40 | 16.8 → 16.8 | 1042.5 → 1037.4 | 599.0 → 600.9 |
| WebGPU Manor | 2.77 → 3.34 | 3.6 → 4.3 | 4.08 → 5.28 | 5.24 → 6.55 | 16.9 → 16.9 | 1042.5 → 1037.4 | 615.0 → 597.8 |
| WebGPU Horde | 8.27 → 8.09 | 11.5 → 10.7 | 10.14 → 10.65 | 12.78 → 13.50 | 16.8 → 16.8 | 1042.7 → 1037.6 | 623.8 → 615.7 |
| WebGPU Lake | 2.93 | 3.9 | 4.03 | 5.37 | 16.8 | 1037.6 | 633.6 |
| WebGL2 Pond | 7.88 → 8.41 | 10.5 → 12.2 | 16.11 → 16.53 | 20.53 → 20.56 | 16.8 → 16.8 | 1015.1 → 1008.9 | 576.8 → 559.7 |
| WebGL2 River | 6.26 → 6.39 | 8.4 → 8.7 | 14.21 → 15.43 | 19.64 → 20.90 | 16.8 → 16.8 | 1016.6 → 1010.4 | 584.2 → 570.6 |
| WebGL2 Manor | 2.96 → 3.55 | 4.0 → 4.6 | 6.54 → 8.92 | 8.86 → 11.65 | 16.9 → 16.8 | 1016.6 → 1010.5 | 584.5 → 575.5 |
| WebGL2 Horde | 11.65 → 11.82 | 15.7 → 16.1 | 19.56 → 21.02 | 24.96 → 26.97 | 16.8 → 16.8 | 1016.8 → 1010.7 | 611.8 → 597.0 |
| WebGL2 Lake | 3.19 | 4.3 | 7.43 | 9.53 | 16.8 | 1010.7 | 597.1 |

All times are milliseconds. Each camera uses 120 warmed animation intervals with a moving view and a separate render-only GPU sample. The horde starts with 36 infected near the pond. CPU includes simulation and render submission. Frame p95 measures browser callback spacing. It does not guarantee a sustained presentation rate. Renderer memory comes from Three.js counters and JS heap is a Chrome estimate. Neither measures total physical VRAM.

WebGPU uses timestamped render passes with `?prof=1` and excludes the first two samples. WebGL2 uses 40 EXT_disjoint_timer_query_webgl2 queries around rendering, without the WebGPU profiler. Compare each backend against itself. The WebGL2 horde averaged 21.02 ms on GPU, above a 16.7 ms budget. The largest measured GPU increase was 2.38 ms inside the manor on WebGL2. A trial with 26 m chunks lowered triangles but increased CPU time. The build retains the original size.

Performance and Ultra were also exercised on both APIs. Ultra reached ready in 16.64 s on WebGPU and 92.30 s on WebGL2 during the visual pass. Slow Ultra startup on WebGL2 remains a limitation. The Ultra pass preceded the final tweaks to stepping-stone collision, spawn reach and fine foreground grass. High has the full matched tests. [Raw measurements](sakura-bench.json) retain the smaller-chunk trial, both wave outcomes and per-view results.

## Verification

- 53 High captures on each backend include all six Looks, clear skies, rain, snow, grazing and steep angles. The comparisons use 18 repeated production camera configurations. Cameras were reconstructed from the brief and locked across builds. A separate test copy omitted the two strings of paper lanterns and garden stone lamps for the dark pond check.
- Independent review flagged oversized rain rings, bright grass blades, reeds through stone caps, an angular bank, a clipped canopy and gaps in distant reflected hills. We reduced and varied rings, grounded the vegetation, cleared the caps, added shore detail, moved the framing pine, sloped the ridges and extended local mirror visibility. The manor pass also corrected invalid gable normals and a blocked floor sample.
- Both APIs passed 18 Sakura assertions. All 7,486 water triangles face upward. Every pair of 242 trail and approach points was connected (58,564 pairs). Neither backend produced a deep-water spawn. Each checked 22 bosses facing the lake, 215 accepted grapple targets, a live reel, bank stop and retreat, and rain-to-snow-to-rain-to-dry transitions. Cryo froze a Metro patch, left distant water wet and thawed. High program counts held at 141 and 114 through the captures, routes and checks.
- The live preview started all four locations and brought infected within 1 m on wave one at each. The Overcharge suite covered all 35 previous routes, eight interface sizes, audio, supplies, movement, abilities, objectives, minimap, refinery paths and Aurora. WebGPU cleared five waves. In the first WebGL2 run the stationary simulation player died during wave five. An unchanged full rerun and a production WebGL2 control each cleared all five. The cause of that single failure was not isolated. No wave or balance adjustments were made to pass it.

## Provenance and reproduction

All new scenery, furnishings, shade patterns and the procedural surface were built locally using project geometry helpers, original code and existing game assets. The four supplied reference images served as visual direction only. No paid generation, external model downloads or new runtime packages. Incremental spend was **$0**.

Technique references included [Three.js WaterMesh](https://threejs.org/docs/pages/WaterMesh.html) for planar sampling and [GPU Gems, chapter 1](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) for combining waves of different scales. The implementation uses the vendored r186 renderer and TSL.

Build with Blender 5.2 Python using `python build.py`. The optional test harness uses the project's existing Chrome and Playwright setup. In PowerShell run the following from the game root with Playwright available.

```powershell
node test/rebirth.cjs ../qa-high webgpu test test/sakura-run.cjs
node test/rebirth.cjs ../qa-gl webgl test test/sakura-run.cjs
$env:PROFILE=1
node test/rebirth.cjs ../perf-high webgpu test test/sakura-perf.cjs
$env:PROFILE=$null
node test/rebirth.cjs ../perf-gl webgl test test/sakura-perf.cjs
$env:FILM=1
node test/rebirth.cjs ../film webgpu test test/sakura-walk.cjs
$env:FILM=$null
node test/rebirth.cjs ../previous webgpu test test/overcharge-suite.cjs
```

For the production comparison set `ORIGINAL` to an unpacked archive of `aa9e36d` and run the performance and `test/sakura-views.cjs` checks. Use `Q=1` or `Q=3` for the other presets.
