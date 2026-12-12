# Infected performance and contact animation

This branch starts from production `c8de2b1`. The older [locomotion report](LOCOMOTION.md) documents the inherited controller, rig and tests. Its historical “main” refers to an earlier revision. Here every row tagged `current` uses the actual starting build. `review` is the implementation in this branch. The map, lighting, rendering pipeline, roster, spawn rules and combat constants are outside this change.

## Review in motion

Run `python tools/animlab.py` or open the game with `?animlab=1`. Choose **Controller** and **Blended** for the shipping pose. **Gait source** solos one captured performance through the same live rig, adjusts speed to the take and retains contact and infected pose corrections. **Legacy clip** isolates the old rig tracks. **Space** pauses, **Period** advances one simulation step, **H** hides panels. Playback includes half and quarter speed.

Start with the 1.5 m/s walk, the 4.8 m/s runner and the start, turn and injury exercises. Compare side views for compression and toe release, front and rear for lateral transfer and hand clearance, and top for crossed limbs and axial rotation. Check the far arm as well as the near arm. Turn on skeleton, path and IK targets. Green indicates support, orange indicates recovery, and the small squares identify targets. The line to a palm is a proxy error, since the original mesh has no articulated wrist or digits. Hip height measures the pelvis. It does not calculate whole-body mass.

**Go prone** includes a lab-only return to standing. Select **Crawl** for sustained prone motion and **Ground attack** for a strike. Select **Traverse**, then **Vehicle** for the measured sedan. For **Climb** the actor turns to the wall, pulls up, braces near its top and launches. **Fall back**, **Recovery**, **Stagger** and both deaths are separate studies. For the ranged studies the lab drives the existing ability clock without firing projectiles or running a wave.

## What changed

Production already had spatial anchors and split ankles. In the side capture the first planted shoe could start under the body and stay there for a full stance. The hip passed too far beyond it. A hard reach boundary and late swing acceleration made the knee jump into flexion. On steady steps the head and trunk repeated nearly identical arcs. Both arms moved as a pair on some approaches. The prone clip kept cycling against a block. The sedan's collision box extended beyond its roof, and the wall targets eventually rose above the wall.

* **Capture** supplies sway, surge, rise, axial rotation, trunk inclination, head pitch, swing timing, arm and forearm articulation, ankle lift, travel and shoe pitch. In the game the thigh and shin are solved against reachable anchors. The recorded thigh and knee angles and contact flags remain available for offline review. They are not hard constraints on arbitrary ground. A normalized left-strike phase allows blending at equal support events. The stance window adapts to travel and injury. Root displacement is owned by the simulation.
* **Ground contact** now anticipates shortened first stance, rolls across the heel and toe, uses measured shoe motion inside the swing and eases the last 44 mm before full extension. During braking the unloaded foot lands near its last projection. The shared support phase survives a stop. Bank, acceleration, gaze and turn offsets are layered after retargeting. The shoulder and forearm have separate swing, flexion and longitudinal rotation. A runner's hand can turn inward without moving the elbow-to-fingertip axis.
* **Identity** mixes neutral, angry and infected performances. One arm leads while the other releases. The limp is mirrored to the damaged leg with a half-cycle shift. The brute uses a broader base and delayed load, the climber a lowered ready pose with abducted arms, the spitter a guarded trunk and pre-release draw, the screamer a chest opening and head extension. The selected fast capture reaches about 3.17 m/s at normalized scale. Longer distance-matched strides and an authored drive adapt that timing to the game's 4.8 m/s lab run.
* **Crawl** advances opposing supports by traveled distance and turn. A planted palm remains in world space, while the elbow pole drops on loading. The opposite knee gathers outwards and the trailing shoe samples terrain. Injury shortens one reach and reduces that knee's excursion. During a ground strike only the striking arm gives up its support. Transition clearance is computed from the blended ankle, heel and toe transforms. Permanent damage in live play still converts the actor to crawling. The lab can reverse this transition without changing that rule.
* **Traversal** checks grip width, deck depth, overhead clearance and collision. The normalized lab sedan has a 305 mm grip inset, a 137 mm drop from the collider top and a 565 mm landing inset derived from roof samples. A level roof is only assumed over the central strip. Rounded production wreck proxies and unmarked tall or narrow surfaces are rejected. This intentionally limits live traversal until per-model surface data is available. The lead leg gathers before the hand releases and body travel starts only as the lip clears. Wall grips advance by vertical travel, clamp to the top and release before launch. The perch mesh faces the support while the game calculates the pounce target separately.
* **Impact and combat** use the existing root momentum with a bounded, substepped angular spring for the upper body within 18 m. Distant actors use angle-driven posing. A direction-dependent brace, knee collapse, delayed rise, counter-rotation before the committed step and elbow recovery share the existing clocks. The hit sweep, commitment cap, interrupt and dodge rules, reach windows and damage values have not been edited. A change to actual joint trajectories can change which physical contacts occur.
* **Cost** is one shared bank, a reusable 29-float pose per actor and pooled IK temporaries. Fully weighted layers bypass their inputs. Prone actors skip the legacy mixer. The existing rear visibility scheduling, half rate beyond 45 m, quarter rate beyond 90 m, reduced corpse frequency, cached bone matrices and close-range ground probes remain active. The bank occupies 51,040 bytes as decoded floats before object overhead. No additional runtime library, network fetch or model download is required.

