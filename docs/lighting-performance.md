# Neon Quiver · Combat performance

**1920 × 1080 High · AMD Radeon RX 7900 GRE · WebGPU · Chrome 159.0.8154.107**

Local comparison against the optimized commit `16828ec`. Each arrow reads from the original build to the finished game. Both builds ran on the same Windows PC. The final renderer is commit 515a9a5.

## Findings

- Across 14 short combat runs the updated game averaged **59.88–59.89 FPS**. The slowest 1% low was 51.37 FPS. 0 of the 4,200 measured intervals exceeded 25 ms. The longest was 20.7 ms.
- Full Neon at the pond improved from 17.12 to 59.29 FPS for the slowest 1%. Peak frame time dropped from 131.0 to 16.9 ms. Rain Noir dropped from 120.2 to 17.1 ms.
- The largest change in interleaved mean CPU plus GPU cost was **+8.9%** in Rain Noir at the pond. The limit is +15%. The largest change in separate continuous cost runs was +10.8%.
- In Blackout hall, four intervals around frames 195–200 reached 18.4–20.7 ms with 3.6–4.6 ms of measured CPU work. The shader program count stayed constant. These samples cannot isolate a GPU or presentation stall. The presentation limit was approximately 59.9 Hz. These results support the 60 FPS target for the sampled fights. They do not establish sustained performance over a full session, on lower-end GPUs, on WebGL2 or on Ultra.

## Presentation pacing

Pond starts with 36 infected. Hall starts with 12. One quarter are runners, with walkers filling the other places. Both scenes use the same seeded spawns, bow, camera motion, forced rain inputs and alternating arrow types fired every 24 frames. Simulation advances by 1/60 second per frame. The harness resets player health and disables wave progression. Live auto-exposure runs on the updated renderer.

Each row has 100 warm frames, a scene reset and 300 measured requestAnimationFrame intervals. FPS is 1000 divided by mean interval in ms. The 1% low uses the mean of the three longest intervals. P99 uses the nearest rank. Counts include every interval over 25 ms, without dropping outliers.

| Look · fight | Avg FPS | 1% low FPS | P99 ms | Worst ms | >25 ms |
|---|---:|---:|---:|---:|---:|
| Photorealism · pond | 59.89 → 59.88 | 59.17 → 59.17 | 16.8 → 16.8 | 16.9 → 16.9 | 0 → 0 |
| Photorealism · hall | 59.89 → 59.89 | 59.41 → 59.29 | 16.8 → 16.8 | 16.9 → 16.9 | 0 → 0 |
| Full Neon · pond | 58.52 → 59.89 | 17.12 → 59.29 | 17.1 → 16.8 | 131.0 → 16.9 | 2 → 0 |
| Full Neon · hall | 59.88 → 59.89 | 59.52 → 59.17 | 16.8 → 16.8 | 16.8 → 16.9 | 0 → 0 |
| Rain Noir · pond | 58.72 → 59.89 | 18.88 → 59.17 | 16.9 → 16.8 | 120.2 → 17.1 | 1 → 0 |
| Rain Noir · hall | 59.89 → 59.89 | 58.25 → 59.41 | 17.1 → 16.8 | 17.2 → 16.9 | 0 → 0 |
| Blackout · pond | 59.89 → 59.89 | 58.25 → 56.50 | 16.8 → 16.9 | 17.7 → 19.3 | 0 → 0 |
| Blackout · hall | 59.89 → 59.89 | 55.25 → 51.37 | 16.9 → 18.4 | 19.3 → 20.7 | 0 → 0 |
| Cold Dawn · pond | 59.89 → 59.89 | 59.41 → 58.48 | 16.8 → 16.9 | 16.9 → 17.5 | 0 → 0 |
| Cold Dawn · hall | 59.88 → 59.89 | 59.52 → 59.29 | 16.8 → 16.8 | 16.8 → 16.9 | 0 → 0 |
| Amber Haze · pond | 59.89 → 59.89 | 54.74 → 59.17 | 16.9 → 16.8 | 19.0 → 16.9 | 0 → 0 |
| Amber Haze · hall | 59.89 → 59.89 | 59.52 → 59.41 | 16.8 → 16.8 | 16.8 → 16.9 | 0 → 0 |
| Brutalist Smog · pond | 59.89 → 59.89 | 59.41 → 59.41 | 16.8 → 16.8 | 16.9 → 16.9 | 0 → 0 |
| Brutalist Smog · hall | 59.89 → 59.88 | 58.59 → 59.41 | 16.9 → 16.8 | 17.4 → 16.9 | 0 → 0 |

## GPU work and scene complexity

