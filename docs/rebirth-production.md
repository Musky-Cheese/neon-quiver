# Art direction and production record

## References and decisions

The project uses original geometry and the game's existing materials, characters and effects. No reference-game meshes, photographs or film frames were imported. The goal was cinematic realism under stylized lighting. The resulting city still uses stylized geometry, exaggerated light and selective detail.

- **Scale and light.** The [Night City art direction talk](https://gdcvault.com/play/1027849/Art-Direction-Summit-Building-Night), [Blade Runner 2049 lighting analysis](https://www.studiobinder.com/blog/blade-runner-2049-cinematography-analysis/) and [Ghostwire Tokyo](https://bethesda.net/en-US/news/ghostwire-tokyo-gameplay-reveal-and-next-gen-details) informed the contrasting district palettes, broad shadow shapes and low shop lighting. Reflected colors are strongest where lit signs or open storefronts face wet ground.
- **Street life.** The [Kowloon alley archive](https://www.mplus.org.hk/en/collection/objects/kowloon-walled-cityalley-view-2-20181/), [Ameyoko market](https://www.gotokyo.org/en/spot/71/) and [Techland's vertical environment work](https://techland.net/blog/the-development-process-behind-dying-light-2s-environments-and-buildings) suggested layers of small businesses, worn services, galleries and roof crossings. The old residential gate gives way to a stair-lined street.
- **Transportation.** [JR East station information](https://www.jreast.co.jp/e/stations/e1039.html) and [Tokyo Metro's 17000 series](https://www.tokyometro.jp/corporate/enterprise/passenger_rail/cars/working/yur-fuk_17000/index.html) informed the gates, lanes and linked trains. The [Maasvlakte terminal](https://www2.apmterminals.com/en/maasvlakte/about/our-terminal) suggested separating the port into security, staging, transfer and water access. Tracks and ship structure are authored in sections so windows and doors can be real openings.
- **Outbreak and navigation.** [Royal London Hospital](https://www.hok.com/projects/view/royal-london-hospital/) informed the interconnected towers, emergency court and landing pad. The [Resident Evil 2 police station analysis](https://www.killscreen.com/horror-resident-evil-2s-police-station/), [Half-Life Alyx design interview](https://roadtovr.com/valve-half-life-alyx-game-design-interview-robin-walker/), [Metro Exodus team interview](https://developer.nvidia.com/blog/the-team-behind-metro-exodus/), [The Division 2 city study](https://news.ubisoft.com/en-us/article/2V0Yy0NmJsEnp36V4RiVmd/the-division-2-why-massive-chose-washington-dc) and [The Last of Us Part II developer interview](https://blog.playstation.com/2019/10/09/neil-druckmann-discusses-new-the-last-of-us-part-ii-details/) helped frame questions about long sightlines, return routes, grounded clutter and environmental clues. Notice the missed transfer, interrupted ward rounds, flood cancellations, abandoned freight and open meals.

## Seven static models

All seven production concepts came from the original prompts in [concepts.json](../tools/fal_assets/concepts.json). The description is followed by the shared art direction. Seeded 1024-square PNGs were inspected before single-image reconstruction with PBR enabled and generation type Normal. Reconstruction did not expose a seed in this payload. Blender in background mode, meshoptimizer and the [packing script](../tools/fal_assets/build_asset.py) scaled and optimized the meshes. The three detail levels share base color, metallic-roughness and normal WebP images. Runtime uses local GLBs. No fal account or service is needed to play.

| File stem | Application | Metres W × H × D | Triangles near / medium / far |
|---|---|---|---|
| street_ambulance | Emergency drop-off | 2.21 × 2.82 × 5.84 | 23,498 / 7,600 / 1,900 |
| street_chair | Wheelchairs at admissions and wards | 0.69 × 1.05 × 1.08 | 22,400 / 7,400 / 3,300 |
| street_forklift | Port shed and transfer yard | 1.30 × 2.30 × 3.90 | 21,400 / 6,200 / 1,420 |
| street_gurney | Beds and patient transfer | 1.04 × 1.46 × 2.23 | 17,400 / 5,100 / 1,850 |
| street_pump | Petrochem pump skids | 2.04 × 1.59 × 1.05 | 24,200 / 7,800 / 2,280 |
| street_scanner | Imaging and restricted diagnostics | 2.55 × 2.34 × 3.42 | 15,100 / 5,100 / 1,200 |
| street_scooter | Residential parking | 0.73 × 1.25 × 2.05 | 18,400 / 5,700 / 2,000 |

Combined size fell from 409,568,976 to 15,727,384 bytes. The first chair, gurney and scooter reductions did not retain adequate dimensions or silhouette. Revised mesh budgets used the same source reconstructions. The [manifest](rebirth-assets.csv) records seeds, texture widths, byte counts and SHA-256 hashes. [Build settings](../tools/fal_assets/assets.json) give yaw and dimensions. Detailed openings, articulated furnishings, track geometry, fabric and repeating small merchandise were modeled procedurally for precise silhouettes and reuse. All seven imported props are static. Wheels and hinges are visual details. District builders supply simplified collision separately.

## Spending, model choice and usage

The user ceiling was **under $20**. One private queue ledger had a persisted $9 ceiling and reserved $8.12 across 14 generation submissions. The [redacted request log](rebirth-costs.csv) sums to **$5.11 estimated**. Seven [FLUX.2 Pro](https://fal.ai/models/fal-ai/flux-2-pro) concepts used one unit each at $0.03. Seven [Hunyuan 3D 3.1 Pro](https://fal.ai/models/fal-ai/hunyuan-3d/v3.1/pro/image-to-3d) models used 35 reported units each at the live unit price of $0.02. The total is computed from usage and unit prices. No account invoice was available. Earlier work in [FAL-ASSETS.md](../FAL-ASSETS.md) belongs to the production baseline. Keep one ledger per budget, never start a second ledger to retry a submission. No automatic resubmissions. Local controls cannot govern other clients or account-level adjustments.

The Petrochem update accounts for $0.73 of that estimate. Its pump uses one additional concept and one reconstruction. The control building, steelwork, screens, vessels and stairs were built locally.

The existing Hunyuan workflow already preserved colors and PBR channels in indexed glTF. Only this reconstruction model was purchased for Rebirth. The alternatives below were assessed from their listings and the repository's previous experiments. Rates are a snapshot, not standing quotes.

| Alternative | Evaluation |
|---|---|
| [Meshy 6 Preview](https://fal.ai/models/fal-ai/meshy/v6-preview/image-to-3d) | Textured image-to-mesh candidate, listed at $0.80 per generation. No advantage established for this static PBR workflow. |
| [Tripo 2.5](https://fal.ai/models/tripo3d/tripo/v2.5/image-to-3d) | GLB or FBX, standard or HD textures with PBR, $0.30 or $0.40 respectively. Optional quad topology adds cost. |
| [TRELLIS.2](https://fal.ai/models/fal-ai/trellis-2) | GLB option with remeshing and texture controls, $0.25–0.35 depending on resolution. The previous three-prop trials favored Hunyuan for the selected meshes. |
| [Idol](https://fal.ai/models/speridlabs/idol) | $0.10 single-view splat reconstruction. Its point representation would need a separate path from the game's indexed triangle batches. |

Neither reconstruction nor rigging was applied to characters. Rigged output was unnecessary for the static prop set and no candidate's rig quality was verified. Existing animation and rig files remain unchanged.

**Rights record.** The selected model listings displayed commercial use. The [fal service terms](https://fal.ai/legal/terms-of-service) cover output rights and limitations, including no warranty of originality or non-infringement. The project retains its [existing license](../LICENSE). No new third-party sample packs were added. The source bundle was kept local for the owner. These notes do not assert exclusive rights to generated outputs or a blanket license to resell raw models.

## Offline rebuild

Unpack the local source archive into `build/rebirth`. Only seven PNGs, seven raw GLBs and seven build reports belong in that archive. Keep queue databases and signed URLs private. With Python, Pillow, NumPy, Blender 5.2 and the asset tooling installed, run from the repository root.

```sh
npm ci --prefix tools/fal_assets --ignore-scripts --no-audit --no-fund
python tools/fal_assets/build_asset.py ambulance chair forklift gurney pump scanner scooter --work build/rebirth
node tools/fal_assets/validate.cjs
python tools/fal_assets/test_generate.py
python build.py
node --check game.js
```

The build scripts for the web game consume checked-in optimized files. The raw archive, Blender and the generation toolchain are unnecessary for the ordinary production build.
