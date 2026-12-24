# Neon Quiver • Photorealism overhaul

**Phases 3 through 5 cover all seven Looks.** See [measured results and budget checks](docs/lighting-performance.md). The implementation notes at the end supersede the original single-Look proposal. The early measurements remain as historical records.

Original scope: a seventh Look, key `photo`, name "Photorealism". Full treatment for one section: the Sakura Gardens grove from the torii to the manor gate, the walled manor court, and the manor interior (x −36…36, z 160…228). The six existing Looks, the world and the mechanics do not change.

## 1. Decisions I need from you

1. **Where bakes run.** Blender is not installed in my cloud workspace and I cannot install it there, so every bake has to run on your machine: one command, then you push the output (or connect the repo folder so I can pick it up). If you would rather I iterate unattended, the alternative is a small custom CPU baker that runs in my workspace. I recommend Blender (section 4); this only affects how fast we can loop.
2. **Frame-time baseline.** My workspace has no GPU and no WebGPU adapter, so I measured draw calls and triangles but not frame time (section 2). Please run the one command in section 2 on your desktop before I start Phase 1.
3. **Screenshots.** For the same reason I can render the WebGL2 fallback here (slowly, in software) but not WebGPU. Matched WebGPU screenshots after each phase come from the same script on your machine, or you connect the folder and I drive it.
4. **The lake.** Sakura Lake (z 228…315) is part of the district but outside the bake. In this Look it gets sun, sky light and the existing occlusion map, with no bounce. Say so if you want it included; it roughly doubles the exterior bake area.
5. **Weather.** The Look has one locked lighting setup, so I plan to lock the weather visuals with it: no falling rain, snow or lightning while Photorealism is selected, ground left damp with puddles. Weather has no gameplay coupling in the code, so mechanics are unaffected.
6. **Sun direction** (section 3). The manor's only opening faces −z, so the sun has to sit on that side to reach the interior at all.

## 2. Baseline

Measured on `ebf4605`, High, Rain Noir, forced rain (the harness default), 1280 × 720, WebGL2 backend, headless Chrome 158 on a software renderer. Counts are exact; they match the triangle mean stored in `docs/sakura-bench.json` (8.34 M) within 1.3%.

| Scene | Draw calls, mean | Draw calls, plain / refresh frame | Triangles, mean | Triangles, plain / refresh frame |
|---|---:|---:|---:|---:|
| Garden horde, 36 infected, camera (−11, 201) looking across the pond | 488 | 317–348 / 643–670 | 8.23 M | 4.70–5.50 M / 11.4–12.2 M |
| Manor interior, hearth view, no infected | 150 | 93–123 / 184–213 | 2.27 M | 0.85–1.60 M / 3.2–3.9 M |
| Garden path from the torii, no infected | 182 | 136 / 228 | 3.59 M | 1.95 M / 5.24 M |
| Manor hall from the entry, 12 infected | 200 | 161 / 239 | 3.42 M | 2.37 M / 4.47 M |

The first two rows are six to eight frames each; the last two are one plain and one refresh frame, enough to confirm the scenes run. On High the wet-street mirror and the sun shadow map redraw every second frame, which is why each scene alternates between two costs. Every figure in this plan is therefore taken over an even number of frames.

**Frame time: not measured yet.** The only numbers I have are the repo's own, from an older commit on `sakura-water-overhaul` (Full Neon, 720p, RX 7900 GRE, same horde block): WebGPU High 8.09 ms CPU and 10.65 ms GPU mean (p95 13.5 ms); WebGL2 High 11.8 ms CPU and 21.0 ms GPU. If those still hold, 15% is about 1.6 ms of GPU time on WebGPU. They are a reference, not the baseline.

To record the real baseline (Node, Playwright and Chrome as for the other tests):

```
python build.py
PROFILE=1 Q=2 LOOK=noir H=1080 node test/rebirth.cjs test/out/photoreal-baseline webgpu test test/photoreal-baseline.cjs
PROFILE=1 Q=2 LOOK=noir H=1080 node test/rebirth.cjs test/out/photoreal-baseline-gl webgl test test/photoreal-baseline.cjs
```

It reports CPU ms, GPU ms, draw calls and triangles (mean, p50, p95, min, max over 120 frames) for three scenes: `garden-horde` (the gate), `garden-path` (same section, no infected) and `manor-horde` (12 infected in the hall). The gate for every phase is **`garden-horde` and `manor-horde` total frame time (CPU + GPU mean) within 15% of this run, same machine, same session.** The repo's own notes say timings taken minutes apart drift, so each phase is compared with `test/horde-ab.cjs`, which interleaves the baseline build and the new build in one Chrome.

## 3. Lighting scenario

**Late afternoon, about an hour before sunset, the first clear light after a shower.**