## Asset workflow

See [motion credit and terms](MOTION-CREDITS.md). The committed bank builds offline with the rest of the game. For a fresh conversion use Python 3.10+ with NumPy from the repository root. Use a directory outside the checkout for source recordings.

```sh
python tools/get_captures.py ../takes
python tools/capture.py ../takes --survey
python tools/capture.py ../takes --glb ../Captured-Motion.glb
python build.py
node --check game.js
```

The [manifest](tools/captures.json) contains exact download links, SHA-256 digests and inclusive, zero-based frame pairs. A digest mismatch stops the build. Survey ranks left-to-left windows with a single intervening right strike by seam displacement, lateral drift, speed variability and phase asymmetry. Watch adjacent cycles and inspect the ankle and toe curves before committing a window. One especially asymmetric limp was retained deliberately.

The native reader accepts conventional BVH with named joints and declared rotation order. For FBX, GLB, glTF or a BVH requiring Blender, bake the evaluated skeleton first. Use an isolated source with one animated armature and actions for that armature. Disable unrelated NLA tracks and verify frame rate and scale. Matching named output files are replaced on a rerun.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 2 --python tools/blender_capture.py -- ../bakes walk.fbx run.glb
python tools/capture.py ../bakes --manifest ../custom.json --out ../preview.json --glb ../preview.glb
```

Blender 5.2.2 was tested with a BVH and FBX and GLB re-exports of the neutral walk. The re-imported FBX measured 1.15677 m and the GLB measured 1.15676 m. The GLB path resampled to 24 Hz in the default Blender scene and rounded the endpoints. Check playback duration when changing frame rates. The Blender output is one NumPy archive per action, using world-space bone heads in a Y-up frame. The native BVH path also expects Y up. Map anatomical landmarks, not bone tails. Required names are Head, Neck and both Left and Right versions of Shoulder, Elbow, Wrist, Hip, Knee, Ankle and Toe. A typical custom entry follows. Substitute the actual frame pair, names and digest.

```json
{
  "walk": {
    "file": "walk_0.npz",
    "frames": [0, 60],
    "mapping": {"LeftHip": "thigh.L", "RightHip": "thigh.R"},
    "loop": true
  }
}
```

Unspecified names pass through. A partial bank is for inspection only. Preserve all eleven runtime keys when replacing the shipping bank. Map a new style in `src/captured.js`, test it on every breed and update the manifest, provenance and attribution. The live sampler assumes loops. A one-shot with `loop: false` can be inspected offline and needs a separate runtime clock.

The converter reconstructs world landmarks, normalizes median leg length to 0.83 m and filters jitter symmetrically. It uses travel and anatomical right to remove source joint pre-rotation differences. It stores horizontal displacement and duration separately from detrended local hip motion. Toe and ankle speed and height produce contact flags. Seam correction distributes endpoint differences, circular filtering cleans the join and 40 phases are quantized to little-endian signed 16-bit values at 8192 units per metre or radian. The optional GLB contains the shared walker with eleven in-place actions, plus a companion CSV of uncompressed curves. Its runtime ankle split, terrain IK, procedural overlays and gameplay controller exist in the browser only. The export is for visual review. A reduced game skeleton without wrists and toe markers is not a full landmark source for re-import.

## Research decisions

| Evidence | Application here |
| --- | --- |
| [Upper-body kinematics and walking speed](https://pubmed.ncbi.nlm.nih.gov/28395170/), [determinants of gait](https://pubmed.ncbi.nlm.nih.gov/24582352/), [running base of support](https://pubmed.ncbi.nlm.nih.gov/33064810/) | Sample trunk, shoulder and pelvis channels separately. Keep lateral excursion and vertical compression distinct. Measure the relationship between hips and shoulders instead of forcing opposite sine waves. |
| [Unilateral knee disability and compensatory gait](https://pubmed.ncbi.nlm.nih.gov/4042479/) and [GDC infected traversal](https://media.gdcvault.com/gdc2024/Slides/GDC%2Bslide%2Bpresentations/SkyscraperZombies_GDCSlides.pdf) | Use a unilateral load transfer and uneven recovery. Preserve the actor's intent and reserve the other arm for support. The infection treatment is an artistic choice. |
| [Kovar, Schreiner and Gleicher on footskate](https://research.cs.wisc.edu/graphics/Gallery/kovar.vol/Cleanup/) and [Epic's IK retargeting guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/ik-rig-animation-retargeting-in-unreal-engine) | Separate anatomical motion from rig axes. Keep segment lengths fixed, solve to the target and ease toward extension. |
| [Bollo's GDC presentation on inertialization](https://www.gdcvault.com/play/1025331/Inertialization) | Retain outgoing rotational offsets and bounded pelvis velocity through transitions. Add a clearance pass during the longer prone transition. This approximation does not maintain an angular velocity history for every bone. |
| [Human interlimb coordination](https://pubmed.ncbi.nlm.nih.gov/19036860/), [crawling techniques](https://pubmed.ncbi.nlm.nih.gov/30638720/) and [sport climbing postures](https://www.sciencedirect.com/science/article/pii/S1877705815014241) | Plan support and recovery independently. Model the knee gathering underneath a low trunk. Hands advance in alternation instead of moving together up the wall. |
| [Epic's motion warping workflow](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine) | Use a contact interval, actual lip, direction and depth to adapt authored poses to an obstacle. Retain collision resolution throughout. |
| [Wobbledoll at GDC](https://media.gdcvault.com/gdc2023/Slides/Wobbledoll%2BML-Powered%2BSelf-Balancing_Ma_Nan.pdf), [Rapier joints](https://rapier.rs/docs/user_guides/javascript/joints/) | A driven body chain would need collision shapes, joint limits, mass tuning, solver steps and reconciliation with combat poses. A single root and damped secondary motion are cheaper to integrate. No comparative Rapier runtime benchmark was performed. |

### Motion matching decision

[Mach's GDC talk](https://media.gdcvault.com/GDC%2B2021/Motion_Matching_In_TLOU2.pdf) and [Epic's debugging workflow](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-matching-debugging-in-unreal-engine) informed the coverage check. A future search would index root-relative positions and velocities, facing, yaw rate, future displacements over several time horizons, stance bits and circular phase. Reject incompatible contacts and favor continuation before comparing costs. Evaluate selections on stops, reversals and collision-driven direction changes against this blend using the same cameras.

The selected bank contains 440 samples, all from eleven essentially forward cycles. There are zero captured start, stop, turning, climbing or attack transitions in that bank. A nearest-pose match could change style but could not supply a valid future turn or a dedicated stop. Conventional phase blending has predictable contact timing and a known per-actor cost. No search prototype was justified, so there is no invented quality or performance comparison with a search engine. The next acquisition should focus on multi-directional starts, stops, pivots, floor transitions and matched climbing contact pairs.

### Source selection

* [100STYLE by Ian Mason](https://www.ianxmason.com/100style/) offers captured zombie, limp, heavy, guarded and ordinary human performances in BVH. The [archive](https://zenodo.org/records/8127870) and explicit [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) terms support distributing a credited derivative bank. Only these motions were used.
* [Adobe Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) is practical for game integration. Standalone asset redistribution is a separate question for review exports. [CMU](https://mocap.cs.cmu.edu/) has useful research and production material, with an additional ASF/AMC conversion step and limits on direct resale.
* [AMASS](https://amass.is.tue.mpg.de/license.html) and [LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) did not fit commercial redistribution of edited takes under the published research terms. [ActorCore](https://actorcore.reallusion.com/learn-and-support/) and [Rokoko](https://support.rokoko.com/hc/en-us/articles/4410021302417-What-is-The-Motion-Library) have individual products and licensing workflows. No paid asset or unverified redistribution grant was used.

## Measured review

Chrome 158.0.8127.108 rendered 960 × 540 frames at quality 2, DPR 1. The WebGL2 adapter reported an AMD Radeon RX 7900 GRE via ANGLE D3D11. WebGPU identified AMD. These are local measurements, not a prediction for a 3060. Both builds use the same fixed scene inputs and geometry hash, including all fourteen advertising slots. A warm-up of 30 renders precedes 150 measured frames per horde size. The harness waits for GPU work each sample. Frame means include simulation, submission and completion. Animation is the CPU pose batch within simulation. One paired run is evidence of cost on this host, not a confidence interval.

| Actors | Mean ms, production → review | p95 ms, production → review | Animation ms, production → review | Review frames/s |
| ---: | ---: | ---: | ---: | ---: |
| 25 | 12.795 → 13.193 | 16.4 → 17.1 | 0.245 → 0.316 | 75.8 |
| 50 | 13.033 → 13.214 | 16.1 → 16.5 | 0.389 → 0.473 | 75.7 |
| 100 | 15.840 → 15.213 | 19.9 → 18.2 | 0.734 → 0.740 | 65.7 |
| 200 | 19.207 → 19.459 | 23.2 → 23.8 | 1.159 → 1.284 | 51.4 |

Each exercise has 300 simulation ticks at 60 Hz. Normal footage uses every second tick for four seconds. Slow comparisons hold each frame twice. First-person sequences run at 24 captured frames/s. The fixed script and initial conditions match. Contact outcomes can diverge. For example, the plaza run ended with 59.64 health on production and 67.05 on review. Additional playtesting is appropriate before release.

| Observation | Production | Review |
| --- | ---: | ---: |
| Walk peak knee travel per tick | 8.14 cm | 3.96 cm |
| Walk peak change in knee displacement between ticks | 7.82 cm | 2.08 cm |
| Run peak knee travel per tick | 13.80 cm | 10.22 cm |
| Run peak change in knee displacement between ticks | 14.58 cm | 5.29 cm |
| Injured peak knee travel per tick | 8.92 cm | 3.73 cm |
| Walk / run p99 local joint rotation per tick | 7.10° / 18.69° | 5.93° / 14.95° |
| Walk / run peak head excursion | 1.47 / 2.40 cm | 0.84 / 1.72 cm |
| Walk / run median near-floor displacement | 0.58 / 0.35 cm | 1.64 / 0.92 cm |
| Walk / run median locked displacement | 0.99 / 0.00 cm | 1.12 / 0.59 cm |
| Walk / run p95 clearance | 7.26 / 27.21 cm | 8.74 / 26.52 cm |
| Sedan p99 sole penetration | 2.52 cm | 1.95 cm |
| Climb p99 sole penetration | 0.71 cm | 1.66 cm |

The walk trades some near-floor stability for a rolling foot and smoother knee. Both medians remain below 2 cm. Peak change is the magnitude of a second difference of the root-relative knee position. It detects abrupt changes and also counts expected rapid movement. Median displacement tracks sole vertices across a window, so even a legal roll can move the measured centroid. It is not valid as a slide measurement for deliberately trailing prone feet or airborne intervals. Review p95 palm-proxy target errors were below 0.01 cm in the flat crawl, 0.27 cm on the wall, 0.03 cm on the sedan and 0.03 cm on the low barrier. The metric compares the solved proxy to the planned point during full grip only. It cannot prove mesh contact, finger placement or absence of penetration.

The inherited 54 checks passed. The added tests compare knee peaks, flexion and supported hand targets. The seven breeds passed controller and 14 legacy-clip matrix checks in both backends. All 11 source selector entries were exercised. Six 300-tick traces matched across WebGPU and WebGL2 at the recorded precision. The 42 gameplay checks passed in each backend, including the dodge, obstruction, interruption and commitment tests.

### Remaining visual risks

Camera review led to several additional passes. A wider runner swing looked like palms facing the sky. Overcorrecting crossed the chest. Local forearm roll now preserves the hand path. An early foot curve lowered the knee peak but moved the low shoe more than 5 cm. The revised curve retains more time near each anchor. Another pass fixed a folding knee on the sedan and reinitialized the contact clock on dismount.

Fast climbs still have sharp knee motion, particularly near the crest. The turn and rough-surface near-floor medians are about 3.08 and 2.58 cm. A tackle can move the foot 15.45 cm in one simulation tick. A more complete contact rig would add hands, toes and independent clavicles. Crawling uses a forearm alignment pole, knee height and palm constraints rather than a friction solver. The fall approximation cannot drape a body around arbitrary geometry. Near-field review on the target PC, additional contact-specific captures and collision tagging for real wrecks are the next priorities.

## Reproduction

Use Node with Playwright and Chrome, Python with NumPy, and fresh output directories. Record production with the expanded test harness against the production checkout before applying the runtime edits. Use the list of shared scene names when collecting a reference. Repeat on the review checkout. For the original build, omit newly introduced exercise names. In the following commands replace `review` with the appropriate tag for each pass.

```sh
node test/motion.cjs review movie
node test/motion.cjs review-ui ui
node test/motion.cjs review-live live
node test/infected.cjs review/gameplay webgpu 2 clips
node test/infected.cjs review/test-webgpu webgpu 2 check
node test/infected.cjs review/test-webgl webgl 2 check
node test/infected.cjs review/perf webgpu 2 bench
python test/motion_metrics.py current review
python test/motion_acceptance.py review
python test/biomechanics.py current review
```

Set the environment variable `API=webgl` to exercise the fallback motion lab. Run the two horde benchmark passes separately with other capture and encoding processes idle. The recorded [benchmark](test/perf/realism/Locomotion-Performance.csv), [gait](test/perf/realism/Locomotion-QA.csv) and [biomechanics](test/perf/realism/Biomechanics.csv) tables retain individual measurements, including regressions.
