# Breakwater

[Play Neon Quiver](https://musky-cheese.github.io/neon-quiver/) · [Rain Noir](https://musky-cheese.github.io/neon-quiver/?look=noir) · [Daylight](https://musky-cheese.github.io/neon-quiver/?look=photo)

## The opening in Sector 7

Stay near the fountain and press **N** during the countdown. Watch for the helmet lamp and listen for a Runner behind the Brute. A full-draw standard arrow or Piercer to the helmet puts the Brute off balance. The Runner gives a warning, then cuts wide. Take the Runner first or step back and nock for the exposed head. The existing 35% headshot bonus lasts for the rest of that Brute’s life.

The pair takes two normal spawn slots on wave one and eligible waves divisible by three. Both need a hidden, reachable approach. A tight interior can produce an ordinary wave instead. Boss waves and special alerts keep their own encounters.

| Difficulty | Incoming damage | Brute recovery | Runner warning |
| --- | ---: | ---: | ---: |
| Assisted | 75% | 2.91 s | 0.83 s |
| Standard | 100% | 2.37 s | 0.63 s |
| Veteran | 125% | 2.02 s | 0.46 s |

The difficulty setting persists. Older saves without it start on Standard. At an Armory terminal press **E** to switch between compound and Field recurve. Hold the left button to draw, right-click to let down, and release the left button to shoot. Try intercepting a Spitter’s incoming projectile.

## Rendering and motion

- The camera keeps the picture clear during turns. Fine surface detail, wet highlights, signs and the final lens filter use the pixel footprint to limit shimmer. High starts on Auto. Display shows the actual scene resolution. High at 100% is the native comparison setting.
- A new street reflection atlas, relit interiors and transit, moving helmet light, bow and infected shadows, and rain and steam reacting to movement add depth to the plaza. WebGL2 uses a local street light grid alongside its direct lights.
- Both bows have revised wrist and finger contacts, string paths, arrow flex and sight alignment. Flight tests sweep the changing target pose over the simulation step. Lodged shafts track the animated surface.
- Pursuit accounts for openings, cover, vaults and moving targets. Infected brace, reach, plant their feet and fall with the ground. Their baked materials separate skin, hardware and wet fabric. Impact and flight sounds use directional clips.
- On suitable WebGPU desktops the High startup pass prepares expensive Ultra motion pipelines. This moves some work to launch. Camera buffers can stay allocated at full capacity while Auto changes the active viewport. Actual shaded pixels can still fall under load.

## Reproducing the checks

Build from the repository root with `python build.py`. The browser tests need Node, Playwright and hardware-accelerated Chrome. For example, run `node test/rebirth.cjs ../check webgpu test test/breakwater.cjs` and change the renderer to `webgl` for WebGL2. See [Shoreline](shoreline.md) for the original test setup. The browser fixtures use staged scenes and fixed steps for repeatability. Measure frame pacing separately with capture disabled.

The additional checks include `shaft-motion`, `attached-shaft`, `sight`, `bracing`, `pursuit`, `gantry`, `acid`, `finish`, `surface-phase`, `lens-phase`, `active-viewport` and `look-study`. Compare both renderers using Q values 1, 2 and 3. The optional bakes and source tools are in `tools/`. All runtime assets are already built.
