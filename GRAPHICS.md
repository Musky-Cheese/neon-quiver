# Neon Quiver • Lighting and streets

## Lighting review

Open the game with `?look=neon` to preview Full Neon. A preview leaves the saved Look alone. Selecting a Look from the menu still saves it. The other keys are `noir`, `smog`, `amber`, `dawn` and `blackout`.

The city and the camera both contributed to glare. The screen and cap on each terminal were spawning extra lights on top of their designed fixture. Smaller, individually lit details now sit below the automatic light cutoff. The plaza projector has a separate shaded surface and the projection disappears when the fountain loses power. Sakura Gardens uses the lantern and wet stone work from commit 5f1b5ca.

Each Look now sets its own local scattering, streak threshold, streak intensity, warm bloom fringe and highlight whitening. A continuous curve before bloom preserves the ratios between RGB channels and limits extreme peaks. Ultra keeps its existing safety limit on temporal history. The new curve runs once on the composite on every quality level.

### Matched rainy plaza

Measurements use the display RGB values in the game canvas at 1440 × 688 on WebGPU High. A bright pixel has weighted luma above 230 on a 0–255 scale. A near-white pixel has all three channels above 230. These are image comparisons, not measurements of a monitor. The HUD is separate.

| Look | Bright pixels before | Bright pixels after | Median luma before | Median luma after |
|---|---:|---:|---:|---:|
| Full Neon | 5.125% | 0.425% | 103.5 | 55.7 |
| Rain Noir | 0.159% | 0.049% | 59.8 | 53.9 |
| Brutalist Smog | 0.001% | <0.001% | 93.1 | 78.8 |
| Amber Haze | 0.238% | 0.123% | 78.2 | 63.7 |
| Cold Dawn | 0.277% | 0.186% | 111.9 | 89.9 |
| Blackout | 0.041% | 0.028% | 34.0 | 35.5 |

Full Neon's near-white area fell from 2.916% to 0.089%. The capture set includes nine views or weather conditions for each Look. Performance, Ultra and WebGL2 High also ran the plaza and crossing checks. The fixed capture resolution disables adaptive scaling and Ultra supersampling. The WebGL2 fallback has fewer local lights and its plaza is a little darker. Lighting fades and particles can vary between runs.

A separate WebGPU High profile compared 93d4642 with this build at 1280 × 720 on an AMD RDNA 3 adapter in Chrome. With Full Neon, the median across 13 stationary views changed from 5.04 to 4.98 ms per frame. The moving test with eight infected changed from 5.33 to 5.43 ms. These are short, synchronized render batches. Collision boxes, circles and 14 registered ad placements shared the same geometry hash.

### Reproduction

Run the following from the game root with Python, Pillow, NumPy, Node, Playwright and Chrome installed. For a paired comparison, first set the ORIGINAL environment variable to a directory containing a baseline index.html and game.js, capture to test/out/before, then unset ORIGINAL and capture the current build. The metric script accepts a single capture directory or both directories in order.

```
python build.py
node test/looks.cjs test/out/after webgpu 2 full
python test/look_metrics.py test/out/after --csv test/out/lighting.csv
node test/looks.cjs test/out/fallback webgl 2 quick
python test/look_metrics.py test/out/fallback
```

Use quality 1 for Performance or 3 for Ultra. The harness exercises both Look menus, checks the saved preference and active uniforms, and records browser errors. The metrics check sets upper bounds for plaza glare and lower bounds for the median and 95th percentile so a blank or overly dark frame fails. To repeat the performance profile, set the LOOK environment variable to neon and run `node test/compare.cjs capture webgpu 2`.

## Earlier street pass V2

The new work is easiest to see on the walk toward the fountain. The bench shelters pass on either side of the player, the failed canopy catches warm light, and the puddles reflect the transit signs. In the market, the first fabric layout hid the entrance sign. I cut back the cloth and raised its edge after reviewing the player-height captures.

## What changed since V1

| District | New work |
|---|---|
| Sector 7 Plaza | Cantilevered shelters, bent hangers, evacuated shelter boards, two abandoned cases, traction cables, suspended lamps and shutters on sealed storefronts |
| Night Market | Scalloped fabric shades with missing sections, numbered stall fronts, localized warm lighting |
| Flooded Metro | Wet tiled platform material, conduit runs, cracked service boards, banded columns and illuminated platform edges |
| The Warrens | Hanging laundry on existing tenement lines |
| Sakura Gardens | Suspended votive lanterns, tassels and pools of warm light on the garden path |
| Rail Yard | Braced overhead decks, suspended signal clusters and catenary |
| Freight Line | Repeating service crossings and hanging line plates |
| The Docks | Customs scanners suspended from warehouse ties |
| The Suburbs | Transformer boxes, insulators, sagging power lines and crosswalk paint worn by the asphalt pattern |
| The Refinery | Overhead feed pipes, steel supports and venting warnings |

