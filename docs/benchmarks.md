# Performance and validation

## Petrochem follow-up

The [updated WebGPU run](petrochem-tests.json) measured 59.88 animation callbacks per second in the refinery with a 16.80 ms 95th percentile interval over 120 warmed frames. The run used High at 1280 × 720 in Full Neon. The control room and tank stairs were checked separately with scripted walking routes. The ten day tanks now share batched near and far meshes, replacing the separate fittings in the original profile.

Cold startup took 15.8 seconds in the WebGPU suite. The WebGL2 visual run before the last navigation change took 166.9 seconds to reach ready, including 74.3 seconds in shader warm-up. These timings depend on the browser and machine. The original measurements follow for comparison.

## Test machine and method

AMD Ryzen 7 7800X3D, 31.2 GiB of reported system memory, Radeon RX 7900 GRE. The GPU was identified by ANGLE D3D11 and the host inventory. WebGPU reported AMD RDNA 3. The user’s Ryzen 5 5600X with RTX 3060 and ordinary laptops were not measured.

Chrome 158.0.8127.108, automated headless viewport 1280 × 720, 100% resolution, Full Neon, High, fixed rain and deterministic seed. Playwright served local files. The scripted harness suppresses the normal animation loop. Each sample advances gameplay and calls the real render and HUD functions once per requestAnimationFrame. The camera sweep spans about 0.24 radians. The transition advances east along the market approach over 19.6 m. The horde starts with 36 walkers and runners. Each test uses 20 warm-up renders and 120 timed frames. Frame statistics use nearest-rank percentiles.

FPS measures requestAnimationFrame cadence in a headless browser. It is capped by the callback rate and does not establish physical presentation, an uncapped maximum or a minimum frame rate on other machines. CPU includes simulation, submission and HUD, including time blocked by the browser. WebGPU world timings are means from the renderer timestamp queries. Passes can run at different frequencies. WebGL2 provided no reliable per-pass timestamps. The CSV includes simulation times, other GPU passes when available, memory, per-view warm-up and the renderer’s main statistics. JS heap is an approximate point sample. GPU VRAM and total process memory were not measured.

## Startup and footprint

| Build | To ready, s | Shader warm-up, s | Programs | Requests in bytes | Peak sampled heap, MiB |
|---|---:|---:|---:|---:|---:|
| Original GPU | 14.80 | 2.00* | 71 | 45,733,105 | 461.1 |
| Rebirth GPU | 16.89 | 2.31 | 71 | 59,079,395 | 575.9 |
| Original GL | 159.71 | 65.43 | 81 | 45,733,105 | 616.5 |
| Rebirth GL | 180.90 | 67.89 | 83 | 59,079,395 | 598.8 |

GPU denotes WebGPU and GL denotes WebGL2. *The original GPU warm-up count and duration come from the separate matched stills run. Startup is one local sample per configuration, measured until NQ_READY. It includes game construction and shader work. Byte counts sum local files requested through additional model readiness, before entering gameplay. They omit real network latency, HTTP compression and later sounds. Warm-up is the engine timer around the warm draws, including blocking driver work but excluding any deferred compilation. Concurrent setup activity varied during startup.

## District results

The table shows Rebirth after preparation. Read each pair as WebGPU / WebGL2. See [raw timing summaries](benchmarks.csv) for per-backend results and all original-build comparisons.

| Location | FPS | Frame p95 ms | Frame p99 ms | CPU mean ms | GPU world ms, WebGPU |
|---|---:|---:|---:|---:|---:|
| plaza | 59.88 / 59.88 | 16.80 / 16.80 | 16.80 / 16.80 | 5.76 / 6.90 | 4.29 |
| yard | 59.88 / 59.88 | 16.80 / 16.80 | 16.90 / 16.80 | 4.07 / 5.10 | 2.13 |
| market | 59.88 / 59.87 | 16.80 / 16.80 | 16.80 / 16.80 | 4.93 / 5.12 | 3.92 |
| warrens | 59.88 / 59.88 | 16.80 / 16.80 | 16.90 / 16.80 | 3.77 / 3.99 | 3.94 |
| docks | 59.88 / 59.87 | 16.80 / 16.80 | 16.90 / 16.90 | 3.20 / 3.51 | 2.05 |
| freight | 59.87 / 59.87 | 16.90 / 16.90 | 17.00 / 16.90 | 3.91 / 4.60 | 2.32 |
| metro | 59.88 / 59.87 | 16.80 / 16.80 | 16.80 / 16.80 | 4.17 / 5.65 | 4.20 |
| suburbs | 59.87 / 59.87 | 16.80 / 16.80 | 17.20 / 16.80 | 5.90 / 8.28 | 2.30 |
| refinery | 59.88 / 59.88 | 16.80 / 16.80 | 16.90 / 16.90 | 3.04 / 3.36 | 1.24 |
| garden | 59.88 / 59.87 | 16.80 / 16.80 | 16.80 / 16.80 | 5.95 / 9.31 | 5.44 |
| station | 59.88 / 59.87 | 16.90 / 16.80 | 16.90 / 16.80 | 3.63 / 4.38 | 2.21 |
| nexus | 59.88 / 59.88 | 16.80 / 16.80 | 17.00 / 16.80 | 3.98 / 4.25 | 6.45 |
| horde | 59.88 / 59.87 | 16.80 / 16.80 | 16.80 / 16.80 | 7.18 / 8.93 | 5.05 |
| transition | 59.88 / 59.88 | 16.80 / 16.80 | 16.90 / 16.80 | 4.54 / 4.88 | 3.48 |

## Cold views and optimization

The first WebGL2 sweep exposed a 6,096 ms gap on switching to the refinery. Warm-up now allocates 512 metal and 192 cylinder instances because the ten visible shells can need 310 separate metal fittings. Each frame uploads only the active range. The old metal batch held 64 instances and resizing invalidated compiled passes. The follow-up experiment measured the same 20 preparatory draws, synchronization and three animation callbacks before timing. This separates first-view stalls from sustained frame times.

WebGL2 refinery preparation was 6092 ms just before that allocation change and 80 ms afterward. The 36-actor preparation still cost 2318 ms on WebGL2 and 215 ms on WebGPU. These timings include 20 renders, with any pipeline or resource stalls, and are not single frame times. The original WebGPU run predates the three additional callbacks and does not record separate preparation times.

Ground detail uses 36 m chunks and a 150 m streaming radius plus the bounding sphere, with authored skyline shells retained to 420 or 900 m. The initial Rebirth plaza submitted roughly 1.82 million triangles compared with 1.69 million after tuning. Street models switch among three detail levels with hysteresis. The market shares geometries for stock, counters and shipping units. Existing occlusion, shadow budgets, reflections and adaptive resolution remain. The new floor fields are local to stacked spaces. There is no full portal renderer or network streaming of district files.

Startup on WebGL2 remains a release concern. Lower-power hardware, long sessions, repeated cold starts, everyday network loads and browsers other than Chrome still need testing. The market crossing represents one transition. Original and final results are from single local runs. The final WebGL2 startup overlapped other automated captures. Its wall time includes that contention.
