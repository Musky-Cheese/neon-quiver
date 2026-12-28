# Neon Quiver infected character review

The review build is **947685f** on `zombie-photorealism-overhaul`, based on **b70f462**. **11d0bdc** supplies the earlier reference. This branch is for art and performance review. The desktop 60 FPS goal is still open.

![Screamer attack, previous build on the left and review build on the right, in the same neutral lights](docs/infected-bite.jpg)

## What the baseline showed

The four-page Neon-Quiver-Zombie-Comparison.pdf reconstructed the Walker, Runner and Screamer at the two earlier commits. The game shader confirmed the older eye offset and the improved alignment at b70f462. On all ten GLBs the head is still continuous across the mouth. Local subdivision in faces.js was smoothing the same surface that carried the teeth and the dark patch representing the throat. Extra triangles had little effect in profile. Painted lighting, hair volumes, joined fingers, stock UV density and the distribution of weights around the original low jaw pivot limited the next pass.

The audit covered the ten original Meshy GLBs and their streamed indices, embedded albedo and normal images, tissue maps, zombie.glb, the clip retargeting and recorded-stride paths, support IK, strikes, crawl, falls, voice sampling, the TSL shader, damage, body LOD, NIGHTFALL.md and PHOTOREALISM.md. All ten assets retain their source textures and bind-space identities. New geometry is built into shared templates at load time. This avoids a replacement download for each actor and retains the game's established hit volumes and gear.

## Rendering and anatomy

- `src/anatomy.js` stores separate millimetre measurements, aperture, bite arc, asymmetry and tooth losses for each head. It cuts the refined scan at an asymmetric opening. Intersections preserve chart UVs. Paired boundary vertices share positions and skin weights with receding lip rolls, cheek walls and the pharynx. The original painted surface inside the cut is absent from the close indices. Upper and lower gum ridges, tapered, broken crowns, a tongue and a small uvula use separate surfaces. The palate is stylized and the teeth are open at the roots inside the gum. The Brute retains its mask, with a new relief grille and inner valve.
- `src/faces.js` reshapes orbits, malar ridges, cheeks, brow furrows and the nose. A translated hinge rotates the mandible from the upper jaw region. The attack envelope, breath, voice amplitude, recoil and proximity feed the jaw and neck. Capped corneal surfaces carry vascular, cloud, iris, pupil and highlight shading. Moving lid strips slide over them. Eye focus uses neck-space target direction, delay, small differential motion and asymmetric closure. A narrower eye on the Alpha and Vendor and lower emission on ordinary infected preserve the elite cue.
- `tools/dermis.py` rebakes cavity, roughness and lesion coverage from surface visibility, bind-space measurements and local albedo contrast. Ten 1024² WebP maps preserve the source UV density. Their combined size rose from 1,398,472 to 1,821,240 bytes. Enlarging the original 1K JPEGs would add no source detail. KTX2 conversion, higher-resolution source scans and progressive mip streaming remain future work.
- `src/gpu.js` uses one material family, the original normal texture, derivative bump, patch normals, capillary and fold cues, blood age, rain, fabric weave, cavity response and a low-cost view-dependent tissue tint. This is an approximation of skin transmission. The surface tags occupy the fourth color component and the scan-only uniforms reuse otherwise unused part slots. The vertex displacement runs in the shadow path too. No new texture unit or per-tooth draw is needed.
- The hair shell remains. Tapered ribbons grow from the scan at hairlines, brows, temples and selected beards. Other strips extend ragged fabric edges. Wind, gait and recoil move loose material. Each hand gets a wrist and one shared finger curl axis measured from that arm, raised tendons and small stained nail plates where the scan permits. The Alpha keeps its gloves. Grip and recoil layer over the existing elbow, climb and strike animation.
- `src/gait.js` and `src/footing.js` add asymmetric weight transfer, breed-dependent compression, irregular breath and extra toe clearance on uneven terrain. `src/reflections.js` rotates contact patches with the foot, uses the planted height and shrinks them with lift. Existing navigation, damage, limb severing, drop, crawl and collapse logic remain in place.
- `src/traces.js` ray-tests nearby animated triangles only after an accepted capsule hit. The latest three skin marks and up to eight stuck arrows share entry data. A triangle and barycentric weights follow the posed surface across index changes. A bone attachment remains the fallback for distance, missing geometry or a miss. The shader spreads and darkens blood, with a frayed ring on cloth. Arrow direction follows the impact bone with a damped kick. Cosmetic projection is bounded to 10 m. It is still linear in vertices and faces per impact. Rapid scatter hits need a device test.

## Ten silhouette and motion priorities

