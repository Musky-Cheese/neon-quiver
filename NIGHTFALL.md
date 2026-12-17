# Nightfall rendering and gameplay notes

Press **F** during a run to switch the flashlight on or off. The beam reuses a spotlight in the existing pool. Its cast shadow is updated every frame. Daylight in Photorealism keeps one shadow-capable slot available. The camera beam, weather, emergency lights and signage share the same game clock. Power cuts stay local and do not disable objectives.

## Characters

The ten bundled scans retain the existing locomotion system. Each has calibrated neck-space eye and mouth positions. At load, the face sculpt displaces cheek and brow vertices and transfers lower-face weights to the existing jaw. A 50 Hz envelope from each decoded vocal take drives the mouth, with breathing and strike cues available while audio is muted. Appearance varies with the spawn seed. The crawler remains the injured walker or runner that fell.

### Close-range revision

The second pass keeps the mouth and teeth painted on each model and moves them with the weighted jaw. On the textured rigs, eyelids, pupil tracking and corneal highlights are shaded on the animated surface. Recessed eyes no longer need extra spheres. A signed vertex mask moves the existing hair, hood edges and loose hems. Under the flashlight a short highlight roll-off keeps faces visible at close range.

The loader refines long edges around the brow, cheeks and jaw once per character template. A separate set of near indices shares the expanded attribute buffers with the regular and distant meshes. High and Ultra select the refined geometry around 3.55 and 5.3 metres respectively, scaled with the character and with a margin to prevent repeated flips. Performance keeps the original near triangle count. Across all ten templates the close, regular and distant triangle counts are 200,947, 154,747 and 58,821.

The 1024 × 1024 WebP packs use red for local cavity shading, green for roughness and blue for wound coverage. The normal and base colour textures are the scans' original maps. The material adds fine relief, wet streaks, fabric weave and a grazing wrap approximation. The baker samples visibility across 40 directions on the bind mesh, shares occlusion across UV seams and extracts small creases and existing lesions from each source texture. The skin and fabric masks are estimates. No extra image downloads are required beyond the ten packed maps. To regenerate, use Node with the project's meshoptimizer package, and Python with NumPy and Pillow. Run from the game root.

```sh
node tools/dermis.mjs
python tools/dermis.py
node tools/infected-lod.cjs
python build.py
```

The offline baker can also export diagnostic bind poses with `--inspect`. Recalibrate landmarks after replacing a scan. Distant meshes share all vertex data and use meshopt-compressed secondary index buffers. All ten full meshes total 154,747 triangles. Their distant variants total 58,821. The model and surface files have separate cache keys.

## Combat and scenery

The bolt marks the entry side of the existing hit capsule. The last three entry wounds follow the animated bones. Fallen bodies retain gameplay momentum and collision, augmented with bounded knee and elbow springs and terrain and wall tests. These constraints approximate ragdolls. They do not simulate every limb as an independent rigid body. Marks use bounded instanced batches, with faster fading in rain. The new evacuation dressing adds no colliders. Ground fog and beam scatter use depth and weather terms, with shadow-map volume sampling on WebGPU High and Ultra. This keeps the WebGL2 fallback usable.

## Reproducing the checks

The browser tests use the existing local Playwright driver and Chrome. Set H to 1080, Q to 2 and LOOK to neon for comparisons. Each invocation writes to a separate directory. Replace webgpu with webgl to force WebGL2. Set LOOK to photo for the mode matrix and cinema checks. The driver reports which backend actually ran.

```sh
node test/rebirth.cjs build/portraits webgpu test test/portrait.cjs
node test/rebirth.cjs build/transitions webgpu test test/face-distance.cjs
node test/rebirth.cjs build/details webgpu test test/nightfall.cjs
node test/rebirth.cjs build/views webgpu test test/nightfall-views.cjs
node test/rebirth.cjs build/modes webgpu test test/nightfall-modes.cjs
node test/rebirth.cjs build/hunt webgpu test test/hunt.cjs
node test/infected.cjs build/contacts webgpu 2 check
node test/rebirth.cjs build/play webgpu test test/overcharge-suite.cjs
node test/rebirth.cjs build/cinema webgpu test test/cinema-check.cjs
```

The portrait test takes front and angled views of all ten models. Full Neon switches the flashlight on for the angled view. Set LOOK to photo for daylight. Seeded captures wait until the lightmap is ready so simultaneous texture loads cannot reuse a deterministic UUID. Set BENCH to 1 with LOOK set to neon for the four combat loads. The transition test uses High and records mesh choice, eye tracking and jaw motion.