The intervention is strongest in the plaza, metro, market and gardens. The other districts received smaller additions. The low-detail vehicles, uniform building silhouettes and sparse areas beyond the principal sightlines still stand out. These additions are visual scenery and have no new collision surfaces. At grazing angles, a player or grapple can intersect projecting details.

## Rendering

The new lighting bake projects a warm and cool footprint from local fixtures onto a half-metre grid during city setup. Two extra channels in the existing litter texture carry this approximate bounce into the shared TSL shader without another sampler. The sky occlusion map now includes local contact darkening for cars, street objects and shallow structures. This approximation has no visibility rays and can leak through thin walls. Platform tiles have their own joints, water and wear masks. The first-person composite compresses bright highlights before bloom. The city uses the existing spatial geometry and sign batches, including procedurally drawn transit plates with drips and cracked covers. No external assets or runtime dependencies were added.

High renders reflections at 81.25% of each axis (1040 × 585 at 720p), reducing reflection pixels by 34%. This trades some sharpness for headroom. Ultra keeps a full-sized mirror and Performance retains a half-sized one.

## Benchmarks

Headless Chrome 158.0.8127.108, Windows, fixed 1280 × 720, Rain Noir, forced rain. WebGPU reported AMD. The earlier ANGLE test identified an RX 7900 GRE. Results below are median milliseconds per frame. The camera follows a short scripted path with eight walkers for the moving test. Runs were taken at different times on a shared desktop. They do not measure sustained displayed FPS, cold startup or integrated laptop performance.

| Build | Sector 7, fixed | Moving simulation |
|---|---:|---:|
| Original High, WebGPU | 5.73 | 5.65 |
| V1 High, WebGPU | 5.48 | 6.18 |
| V2 Performance, WebGPU | 3.99 | 4.32 |
| V2 High, WebGPU | 4.95 | 5.18 |
| V2 Ultra, WebGPU | 7.25 | 7.75 |
| V2 High, WebGL2 | 5.16 | 5.79 |

The High moving result cleared the 16.7 ms and 10% median regression gates. Across 13 fixed views the median High frame cost was 5.58 ms originally, 5.13 ms in V1 and 4.90 ms in V2. The median GPU world pass alone increased from 1.94 to 2.11 ms. The metro fixed view regressed from 3.38 to 3.78 ms. The plaza averaged 25.34 calls across render passes in all builds, with V2 submitting 1.78 million triangles versus 1.68 million originally. Do not infer an isolated speedup from the short captures. The mirror budget changed and some test runs overlapped other tasks.

The harness advances 12 simulation steps, warms up with 16 renders, then times five batches of 12 renders at a fixed pose. The moving test uses ten batches after a warm-up batch. It waits for queue completion on WebGPU and gl.finish on WebGL2. GPU world timings come from WebGPU timestamps. Capture mode disables auto resolution and supersampling. Preset and compatibility spot checks used three plaza views. The full WebGPU High sweep includes all districts. WebGL2 cold startup again took over a minute in the test browser. No console or page errors were recorded in the completed tests.

## Verification and media

The original and V2 produced byte-identical pre-render snapshots on both backends. The comparison covered 1,040 boxes, 322 circles, all ad transforms, the navigation mask and 18,523 reachable cells. All 14 in-world ad signs were registered. The old runtime hash includes mutable spatial query counters. A second check excluding only the _wq field produced identical original and V2 geometry hashes after startup. No external ad campaigns were sent or changed. Manual control coverage and long horde runs remain unverified.

The first 12 seconds of the montage compare V1 with V2 using synchronized 24 fps simulation paths through the plaza, market and metro. The rest compares the original to V2 in 13 fixed views. These are real canvas captures with the separate HTML HUD excluded, encoded without sound. Animation and particle states can vary. Review.html lets you switch the left side between V1 and the original. The CSV compares the original with V2. Raw timings are in each capture folder.

For local play, serve the game folder with python -m http.server 8000 and open http://localhost:8000. Rebuild with python build.py. With Node, Chrome and Playwright installed, run node test/compare.cjs capture webgpu 2 in the repository root. Set MOTION=1 for the three moving paths or QUICK=1 for the shorter stills test. Use webgl for the fallback. Set ORIGINAL to a folder with an older index.html and game.js to reproduce the earlier builds against the unchanged assets. Capture and packaging used Playwright, Pillow and FFmpeg. Prettier formatted the new code.
