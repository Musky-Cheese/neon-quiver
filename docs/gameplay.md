# Rebirth gameplay regression

## Petrochem follow-up

The [updated WebGPU run](petrochem-tests.json) passed the seven gameplay groups and all 35 input routes. Eight new routes cover two control room approaches, the haul road, tank farm, pier, delivery bays and both spiral stairs. Both climbs ended at 11.63 m. Pursuit tests reached the player inside each door and on both storage roofs with no measured jumps over two metres between steps. A visibility test hid all ten day tanks, verified that the renderer removed all twenty plates, and restored the models and collision heights on reset.

The WebGL2 check covered ten snow views of the same art before the final control room floor tag and navigation field split. It did not rerun the entire gameplay suite on that backend. The results below describe the earlier build.

## Initial Rebirth review

**All seven automated test groups passed on both WebGPU and WebGL2** in Chrome 158.0.8127.108 on AMD RDNA 3 at 1280 × 720, High, Full Neon. The test used the review build with 3,173 collision boxes and 24,228 walkable navigation cells. The browser reported no page or console errors.

[WebGPU details](publish-gpu.json) · [WebGL2 details](publish-gl.json) · [Performance methodology](benchmarks.md)

Both backends completed all **27 continuous route checks** including the initial walk from spawn, cross-district links, a two-door Metro return to dry ground, overpass, elevated tenement path, ship crossing, open cottage and helipad. Each starts at a known point. A bounded turn rate and forward key input drive the route until each waypoint is reached. Separately, geometry tests passed 160 rail runs, 192 Warrens runs, 22 commerce walks, 19 pursuit probes, 61 procedural mesh checks, harbor boundaries and vehicle contacts.

The first WebGL2 attempts exceeded a 120-second boot deadline. With the wait extended, a stationary uplink check on one run earned no reward. The original check did not log whether the character died or was forced away. The revised objective fixture replenishes its health once per second while holding the ring. The pursuit checks still require actual damage. The WebGL2 run completed five waves in 448.4 simulated seconds, with scripted enemy removal. The WebGPU run is detailed below.

## What ran

| Area | Evidence from the WebGPU run |
| --- | --- |
| Five complete waves | The simulation ran for 27,096 fixed steps at 60 Hz, or 7 min 31.6 s, including all five intermissions. The Warden landed in wave 5, took damage and was defeated. Wave 6 began with the player alive. |
| Movement and grapple | From rest, the player covered 5.04 m walking and 7.81 m sprinting in one second. Crouch reached 99.9%. Jump height was 1.03 m outside and 0.08 m under the carriage ceiling, with a grounded landing in each case. The Warrens grapple flew, reeled and released, moving the player 35.2 m horizontally. |
| Armory and combat | The test bought and equipped each of six specials with seeded scrap, then checked full draws, one unit of ammunition spent and projectile effects against two stationary brutes. Standard dealt 52 damage. Blast and Piercer hit both targets, Cryo chilled, Splitter released three bolts, Shock chained and Tracer marked its target. |
| Supplies and advertisements | All 23 caches granted 10 standard arrows and 15 HP, then entered cooldown. All 11 terminals registered a nearby player during intermission. Five billboards and 11 terminal signs had assigned ad surfaces. The Armory sponsor card contained artwork and had a nonzero width. |
| Field objectives | Uplink, supply drop, bounty and nest objectives each spawned on a walkable cell near the Nexus test start, cleared and paid scrap. |
| Minimap | The test sampled the rendered HUD at the projected position of every terminal while facing north and west. All 22 markers matched. The upper-floor map showed the turquoise overlay in both Nexus and the Warrens. |
| Elevated pursuit | A single walker started on the ground, reached each of the five targets below and damaged the stationary player. No horizontal movement exceeded 2 m in a single tick. |

| Destination | Height | Time to first damage |
| --- | ---: | ---: |
| Nexus first landing | 4.2 m | 11.80 s |
| Nexus second landing | 8.4 m | 15.30 s |
| Nexus roof | 12.6 m | 23.15 s |
| Warrens gallery | 3.3 m | 6.97 s |
| Warrens bridge | 6.6 m | 16.50 s |

## Scope and limitations

These checks are automated. Playwright serves local files, seeds randomness and advances the game simulation directly. The wave test renders a sample every ten simulated seconds and uses the game's test hooks to remove enemies after six seconds and damage the boss after landing. The 110 kills include scripted removals. The run verifies progression and state stability. It cannot establish combat balance, sustained frame rate or whether a player can survive all five waves unaided.

Individual tests position the player near an interaction or at the start of a route. The objective tests place the player near the objective, trigger the bounty kill directly and accelerate shots at the nest. The minimap overlay check detects color coverage and leaves exact geometry alignment for visual inspection. Ad assignments alone cannot establish visibility from every angle. The separate live WebGPU check used the visible Play button and W key. Chrome acquired pointer lock and the player advanced 3.26 m with no page or console errors. The same run cycled Performance at 75%, Ultra at 100%, High on Auto, Performance at 85% and High on Auto again. The preview preserved the temporary Full Neon look. Manual mouse feel, sound mixing, mobile devices and a continuous human playthrough remain unverified.

The [walking route checks](../test/rebirth-routes.cjs) cover longer paths, interior traversal and connections between districts. [Visual review](visual-review.md) records separate observations from game captures.

## Reproduction

Run from the repository root with Chrome installed, Node.js able to resolve Playwright and the built `game.js` present.

```sh
node test/rebirth.cjs ../qa-webgpu webgpu test test/rebirth-play.cjs
node test/rebirth.cjs ../qa-webgl webgl test test/rebirth-play.cjs
```

After startup, each folder receives `test-meta.json` with the backend and browser information and `play.json` with the individual checks, pursuit traces and wave statistics. A failed check or browser error sets a nonzero process exit code.
