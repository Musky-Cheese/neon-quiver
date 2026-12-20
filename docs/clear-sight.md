# Clear Sight

[Play Neon Quiver](https://musky-cheese.github.io/neon-quiver/) · [Controls](../README.md#controls) · [Graphics settings](camera-and-lighting.md)

## A first run through the plaza

**Check the screen.** Open Settings and look for “Rendering at” in Display. For a direct comparison set High, 100% and the same Look on both builds. Auto still targets 60 Hz. With Sharpness at zero you can see the base reconstruction. The default is 65%. Start in Rain Noir for the wet streets or Photorealism for hard daylight.

**Draw slowly once.** Watch the three fingers load the serving and the joints straighten as the string leaves. The brace on the bow arm and the sleeve on the string arm have different materials. A right click lets down the draw. Elevation, partial-draw spread, sway and flight time still matter. Hold M when looking for standard arrows. A shaft can move from a body to the pavement as the body is removed. One spent shaft only pays out once.

**Use the street.** Shoot a light bar, listen for the siren and crouch around the walkers it attracts. The lamp lets you know when the van is ready again. Shooting it repeatedly cannot extend the same lure. Pulling a horde toward a recorder makes the return for its log or an arrow dangerous.

**Change bows between waves.** Press E at a terminal, open Bows and compare the two frames. An upgraded draw applies to both. The following are the starting values for a fully drawn standard arrow.

| Attribute | NQ 07 compound | Field recurve |
| --- | ---: | ---: |
| Draw | 1.00 s | 0.76 s |
| Nock | 0.62 s | 0.54 s |
| Launch speed | 104 m/s | 85.28 m/s |
| Direct hit | 100% | 82% |
| Release noise | 11 m | 7 m |

The Tuning tab includes Quick Nock. Release within the first 250 ms of full draw and land a direct hit before the next arrow is seated. Higher levels take 10%, 20% or 30% off the **remaining** reload. A Piercer can hit multiple targets and still only earns one bonus. A missed release costs the normal reload.

## Counterplay

| Cue | Action | Consequence |
| --- | --- | --- |
| Supply lamps | Follow the blue light to an Armory terminal between waves. Amber marks a stocked cache. | The light fades as you reach the lamp. A spent cache has a five-segment gauge that refills in 70 seconds. |
| Rescue light bar | Hit the roof unit within sight. Shock extends the initial alarm. Cryo stops an active alarm. | Ordinary walkers and runners within 24 m can investigate for 7 s, or 10 s with Shock. A charge, wound or close pursuit keeps their attention on you. The reset takes 24 s. |
| Last Call | During the 55 s objective, trigger the marked van and hold E at a side recorder for 1.12 s while it sounds. | Recover up to 20 HP and 40 scrap plus 6 per wave. The van must be reachable when the objective is selected. |
| Double amber stripe | A second arrow after a crack, a shot at 86% draw or more, a Piercer or a Blast opens the safety pane. | A Piercer continues. A standard shaft drops nearby. Both sides can use the shortcut, and a crash attracts attention. |
| Refinery gauge | Hit either dial at 94% draw or more with a standard arrow or Piercer. | You have 2.8 s to clear 9 m, take cover or use Cryo. Heat and explosions can set a tank off sooner. Watch for neighbours. |
| Brute helmet | Hit the head at 94% draw or more with a standard arrow or Piercer. | If the brute survives and the helmet comes off, further direct headshots deal 35% more damage. Chest hits and splash damage are unchanged. |
| Gold hive vent | At the pulse, hit the open membrane with a full draw. Cryo forces it open. | Triple damage and a skipped hatch. Five vents have their own contact volumes. Arrows still strike the shell between openings. |
| Warden's ring | Leave the marked area, find cover or jump when the ring turns gold. | The slam is committed to its original point. The boss has a separate 1.55 s death warning. Leave the 3.2 m ring until the core bursts. |

The title and pause screens both open the illustrated Field Guide. Use the arrow keys or click a tab. The game fetches the selected picture when you open it. The descriptions remain available if an image fails to load.

## What changed under the hood

- The first-person draw rig solves each finger against a moving string. A separately timed reload returns to the nock. The projectile uses the gameplay basis at release. Pose adjustments leave that basis alone.
- Splitting, piercing, gravity and contact are integrated over elapsed flight time. Piercing preserves unused time in the step. An impact can move the remaining path to the far side of an opened pane.
- The infected use additional face geometry, eye and mouth materials, foot loading, delayed cloth and a recovery pose on a miss. Nearby agents can pass one another and break a diversion on contact, a blocked route or a hit. The defeat screen identifies the attack.
- Falls follow the last stride and the direction of impact. Boots, palms and elbows catch the pavement. Nearby landings make one weighted sound. Standard headshots leave the shaft in place, while a high-power Piercer or Blast can break pieces away. On dry pavement a resting skeleton stays put. After 14 seconds it releases recoverable arrows and can retire behind the player. The 24-second lifetime and 26-body limit still apply.
- Early reflections and filtering follow obstruction, including a pane broken while a sound is already playing. Nearby voices reuse room sends. Outdoor flames, loose papers, snow and runoff use the same weather state as the first-person kit.
- Six street charts, four height layers, 34 shop interiors and 240 local reflection views per Look cover the static city. Real-time lighting, the street mirror, shadows and weather respond to movement. The probes are finite samples. Small reflections can differ from the actual scene.
- The renderer samples the city's packed maps at fixed texture coordinates. Those maps can still stream and change with the preset. Render targets keep the camera-specific orientation they need. WebGL2 evaluates the 16 local point lights in a shared loop, while spotlights and their shadows stay separate. Exposure shaders are prepared behind the loading screen and the first gameplay sample starts at neutral gain.
- While models load, the browser draws a small, inert copy of the Armory layout behind the loading screen to prepare the SVG and gradient effects. It drops the temporary diagrams before enabling input. Opening the terminal still reads the current wave, timer, scrap and inventory.
- The game packs texture layers on a worker while the renderer prepares the scene. Browsers without an available worker run the same packer in short steps on the page. Sound buffers are prepared without playing audio. The game also paints the HUD behind the loading art before the first click.
- The renderer releases redundant CPU copies after upload, specializes material programs, reuses texture allocations across preset switches and skips exterior work for views contained inside shops. See the [rendering guide](camera-and-lighting.md) for limits on resolution, antialiasing and the Ultra preset.

## Reproducing checks

Run these at the repository root. Browser tests need Node, Playwright and desktop Chrome with hardware acceleration. Set `NODE_PATH` if Playwright lives outside the project. Results go into sibling folders. Rebuild before testing a source edit.

```powershell
python build.py
node --check game.js
node test/auto-resolution.cjs
node test/string-hand.cjs
node test/recurve-rig.cjs
node test/probe-packing.cjs
node test/meal-fixtures.cjs
node test/slab-clips.cjs
node test/runoff.cjs
node test/audio-start.cjs
node test/surface-bytes.cjs

$env:H = '1080'
$env:Q = '2'
$env:LOOK = 'photo'
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "../qa/$api-modes" $api test test/nightfall-modes.cjs
  node test/rebirth.cjs "../qa/$api-lens" $api test test/lens-resolution.cjs
  node test/rebirth.cjs "../qa/$api-turns" $api test test/material-turns.cjs
  foreach ($preset in 1,2,3) {
    $env:Q = "$preset"
    node test/rebirth.cjs "../qa/$api-street-$preset" $api test test/street-lod.cjs
  }
  $env:Q = '2'
  node test/rebirth.cjs "../qa/$api-faces" $api test test/expression.cjs
  node test/rebirth.cjs "../qa/$api-particles" $api test test/particle-screen.cjs
}
$env:LOOK = 'noir'
foreach ($api in 'webgpu','webgl') {
  node test/rebirth.cjs "../qa/$api-exposure" $api test test/pass-contract.cjs
  node test/rebirth.cjs "../qa/$api-first-armory" $api test test/first-armory.cjs
  node test/rebirth.cjs "../qa/$api-supplies" $api test test/signals.cjs
  node test/rebirth.cjs "../qa/$api-helmet" $api test test/breach.cjs
}
node test/breach-physics.cjs
node test/rebirth.cjs ../qa/grid webgpu test test/cluster-coverage.cjs
node test/rebirth.cjs ../qa/siren webgpu test test/last-call.cjs
node test/rebirth.cjs ../qa/landing webgpu test test/landing.cjs
node test/rebirth.cjs ../qa/contacts webgpu test test/fall-contacts.cjs
node test/rebirth.cjs ../qa/flight webgpu test test/shaft-clock.cjs
node test/rebirth.cjs ../qa/run webgpu test test/sector-run.cjs
$env:FRAME = 'recurve'
node test/rebirth.cjs ../qa/recurve webgpu test test/sector-run.cjs
Remove-Item Env:FRAME
```

The helmet tests check real arrow releases from 20 to 240 Hz, damage, retention, a single positional landing sound and arrow recovery. The separate physics test uses both helmet meshes for 360 drops around ledges, walls, posts and low ceilings.

The Armory test records the first two visits in a fresh session. It measures both the handler and the next 32 browser intervals so late raster work is visible. Set `ARMORY_MS` to enforce a maximum interval on a calibrated machine. Check the first opening in real gameplay separately.

The sector test uses fixed simulation steps and an automated precision aimer. It pays for its upgrades, collects its own ammunition and can lose. Use it to catch stalls and missing interactions. It cannot predict a human player's success rate or the game's frame rate. The mode test covers all seven Looks on three presets per backend. For real-time performance, record presentation intervals separately with one active browser workload.
