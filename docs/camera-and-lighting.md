# Camera, lighting and graphics

[Play Neon Quiver](https://musky-cheese.github.io/neon-quiver/) · [Controls](../README.md#controls)

For a first run, choose **Rain Noir** and leave **High** and **Auto** selected. Walk from the wet plaza into the ramen shop, then turn back toward the street. Look at the ends of the sleeves, the lettering reflected in the paving, the steam behind the counter and the gradual exposure change at the door. Repeat the walk in **Photorealism** to see how the same surfaces respond to direct sun.

## Choose a camera and HUD

| Camera | What changes |
| --- | --- |
| Body camera | Wide lens, slight roll into a turn, footfall and landing movement. Drawing the bow steadies the view. |
| Stabilized | Milder lens curvature with the additional body motion switched off. This is the default for a new player who requests reduced motion. |
| Classic | Straight projection without the added body motion. |

Mouse movement still sets the aim directly. [The camera code](../src/camera.js) projects the aim point and world markers through the same lens as the picture. Watch the bow sight and a distant sign while drawing. The hand can settle behind a turn without moving the shot.

**Compact** keeps combat information near the edges and uses short light markers for distant supplies. **Minimal** leaves the identifying lights on the equipment and hides those markers. **Full** restores the larger readout and extends the markers. Hold **M** to show Full temporarily. The title and pause menus share these settings.

## Explore the seven Looks

The links open a preview. Changing a Look in the game saves the choice.

| Look | Where to look |
| --- | --- |
| [Rain Noir](https://musky-cheese.github.io/neon-quiver/?look=noir) | Watch shop lights and shelter signs break up across the wet plaza. |
| [Brutalist Smog](https://musky-cheese.github.io/neon-quiver/?look=smog) | Look down a row of port cranes. The distant steel loses contrast in the haze. |
| [Amber Haze](https://musky-cheese.github.io/neon-quiver/?look=amber) | Face the sun across the garden pond and move between the stepping stones. |
| [Cold Dawn](https://musky-cheese.github.io/neon-quiver/?look=dawn) | At the fuel station, compare the open road and the cool underside of the canopy. |
| [Blackout](https://musky-cheese.github.io/neon-quiver/?look=blackout) | Sweep the flashlight across the hospital or a train with **F**. Light and shadows move across the fittings. |
| [Full Neon](https://musky-cheese.github.io/neon-quiver/?look=neon) | Move between the market stalls to see the colour from neighbouring signs on metal, glass and fabric. |
| [Photorealism](https://musky-cheese.github.io/neon-quiver/?look=photo) | Follow the suburban road past the trees. Look for shadows on the gloved hand and light bouncing into the porches. This Look holds dry daylight. |

## Choose a graphics preset

| Feature | Performance | High | Ultra |
| --- | --- | --- | --- |
| Sun shadow map, pixels per side | 1,024 | 3,072 on WebGPU, 2,048 on WebGL2 | 4,096 |
| Local shadow maps | 1 × 512 | 4 × 1,024 | 4 to 6 × 2,048 |
| Sunlight through mist | Analytical fog | 9 steps up to 0.92 million pixels | 15 steps up to 2.07 million pixels |
| Ground cover distance | 19 m | 33 m | 52 m |
| Base reflection width relative to the main frame | 50% | 81% | 100% |
| World antialiasing | Single sample | 4× MSAA | Temporal on WebGPU, 4× MSAA on WebGL2 |

High targets a 60 Hz display on a capable desktop. Ultra adds ground-truth ambient occlusion and increases detail and shadow distance. A WebGPU device with a 16-texture limit uses five shadowed local lights on Ultra. WebGL2 uses four. The remaining lamps provide fill. The flashlight uses the first slot when active.

**Auto** starts at the screen's render size, with a 720p pixel budget on Performance. Under sustained load, the renderer first reduces the cost of secondary passes including reflections. It can then lower the main frame to 92%, 84%, 76%, 68%, 59% or 50% per axis. On Ultra, the sun and wet reflections can update every third frame under load. Camera jumps and newly loaded geometry trigger an immediate reflection update. The renderer waits for a run of steady frames before increasing resolution. Recovery takes longer after an unsuccessful increase. Auto also checks whether a lower resolution actually improved frame time. If the browser keeps delivering a fixed rate from 24 to 54 Hz across several lighter settings, it probes back toward full detail. Mixed 16.7 and 33.3 ms frames still count as missed refreshes. A heavy GPU load can still reach 50%. Menus, hidden tabs and the capture harness do not drive the controller.

**Fixed resolution** keeps the chosen percentage. Fixed Ultra can supersample by 1.5× before applying the percentage, subject to the device pixel ratio and the 8.3 megapixel cap. For a predictable 1080p check on a 1080p display with 100% scaling, start with High at 100%.

**Sharpness** controls local contrast on the final image. The default is 65%. The internal pixel readout describes the scene before the lens pass. High and Ultra map the scene directly onto the output grid before adding film grain. This preserves detail when scaling and keeps grain tied to the display. Performance can run that last pass at scene resolution to save work on a large or overloaded screen.

The browser prepares shaders at launch and when a new graphics preset needs them. The first switch can take tens of seconds on some drivers. The game holds the menu open and keeps the previous view visible until the first new frame finishes. Performance uses 512-pixel texture layers. High and Ultra use 1,024-pixel layers. Switching updates the texture budget in the same session. High and Ultra now reuse the same set of shadow lights on each backend. When switching down, any unused spot map shrinks to 4 × 4 with zero shadow strength. Starting on Performance still builds a single local shadow.

## How the scene is built

- **Light and reflections.** Street surfaces, rooms, public buildings and market stalls use precomputed light. The garden uses a separate Cycles bake. Sun shadows, the flashlight, rain, animated lights and the wet street mirror run in the browser. The [reflection system](../src/reflections.js) blends nearby captures from 240 sites per Look. Each of the seven atlases uses a 1,536 × 3,456 texture. Those captures describe the stationary environment. The wet street mirror also draws moving actors.
- **Street and room light.** The [indirect lighting shader](../src/indirect.js) reads precomputed sky visibility and direction at street level and four heights. Room charts cover 34 shops. The [visibility test](../src/shop-visibility.js) skips the street mirror and outside batches when the view stays inside a shop. View changes toward a window or doorway restore them.
- **Materials and air.** [Surface shading](../src/gpu.js) combines roughness, normal detail and weathering with local light. The [sky](../src/clouds.js) and [atmosphere](../src/atmosphere.js) respond to the Look. Rain, flame, exhaust, sparks, fabric and [loose street debris](../src/windfall.js) use the same wind direction. The edge of the fuel canopy sheds water from its gutters. A small luminance history on the GPU controls exposure without copying the image to the CPU.
- **The archer.** [Bow hardware](../src/bow-hardware.js) includes moving cams, cables and limbs. The [draw fingers](../src/fingers.js) follow individual joints through the release and the return to the nock. The [body rig](../src/archer.js) places feet on the ground and supplies a shadow. [Surface contacts](../src/imprints.js) locate boot prints and arrow impacts on scene triangles. Water and snow on the gloves and bow respond to shelter and movement.
- **Supplies.** The [medical bag, quiver and special arrow case](../src/supply-cases.js) use metres in the scene and millimetres in their geometry builder. Each case falls to a sampled floor, bounces twice and holds its orientation. Collection still uses the original 1.7 m horizontal radius and 25 second lifetime.

The built game ships with the meshes, textures and lighting it needs. Normal edits do not require offline rendering. See the [asset credits](../README.md#credits) and [lighting tools](../tools/photoreal/) when rebuilding those assets.

## Check a change locally

Run the commands from the repository root. Python 3 builds the static files. The offline checks below use Node.js. The browser harness also needs Playwright, the Chrome channel and a working graphics adapter.

```powershell
python build.py
node --check game.js
node test/field-kit.cjs
node test/archer.cjs
node test/overcharge-art.cjs
node test/kit-weather.cjs
node test/auto-resolution.cjs
```

The browser checks write screenshots and reports to the chosen output folders. Use a fresh destination for each run.

```powershell
$env:H = '1080'
$env:LOOK = 'photo'
$env:Q = '2'
node test/rebirth.cjs ../review/gpu webgpu test test/nightfall-modes.cjs
node test/rebirth.cjs ../review/gl webgl test test/nightfall-modes.cjs
$env:LOOK = 'noir'
node test/rebirth.cjs ../review/turns webgpu test test/material-turns.cjs
$env:LOOK = 'photo'
$env:TEST_TITLE = '1'
$env:TEST_QUALITY = '1'
node test/rebirth.cjs ../review/menu webgpu launch
Remove-Item Env:TEST_TITLE, Env:TEST_QUALITY
```

For the same camera positions in each Look, use the view fixture. For timings, run one browser at a time. The performance fixture takes 120 measured frames per scene after warm-up. It records callback timing and, where available, GPU timestamps. Frame cadence on a live playthrough also depends on the display, driver, browser and other workloads.

```powershell
$env:LOOKS = 'photo,noir,neon,blackout,amber,dawn,smog'
$env:VIEWS = 'plaza,street,ramen,gear,reach,draw'
node test/rebirth.cjs ../review/views webgpu test test/realism-views.cjs
$env:LOOK = 'noir'
$env:WX = 'rain'
$env:PROFILE = '1'
node test/rebirth.cjs ../review/timing webgpu test test/rebirth-perf.cjs
```

## Water, stone and contact shadows

In Sakura Gardens, follow the flagstones to the pond. At the edge, look for a narrow wet line that bends around tilted rocks. In **Photorealism**, the dry faces catch sunlight and the low edges keep a glint. Switch to **Full Neon** for the reflections of the lanterns. A Brute can leave a piece of its armor here. Land a full draw to the head with a standard arrow or a Piercer, then follow up on the exposed head for 35% more damage.

- [The banks](../src/sakura-banks.js) interpolate the actual triangles on either side of each bend. Loose stones, iris roots and the soil share that surface. The pond contact field follows the intersection between stone triangles and the water plane. A second scale of mineral detail fades as the grains become too small to resolve. Grass near the path follows the uneven [slab footprints](../src/garden-stone.js).
- [Rounded meshes](../src/engine.js) share one vertex per pole and wrap their last meridian into the first. [Ground cover](../src/undergrowth.js) uses one set of triangles for both sides and keeps the same canopy normals. Both renderers use these meshes.
- WebGPU groups consecutive instances of the same draw range in the [local Three.js backend](../vendor/three.webgpu.js). The first instance index still addresses the original visibility and sort order. Each material and pass keeps its own draw list. WebGL2 continues to use the existing multi-draw path where available.
- With temporal antialiasing, Ultra on WebGPU writes motion into the first two channels of the motion texture. The other two hold an octahedral encoding of the geometric normal. Contact shading and denoising read that normal and the same depth used for the scene. Rain, glass and glows preserve the opaque surface behind them. The MSAA path keeps its separate single-sample pass. A lamp update scheduled during a reflection now waits for the full caster list in the same frame.

The [clipped hedge](../tools/photoreal/privet.cjs) shares the avenue tree’s bark and leaf atlas. Both levels of detail use the same vertex buffer layout. The distant version reuses leaf tips to preserve gaps between sprays. The renderer checks the hedge row after roughly 1.4 metres of travel. The switching distance is 13 metres on Performance, 20 on High and 34 on Ultra. Adjacent plants vary a little. Walking back across the boundary takes an additional two metres on each side so the leaves stay stable.

### Reproduce the shoreline checks

Use PowerShell from the repository root with Node.js, Playwright and Chrome. Set the environment variables in a fresh session.

```powershell
node test/avenue.cjs
node test/rounded-forms.cjs
node test/shoreline.cjs
node test/batched-ranges.cjs
$env:H = '1080'
$env:Q = '3'
$env:LOOK = 'neon'
$env:NORMAL_REFERENCE = '1'
node test/rebirth.cjs build/normals webgpu test test/normal-packing.cjs
Remove-Item Env:NORMAL_REFERENCE
$env:SHORELINE = '1'
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "build/shore-$api" $api test test/rebirth-perf.cjs
}
Remove-Item Env:SHORELINE
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "build/scenery-$api" $api test test/scenery.cjs
}
$env:H = '900'
$env:Q = '2'
$env:LOOK = 'blackout'
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "build/mirror-$api" $api test test/mirror-shadow.cjs
}
```

The normal test temporarily adds a reference attachment. It reads both images back and checks the angular error in seven views, including moving bodies and wet glass. Run timings separately. Each of the eight shoreline routes records 240 browser intervals, with 36 infected in the first one. `drawCalls` counts geometry submissions across all passes. `draw` counts render passes. The harness takes a fixed simulation step per browser callback, so a missed interval stretches real time. Compare identical camera paths at the same quality, resolution and refresh rate.

The garden lighting uses a 2,048-sample Cycles bake with local light gain 1.6 and sky scale 1. Export and bake again if the chart layout or nearby shadow casters change. Check that `NQ.PR.note` is empty in Photorealism and the layout and manifest hashes agree.
