# Neon Quiver motion review

For the subsequent capture-based animation changes, testing and known limitations, see the [animation review](ANIMATION.md).

The local branch `locomotion-overhaul` starts from `4427e91`. The historical reference is `74aa89a`. The comparison player calls these three versions Overhaul, Main and Original. The data files use review, current and old respectively. The branch includes a rebuilt game. There are no changes to the city, graphics settings, wave progression, director or roster.

## Try the lab

From the checkout run `python tools/animlab.py` with Python 3.9 or later. The launcher serves only the local game and its assets on loopback, opens the lab and stops with Ctrl+C. With an existing HTTP server, append `?animlab=1` to the game URL. Include `src/animlab.js` when copying a development build. Normal play skips that import and starts the city as usual.

* Start with Travel at 1.5 m/s, side view, playback 0.5. Pause on a heel strike. Turn on IK targets, contacts and root path. Advance one tick with period or the frame button. Green dots show supporting soles, amber dots free feet, magenta squares ankle targets and the gold trace the root. Target squares sit above the sole by design.
* Drag to orbit, right-drag to pan, use the wheel to move closer. Turn off follow to judge movement against the grid. Space toggles play and H hides the panels. Front, rear, side and top reset the orbit. The controls scroll on small screens.
* Change the heading and speed during playback. Try Start / stop, Walk / run, the three turn sizes, Injured, Recovery, Attack and Blocked. Select Traverse and change Ground to Vehicle. Climb presets the climber and a wall. Pick any actor in Pack 8 or the 50 and 200 actor exercises. The lab has no damage loop or wave script.
* Controller uses the new system. Raw clip bypasses the additive layers and samples a source clip at its own duration. Set speed to zero to inspect it in place. Physics and pose timings are smoothed CPU times for the lab tick. Use the full game benchmark for rendering or crowd performance.

## Why the old walk slipped

Both historical bundles were loaded in Chrome with the same development scene. The walker in side view moved forward while its supporting shoe moved backward or forward against the grid. A low stance often continued across a large part of a swing. Main was worse than the historical build on flat-ground walking. The median near-floor displacement rose from 10.11 to 23.01 cm. On injury and stops the pose could change abruptly while the body continued moving.

* `tools/make_rig.py`, the shared zombie GLB and the existing Meshy skins provide a 14-clip library. The knee was the last independently movable joint on each leg. Pitching the shin pitched the shoe. There was no ankle available to keep the sole flat.
* Both builds clocked locomotion from breed rates and a playback multiplier with a 0.6 floor in `src/rig.js`. The measured walk cycle covered about 1.97 m, regardless of the length of the posed step. In a wall test the main clip still ran at 0.53 cycles/s during stationary, forward-requested, nonturning samples.
* `src/zombies.js` also fed the clip phase back into speed. The later asymmetric and injury terms strengthened the feedback. Main's `src/stride.js` added a 4.2 cm lateral pelvis oscillation, a buckle of up to 11.5 cm and a knee bend based on a previous foot sample. None established a world support point. The new walk removes the phase-to-speed multiplier, the overlay and the old bend. The attack and perception systems remain.
* `src/instinct.js` and route selection determine intent. `src/world.js` builds obstacles. The nearby-solid query and ground height logic live in `src/game.js`. An elevated collider can move the body before the new support foot reaches it. A tall drop can leave both old anchors on the roof. The revised solver separates loading, edge clearance, free fall and landing.

## Implementation and references

