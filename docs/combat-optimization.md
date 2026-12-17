# Combat rendering across the seven Looks

The [final overhaul results](lighting-performance.md) cover both fights and all seven Looks against `16828ec`. The earlier results below document the starting point.

High renders planar reflections at 81.25% of each main view dimension. Commit 16828ec lowered this to 62.5%, which softened reflected detail, and it has since been restored. The measurements below were taken at 62.5%. See [the cost of restoring it](lighting-performance.md#high-reflections-restored-to-8125). Main view resolution is unchanged. Performance and Ultra retain 50% and 100% reflections respectively.

Performance and High simplify distant shrubs, lanterns and trees around 39, 48 and 78 metres respectively. A 7 metre margin on each side avoids repeated swaps near the threshold. Streaming checks movement every 12 metres and reacts to quality changes. Ultra and the lighting export retain the original geometry. Skyline batches cover 168 metres and render after nearby opaque objects.

The build includes precomputed index buffers. To regenerate them after a model change, install meshoptimizer 1.0.1 for Node, run `node tools/scenery-lod.cjs` then `python build.py`. A missing hash uses full detail.

## Measurements

Chrome 159, AMD RDNA 3, WebGPU, High, 1920 × 1080. Full Neon pond profiling used 36 infected and 120 measured frames after 100 warmup frames. The profiler waits for GPU completion and is separate from the frame pacing test.

| Mean | Phase 2 | Optimized |
| --- | ---: | ---: |
| Draw calls per frame | 1,242 | 1,146 |
| Triangles per frame | 7.31 M | 6.02 M |
| World GPU time | 9.12 ms | 8.26 ms |
| GPU time per reflection refresh | 5.17 ms | 3.66 ms |

The optimized combat test averaged 59.9 FPS in 13 of 14 cases. Full Neon at the pond averaged 58.7 FPS with a 78.1 ms worst frame. The unmodified Phase 2 retest averaged 58.5 FPS there and 59.9 FPS for the five other cases tested across Full Neon, Photorealism and Rain Noir. Both builds hit a hitch in Full Neon. A single 300-frame run per scene near the display limit cannot establish an FPS improvement. The earlier slower Phase 2 session is unsuitable for estimating speedup.

## Reproduction

Run from the repository root with the browser test dependencies available in PowerShell.

~~~powershell
$env:H=1080
$env:Q=2
$env:LOOK='photo'
$env:BENCH_LOOKS='photo,neon,noir,blackout,dawn,amber,smog'
$env:RUNS=1
$env:FRAMES=300
node test/rebirth.cjs build/combat webgpu test test/photoreal-check.cjs
node test/rebirth.cjs build/views webgpu test test/scenery.cjs
$env:LOOK='neon'
$env:PROFILE=1
node test/rebirth.cjs build/profile webgpu test test/pond-profile.cjs
~~~
