# Zombie movement and integration

Branch `feature/zombie-locomotion` starts at `54c0008229834ec6a8092ffe1613ef62c288dc29` on `main`. It changes zombie movement, the motion tests and the two generated game files. The city, navigation, colliders, renderer, models, sound assets and build script are unchanged.

## Gameplay

The base speed ranges below are in metres per second. Each range keeps its previous mean. The existing slow walk, district, injury, wave and elite modifiers still apply. Faster individuals can reach the player sooner, so an unchanged mean does not guarantee identical combat difficulty.

| Type | Previous range | New range | Mean |
| --- | ---: | ---: | ---: |
| Walker | 1.50–2.30 | 1.25–2.55 | 1.90 |
| Runner | 4.90–5.90 | 4.50–6.30 | 5.40 |
| Brute | 1.25–1.55 | 1.15–1.65 | 1.40 |

## Shared systems and integration

- `src/zombies.js` creates `z.gaitProfile` once in `spawnZombie`. Keep this call when combining spawn changes. Use the same factory for new infected. Heft changes forward and turning acceleration by up to 19% for upright non-boss actors. Braking, route selection, attack clocks and damage values are unchanged.
- `src/gait.js` generates the profile with a private seeded random stream. The four continuous traits are stride, heft, reach and stiffness. The lead side is saved before steering can change sides. A longer sprint spends more distance in flight. The shared foot and body phase still follows resolved travel and turning.
- `src/captured.js` varies the existing motion blends. `src/footing.js` adjusts stance, swing clearance and the airborne knee tuck. `src/crawl.js` carries the same traits into pull length and palm placement. Footstep events still come from support contacts. The posed skeleton also supplies hit volumes, so individual contact outcomes may vary.
- `src/action-pose.js` carries the last support height into the start of a fall and checks the blended heel and toe on landing. Terrain still comes from the existing collision queries. Check new obstacle shapes in the game, especially changes to walkable tops and ledges.
- `game.js` and `index.html` are generated and tracked. When combining approved changes with map or asset work, resolve the source files first. Run `python build.py` once from the combined checkout and keep both regenerated files together. This also regenerates the script hash. Taking either branch's prebuilt pair alone can discard the other branch's work.

## Review

In the motion lab (`?animlab=1`), select **Pack 8**, **Controller**, **Blended** and **Front**. Try walkers at 1.5 m/s and runners at 4.8 m/s. Watch the different arm positions, footfalls and loading of each shoulder. Select **Traverse** on **Vehicle** and **Barrier** to inspect the last heel leaving the ledge.

The `variety` test in `test/motion.cjs` lines up eight actors per case at unit scale with the same starting phase, no steering interference or pursuit style, and one speed per case. It checks the starting speed spread, resolved travel, phase against actual contacts, cadence spread and mean left-to-right hand offset. After two seconds of acceleration, four seconds of steady movement gave these results on both Chrome backends.

| Case | Matched speed (m/s) | Steps or palm contacts per minute |
| --- | ---: | ---: |
| Walker | 1.5 | 119–149 |
| Runner | 4.8 | 190–215 |
| Brute | 1.4 | 115–133 |
| Crawling walker | 0.465 | 76–86 |

`test/motion_acceptance.py` also checks peak shoe penetration on both traversal exercises. The previous 99th-percentile check could miss a single clipped heel. Peak depth fell from 6.16 to 0.65 cm on the car and from 10.49 to 0.85 cm on the barrier in the seeded lab run. The lab uses collision proxies. Results on irregular map geometry can differ.

### Reproduce locally

Use Python with NumPy, Node with Playwright, and Chrome. Run from the repo root. The motion script defaults to WebGPU. Set the `API` environment variable to `webgl` for WebGL2 and also change the two explicit backend arguments below.

```sh
python build.py
node --check game.js
node test/motion.cjs build/locomotion variety
node test/motion.cjs build/locomotion metrics walk run start turn injured rough stairs slope recover car vault climb block crowd attack crawl groundAttack
node test/infected.cjs build/locomotion/check webgpu 2 check
node test/rebirth.cjs build/locomotion/check webgpu test test/hunt.cjs
cd build
python ../test/motion_metrics.py locomotion
python ../test/motion_acceptance.py locomotion
```
