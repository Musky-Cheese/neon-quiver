# Neon Quiver combined preview

Branch `release/combined-overhaul` is local. The playable build is from `58dca52`. Later commits cover test fixtures and handoff notes. No push, production merge or deployment has taken place.

| History | Commit | Scope |
| --- | --- | --- |
| Latest checked main | `54c0008` | Includes the gas station update |
| feature/zombie-locomotion | `9d93137` | Movement, contacts and per-infected variation |
| review/city-visuals | `1f3436c` | City, interiors, crossings and four new shop approaches |
| feature/asset-overhaul | `d824789` | Last Transit models, material library and showroom |

## Play and inspect

On Windows with Python 3 available, run `Play Neon Quiver.cmd` in the preview folder. It serves the files on loopback and opens the local game. Close the launcher window when finished. Append `showroom/` to the local base URL for the 27 models and 16 surface sets. The comparison page and MP4 can be opened without running the game. Keep the film beside the comparison page.

Check the van on the west side of the plaza, then leave and return to confirm a single vehicle. Try the four openings to Hotel Orbit, Memory Shop, Ramen and Ink + Steel. The elevated freeway is scenery. The film uses actual game rendering, scripted camera moves and five staged walkers at the end. The review slider uses matched camera positions in the original and integrated games.

## Integration decisions

- The spawn and pose changes in `src/zombies.js`, `gait.js`, `captured.js`, `footing.js`, `action-pose.js` and `crawl.js` keep previous mean base speeds and vary individual pace, stride, weight transfer, lead side and reach. The existing hit volumes follow the skeleton. Different first-contact times can affect difficulty. See `docs/zombie-locomotion.md`.
- The city work adds crossings and shop artwork to `build.py` and adjusts street and interior construction. Only the four shop corners change collision solids. Five old boxes become thirteen new boxes with space for the entrances and support above. See `docs/CITY-AUDIT.md`. Upper floors, supplies, hazards and navigation stay with the existing game systems.
- In the combined branch, `src/street-assets.js` preloads 18 compatible models and their shared material. It builds one extra Three.js batch with three detail levels for 255 replacements. Additional surface sets and the other nine models stay available in the showroom. This avoids new obstacles or large surface downloads during gameplay. Standard PBR shading uses the shared atlas and vertex colours. It does not implement every custom wetness or local probe effect of the original street shader.
- `src/r3.js` changes only the wreck selection in `loadMeshyCars`. Two vans and two sedans are removed from the old batch at construction when replacements are available. Both police checkpoints and three original wrecks remain. Avoid adding the standalone `plaza.js` adapter here. It would create another vehicle and the original streaming system can restore hidden wrecks.
- `src/aftermath.js` keeps ambient debris, emergency light pulses and original random draws. It skips duplicated decals, light meshes and kit bodies. `src/props.js`, `src/city.js`, `src/streets.js` and `src/dressing.js` use existing seats, bins, lamps, barriers, hydrants, crates, cases, cabinets and drains as placement references. Collision, step heights, halos, supply points and random layout remain with their original owners. Three garden benches stay in the merged static mesh so the Sakura daylight layout matches the shipped lightmap `6f5eb736`.
- Append `?transit=0` to the game URL to disable the new prop layer. A failed manifest restores the original visuals. A single missing model falls back at its own placements. For a source-level rollback of the entire new prop layer, the combined map and movement with unmounted assets are at `1233f7c`. The original pack and its sources are described in `ASSET_INTEGRATION.md` and `docs/last-transit/`.

## Local evidence

Chrome 159 on an AMD Radeon RX 7900 GRE. The rendering comparison used High quality, Full Neon, 1280 × 720, eight matched views, 90 measured frames per view and a frame cap near 60 FPS. The means below are arithmetic means of the eight view rates. These samples do not establish performance on other devices.

| Renderer | Main mean FPS | Combined mean FPS | Combined 36 infected | Combined south crossing |
| --- | ---: | ---: | ---: | ---: |
| WebGPU | 59.88 | 59.88 | 59.9 | 59.9 |
| WebGL2 | 57.92 | 57.85 | 59.9 | 53.4 |

The measured request volume at startup grew by about 1.91 MiB. Shared texture maps use about 21.3 MiB of GPU memory with mipmaps, before geometry. Submitted triangles averaged about 0.28% higher across these cameras. Submitted draws increased from 486 to 552 for WebGPU and 204 to 213 for WebGL2. Frame averages can hide higher load on slower hardware.

**First Look switch on WebGL2.** The first switch from Photorealism to Full Neon at High took 77.9 seconds on unmodified main and 74.0 seconds on the combined build. These are single runs with other local tests active. They include the first canvas readback. The issue occurs on both builds. Prefer starting directly in the desired Look or using WebGPU for review. Some distant enemies can still be hard to see in Blackout.

| Check | WebGPU | WebGL2 |
| --- | ---: | ---: |
| Motion acceptance | 47/47 | 47/47 |
| Infected behaviour | 44/44 | 44/44 |
| Hunt logic | 33/33 | 33/33 |
| Walking routes | 39/39 | 39/39 |
| Direct pursuits including a slow crawler | 6/6 | 6/6 |
| Grapples and arrow hits | 4/4 and 5/5 | 4/4 and 5/5 |
| District views at 15 cameras | 105 across 7 Looks | 45 across 3 Looks |

The equal-speed test recorded different step frequencies for walkers at 1.5 m/s, about 119 to 149 steps/min, with distinct arm movement. The motion, infected and hunt runs preceded the final hydrant and garden adjustments. The final game passed placement, lighting, travel, pursuit, combat, supply, objective, wave, minimap, forecourt and packaged startup checks. All 26,364 original ground navigation cells remain. The showroom loaded 81 mesh detail levels and all 16 surface sets. The packaged WebGPU game also passed individual missing model, missing manifest and disabled pack checks.

One Metro chase had closed 13.56 m of 19 m when the original 36-second test stopped. It landed an attack at 47.3 seconds. `test/city-check.cjs` now measures crawler progress at 36 seconds and bounds the remaining time by actual spawn speed, with a 65-second ceiling. It retains the original upright deadline, damage, proximity and no-teleport assertions. A fixed slow crawler reached the player at 50.4 seconds on both backends.

## Reproduce and release

1. In a clean checkout, run `python build.py`, `node --check game.js` and `git diff --exit-code -- index.html game.js`. Always regenerate both outputs from the combined sources. The original merge conflict involved the generated script hash.
2. With Playwright and Chrome, run `node test/rebirth.cjs build/transit webgpu test test/combined-transit.cjs`. Repeat with `webgl`. Follow the city audit for baseline and walking checks. Use `LOOK=photo` with `test/city-switch.cjs` for the lighting check. The detailed movement tests are in the locomotion notes.
3. Keep the deployment gate closed pending explicit approval. Recheck the target repository, current main and Pages source before publishing. If main advances, retest the integrated result first. Keep a record of the previous production commit for rollback. The local bundle contains the release branch and requires the base commit `54c0008229834ec6a8092ffe1613ef62c288dc29`.