Independent 120-frame recordings follow 100 warm frames per fight with the same controls. The renderer waits for submitted work and resolves timestamp queries every frame. CPU covers simulation and submission. GPU sums labeled render passes and excludes idle time, browser presentation and work outside those passes. CPU and GPU can overlap during play. Their sum is the conservative project budget measure. The serialized profiler cadence is unsuitable for reporting playable FPS. Draws and triangles are renderer counters across all submitted passes.

| Look · fight | CPU ms | GPU ms | GPU P99 ms | Draws | Triangles M | Total Δ |
|---|---:|---:|---:|---:|---:|---:|
| Photorealism · pond | 5.23 → 5.48 | 10.37 → 11.01 | 13.24 → 13.50 | 1043 → 1039 | 5.842 → 4.990 | +5.7% |
| Photorealism · hall | 3.59 → 3.03 | 7.64 → 7.67 | 8.98 → 9.04 | 325 → 275 | 2.314 → 1.932 | -4.7% |
| Full Neon · pond | 6.68 → 6.34 | 10.34 → 11.25 | 14.55 → 14.42 | 1039 → 1036 | 5.779 → 4.927 | +3.3% |
| Full Neon · hall | 4.00 → 3.57 | 8.08 → 8.45 | 9.57 → 9.57 | 311 → 258 | 2.377 → 1.985 | -0.6% |
| Rain Noir · pond | 5.98 → 6.30 | 10.12 → 11.37 | 12.91 → 14.35 | 1038 → 1035 | 5.771 → 4.918 | +9.8% |
| Rain Noir · hall | 3.90 → 3.41 | 7.82 → 8.23 | 9.31 → 9.24 | 310 → 257 | 2.369 → 1.979 | -0.6% |
| Blackout · pond | 5.92 → 6.56 | 10.05 → 11.14 | 12.71 → 13.89 | 1051 → 1048 | 5.841 → 4.988 | +10.8% |
| Blackout · hall | 3.92 → 3.49 | 7.82 → 8.09 | 9.18 → 9.37 | 332 → 280 | 2.462 → 2.073 | -1.5% |
| Cold Dawn · pond | 5.94 → 6.16 | 10.38 → 11.21 | 13.04 → 13.70 | 1072 → 1069 | 5.900 → 5.047 | +6.4% |
| Cold Dawn · hall | 3.92 → 3.46 | 7.87 → 8.11 | 9.11 → 9.24 | 358 → 306 | 2.567 → 2.178 | -1.9% |
| Amber Haze · pond | 5.92 → 6.14 | 10.39 → 11.09 | 14.29 → 13.57 | 1075 → 1071 | 5.941 → 5.088 | +5.6% |
| Amber Haze · hall | 3.96 → 3.44 | 7.83 → 8.27 | 9.18 → 9.31 | 364 → 312 | 2.603 → 2.214 | -0.7% |
| Brutalist Smog · pond | 5.93 → 6.20 | 10.17 → 11.27 | 12.85 → 14.22 | 1038 → 1034 | 5.770 → 4.917 | +8.5% |
| Brutalist Smog · hall | 4.55 → 3.42 | 7.84 → 8.09 | 9.24 → 9.04 | 310 → 257 | 2.368 → 1.979 | -7.1% |

## Interleaved budget test

The two game builds alternate inside one Chrome instance with the first page rotated each round. Each row uses four rounds with 12 warm and 30 timed frames per turn, plus a separate cache-settling turn. This samples the opening volleys. The longer continuous runs above include later hits. The table uses mean CPU plus mean GPU per build. The complete per-pass breakdown and per-round timings are in `final-ab.json`.

| Look · fight | CPU + GPU ms | Change | +15% gate |
|---|---:|---:|---|
| Photorealism · pond | 16.07 → 16.77 | +4.4% | Pass |
| Photorealism · hall | 11.60 → 10.83 | -6.6% | Pass |
| Full Neon · pond | 18.25 → 19.07 | +4.5% | Pass |
| Full Neon · hall | 13.46 → 13.02 | -3.3% | Pass |
| Rain Noir · pond | 18.07 → 19.68 | +8.9% | Pass |
| Rain Noir · hall | 12.82 → 12.44 | -3.0% | Pass |
| Blackout · pond | 17.71 → 18.43 | +4.1% | Pass |
| Blackout · hall | 12.84 → 12.55 | -2.3% | Pass |
| Cold Dawn · pond | 18.31 → 19.79 | +8.1% | Pass |
| Cold Dawn · hall | 13.05 → 12.52 | -4.1% | Pass |
| Amber Haze · pond | 17.65 → 18.87 | +6.9% | Pass |
| Amber Haze · hall | 13.45 → 14.14 | +5.1% | Pass |
| Brutalist Smog · pond | 18.63 → 19.52 | +4.8% | Pass |
| Brutalist Smog · hall | 13.00 → 12.78 | -1.7% | Pass |

