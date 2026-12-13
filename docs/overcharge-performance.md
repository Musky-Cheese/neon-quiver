# Startup and frame pacing

## What changed

On this PC the High WebGL2 run saved 142.57 s from navigation to Play, about 85%. The biggest problem happened **before** the old warm-up timer. The first title render built the plaza, environment, shadows and post pipelines and took 88.64 s. The subsequent 73.52 s warm-up covered only the next set of draws. Across both phases, 264 calls to `getProgramParameter` occupied 153.82 s. A single call took up to 4.65 s. Their times are included in the render spans.

The vendored Three r186 WebGL backend already detects `KHR_parallel_shader_compile`. Its `createRenderPipeline` at line 75522 in `vendor/three.webgpu.js` uses completion polling only for a caller supplying a promise list. The normal draw path calls `_completeCompile` immediately and reads `LINK_STATUS` at line 75702. This serialized the links. The fallback GPU here reports the extension. See [MDN on parallel compilation](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile) and [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).

`src/startup.js` keeps one renderer and runs the real graph with draw submission temporarily disabled. It retains queued pipelines, polls completion, validates surviving programs and restores the renderer methods in finally blocks. Without the extension the same path time-slices the status checks, though one driver call can still block. This fallback was inspected but not tested on extension-less hardware. WebGPU uses r186's asynchronous pipeline builder. The six environment faces and PMREM are regenerated and the scene, shadow, character and bow draws replay with normal submission before Play. GPU completion of the first WebGL command stream is checked with a fence. The WebGL2 title enables sensitivity and audio while the render settings and Play are locked. The High test changed sensitivity from 1 to 1.05 while linking and confirmed Play unlocked after boot.

An earlier experiment issued two batches separated by texture streaming. It reached about 34.4 s on WebGL2 but affected shader bindings. Three deduplicates sampler references using texture identity. Waiting for the surface maps between traversals changed one placeholder array binding into three, shifting WGSL offsets. The final path builds both original material sets before changing those references. A separate dynamic point-light loop experiment changed unrolled lighting code and did not solve startup. It was discarded. No lighting-loop change, Look, exposure, tone or bloom adjustment is part of the optimization.

## Measured wall time

Chrome 158.0.8127.108, Ryzen 7 7800X3D, 31.2 GiB system memory, AMD Radeon RX 7900 GRE. ANGLE D3D11 for `?gpu=webgl`, RDNA 3 WebGPU with `?prof=1`. High, Full Neon, 1280 × 720, 100% scaling. A fresh Chrome instance used local files via Playwright routes and a seeded scenario. No other test renderer ran during the High measurements. Driver caches were not purged. One reported run per build and API, not a distribution of boot times. Production is Aurora `0f2cc8c`.

| Stage, seconds | GL production | GL Overcharge | GPU production | GPU Overcharge |
|---|---:|---:|---:|---:|
| Packed mesh decode | .015 | .016 | .019 | .015 |
| Street asset load and decode | .313 | .341 | .319 | .327 |
| Actor rig load and decode | .193 | .070 | .095 | .056 |
| Cars / props / trees, parallel | .181 / .270 / .280 | .183 / .277 / .293 | .176 / .240 / .266 | .188 / .289 / .299 |
| Walker load, elapsed | .059 | 3.063 | .052 | 3.093 |
| Other breed load, elapsed | 162.792 | 14.076 | 12.043 | 11.215 |
| Attribute create and update calls | .415 | .075 | .053 | .075 |
| Texture update calls | .690 | .262 | 5.692 | .241 |
| City geometry | 1.709 | 1.869 | 1.932 | 1.856 |
| World batch build | 2.457 | 2.931 | 2.448 | 2.818 |
| Navigation | .196 | .191 | .147 | .197 |
| First render with normal submission | 88.644 | 1.004 | 9.323 | .020 |
| Dry traversal, pipeline preparation and cube refresh | — | 17.507 | — | 11.781 |
| warmShaders, dry calls inside preparation | — | 2.749 + 3.618 | — | 4.861 |
| warmShaders with draw submission | 73.523 | .274 | 2.365 | .059 |
| warmMeshyZombies inside real warm-up | 23.977 | .089 | .474 | .040 |
| Separate streamed breed warm-up | .661 | <.001 | 10.883 | <.001 |
| First animation-frame callback | .123 | .029 | .023 | .020 |
| **Navigation to ready** | **168.018** | **25.449** | **17.930** | **18.277** |
| Last breed warm-up finished by | 169.152 | 25.381 | 29.121 | 18.252 |

