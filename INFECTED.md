# Neon Quiver / Infected review

## Hunting and sound update

Watch the shoulders. A walker that straightens, cocks its head and takes a short breath is about to rush. Turning away after making eye contact releases the hold early. It will also move on its own. Other walkers drag one foot, veer off line or reach forward without stopping. Runners either cut to one side or dip low before accelerating. A brute plants its weight before pushing forward. Crawlers pull in uneven pairs.

Each individual keeps its own approach and vocal pitch. The extra steering requires sight, ground support and space outside attack range. The diversion checks the local navigation map, ground and a clearance ray. A freeze, stun, knockdown or hit interrupts the approach. The existing collision solver, attack slots, locked swing direction, damage values and spawn budget remain in force. Changes to arrival times can still change a fight.

Listen for a short intake from behind, a gargle as a spitter winds up and a sharp cry at the start of a runner tackle. Shoes and dragging hands make sound when the animation plants them. World geometry muffles voices at onset. Calls follow the infected while impacts stay on the ground. The mixer allows up to four recorded voices plus four foot or hand contacts at a time, with attack sounds taking priority over background calls. The existing SFX and master sliders apply.

Four breeds have a sound of their own between attacks, so a pack can be counted by ear. A runner pants: three hoarse breaths in and out, and about twice as often as anything else speaks. A spitter gargles, its voice forced up through fluid at about seventeen bubbles a second; the same sound, louder, is the warning before it spits. A climber chitters its teeth on the ground and as it starts up a wall, with almost no voice. A screamer keens, a thin wavering note with no chest under it. Walkers, brutes and anything crawling keep the rasp, bellow and rattle they had, and every other attack warning is unchanged. Each breed's throat still shifts every take: 0.78 for a brute, 0.86 for a spitter, 1.08 for a runner, 1.12 for a climber, 1.14 for a screamer, 0.85 for anything on the ground.

Dying is heard. A body shot ends in a cry that breaks, drops into the chest and runs out as breath, at the breed's own pitch; the Warden's is the same cry at a little over half speed. A head shot, or a missing jaw, leaves only a wet catch and the air going. Nothing comes from a body with no head, or from one frozen through. The breath takes the body's voice whatever it was saying, follows the mouth to the ground and is the only sound a dead one makes. A murmur elsewhere never costs the sound of a kill, but an attack warning still outranks it. When several die in one frame the nearest is heard first and the next nearest a tenth of a second later; no more than two are heard dying at once, and they count towards the four voices.

The first 30 edited takes share a single mono file per codec, about 182 KiB in Ogg or 378 KiB in MP3. The breed and dying takes are 19 more in a second file, about 115 KiB in Ogg or 252 KiB in MP3, which decodes on its own: until it has, the nearest take on the first file stands in. A browser loads one version of each. The eight raw pain cries are no longer fetched at all, which saves about 120 KiB. Rebuild with the bundled audio as described in [the credits](sounds/CREDITS.md). Run `python tools/make_infected.py` with NumPy and FFmpeg installed, or `blender -b --factory-startup --python tools/make_infected.py` with no FFmpeg, then `python build.py`. The game includes the finished audio. [tools/voice-audition.html](tools/voice-audition.html) plays every take on its own, with the old and new sound of each breed side by side.

### Checks for this update

From the game root, with Chrome and Playwright installed, run the following commands. Replace `webgpu` with `webgl` to check the compatibility renderer.

```sh
node test/infected.cjs build/contact webgpu 2 check
node test/rebirth.cjs build/hunt webgpu test test/hunt.cjs
```

The second suite records approach speeds, lateral movement, turns, interruption and recovery, attack commitments, cue cadence, muting and a stereo offline mix. The older combat test now checks all 16 in-world sign placements, including the two added with Station and Nexus.

### Short combat timing

Chrome 159 on an AMD RDNA 3 adapter, WebGPU, 1920 × 1080 High, Rain Noir. The baseline was `fbac5ee`. After 126 warm frames, each plaza run measured 360 browser frame intervals with the audio context running, music off and health replenished. Each frame advances the simulation by 1/60 s. The view turns through the group. These are brief checks on a display limited to about 60 Hz. They do not measure input latency, long sessions or slower hardware.

| Infected | Original FPS | Updated FPS | Original step | Updated step | Updated worst frame |
|---|---:|---:|---:|---:|---:|
| 36 | 59.88 | 59.88 | 0.75 ms | 0.82 ms | 16.9 ms |
| 48 | 59.88 | 59.88 | 0.85 ms | 0.85 ms | 16.9 ms |

