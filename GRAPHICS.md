# Neon Quiver graphics review

The largest change is underfoot in Sector 7. On the north-facing approach you can now see wet and dry sections of paving, amber guide lights, and a train with separate carriages above the fountain. The cold blue first pass flattened the lower storefronts. Reducing the near-ground haze and adding warm light around the fountain kept the shop names and the central silhouette legible. The second review also exposed seams at offset tile boundaries, so the shader now measures screen-space derivatives before shifting courses.

## What changed

- **Plaza and buildings.** Staggered paving uses separate masks for pooling, roughness, aggregate, enamel wear and tile joints. New maintenance galleries, rails, service runs, vents and underlighting follow plot geometry. Carriages, door panels, roof boxes and a braced girder replace two per-car primitives. The stalled train joins the existing spatial prop batches. The fountain gained projector fins, ground markers, grates, steam and scattered printed scraps. Decorative geometry has no new collision volumes.
- **Lighting and weather.** Distorted reflection taps follow the wet surface. Local spill approximates bounce from the plaza fixtures. A shallow height-dependent haze supplements the existing per-light scattering. Shorter, dimmer rain leaves more of the view clear. A split tone ahead of the ACES curve separates warm light from cool surfaces.
- **Districts.** The camera blends back toward the selected Look at district edges. Sector 7 uses cool cyan, the yard sodium, the market warm red, the Warrens violet, the suburbs grey green, the gardens rose, the docks steel blue, freight dusty amber, the metro green and the refinery orange. Outside the hub, changes are mainly atmospheric and material-based. Those districts retain their existing architecture.
- **Characters.** Added object-space surface variation, wet roughness and camera-side fill to help show the infected, plus a delayed shoulder motion in the breathing layer. The first-person model gained a woven surface and restrained idle wrist motion. Existing rigs, actions and timing remain in use.
- **Performance.** A new Performance choice in both menus caps automatic rendering at about 0.92 million pixels before adaptive scaling. Its world pass drops MSAA while retaining the 4× first-person pass. It uses a 1024 sun shadow, one 512 lamp shadow and half-linear-resolution reflections refreshed every fourth frame or on invalidation. High stays the default. Ultra retains temporal AA on WebGPU and GTAO. Performance trades fine-edge stability and reflection freshness for lower cost.

## Audit and scope

The repository already ships Three.js 0.186.1, a shared TSL material graph, batched world chunks, clustered WebGPU neon lights, baked occlusion, district environment captures, planar reflections, adaptive resolution, animated GLBs, PBR texture arrays and separate world and first-person compositing. The work extends these systems. The source review covered the rendering and build paths, district and model generation, shader code, asset inventory, settings, ad integration and tests. It was not a line-by-line review of every vendored file or a manual inspection of every GLB. No new runtime dependency or third-party art was added. Existing credits and licenses remain in the repository.

The approach follows the [Three.js TSL reference](https://threejs.org/docs/pages/TSL.html) and [WebGPURenderer documentation](https://threejs.org/docs/pages/WebGPURenderer.html). The new shader nodes share the existing samplers. A full froxel fog volume, additional screen-space reflection pass and new GPU-only visibility path would require separate compatibility and memory budgets.

## Measurements

Chrome 158.0.8127.108 on Windows, headless, fixed 1280 × 720, forced rain, Rain Noir. WebGPU reported AMD. WebGL2 identified an RX 7900 GRE via ANGLE D3D11. This machine does not establish performance on an RTX 3060 or integrated laptop. The capture override bypasses dynamic resolution and Ultra supersampling. The measurements describe throughput in the harness, not displayed FPS.

| Build and backend | Plaza render ms | Moving with eight infected ms |
|---|---:|---:|
| Original High WebGPU | 5.73 | 5.65 |
| Performance WebGPU | 4.49 | 5.05 |
| High WebGPU | 5.48 | 6.18 |
| Ultra WebGPU | 8.91 | 8.84 |
| High WebGL2 | 6.29 | 10.14 |

Each static result is the median of five GPU-synchronized batches of 12 renders after 16 warm-up renders. The moving test advances the simulation at 1/60 s per step along a scripted plaza path. It discards one warm-up batch then measures ten batches of 12 frames. WebGPU uses queue completion and WebGL2 uses gl.finish. The WebGL2 test overlapped a software smoke test near the end. Treat differences between short runs as indicative.

- Across 13 paired views the median High frame cost was 5.58 ms before and 5.13 ms after. The median timestamped GPU world pass increased from 1.94 to 2.01 ms. The plaza world pass increased from 2.18 to 2.24 ms. These are pass times, excluding reflections and post. The plaza averaged 25.34 render calls in both builds. Submitted triangles across passes rose from 1.68 to 1.76 million.
- The moving median rose 9.4%, close to the 10% regression limit. All tested medians were under the 16.7 ms target. This short run does not cover large hordes or long-session stutter. The slower moving result matters more than the small static gain.
- All 13 camera specifications and output sizes matched. Rain settings and simulation seeds were fixed. Particles and animation may differ. Each district was visually reviewed. The brightest 250–255 luma band occupied less than 0.003% of every final High image. The floor no longer reproduces a continuous mirror image of the fountain. The elevated track reads as a truss and the sponsor signage remains visible.
- No captured page or console errors in the completed runs. Hardware WebGL2 exceeded the initial 120-second startup timeout. A longer run without the GPU profiler completed. SwiftShader also drew the plaza at 640 × 360 with driver performance warnings. Cold shader startup needs attention.
- Separate pre-render probes of both builds on both backends matched byte for byte across 1,040 collision boxes, 322 circles, the full navigation mask, 18,523 reachable cells and sponsor transforms. All 14 in-world placements were registered. Runtime hashes in the raw logs include post-initialization state and differ across backends. The two WebGPU High runtime hashes match. No live sponsor upload, ad billing, complete campaign, manual control pass or cross-browser certification was performed.

## Reproduction and follow-up

The local branch is graphics-overhaul based on ead3141. Run python build.py and serve the folder with python -m http.server 8000. For captures, install Playwright for Node and Chrome. From the repository root run node test/compare.cjs capture webgpu 2. Results go in a sibling folder named capture. Use webgl for the fallback and 1, 2 or 3 for Performance, High or Ultra. QUICK=1 selects the first three views. ORIGINAL can point to a directory with the original index.html and game.js for this comparison because the assets did not change.

The paired stills and montage are direct canvas captures without the separate HTML HUD. The video uses 13 wipes at 24 fps, with no audio. Playwright, Pillow, FFmpeg and Prettier were development or presentation tools only.

Next priorities are cold WebGL2 shader compilation, longer frame-time traces on integrated graphics, and district-specific street assets beyond Sector 7. The yard and suburbs still have large empty stretches. The distant skyline remains repetitive and the first-person highlights can still look plastic. Further work on bespoke vehicle damage, storefront interiors, material scans and character art would be needed to approach the commercial references.