These spans overlap. The loader times include local fetch, GLTF decoding, rig conversion and waiting for the JS thread. The walkers now start before world batching. The very long production breed interval includes the blocked title and warm-up. An extra probe observed 31 GLTF parses and 51,943,728 bytes of parser input. Upload rows are CPU wall time in instrumented backend methods across all assets up to ready, including driver waits. They cannot isolate DMA or pure model-only GPU time. The first callback is a CPU measurement, not a displayed-pixel timestamp. Production allowed the remaining breeds to warm after the ready flag. Overcharge waits for them. Its expanded `R3.warm.ms` reports 18.805 s on GL and 11.861 s on GPU, including preparation and the first real render. Comparing the short replay alone to production would exaggerate the gain.

The final GL status queries, including nonblocking polls, took 1.13 s in aggregate. The longest was .955 s. The title is interactive between phases. Individual graph-building phases still occupied up to about 5 s on High and 9 s on Ultra. The build uses phase labels, counts of linked programs, cube faces and elapsed GPU wait time. A slow GPU can also delay presentation of those updates. The final High checks took 24.08 s on GL and 18.32 s on GPU.

**Ultra remains a release concern on WebGL2.** The separate Ultra check took 98.27 s, versus 19.36 s on WebGPU. After 28.97 s of GL preparation, a further 62.92 s elapsed in replay and driver completion. A version without the fence returned early and the next driver query blocked. With it the title reported elapsed seconds from 0 through 62 and Play waited. The extension covers shader linking. It cannot guarantee that a driver has finished all first-draw work. No reduction in Ultra quality was used to hide that cost. No production Ultra timing comparison or RTX 3060 and laptop measurements were made.

## Shader proof and coverage

The isolated startup control splices the loading and warm-up functions into production. It retains production art, TSL, light math and bow capacities. For each API the harness records actual `renderer._pipelines.programs.vertex/fragment.keys()` at ready and after traversal. It also records stage code from each pipeline, including transient keys deleted between snapshots. In r186, `programs.vertex.get(nodeBuilderState.vertexShader)` and its fragment counterpart use those exact source strings. The comparator assigns generated uniform and buffer identifiers a consistent one-to-one name within each source, preserves references, declarations, binding numbers, array sizes and math, then compares SHA-256 sets.

* [WebGL2 hashes](overcharge-keys-webgl.json) show all **72 vertex and 54 fragment** sources in both emitted sets, with zero additions and removals.
* [WebGPU hashes](overcharge-keys-webgpu.json) show **88 vertex and 63 fragment** matches, with one extra 8,892-character mirror vertex program for `meshy-yukimi`. It is a batched stone lantern. It has different bindings and a material-mask expression from the batched tree vertex shader. The production mirror could reuse its cached target during warm-up. [Extra pond views](overcharge-keys-pond.json) alone did not cover it. In a separate [forced mirror refresh control](overcharge-keys-refresh.json), production invalidated only the mirror cache immediately before warm-up. **All 89 vertex and 63 fragment** sources then matched, without rewriting shader code.
* Live residency differs. The original and startup-only final snapshots respectively held 212/52 and 62/48 raw GL keys, 183/59 and 78/57 raw GPU keys. On both APIs two normalized vertex and two fragment variants from the original final snapshot were already retired in the trial. The JSON lists the hashes. The emitted-set comparisons above include them. The trial acquired no new raw keys after ready. Shader equality covers source, not all possible bound data or rendered pixels.
* `nqSurface` already gates windows, facade, tile and related material paths using build-time defines such as `facadeOn`. Flattening them would change the shader bodies. Redundant identities came primarily from Three's node-ID-derived instance buffers and GLSL's generated skinned-body blocks. Stable names per builder and slot leave each mesh's data independent. Array length remains in the key. The actual Overcharge build intentionally adds art shader changes for cloth, precipitation, wet surfaces, frost, particles, heat, gauntlets and arrow presentation. It also reserves different bow capacities. Its shader sets are not claimed identical to production.

Unique vertex/fragment **pairs** seen per pass. Rows overlap and are not additive. Ultra uses a separate stress run.

| Pass | Prod GL | Prod GPU | Startup GL / GPU | Overcharge GL / GPU | Ultra GL / GPU |
|---|---:|---:|---:|---:|---:|
| Main world | 48 | 48 | 36 / 36 | 36 / 36 | 43 / 43 |
| Wet mirror | 40 | 40 | 32 / 32 | 32 / 32 | 32 / 32 |
| Environment cube | 34 | 32 | 24 / 24 | 24 / 24 | 24 / 24 |
| Sun shadows | 57 | 29 | 18 / 18 | 18 / 18 | 18 / 18 |
| Spot shadows | 106 | 89 | 18 / 18 | 18 / 18 | 18 / 18 |
| Bow | 9 | 9 | 3 / 3 | 5 / 5 | 5 / 5 |
| Post | 18 | 18 | 18 / 18 | 18 / 18 | 21 / 21 |
| AO prepass | — | — | — | — | 22 / 22 |