- **Key light:** the sun, elevation about 21°, coming from the −z side and about 34° off the manor's axis toward −x. Start value `sunDir ≈ (−0.52, 0.36, −0.78)`. Warm (about 4300 K), hard-edged.
- **Fill:** sky light only, cool, roughly 4–5 stops under the sun on a lit surface. From a Poly Haven CC0 "pure sky" HDRI with its sun painted out, so the bake's sun and the runtime sun are the same analytic light. The same HDRI becomes the runtime sky dome.
- **Secondary:** the hearth inside the manor, warm, baked as a static light with a small real-time flicker on top. Garden lanterns are unlit paper in daylight.
- **Air:** light haze, enough to show shafts under the blossom canopy and through the manor door.

Why this one:

- It fixes the largest gap you listed. One low sun gives every wall, post and tree a lit side and a shadow side, long shadows across the path, and warm bounce off timber, tatami and stone.
- It is the only direction that lights the interior. The hall is closed on three sides; the 3.5 m entry faces −z. At 21° the sun passes under the eave and lays a door-shaped patch about 9 m deep diagonally across the floor, which is the Afterlight situation: a dark room, one hard patch, everything else lit by its bounce.
- Both walking directions work. Toward the manor the facade is front-lit and raked. Back toward the torii the blossoms are backlit and the shafts point at the camera.
- Damp ground after rain justifies puddles (Phase 2) without rain falling through hard sunlight.
- Amber Haze and Cold Dawn already put their sun on the −z side, so this matches how the district has been lit before.

**Check before the first bake.** Direct sun stays real-time (below), and the real-time shadow map only covers 52 m around the player. A tower 250 m away that blocks a 21° sun would shadow the garden in the bake but not in the game. Before baking I scan `WORLD.boxes` along five azimuths (±45° around the door axis) and elevations 18–28°, and pick the one whose path clears the skyline for the whole section and gives the best door patch. The numbers above may move by 10° as a result.

**What is baked and what stays live.** Afterlight stores direct sun and sky separately from bounced light and draws sun shadows from a shadow map. Same split here:

| Term | Static geometry | Moving objects |
|---|---|---|
| Direct sun | Real-time, existing shadow map, box fitted to the section in this Look | Real-time, same map |
| Sky light, all bounces, hearth and its bounce | Baked lightmap | Baked probe grid |
| Arrow glows, fire, explosions | Existing 16-light pool, unchanged | Same |

Keeping the sun out of the lightmap is what makes the size budget work: the lightmap holds only soft light, so it can be coarse, while shadow edges stay sharp and infected cast shadows on baked surfaces.

In this Look the 640-light clustered neon pool, the six lamp spotlights with their four shadow maps and the hemisphere light are switched off inside the section; their light is in the bake. That is the main source of headroom for the later phases.

## 4. Bake tool: Blender Cycles

Blender can do the whole job. No custom baker is needed.

- **Lightmaps:** Cycles bake, pass Diffuse with Direct + Indirect and Colour off, so the result is irradiance. Sky HDRI, hearth and sun all on; 8 diffuse bounces; 256 samples to start, then OpenImageDenoise and a 4-texel dilate. Afterlight used 768 samples and five bounces in its own tracer with direct light included; soft light only needs fewer.
- **Sun bounce without sun direct:** the sun's first hit is drawn live, so it must not be in the lightmap, but its bounce must be. That is the Indirect pass of a bake with only the sun lamp on.
- **Probes:** one mesh of tiny six-faced cubes, one per probe position, with ray visibility off so they shadow nothing, UV-packed into one small image. A single bake fills every probe with irradiance in six directions (an ambient cube). No per-probe renders.
- **Materials for bounce colour:** the exporter writes each triangle's base colour and material id; the bake script builds one diffuse material per id from a table of average albedos taken from the game's shader constants. Shoji paper is translucent so the sun side glows through.
- **Occluders outside the section:** the cherry forest ring, the hedge, and box stand-ins for the skyline are exported as shadow-only meshes.

Pipeline, three commands:

1. `node tools/photoreal/export_section.cjs`: Playwright loads the game, takes the built chunks that intersect the section, and writes `build/photoreal/section.glb` plus a manifest with a content hash per chunk.
2. `blender --background --python tools/photoreal/bake.py`: unwrap, bake, denoise, write EXR atlases, probe image and per-corner UVs. Needs Blender 4.2 LTS or later. The repo's existing `bpy` scripts already run this way.
3. `python tools/photoreal/pack.py`: encode to the shipped files in `baked/garden/` and print the size report.

Any change to section geometry or the sun needs a re-bake; Afterlight reports the same, at about 41 minutes for its pool on a Mac. I expect minutes here because the maps are small, but that is a guess until the first bake.

## 5. Lightmap UVs

Measured in the section: the merged `garden` chunks hold 203,001 triangles and 8,363 m² of surface with no `uv` attribute. Only 7,481 of those triangles are larger than 0.125 m², and they carry 6,107 m² (73% of the area). The interior alone is 30,174 triangles and 2,790 m², much of it hidden faces between stacked boards. So most of the area is a few large flat faces and most of the triangle count is small detail. Three treatments:

