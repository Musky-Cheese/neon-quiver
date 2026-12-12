# Neon Quiver street assets

This document describes the earlier three-prop baseline. See [Rebirth production notes](docs/rebirth-production.md) for the additional six models, updated ledger limits and local source package. In Rebirth two of the original ramen cart positions use other cart recipes.

The `fal-asset-pipeline` branch contains the playable build, three optimized street models and offline build tools. The baseline is `7a229ac`. The game loads ordinary local files and never contacts fal.

## Find the models

From the game root, run `python tools/animlab.py --no-open --port 59823` and visit [the Full Neon game](http://127.0.0.1:59823/index.html?look=neon). Use the normal game entrance. The URL selects a temporary Look.

| Prop | Where to look | Instances | Near / medium / far triangles | File size |
| --- | --- | ---: | ---: | ---: |
| Unit 07 cruiser | Outside INK + STEEL at (15, −17), second wreck at (−2.8, −58) | 2 | 26,500 / 8,800 / 2,200 | 3,131,380 B |
| KIBA drink machine | Plaza perimeter by KAIJU NOODLE at (19, −38.8), four more in the plaza and two in the metro | 7 | 13,090 / 3,700 / 950 | 2,337,204 B |
| Ramen cart | Night Market, along the lane at (88, −4), (104, 5), (121, −6) and (131, 4) | 4 | 25,038 / 7,798 / 2,197 | 3,586,212 B |

The 3 files total **9,054,796 bytes**, a 95.3% reduction from the three selected raw GLBs (191,980,460 bytes). This is additional download traffic when the browser cache is cold. The original sedan is still needed elsewhere. All 13 placements share the three files. WebP reduces transfer size. The browser decodes textures for the GPU.

## Model selection and costs

The art direction uses chipped industrial paint, graphite bodywork, vermilion trim and restrained local lighting. Each [FLUX.2 Pro](https://fal.ai/models/fal-ai/flux-2-pro) concept was generated once at 1024 × 1024 on a neutral background. The same image went to both reconstruction models.

| Prop | [TRELLIS.2](https://fal.ai/models/fal-ai/trellis-2) at 1536 | [Hunyuan 3D 3.1 Pro](https://fal.ai/models/fal-ai/hunyuan-3d/v3.1/pro/image-to-3d) PBR | Why the Hunyuan mesh was selected |
| --- | ---: | ---: | --- |
| Cruiser | 95,842 tris · 5.18 MB | 497,076 tris · 61.14 MB | More defined split panels, wheel wells and light bar. Door markings redrawn for consistency. |
| Machine | 100,286 tris · 5.83 MB | 495,166 tris · 64.35 MB | More distinct drinks and recessed controls. Shelf emission reduced and the marquee repainted. |
| Cart | 96,335 tris · 5.47 MB | 495,468 tris · 66.48 MB | Stronger counter detail, spokes, utensils and lanterns. Redrawn curtain lettering and warmer under-canopy lighting. |

TRELLIS returned 2K color and packed metallic/roughness textures. Hunyuan supplied 4K versions plus a normal map. That extra surface detail survives at playing distance after reduction. [Meshy 6 Preview](https://fal.ai/models/fal-ai/meshy/v6-preview/image-to-3d) was evaluated on pricing and capabilities only. The two completed sets already yielded usable options. Small menu text and bottle labels remain impressionistic, and reverse views are reconstructions from a single photo-style concept.

| Generation | Concept | TRELLIS.2 | Hunyuan PBR | Estimated total |
| --- | ---: | ---: | ---: | ---: |
| Police | $0.03 | $0.35 | $0.70 | $1.08 |
| Vending | $0.03 | $0.35 | $0.70 | $1.08 |
| Cart | $0.03 | $0.35 | $0.70 | $1.08 |
| Total | $0.09 | $1.05 | $2.10 | **$3.24** |

The [fal pricing API](https://fal.ai/docs/documentation/model-apis/pricing) and returned billable units gave 1 × $0.03, 7 × $0.05 and 35 × $0.02 per asset. The live Hunyuan unit price was higher than the public model page. These estimates use the live rate. The estimate endpoint did not supply a usable advance quote. The provider invoice is authoritative. $1.76 of the $5 cap remained by this estimate. The conservative reservation was $4.53, including padding.

The request ledger assigns the whole job cost to the submission row. The 10 pricing checks, one estimate query, 70 status polls, nine result fetches and nine downloads each have estimated inference cost $0. Together with nine submissions this accounts for all 108 requests. Queue locations, signed media links and credentials are excluded.

## In-game checks

Two rounds of alternating before/after rendering used the same six camera matrices, fixed time, rain, seed, Full Neon, 65° FOV, High quality, 100% scale and 1440 × 900. Each round warmed both pages for 18 frames and alternated which build rendered first. A timed batch contains 10 frames followed by GPU completion. Each view has 30 batches per build across the two rounds. Chrome 158 on Windows reported an AMD RDNA 3 WebGPU adapter.

| View | Original median | Updated median | Change |
| --- | ---: | ---: | ---: |
| Cruiser 1 | 6.85 ms | 7.01 ms | +0.16 ms |
| Cruiser 2 | 9.93 ms | 10.20 ms | +0.27 ms |
| Vending 1 | 5.88 ms | 5.81 ms | −0.07 ms |
| Vending 2 | 12.07 ms | 10.80 ms | −1.27 ms |
| Cart 1 | 4.92 ms | 5.23 ms | +0.31 ms |
| Cart 2 | 4.36 ms | 4.64 ms | +0.28 ms |
| Mean of six medians | **7.34 ms** | **7.28 ms** | **−0.05 ms** |

Means and changes use unrounded values. Typical cost was close overall. The gain in one vending view offsets four small increases. Across all passes, mean draw calls rose from 360.8 to 370.3 and triangles from 2,990,097 to 3,000,407. These are static renderer timings with no waves, HUD or first-person model. Load times, other GPUs and busy gameplay can differ. Earlier single-build runs varied with system load. Only paired runs contribute to this table.

The WebGL2 fallback also rendered all six views. At camera offsets 4, 22, 80 and 4 meters every prop switched through LOD 0, 1, 2 and 0 on both backends. The layout hash matched the baseline across 1,040 boxes, 322 circles, 61,009 navigation cells, ad placements, car spots, supplies and steam. A separate 120-tick test at 60 Hz near the cruiser ended with identical positions, gait and head coordinates for three walkers. Khronos glTF validation reported zero errors and zero warnings on each shipped GLB.

## Rebuild offline

The checked-in GLBs already work. To reproduce them, extract the supplied `Fal-Source-Assets.zip` directly into `build/fal`. It includes three concepts, six original GLBs and SHA-256 checksums. The three source models selected in `tools/fal_assets/assets.json` must be in that directory. The image and alternate model files are only required for the comparison gallery.

Tested on Windows with Python 3.12, Node 24, Chrome and Blender 5.2.2 LTS. The baked markings use Arial Black and Yu Gothic Bold from Windows Fonts. Set `--blender` to the executable if it is outside PATH and the default Windows location. For other fonts, update `finish.py` or omit the optional `markings` field for new assets.

```powershell
npm.cmd ci --prefix tools/fal_assets --ignore-scripts --no-audit --no-fund
python -m pip install numpy==2.3.5 Pillow==12.3.0
python tools/fal_assets/test_generate.py
python tools/fal_assets/build_asset.py police vending cart
node tools/fal_assets/validate.cjs
python build.py
node --check game.js
```

To iterate on one model without touching the playable files, run `python tools/fal_assets/build_asset.py cart --dest build/trial`. The build also writes a per-asset JSON report into the work directory. Rebuilding all three from the source archive reproduced the checked-in GLBs byte for byte on the test machine.

- The input contract is one embedded, indexed, UV-mapped static triangle mesh and one glTF metallic/roughness material. Skins and external file references are rejected. Use the existing rig and capture tools for characters.
- The headless Blender pass starts with factory settings and automatic script execution disabled. It applies transforms, removes loose and degenerate geometry, triangulates, aligns the ground pivot and fits the dimensions specified in meters. Blender decimates the two distance meshes.
- Meshoptimizer simplifies the near mesh using normals and UVs and reorders its indices. The exporter computes per-LOD tangents, quantizes them to signed normalized 16-bit values and bakes original signage into the UV atlas. Use fresh marking coordinates or disable the stencils when changing the geometry.
- Each GLB holds three named scenes, one primitive per scene and one shared material. The 2048 px sRGB base uses WebP quality 92. The 1024 px packed map uses five-bit channel quantization followed by lossless WebP. Roughness is green and metallic is blue. The 1024 px tangent normal map uses quality 91. The loader needs EXT_texture_webp and KHR_mesh_quantization.
- Python checks placement, dimensions, finite attributes, UV extent, index bounds and descending triangle counts within 8% of the targets. The Node check runs the Khronos validator, decodes the images and enforces scene, texture and budget rules.
- `src/street-assets.js` registers one Three.js BatchedMesh per kind. It selects detail by camera distance and quality with hysteresis. `src/gpu.js` reuses the game's existing material, reflection, weather and clustered lighting path. The cruiser has local fill light. The cart uses warm counter light. Original props remain available if a file fails to load.
- `src/props.js` retains the original collision footprints and random draws. `src/r3.js` excludes only the two replaced wrecks from the old car batch. No enemy animation, character assets, movement logic or combat rules changed. `build.py` generates cache keys for the new files.

## Repeat the comparison

Run from the repository root with Chrome installed. This reconstructs the baseline from Git without switching branches. The paired test serves both builds locally inside Playwright and checks camera matrices and layout. The report builder accepts more before/after directory pairs to pool repeat measurements.

```powershell
New-Item -ItemType Directory -Force build/fal/base
git archive --format=zip --output=build/fal/base.zip 7a229ac index.html game.js
Expand-Archive -LiteralPath build/fal/base.zip -DestinationPath build/fal/base -Force
node test/assets.cjs build/fal/pair1 webgpu 2 build/fal/base
node test/assets.cjs build/fal/pair2 webgpu 2 build/fal/base
node test/assets.cjs build/fal/gl webgl 2
node tools/fal_assets/preview.cjs build/fal/preview build/fal/police-trellis.glb build/fal/police-hunyuan.glb build/fal/vending-trellis.glb build/fal/vending-hunyuan.glb build/fal/cart-trellis.glb build/fal/cart-hunyuan.glb
node tools/fal_assets/review.cjs build/fal build/fal/Fal build/fal/pair1/before build/fal/pair1/after build/fal/pair2/before build/fal/pair2/after
```

Open `build/fal/Fal-Asset-Review.html` locally. The split view compares the actual game. The thumbnails open the concept and neutral studio renders. The preview tool also accepts optimized GLBs and renders the lower LODs in views 4 and 5. In-game measurements and screenshots are independent of the studio renderer.

## Future paid generation

The initial experiment is finished. These commands are for a separately authorized future run. **Only `submit --spend` places a paid job.** Never paste a key into commands or source. The Python client reads the Windows process or user environment variable `FAL_KEY` in memory. No SDK or client-side credential is needed. Only the HTTPS pricing and queue hosts receive the credential. Downloads have no authorization header.

```powershell
python tools/fal_assets/generate.py pricing --work build/next
python tools/fal_assets/generate.py submit --work build/next --assets cart --model flux --spend
python tools/fal_assets/generate.py collect --work build/next --wait 300
python tools/fal_assets/generate.py submit --work build/next --assets cart --model hunyuan --spend
python tools/fal_assets/generate.py collect --work build/next --wait 600
python tools/fal_assets/generate.py report --work build/next --csv build/next/requests.csv
```

Substitute `trellis` for the alternative. A concept must finish first. Repeat `collect` for a pending job. Check the fal dashboard after an uncertain submission. The client makes no automatic resubmissions. See the [queue API](https://fal.ai/docs/api-reference/inference-api).

Keep the same work directory for the entire budget. The SQLite journal in that directory holds private queue and download URLs. Never publish it. Export the redacted CSV instead. A transaction reserves $0.06 per concept, $0.35 per TRELLIS run and $1.10 per Hunyuan run before submission. The $5 limit applies to that journal and the defined payloads. Starting another directory creates another ledger. This local guard cannot control other clients or provider billing changes. Recheck unit pricing, options and reservations before modifying a payload. The client halts on higher unit prices, unexpected billed units, duplicate jobs and over-budget submissions.

For a new prop, add a seed and single-object description in `concepts.json`, then inspect the generated GLBs in the studio. Add the selected source, yaw, dimensions, triangle targets and texture sizes in `assets.json`. Tune placement, any light mask and the original fallback in the game, then add matching camera views and gallery text for the new kind.