1. **Motion before pose.** Steering and forward acceleration feed momentum, overlap resolution and world collision. Yaw acceleration and braking are bounded. The physical odometer records the distance left after collision. `src/gait.js` integrates the greater of the chord and accumulated path, normalized by actor scale. A pivot contributes 0.34 m per radian in quadrature. Divide by the current stride and cap at 0.31 cycles per pose. Teleports release anchors. This follows the distance-to-pose principle in [Epic's distance matching guide](https://dev.epicgames.com/documentation/unreal-engine/distance-matching-in-unreal-engine?lang=en-US). The distance check is an internal consistency check. Visible sole motion is evaluated independently.
2. **Continuous gait.** Original Hermite swing curves define drag, walk and sprint cycles of 1.06, 1.36 and 2.48 m on a unit actor. Speed, bend in the path, terrain, damage and a stable seed alter the step. The support fraction shortens at a sprint to allow flight. Swing pitch changes from toe-off to heel strike. A single phase drives opposite arms, hip rotation, load transfer, torso counter-rotation and head stabilization. Starts, braking and reversals change stride, lean and angular velocity without a clip restart. Direction is split between body yaw, hip twist, knee pole and shoe yaw. See [Epic pose warping](https://dev.epicgames.com/documentation/en-us/unreal-engine/pose-warping-in-unreal-engine) and [Unity directional blending](https://docs.unity3d.com/cn/current/ScriptReference/Animations.BlendTreeType.SimpleDirectional2D.html). This uses continuous heading and speed, with no directional clip grid.
3. **Footing.** Each shared geometry gains two bind-preserving ankle joints in memory. Sole weights fade toward the ankle. The two-link solve uses measured segment lengths, a knee pole projected away from the hip-to-target line and a small extension margin. The pelvis loads the support side and anticipates a lower tread. Near actors sample toe, heel and terrain, and clip forward swings at obstacles. World anchors release at toe-off or a reach limit. A speed guard limits retarget jumps after a collision. See [Footskate Cleanup](https://pages.cs.wisc.edu/~kovar/footskateCleanup.pdf), [Unity's two-bone hint](https://docs.unity3d.com/ja/Packages/com.unity.animation.rigging%401.2/api/UnityEngine.Animations.Rigging.TwoBoneIKConstraintData.html) and [analytic two-joint geometry](https://theorangeduck.com/page/simple-two-joint). The analytic solve has a fixed cost for each chain. Three's [iterative CCD solver](https://threejs.org/docs/pages/CCDIKSolver.html) remains an option for longer chains.
4. **Actions.** `src/strikes.js` samples the step budget once at commitment and applies differences of a displacement curve. Existing collision and hit windows remain authoritative. `src/stride.js` probes a clear top and edge for a mantle. `src/action-pose.js` braces the arms, lifts the leading knee over the lip, carries the body over the step and releases the hands. The climber alternates reaches and prepares for touchdown from estimated time to impact. A partial kneel takes load through a foot and a hand before rising. This adapts [motion warping](https://dev.epicgames.com/documentation/unreal-engine/motion-warping-in-unreal-engine) to programmed root curves. The source GLBs supply no measured root trajectories for these actions.
5. **Transitions and final pose.** `src/rig.js` combines the gait or legacy sample with injury, strike and reaction layers. It restores constant tracks before another mixer sample. At mode changes, local rotation offsets and pelvis displacement decay over a short interval, with capped pelvis velocity. This is a limited form of [inertialization](https://www.gdcvault.com/play/1025331/Inertialization). There is no angular velocity prediction on every bone. Skeleton matrices drive both rendering and gameplay volumes. Existing springs and death reactions remain. [Physical animation profiles](https://dev.epicgames.com/documentation/unreal-engine/applying-a-physical-animation-profile-in-unreal-engine?lang=en-US) informed the choice to localize responses. There is no rigid-body joint simulation or active ragdoll.
6. **Motion matching decision.** [Clavet's GDC presentation](https://www.gdcvault.com/play/1023280/Motion-Matching-and-The-Road) describes searching recorded motion for a matching pose and trajectory. Fourteen mostly in-place clips leave too few independent planted turns, starts, stops and injured trajectories. A nearest-neighbor search would repeatedly choose the same poses. No search database or motion-matching claim is included.
7. **Cost control.** The full near solve runs inside 18 m and for lab actors. Farther actors retain the leg solve with a simplified floor. Walking actors behind the player beyond 12 m can skip every other pose. Existing half rate beyond 45 m and quarter rate beyond 90 m remain. Elapsed time and travel accumulate between poses. Shoe calibration is cached per geometry, rigs are pooled, and both renderers use the same CPU skeleton. No new GPU shader or texture is required.

## Assets and rights

The gait curves, posture rules, action poses, contact metadata and lab are original code for this project. Existing `models/zombie.glb`, `models/mz_*.glb`, `models/car_sedan.glb`, textures, fonts and the bundled Three.js runtime come from the project checkout. The [build notes](README.md) describe the Blender and Meshy pipelines. The [project license](LICENSE) reserves the game and artwork to Fouad Moabi. Existing third-party notices and original generator terms still apply. Historical Meshy account entitlements were not independently verified. No model, animation, motion-capture file or code from a reference game was imported. No purchase, paid service or external asset download was used.

## What changed in the captures

Each lab run samples five seconds at 60 Hz. Videos use the first four seconds at 30 fps. The two historical builds received the lab bootstrap, raw-clip override and synthetic ground callback in the test response. Their controllers and skinning remained historical. Each version uses the same seed, actor selection, nominal speed, root-relative camera, light rig, terrain and input timeline. The side-by-side crop is identical across columns. Ground distance and pose timing are allowed to diverge. The old build lacks the new mantle and strike actions. Its attack exercise uses the old attack clip and its barrier exercise simply approaches the obstacle. Compare these visually as capability differences.

The separate plaza capture runs the actual game at a fixed camera with four seeded spawns and the same two scripted shot times. The stable world geometry hash matched across all three builds. The source runs at 24 fps for six seconds. Reels repeat source frames for 30 fps presentation or half speed. The individual ZIP retains native timing. The videos are silent and contain only rendered captures with labels in the review reels.

### Measured displacement and quality

| Exercise | Original cm | Main cm | Review cm | Review support only cm |
|---|---:|---:|---:|---:|
| Walk | 10.11 | 23.01 | **0.58** | 0.99 |
| Sprint | 10.74 | 10.71 | **0.35** | 0.00 |
| Start and stop | 26.61 | 35.71 | 0.70 | 0.37 |
| 180° reversal | 36.87 | 36.35 | 3.50 | 0.96 |
| Injured | 123.86 | 39.76 | 0.66 | 1.00 |
| Stairs | 19.15 | 19.76 | 0.62 | 1.00 |
| Uneven ground | 24.23 | 20.04 | 2.22 | 1.13 |
| Vehicle | 49.65 | 18.15 | 26.11 | 0.92 |

**Interpretation.** The first three columns are a consistent proxy available on all builds. For each foot, skin all vertices below 3 cm in bind space. Track the horizontal sole centroid and the minimum vertex height above the floor at that centroid. Ignore the first 75 samples. Group at least four consecutive frames within 2.5 cm of the floor. Report the median first-to-last horizontal displacement of those groups. The last column uses the controller's support flag instead. Toe roll moves the centroid even with a fixed toe. Values rounded to zero can include submillimetre motion. The flat review walk has nine qualifying windows and the sprint has sixteen. Their 95th percentiles are 0.86 and 0.61 cm.

Low swings can merge into a single long interval. This particularly affects the old injured walk, uneven ground and the vehicle. The vehicle proxy got worse despite less penetration. It includes movement during the unsupported ascent and exit. The new support-only figure omits those times. Neither figure is a measurement of finger contact or sliding at every instant. Use the individual clips alongside these statistics.

| Diagnostic | Original | Main | Review |
|---|---:|---:|---:|
| Walk speed for 1.5 m/s request | 1.446 | 1.463 | 1.500 |
| Sprint speed for 4.8 m/s request | 4.769 | 4.754 | 4.799 |
| Walk metres per cycle | 1.97 | 1.97 | 1.37 |
| Sprint metres per cycle | 2.98 | 2.98 | 2.42 |
| Stationary phase at wall, cycles/s | 0.486 | 0.527 | 0.000 |
| Start/stop peak acceleration, m/s² | 4.02 | 4.07 | 3.17 |
| Start/stop peak braking, m/s² | 6.12 | 5.78 | 4.75 |
| Reversal peak angular acceleration, rad/s² | 153.6 | 153.6 | 19.2 |
| Peak foot excursion at start/stop, cm per tick | 6.26 | 50.53 | 8.46 |
| Peak foot excursion in recovery, cm per tick | 55.27 | 87.31 | 9.58 |
| Stairs p99 penetration, cm | 10.56 | 10.52 | 0.00 |
| Uneven p99 penetration, cm | 8.02 | 10.07 | 1.12 |
| Vehicle p99 penetration, cm | 1.68 | 5.14 | 2.52 |
| Eight-actor minimum proxy gap, m | 0.526 | 0.534 | 0.599 |

Penetration uses the lowest clearance over **each vertex's own ground sample**, including the near foot edge. The old centroid-based depth is retained separately in the CSV. Ground queries use the game's walkable-height filter. Clearance p95 is taken over both feet including support, a proxy for swing amplitude. The review walk and run measured 7.26 and 27.21 cm. Peak segment-length ratio was 1.000 on the measured standard rigs. Old rigs only expose the thigh for this check. The 8-actor gap uses horizontal centers and 0.32 times each actor scale as radius. It cannot detect hands or clothing touching.

For discontinuities, measure the largest one-tick change in a knee or sole relative to root translation. The head proxy combines vertical offset and horizontal radius from the root. These are excursions, including intentional motion. The new walk's largest knee step is 8.14 cm versus 1.79 cm on main. Its head proxy is 1.47 versus 0.89 cm. Those increases deserve visual review. Near-foot displacement improved most, while swing motion is faster. Phase residual compares stride times unwrapped phase change against measured planar travel on moving straight gait ticks. It is below 0.01 mm at p95 for walk and run because the controller uses the same distance. The sole measurement is the independent check.

### Acceptance and limitations

The review gates in `test/motion_acceptance.py` define project tolerances. They were refined during iteration. The flat tests require median near-floor and flagged displacement at most 2 cm, speed within 2%, p95 clearance of 4–12 cm walking and 14–36 cm running, peak head change within 3 cm, and p95 distance residual within 1 mm. Penetration p99 budgets are 1 cm flat, 2 cm on rough or stepped terrain and 3 cm for traversal. Peak segment ratio must stay within 0.5%. Reversal angular acceleration is limited to 30 rad/s². The script also checks transition excursions, stopping, blocked phase and pack separation.

* WebGPU and WebGL2 each passed all 42 gameplay checks. Both lab backends stepped a 200-actor exercise and sampled seven breeds across 14 raw clips and the controller. The live WebGPU loop also passed pause, single-step and resume. The 54 quantitative checks passed for the recorded build. Tests sample a finite set of speeds, surfaces and body shapes.
* The close walk and sprint are authored procedural animation. The new hands have no independent wrists or fingers. The vehicle uses a box, so palms can hover near a sloped window and the rear shoe can intersect on exit. The worst sampled vehicle penetration was 7.51 cm. A curb can still produce an 8.22 cm change in head offset relative to the stepping collider. Grounding uses collision shapes and can miss surface details. Large drops, arbitrary obstacles, water and compressed crowds require additional playtesting.
* Crawling, special attacks and death still depend on older source clips or the existing procedural death system. Crawling does not have the new standing-foot lock. The reversal slows noticeably as it pivots. Attack, knockdown and body collisions can produce physical acceleration spikes outside the normal braking envelope. The recordings are not a broad player study or a claim of parity with a large studio's capture library.

### Performance

Full-game Chrome 158, WebGPU, 960 × 540, High preset, fixed simulation tick, 30 warm-up frames and 150 measured frames per actor count. The browser reported AMD for WebGPU and Radeon RX 7900 GRE through ANGLE for WebGL2. No Ryzen 5600X / RTX 3060 or integrated laptop was available for validation. These are single-run synchronized throughput measurements on this host.

| Actors | Original FPS | Main FPS | Review FPS | Mean ms | p95 ms | CPU submit ms | Pose ms | GPU passes ms | JS heap MiB |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 25 | 77.34 | 78.68 | 76.06 | 13.15 | 17.6 | 5.98 | 0.27 | 4.94 | 409.5 |
| 50 | 77.29 | 77.42 | 74.03 | 13.51 | 17.0 | 6.54 | 0.40 | 5.26 | 432.5 |
| 100 | 65.86 | 65.01 | 62.59 | 15.98 | 19.8 | 7.83 | 0.68 | 6.21 | 412.8 |
| 200 | 52.16 | 51.49 | 50.92 | 19.64 | 24.0 | 10.26 | 1.17 | 7.19 | 465.7 |

The CPU time includes simulation and command submission. The pose batch is timed inside simulation. Wall time waits for the GPU queue after every frame. GPU time estimates the sum of asynchronous profiled passes divided by world-pass samples, including intermittent reflections. Timestamp readback can straddle warm-up. Heap is a browser snapshot that excludes GPU allocations. The gates budget 1 ms of additional mean wall time against main, p95 under 33.33 ms and 1.5 ms for the 200-actor pose batch. The largest mean difference was +0.59 ms at 100. The 200-actor animation batch increased from 0.91 to 1.17 ms.

## Reproduce

Use Python 3 with NumPy, Node with Playwright available to `require`, and Chrome. From the repository root run the following in fresh capture directories. The benchmark appends to its JSONL file.

```sh
python build.py
node --check game.js
node test/motion.cjs review/ui ui
node test/motion.cjs review/ui live
node test/motion.cjs review movie
node test/infected.cjs review/play webgpu 2 quick
node test/infected.cjs review/test webgpu 2 check
node test/infected.cjs review/perf webgpu 2 bench
node test/infected.cjs review/gl webgl 2 check
```

Use `metrics` in place of `movie` to skip JPEG output, or add scenario names to a run, for example `node test/motion.cjs scratch movie walk run turn`. Set environment variable `API` to `webgl` for the fallback lab. For comparisons, extract the committed `game.js` and `index.html` for each reference into separate directories. Set `OLD_BUILD` to the reference directory for the motion harness, and `ORIGINAL` to it for the gameplay harness. Use output tags `old` and `current` and clear both variables for the review build. The injected hooks never change those archived files.

Run `python test/motion_metrics.py old current review` followed by `python test/motion_acceptance.py review`. The evidence ZIP also contains the scripts and trace directories needed to repeat the analysis without a browser. The CSV has one row per build and scenario, or per build and crowd size. Empty fields indicate inapplicable measurements.