- **Ground: no UVs.** One top-down lightmap addressed by world x, z, the same way the existing occlusion map is. 1024 × 1024 over 80 × 80 m, 7.8 cm per texel.
- **Large flat faces (walls, floors, ceilings, beams, platform stone, gate, compound wall, torii, shrine): a second UV set generated in Blender.** Smart UV Project per chunk, islands scaled to a fixed density per class (exterior 12–16 texels/m, interior 20 texels/m), packed with 4-texel padding into two 1024 × 1024 atlases. Faces that the bake finds fully enclosed are collapsed onto one shared black texel so they take no atlas space. If Smart UV Project leaves visible seams on the long beams, xatlas is the fallback.
- **Everything small or organic (tubes, blobs, rounded boxes under about 0.1 m², trunks, blossom cards, the Meshy bushes, lanterns and trees): no lightmap.** Lit per pixel from the probe grid, like moving objects.

Getting the UVs back into a procedural world: the game rebuilds its geometry at every load, so the bake output is a sidecar of UVs per index-buffer corner, per chunk, 16-bit, keyed by the chunk's content hash. At load, in this Look only, the chunk gets a `uv1` attribute (vertices are split where two corners disagree). Probe-lit triangles get `uv1 = (−1, −1)`, so one material and one draw serve both kinds and the draw-call count does not rise. If a chunk's hash does not match (the world changed since the bake), that chunk falls back to probe lighting and the console says so.

## 6. Runtime design and isolation

- New file `src/photoreal.js`: loader, `uv1` injection, probe and lightmap nodes, reflection probe capture, exposure.
- **Materials:** a `NQ_PR` define on `NQMaterial`, added to `customProgramCacheKey`. Photorealism meshes use separate compiled programs; the six Looks' shader graphs are not touched and compile to the same code as today. In the variant, `NQLighting.indirect` takes irradiance from the lightmap or probes instead of the hemisphere light and occlusion map.
- **Post:** `buildPostGPU` is keyed by quality today; the key gains the Look, and Photorealism builds its own grade graph. The shared graph keeps its split tone, S-curve, shadow crush and vignette untouched.
- **Shared code edits are limited to:** the `THEMES.photo` entry and `THEME_ORDER`, the cache-key suffix, the post key, and one branch in `updateLights3` and `renderGPU`. Baked files are fetched only when the active Look is `photo`.
- **Sampler budget.** WebGPU allows 16 sampled textures per stage and the repo has already hit 17 once (the batched trees on Ultra). The Photorealism variant adds four (lightmap array, probe volume, two reflection probes) and drops the four lamp shadow maps. I will count bindings per variant in Phase 1 before anything else.
- **Outside the section** the Look renders with sun, sky and the existing occlusion map. It will look plainer than the baked section; that is expected.

## 7. Size budget and streaming

Current full download is about 34.6 MB. Cap for everything this Look adds: **8 MB**, target 6 MB.

| Data | Format | Budget |
|---|---|---:|
| Lightmaps: ground, exterior, interior, 1024² each | RGB, square-root encoded over a fixed range, lossy WebP (16-bit PNG if banding shows) | 1.0 MB |
| Optional dominant-direction maps, 512² each | RGB8 WebP | 0.3 MB |
| Probe grids: exterior 2 m × 2 m × 1.25 m (about 12,800 probes), interior 0.5 m (about 4,200) | Six RGB values per probe, RGBE in 8-bit PNG, expanded to a half-float 3D texture at load | 0.4 MB |
| `uv1` sidecar | 16-bit per corner, meshopt codec (already vendored) | 0.3 MB |
| Sky HDRI, 2k | RGBM WebP | 0.5 MB |
| Phase 2 PBR sets, up to 8 new 1k layers | Same packed strips as `textures/`, WebP | 3.0 MB |
| Phase 3 clutter and facade pieces | GLB through `tools/compress_glb.cjs` | 1.5 MB |
| Reflection probes | Captured at load with the existing cube camera | 0 |
| **Total** | | **7.0 MB** |

Lossy WebP is safe here only because the lightmap is soft and low-range. No new decoder or WASM is added; images decode in the browser like the existing JPEG strips, geometry through the vendored meshopt decoder.

Streaming, only when the Look is `photo`:

1. Title screen: nothing extra. The game boots as today.
2. After the title, when the world is ready: fetch `baked/garden/manifest.json`, then probes (smallest, lights moving objects first), ground lightmap, the two atlases with the UV sidecar, then material layers. Textures are uploaded with `renderer.initTexture` outside a frame, as `loadUltraTextures` does.
3. The Photorealism programs compile in one warm-up frame when the data lands, reusing the `warmShaders` approach, so nothing compiles mid-fight.
4. Until the data lands, and if any file fails, the section renders with sun, sky and the occlusion map and fades to the baked result over about a second. Selecting the Look mid-game triggers the same sequence.

## 8. WebGL2 fallback

