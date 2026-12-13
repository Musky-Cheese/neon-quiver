# Model download size

Measured on 13 December 2026 against Overcharge (`08956e7`), on the owner's machine: Chrome 158.0.8127.108, RX 7900 GRE, 1920 × 1080, High, in the default Look (Rain Noir); the captures were repeated in Full Neon.

| | Before | After | Target |
|---|---:|---:|---:|
| `models/*.glb`, 31 files | 51,943,728 B (49.54 MiB) | **24,817,608 B (23.67 MiB)** | under 25 MB |
| Local requests before `NQ_READY` | 61,634,585 B (58.78 MiB) | **34,539,616 B (32.94 MiB)** | under 35 MB |
| Shader programs at ready, and through a play session | 137 WebGPU, 110 WebGL2, flat | 137 WebGPU, 110 WebGL2, flat | flat |

Both targets hold whether "MB" is read as 10⁶ bytes or as MiB. Triangle counts, texture sizes and vertex layouts are unchanged.

## What changed

1. **Geometry is meshopt-compressed** (35,426,952 → 9,485,491 B). `tools/compress_glb.cjs` re-encodes each GLB with `KHR_meshopt_compression`, the ratified form of `EXT_meshopt_compression`: the same container plus the denser version-1 vertex stream, worth 7% here. Three r186 registers both names against the same decoder. The decoder is `vendor/addons/libs/meshopt_decoder.module.js`, copied from three 0.186.1, and `GLBLoader` in `src/engine.js` is now the only place the game makes a GLTFLoader, so every load site (street props, cars, trees, plants, the rig, the breeds, the animation lab) has it.
2. **What the streams hold.** Positions and UVs stay floats, snapped to a power-of-two grid: positions to 1/8192 m, UVs to 1/16384. The tree and the hedge, which the game draws at several times their file size, use 1/32768. Normals are 12-bit and tangents 11-bit octahedral vectors. The loader turns the normals back into the Float32 attribute the game had before, so no vertex layout or shader differs. The breeds' skin weights were whole 255ths stored as floats; they are now stored as those bytes and restored to the identical floats. Everything else (colours, joints, part ids, the rig's own packed normals, animation tracks, indices) is bit for bit.
3. **Two loaders read meaning from raw positions, so those are protected.** `carParts()` sorts every car triangle into paint, glass, tyre and so on, and builds crease normals, with hard thresholds: snapping positions to any grid down to 2⁻¹⁸ m still flipped triangles, so `car_*.glb` keep their positions bit for bit. The street props' lamp masks compare positions with round-number planes (`y > 1.49`), so a snapped position is never allowed to cross a multiple of 5 mm. Checked on the finished files: `carParts()` returns the same 40,000 and 50,000 triangles with every attribute identical, and every lamp mask marks the same vertices and triangles in all three LODs.
4. **JPEG textures became WebP where that is a real saving at 42 dB** (20 of 36: 3,174,047 → 2,007,892 B). Each is encoded at the lowest quality that still measures 42 dB against the decoded JPEG. 16 stay JPEG: grainy normal maps that WebP cannot bring to 42 dB at any quality, and colour maps where WebP at 42 dB is no smaller. One texture is removed: `mz_walker.glb` carried a metal-roughness map that the breed loader never samples.
5. **Every compressed stream is decoded again with the shipped decoder and compared byte for byte before a file is written** (525 streams). Running the tool on its own output changes nothing.

## What was not changed, and why

