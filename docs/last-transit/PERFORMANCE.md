# Performance · Sector 7 vehicle pilot

The normal game loads **zero additional files** on this branch. The opt-in adapter adds a second render path for one vehicle. The original van stays resident for the remaining fleet and rollback. Budget for the shared textures before approving broader use. The pilot alone cannot predict crowded battles, low-end phones or a wholesale city replacement.

## Matched city test

| API | Look | Median ms before → after | Δ ms | P95 ms before → after | Calls/frame | Triangles/frame |
|---|---|---:|---:|---:|---:|---:|
| WebGPU | Photorealism | 6.04 → 5.83 | -0.22 | 7.49 → 6.74 | 679.0 → 677.0 | 4188746 → 4088746 |
| WebGPU | Full Neon | 8.01 → 7.69 | -0.32 | 8.51 → 8.27 | 645.2 → 643.4 | 4286658 → 4187640 |
| WebGL2 | Photorealism | 11.31 → 11.04 | -0.27 | 11.63 → 11.22 | 212.0 → 212.0 | 4188739 → 4088739 |
| WebGL2 | Full Neon | 16.22 → 15.98 | -0.24 | 25.69 → 28.80 | 224.5 → 224.5 | 4286985 → 4187464 |

Chrome 159.0.8154.108, Windows, AMD Radeon RX 7900 GRE (RDNA 3), 1280 × 720, High quality, DPR 1, 100% resolution. The test serves the actual game via intercepted localhost requests. One unmodified city instance per backend, fixed seed, no active horde, bow hidden, same pose, materials and post chain. Only the original van at (−21, 12) or its replacement is visible at a time. The camera looks from (−19.41, 7.86) in XZ. Static legacy cab overlays remain in the city.

Each Look alternates A/B/B/A for ten cycles after warm-up. Each block uses three settling frames and eight timed renders. Median and nearest-rank P95 are over 20 block means per condition. The timings include submission and completion using WebGPU queue completion or a one-pixel WebGL2 readback. They are throughput measurements, not a VSync FPS counter. Renderer calls and triangles are averages of the engine's multi-pass counters. These counters include batched subdraws, vary by backend and pass, and do not equal unique geometry. Use the manifest for actual mesh counts. Small median differences overlap normal timing variance. Full Neon on WebGL2 had a worse P95 with the replacement. The machine was shared and the showroom checks also ran during part of the fallback session. The test cannot isolate the cause of that tail latency. Retest on an idle machine before expanding the rollout.

## Memory and delivery

| API | Three resource estimate MiB | Δ MiB | Used JS heap MiB | Textures | Base ready | Add-on load |
|---|---:|---:|---:|---:|---:|---:|
| WebGPU | 1200.89 → 1222.95 | +22.05 | 61.62 → 62.23 | 199 → 203 | 27.99 s | 19.9 ms |
| WebGL2 | 1170.65 → 1192.67 | +22.03 | 68.21 → 69.02 | 195 → 199 | 27.81 s | 20.5 ms |

Samples use Three renderer.info.memory.total after the city settles and after rendering the replacement, plus Chromium Runtime.getHeapUsage following garbage collection. The resource estimate includes render targets, buffers, textures and programs. It does not measure OS process memory or physical VRAM residency. Add-on load includes opening the library, manifest, GLB, decoding images and placing the mesh before first draw. Base ready is one cold test-tab launch per API. Shader caches and background work can change it. No concurrent release build is assumed.

- New response van mesh file **241,912 B** across three levels versus 335,460 B for the existing single-scene van. Near triangles drop from 50,000 to 10,576. Its distance levels are 3,468 and 762.
- Six fresh pages per variant, ABBA order, gave median local fetch and decode **12.1 ms → 25.0 ms**. Asset payload **335,460 B → 891,904 B** including manifest and shared maps. Modules were already imported. The original load stops before the game's carParts classification. These are file sizes and local reads with no simulated network latency. A second request for the same ID returned the memoized result without another transfer. In the actual pilot the old files are retained, so the entire new payload plus module code is additive.
- All 27 three-level meshes **6,883,480 B → 1,728,368 B** from uncompressed geometry containers to shipped GLBs, including final material references. Four shared atlas files add **614,026 B**, bringing the complete object set to **2.23 MiB** before metadata. Sixteen optional independent surfaces add **2.99 MiB** including their height maps. They are not part of the vehicle pilot. The offline showroom includes references, captures, engine and base64 overhead.
- A single asset renders as one indexed primitive per occupied level before extra passes. Very small equipment costs more triangles than procedural originals. Batch repeated IDs per nearby cell and prefer the middle model at ordinary street distance. A complete four-channel mip chain for one 1024² RGBA8 map is roughly 5.33 MiB. Avoid allocating separate copies per object.

## Validation and files

Both city runs checked unchanged boxes, circles, navigation blockers, car spots and walkability data, checked repeat installation, cycled all three van LODs, disposed the preview and restored the original instance. No page errors were reported. The showroom verified 98 mesh scenes, all 16 material samples, seven Look controls, wireframe, categories, a shelter pair and instanced switching through near / mid / far / culled / near on both backends. The Khronos validator reported no errors. Informational diagnostics include the unsupported meshopt extension, external image URIs, generated tangents and unused objects. The shipped decoder and rendered tests cover the compressed streams.

[Raw frame blocks](samples.csv) · [WebGPU run](webgpu.json) · [WebGL2 run](webgl.json) · [Load trials](load.json)

[Daylight before](../../showroom/captures/photo-before.webp) · [Daylight after](../../showroom/captures/photo-after.webp) · [Neon before](../../showroom/captures/neon-before.webp) · [Neon after](../../showroom/captures/neon-after.webp)