To repeat in PowerShell, use `$env:H='1080'`, `$env:LOOK='noir'`, then `node test/rebirth.cjs build/audio-perf webgpu test test/hunt-perf.cjs`. Set `ORIGINAL` to the older game folder to run the same harness against it.

### Look pass timing

The same adapter, WebGPU, 1920 × 1080 High, Rain Noir, 36 infected. test/horde-ab.cjs loaded the previous build twice and this one once in one Chrome and gave each a turn of 12 measured frames per round, 30 rounds a scene. The second copy of the previous build is the noise floor. `close` is a new scene: the 36 in six rows from 2.4 m to 9.9 m, so their shading fills the frame. `fight` is the near block under arrows and blasts. Each cell is median CPU ms (step and draw submission) / GPU ms.

| Scene | Previous build | This build | Previous build again |
|---|---:|---:|---:|
| close | 6.67 / 6.69 | 6.85 / 6.73 | 6.82 / 6.73 |
| near | 6.60 / 5.96 | 6.79 / 5.99 | 6.77 / 6.01 |
| fight | 7.11 / 6.81 | 7.27 / 6.83 | 7.28 / 6.82 |

This build sits inside the spread between the two copies of the previous one in every scene, and draw calls and shader programs are the same. The bleeding is skipped per draw for a body with no wound. With it running on all 36, the close scene took 2.5% more GPU time (6.88 against 6.71 ms), which is the ceiling for a frame full of wounded bodies. To repeat: `node test/horde-ab.cjs out.json webgpu before=<previous root> after=. control=<previous root>` with `SCENES=close,near,fight` and `ROUNDS=30`.

### Second moves timing

The same harness and settings as the look pass, the look build twice and this one once, 30 rounds a scene. CPU / GPU milliseconds per frame:

| Scene | Previous build | This build | Previous build again |
|---|---:|---:|---:|
| close | 6.86 / 6.74 | 6.80 / 6.76 | 6.91 / 6.76 |
| near | 6.70 / 5.98 | 6.79 / 6.00 | 6.81 / 6.01 |
| fight | 7.23 / 6.82 | 7.28 / 6.82 | 7.36 / 6.82 |

The tackle, the throw and the ankle grab add no draws, textures or shader programs (224 before and after), and this build sits inside the spread between the two copies of the previous one in every scene.

## Previous infected review