**LOD triangle counts.** The far meshes cannot get meaningfully smaller without re-baking their textures. Their UV atlases are split almost per triangle (the cart's LOD2 has 4,412 vertices for 2,197 triangles), and a simplifier has to keep every seam. Held to half a 1080p pixel of error at the distance each mesh first appears (7 mm at 12 m, 20 mm at 34 m), meshoptimizer takes LOD1 from 65,198 to 61,472 triangles across the ten props and LOD2 from 19,297 to 18,921. `tools/optimize_glb.py` is written for the zombie and locks seam vertices as well. After compression the three LODs cost 3.56, 1.36 and 0.48 MB, so even halving both far LODs would save about 0.9 MB. LOD0 is 13,000 to 26,500 triangles; from 3 m a prop fills most of a 1080p screen, which leaves each visible triangle on the order of a hundred pixels, so there is nothing to remove at that distance without changing the silhouette. A real reduction needs a new atlas per LOD from the asset pipeline, which changes pixels at range and adds texture bytes: an option, not something to slip in here.

**Loading after `NQ_READY`.** Nothing is requested after ready, before or after this change, and that is deliberate in Overcharge: the boot sequence waits for every breed and builds every batch before the shader warm-up, which is what keeps the program count flat in play. A batch that arrives later brings its own programs (the Overcharge notes record one for the stone lantern's mirror pass), so moving props or plants behind ready would trade this download for mid-game compiles, and the place to change it is `src/startup.js`, which this task leaves alone. The 35 MB target is met without it. The other things requested before ready are the engine (4,075,790 B), the surface texture strips (3,799,214 B, High and Ultra), `game.js` and the fonts; sounds are not requested until Play.

## Request log

| Requested before `NQ_READY` | Before | After |
|---|---:|---:|
| models/ | 51,943,728 | 24,817,608 |
| vendor/ | 4,046,534 | 4,075,790 |
| textures/ | 3,799,214 | 3,799,214 |
| game.js | 1,481,279 | 1,483,174 |
| ads/ | 177,158 | 177,158 |
| fonts/ | 123,632 | 123,632 |
| index.html | 48,332 | 48,332 |
| favicon-64.png | 14,708 | 14,708 |
| **Total** | **61,634,585** | **34,539,616** |
| Requested after `NQ_READY` | 0 | 0 |

The same 63 files are requested (one more than before: the decoder). Sizes are file sizes; a host that gzips text would send `vendor/` and `game.js` smaller still.

## Every GLB

Positions: the largest distance any vertex moved. Normals: the largest angle. UVs: in texels of a 2048 map. Tangents move by at most 0.117°.

| File | Bytes before | Bytes after | Geometry before → after | Textures before → after | Triangles per LOD (unchanged) | Largest position / normal / UV change |
|---|---:|---:|---:|---:|---|---|
| car_sedan.glb | 719,756 | 269,040 | 718,944 → 267,526 | none | 40,000 | exact / 0.057° / no UVs |
| car_van.glb | 853,772 | 335,460 | 852,960 → 333,943 | none | 50,000 | exact / 0.056° / no UVs |
| mz_alpha.glb | 2,155,624 | 797,080 | 1,660,270 → 300,307 | 492,041 → 492,041 | 15,621 | 0.118 mm / 0.057° / 0.063 texel |
| mz_boss.glb | 1,205,116 | 368,208 | 867,130 → 151,654 | 334,679 → 211,724 | 15,167 | 0.121 mm / 0.057° / 0.063 texel |
| mz_brute.glb | 1,289,840 | 448,940 | 872,866 → 152,022 | 413,626 → 292,094 | 15,367 | 0.119 mm / 0.057° / 0.063 texel |
| mz_climber.glb | 1,163,480 | 283,088 | 886,336 → 140,959 | 273,837 → 137,294 | 15,596 | 0.119 mm / 0.055° / 0.063 texel |
| mz_runner.glb | 1,256,348 | 373,336 | 905,776 → 148,398 | 347,254 → 220,098 | 15,932 | 0.120 mm / 0.057° / 0.063 texel |
| mz_screamer.glb | 1,272,820 | 421,288 | 884,170 → 147,540 | 385,338 → 268,922 | 15,055 | 0.119 mm / 0.055° / 0.063 texel |
| mz_spitter.glb | 1,208,416 | 389,140 | 832,450 → 136,098 | 372,651 → 248,212 | 14,415 | 0.121 mm / 0.057° / 0.063 texel |
| mz_walker.glb | 1,389,912 | 362,860 | 960,346 → 160,812 | 426,003 → 197,216 | 16,087 | 0.122 mm / 0.057° / 0.063 texel |
| mz_walker_dock.glb | 1,336,376 | 462,440 | 925,300 → 149,227 | 407,767 → 308,422 | 16,390 | 0.120 mm / 0.059° / 0.063 texel |
| mz_walker_vendor.glb | 1,436,224 | 423,248 | 1,064,398 → 180,814 | 368,508 → 237,598 | 15,117 | 0.117 mm / 0.055° / 0.063 texel |
| prop_azalea.glb | 1,139,572 | 726,532 | 560,070 → 146,020 | 577,719 → 577,719 | 5,025 | 0.113 mm / 0.058° / 0.063 texel |
| prop_boxwood.glb | 1,629,212 | 823,708 | 1,087,024 → 280,503 | 540,407 → 540,407 | 10,144 | 0.120 mm / 0.058° / 0.063 texel |
| prop_hedge.glb | 1,009,112 | 613,892 | 514,054 → 144,766 | 493,278 → 466,256 | 4,729 | 0.029 mm / 0.055° / 0.063 texel |
| prop_hydrangea.glb | 1,411,368 | 809,864 | 822,644 → 220,134 | 586,938 → 586,938 | 8,834 | 0.121 mm / 0.057° / 0.063 texel |
| prop_kasuga.glb | 832,936 | 436,424 | 513,720 → 135,287 | 317,461 → 298,304 | 10,000 | 0.120 mm / 0.056° / 0.063 texel |
| prop_shrub.glb | 1,231,464 | 724,620 | 691,000 → 183,147 | 538,680 → 538,680 | 6,400 | 0.122 mm / 0.058° / 0.063 texel |
| prop_yukimi.glb | 808,760 | 484,184 | 442,920 → 117,338 | 364,087 → 364,087 | 9,000 | 0.118 mm / 0.055° / 0.063 texel |
| street_ambulance.glb | 2,887,416 | 1,613,844 | 1,863,588 → 587,825 | 1,019,434 → 1,019,434 | 23,498 / 7,600 / 1,900 | 0.121 mm / 0.058° / 0.063 texel |
| street_cart.glb | 3,586,212 | 2,073,148 | 2,211,038 → 695,728 | 1,370,836 → 1,370,836 | 25,038 / 7,798 / 2,197 | 0.120 mm / 0.059° / 0.063 texel |
| street_chair.glb | 2,539,752 | 1,154,520 | 2,005,440 → 618,033 | 529,912 → 529,912 | 22,400 / 7,400 / 3,300 | 0.116 mm / 0.058° / 0.063 texel |
| street_forklift.glb | 2,121,932 | 916,168 | 1,767,440 → 559,500 | 350,116 → 350,116 | 21,400 / 6,200 / 1,420 | 0.122 mm / 0.058° / 0.063 texel |
| street_gurney.glb | 1,908,472 | 871,912 | 1,520,220 → 481,471 | 383,878 → 383,878 | 17,400 / 5,100 / 1,850 | 0.121 mm / 0.056° / 0.063 texel |
| street_police.glb | 3,131,380 | 1,741,808 | 2,025,840 → 634,090 | 1,101,152 → 1,101,152 | 26,500 / 8,800 / 2,200 | 0.122 mm / 0.057° / 0.063 texel |
| street_pump.glb | 2,570,872 | 1,182,140 | 2,023,520 → 632,556 | 543,002 → 543,002 | 24,200 / 7,800 / 2,280 | 0.121 mm / 0.058° / 0.063 texel |
| street_scanner.glb | 1,725,264 | 925,476 | 1,170,320 → 368,317 | 550,590 → 550,590 | 15,100 / 5,100 / 1,200 | 0.121 mm / 0.057° / 0.063 texel |
| street_scooter.glb | 1,973,676 | 879,176 | 1,592,440 → 495,781 | 376,828 → 376,828 | 18,400 / 5,700 / 2,000 | 0.120 mm / 0.057° / 0.063 texel |
| street_vending.glb | 2,337,204 | 1,607,016 | 1,061,560 → 329,093 | 1,271,380 → 1,271,380 | 13,090 / 3,700 / 950 | 0.121 mm / 0.057° / 0.063 texel |
| tree.glb | 2,643,472 | 1,902,408 | 1,006,238 → 275,788 | 1,635,455 → 1,623,743 | 11,173 | 0.028 mm / 0.058° / 0.063 texel |
| zombie.glb | 1,167,968 | 396,640 | 1,116,930 → 310,814 | none | 51,669 | 0.117 mm / unchanged / no UVs |
| **31 files** | **51,943,728** | **24,817,608** | 35,426,952 → 9,485,491 | 16,372,857 → 15,106,883 | | |

## Every JPEG texture

| File | Map | Size | JPEG bytes | Bytes now | PSNR | Result |
|---|---|---|---:|---:|---:|---|
| mz_alpha.glb | colour | 1024×1024 | 251,280 | 251,280 | | JPEG kept: WebP at 42 dB would be 264,444 B |
| mz_alpha.glb | normal | 1024×1024 | 240,761 | 240,761 | | JPEG kept: WebP at 42 dB would be 477,564 B |
| mz_boss.glb | colour | 1024×1024 | 222,541 | 197,474 | 42.45 dB | WebP, quality 91 |
| mz_boss.glb | normal | 1024×1024 | 112,138 | 14,250 | 42.09 dB | WebP, quality 76 |
| mz_brute.glb | colour | 1024×1024 | 264,404 | 240,502 | 42.06 dB | WebP, quality 90 |
| mz_brute.glb | normal | 1024×1024 | 149,222 | 51,592 | 42.06 dB | WebP, quality 85 |
| mz_climber.glb | colour | 1024×1024 | 183,934 | 133,508 | 42.17 dB | WebP, quality 88 |
| mz_climber.glb | normal | 1024×1024 | 89,903 | 3,786 | 43.28 dB | WebP, quality 50 |
| mz_runner.glb | colour | 1024×1024 | 222,036 | 183,794 | 42.34 dB | WebP, quality 90 |
| mz_runner.glb | normal | 1024×1024 | 125,218 | 36,304 | 42.16 dB | WebP, quality 83 |
| mz_screamer.glb | colour | 1024×1024 | 249,840 | 230,506 | 42.39 dB | WebP, quality 91 |
| mz_screamer.glb | normal | 1024×1024 | 135,498 | 38,416 | 42.21 dB | WebP, quality 84 |
| mz_spitter.glb | colour | 1024×1024 | 245,002 | 222,880 | 42.11 dB | WebP, quality 91 |
| mz_spitter.glb | normal | 1024×1024 | 127,649 | 25,332 | 42.14 dB | WebP, quality 81 |
| mz_walker.glb | metal-roughness | 1024×1024 | 99,819 | 0 | | removed: the breed loader builds its material from the colour and normal maps only |
| mz_walker.glb | colour | 1024×1024 | 212,695 | 178,164 | 42.55 dB | WebP, quality 90 |
| mz_walker.glb | normal | 1024×1024 | 113,489 | 19,052 | 42.04 dB | WebP, quality 78 |
| mz_walker_dock.glb | colour | 1024×1024 | 268,144 | 268,144 | | JPEG kept: WebP at 42 dB would be 268,314 B |
| mz_walker_dock.glb | normal | 1024×1024 | 139,623 | 40,278 | 42.16 dB | WebP, quality 84 |
| mz_walker_vendor.glb | colour | 1024×1024 | 239,919 | 207,328 | 42.09 dB | WebP, quality 90 |
| mz_walker_vendor.glb | normal | 1024×1024 | 128,589 | 30,270 | 42.04 dB | WebP, quality 82 |
| prop_azalea.glb | normal | 1024×1024 | 424,029 | 424,029 | | JPEG kept: WebP only reaches 38.7 dB at its highest quality |
| prop_azalea.glb | colour | 1024×1024 | 153,690 | 153,690 | | JPEG kept: WebP at 42 dB would be 261,030 B |
| prop_boxwood.glb | normal | 1024×1024 | 423,248 | 423,248 | | JPEG kept: WebP only reaches 38.7 dB at its highest quality |
| prop_boxwood.glb | colour | 1024×1024 | 117,159 | 117,159 | | JPEG kept: WebP at 42 dB would be 118,480 B |
| prop_hedge.glb | normal | 1024×1024 | 460,694 | 460,694 | | JPEG kept: WebP only reaches 38.6 dB at its highest quality |
| prop_hedge.glb | colour | 1024×1024 | 32,584 | 5,562 | 44.03 dB | WebP, quality 50 |
| prop_hydrangea.glb | normal | 1024×1024 | 326,269 | 326,269 | | JPEG kept: WebP only reaches 40.8 dB at its highest quality |
| prop_hydrangea.glb | colour | 1024×1024 | 260,669 | 260,669 | | JPEG kept: WebP at 42 dB would be 402,256 B |
| prop_kasuga.glb | normal | 1024×1024 | 87,953 | 68,796 | 42.30 dB | WebP, quality 85 |
| prop_kasuga.glb | colour | 1024×1024 | 229,508 | 229,508 | | JPEG kept: WebP at 42 dB would be 349,992 B |
| prop_shrub.glb | normal | 1024×1024 | 352,423 | 352,423 | | JPEG kept: WebP only reaches 39.9 dB at its highest quality |
| prop_shrub.glb | colour | 1024×1024 | 186,257 | 186,257 | | JPEG kept: WebP at 42 dB would be 269,856 B |
| prop_yukimi.glb | normal | 1024×1024 | 103,338 | 103,338 | | JPEG kept: WebP at 42 dB would be 103,544 B |
| prop_yukimi.glb | colour | 1024×1024 | 260,749 | 260,749 | | JPEG kept: WebP at 42 dB would be 401,062 B |
| tree.glb | normal | 2048×2048 | 1,543,645 | 1,543,645 | | JPEG kept: WebP only reaches 39.1 dB at its highest quality |
| tree.glb | colour | 1024×1024 | 91,810 | 80,098 | 42.46 dB | WebP, quality 87 |

The street props' textures were WebP already and are untouched.

## Captures

`test/slim-capture.cjs` loads a build in headless Chrome on the real GPU, steps the game by hand and saves the canvas at fixed cameras: the plaza, Night Market and Sakura Gardens in rain, then 122 dry close-ups (every street prop, plant, lantern, tree and car from four sides at 3.5 m and from 18 m and 42 m, and all ten breeds in a line). `test/slim-diff.cjs` reports the share of pixels whose largest channel difference exceeds 8 of 255, and PSNR.

Three things had to be pinned before two loads of even the same build matched. Shadow, mirror and sky-cube refreshes run on frame-count cadences and the title screen draws a different number of frames on every load, so the harness starts every run on the same phase. Static light fades run on the wall clock, so the harness gives the page a clock that advances one 60 Hz tick per rendered frame, and lets the fades of the previous view finish before each shot. And three.js names every object it creates with `Math.random`: the compressed build makes 50 more buffer objects while loading, which left the game's shared random sequence 188 draws further on, so pickups and light flicker differed between builds while the models did not. The harness restarts the sequence at every shot. With all three pinned, two loads of one build differ on no pixel at all in the median close-up, and on at most 0.002% of pixels in the market and the garden.

**WebGPU**

| View | old-a vs old-b | old-a vs new-a | old-b vs new-a | new-a vs new-b |
|---|---:|---:|---:|---:|
| Plaza (rain) | 0.137% (52.6 dB) | 0.130% (52.2 dB) | 0.075% (53.9 dB) | 0.222% (50.3 dB) |
| Night Market (rain) | 0.000% (69.6 dB) | 0.007% (63.5 dB) | 0.007% (63.5 dB) | 0.001% (67.3 dB) |
| Sakura Gardens (rain) | 0.001% (69.1 dB) | 0.006% (61.5 dB) | 0.007% (61.4 dB) | 0.002% (67.6 dB) |
| 122 dry close-ups, mean | 0.154% | 0.216% | 0.218% | 0.233% |
| 122 dry close-ups, median | 0.000% | 0.006% | 0.006% | 0.001% |
| 122 dry close-ups, worst | 12.880% (breeds-near) | 14.488% (breeds-near) | 14.029% (breeds-near) | 13.404% (breeds-near) |

**WebGL2**

| View | old-a vs old-b | old-a vs new-a | old-b vs new-a |
|---|---:|---:|---:|
| Plaza (rain) | 0.277% (50.6 dB) | 0.201% (51.2 dB) | 0.178% (51.2 dB) |
| Night Market (rain) | 0.001% (67.5 dB) | 0.006% (63.8 dB) | 0.006% (64.0 dB) |
| Sakura Gardens (rain) | 0.002% (67.6 dB) | 0.008% (61.9 dB) | 0.008% (61.9 dB) |
| 122 dry close-ups, mean | 0.292% | 0.241% | 0.320% |
| 122 dry close-ups, median | 0.001% | 0.009% | 0.007% |
| 122 dry close-ups, worst | 14.779% (breeds-near) | 13.895% (breeds-near) | 16.670% (breeds-near) |

The columns are: two loads of the old build, old against new (against each old load), and on WebGPU two loads of the new build. Each cell is the share of pixels that differ by more than 8 of 255, with PSNR.

- **Plaza.** Rain streaks and the title's infected still vary from load to load, and old against new is the same size as two loads of one build.
- **Night Market and Sakura Gardens.** Two loads of one build differ on 0.000 to 0.002% of pixels, old against new on 0.006 to 0.008%: about 130 of the two million pixels, as isolated specks on the re-encoded props (the market's are on the noodle cart). Enlarged three times the two captures cannot be told apart. That is the 0.12 mm, 0.06° and 42 dB the encoder is allowed, and it is one thousandth of the 5 to 7% an unpinned reload differs by.
- **Close-ups.** The median close-up differs on 0.006 to 0.009% of pixels between builds, the same specks. The large values are not the models and appear between two loads of one build as well: the line of breeds (the infected are posed from animation state the harness does not restart), and the views with a burning barrel in frame (shrub, azalea), whose flame and embers come from a separate random generator in `src/fx.js` that the harness cannot restart.

**Full Neon.** The tables above are in the default Look, Rain Noir. The same check in Full Neon, with two views of 36 infected added (`HORDE=1`), two loads of each build and all four old-against-new pairs:

| View | WebGPU: two loads of one build | WebGPU: old against new (worst PSNR) | WebGL2: two loads of one build | WebGL2: old against new (worst PSNR) |
|---|---:|---:|---:|---:|
| Plaza (rain) | 0.204–0.218% | 0.188–0.302% (50.4 dB) | 0.000–0.369% | 0.305–0.319% (50.0 dB) |
| Night Market (rain) | 0.000% | 0.007–0.008% (62.8 dB) | 0.000% | 0.007% (63.4 dB) |
| Sakura Gardens (rain) | 0.001% | 0.012–0.014% (60.0 dB) | 0.000–0.001% | 0.013% (60.7 dB) |
| 36 infected, near block (dry) | 0.006–0.008% | 0.019–0.020% (53.4 dB) | 0.000–0.007% | 0.015–0.016% (54.0 dB) |
| 36 infected, deep rows (dry) | 0.000% | 0.017–0.019% (56.0 dB) | 0.000% | 0.017–0.018% (56.9 dB) |

It is the same picture: old against new sits at reload level in the plaza, and a hundredth of a percent or two above it everywhere else, as specks on the re-encoded models. With 36 infected filling the view that is at most about 410 of the two million pixels. In a 4× enlargement of the two areas holding most of them I could tell nothing apart except blossom petals, which fall differently on every load. Programs are 139 on WebGPU and 112 on WebGL2 in both builds, and no load logged an error.
No console errors or fallback warnings in any run.

## Shader programs

`renderer.info.memory.programs` was 137 on WebGPU and 110 on WebGL2 at ready, the same as before, and stayed there through a play session that visits three districts, spawns every breed, fires seven arrow types and sets off an explosion (sampled every 30 frames; `R3.warm.latePrograms` is 0).

## Reproduce

```powershell
npm ci --prefix tools/fal_assets --ignore-scripts
$env:NODE_PATH = "tools/fal_assets/node_modules"
node tools/compress_glb.cjs (Get-ChildItem models/*.glb) --webp --report report.json   # on uncompressed files; a no-op on these
python build.py
$env:CLOSE = 1
node test/slim-capture.cjs ../overcharge ../cap/old-a webgpu
node test/slim-capture.cjs . ../cap/new-a webgpu
node test/slim-diff.cjs ../cap/old-a ../cap/new-a
```

`node tools/compress_glb.cjs models/x.glb --plain --out build/plain` writes an uncompressed GLB again for the other model tools. Full numbers for every file, texture, capture and run are in [model-download.json](model-download.json).
