# Neon Quiver · Overcharge

Local review branch `neon-quiver-overcharge`, based on Aurora `0f2cc8c`. No publication or deployment. The bundled game uses the existing Three r186 WebGPURenderer and TSL graph. Node and Blender are not runtime dependencies.

## Play and compare

Run `python tools/review.py --port 58941` at the repository root. Open [Full Neon](http://127.0.0.1:58941/?look=neon) or [force WebGL2](http://127.0.0.1:58941/?look=neon&gpu=webgl). The server binds to loopback. Select High and 100% for the measured setup. Press N to start the first wave. Visit a terminal between waves to inspect and purchase upgrades. For development, use `python build.py` to regenerate both deliverables after changing `src/`. The review build was generated with Blender 5.2's Python executable.

Run `python -B tools/vfxlab.py` to use the separate developer lab. For A/B playback pass `--compare` and the path to a trusted built directory extracted from `0f2cc8c`. The lab runs both copies locally. Camera distance, Look, quality, weather, gear, level, rate and single-step controls are available. The lab is excluded from the public game. The companion review page and media are outside the repository to keep the game download small.

## What to review first

1. Stand south of the plaza and turn back toward the shops. Compare the display cases in Pawn + Chips, the cooler and shelves under OPEN 25H, and the lanterns, steam station and fabric at ramen. Look at the bar and café signs too.
2. Follow the south avenue past the suburban houses to the garden. Compare the lane and both sides of the old cherry intrusion. Check the aurora in clear weather and during a storm.
3. Inspect the eight supply profiles, the terminal, the cache, the cargo drop and the held equipment. In the Armory use the arrows or mouse, expand a module, buy an upgrade and fill the quiver. The sponsor card remains in the terminal.
4. Try the barrel, stack, infection, chain discharge, ice and impact scenes in the lab. Compare a single frame with the motion. The High and Ultra presets carry more secondary particles. The combat rules and original input cycle remain in place.
5. Review [startup and frame costs](docs/overcharge-performance.md) before a release decision. High WebGL2 is substantially faster on the test PC. **Ultra WebGL2 still has a long first-draw wait.** Leave it under review.

## Lighting and interiors

The Full Neon profile uses shop .65, neon .68, sign .71, bloom .46, threshold .68 and exposure .96. Its brighter local emitters, glossy wet surfaces, streaks and halation amplified repeated source contributions. There were overlapping physical fixtures, automatically extracted luminous boxes, billboard light and broad luminous faces. The last group included an opaque luminous refrigerator front hiding products, the pawn counter backing and high-emission ramen details. Sign cards compounded lettering and scene glow. Changing global exposure would also affect the sky, street and enemies.

`src/city.js` tags room and canopy emitters at construction. `src/shopfronts.js` supplies store-specific gains. `src/r3.js` applies the corresponding color to the local pool and the clustered complement, scales extraction before ranking and caps tagged room bounce reach at 5.6 m in Full Neon. Longer bounds congested the clustered list, producing rectangular patches on the convenience-store ceiling. The revised OPEN 25H sign uses an opaque face and one HDR glow. The lettering is intentional.

| Store | Direct fixture | Automatic bounce | Canopy | Sign | Sign light |
|---|---:|---:|---:|---:|---:|
| Pawn + Chips | .87 | .17 | .49 | .78 | .46 |
| OPEN 25H | .77 | .11 | .43 | .76 | .33 |
| Ramen | .87 | .24 | .47 | .79 | .39 |

These are local multipliers in Full Neon. The other Looks bypass the multipliers. New fixtures, geometry, boards, emissive faces and product materials are shared, so the other five Looks also change locally. No preset in `src/theme.js` was altered. The [matched measurements](docs/overcharge-lighting.csv) use identical camera inputs, rain, 1280 × 720 and High for each pair. All three RGB channels must reach 245 in the central 640 × 355 area at (325,155). This screen-space diagnostic includes the equipment and highlights. It cannot establish absolute light energy. Interior near-white counts fell from 203 to 0 in Pawn, 28,194 to 1 in OPEN 25H, 2,592 to 0 in ramen and 3,830 to 0 in the bar. Median and 99th-percentile display luma are also recorded.

The new kits include electronics, cameras, bench displays, products and checkout equipment, cookware, stools, noren and lanterns. A second pass added a legible radio sign, equalizer and coffee menu after the independent reviewer flagged blank luminous panels. Weather work covers streaks, wind, ground splashes, wet ripple variation and moving, merging lens shapes. Lens merging is a visual approximation. The weather state machine, progression, district boundaries, established enemies, animation clips and sponsor inventory remain in use.

## Placement audit

The offending trees were yard placements. A ±9 m offset could put trunks inside the next house row. The three affected cherry centers were approximately (16.83,125.23), (−29.13,134.07) and (−17.10,127.85). Reserved grass beds are tested against structures and neighboring crowns. Nearby forest placements were also corrected. The new cherry centers are (10.6,134), (−10.6,134) and (−10.6,124). The test records branch vertices and expands flower cards before batching. Other trees use a conservative radius. There were 20 candidate tree/house pairs in the original and zero in the new survey against 32 homes. These are overlap pairs, not 20 distinct trees.

The [placement record](docs/overcharge-placement.json) also checks 290 cherries, 58 mesh tree locations, 107 selected shrubs, nine car spots and 34 supplies against large ground-level solids. No final centers in those groups were inside them. The sign-center screen returned 29 candidates. It counts intentional mounting and background structures. Those candidates remain for individual visual review. The survey cannot prove the absence of every floating prop, clipped sign, sunken chair or decorative mesh/collision discrepancy. Thirty-five physical routes, including both tank stairs, the overpass, clinic, bridge, freight and cottage, passed. The solid-box count stayed 3,849. Walkable navigation samples changed from 24,148 to 24,130 with local prop placements.

## Verification

[Raw regression results](docs/overcharge-qa.json) and [shader coverage](docs/overcharge-coverage.json) accompany the [independent critique](docs/overcharge-critique.md). The critic reviewed all 66 final WebGPU views. The director also checked the integrated shop, tree, storm, pickup, fire, combat, terminal, lab and fallback captures. These are developer-run scenarios and simulated keyboard and mouse input. No external ad clicks or production requests were part of the tests.

- Both backends passed movement, sprint, crouch, jump, grapple, five infected pursuit and attack paths, seven projectile types, four objectives, 34 supplies, 11 terminals, 16 placed street ads and the Armory sponsor. The minimap test located all 22 expected terminal markers. The wave test advanced to wave six, checked the boss landing and damage, and accelerated kills with the existing harness. The normal first-wave footage uses no forced kills.
- Both passed all 40 upgrade steps across 15 items, full slots, keyboard navigation, expanded inspection, maximum-level checks, eight viewport layouts and 31 offline audio cases. The initial combined test delivered no mouse event after six scripted pointer-lock requests in one task. Real pointer interaction now runs first, followed by the accelerated simulations. Isolated and reordered combined runs passed. This does not rule out every browser-specific pointer-lock timing problem.
- Aurora drift, storm attenuation and visibility restricted to Full Neon passed on both backends. Live animated enemies were exercised in gameplay and pursuit tests. This was not a per-joint motion-capture or foot-lock revalidation. The equipment comparison matched 210 production transform samples. VFX tests exercised the six specials, seven surfaces, pooling, heat and frost.
- The A/B lab ran 20 scenes with zero reported browser errors, including the corrected elevated flare camera. High, Performance and Ultra were checked on both backends for program growth. All six stress runs held their initial live counts with zero new raw stage keys. See the separate timing report for resolution, methods and limitations.

For developer verification run `node test/overcharge-art.cjs --compare` and `node test/overcharge-vfx.cjs`. With Chrome and Playwright installed, run `node test/rebirth.cjs ../qa webgpu test test/overcharge-suite.cjs` and repeat with `webgl` in another output directory. Set `SURVEY=1` and `ASSERT_CLEAR=1` for `test/overcharge-views.cjs`. Use `ORIGINAL` to point the same runner at the production extraction for comparison, without ASSERT_CLEAR. The tests for motion are `test/overcharge-film.cjs` and `test/overcharge-terminal.cjs`. Recordings are 24 fps image sequences encoded to H.264 outside the game. Game audio is provided separately as a matched offline sequence. The staged effects and live targeting can diverge between builds.

## Assets and cost

New equipment geometry was authored locally in Blender 5.2 and packed into the existing mesh format. The signs, interior kits, icons, diagrams, flame shading and generated sound layers are original project work. No reference-game files or paid media were imported. See [equipment](docs/overcharge-art.md), [VFX](docs/overcharge-vfx.md), [interface and sound](docs/overcharge-ui-audio.md), [project license](LICENSE), [motion credits](MOTION-CREDITS.md), [sound credits](sounds/CREDITS.md) and [existing generated-asset provenance](FAL-ASSETS.md).

The shared [fal ledger](docs/overcharge-budget.csv) shows $0 submitted or reserved against the $8 additional cap. Nine prior submissions in the local request record each had successful result and download records. No new requests were made. This is not an account-wide billing audit. [TRELLIS 2](https://fal.ai/models/fal-ai/trellis-2) and [FLUX.2 Pro](https://fal.ai/models/fal-ai/flux-2-pro) were considered. Local production covered the needed assets. No new redistribution rights were assumed from a commercial-use badge. Check the [service terms](https://fal.ai/legal/terms-of-service) and individual model terms before using future generated assets.

Visual research included the [Night City rendering presentation](https://www.gdcvault.com/play/1027959/Advanced-Graphics-Summit-Cyberpunk-2077), [Destiny interface talk](https://gdcvault.com/play/1023460/Tenacious-Design-and-The-Interface) and [GPU Gems fire chapter](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-6-fire-vulcan-demo). The implementation uses the game's own material, particle, camera and interface systems.

## Remaining review items

Ultra WebGL2 startup, weaker hardware and real network conditions need further work before a broad performance claim. The extra art increases some frame costs and memory use. Frost still obscures some clothing at combat distance. The Blast rim is deliberately stylized, close Splitter paths can overlap and the café pendant can hide one price. Some shelf detail is subdued in Blackout. The special cartridges share a lower housing. Smoke and heat are approximations. A full physics smoke system and physically simulated lens water are outside this implementation. The automated geometry checks are scoped as described above. No merge, push or deployment is included.