The reported 81–83 vs 71 was not a fixed total in this run. The old warm-up counter was a **delta**, 98 vs 86 here. Shadow variants account for most excess GL pairs. Three's memory counter includes resident stages and, on WebGPU, a clustered-light compute program. The final High GL run has 64 vertex and 48 fragment keys. GPU has 81 and 57 plus compute. The [coverage log](overcharge-coverage.json) records 112 and 139 respectively, unchanged through live first-wave input, a 36-actor horde, explosions, a breed lineup, all arrow draws, shots and travel. Performance held 110 and 138. Ultra held 192 and 193. This is coverage of the sampled route and settings. Changing quality can build another graph.

## Frame cost

Each of nine cases pre-rendered 20 frames, synchronized the device, settled the browser and then sampled 120 animation-frame intervals. The fixed simulation advances at 60 Hz. CPU includes simulation and draw submission. Intervals are browser cadence at a 60 Hz cap. GPU measurements are averages by pass from the WebGPU timestamp profiler. They can overlap and should not be added as a precise frame duration. There are no WebGL2 GPU timestamps.

| High case | CPU mean, ms, prod → final | Final CPU p95 / p99 | Final FPS | Final interval p95 / p99, ms |
|---|---:|---:|---:|---:|
| WebGPU combat | 7.29 → 6.93 | 9.4 / 9.7 | 59.9 | 16.8 / 16.8 |
| WebGPU horde | 7.24 → 9.15 | 14.1 / 15.4 | 59.9 | 16.8 / 16.8 |
| WebGL2 combat | 10.53 → 10.14 | 13.7 / 14.7 | 59.9 | 16.8 / 16.8 |
| WebGL2 horde | 10.35 → 11.77 | 15.8 / 18.0 | 59.4 | 16.8 / 16.8 |

The GL horde had one 33.5 ms interval. Production, startup-only and final WebGPU combat world passes measured 4.74, 4.93 and 5.63 ms. The corresponding mirror passes took 2.47, 2.45 and 2.76 ms. The art costs real GPU time. Cadence stayed close to 60 FPS here. There is no evidence for uncapped or weaker-device parity. The combustion case detonates five overlapping blasts. It is not a controlled benchmark of a particular number of simultaneous barrel fires.

Local asset requests totaled 61,716,307 bytes in production and 61,798,193 in the final GL run. These are requested file sizes without network compression. Largest sampled JS heaps were approximately 586 → 613 MiB on GL and 601 → 615 MiB on GPU, including the test probes. Heap sampling is affected by garbage collection. No VRAM estimate. See [all 54 cases](overcharge-frames.csv) and [phase logs, counts and timestamp breakdown](overcharge-bench.json). The GPU timing and gallery were recorded before the final GL-only fence and Ultra preparation change. The same GPU path was exercised again in the final checks.

## Reproduce

From a separate trusted extraction of Aurora and a newly named control directory, run the following at the review root. The game and build do not require Node. These developer tests use Playwright and installed Chrome. Use the same harness from this branch on every checkout. Set ORIGINAL to point at the production or control root, and unset it to test the current folder.

```powershell
python build.py
python test/overcharge-isolate.py ../aurora ../control
$env:KEY_TRACE=1
$env:BOOT_TRACE=1
$env:ONLY='plaza,market,suburbs,refinery,garden,horde,transition,combustion,combat'
$env:ORIGINAL='../aurora'
node test/rebirth.cjs ../prod-gl webgl test test/overcharge-run.cjs
$env:ORIGINAL='../control'
node test/rebirth.cjs ../control-gl webgl test test/overcharge-run.cjs
node test/overcharge-keys.cjs ../prod-gl ../control-gl ../gl.json
$env:ORIGINAL=$null
node test/rebirth.cjs ../final-gl webgl test test/overcharge-run.cjs
$env:Q=3
node test/rebirth.cjs ../ultra-gl webgl test test/overcharge-check.cjs
```

Repeat with `webgpu`, separate output paths and `PROFILE=1` only for GPU timings. Set `REFRESH_MIRROR=1` only for the supplemental production cache control. `POND=1` adds the pond route. Keep `SURVEY` off during timing and key tests. The shim depends on r186 internals. Recheck it when upgrading Three.
