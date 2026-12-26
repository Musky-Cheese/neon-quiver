# Neon Quiver

[**Play Neon Quiver**](https://musky-cheese.github.io/neon-quiver/) · [Daylight](https://musky-cheese.github.io/neon-quiver/?look=photo) · [Rain Noir](https://musky-cheese.github.io/neon-quiver/?look=noir) · [Full Neon](https://musky-cheese.github.io/neon-quiver/?look=neon)

![Sector 7 at night, rendered in Neon Quiver](textures/arrival.webp)

A first-person archery survival game for desktop browsers. Sector 7 is under quarantine. Follow the tracks through the city, fight the infected and recover arrows between waves.

New players start on **High** with **Auto** resolution, a compact HUD and the body camera. The camera defaults to **Stabilized** when reduced motion is requested. Choose any of seven Looks on the title screen. Use Settings or pause to adjust the camera, HUD, graphics and audio.

**Breakwater** pairs a helmeted Brute with a Runner in the opening wave. Shoot the helmet at full draw, watch the flank and line up the exposed head. Both bows have new hand and arrow motion, and the street stays clearer during fast turns in the rain. Open **Field guide** on the title or pause screen for eight illustrated tactics, including how to knock a brute’s helmet off. Try hitting the roof lights on a rescue van before crossing the plaza.

For the sharpest native view, try **High** with **100%** resolution. Check the internal pixel dimensions under Display. **Sharpness** defaults to 65% and is independent of the resolution setting.

- [Breakwater notes](docs/breakwater.md) cover the encounter, difficulty, graphics and release tests.
- [Shoreline notes](docs/shoreline.md) cover armor, scene resolution, Sakura Gardens, browser tests and the light bake.
- [Clear Sight notes](docs/clear-sight.md) cover the earlier release, tests and limitations.
- [Rendering guide](docs/camera-and-lighting.md) covers the camera, physical materials, lighting, weather, quality settings and checks for the current scene.
- [Animation review](ANIMATION.md) and [motion credits](MOTION-CREDITS.md) explain the rig. Run `python tools/animlab.py` to inspect it locally.
- The game loads its own three.js r186 build, shaders, fonts and scenes from this repository. A fresh desktop High session through the start of the first wave requested about 55 MB of data before HTTP compression. Caching and Looks affect transfer size.
- A keyboard and mouse are required. The renderer uses WebGPU when available and falls back to WebGL2. Settings shows the active renderer.
- First load includes shader compilation and preparing the city. Changing quality can require another compilation. Lighting Looks can be changed independently.

## Play locally

On Windows with Python 3 installed, run `Play Neon Quiver.cmd`. On other platforms run `python3 play-local.py`. Keep the server open while playing. A static server such as `python3 -m http.server 8000` also works. Open [localhost](http://localhost:8000/) through the server so the browser can load the modules and assets.

Run `python3 build.py` after editing the sources. It writes `index.html` and `game.js` and updates the asset version keys.

## Deploy

GitHub Pages serves [the game](https://musky-cheese.github.io/neon-quiver/) from `main`.

To publish a change, follow these steps.
1. Run `python3 build.py`, check `node --check game.js` and commit the rebuilt `index.html` and `game.js` with their sources and assets.
2. Push or merge to `main`, then check that Pages serves the new script URL and a playable first wave.

The link-preview tags (`og:*`, `twitter:*`, canonical) point at that URL. If the game moves, change `SITE` in `build.py` and rebuild.

**Cloudflare Pages** can publish the same `main` branch without the tests, tools and documents. Connect the repository with these build settings.

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | `python3 tools/make_site.py` |
| Build output directory | `build/site` |

[The script](tools/make_site.py) copies the committed build. It also writes a 404 page and the cache rules. Run `build.py` before pushing, as above. A new folder of game assets has to be added to its `FOLDERS` list.

For another static host, preserve the root files and relative paths. Include `index.html`, `game.js`, `manifest.webmanifest`, icons, `vendor/`, `assets/`, `baked/`, `models/`, `textures/`, `sounds/`, `fonts/` and `ads/`. Keep licenses with the distributed files. Use HTTPS for WebGPU outside localhost.

## Controls

| Input | Action |
|---|---|
| Mouse | Aim |
| Hold left click | Draw the bow (a full draw gives full damage, speed and a tight crosshair) |
| Release | Loose the arrow |
| Right click | Let the string down without firing |
| W A S D | Move · Shift sprint (limited by stamina) · Space jump · hold C to crouch |
| 1 – 3 | The special arrows in your quiver's three slots; press the same key again (or `` ` ``) for standard arrows · mouse wheel cycles · X swaps to the last one |
| Q | Grappling hook: tap to fire, or hold to preview the anchor and what the fall will cost, then release · Q again while reeling cuts the rope |
| F | Toggle the flashlight. The beam casts shadows and catches rain and dust. |
| E | Open the Armory between waves · hold at a Supply Drop or a Last Call recorder |
| N | Start the next wave early (between waves) |
| P / Esc | Pause. Esc returns to the street from the Armory. |
| Hold M | See the full HUD and look for recoverable arrows. |

The title screen flags the desktop requirement on a phone or tablet.

## What's in the game

- **Bows.** The NQ 07 compound has moving cams, cables and flexing carbon limbs. The Field recurve draws faster and makes less noise but gives up speed and direct damage. Switch for free at any Armory between waves. Both share the same upgrades and quiver.
- **Quick Nock.** Buy the upgrade under Tuning. Release within the gold quarter-second at full draw and hit an infected before the next arrow seats. The hit shortens the remaining reload by 10%, 20% or 30% depending on level.
- **Breakable windows.** Look for the double amber stripes. A strong shot or a second hit opens the pane for you and the infected. A Piercer carries through. A standard arrow can be recovered on the other side.
- **Rescue vans.** Shoot a roof light bar to draw nearby walkers and runners for 7 seconds. Shock gives 10 seconds. Cryo mutes the siren. The bar takes 24 seconds to reset. Enemies already attacking can still hit you.
- **Standard arrows plus six specials:** you carry 20 standard arrows into each wave (more with Quiver Size) and pick spent ones back up off the street and out of the bodies. Special arrows are unlocked and levelled in the Armory, and up to three ride in the quiver at once: **Piercer** (flat and fast, passes through 2/3/5 bodies), **Blast Arrow** (detonates on impact, 2–4 m, knockback at Lv 3), **Shock Arrow** (arcs to 2/3/5 nearby zombies, stuns at Lv 3), **Cryo Arrow** (slows what it hits 40–50%, freezes it solid at Lv 3, and still ices over flood water), **Splitter** (breaks into 3/4/5 bolts a few metres out) and **Tracer** (tags zombies with a marker you see through walls for 4–8 s; Lv 3 tags the whole group). Each equipped special is topped up at the start of every wave.
- **Follow the trail.** Local outages dim nearby signs and lamps together. Wet footprints, blood trails and embedded shafts mark wounded infected. Check the plaza for stranded medical vans and the hospital for the isolation ward. [Rendering and test notes](NIGHTFALL.md)
- **Read the approach.** Some walkers stop and tilt their heads. Look away and they can rush early. Others drag a foot, reach straight ahead, or veer to one side. Runners cut across your aim or crouch before a sprint. A brute shifts its weight before it surges. Listen for a sharp breath behind you, scraping palms near the ground and the rattle before an acid shot. [Movement and audio notes](INFECTED.md)
- **The infected:** sculpted walkers, sprinting runners and armored brutes, with hit-location staggers, falls driven by the arrow's force, crawlers from leg shots, wall pinning and moderate gore. Every 5th wave brings *The Warden*, a boss that drops from the sky, slams the ground (jump to dodge) and summons runners. Hit its glowing core for extra damage. Get out of the orange ring when it falls. The last blast can still kill you.
- **An open city to roam:** Sector 7 plaza sits at the centre. North is the **Rail Yard** (container stacks, a parked freight train, a gantry crane and floodlights). East is the **Night Market** (rows of stalls, lantern strings, food carts and steam). Past the far end of the market lie **the Docks** (a dead container port: stacks to get lost in, two gantry cranes over the quay, a cargo ship moored in black harbour water). The **Freight Line**, a walled rail cut lined with parked boxcars, runs from the Rail Yard's east wall round to the Docks. West is **the Warrens** (brick tenements, fire escapes, dumpsters and burning barrels in narrow alleys). North-west, between the Warrens and the Rail Yard, is the **Flooded Metro**: Line 3's open cut below the streets, with knee-deep water in the track beds, an island platform, a stalled train and a street bridge that came down into the cut. You reach it through a tiled underpass from the Warrens or a tunnel through the Rail Yard's west wall. South, past the freeway, are **the Suburbs** and the **Sakura Gardens**. South-east is **the Refinery** (a tank farm, distillation columns still venting, a loading rack with tankers, a tanker moored at the jetty, and a flare stack and cooling towers on the skyline). It lies between the Suburbs, down an access road off their eastern cross street, and the Docks, through a gate in the port's south wall. So both sides of the city loop. Zombies spawn out of sight around you and path through the streets to reach you. A minimap sits under the score.
- **Hazards:** flood water in the Metro slows you and the infected by about 30% as you wade through it knee-deep. A Cryo Arrow landing in or near it freezes a 5 m patch over for about 14 seconds, and everyone crosses the ice at full speed. The Refinery's small **fuel tanks** bite back. Hit a pressure dial with a fully drawn standard arrow or Piercer for a 2.8 s fuse. Burning ground at a tank's base starts it cooking: it hisses, jets flame and goes up about 1.6 seconds later. A Blast Arrow or any other explosion that reaches it sets it off almost at once. The 9 m blast hits zombies hard and sets survivors on fire, hurts you too if you're inside it, leaves the ground burning and sets off any neighbours in reach. A Cryo Arrow within about 5 m cools a cooking tank before it blows. Blown tanks come back 3 waves later.
- **Armory.** A 60-second intermission starts when you clear a wave. Follow the marker to a cyan terminal, press E and choose **Arrows**, **Bows**, **Tuning** or **Survival**. Spend scrap on special arrows, bow upgrades and survival perks. Newly unlocked arrows fill empty slots. Esc returns to the street while the timer keeps running. Start the next wave early with N or the Start wave button.
- **Scrap:** 7 per walker, 9 per runner, 10–11 for spitters, screamers and climbers, 22 per brute and 150 for the Warden; elites pay double and headshots add 2. Clearing a wave pays 20 + 6 × the wave number and objectives pay 35–50 + 6 × the wave, except Bounty at 60 + 8 × the wave. Tune it in `ZTYPES` (`zombies.js`) and `GAME.update` (`game.js`); prices are in `ARMORY` and effects in `UPG` (`armory.js`).
- **Supplies:** amber **supply caches** give back 10 standard arrows, some of each equipped special and 15 HP, then recharge. The infected sometimes drop arrows and health.
- **Health:** regeneration is slow on purpose: 6 seconds after your last hit you get back 1 HP every 4 s (every 2.5 s with Slow Regen maxed). Pickups and supply caches are the fast way back.
- **Stamina:** sprinting lasts 5 s (up to 9 s with Sprint Stamina) and refills after a short breather; run it dry and you're winded until it's back to 30%.
- **Difficulty keeps climbing:** zombies hit harder and move faster every wave, the mix shifts toward runners and brutes, runners come in packs from wave 6, and white-eyed **elites** (tougher, faster, double rewards) appear from wave 8.
- **Grappling hook (Q):** fire at any wall, pole, crane or container within 36 m and get reeled toward it, keeping your momentum when it lets go (Q again cuts the rope; 8 s cooldown). You always come back down to the street, and falls over 5 m hurt, so the reticle turns green / amber / red to show what the landing will cost. X switches back to your last arrow.
- **Field objectives.** From wave 3, look for a marked objective during combat. Defend an Uplink, hunt an Alpha, loot a Supply Drop, destroy a Hive Nest or recover a Last Call log. For Last Call, trigger the marked van and hold E at either side recorder while the siren sounds. At the hive, a fully drawn shot through an open gold vent deals triple damage and cancels a hatch. Cryo opens the vents early. A live hive prevents the wave from ending.
- **Sector alerts:** from wave 4, about two in five regular waves come with a twist, named on the wave banner and paid for with a bigger clear bonus: **Frenzy** (runners and climbers only), **Ironclad** (brutes in force), **Swarm** (nearly twice as many at half the health), **Blood Moon** (elites everywhere, from wave 6) and **Volatile** (bodies swell and burst a moment after they drop, hurting nearby infected and you, and chaining). Never on Warden waves, and never the same alert twice in a row. Tune them in `MUTS` (`objectives.js`).
- Weather shifts between dry spells, drizzle, steady rain, wind-driven downpours with lightning and thunder, and snow. Streets soak and dry gradually. Photorealism keeps dry daylight.
- **Headshots and combos.** Chain kills to build a score multiplier.
- Medical bags, quivers and special arrow cases land on the street. Compact and Full show markers for distant equipment. Minimal keeps the lights on the cases.
- Best score and best wave are saved in the browser.
- **Performance, High and Ultra** share the city and enemy layouts. The presets scale ground cover, detail distance, shadow maps, reflections, effects and antialiasing.
- **Resolution** offers Auto or a fixed 100%, 85%, 75%, 67% or 50%. Auto targets 60 FPS. It can reduce the cost of secondary passes before resizing the main picture. A fixed percentage uses the selected preset’s render size. Check the scale beside **Rendering at** for the actual scene size relative to the window. **Native** matches it, amber percentages indicate enlargement and values above 100% indicate supersampling. For crisp lettering and distant detail try High at 100% with 65% Sharpness.
- Cherry trees have furrowed trunks, roots that follow the lean of the tree and nine flower arrangements. Each spray bends in the wind while its stem stays anchored to the branch. The 58 street trees switch between distant canopies and a close-up model with forked branches, textured bark and individually folded leaves.
- The clipped hedges at Sakura Gardens and in the front yards have flared roots, branching stems and folded leaves. Boxwood, evergreen shrubs, pink satsuki azaleas and blue mophead hydrangeas vary in height, angle and colour. The path is lit by weathered kasuga-doro stone lanterns and the pond by low yukimi-doro, their paper fire boxes glowing and flickering softly. The Flooded Metro's tracks are clear of cars.
- **FPS counter:** the top right corner shows the frame rate during play, in every HUD mode. It turns amber below 50 and red below 30.
- **Body camera, Stabilized and Classic** change how the world moves in the frame. The game corrects the projected HUD for lens curvature. Exposure responds to brightness and eases through doorways.
- **Ultra** adds wider 4096-pixel sun shadows and screen-space ambient occlusion. Fixed Ultra uses up to 1.5× supersampling before the resolution percentage and the pixel cap. WebGPU uses temporal antialiasing by default on Ultra. WebGL2 uses four hardware samples.
- **Built to keep running:** if the browser resets the graphics card (after sleep, or a busy GPU) the game pauses, says so, and offers a reload (your best score is saved). If something breaks, an error screen explains it and offers a reload instead of a frozen picture.
- Each Look has 240 local reflection captures. Rain adds droplets to the bow and darkens the webbing. Snow builds on upward-facing surfaces, shakes off on release and melts under shelter. Wet and snowy ground records heel strikes.
- Add `?prof=1` to the URL for a performance overlay: the backend, GPU time per render pass from timestamp queries (shadows, wet-street mirror, env map, world, bow, AO prepass, GTAO, bloom, grade), CPU frame time, draw calls and triangles. It needs a browser that exposes timestamp queries; on the WebGL2 backend the passes inside the post pipeline are timed together under one entry.

## Sponsor ad slots

The 17 sponsor slots share a [manifest](ads/sponsors.json). It loads after startup and ships empty. Unbooked screens in the city show local bulletins. The Armory displays the Port Seven poster and an invitation to advertise. Use `?ads=demo` to preview the slot IDs and 1024×512 artwork guide.

| Slot id | Where | Notes |
|---|---|---|
| `title-1` … `title-4` | Holo billboards on the plaza facades (north, east, west, east by the south corner) | Visible from the plaza |
| `spawn` | Holo billboard on the north facade, straight ahead when wave 1 starts | |
| `terminal-hub`, `terminal-yard`, `terminal-market`, `terminal-docks`, `terminal-warrens`, `terminal-suburbs`, `terminal-garden`, `terminal-metro`, `terminal-refinery`, `terminal-station`, `terminal-nexus` | A 1.2 × 0.6 m lit flyer on an arm beside each Armory terminal | In view while the player stands at the terminal |
| `armory` | "SPONSORED" card in the Armory screen's left menu | A link only when the manifest gives a `url` |

**Art:** one size for every slot, so one image fits them all. Use 1024×512 px (2:1 landscape), PNG or JPG, under 500 KB. Keep the logo inside the centred safe area of 896×384 px. Light or bright art on a dark or transparent background reads best: in the city the slots are additive neon, so black shows as clear. The template is `ads/sponsors/TEMPLATE-1024x512.png` (safe area outlined). In the city the art is drawn into a 512×256 layer of the holo billboards' sign texture (the same 2:1 aspect). That keeps the slots in the batch the billboards already use, so they add no shader programs. The Armory card shows the image at full size.

**Manifest:** `ads/sponsors.json` is keyed by slot id.

```json
{
  "spawn": { "name": "Acme Energy", "image": "ads/sponsors/acme.png", "url": "https://example.com" },
  "armory": { "name": "Acme Energy", "image": "ads/sponsors/acme.png", "url": "https://example.com" },
  "title-1": {}
}
```

`name` supplies the image label. `image` points to a local asset or a CORS-enabled image. Only the Armory uses the optional `url`. The link opens in a new tab with `rel="noopener sponsored"` and accepts HTTP or HTTPS. Omit the key to use the default artwork.

**To add a sponsor:**
1. Put the 1024×512 image in `ads/sponsors/`.
2. Add the slot ids it should fill to `ads/sponsors.json`, each with `name`, `image` and optionally `url`.
3. Reload the game. No rebuild is needed: the manifest is read at run time.

**Stats:** `NQ.ADS.stats` (in the browser console) holds the seconds each slot has been on screen this session (in view, in range and facing the camera; no occlusion test). It lives in memory only and nothing is sent anywhere.

To advertise, DM [@fouadmoabi8](https://x.com/fouadmoabi8) on X (Twitter).

The slot registry and loader live in `src/ads.js`. See `src/screens.js` for the city bulletins.

## Ad and marketing assets (`ads/`)

| File | Use |
|---|---|
| `keyart-1920x1080.png` | Hero / YouTube / Steam-style capsule with logo and CTA |
| `square-1080x1080.png` | Instagram / Facebook feed (boss ad) |
| `story-1080x1920.png` | Stories / Reels / TikTok / Shorts |
| `social-1200x628.png` (+ `.jpg`) | Link-preview / X / LinkedIn / Facebook link ads (the 177 KB `.jpg` is the page's `og:image`) |
| `screenshot-horde-1920x1080.png`, `screenshot-boss-1920x1080.png` | Clean gameplay screenshots with the HUD, no ad copy |
| `logo-stacked-transparent.png`, `logo-wordmark-transparent.png`, `logo-stacked-dark.png` | Logos |
| `app-icon-1024.png` | Store and app icon (`icon-512.png`, `icon-192.png` and `favicon-64.png` sit at the root) |

## Characters (built in Blender)

The zombies, the Warden's growth, the brute armor and the player's cyber-armor gauntlets are sculpted by a Blender script, then packed into the game:

1. In Blender (tested on 5.2), open the **Scripting** tab and run this in the Python console:
   `exec(open(r"C:\path\to\neon-quiver\tools\make_models.py").read())`
   It writes one JSON file per part into `tools/sculpts/`.
2. Run `tools/make_rig.py` the same way. It skins the parts to an armature, bakes the animation clips and exports `models/zombie.glb`.
3. Shrink it for the web: `python3 tools/optimize_glb.py models/zombie.glb models/zombie.glb` (decimates to about half the triangles and quantizes the data, 1.3 MB to 0.45 MB).
4. Run `python3 tools/pack_models.py` (gauntlets and debris pieces), then `python3 build.py`.

**Meshy zombies** (`models/mz_<breed>[_<outfit>].glb`) are textured, auto-rigged Meshy characters on the same skeleton and clips. To add one: generate it in Meshy in an A-pose, remesh to about 15k triangles, rig it as a humanoid at 1.7 m and download the GLB. Then run `tools/meshy_glb_bundle.py extract` to pull out its textures, shrink the colour and normal maps to 1024 px JPEGs (`img0.jpg`, `img2.jpg`), run `tools/meshy_glb_bundle.py bundle` and `tools/meshy_zombie.py`, and rebuild. `mz_alpha.glb` is the bounty Alpha's body.

**Meshy tree** (`models/tree.glb`): generate a textured tree in Meshy (image to 3D, texture on), Remesh it to about 12k triangles there (free), download the GLB and run `tools/meshy_tree.py` in Blender (`blender -b --python tools/meshy_tree.py -- in.glb models/tree.glb`): it joins the mesh, paints a leaf mask into the vertex colour from the green of the colour map (the game turns it into wind sway and leaf shading), shrinks the colour and normal maps to 1024 px JPEGs and drops the metal/rough map. Then rebuild.

To rebuild the **clipped hedges**, run `node tools/photoreal/privet.cjs` after building `models/tree.glb` and installing the pinned dependencies in `tools/fal_assets`. It writes `models/prop_hedge.glb` and its distance mesh in `models/scenery-lod.json`. It uses the avenue tree’s bark and leaf textures. Re-export and bake the garden if the geometry changes. Run `node test/avenue.cjs` to decode both models and verify the two levels of detail.

**Meshy bushes and lanterns** (`models/prop_<kind>.glb`: `boxwood`, `shrub`, `azalea`, `hydrangea`, `kasuga`, `yukimi`): generate the image in Meshy, Image to 3D with texture on, Remesh it there (free; about 12k triangles, 30k for a dense clipped shrub so it stays solid), download the GLB and run `tools/meshy_prop.py` in Blender: `--mask foliage` for a bush (everything above the stems shades as leaves), `--mask glow --band LO HI` for a lantern (the paper of the fire box, between those fractions of its height, lights up). It shrinks the maps to 1024 px JPEGs. `props.js` places them (`propBush`, `propHedge`, `propToro`) and `r3.js loadMeshyProps` draws one batch per model; `build.py` picks up any new `prop_*.glb`.

**Pack every model for download last.** After any of the steps above (and after `tools/fal_assets/build_asset.py` for a street prop), run `node tools/compress_glb.cjs models/<file>.glb --webp` and rebuild. It stores the geometry as meshopt streams, which the game decodes with `vendor/addons/libs/meshopt_decoder.module.js`, and turns JPEG textures into WebP where that saves bytes at 42 dB; triangle counts and texture sizes do not change. It needs the asset tools once (`npm ci --prefix tools/fal_assets --ignore-scripts`). The Blender scripts read ordinary GLBs: `--plain --out build/plain` writes one back. What it does to each file, and the measurements, are in [docs/model-download.md](docs/model-download.md).

Each part is built from blended spheres, voxel-remeshed and smoothed, then sculpted with noise (brows, sockets, cheekbones, ribs, torn cloth). It is decimated and painted with vertex masks: ambient occlusion, cloth, blood and glow. The game tints each zombie's skin, clothes and hair from those masks, so every zombie looks different.

## Editing the game

See [the rendering guide](docs/camera-and-lighting.md) for the camera, lighting and new geometry. The rest of the readable source lives in `src/`.

- `boot.js`: runs before any game code: checks for a working WebGPU adapter and device, tells the game whether to use the WebGL2 backend, then loads `game.js`
- `engine.js`: math, geometry, the renderer and the shared shader uniforms
- `gpu.js`: every shader, in TSL (three's node shading language): the shared material (surface detail, windows, puddles, reflections), sky, light cones, signs, decals, particles, rain, snow, halos and glass, the post chain (MSAA, GTAO, bloom, grade) and the per-pass GPU timer
- `r3.js`: the three.js scene, lights, shadows, the wet-street mirror, env maps, quality settings and the frame
- `city.js`: plaza, buildings, signs and traffic
- `districts.js`: the Rail Yard, Night Market, Docks, Freight Line, Warrens, Suburbs, Sakura Gardens, Flooded Metro and Refinery
- `hazards.js`: flood water and Cryo ice, the Refinery's exploding fuel tanks, and the Metro and Refinery's pouring pipes, flare stack, steam plumes and ambient sound
- `world.js`: zombie pathfinding, spawning, supply caches, terminals and the minimap
- `rig.js`: the skinned zombies and their animation blending
- `bow.js`, `fingers.js`, `bow-hardware.js` and `frames.js` build and animate both weapons.
- `alarms.js`, `glazing.js`, `tank-dials.js` and `hive.js` connect projectile impacts to the environment.
- `acoustics.js` traces sound through cover and estimates early reflections.
- `zombies.js`: enemy types, AI and procedural animation
- `armory.js`: the between-waves Armory: catalog and prices (`ARMORY`), what each level does (`UPG`), the quiver loadout and the screen itself
- `ads.js` and `screens.js` manage sponsor slots, bulletins and the Armory card.
- `game.js`: player, arrows, arrow recovery, waves, HUD and the main loop
- `hunt.js` and `infected-audio.js` handle individual approaches, upper-body poses, 3D voices and footfalls.
- `audio.js`: synthesized sound effects, ambience and music, with reverb, 3D (HRTF) positioning and per-bus volume
- `seg.js`: the 16-segment neon lettering

After editing, run `python3 build.py`. It rebuilds `index.html` and `game.js`. The game imports `three/webgpu` (`vendor/three.webgpu.js`, which loads `vendor/three.core.js`), `three/tsl`, and three's TSL bloom, GTAO and denoise nodes (`vendor/addons/tsl/display/`). A local change in `vendor/three.webgpu.js` groups identical consecutive draw ranges. When updating Three.js, preserve this change and the temporal mask, scene sizing and bloom changes in `vendor/addons/tsl/display/`. Check the [WebGPU and shoreline tests](docs/camera-and-lighting.md#reproduce-the-shoreline-checks) before shipping. The old `tools/vendor_three.py` copies unmodified upstream files and expects a local package tree.

Balance numbers you will probably want to tune live near the top of their files: `ZTYPES` in `zombies.js` (health, speed and damage per enemy), `ARMORY` / `UPG` / `ALLOT` in `armory.js` (prices, upgrade effects, special arrows per wave), and `GAME.startWave` / `GAME.spawnOne` in `game.js` (wave sizes and the enemy mix).

## Credits

- Code, the city, the bow, the Blender-sculpted zombie rig (`models/zombie.glb`) and procedural audio were made for this project.
- [Meshy](https://www.meshy.ai) supplied original models for the textured infected, legacy vehicles, garden bushes and stone lanterns. See [asset integration](ASSET_INTEGRATION.md) and the [Last Transit source list](tools/last-transit/sources.json) for processing and provenance.
- **Engine:** [three.js](https://threejs.org) r186 (WebGPURenderer, TSL and the GLTFLoader, BufferGeometryUtils, SkeletonUtils, SimplexNoise, bloom, GTAO, denoise and Gaussian blur addons), © 2010–2026 three.js authors, MIT License (`vendor/LICENSE-three.js.txt`).
- The UI font is a subset of **TeX Gyre Heros Condensed** by GUST e-foundry, renamed "Quiver Cn" for embedding, and used under the GUST Font License.
- The Armory uses Latin subsets of **Chakra Petch** (Cadson Demak) and **IBM Plex Mono** (IBM), both under the SIL Open Font License (`fonts/OFL-*.txt`).
- Poly Haven provided the CC0 scans [Leafy Grass](https://polyhaven.com/a/leafy_grass) by Charlotte Baglioni and [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01) and [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) by Rob Tuytel. `tools/pack-ground.cjs` and `tools/photoreal/deciduous.cjs` prepare the maps and geometry.
- Ultra surface textures: [Poly Haven](https://polyhaven.com) (CC0): asphalt_02, concrete_wall_008, red_brick_03, rusty_metal_02, corrugated_iron_02, concrete_pavers, plastered_wall_02, concrete_floor_worn_001. Re-fetch with `tools/fetch_textures.py`, pack with `tools/pack_textures.py`.
