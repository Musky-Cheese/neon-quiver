# Horde frame cost

Measured on 13 December 2026 on the owner's machine: Chrome 158.0.8127.108, RX 7900 GRE, 1920 × 1080, High, the default Look (Rain Noir) in rain, 36 infected at the plaza. Every figure comes from builds taking turns in one Chrome (`test/horde-ab.cjs`): 30 rounds of 12 measured frames per build and scene (16 rounds of 48 under fire). "×" columns are the median of the round-by-round ratios, which is the number to trust; the ms columns are medians over all frames and move by a few percent on their own.

## Result

| CPU ms per frame (step + render) | Before Overcharge (`0f2cc8c`) | Overcharge (`08956e7`) | This commit | Overcharge, round by round | This commit, round by round |
|---|---:|---:|---:|---:|---:|
| WebGPU, near block | 7.01 | 7.53 | 6.71 | ×1.017 | **×0.995** |
| WebGPU, deep rows | 6.97 | 7.19 | 7.00 | ×1.045 | **×1.008** |
| WebGPU, near block under fire | 7.32 | 7.89 | 7.83 | ×1.051 | **×1.057** |
| WebGL2, near block | 9.53 | 9.01 | 9.94 | ×1.021 | **×1.005** |
| WebGL2, deep rows | 10.33 | 10.36 | 10.14 | ×1.018 | **×0.989** |
| WebGL2, near block under fire | 10.13 | 10.81 | 9.96 | ×1.012 | **×1.017** |

| GPU ms per frame | Before Overcharge | Overcharge | This commit | Overcharge, round by round | This commit, round by round |
|---|---:|---:|---:|---:|---:|
| WebGPU, near block | 11.01 | 11.30 | 10.02 | ×1.035 | **×0.919** |
| WebGPU, deep rows | 10.72 | 11.13 | 10.08 | ×1.038 | **×0.940** |
| WebGPU, near block under fire | 11.54 | 12.41 | 11.15 | ×1.085 | **×0.974** |
| WebGL2, near block | 11.90 | 12.07 | 11.43 | ×1.012 | **×0.961** |
| WebGL2, deep rows | 12.31 | 12.46 | 11.69 | ×1.018 | **×0.953** |
| WebGL2, near block under fire | 12.30 | 13.05 | 12.10 | ×1.061 | **×0.984** |

Two pages of the same build, measured in the same runs, differ by up to 1.6% on CPU and 1.3% on GPU. That is the resolution of everything below.

## What the numbers say