| Keeps | Drops or simplifies |
|---|---|
| Lightmaps (ground, both atlases) | Volumetric shafts: replaced by height fog with an unshadowed sun glow |
| Probe grids (3D textures and half-float filtering are core WebGL2) | Box-projected reflection probes: one probe per zone, no parallax correction |
| Real-time sun shadow | Dominant-direction maps, if they ship |
| PBR sets, puddle mask, weathering, set dressing | Auto-exposure metering: two fixed exposures, switched by the indoor mask |
| Neutral grade, restrained bloom | Temporal AA (already Ultra and WebGPU only) |

The fallback already loses the clustered lights; in this Look they are off on both backends, so the two should match more closely than they do today.

## 9. Phases

Each phase ends with the matched screenshot set, the horde benchmark and a stop.

**Phase 1. Baked light.** Export, bake and pack tools. Lightmaps on ground and large faces, probe grid on everything else, including infected, bow and arrows. Look entry with the locked sun and sky. Temporary neutral exposure so the result can be judged.
Accept: shadowed surfaces show bounce colour from nearby lit ones; the door patch lights the hall; an infected walking from sun into shade and through the door changes tone smoothly; no light leaking through the hall walls. Expected cost: about neutral or better, because the lamp shadows and neon pool go away.

**Phase 2. Materials.** Poly Haven 1k sets for timber, planks, plaster, roof tile, flagstone, gravel, moss and rock, added as layers to the existing triplanar path; tatami stays procedural. Ground roughness mask: puddles from low spots in the baked height and occlusion data, mirror only there, rough elsewhere, no visible grid. Weathering placed by rule: streaks under eaves, sills and beam ends, moss on north-facing stone and at wall feet, darker wear where the path is walked, verdigris below bronze fittings. Bow: chamfered unit meshes for the viewmodel batch and edge wear computed from distance to the box edge.
Accept: ground reads as damp stone with separate puddles; no two wall bays look identical; bow edges catch a highlight. Expected cost: +0.2–0.4 ms GPU (estimate).

**Phase 3. Set dressing and facade depth.** Clutter where ground meets walls (leaf drift, stones, pots, buckets, tools, firewood, a broom), in batched meshes. Depth on the nearest facades: the manor front, gate and compound wall get recessed shoji frames, ledges, rain chains and downpipes as real geometry. These are scenery with no collision, added only in this Look so the other six and the nav mesh are unchanged. Re-bake.
Budget: at most +60,000 triangles in any view and +8 draw calls. Accept: no bare line where ground meets wall in the eight views.

**Phase 4. Reflection probes.** Three interior (tatami room, pantry, entry) and three exterior (court, manor front, path) cubes, captured once at load, box-projected, two nearest blended. Specular occluded by the lightmap so dark corners do not shine.
Accept: lacquer, bronze and wet stone reflect the room they are in. Expected cost: +0.2 ms GPU (estimate).

**Phase 5. Volumetrics, exposure, grade.** Half-resolution ray march of the sun shadow map with dithering and depth-aware upsample. Light ratios in physical proportion with one exposure value; metered auto-exposure from the bloom chain's smallest level, clamped and slow, fixed in capture mode. AgX-style tone curve, no split tone, no shadow crush, bloom well below any current Look, no streaks or halation.
Accept: shafts under the canopy and through the door; walking through the door adapts over about a second without blowing out; white plaster in shade reads neutral, not tinted. Expected cost: +0.6–1.0 ms GPU (estimate). If the total passes 15%, the first lever is skipping the mirror pass while the camera is indoors, where nothing is wet.

## 10. Verification

**Fixed camera list.** `[x, z, yaw, pitch, feetY]`, 1920 × 1080, High, bow hidden except B1.

| Id | Pose | Shows |
|---|---|---|
| E1 | 0, 170, π, −0.03 | Path from the torii to the manor |
| E2 | −19.7, 198.9, −0.886, −0.279 | Pond and stones |
| E3 | 0, 202.5, π, 0.05 | Gate and compound wall |
| E4 | −11, 201, 0, −0.12 | Across the pond with the 36-infected block |
| E5 | 5.5, 210.6, 2.6, 0.08 | Manor front, raking |
| I1 | 0, 213.92, π, −0.14, 1.16 | Hall from the entry |
| I2 | 2.85, 216.25, 2.395, −0.29, 1.16 | Hearth |
| I3 | −3.18, 221.36, −0.96, −0.23, 1.16 | Back toward the door from inside |
| B1 | as E1, bow drawn | Viewmodel |

I rendered E1–E5, I1 and I2 on the current build to confirm the poses frame what they should. A new `test/photoreal-views.cjs` captures all nine with seeded randomness, fixed game time, grain off, camera bob and shake off, lens water off, and fixed exposure. The game has no motion blur pass, so there is nothing to disable there. "Before" is the same list in Rain Noir, dry.

**Per phase:**

