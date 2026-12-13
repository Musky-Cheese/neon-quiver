# Overcharge equipment and supplies

## What appears in play

Production `0f2cc8c` has two pickup kinds, health and ammunition. Ammunition can be standard or one of six equipped specials. Scrap is credited directly. Recoverable arrows already exist in the world and on fallen infected. Neither system creates a loose scrap or special recovery pickup. The other supply interactions are a rechargeable cache, an Armory terminal and the timed cargo-drop objective.

| Existing drop | Recognition cue |
|---|---|
| Health | Green medical injector, raised cross, thumb pad and two side tabs |
| Standard | Three fanned vanes in a dark quiver with copper straps |
| Blast | Vented magenta drum |
| Piercer | Two rails with a narrow cyan core |
| Cryo | Uneven pale crystal crown |
| Splitter | Three separate amber modules |
| Shock | Raised twin prongs over copper and blue bands |
| Tracer | Green lens in crossed rings |

The six special cassettes reuse the held model's charge geometry. Their common lower casing identifies a refill. A distinct upper profile, small status strips and a soft floor marker identify nearby items. An inexpensive beacon replaces fine detail at distance. High and Ultra use the full profile inside 22 m, Performance inside 15 m. The old 25-second expiry and final five-second warning remain. For elevated enemy drops, a single ground query finds the visual floor. Collection still uses the same horizontal radius.

Receipt sends a brief colour sweep through the four wrist indicators. Health notices show the capped amount received, rounded up to the next whole point. The cache's five-segment panel follows the existing 70-second cooldown. The terminal has a raised input deck, vented pedestal, etched ARMORY lettering and a scanning display. Its original flyer bracket, collision box, interaction gates and dedicated point light are retained. The cargo objective uses a separate suspended case with a progress strip driven by the existing hold timer. Close-range beams give way to the physical displays.

## Mesh work and cost

The production forearm spanned roughly −0.896 to +0.963 along an axis intended to cover −0.5 to +0.5. This pushed geometry through the wrist. The new Blender sleeves use the intended interval, with curved shells, wrist seals, a recessed instrument panel and copper edging. The undergloves have separately formed finger pads, layered knuckles and separate finish masks. The viewmodel interprets the third mask as copper and filters the composite grain by its pixel footprint. Infected shading keeps its original mask interpretation.

| Blender output | Vertices | Triangles |
|---|---:|---:|
| Left hand | 2,034 | 3,980 |
| Right hand | 2,034 | 3,980 |
| Forearm, reused twice | 1,104 | 2,116 |

The packed JavaScript grew by 23,421 bytes before HTTP compression, measured with LF endings. There is no extra model request. The animated portions reuse the existing geometry batches. Warm-up reserves capacity for the most detailed special. The static cache and terminal together contain 1,820 triangles. Added accents stay below the automatic light extraction threshold.

The original bow animation still drives the cosmetic openwork wheels, charge accents, rank markings, wrist rotation and short release vibration. One to three bands near the hand indicate the equipped special's level. Hands use fixed finger poses, with movement at the wrist. The head is strongly foreshortened during normal aim and easiest to distinguish during a swap. The cargo canopy is a stylized rigid assembly that follows the crate's sway. The outer pickup LOD emphasizes colour and location over exact shape.

## Rebuilding the local assets

Run from the repository root with Blender 5.2 and a Python installation that includes NumPy. The checked-in meshes and packed blob already work without Blender. The first command limits the Blender job to the gloves, so it does not regenerate any enemy art. Check the log for all three completed jobs before copying the files.

```powershell
blender --background --factory-startup -t 4 --python-exit-code 2 --python-expr "NQ_OUT='build/gauntlets'; NQ_ONLY=('g_left','g_right','g_forearm'); exec(open('tools/make_models.py',encoding='utf8').read()); assert 'FAILED' not in str(LOG)"
Get-Content build/gauntlets/_log.txt
Copy-Item -Path build/gauntlets/g_*.json -Destination tools/sculpts
python tools/pack_models.py
python build.py
node test/overcharge-art.cjs --compare
node test/commerce.cjs
```

Omit `--compare` when Git history is unavailable. Blender 5.2.2 LTS produced byte-identical source JSON on two local runs. The packer fixes the gzip timestamp. Different Blender, NumPy or compression-library versions may produce different hashes.

## Verification

The art test checks the packed mesh coordinates, triangle indices and nonzero triangle area, all eight nearby pickup transforms and rewards, health capping, nonconsumption at full health, expiry, cache cooldown and terminal activation. It exercises both cargo states and 210 viewmodel poses with the camera translated away from the origin. A separate comparison with production matched every sampled hand and tip world position. The market and port commerce test also passed.

First-person review used Chrome 158.0.8127.108 at 1280 × 720, High, Full Neon, with the art changes isolated on the production code. WebGPU reported AMD RDNA 3 and WebGL2 reported ANGLE on an AMD Radeon RX 7900 GRE with D3D11. Each backend captured 28 staged views with no reported browser or page errors. These covered seven ready and seven drawing poses, two reload poses, the suspended and landed crate, cache, terminal and all eight pickups.

In the first pass, highlights washed out the inner detail on some drops, the fine weave broke into dots and the airborne cords were hard to see. The revised pass reduced close-range glow, filtered the weave, reworked the canopy and added readable terminal lettering. The equipment remained visible in both backends. The plaza's ground reflections were visibly weaker in the WebGL2 sample. These are staged asset checks. The integrated game tests and gameplay footage are documented separately.

## Provenance

All geometry, lettering and animation changes above were authored locally for this project, using the repository's existing generation, rendering and packing code. No outside textures, reference-game assets, paid generations or additional runtime dependencies were used. Additional fal spend for this work was $0. The project [license](../LICENSE) and existing third-party notices continue to apply.