1. **The horde regression in `docs/overcharge-performance.md` does not reproduce.** That table (7.24 → 9.15 ms on WebGPU, +26%; 10.35 → 11.77 ms on WebGL2, +14%) compared two builds measured in separate sessions. Taking turns in one session, Overcharge's horde frame costs ×1.017 to ×1.045 of the build before it on WebGPU and ×1.011 to ×1.021 on WebGL2, where two pages of the *same* build read ×1.012 to ×1.016. So at most a few percent on WebGPU and nothing measurable on WebGL2. The same table has combat getting cheaper (7.29 → 6.93 ms); measured in turns it is the other way round.
2. **Under fire Overcharge does cost more.** CPU ×1.051 to ×1.057 on WebGPU (WebGL2 reads ×1.012 to ×1.019, which is inside the noise); GPU ×1.061 to ×1.085 on both. On WebGPU the world pass goes from 8.16 to 8.75 ms and the bow pass from 0.32 to 0.57 ms. That is the direction the Overcharge report gave for the combat world pass (4.74 → 5.63 ms).
3. **Commit 1 already took more GPU time out than Overcharge put in.** With 36 infected the GPU frame is ×0.887 to ×0.956 of Overcharge's and ×0.919 to ×0.961 of the build before Overcharge; under fire ×0.974 to ×0.984 of the build before Overcharge. The only thing commit 1 changed for the GPU is the order of each model's triangles and vertices: `tools/compress_glb.cjs` reorders them before packing (meshoptimizer's `reorderMesh`), and that order is much kinder to the vertex cache than the exported one, so the same triangles need fewer vertex-shader runs. Skinned bodies gain most: 36 infected added 1.17 ms to the WebGPU world pass before and add 0.54 ms now.
4. **This commit takes a little CPU out of every infected body** (the bone hierarchy no longer goes through the renderer's scene walk): ×0.982 to ×0.991 of commit 1 in the horde scenes, which is at the edge of what the harness resolves. Against the build before Overcharge the horde frame is now ×0.989 to ×1.008 on CPU: back at the earlier figure, to within the noise.
5. **Not recovered: WebGPU CPU time under fire**, still ×1.057 of the build before Overcharge (WebGL2 ×1.017, inside the noise). The profiler spreads Overcharge's extra time thin: +0.15 ms in the browser's own work (buffer uploads, command submission, garbage collection), +0.09 ms in the light table, +0.07 ms across the rest of the game code, and −0.03 ms in three.js. The one piece big enough to go after is the light table, and that is lighting code, which was out of bounds.

## Every build, scene by scene

### WebGPU

| Near block (36 infected, 16–23 m) | step ms | render ms | CPU ms | CPU, round by round | GPU ms | world | mirror | shadows | bow | post |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Before Overcharge (`0f2cc8c`) | 0.56 | 6.42 | 7.01 | — | 11.01 | 7.73 | 1.98 | 0.15 | 0.30 | 0.85 |
| Before Overcharge, second page | 0.53 | 6.32 | 6.86 | ×1.012 | 11.01 (×0.999) | 7.74 | 1.97 | 0.15 | 0.30 | 0.84 |
| Overcharge (`08956e7`) | 0.57 | 7.04 | 7.53 | ×1.017 | 11.30 (×1.035) | 7.74 | 2.01 | 0.15 | 0.53 | 0.87 |
| Overcharge, second page | 0.57 | 6.93 | 7.39 | ×1.034 | 11.30 (×1.036) | 7.75 | 2.01 | 0.15 | 0.53 | 0.87 |
| Commit 1 (`37de2ff`) | 0.58 | 6.50 | 7.07 | ×1.006 | 10.03 (×0.919) | 6.84 | 1.67 | 0.11 | 0.53 | 0.88 |
| This commit | 0.56 | 6.21 | **6.71** | ×0.995 | 10.02 (×0.919) | 6.83 | 1.67 | 0.11 | 0.53 | 0.88 |

| Deep rows (36 infected, 8–53 m) | step ms | render ms | CPU ms | CPU, round by round | GPU ms | world | mirror | shadows | bow | post |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Before Overcharge (`0f2cc8c`) | 0.49 | 6.47 | 6.97 | — | 10.72 | 7.47 | 1.95 | 0.15 | 0.30 | 0.85 |
| Before Overcharge, second page | 0.49 | 7.08 | 7.45 | ×1.013 | 10.71 (×0.998) | 7.47 | 1.95 | 0.14 | 0.30 | 0.85 |
| Overcharge (`08956e7`) | 0.47 | 6.71 | 7.19 | ×1.045 | 11.13 (×1.038) | 7.61 | 1.97 | 0.15 | 0.53 | 0.88 |
| Overcharge, second page | 0.52 | 6.77 | 7.20 | ×1.035 | 11.14 (×1.040) | 7.61 | 1.98 | 0.14 | 0.53 | 0.88 |
| Commit 1 (`37de2ff`) | 0.51 | 6.37 | 6.82 | ×1.027 | 10.07 (×0.941) | 6.86 | 1.71 | 0.11 | 0.53 | 0.87 |
| This commit | 0.52 | 6.49 | **7.00** | ×1.008 | 10.08 (×0.940) | 6.87 | 1.71 | 0.11 | 0.53 | 0.87 |

| Near block under fire | step ms | render ms | CPU ms | CPU, round by round | GPU ms | world | mirror | shadows | bow | post |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Before Overcharge (`0f2cc8c`) | 0.61 | 6.69 | 7.32 | — | 11.54 | 8.16 | 2.07 | 0.15 | 0.32 | 0.85 |
| Before Overcharge, second page | 0.63 | 6.72 | 7.38 | ×1.002 | 11.55 (×1.001) | 8.17 | 2.06 | 0.15 | 0.32 | 0.85 |
| Overcharge (`08956e7`) | 0.68 | 7.38 | 7.89 | ×1.051 | 12.41 (×1.085) | 8.75 | 2.07 | 0.15 | 0.57 | 0.87 |
| Overcharge, second page | 0.68 | 7.29 | 7.79 | ×1.057 | 12.41 (×1.084) | 8.74 | 2.07 | 0.15 | 0.57 | 0.87 |
| This commit | 0.67 | 7.27 | **7.83** | ×1.057 | 11.15 (×0.974) | 7.86 | 1.74 | 0.11 | 0.57 | 0.88 |

### WebGL2

| Near block (36 infected, 16–23 m) | step ms | render ms | CPU ms | CPU, round by round | GPU ms | mirror | everything else |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before Overcharge (`0f2cc8c`) | 0.50 | 8.96 | 9.53 | — | 11.90 | 2.78 | 9.11 |
| Before Overcharge, second page | 0.50 | 8.69 | 9.13 | ×1.016 | 11.77 (×0.987) | 2.78 | 8.99 |
| Overcharge (`08956e7`) | 0.50 | 8.52 | 9.01 | ×1.021 | 12.07 (×1.012) | 2.42 | 9.64 |
| Overcharge, second page | 0.50 | 9.63 | 10.28 | ×1.018 | 12.12 (×1.016) | 2.44 | 9.68 |
| Commit 1 (`37de2ff`) | 0.50 | 8.80 | 9.40 | ×1.018 | 11.46 (×0.964) | 2.22 | 9.24 |
| This commit | 0.52 | 9.41 | **9.94** | ×1.005 | 11.43 (×0.961) | 2.21 | 9.22 |

| Deep rows (36 infected, 8–53 m) | step ms | render ms | CPU ms | CPU, round by round | GPU ms | mirror | everything else |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before Overcharge (`0f2cc8c`) | 0.52 | 9.94 | 10.33 | — | 12.31 | 2.95 | 9.36 |
| Before Overcharge, second page | 0.53 | 10.10 | 10.53 | ×1.013 | 12.40 (×0.998) | 2.98 | 9.42 |
| Overcharge (`08956e7`) | 0.52 | 9.91 | 10.36 | ×1.018 | 12.46 (×1.018) | 2.56 | 9.90 |
| Overcharge, second page | 0.51 | 10.00 | 10.38 | ×1.011 | 12.55 (×1.018) | 2.56 | 9.99 |
| Commit 1 (`37de2ff`) | 0.52 | 9.96 | 10.35 | ×1.014 | 11.74 (×0.967) | 2.31 | 9.42 |
| This commit | 0.51 | 9.64 | **10.14** | ×0.989 | 11.69 (×0.953) | 2.31 | 9.38 |

| Near block under fire | step ms | render ms | CPU ms | CPU, round by round | GPU ms | mirror | everything else |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before Overcharge (`0f2cc8c`) | 0.60 | 9.47 | 10.13 | — | 12.30 | 2.80 | 9.51 |
| Before Overcharge, second page | 0.61 | 9.46 | 10.07 | ×0.987 | 12.28 (×0.998) | 2.77 | 9.51 |
| Overcharge (`08956e7`) | 0.61 | 10.26 | 10.81 | ×1.012 | 13.05 (×1.061) | 2.52 | 10.53 |
| Overcharge, second page | 0.61 | 10.30 | 10.81 | ×1.019 | 13.07 (×1.062) | 2.52 | 10.54 |
| This commit | 0.63 | 9.37 | **9.96** | ×1.017 | 12.10 (×0.984) | 2.30 | 9.80 |

On WebGL2 a timer query cannot contain another, so three.js times two things only: the mirror, and everything else in one figure. Step ms is the simulation (AI, animation, particles); render ms is draw submission, up to the point the frame is handed to the GPU.

## Where Overcharge's extra cost is

**Particles.** On High, Overcharge draws *fewer* sprites than the build before it in the same scripted fight (an arrow of the next special type every 12 frames, a blast every 24): 825 a frame against 1039 on WebGPU, 829 against 1069 on WebGL2. Its effects budget already scales High to 0.82 of Ultra (`fxBudget()` in `src/fx.js`). So there is no previous count to cap High at: it is under it. What costs more is how the effects are shaded, not how many there are: the new smoke, flame and ember shaders, and the flash lights every blast adds to the scene, are the 0.59 ms the world pass gains under fire (with nothing burning it gains 0.01 ms).

**Infected shader.** With the horde standing in the rain and nothing burning, the world pass is 7.73 ms before Overcharge and 7.74 ms after (near block), 7.47 and 7.61 ms (deep rows): within 2%. The infected did not get more expensive to shade.

**Everything else.** The bow and hands pass costs 0.23 ms more GPU time in every scene (0.30 → 0.53 ms): that is the new equipment. On the CPU, the sampling profiler spreads the fight's extra time as in the tables below.

| WebGPU, near block under fire: self ms per frame | Before Overcharge | Overcharge | This commit |
|---|---:|---:|---:|
| three.js | 5.27 | 5.24 | 5.18 |
| Browser: GPU API calls, garbage collection | 1.22 | 1.37 | 1.35 |
| Infected: pose, gait, footing, AI | 0.13 | 0.19 | 0.15 |
| Particles and effects | 0.24 | 0.21 | 0.24 |
| Light table, neon and fades | 0.65 | 0.74 | 0.68 |
| Other game code | 0.29 | 0.33 | 0.31 |
| **Total** | **7.79** | **8.07** | **7.90** |

| WebGL2, near block under fire: self ms per frame | Before Overcharge | Overcharge | This commit |
|---|---:|---:|---:|
| three.js | 8.52 | 8.75 | 8.51 |
| Browser: GPU API calls, garbage collection | 1.16 | 1.15 | 1.10 |
| Infected: pose, gait, footing, AI | 0.19 | 0.13 | 0.14 |
| Particles and effects | 0.13 | 0.20 | 0.22 |
| Light table, neon and fades | 0.01 | 0.01 | 0.01 |
| Other game code | 0.30 | 0.30 | 0.30 |
| **Total** | **10.29** | **10.54** | **10.27** |

| WebGPU, near block: self ms per frame | Before Overcharge | Overcharge | Commit 1 | This commit |
|---|---:|---:|---:|---:|
| three.js | 5.15 | 5.23 | 5.21 | 5.11 |
| Browser: GPU API calls, garbage collection | 1.07 | 1.13 | 1.10 | 1.07 |
| Infected: pose, gait, footing, AI | 0.25 | 0.23 | 0.25 | 0.23 |
| Particles and effects | 0.07 | 0.11 | 0.09 | 0.11 |
| Light table, neon and fades | 0.51 | 0.58 | 0.50 | 0.51 |
| Other game code | 0.25 | 0.26 | 0.26 | 0.29 |
| **Total** | **7.30** | **7.54** | **7.41** | **7.31** |

These are self times from V8's sampling profiler over 360 frames per page under fire and 480 in the horde scene, so read them to about 0.05 ms; idle time is left out. "Light table" is the clustered-light update in `src/cluster.js` (WebGPU only) together with the neon and fade bookkeeping that feeds it; it runs once per render call (world, mirror, bow), and every blast adds lights to it. It is the largest single piece of game code in the WebGPU frame, and it was left alone because lighting was out of bounds for this task.

The 36 infected themselves cost 1.30 ms of a 6.86 ms CPU frame on WebGPU (near block; 1.69 ms in the deep rows) and 2.50 ms of 9.34 ms on WebGL2, measured against the same scene with nobody in it. About 0.51 ms of that is animation and AI; the rest is 72 skinned draw calls a frame (36 in the world pass, 18 in the mirror, 18 in the sun's shadow map; the last two refresh every second frame).

## What this commit changes

1. **`src/rig.js`: a rig's bone hierarchy is marked invisible.** three.js walks every child of every visible object in every pass (world, mirror, each shadow map) to find things to draw, and each infected carries its whole skeleton as children of its body. Bones draw nothing. Skinning reads each bone's world matrix, which `updateMatrixWorld` refreshes whether or not the bone is visible, and nothing else is ever parented under a bone here. The proof that no pixel moves is the same-page capture below: bones hidden, shown, hidden again.
2. **Two switches whose defaults are the old behaviour.** `NQ.R3.mirrorRigs` is the distance past which the mirror leaves infected out (100 m, as before, when it was a literal). `?farchunk=168` builds the far skyline in 168 m cells instead of 56 m. Both exist so the options below can be tried and measured; neither changes anything unless set.
3. **Tools.** `test/horde-ab.cjs` is the interleaved A/B harness behind every timing here. `test/slim-capture.cjs` gained the horde views, the same-page bone and mirror comparisons, and two more pins (the animation step counter, and three.js's UUID draws, which otherwise shift every later random decision when a build creates a different number of objects).

## The four suggested wins

| Suggestion | What was found | Outcome |
|---|---|---|
| Skip infected in the mirror past about 25 m | The mirror already skips them past 100 m. Cutting at 25 m removes 12 skinned mirror draws a frame in the deep rows and, as a side effect, 12 shadow draws (the sun's shadow map is refreshed while the mirror has them hidden, so they stop casting sun shadows too): CPU ×0.964 to ×0.968, GPU ×0.983 to ×0.991. Nothing changes in the near block, where everyone is inside 25 m (×1.003 to ×1.013). But the reflection is part of the main view: taking it (and that shadow) away from a clear row of twelve at 26 m changes 0.165% of the frame against 0.037% for a repeat, at 40 m 0.109% against 0.028%, at 60 m 0.026% against 0.008%. | Not applied. Offered below as an option. |
| Cull infected as shadow casters beyond the spot lights' useful range | three.js already does it: a spot light's shadow camera ends at the light's range (26 m for the street lamps) and casters outside that frustum are culled per light. In both horde scenes the spot maps drew no infected at all; the 18 skinned shadow draws a frame are the sun's map (all 36, every second frame). | Nothing to remove. |
| Animation LOD: honour the `STEPN` phase, no full IK at 40 m | Already in `step()` (`src/game.js`): poses run at half rate past 45 m and quarter rate past 90 m, and at half rate for walkers more than 12 m away and behind the player, staggered by `STEPN.n` plus a per-actor offset; a skipped step carries its time into the next pose, so gait phase stays exact. At 40 m an infected still gets the two-bone leg solve, which is closed-form, but not the ground probes: `solveSupport` only samples the surface within 18 m. All of it, AI included, is 0.51 ms for 36 infected. Lower thresholds would be visible as stepped motion. | Nothing to change. |
| Cap secondary particles on High at the previous count | High is already below the previous count (825 against 1039 sprites a frame in the same fight). | Nothing to cap. |

## Options that were measured and not applied

Each of these changes pixels, so by the quality bar it is the owner's decision, not an optimisation to slip in.

| Option | CPU frame | GPU frame | Draw calls | What it does to the picture | How to try it |
|---|---:|---:|---:|---|---|
| Far skyline in 168 m chunks | ×0.853 to ×0.864 WebGPU, ×0.771 to ×0.779 WebGL2 | ×0.955 to ×1.001 | 409 → 319 | Same triangles, drawn in a different order. Where distant faces overlap the winner changes: 0.030% of the Sakura Gardens view (WebGPU; 0.021% on WebGL2) against 0.000% between two loads, in the skyline towers. I could not see it in a 3× enlargement, but it is not identical either. | `?farchunk=168` |
| Mirror skips infected past 25 m | ×0.964 to ×0.968 in the deep rows, ×1.003 to ×1.013 in the near block | ×0.983 to ×0.991 | 409 → 385 | Infected past 25 m lose their reflection in the wet street, and with this switch their sun shadow (figures in the table above). | `NQ.R3.mirrorRigs = 25` in the console |
| A cheaper light table | about 0.51 ms of the 6.86 ms frame is spent there | — | — | Not attempted: `src/cluster.js` is lighting code, which this task was told to leave alone. Building the table once a frame instead of once per render call would be the first thing to measure. | — |

For scale: two pages of this commit differ by ×0.994 to ×1.008 (near) and ×0.990 to ×0.992 (deep) in the same runs.

## Captures

Fixed cameras, 1920 × 1080, High, frames stepped by hand on a virtual 60 Hz clock (`test/slim-capture.cjs`). The figure is the share of pixels that differ by more than 8/255 in any channel. The rule is that commit 1 against this commit must be no further apart than two loads of one build.

**The direct test: one page, bones hidden, shown, hidden again.** Everything else about the page is identical, so this isolates the one rendering change in this commit.

| Same page load | WebGPU: hidden again | WebGPU: bones shown | WebGL2: hidden again | WebGL2: bones shown |
|---|---:|---:|---:|---:|
| Near horde (rain) | 0.002% | 0.000% | 0.002% | 0.000% |
| Near horde (dry) | 0.000% | 0.001% | 0.000% | 0.001% |
| Deep horde (rain) | 0.020% | 0.020% | 0.020% | 0.020% |
| Deep horde (dry) | 0.015% | 0.012% | 0.014% | 0.012% |

Showing the bones again moves no more pixels than capturing the same thing twice.

**Separate loads of each build.** Every pair of loads of the same build, and every pairing of a commit 1 load with a load of this commit:

| Rain Noir (default Look), WebGPU | Two loads of one build (6 pairs) | Commit 1 against this commit (9 pairs) | PSNR, worst pair |
|---|---:|---:|---:|
| Plaza (rain) | 0.038–0.322% | 0.098–0.334% | 50.5 dB |
| Night Market | 0.000% | 0.000% | 68.9 dB |
| Sakura Gardens | 0.000–0.001% | 0.000–0.001% | 68.5 dB |
| Near horde (rain) | 0.007–0.094% | 0.006–0.108% | 51.6 dB |
| Near horde (dry) | 0.003–0.005% | 0.002–0.005% | 55.9 dB |
| Deep horde (rain) | 0.001–0.002% | 0.001–0.002% | 61.4 dB |
| Deep horde (dry) | 0.000% | 0.000% | 69.7 dB |

| Rain Noir (default Look), WebGL2 | Two loads of one build (12 pairs) | Commit 1 against this commit (16 pairs) | PSNR, worst pair |
|---|---:|---:|---:|
| Plaza (rain) | 0.001–0.261% | 0.033–0.238% | 50.1 dB |
| Night Market | 0.000% | 0.000–0.001% | 67.6 dB |
| Sakura Gardens | 0.000–0.002% | 0.000–0.003% | 67.2 dB |
| Near horde (rain) | 0.003–0.558% | 0.013–0.652% | 40.4 dB |
| Near horde (dry) | 0.002–0.011% | 0.003–0.014% | 54.0 dB |
| Deep horde (rain) | 0.001–0.003% | 0.001–0.004% | 60.2 dB |
| Deep horde (dry) | 0.000–0.003% | 0.000–0.003% | 67.1 dB |

| Full Neon, WebGPU | Two loads of one build (2 pairs) | Commit 1 against this commit (4 pairs) | PSNR, worst pair |
|---|---:|---:|---:|
| Plaza (rain) | 0.204–0.303% | 0.186–0.356% | 49.4 dB |
| Night Market | 0.000% | 0.000% | 69.1 dB |
| Sakura Gardens | 0.001–0.003% | 0.001–0.003% | 67.3 dB |
| Near horde (rain) | 0.828–1.003% | 0.027–1.004% | 35.4 dB |
| Near horde (dry) | 0.008–0.010% | 0.007–0.012% | 54.8 dB |
| Deep horde (rain) | 0.003% | 0.002–0.003% | 59.9 dB |
| Deep horde (dry) | 0.000% | 0.000–0.002% | 68.4 dB |

| Full Neon, WebGL2 | Two loads of one build (2 pairs) | Commit 1 against this commit (4 pairs) | PSNR, worst pair |
|---|---:|---:|---:|
| Plaza (rain) | 0.171–0.369% | 0.244–0.374% | 48.7 dB |
| Night Market | 0.000–0.010% | 0.000–0.011% | 62.8 dB |
| Sakura Gardens | 0.001–0.006% | 0.001–0.008% | 63.5 dB |
| Near horde (rain) | 0.052–0.074% | 0.041–0.059% | 50.5 dB |
| Near horde (dry) | 0.007–0.017% | 0.006–0.017% | 53.6 dB |
| Deep horde (rain) | 0.003–0.011% | 0.002–0.012% | 58.6 dB |
| Deep horde (dry) | 0.000–0.007% | 0.000–0.007% | 61.5 dB |

Commit 1 against this commit spans the same range as two loads of one build in every view (a shade wider in a few rows, where there are more cross pairs than same-build pairs to take the worst of). The dry views repeat to about a hundredth of a percent. The rain views are not fully pinned, and the reason is known: weather state left behind by the title screen, which runs for a different number of frames on every load before the harness takes over. The one pair of loads that had made the same number of random draws by then (the first two WebGL2 loads of commit 1, 33,423 each) is also the one pair that is identical in rain: 0.001% in the plaza and 0.003% in the near horde. Every other pair made different counts (33,251 to 34,406) and differs in rain by up to 0.56%, same build or not. That is why the same-page test above is the one that decides.

Shader programs: 137 on WebGPU and 110 on WebGL2 at ready in both commits (139 and 112 in Full Neon), unchanged through a scripted play session in three districts (flat in all 8 Rain Noir loads that played, and flat in Full Neon) and through every timing scene above, the fight included. Console errors and failed requests across the 22 capture loads: 0. Nothing is requested after `NQ_READY` (0 bytes); 34,540,649 bytes before it.

## How it was measured

* **Taking turns.** Each build is loaded once in its own page of one headless Chrome on the real GPU. A turn resets the same seeded scene, renders 8 unmeasured frames and then 12 measured ones (three and four times as many under fire, so effects build up); the order of the pages rotates every round. Ratios are taken round by round, so drift over the minutes a run takes cancels.
* **Each build twice.** The second page of a build is the noise floor: nothing smaller than the difference between two pages of one build is a finding.
* **Six pages at most.** A page holds the whole game (about 2 GB). With ten pages open this 32 GB machine ran out of memory and the last pages slowed down by a quarter, so the builds, the options and the fight were measured in three runs per backend.
* **GPU time** is from timestamp queries around each render pass, averaged per frame (a pass that runs every second frame counts half). The game's own `?prof=1` poller has to be held off for every frame, or it and the harness race for the same query results and whole pages read 30 to 40% low; with that fixed, two pages of one build agree to 1.3%.
* **Scenes.** Near block: the 36-actor block of `test/rebirth-perf.cjs`. Deep rows: the same 36 in six rows from 8 m to 53 m, so distance-based work has something to act on. Under fire: the near block with an arrow of the next special type every 12 frames and a blast every 24. All in rain, so the mirror is on, from the plaza camera with a slow pan.
* **Absolute milliseconds.** These pages render to an off-screen 1920 × 1080 canvas with no compositor and no 60 Hz cap, so absolute milliseconds are lower than in a window. The ratios are the result.

## Reproduce

```powershell
npm ci --prefix tools/fal_assets --ignore-scripts
$env:NODE_PATH = 'tools/fal_assets/node_modules'
git worktree add ../nq-before 0f2cc8c; git worktree add ../nq-overcharge 08956e7; git worktree add ../nq-c1 37de2ff
$env:SCENES = 'near,deep'; $env:ROUNDS = '30'; $env:PROFILE = '4'
node test/horde-ab.cjs out/builds-webgpu.json webgpu before=../nq-before overcharge=../nq-overcharge c1=../nq-c1 new=. before2=../nq-before overcharge2=../nq-overcharge
$env:PROFILE = ''
node test/horde-ab.cjs out/options-webgpu.json webgpu new=. mirror25=.:mirrorRigs~25 far168=.:farchunk~168 new2=. before0=../nq-before:empty new0=.:empty
$env:SCENES = 'fight'; $env:ROUNDS = '16'; $env:PROFILE = '3'
node test/horde-ab.cjs out/fight-webgpu.json webgpu before=../nq-before overcharge=../nq-overcharge new=. before2=../nq-before overcharge2=../nq-overcharge
# the same three with webgl in place of webgpu, then the same-page capture test:
$env:HORDE = 'bones'; $env:PLAY = '0'
node test/slim-capture.cjs . out/bones webgpu
node test/slim-diff.cjs out/bones/bones-hidden out/bones/bones-hidden2 out/bones/bones-hidden out/bones/bones-shown
```

The medians, ratios, per-pass GPU times, profile split and capture figures in this document are in [`horde-cost.json`](horde-cost.json).
