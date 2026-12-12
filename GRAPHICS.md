# Neon Quiver • Street pass V2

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