- Screenshots on WebGPU High and WebGL2 High, before and after side by side.
- `test/horde-ab.cjs` against the baseline build; report CPU, GPU, draw calls, triangles. Over 15%: stop, report, propose a fix.
- The six existing Looks: `test/looks.cjs` on both backends against a capture from `ebf4605`, expecting zero differing pixels on views with no particles, plus the existing `KEY_TRACE` dump to show their set of compiled programs is unchanged.
- Network log with a non-`photo` Look shows no request under `baked/`.
- A flicker check borrowed from Afterlight: two frames from cameras a hair apart must not differ by more than noise, to catch lightmap seams and probe popping.

**Final report:** what changed, measured cost per phase, bytes added per file, and what still looks wrong.

## 11. What will probably still look wrong

- **Blossom canopies.** 88,499 flat cards with a hand-drawn atlas. Probe lighting and backlight will help; they will not look like photographed foliage.
- **The infected and the Meshy props.** Their textures and proportions are stylised; correct lighting makes that more visible, not less.
- **Flat detail in shade.** A plain irradiance lightmap gives normal maps nothing to respond to away from the sun. The dominant-direction maps in the budget are the fix if Phase 1 screenshots show it.
- **Feet in shade.** With no sun shadow there, moving objects have no contact shadow below Ultra (GTAO is Ultra only). A blob shadow per infected is the cheap fix if it reads as floating.
- **The edge of the bake.** Looking out of the section to the lake or the suburbs shows unbaked ground next to baked ground. Fog and the forest ring hide most of it.
- **Shadow softness indoors.** One 2048 map over the section is about 3.5 cm per texel; the door patch edge will be softer than Afterlight's.
- **Fidelity ceiling.** Afterlight is a small enclosed room built for this. A garden with a horde, in the same frame budget as today, will get closer in the interior than outdoors.

## Phase 1 status (16 Dec 2026)

The first 256-sample bake ships under `baked/garden/`. The planning assumptions above and software baseline below predate the hardware checks.

- **The Look.** `THEMES.photo`, seventh in the menu. Own material variant (`NQ_PR` in the program key), own post graph (no split tone, S-curve or shadow crush), weather locked to clear and damp, lamp spotlights off.
- **Runtime.** `src/photoreal.js` and the `NQ_PR` blocks in `src/gpu.js`: lightmap and probe sampling, the stream after the title screen, a one-second fade, and a fallback to sun and sky light when files are missing or were baked for a different world.
- **Tools.** `tools/photoreal/export_section.cjs` (run), `bake.py` for Blender (Blender 5.2.2 LTS, HIP, RX 7900 GRE), `pack.py`.
- **Tests.** `test/photoreal-views.cjs` (the nine fixed views) and `test/photoreal-baseline.cjs`.

Changes from the plan above, and why:

1. **Sun direction.** Section 3 put the sun on the -z side at 21 degrees. The horizon scan it called for shows the city skyline standing 33 to 54 degrees high across that whole side, so that sun would be behind towers. The only low, clear arcs are to the east (azimuth 56 to 80 degrees from -z, horizon under 17 degrees) and due west. The Look now uses the east arc: `sunDir = (0.83, 0.342, -0.441)`, 20 degrees up, 62 degrees round from the door axis. It still reaches the door, at a slant: the patch inside is about 2 m deep instead of 9 m, and the east veranda and shoji wall take the sun.
2. **Lightmap UVs come from the game, not from Blender.** Section 5 planned a Blender unwrap and a UV sidecar matched to the game's vertices by hash. Instead `prLayout()` gives every flat rectangular face of at least 0.05 m2 its own rectangle, packed by a fixed rule, and the same code runs in the game and in the export. Nothing is stored, nothing has to be matched vertex for vertex, and the bake receives geometry that already carries its UVs. A hash of the rectangles ties a bake to the world it was made for. Cost: faces do not share charts, so there is a seam at every face edge (hidden by a one-texel border filled at pack time), and faces buried inside other geometry still take atlas space.
3. **One 2048 x 2048 lightmap and one 3D probe texture** instead of three atlases and two probe textures, to stay inside the 16-texture limit. Measured on WebGL2: the variant's largest fragment shader binds 12 textures with the lamp shadow maps released (16 before that).
4. **The bake is split by light and combined at pack time** (sky, sun after first bounce, manor lights). Changing the sun colour or the sky level is a re-pack, not a re-bake.
5. **Probes are ambient cubes in 8-bit**, square-root encoded like the lightmap, not half-float.

Original baseline (WebGL2, software renderer, 1280 x 720, High):

- The layout gives 6,536 charts at 14.4 texels/m outdoors and 28.8 in the manor; they fill the atlas outside the ground quarter.
- The stream works end to end with a placeholder bake (flat light, made only to test the path, not committed): manifest, probes, lightmap, then the fade.
- Garden horde in the new Look, unbaked: 476 draw calls and 8.36 M triangles a frame (mean of four frames), against 488 and 8.23 M in Rain Noir. Frame time is not measurable here.
- With no files under `baked/`, the Look reports the miss in the console and renders with sun and sky light.
- Rain Noir before and after: all 64 vertex programs identical; 47 of 48 fragment programs identical, and the last differs only in the auto-generated name of one uniform buffer. Two fixed frames differ from the base build by 15 raindrop-sized pixels in the garden view; a base-against-base control shows none there, so the particle random stream has shifted and I have not traced why. The hall view differs less between base and new than between two base runs (the hearth flickers).