Set KEY_TRACE to 1 for `test/overcharge-check.cjs`. For the production clip use H=720 and LOOK=noir with `test/nightfall-film.cjs`. The engine advances at 72 simulation steps per second. The capture writes 24 JPEGs per second and a stereo 48 kHz signed 16-bit little-endian PCM mix on the same clock. The clip uses staged spawns, scripted input, game ambience and effects, with music off.

For baseline comparisons use ORIGINAL pointing at an extracted tree of 11d0bdc. Set LAMP to 1 for flashlight-on timing on the updated game. Set PROFILE to 1 in a separate WebGPU run to collect per-pass timestamps. Do not interpret frame rate in the serialized profiling run as normal gameplay frame rate.

## Close-range revision measurements

Compared 394080e with 59e9096 on Windows in Chrome 159 using a Radeon RX 7900 GRE. The script used WebGPU High at 1920 × 1080, Full Neon, flashlight off and the Sakura Gardens combat scene. The same camera and spawns ran for 100 warm-up frames followed by 300 measured frames per starting population. The 1% low uses the mean duration of the slowest three frames. The GPU column comes from a separate 120-frame timestamp pass.

| Enemies | Previous FPS | New FPS | Previous 1% low | New 1% low | New p95 ms | New CPU ms | New GPU ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 59.89 | 59.88 | 59.29 | 59.17 | 16.80 | 6.77 | 12.58 |
| 25 | 59.89 | 59.89 | 59.41 | 59.17 | 16.80 | 6.35 | 12.41 |
| 36 | 59.89 | 59.89 | 59.41 | 59.17 | 16.80 | 6.88 | 12.60 |
| 48 | 59.90 | 59.89 | 59.52 | 59.52 | 16.80 | 7.35 | 12.84 |

The paired runs requested 39.08 and 38.34 MB locally through startup and model loading. Readiness took 16.15 and 16.20 seconds. A separate 48-enemy run during concurrent WebGL2 checks averaged 59.90 FPS with a 55.05 FPS low. First-time changes from Photorealism to other Looks on WebGL2 can still be slow, especially on Ultra. The full compatibility check covers all seven Looks and three settings on each backend. Combat timings above cover only this PC and scene.

## Original Nightfall measurements at 394080e

Chrome 159 on Windows, Radeon RX 7900 GRE, WebGPU, 1920 × 1080, Full Neon in Sakura Gardens, flashlight off. Each group had 100 warm-up frames followed by 300 measured frames. Arrows cycled through Blast, Piercer, Cryo and Splitter every 24 frames. Lows use the mean duration of the slowest 1% of frames. GPU timings came from separate 120-frame timestamp runs.

| Starting enemies | Before FPS | After FPS | Before 1% low | After 1% low | After CPU ms | After GPU ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 59.89 | 59.88 | 59.29 | 59.29 | 6.09 | 12.72 |
| 25 | 59.89 | 59.89 | 59.06 | 59.29 | 6.46 | 12.38 |
| 36 | 59.89 | 59.89 | 59.17 | 59.41 | 6.81 | 12.69 |
| 48 | 59.89 | 59.89 | 59.41 | 58.82 | 7.47 | 12.88 |

The 48-enemy run submitted about 5.57 million triangles per frame across passes, down from 6.05 million. GPU time rose from 12.64 to 12.88 ms. All modes retain adjustable quality. Auto resolution reduces mirror and shaft cost under sustained load. Use Performance on slower systems. Cold starts and first-time changes between Photorealism and other Looks can still be slow, especially on WebGL2. These short local runs are hardware-specific.

The corresponding WebGL2 run with 48 enemies averaged 59.89 FPS. Its 1% low was 39.84 FPS, down from 42.43. At the same count WebGPU with the flashlight enabled averaged 59.89 FPS with a 50.76 FPS low and 16.8 ms at the 95th percentile. The light adds a moving shadow pass. A 900-frame repeat with the light on averaged 59.88 FPS, with a 57.99 FPS low and a worst frame of 19.7 ms. The active list declined from 48 to 35 in that longer fight. For this machine, use WebGPU High for the most consistent frame times.

The local High Full Neon build took 15.95 seconds to reach the ready flag on WebGPU and 24.76 seconds on WebGL2. A cold WebGL2 Ultra load took 109.38 seconds while other checks ran. The game loaded 39.08 MB in the local High harness, up from 36.80 MB. This is file size before HTTP compression. It excludes later streaming and audio requests.