| Template | What to inspect |
| --- | --- |
| Walker | Uneven exposed incisors, beard shadow, cheek loss and a loose shoulder beat |
| Dock Walker | Shallow, offset bite under the helmet, narrow eyes and weathered workwear |
| Vendor Walker | Partially occluded eye, smaller jaw, loose hair and apron edges |
| Runner | Slanted narrow lids, tense cheeks, faster breath and a sharp bite under the hood |
| Screamer | Deepest static opening, largest jaw excursion, stretched throat and neck |
| Brute | Delayed load transfer and a sealed respirator with inset valve |
| Spitter | Damp gum bed, irregular spacing and open eyes above the existing diseased collar |
| Climber | Narrow mouth, high cheek relief, wiry shoulders and a gripping hand pose |
| Alpha | Asymmetric injured lid, broad bite and forceful gape beneath the plate |
| Boss | Forward-set landmarks, broad oral arch and heavy settling below the core |

The seed affects proportions, tint, drift, asymmetry in motion and timing. Dental layout and haircut remain tied to the template. Repeated spawns still share identifiable faces.

## The film pass

The original scans in the author's folder carry 2048² colour and normal maps. The game shipped 1K copies, and its normals were close to flat, so faces were lit as smooth shapes with a photograph on them. This pass goes back to the originals.