## Diagnosis and trade-offs

The earlier Full Neon trace placed two roughly 63 ms render-graph builds in the same pond frame. A second trace linked the late instanced draw to the detachable jaw. Cubemap capture had hidden the zero-area warm-up instance. Restoring the original per-batch visibility lets the existing warm-up cover that draw. Rain Noir showed the same pattern. A short repeat cannot rule out unrelated future shader stalls.

High retained full display resolution and 62.5% planar reflection dimensions for the measurements above. Reflections are now back at 81.25%, as measured below. Skipping the mirror inside the enclosed manor saves a pass. Coarser far street geometry and distant vehicle culling reduce pond triangles. The garden dressing has 47,586 triangles. All streamed detail together is capped at 60,000 triangles and eight draws. Local probes are static and cannot reflect new movement. Sun shafts run at half resolution on WebGPU High and Ultra. WebGL2 and Performance use the analytical scattering path.

The diffuse bake and seven reflection atlases total 1.99 MiB on disk. Per-Look reflection downloads are 128–201 kB. Cached uncompressed atlases can use up to 21 MiB of GPU memory after visiting all Looks. The original charts stay specific to daylight. Other Looks keep their own light sources and share the new geometry, surface controls and reflections.

## High reflections restored to 81.25%

Measured on the same PC at 1080p High, comparing commit e695aaf (62.5%) with the same build at 81.25%. The interleaved test used six rounds of 30 timed frames per build in each Look's pond fight.

| Look · pond | CPU + GPU ms | Change |
|---|---:|---:|
| Photorealism | 15.60 → 15.91 | +1.9% |
| Full Neon | 16.97 → 17.48 | +3.0% |
| Rain Noir | 16.77 → 17.45 | +4.0% |
| Blackout | 16.72 → 17.35 | +3.8% |
| Cold Dawn | 16.84 → 17.39 | +3.3% |
| Amber Haze | 16.90 → 17.31 | +2.4% |
| Brutalist Smog | 16.74 → 17.29 | +3.3% |

Each mirror refresh costs about 1 ms more GPU time (roughly 3.3 → 4.3 ms). Averaged over all frames that is 0.3 to 0.5 ms. Every 300-frame pacing run still averaged 59.9 FPS. In Full Neon, 3 of 9 runs at 81.25% had one 26 ms frame near the end of the run, against 0 of 9 at 62.5%. CPU work and shader counts were normal on those frames. The cause was not isolated.

## Scope and reproduction

Playwright loads the local files through a loopback route with a fresh Chrome context. Measurements exclude startup, first shader preparation and Look switching. The two measured combat launches reached ready in 15.0 and 14.0 seconds for the original, and 15.4 and 14.6 seconds for the updated game. These include local browser setup after navigation. They are individual observations, sensitive to cache and concurrent system load.

The capture harness fixes pixel ratio and time step, so normal dynamic resolution or gameplay adjustments under load can differ. Still frames hold the adaptive meter at unity and preserve the indoor multiplier. They are matched by camera, scene, quality and inputs. Animated steam, rain, petals and light fades can vary. The comparison includes no image enhancement. Tests and local commands are in PHOTOREALISM.md.

## Rendering and gameplay checks

Both renderers completed the 1080p High camera set, all seven Look changes and a High → Performance → Ultra → High test. Each quality step also changed the Look. The final WebGL2 retest returned zero GL errors at all three steps. A first WebGL2 switch can be slow. About 165 seconds separated the Rain Noir Performance image and Full Neon Ultra image on this machine, including shader preparation, texture waiting and 16 settling renders. Returning to Photorealism High took about four seconds in that session. These timings describe the automated test, not a separate measurement of the menu.

The 960 × 540 shaft target returned a finite nonzero signal inside the hall. WebGPU daylight exposure rose from 0.690 just outside to 1.389 inside the hall. After turning back toward the bright pond it recovered to 0.587. The corresponding WebGL2 values were 0.686, 1.389 and 0.588. The meter excludes the bow. All 110 inspected floor triangles retained valid baked UVs.

Each Look had a separate drawn-bow check with three nearby infected and a live arrow release on both renderers. The WebGL2 close-up test preceded the texture binding correction. Updated WebGL2 stills include both bow and combat views. Navigation, ponds, spawns, grappling, weather, freezing and thawing passed the existing Sakura checks. The map matched the baseline for 4,225 box and 540 circle colliders, navigation, ponds and pickups after excluding temporary query stamps.

Intermediate continuous cost samples covered Photorealism, Full Neon and Rain Noir in both fights. The largest change was +9.1% while developing the dressing and +8.8% while developing reflections. Those checkpoints predate the final grass revision and indoor mirror adjustment. The interleaved test above covers the combined final renderer.