How to regenerate the bake (Windows PowerShell, from the repo root, on this branch):

```
$env:LOOK='photo'; $env:Q='2'; node test/rebirth.cjs build/photoreal webgpu test tools/photoreal/export_section.cjs
blender --background --python tools/photoreal/bake.py -- --quick     # a few minutes; drop --quick for the real one
python tools/photoreal/pack.py                                       # needs numpy and Pillow
```

`--quick` bakes at 32 samples to prove the script runs on your Blender before spending time on 256. The result lands in `baked/garden/`; open the game with `?look=photo` to see it.

### Hardware verification

The layout now selects the longest edge as the diagonal for split right triangles. All 110 top triangles of the 55 floorboards receive UVs. The new layout has 6,814 charts at scale 0.81, hash `6f5eb736`. Cycles camera visibility stays enabled on receivers. The resulting 974 KiB package includes a 2048² lightmap and two grids of probes.

Run the regression check and capture from the repository root with Playwright and Chrome installed.

```powershell
$env:LOOK='photo'; $env:Q='2'; $env:H='1080'
node test/rebirth.cjs build/check webgpu test test/photoreal-check.cjs
```

Chrome 159 on AMD RDNA 3, WebGPU, 1080p High. Each run used 100 warmup frames, then 600 frames at a fixed simulation step with camera motion and repeated shots. Browser presentation pacing limits these results. The 1% low is 1000 divided by the mean of the six longest frame intervals in milliseconds.

| Scene | Average FPS by run | 1% low by run | Worst frame |
|---|---|---|---|
| Pond, 36 infected | 59.9 / 59.9 / 59.9 | 50.9 / 59.2 / 54.8 | under 22 ms |
| Manor, 12 infected | 57.9 / 59.9 / 59.9 | 13.2 / 59.0 / 53.3 | 369 ms |

The first manor run hit a stall at frame index 144. Investigate with a trace before claiming stable performance. No RTX 3060 or laptop results yet. The photo → noir → photo test checks that matching chart materials return.

## Phase 2 • Materials across all seven Looks

Full Neon, Rain Noir, Cold Dawn, Amber Haze, Brutalist Smog and Blackout share the new surface model with Photorealism. Only Photorealism streams daylight irradiance. Street paving and asphalt respond to wetness, timber uses grain and the first-person batch has rounded edges. Sakura Gardens adds mineral variation, wear along the main path, weathered plaster, roof tile detail, corrosion below bronze trim, moss at stone footings and distinct lighting levels for the paper screens. Tatami stays procedural. This is a material pass. The original district geometry and gameplay layout are unchanged.

### Assets and memory