- `tools/film.cjs` and `tools/film.py` bake three maps per breed: `textures/film_<name>.webp` (2048² colour), `_relief.jpg` (surface slope from the scan's own normals and the folds in its albedo) and `_height.webp` (the same relief as height). They add 14.7 MB and are fetched on High and Ultra only.
- `src/film-mesh.js` splits each close mesh until edges are under 11 mm on the body, 6.6 mm on the hands and 4.6 mm on the head, curves it to the scan's normals and displaces it by the height map. That gives 182,000 to 491,000 triangles a breed. The work runs in workers during loading, and one result serves every body of that breed. The first vertices are the close mesh's own, in order, so wounds and stuck arrows address the same skin on every level.
- Skin scattering is now part of the light (`fleshScatter` in `src/gpu.js`). The old version glowed without regard to shadow or skin colour, which turned faces orange by day.
- The fine strand pattern on hair and brows was narrower than a pixel and broke into bright specks. It is gone. Hair takes its shine from its own colour, and roughness widens where the relief is finer than a pixel.
- The dense mesh is drawn for the eye, out to 7.6 m on Ultra and 3.55 m on High, and for the close light on the nearest three. Shadow maps and the wet-street mirror keep the close mesh. When more than twelve dense bodies are in view the distance closes in, down to 30%.

On an RX 7900 GRE at 1080p on Ultra, old and new builds taking turns, 36 infected at 2.4 to 9.9 m cost 11.1 ms of GPU time before and 13.6 ms after. At 16 to 23 m, with or without a firefight, the difference is within noise.

Starting on Performance and raising the quality later keeps the 1K maps until the page reloads.

## Distance and cost

Distances below assume unit scale and a 70° vertical field of view. Apparent size corrects for scale and zoom, bounded to 0.91–1.29. Hysteresis suppresses switching near boundaries. The original skinning buffers, skeleton and animation history serve every level.

| Quality | Full near detail | Oral and eye detail without fringe | Scan | Streamed index | Clustered silhouette |
| --- | --- | --- | --- | --- | --- |
| Ultra | to 3.84 m | to 5.2 m | to 12.65 m | to 36 m | beyond 36 m |
| High | to 3.55 m | skipped | to 12 m | to 32 m | beyond 32 m |
| Performance | skipped | within 1.7 m on approach | to 9 m | to 25 m | beyond 25 m |

The last level clusters the far mesh in 43 mm cells within a dominant bone and body part. Distant draws skip microdetail and use a cheaper eye cue. Clean walking poses can be staggered at 31 m, 21 m on Performance, then quarter rate at 58 m. Existing off-camera, slab occlusion and settled corpse logic remain. The change does not lower city quality, resolution or wave counts. Index switches are discrete. Thin strands can pop and close anatomy gives way to the scan's painted mouth and eye shading at a distance.

### Controlled 1080p results

See [the two measured pairs](test/infected-measurements.csv). The first pair is below. All times are wall time on a software renderer. Use the repeat to judge noise.

| Bodies | Draws, both | B triangles | C triangles | B FPS | C FPS | B 1% low | C 1% low |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2 | 21,241 | 28,545 | 38.54 | 35.54 | 20.33 | 13.95 |
| 10 | 12 | 160,221 | 201,399 | 9.63 | 8.61 | 5.12 | 3.50 |
| 25 | 27 | 393,325 | 434,503 | 6.45 | 4.31 | 3.26 | 1.96 |
| 48 | 50 | 728,115 | 618,136 | 4.27 | 3.72 | 1.48 | 1.89 |
| 50 | 52 | 739,794 | 629,815 | 4.93 | 5.12 | 3.19 | 3.30 |

The standard wave ceiling is 48. The 50 case is a stress test. In both runs, 48 bodies drew fewer triangles and took longer. Small crowds also cost more. The earlier development pass submitted 234,725 triangles at 10 and 717,183 at 48. Trimming short strands, narrowing the middle tier and moving the far threshold closer reduced both totals. Mesh buffers across ten templates rose from 13.30 to 18.74 MiB. Thirty decoded 1024² images at RGBA8 with complete mips would occupy about 160 MiB in either build. This is an estimate. Hardware VRAM, GPU time, RTX 3060 performance and browser pacing are unmeasured.

The test used Debian 13, Intel Xeon Platinum 8573C with nine visible logical CPUs, Node 24.24.0, Three.js r186 WebGPURenderer on its WebGL2 backend and Mesa 25.0.7 llvmpipe over EGL/GLES 3.2. A local bridge supplies browser-compatible asset decoding and zero-initializes generated temporary shader variables. A 1920 × 1080 buffer at pixel ratio one and quality 3 displays neon-lit wet characters. A lead Walker attacks at 2.16 m. Each size uses eight warm-ups then 120 timed frames with a completion fence. The 1% low uses the two slowest. Submission time includes pose and any CPU blocking. The remaining wait is separate. The benchmark omits the city, AI, post stack, bow, shadows and mirror. All rigs pose every frame. It measures neither full combat nor adaptive pose savings.

## Validation and reproduction

The controlled captures use the repository bundles with the boot call replaced by a fixed test scene. The comparison reuses B's camera transforms, seed 720, light rig, unit actor, six 60 Hz steps to 1.00 s and attack input 0.46. A uses the older bundle and matching source scans. A's chest view has no injected wound. Each mixed-group shot has one attacker and nine other rigs. Motion uses B's head path for both cameras. The rig harness checked finite attributes, index ranges, shared buffers and skin weights. A six-second motion test per character exercised level selection, yaw, stride, attack, return, blinking and a persistent chest hit. The standalone range also ran through the rendering bridge. The cloud browser could not reach the local server. The full browser game and WebGPU remain unverified.

The repository contains the built game and cache keys. In a full checkout, rebuild after source edits with the project's normal commands. The tissue bake needs NumPy and Pillow. The comparison build used deterministic replacement of the changed source sections in the pinned bundle because only the character dependencies and relevant sources were checked out locally.

```sh
node tools/dermis.mjs
python tools/dermis.py
node tools/film.cjs <folder with the original scans>
python build.py
node --check game.js
python tools/infected-range.py Neon-Quiver-Infected-Range.html
python -m http.server 8080
```

Open the served root for normal play or the range HTML for an isolated turntable. The range nests its assets in one file and uses the game modules. Drag to rotate, change distance or illumination, trigger an attack or fire a test arrow. New variant respawns with a different seed. Shoot directly triggers the impact path for inspection. It does not run the combat simulation.

With Playwright and Chrome installed, run the existing browser harness on both revisions in separate output folders. Use the original tests on B. The stricter portrait and distance assertions on this branch require the new geometry. These commands have not been run on a hardware browser here.

```sh
H=1080 Q=2 node test/rebirth.cjs results/portraits webgl test test/portrait.cjs
H=1080 Q=2 node test/rebirth.cjs results/distance webgl test test/face-distance.cjs
H=1080 Q=3 CROWDS=1 SCENES=1,10,25,48,50 node test/rebirth.cjs results/gl webgl test test/cinema-combat.cjs
H=1080 Q=3 CROWDS=1 SCENES=1,10,25,48,50 node test/rebirth.cjs results/gpu webgpu test test/cinema-combat.cjs
H=1080 Q=3 PROFILE=1 CROWDS=1 SCENES=1,10,25,48,50 node test/rebirth.cjs results/timestamps webgpu test test/cinema-combat.cjs
```

## Review before merging

Check sustained fights at 1080p on a Ryzen 5 5600X and RTX 3060 12 GB, then an integrated GPU. Check shader warm-up, CPU spikes on impact, zoom transitions, hands in climbs, foot contact on stairs, shadows, rain, interiors and a moving flashlight. Review gaps during extreme poses and dismemberment. The evidence does not establish a 60 FPS combat result.

The biggest remaining art limitation is the baked-in look of the heads and hair. The eyes are exposed curved caps. Their movement and highlights are approximations. Facial folds use shading and bone-driven deformation. The original lips, muscles and skin are still a single scan outside the cut. Separately rigged eyeballs, sculpted eyelid and lip correctives, mouth occlusion, independent fingers, true cloth tears with interior surfaces and groomed strand textures require new source work. More advanced skin diffusion, tear-film refraction, strand antialiasing and per-pixel contact shadows also need renderer work and profiling. The old attack, collapse and crawl library still constrains movement. The clear improvement is strongest in a close attack. At several metres many changes are subtle.