The local zombie-overhaul branch starts at graphics-overhaul commit 74aa89a. The production entry points are index.html and game.js. Run `python -m http.server 8000` here and open [the local game](http://localhost:8000/). Rebuild from src with `python build.py`.

## What changed in play

Watch the walker in the first five seconds of Infected.mp4. Both arms opening signal a grab. One shoulder winding back signals a cross-body rake. Step across the runner’s line once it crouches, leave the brute’s overhead path, or jump the crawler’s reach. A grab slows movement to 38% while connected. A hit on the captor, jumping clear, breaking contact or the end of the hold releases it. The hook and bow remain usable. The last five seconds show a 45-body rush.

A grab that is not broken now becomes a bite (src/strikes.js, `BITE`). The grab itself still does 65% of a swipe. The walker then pulls itself in, rears its head back with the jaw open and bites after 0.62 s (0.84 s on Assisted) and again 0.86 s later, each for 85% of a swipe, and lets go 0.3 s after the second. While the teeth are coming the player keeps 22% of their speed and the body is hauled after them at up to 1.4 m/s, so backing away on foot does not work. A jump or an arrow in the captor ends it at once, and turning to sprint clear gets away after the first bite; the prompt under the sight names the jump and its bar runs down to the next bite. A walker that loses its grip early pitches forward and pays the same balance penalty as a miss.

Hits now move the body and the view (src/game.js `hitReel`, src/camera.js `CAM_KICK`). The view is wrenched away from the side the blow lands on and springs back in about half a second; the Steady camera keeps a fifth of it and aim is never changed. A Brute's maul throws the player back about 1.1 m, a Runner's charge 0.8 m, a Climber's pounce 0.65 m and the Warden's slam 1.25 m. Bites and heavy hands leave beads of blood on the lens, drawn through the same optics as the rain and gone in about three seconds.

A Screamer's pack shows what it has been given: for the six seconds of extra speed and damage the eyes burn its violet, motes of the same colour lift off the body, the head ticks, and the three nearest the player snarl back one after another (`ROUSE`, `screamPulse`). test/grapple.cjs times all of the above at 30, 60 and 120 Hz.

No two of them are the same person any more (src/infected-look.js, `INFECTED_LOOK`). A breed has one scan and the walkers three, so a street of walkers was the same man in the same charcoal suit. Each body now draws a cast from its seed: a dye for the dark cloth above the waist and another below (a walker's suit keeps both about six times in ten), a tint for the light cloth (shirt, vest or apron), a hair or helmet colour and a complexion. They are multipliers over the scan's own albedo, so its seams, grime and wear carry through, and no complexion takes more than half the light off a face that has to be read at night. Brutes, the Alpha and the Warden are told apart by their armour and stay as scanned. The Spitter, Screamer and Climber vary in complexion only, so a breed is still recognised by its colouring.

They also carry what happened to them. About four in five have old blood on them, up to three dried patches placed between joints of the unposed scan (`LOOK_SITES`: forearms, shoulders, flanks, belly, back, thighs, shins, throat), and about four walkers in ten have fed: dark blood from the lips down the chin and onto the chest, in runs of a seeded length.

An arrow wound bleeds (src/traces.js `bindWound`, `syncSeep`, `SEEP`). Each of the three wounds a body keeps is recorded where it went in on the unposed scan, with the direction gravity ran over that surface at the moment of the hit, so the mark stays on the skin through every animation and needs no texture. A soak spreads round the entry, to about 5 cm on skin and 11 cm on cloth, and a run creeps down from it over about ten seconds, about 35 cm on bare skin and up to half as far again on a body near death, with a thinner thread beside it. It is bright and wet for five seconds, dries dark over the next twenty-two and stays. Plate does not bleed, and a run stops lengthening when the body dies, since down is no longer down.

Health shows before the kill (`infectedHurt`). Nothing changes for the first quarter of health lost. From there to 85% lost, a body folds forward over its wounds, hangs its head, leans to its weak side, lets its arms drop and sways: a walker fully, a runner about half and a brute a little less (src/rig.js). The captured limp is mixed into its walk (src/gait.js), and near the end blood comes up at the mouth. Speed, reach and damage are unchanged. It is a tell, not a penalty. test/infected-look.cjs checks the casts over 400 seeds per scan, that a crowd of different people is still one shader program, where each wound is bound and how it grows, dries and stops, and the posture.

Three breeds have a second move (src/strikes.js `TACKLE`, `HEAVE`, `CLUTCH`; src/game.js `FLOOR`). Each has its own tell and its own way out, and the death screen names both.

A Runner tackles prey that is leaving. Standing still or stepping aside still gets the two-handed shove. Backing away at 2.4 m/s or more (a walk backwards, even with the bow drawn) gets a dive at the legs instead: it throws its arms wide, drops under its own shoulders and aims 0.45 s ahead of where its prey is. It is held until that point is inside the dive's reach, so it no longer shoves short at someone retreating. A hit does about 60% of a charge and puts the player on the ground for 1.15 s: the eye drops 0.98 m in a fifth of a second, the view rolls with the fall, a drawn arrow is let down, and the legs give 16% of their speed with no jump or sprint until the body is most of the way up. The bow can be drawn again at once, from the ground. The Runner ends face down whether it lands or not and needs 1.45 s to get up, which is about 0.6 s after the player when it hit and a free shot at a still body when it missed. A jump as it dives clears it (it passes under anything 0.45 m off the ground), and so does a step to the side.

A Brute lifts and throws on every third strike (which of the three comes first varies with the body, so one Brute in three opens with it). The arms open low and wide instead of going overhead, and stepping back out of them costs it its balance as a missed maul does. Caught, the player takes 30% of a maul, is lifted 0.56 m in 0.42 s and held at arm's length for 1.1 s in all, then thrown the way the Brute faces at 9.5 m/s, about 4.3 m. The landing does the other 70% and floors the player for 1.05 s, so a throw costs exactly what a maul costs, plus the ground. Nothing the legs do matters off the ground; the prompt under the sight reads SHOOT IT and its bar runs down to the throw. Any arrow in the Brute opens its hands (a release needs a fifth of a draw), and so does the grapple hook. The hands only take hold of someone within 60 degrees of straight ahead, and draw them in at 6 m/s at most: a wide arm that clips a player standing beside the Brute is the 30% blow and nothing more.

A crawler takes an ankle on every other strike, and half of them open with it. Both hands close on the boot for 45% of a swipe and root the leg (7% of speed, the body hauled along at 0.6 m/s). The eye is pulled down towards it for 0.3 s, to about 65 degrees below level (half as fast on the Steady camera): this is the one hit that moves the aim itself, because the thing is below the frame and has to be seen, and the aim is the player's own again after that third of a second. The head rears and bites the shin after 0.95 s (1.28 s on Assisted) for 80% of a swipe, and the hands open 0.4 s later. The jump that breaks a walker's grab kicks them off.

The pack reads all of this (src/zombies.js `MELEE.press`). While the player is in a mouth, in a Brute's hands or on the ground, the second row closes three quarters of its waiting gap, about 0.3 m, and steps back out when the player is up. They still wait for a slot before striking. test/second-moves.cjs times the three moves, their counters and the pack at 30, 60 and 120 Hz.

Comparison.mp4 pairs seven seeded scenes. The plaza starts at 0 s, running tackle at 6 s, sidestep at 11 s, leg hit at 16 s, walker at 21 s, brute at 26 s and crawler at 31 s. In the sidestep scene the player finishes at 92 HP versus 76 before. In the plaza the change is larger, 69 versus 34. This warrants a wave balance review. The old back row could hit without a slot, the front row gained up to 64% extra damage from waiters, and a committed swing could turn with a dodging player. All three advantages were removed.

Both videos use the actual Chrome canvas at 960×540, 24 captured frames/s, two fixed 1/48 s steps per image. They omit sound and the separate HTML HUD. The added captions and HP come from simulation traces. The harness positions the player and spawns enemies, injects controlled leg hits and fires test projectiles. These are scripted interactions, not manual runs. Seeds, timing and starting positions match between builds. Subsequent random calls and trajectories can diverge. The standalone demonstration also uses a closer field of view for recovery and special arrows.

## Audit and design

The base game already had per-breed acceleration, braking, turning and grip, a shared distance field, local separation, attack slots, multiple walk and run clips, hit springs, leg damage, crawling, wall pins, corpse physics and elemental effects. The seven breeds share a retargeted skeleton with a procedural fallback. The renderer already pools rigs, caches bone uploads and lowers pose frequency in the distance. The audit found that repeated starts reset looping clips together, climbers could rise away from the wall, and melee checked a single distance threshold at a fixed time. The recordings confirmed tracking through sidesteps and the same basic arm movement on different attackers.

- **Combat** in src/strikes.js uses five timed procedural variations on the shared attack clips. A smooth forward step runs through the existing collision solver. After posing, the elbow-to-fingertip segment and leading hand sweep test against a vertical player capsule during the active window. Two world rays reject cover. A per-swing latch prevents repeat damage. A frontal gate, lock on commitment, interrupt window, recovery, approach slots and up to three overlapping windups limit pressure. Cryo and stun can cancel commitments. A simpler proxy works when the rig fails to load.
- **Movement** in src/stride.js and src/rig.js blends seeded loop starts, uneven strides, lateral lean, delayed shoulder and head reactions, side-specific limps, a knee collapse and rise, and bounded terrain response over the authored clips. It samples the previous foot location within 12 m. Walkers and runners stalled at low obstacles can lift onto a clear top up to 1.46 m higher. The climber approaches a wall face, scales it, perches and launches on a fixed ballistic course. Its descending body capsule checks contact. The spitter commits to an aim point and acid stops at world geometry. The screamer retains its pack buff and uses contact melee. The Warden retains its drop, roar, summons and area slam, with a cover check.
- **Perception** in src/instinct.js records sight and investigates bow releases, arrow impacts, explosions and nearby sightings. A brief lateral search gives way to the shared pursuit field so lost enemies can still finish a wave. The field remains a player-directed fallback. Hearing uses distance and individual sensitivity. Local avoidance includes burning patches. Runner groups choose complementary lanes. Steering reuses results beyond 24 m, distant sight updates slow down, and walkers behind the camera beyond 12 m get half-rate poses. Close attacks retain simulation-rate poses.
- **Encounters** keep the wave count, boss schedule, mutators and existing spawn point selection. A spawn-time sample considers HP, arrows, recent damage, nearby enemies and commitments, shots over time, speed, district, wave and elapsed time since a peak. Pressure triggers a short respite with longer intervals and fewer runners. The director never adds a catch-up wave or increases damage.
- **Districts** reuse existing meshes. Industrial clothing appears in the yard, docks, refinery and freight line. Market vendors and runners, heavy industrial encounters, more lateral approaches in the Warrens, flooded Metro crawlers and crouched sleepers in the gardens and freight line change encounters. The suburbs favor civilians and the plaza keeps the mixed population. Sleepers wake from nearby sound, proximity, injury or a timeout. This is a walker variant. No new enemy class, purchased model, external animation pack or paid service was used.

## Verification

Chrome ran 42 checks each on WebGPU and WebGL2. All passed. Coverage includes contact, locked yaw, dodge, interruption, jumping, wall blocking, a narrow corridor, a 1.1 m mantle, recovery, climbing and pouncing, acid cover, perception, dormancy, director relief, standard ammo and all six active special arrows, first-wave budget, intermission, Warden arrival and kill. The obstacle tests add temporary collision boxes in the test browser. The boss test advances wave five and applies a test kill. It does not play an entire campaign.

All ten district reference points shared a connected component on the static navigation mask. Stable geometry and ad transform hashes matched between the two WebGPU builds, with 14 signs registered. The live pursuit field is intentionally bounded to 135 m. No ad requests went outside the local harness. No external campaign delivery, long-session progression, every street crossing, or manual input device was validated.

With Chrome, Node and Playwright available, run these commands from this directory. The harness serves files through local Playwright routing. The check mode exposes test helpers only in the intercepted browser response.

```sh
node test/infected.cjs ../verify-gpu webgpu 2 check
node test/infected.cjs ../verify-gl webgl 2 check
node test/infected.cjs ../capture webgpu 2 all
node test/infected.cjs ../details webgpu 2 showcase
node test/infected.cjs ../timing webgpu 2 bench
```

Set ORIGINAL to a checkout of 74aa89a for the comparison capture or benchmark. It supplies the previous index.html and game.js against the unchanged shared assets. Use separate output folders. Raw trace rows contain frame index, player HP, then one array per enemy containing breed, state, attack name, normalized attack time, x, z and hit latch. Older builds set that latch even on misses.

## Performance

The isolated WebGPU run used Chrome 158.0.8127.108, High, 960×540, fixed resolution and rain. Chrome reported AMD for WebGPU and a Radeon RX 7900 GRE via ANGLE for WebGL2. This does not establish performance on a Ryzen 5 5600X and RTX 3060. Each seeded plaza stress scene placed approximately one runner per three walkers on a spiral around the player. Some actors were offscreen. The 50–200 cases exceed the usual 48-enemy wave cap. Each sample included one simulation step, rendering and a wait for GPU completion. Thirty frames warmed each case before 150 measurements.

| Active | Before mean / p95 ms | New mean / p95 ms | New FPS equivalent | New step ms | Chrome CPU % | GPU world ms | JS heap MiB |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 25 | 12.87 / 16.4 | 12.90 / 17.3 | 77.5 | 0.46 | 112.3 | 3.25 | 406 |
| 50 | 12.87 / 15.5 | 13.36 / 16.4 | 74.9 | 0.62 | 96.8 | 3.56 | 417 |
| 100 | 15.06 / 18.9 | 15.40 / 19.3 | 64.9 | 0.96 | 93.4 | 4.13 | 423 |
| 200 | 18.98 / 24.0 | 19.86 / 24.4 | 50.4 | 1.85 | 92.0 | 4.97 | 465 |

FPS equivalent is 1000 divided by mean frame time. This is a throughput test without display pacing. Only the 50-body case met 16.67 ms at p95 in this short isolated run. None of the 600 measured new frames exceeded 33.33 ms. The slowest took 29.9 ms. The added simulation cost was 0.42 ms per step at 200, and total mean frame time increased about 4.6%. The game still spends much more time outside the simulation step than inside it.

Horde.csv labels the sequential benchmark-only runs soloBefore and soloAfter. The earlier original and after rows followed the recording runs while compatibility tests were also running. Those means reached 20.82 and 22.27 ms respectively at 200. Measurements.json includes both sets of individual times, pass accumulators, checks and recording traces. Chrome CPU uses aggregate process CPU seconds divided by elapsed seconds, with one logical CPU equal to 100%. Heap is a browser estimate at the end of each test. It excludes VRAM and native allocations. The GPU column uses asynchronous timestamp samples for the world pass and may include warmup. Windows GPU utilization counters were unavailable, so whole-device GPU utilization is unknown. WebGL2 was tested for functionality only.

## Remaining work

1. Play longer runs on the target PC, capture actual presentation intervals, GPU utilization and memory, and profile multi-pass skinning at 1080p. Compare more seeds before retuning the director or attack slots.
2. The rig uses damped reaction springs and a timed collapse. It lacks a constrained rigid-body ragdoll. Knee compensation approximates contact without full foot locking. The runner can dip below the first-person view during the closest part of a tackle. A dedicated planted root-motion clip and hand targets would help.
3. Validate individual car shapes and high ledges across the city. The mantle uses collision tops and clearance checks, with no authored handholds. Narrow furniture, crowds, raised platforms and changes of elevation can still cause sliding or clipping. The existing stall relocation remains the last resort.
4. Expand sensory tests to irregular cover. The search uses one local detour and can revert to the shared field when occluded. Dedicated feints, additional enemy meshes and a separate new breed remain future options. The current priority was improving the seven existing breeds.
