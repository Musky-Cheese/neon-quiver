# Overcharge effects and VFX lab

## Inspect the game

Run the following commands at the repository root with Python 3.9 or newer. The lab serves the built game. Rebuild first if source files changed.

```sh
python build.py
python -B tools/vfxlab.py
```

For a side-by-side comparison, point the same tool at a trusted, already built production directory. Both copies need their own assets. The reference used during development was Aurora revision `0f2cc8c`.

```sh
python -B tools/vfxlab.py --compare ../production
```

Open the printed loopback URL. The server exposes the lab page and selected game assets on 127.0.0.1. Stop it with Ctrl+C. The game never imports the lab.

The 20 scenes cover a burning barrel, flare stack, plasma explosion, burning infected, six special arrows, five surface examples, pickups, cache, terminal, first-person equipment and skyline. Look changes the lighting. Graphics selects the existing three presets. Camera changes distance, Gear toggles the viewmodel and Arrow level selects an upgrade. Weather can be forced independently. Use **Enable sound** to listen to the development build.

The scene loops after five simulated seconds. Projectiles launch at 0.25 s. Pause, choose 0.1× or 0.25× and step by 1/60 s to inspect the first few impact frames. The two games receive the same poses and simulation steps. Particle seeds, animation history and temporal accumulation can differ. Two renderers running together also affect frame pacing. Measure performance in the game itself.

Append a query to the printed URL for a repeatable setup. For example, `?scene=shock&level=3&rate=.25&look=neon` stages a chain in the plaza. Use `?scene=ice&gpu=webgl` to check the Metro sheet on the WebGL2 fallback. The lab uses the existing capture API and a fresh game state for each loop. Public game controls, saved progression and normal startup do not depend on it.

## What to look for

| Scene | Readable cues |
| --- | --- |
| Piercer | Cyan rail, narrow core on High and Ultra, companion filaments at higher levels and a directional burst on each pass |
| Blast | Short magenta flash, growing fire lobes, orange light, ground pressure front, streaking embers, falling chips, residual soot and local heat |
| Shock | Jagged luminous core, branches, small secondary discharges and light connecting the existing chain targets |
| Cryo | Patchy whitening, crystals growing from the moving body, cold vapour, break-up on a hit or thaw, cracked ice confined to the flood |
| Splitter | Radial flecks at separation, one trail per child and a warm chip on impact |
| Tracer | Expanding scan ticks and screen-space brackets that follow marked targets and expire with the mark |
| Impacts | Metal ricochet sparks, wood chips, pale glass or ice fragments, road grit, concrete dust, water spray and ring |

The old cone flames and glowing particle columns shared little motion. Burning barrels, ground fires, infected, refinery flares and damaged tanks now share a procedural flame field with separate placement, scale and lifetime. The base stays attached to its source. The tip curls, flickers and drifts with the wind. Smoke expands and disperses with wind and turbulence. Its tint approximates sky light and low firelight. Embers cool in flight. Larger explosions add a second pressure ring, and refinery fuel throws a taller fireball. Existing cooling towers and steam vents retain their vapour emitters. No new burning vehicle or electrical-fire events were added.

Existing impact and upgrade logic drives the effects. The ground ring projects onto the nearby supporting height. It contracts with impact altitude and is omitted when the surface lies beyond the blast. Glass feedback tests existing pane transforms at a resolved hit. Tagged props identify wood and metal. Older untagged collision proxies fall back to concrete or metal based on shape, so fine decorative details can share one response. Decorative glass acquires no collision.

## Cost and limits

- `src/fx.js` retains the 5,000-slot CPU simulation pool. Its render buffer adds 256 transient entries for persistent flames and ice. The interleaved format grows from 8 to 12 floats per instance. Capacity increases from 160,000 to 252,288 bytes. Dynamic uploads follow the active prefix.
- `src/gpu.js` and `src/r3.js` use the existing instanced particle draw on WebGPU and WebGL2. Quads carry the shape, seed, age and auxiliary data. Ribbons use displacement and ice uses its tint channels for clipping bounds. Crystals and arc segments use the existing mesh batches.
- Performance, High and Ultra start at 48%, 82% and 100% emission density for scaled emitters. Distance and frame pressure reduce secondary particles. Performance skips the second flame sheet, companion rails and heat sampling. It keeps the main impact signal.
- Heat displaces the world sample before viewmodel composition, including the Ultra temporal path. It selects a single visible nearby source and checks a ray to its centre. The mask is approximate at foreground silhouettes. It uses no additional full-screen pass. Transparent particles remain outside reflection captures. Dynamic lights supply nearby surface response.
- The new randomized effects use their own seeded generator. Changing quality does not spend gameplay random draws in those emitters. Replacing older effects changes historical random draw order, so identical seeded playthroughs across versions are not guaranteed. This work changes no damage formula, upgrade table, inventory count, targeting rule or status duration.

## Verification

```sh
node test/overcharge-vfx.cjs
```

This standalone check uses Node's standard library and the actual source. It covers all six special trails, seven surface responses, geometry for glass and the flood bank, quality scaling, heat activation and suppression, frost progression, recycled slots, finite packed data, a saturated pool and reserved render space. It rejects calls to gameplay randomness from the tested emitters.

During development, isolated Chrome captures at 1104 × 621 exercised Full Neon on WebGPU High and Ultra and WebGL2 Performance. They covered the barrel, all six specials, a detonation sequence and Metro ice. The A/B lab exercised all 20 scenes against the local reference with no browser exceptions. That visual pass identified an out-of-bounds flare viewpoint, subsequently moved inside the refinery. The final bank clipping, explosion heat, Splitter light reduction and corrected flare camera postdate those isolated captures. Use the integrated QA results for final-build coverage. These checks do not establish a frame-rate target or exhaustive coverage of weather and lighting combinations.

## Integrated follow-up

Both local builds ran through all 20 comparisons in the A/B lab. The first corrected flare view was under a pipe rack. The final lab pins its observation point above the rack and frames the flame and stack. The paired stills show that the revised flare has an orange, uneven outline and that ice has separate fracture lines. The production freeze sheet is comparatively uniform. These are staged scenes. The live wave, separate shafts and dispenser checks are in the branch review material.
