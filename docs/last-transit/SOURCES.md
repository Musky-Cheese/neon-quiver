# Last Transit · provenance and use

The new models, rig-free assembly recipes, relief and damage patterns, labels, layout, controls and comparison captures were created for Neon Quiver in this branch. They follow the repository LICENSE. The two fleet liveries and the local service numbers are fictional. No bought assets, generation credits, marketplace meshes, extra fonts or third-party trademarks were added.

## Texture sources

The ten scan sets below were downloaded directly as 1K JPEG maps from Poly Haven. The [Poly Haven license](https://polyhaven.com/license) dedicates the assets to [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Attribution is optional. This covers the asset files, separate from the website, API and preview imagery. No website art is bundled. [Source file ledger](../../tools/last-transit/sources.json) records the exact download URLs and SHA-256 digests of the 49 inputs.

| Authoring input | Use |
|---|---|
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Asphalt, wet pavement with a height-dependent water film |
| [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008) | Cast concrete, road dividers |
| [Red Brick 03](https://polyhaven.com/a/red_brick_03) | Brick coursework |
| [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02) | Rust, worn paint, steel and runoff masks |
| [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) | Furniture and freight timber |
| [Brown Mud 03](https://polyhaven.com/a/brown_mud_03) | Soil, edge staining |
| [Plastered Wall 02](https://polyhaven.com/a/plastered_wall_02) | Façade, scuffed coatings and surface variation |
| [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) | Bark and plant microtexture |
| [Painted Metal Shutter](https://polyhaven.com/a/painted_metal_shutter) | Ribbed shutter |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Stone, aggregate and dirt. AO channel defaults to white on this set. |

The surface baker uses 512 px output, combines ambient occlusion, roughness and metallic response in RGB, and provides a separate height field. It generates weave, grout, polymer, safety glass, weathered paint and wet surfaces with code. Material scale and metal response are artistic estimates. The 1024 px object atlas incorporates scan crops, printed notices, company marks and warning plates. Smoked glass is an opaque reflective proxy to avoid per-pane sorting.

## Existing materials and tools

- The source builders, theme definitions, vehicle shapes used in comparison views and city imagery come from Neon Quiver main at 54c0008. Original assets remain subject to their existing rights and provenance. In particular, old GLBs and screenshots are not relicensed as CC0.
- Runtime uses the existing [Three.js](https://threejs.org/) distribution under [MIT](../../vendor/LICENSE-three.js.txt), including its glTF loader. The vendored meshoptimizer decoder is MIT, copyright 2016–2026 Arseny Kapoulkine. The standalone HTML embeds the applicable MIT terms and both font notices. Chakra Petch and IBM Plex Mono are the existing [Chakra Petch](../../fonts/OFL-ChakraPetch.txt) and [IBM](../../fonts/OFL-IBMPlexMono.txt) SIL OFL fonts. Decal text is rasterized by Sharp using the build host's font fallback. No raw system fonts ship.
- The build runs the repository's meshoptimizer compressor and its pinned validator, Sharp and Playwright dependencies. These development packages are excluded from the output. No FAL, Meshy or hosted generation API runs.
- [ambientCG](https://docs.ambientcg.com/license/) was another CC0 option. [Fab Standard License](https://www.fab.com/eula) restricts standalone redistribution, a poor fit for an inspectable asset library. [Sketchfab licensing](https://sketchfab.com/blogs/community/refine-downloadable-model-searches-with-new-license-filters/) varies per download. Neither marketplace supplied assets. [Meshy](https://docs.meshy.ai/en/api/pricing) was excluded to avoid credit use. The [Blender glTF guide](https://docs.blender.org/manual/en/3.3/addons/import_export/scene_gltf2.html) informed PBR interchange. Programmatic geometry made precise pivots, deterministic variants and hand-selected detail levels reproducible without Blender.