The second texture bank uses [Poly Haven CC0 assets](https://polyhaven.com/license). In layer order the sources are [fine wood](https://polyhaven.com/a/fine_grained_wood), [hinoki](https://polyhaven.com/a/hinoki_planks), [plaster](https://polyhaven.com/a/clay_plaster), [tiles](https://polyhaven.com/a/grey_roof_tiles), [slate](https://polyhaven.com/a/slate_floor_02), [gravel](https://polyhaven.com/a/gravel_ground_01), [moss](https://polyhaven.com/a/mossy_rock) and [rock](https://polyhaven.com/a/rock_face_03). Run `python tools/pack_garden.py --fetch` with Pillow, then `python build.py`. The three new strips total 1.77 MB. The slate height map shares the blue channel of the roughness texture. Its low areas, a broad noise field and world occlusion control the puddles. The other six Looks share this material response without using daylight data at night.

The arrays retain the existing three bindings. High and Ultra allocate approximately 192 MiB for the full 16-layer RGBA8 arrays including mipmaps, up from 96 MiB. Starting in Performance halves both dimensions for approximately 48 MiB. Reload after changing quality to change the texture allocation. The original eight layers still load if the second bank is unavailable.

### Daylight bake

The new export includes nearby Meshy trees, shrubs, hedges and lanterns using their instance transforms and approximate diffuse colors. Shoji surfaces use a two-sided scattering material in Blender. The intermediate GLB is about 149 MiB and excluded from Git. Use the export and bake commands above with 256 samples, then `python tools/photoreal/pack.py --local 1.6`. The new package is about 891 KiB. The chart hash covers placement, so rebake after changing lighting, occluders or material colors even when the hash stays the same.

### Checks

Install Playwright and Chrome. From the game root in PowerShell run the following.

```powershell
$env:LOOK='photo'
$env:Q='2'
$env:H='1080'
node test/rebirth.cjs build/after webgpu test test/phase2-looks.cjs
$env:BENCH_LOOKS='photo,neon,noir,blackout,dawn,amber,smog'
$env:FRAMES='300'
$env:RUNS='1'
node test/rebirth.cjs build/combat2 webgpu test test/photoreal-check.cjs
```

The capture test visits five cameras in each Look. The combat test checks all 110 manor floor triangles, returns to Photorealism after Noir and exercises further Look switches after combat. Shadow-casting lights and fill lights use separate stable objects to avoid invalidating cached shadow maps. Use these short runs to spot frame pacing problems. Longer sessions are still needed to establish sustained performance.

On High, a regular mirror refresh that coincides with the sun shadow pass waits one frame. Camera jumps, resizing and invalidation bypass the delay. With at least 24 infected the sun and mirror refresh every third frame on High. Ultra retains per-frame updates. This trades slightly older reflections for lower rendering cost during a horde.


#### 1080p High combat check

Chrome 159 on AMD RDNA 3. One 300-frame window per scene and Look after 100 warmup frames, including browser presentation pacing. Both columns for the pond use Phase 2 materials. The first uses the previous refresh schedule. The second uses the revised schedule above. These short runs do not predict RTX 3060 performance.

| Look | Pond FPS, previous schedule | Pond FPS, revised | Pond 1% low, revised | Manor FPS, revised | Manor 1% low, revised |
|---|---:|---:|---:|---:|---:|
| Photorealism | 49.4 | 52.9 | 28.5 | 59.9 | 58.0 |
| Full Neon | 46.3 | 49.7 | 16.0 | 59.0 | 36.5 |
| Rain Noir | 47.4 | 49.6 | 13.8 | 59.2 | 38.1 |
| Blackout | 46.4 | 50.3 | 29.6 | 59.5 | 35.1 |
| Cold Dawn | 48.1 | 51.2 | 30.0 | 59.0 | 34.2 |
| Amber Haze | 47.6 | 50.9 | 30.2 | 59.2 | 38.4 |
| Brutalist Smog | 47.2 | 50.7 | 29.2 | 59.7 | 38.6 |

The pond missed the 60 FPS target with 36 infected. The slowest 1% was particularly uneven in Full Neon and Rain Noir. A longer trace should separate shader compilation, draw submission and GPU cost before any further quality changes.

## Phase 3 • Street elevations and Sakura Gardens

The procedural dressing in `src/dressing.js` uses a separate seed. The renderer adds no collision, wet areas, path blockers, pickups or light emitters. Each garden detail receives local lighting. Blender sees the group as occluders and bounce surfaces while the original 6,814 lightmap charts keep their coordinates. The updated 256-sample bake includes the new geometry. To limit Cycles to one matching GPU, add `--device 7900` after the Blender argument separator.

The garden group includes 47,586 triangles after welding. City hardware shares 46 m blocks, with an eight-draw and 60,000-triangle limit on the resident detail set. The planar mirror and dynamic shadows omit this fine layer. See `test/cinema-views.cjs` and `test/cinema-combat.cjs` for matched cameras and independent pacing and timestamp runs.


## Phase 4 • Local reflections and contact

Each Look has 16 offline, scene-rendered HDR captures. The first six cover the tatami room, entrance, pantry, veranda, court and garden. Ten more cover the plaza, station approach, rail yard, market, Warrens, metro and Nexus. The ray intersects a proxy box at each endpoint of an overlapping pair. The shader interpolates spatially and across four prefiltered roughness levels. Unsupported areas and missing atlases retain the district environment. Reflections on passing actors and weather come from direct lights and the live planar pass. Static captures cannot show moving actors.

One 768 × 1024 WebP per Look uses cube-root encoding over 0–6 linear radiance. The shader shares the existing occlusion and roof channels to fit the extra sampler. The loaded texture cache costs 3 MiB per visited Look. Regenerate the atlases from the built game with Playwright, Chrome and sharp available, then rebuild to refresh the cache key.

~~~powershell
$env:PROBE_BAKE=1
$env:LOOK='photo'
$env:H=432
$env:Q=2
node test/rebirth.cjs build/env webgpu test tools/photoreal/reflections.cjs
Remove-Item Env:PROBE_BAKE
python build.py
~~~

The shared cube camera now clears its reused depth buffer per face. Mirrored pavement uses the cached camera matrix like the pond, with soft clipping at the screen edges. A pooled instanced footprint darkens the ground beneath infected on every preset. High and Performance retain the original reflection resolutions.


## Phase 5 • Light in air, eye adaptation and output

WebGPU High and Ultra integrate directional light to the nearest opaque surface, capped at 42 m. The half-resolution pass takes nine or fifteen dithered comparisons against the current sun shadow map. Four depth-weighted taps reconstruct the light at full size. The bow and carried arrow composite afterward. Performance uses the cheaper height layer, directional haze and analytical point-light scattering. Shadowed sun shafts need High or Ultra, on either backend. Thin transparent surfaces cannot mask the shafts reliably.

Photorealism also has dusty rooms (`dust` in `src/theme.js`, `updateRoomAir` and `buildShafts` in `src/atmosphere.js`). The street haze is tuned for 40 m sightlines, so the metre or two of lit air behind a doorway added nothing visible. The nearest roofed volume of at least 40 m² now gets its own march of 18 steps (28 on Ultra), limited to the part of the ray inside it, with four shadow taps per step so the slits between shoji panels do not alias. The dust thins toward the open sides, levels off in large openings and fades over 16 to 24 m. The other six Looks have no `dust` value and skip the branch. `test/sun-shafts.cjs` captures each view with and without the sun in the air and walks through the manor door to check the fade.

A separate 12 × 8 target measures weighted log luminance before bloom, every twelfth frame with one asynchronous read at a time. This avoids reading the full frame and excludes first-person gear. Lightning pauses the reading. Gains range from 0.78 to 1.32 around a per-Look target. A smooth transition across each indoor boundary adds an independent adjustment. The time constants are 0.34 seconds to darken and 0.67 seconds to brighten. Captures fix the meter at unity by default. Set `NQ.EYE.live = true` in a test to include the normal meter.

The display transform combines the existing ACES approximation with a soft shadow toe and a hue-preserving highlight shoulder. One post graph per quality level handles all Looks. The color controls in `src/theme.js` set the final exposure, shaft tint, mist, bloom and practical lighting.

| Look | Direction |
|---|---|
| Photorealism | Daylight bake, low bloom, natural materials and stronger adaptation behind the shoji |
| Full Neon | Saturated tubes, cool lamps, colored spill and reflected shop fronts |
| Rain Noir | Rain in local light, cool air and warm pools beneath street lamps |
| Blackout | Sparse practical light, restrained night shadows and a rim on infected |
| Cold Dawn | Blue ground mist and a warm horizon |
| Amber Haze | Gold direct light and layered haze with controlled glare |
| Brutalist Smog | Muted mineral palette, low industrial haze and strong high-rise silhouettes |

### Combat and streaming

The cube pass now restores each instance batch's exact visibility. The previous restore removed zero-area stand-ins for breakable parts during warm-up. A jaw coming loose during combat then forced two expensive render-graph builds. Distant streets use a second draw range in the same index buffer, with a 9 m margin around the 92 m Performance or 141 m High threshold. Vehicle instances beyond 165 m are omitted in both modes. Ultra keeps full ranges. The live mirror skips the enclosed hall while preserving the views through the entrance.

### Local checks

Use Playwright with locally installed Chrome, and sharp for probe or comparison generation. Run commands from the game root. The baseline is a clean export of 16828ec. Set `ORIGINAL` to that export to measure or photograph the reference using the same tests, then clear it before running the current game. Match the output names ref, ref-pacing and ref-cost to final, final-pacing and final-cost. Use ref-gl and final-gl for WebGL2 stills.

~~~powershell
$env:LOOK='photo'
$env:H=1080
$env:Q=2
node test/rebirth.cjs build/final webgpu test test/cinema-views.cjs
node test/rebirth.cjs build/final-gl webgl test test/cinema-views.cjs
node test/rebirth.cjs build/switch webgpu test test/cinema-check.cjs
node test/rebirth.cjs build/gear webgpu test test/cinema-detail.cjs
node test/rebirth.cjs build/final-pacing webgpu test test/cinema-combat.cjs
$env:PROFILE=1
node test/rebirth.cjs build/final-cost webgpu test test/cinema-combat.cjs
Remove-Item Env:PROFILE
node tools/photoreal/compare.cjs build/comparison
$env:SCENES='photo-pond,photo-hall,neon-pond,neon-hall,noir-pond,noir-hall,blackout-pond,blackout-hall,dawn-pond,dawn-hall,amber-pond,amber-hall,smog-pond,smog-hall'
$env:ROUNDS=4
$env:FRAMES=30
$env:WARM=12
node test/horde-ab.cjs build/final-ab.json webgpu base=../baseline final=.
~~~

### Final texture and exposure checks

The renderer builds some WebGPU programs during loading, before the image arrays arrive. A shared fallback bound albedo, normal and roughness to one clamped sampler in those programs. It stretched an edge texel down the plaza and approach road. Independent repeating, filtered stand-ins match the resident arrays. The irradiance and reflection fallbacks use linear filtering. The probe bake was regenerated after those changes.

WebGPU meter rows start 256 bytes apart. The final row ends after 48 bytes, so deriving the row stride from the total buffer size included padding in the reading. The corrected path uses the native stride for each backend. The capture test verifies the return to exterior light, checks all 110 floor panel triangles and records the quarter-area shaft buffer on WebGPU. WebGL2 releases its cached MSAA read and draw targets before changing post graphs.

Sakura integration checks exercise navigation, spawning, grapple movement, pond edges, ice and weather. Run `node test/rebirth.cjs build/checked webgpu test test/sakura-checks.cjs` with LOOK set to neon. World comparison excludes only the transient spatial query stamp `_wq`. It compares the full collider geometry, walk list, navigation blockers, pond boundaries and pickups.
