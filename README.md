# Neon Quiver

**Lighting overhaul.** It is live in the public game linked below. To run it locally, extract the game, then run `Play Neon Quiver.cmd` on Windows with Python 3 installed. On other platforms run `python3 play-local.py`. Keep the local server open while playing. Open [Full Neon](http://127.0.0.1:8000/?look=neon) or [Photorealism](http://127.0.0.1:8000/?look=photo). Select any of the seven Looks in Settings. Explore the city storefronts, the lantern path and the manor. See the [lighting and rendering notes](PHOTOREALISM.md) and the [1080p combat results](docs/lighting-performance.md).

[Animation review and pipeline](ANIMATION.md) · [Motion credits](MOTION-CREDITS.md) · [Earlier locomotion notes](LOCOMOTION.md) · Run `python tools/animlab.py` for a local preview.

A first-person archery survival game that runs in the browser. Sector 7 is under quarantine: a rain-soaked cyberpunk city at night, with the plaza at its heart and districts all around it. Hold the bow, draw, release, and survive endless zombie waves that find you wherever you go.

**▶ Play it now: [musky-cheese.github.io/neon-quiver](https://musky-cheese.github.io/neon-quiver/)** (desktop browser, keyboard and mouse)

- **Rendered with three.js** (r186, vendored in `vendor/`, no CDN): physically based lighting, shadows from the street lamps, mirror-accurate reflections in the puddles with rain ripples, light cones in the rain, procedural brick, concrete, steel and asphalt detail, bloom, and real-time ambient occlusion on Ultra. On WebGPU every neon tube, trim and sign lights the walls and wet streets around it (clustered lighting, hundreds of lights at once), and Ultra smooths edges with temporal anti-aliasing (`?aa=msaa` keeps 4x MSAA instead).
- **Download:** about 1.7 MB compressed for the code (the page, the game, and three.js's WebGPU build with its node post-processing), plus about 17.6 MB of models before the title screen: the zombie rig, the cars, the trees, the garden bushes and lanterns, and the walker zombies. The other zombie breeds (9.6 MB) and the surface textures (5.6 MB) stream in behind it. Photorealism also loads about 0.9 MB of baked lighting after the title screen. Each active Look streams a 128–201 kB local reflection atlas on first use.
- **Rigged zombies:** one skinned mesh per infected, rigged and animated in Blender (`models/zombie.glb`, built by `tools/make_rig.py`). Walk, run, heavy, crawl, attack, slam and roar clips blend into hit reactions and physics-driven deaths.
- **Desktop only:** keyboard and mouse, in any current Chrome, Edge, Firefox or Safari with WebGPU or WebGL2.
- **One renderer, two backends:** the game draws with three.js's WebGPURenderer and shaders written in TSL (three's node shading language). Where the browser has a working WebGPU adapter it runs on **WebGPU**; where it doesn't (no WebGPU, no adapter for this GPU or driver, or WebGPU fails to start) the same renderer and shaders run on its **WebGL2 compatibility** backend, with lighter atmospheric effects. There is nothing to choose: **Settings** (title or pause screen) shows which backend is drawing, and hovering it on WebGL2 says why WebGPU wasn't used.

## Play locally

Serve the folder, then open it: `python3 -m http.server`, then `http://localhost:8000`. (Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.)

To rebuild after editing `src/`, run `python3 build.py`. It writes `index.html` (the page and its boot script) and `game.js` (the game). Add `?gpu=webgl` to the URL to force the WebGL2 backend even where WebGPU works (handy for checking it, and for comparing the two with `?prof=1`), or `?gpu=webgpu` to skip the WebGPU check.

## Deploy

The game is live at **https://musky-cheese.github.io/neon-quiver/**, served by GitHub Pages straight from `main` at the repository root (`.nojekyll` keeps Pages from running Jekyll over it). There is no build step on the server: `index.html` and `game.js` are committed.

To publish a change:
1. Run `python3 build.py` and commit the rebuilt `index.html` and `game.js` together with the `src/` change.
2. Push (or merge) to `main`. Pages redeploys within a minute or two; its CDN caches files for 10 minutes, so give it that long before checking. `game.js` is loaded as `game.js?v=<hash>`, so players never get a stale build next to a new page.

The link-preview tags (`og:*`, `twitter:*`, canonical) point at that URL. If the game moves, change `SITE` in `build.py` and rebuild.

**Elsewhere (Netlify, Vercel, Cloudflare Pages, itch.io):** the folder is static, so upload it as is. For itch.io, zip it and upload it as an HTML game with `index.html` as the entry point. Only `index.html`, `game.js`, `manifest.webmanifest`, the icons, `vendor/`, `models/`, `textures/`, `fonts/` and `ads/social-1200x628.jpg` are needed at runtime; `src/`, `tools/`, `test/` and the rest of `ads/` can stay out of the zip.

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
| E | Open the Armory at a terminal between waves · hold at a Supply Drop to crack it |
| N | Start the next wave early (between waves) |
| P / Esc | Pause (Esc in the Armory goes back to the street) |

Keyboard and mouse only: on a phone or tablet the title screen says so.

## What's in the game

- **Bow viewmodel with real animation:** limbs flex and cams glow as you draw, the string snaps and oscillates on release, then the hand pulls back, reaches for the quiver and nocks the next arrow. Arrows fly with gravity drop.
- **Standard arrows plus six specials:** you carry 20 standard arrows into each wave (more with Quiver Size) and pick spent ones back up off the street and out of the bodies. Special arrows are unlocked and levelled in the Armory, and up to three ride in the quiver at once: **Piercer** (flat and fast, passes through 2/3/5 bodies), **Blast Arrow** (detonates on impact, 2–4 m, knockback at Lv 3), **Shock Arrow** (arcs to 2/3/5 nearby zombies, stuns at Lv 3), **Cryo Arrow** (slows what it hits 40–50%, freezes it solid at Lv 3, and still ices over flood water), **Splitter** (breaks into 3/4/5 bolts a few metres out) and **Tracer** (tags zombies with a marker you see through walls for 4–8 s; Lv 3 tags the whole group). Each equipped special is topped up at the start of every wave.
- **Follow the trail.** Local outages dim nearby signs and lamps together. Wet footprints, blood trails and embedded shafts mark wounded infected. Check the plaza for stranded medical vans and the hospital for the isolation ward. [Rendering and test notes](NIGHTFALL.md)
- **Read the approach.** Some walkers stop and tilt their heads. Look away and they can rush early. Others drag a foot, reach straight ahead, or veer to one side. Runners cut across your aim or crouch before a sprint. A brute shifts its weight before it surges. Listen for a sharp breath behind you, scraping palms near the ground and the rattle before an acid shot. [Movement and audio notes](INFECTED.md)
- **The infected:** sculpted walkers, sprinting runners and armored brutes, with hit-location staggers, falls driven by the arrow's force, crawlers from leg shots, wall pinning and moderate gore. Every 5th wave brings *The Warden*, a boss that drops from the sky, slams the ground (jump to dodge) and summons runners. Hit its glowing core for extra damage.
- **An open city to roam:** Sector 7 plaza sits at the centre. North is the **Rail Yard** (container stacks, a parked freight train, a gantry crane and floodlights). East is the **Night Market** (rows of stalls, lantern strings, food carts and steam). Past the far end of the market lie **the Docks** (a dead container port: stacks to get lost in, two gantry cranes over the quay, a cargo ship moored in black harbour water). The **Freight Line**, a walled rail cut lined with parked boxcars, runs from the Rail Yard's east wall round to the Docks. West is **the Warrens** (brick tenements, fire escapes, dumpsters and burning barrels in narrow alleys). North-west, between the Warrens and the Rail Yard, is the **Flooded Metro**: Line 3's open cut below the streets, with knee-deep water in the track beds, an island platform, a stalled train and a street bridge that came down into the cut. You reach it through a tiled underpass from the Warrens or a tunnel through the Rail Yard's west wall. South, past the freeway, are **the Suburbs** and the **Sakura Gardens**. South-east is **the Refinery** (a tank farm, distillation columns still venting, a loading rack with tankers, a tanker moored at the jetty, and a flare stack and cooling towers on the skyline). It lies between the Suburbs, down an access road off their eastern cross street, and the Docks, through a gate in the port's south wall. So both sides of the city loop. Zombies spawn out of sight around you and path through the streets to reach you. A minimap sits under the score.
- **Hazards:** flood water in the Metro slows you and the infected by about 30% as you wade through it knee-deep. A Cryo Arrow landing in or near it freezes a 5 m patch over for about 14 seconds, and everyone crosses the ice at full speed. The Refinery's small **fuel tanks** bite back. Burning ground at a tank's base starts it cooking: it hisses, jets flame and goes up about 1.6 seconds later. A Blast Arrow or any other explosion that reaches it sets it off almost at once. The 9 m blast hits zombies hard and sets survivors on fire, hurts you too if you're inside it, leaves the ground burning and sets off any neighbours in reach. A Cryo Arrow within about 5 m cools a cooking tank before it blows. Blown tanks come back 3 waves later.
- **The Armory:** clearing a wave starts a 60-second countdown to the next one, and the cyan **Armory Terminals** (one in the plaza and one per district) light up. An arrow on screen points to the nearest; walk up and press E to open it (**Start wave** skips the rest of the countdown). Spend **scrap** in three tabs: **Arrows** (unlock, then upgrade to Lv 3: Piercer, Blast, Shock, Cryo, Splitter, Tracer), **Bow** (to Lv 4: Draw Speed, Draw Power, Quiver Size, Steady Aim, Arrow Recovery) and **Survival** (to Lv 3: Slow Regen, Max Health, Armor Plating, Sprint Stamina). Click a card for its description, level and Now → Next effect; the **Quiver loadout** row holds three special arrows (a newly unlocked arrow equips itself if a slot is free). Esc goes back to the street with the clock still running, and any terminal opens it again until the wave starts.
- **Scrap:** 7 per walker, 9 per runner, 10–11 for spitters, screamers and climbers, 22 per brute and 150 for the Warden; elites pay double and headshots add 2. Clearing a wave pays 20 + 6 × the wave number and field objectives 40–50 + 6 × the wave. That buys roughly one upgrade per wave early on, and the whole Armory by around wave 20. Tune it in `ZTYPES` (`zombies.js`) and `GAME.update` (`game.js`); prices are in `ARMORY` and effects in `UPG` (`armory.js`).
- **Supplies:** amber **supply caches** give back 10 standard arrows, some of each equipped special and 15 HP, then recharge. The infected sometimes drop arrows and health.
- **Health:** regeneration is slow on purpose: 6 seconds after your last hit you get back 1 HP every 4 s (every 2.5 s with Slow Regen maxed). Pickups and supply caches are the fast way back.
- **Stamina:** sprinting lasts 5 s (up to 9 s with Sprint Stamina) and refills after a short breather; run it dry and you're winded until it's back to 30%.
- **Difficulty keeps climbing:** zombies hit harder and move faster every wave, the mix shifts toward runners and brutes, runners come in packs from wave 6, and white-eyed **elites** (tougher, faster, double rewards) appear from wave 8.
- **Grappling hook (Q):** fire at any wall, pole, crane or container within 36 m and get reeled toward it, keeping your momentum when it lets go (Q again cuts the rope; 8 s cooldown). You always come back down to the street, and falls over 5 m hurt, so the reticle turns green / amber / red to show what the landing will cost. X switches back to your last arrow.
- **Field objectives:** from wave 3, most waves throw up an optional goal mid-fight (never the same one twice running): hold a **Data Uplink** ring for 20 seconds while runners converge; destroy a **Hive Nest** that keeps birthing the infected (the wave can't end while it lives); claim a **Bounty** on a named, gold-eyed **Alpha** (a souped-up elite brute or runner with its own Meshy body: gold eye plate, tally-marked riot vest and gold sash; marked through walls) that keeps howling up runner packs, inside 90 seconds; or reach a parachuted **Supply Drop** and hold **E** beside it for 4 seconds to crack it open (a full quiver, a top-up of every equipped special and 30 HP) before the infected loot it. All pay scrap; the objective shows on the minimap.
- **Sector alerts:** from wave 4, about two in five regular waves come with a twist, named on the wave banner and paid for with a bigger clear bonus: **Frenzy** (runners and climbers only), **Ironclad** (brutes in force), **Swarm** (nearly twice as many at half the health), **Blood Moon** (elites everywhere, from wave 6) and **Volatile** (bodies swell and burst a moment after they drop, hurting nearby infected and you, and chaining). Never on Warden waves, and never the same alert twice in a row. Tune them in `MUTS` (`objectives.js`).
- **Weather that changes:** every minute or two the sky shifts between dry spells, drizzle, steady rain, wind-driven downpours with lightning and thunder, and snow that settles white on the streets and melts when the rain returns. Streets soak and dry gradually.
- **Headshots and combos.** Chain kills to build a score multiplier.
- **The city:** a procedural skyline, neon signs, holo billboards, flying traffic, a monorail crossing overhead, rain and bloom.
- Best score and best wave are saved in the browser.
- **Quality: High or Ultra** (Settings → Quality). Both draw the full city: photo-scanned PBR surface textures, 4x MSAA, the wet-street mirror at full resolution, bloom, lamp shadows and real stone sills, lintels, ledges and cornices on street-facing buildings. New players start on High.
- **Resolution** (Settings → Resolution): **Auto** (the default) renders up to native 4K and lowers the resolution by itself when frames run slow, raising it again when they don't; or pick a fixed 100%, 85%, 75%, 67% or 50%, which never changes. It scales the quality level's own render size, so on Ultra 100% still means 1.5x supersampling. Saved settings from older versions move to High (Ultra stays Ultra), with Auto resolution.
- **Trees:** every cherry tree is the same hand-built sakura (a gnarled trunk, limbs spreading low, loose sprays of flower cards you can see twigs through), from the big ones in the garden and the plaza planters to the forest round the grove and the suburbs' yards, thinned to lighter detail levels with distance from where you can stand. The plain trees (suburban yards, the dark woods along the suburbs and round the refinery) are one textured Meshy model drawn in a single batch, culled tree by tree, each a shade lighter or darker and swaying in the wind.
- **Garden bushes and stone lanterns:** every bush is a textured Meshy model: clipped hedge sections, round boxwood, a loose evergreen shrub, pink satsuki azaleas and blue mophead hydrangeas, each a little taller or shorter, turned and toned differently, along the hedge at the Sakura Gardens torii, round the pond, at the lantern feet and in the suburbs' front yards. The path is lit by weathered kasuga-doro stone lanterns and the pond by low yukimi-doro, their paper fire boxes glowing and flickering softly. The Flooded Metro's tracks are clear of cars.
- **Lens and film:** bright lights throw long, thin anamorphic streaks the way a cinema lens draws them, hot neon cores burn toward white while their glow keeps its colour, bright lamps carry a faint warm halation fringe, and the grain sits in the mid-tones like film stock.
- **Ultra quality** adds to High: real-time GTAO contact shadows, 1.5x supersampling, 4x-resolution moon/sun shadows over a wider area, the wet-street mirror refreshed every frame, and full-rate 2x-resolution shadows on all six nearby lamps. The surface textures (asphalt, concrete, brick, rusted and corrugated steel, pavers, plaster) are projected triplanar in world space on top of the city's own shading on both levels.
- **Built to keep running:** if the browser resets the graphics card (after sleep, or a busy GPU) the game pauses, says so, and offers a reload (your best score is saved). If something breaks, an error screen explains it and offers a reload instead of a frozen picture.
- **Look pass:** the infected get a soft camera-side fill and a two-tone neon rim so they read against the city, wet sheen on heads and shoulders in the rain, and brighter eyes. Towers have more life in their windows (office floors left on, blue TV rooms), mast beacons and car hazards blink on their own beat, clouds glow from the city below, working hover-car pods light the street, canopies sway with the weather and let light through their edges, and blossom petals ride the gusts. Art direction sheets for all of it live on the design canvas.
- Add `?prof=1` to the URL for a performance overlay: the backend, GPU time per render pass from timestamp queries (shadows, wet-street mirror, env map, world, bow, AO prepass, GTAO, bloom, grade), CPU frame time, draw calls and triangles. It needs a browser that exposes timestamp queries; on the WebGL2 backend the passes inside the post pipeline are timed together under one entry.

## Sponsor ad slots

The game has 15 sponsor ad slots. Who fills each one comes from `ads/sponsors.json`, which is fetched after the game boots so it never delays loading. It ships with every slot empty. An unsold slot shows a neon "PUT YOUR COMPANY AD HERE" sign ("YOUR AD HERE" on the small terminal flyers). Open the game with `?ads=demo` to fill every slot with that message plus the slot id and the art size (1024×512), for sales-sheet screenshots. Screenshots of every slot are in `ads/slots/`.

| Slot id | Where | Notes |
|---|---|---|
| `title-1` … `title-4` | Holo billboards on the plaza facades (north, east, west, east by the south corner) | Seen as the title screen's camera circles the plaza |
| `spawn` | Holo billboard on the north facade, straight ahead when wave 1 starts | |
| `terminal-hub`, `terminal-yard`, `terminal-market`, `terminal-docks`, `terminal-warrens`, `terminal-suburbs`, `terminal-garden`, `terminal-metro`, `terminal-refinery` | A 1.2 × 0.6 m lit flyer on an arm beside each Armory terminal | In view while the player stands at the terminal |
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

`name` is the alt text and label. `image` is a path to the art (same-origin; another host must send CORS headers or the slot keeps its pitch). `url` is optional and only used by the Armory card: it opens in a new tab (`rel="noopener sponsored"`), and only `http`/`https` urls are accepted. An empty object or a missing key leaves the slot unsold.

**To add a sponsor:**
1. Put the 1024×512 image in `ads/sponsors/`.
2. Add the slot ids it should fill to `ads/sponsors.json`, each with `name`, `image` and optionally `url`.
3. Reload the game. No rebuild is needed: the manifest is read at run time.

**Stats:** `NQ.ADS.stats` (in the browser console) holds the seconds each slot has been on screen this session (in view, in range and facing the camera; no occlusion test). It lives in memory only and nothing is sent anywhere.

To advertise, DM [@fouadmoabi8](https://x.com/fouadmoabi8) on X (Twitter).

For developers: the slot registry, the unsold art and the loader live in `src/ads.js` (`ADS.slots`, `AD_SIZE`, `ADS_CONTACT`).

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

**Meshy bushes and lanterns** (`models/prop_<kind>.glb`: `hedge`, `boxwood`, `shrub`, `azalea`, `hydrangea`, `kasuga`, `yukimi`): generate the image in Meshy, Image to 3D with texture on, Remesh it there (free; about 12k triangles, 30k for a dense clipped shrub so it stays solid), download the GLB and run `tools/meshy_prop.py` in Blender: `--mask foliage` for a bush (everything above the stems shades as leaves), `--mask glow --band LO HI` for a lantern (the paper of the fire box, between those fractions of its height, lights up). It shrinks the maps to 1024 px JPEGs. `props.js` places them (`propBush`, `propHedge`, `propToro`) and `r3.js loadMeshyProps` draws one batch per model; `build.py` picks up any new `prop_*.glb`.

**Pack every model for download last.** After any of the steps above (and after `tools/fal_assets/build_asset.py` for a street prop), run `node tools/compress_glb.cjs models/<file>.glb --webp` and rebuild. It stores the geometry as meshopt streams, which the game decodes with `vendor/addons/libs/meshopt_decoder.module.js`, and turns JPEG textures into WebP where that saves bytes at 42 dB; triangle counts and texture sizes do not change. It needs the asset tools once (`npm ci --prefix tools/fal_assets --ignore-scripts`). The Blender scripts read ordinary GLBs: `--plain --out build/plain` writes one back. What it does to each file, and the measurements, are in [docs/model-download.md](docs/model-download.md).

Each part is built from blended spheres, voxel-remeshed and smoothed, then sculpted with noise (brows, sockets, cheekbones, ribs, torn cloth). It is decimated and painted with vertex masks: ambient occlusion, cloth, blood and glow. The game tints each zombie's skin, clothes and hair from those masks, so every zombie looks different.

## Editing the game

The readable source is in `src/`:

- `boot.js`: runs before any game code: checks for a working WebGPU adapter and device, tells the game whether to use the WebGL2 backend, then loads `game.js`
- `engine.js`: math, geometry, the renderer and the shared shader uniforms
- `gpu.js`: every shader, in TSL (three's node shading language): the shared material (surface detail, windows, puddles, reflections), sky, light cones, signs, decals, particles, rain, snow, halos and glass, the post chain (MSAA, GTAO, bloom, grade) and the per-pass GPU timer
- `r3.js`: the three.js scene, lights, shadows, the wet-street mirror, env maps, quality settings and the frame
- `city.js`: plaza, buildings, signs and traffic
- `districts.js`: the Rail Yard, Night Market, Docks, Freight Line, Warrens, Suburbs, Sakura Gardens, Flooded Metro and Refinery
- `hazards.js`: flood water and Cryo ice, the Refinery's exploding fuel tanks, and the Metro and Refinery's pouring pipes, flare stack, steam plumes and ambient sound
- `world.js`: zombie pathfinding, spawning, supply caches, terminals and the minimap
- `rig.js`: the skinned zombies and their animation blending
- `bow.js`: bow viewmodel and draw/release/reload animation
- `zombies.js`: enemy types, AI and procedural animation
- `armory.js`: the between-waves Armory: catalog and prices (`ARMORY`), what each level does (`UPG`), the quiver loadout and the screen itself
- `ads.js`: sponsor ad slots: the slot registry, unsold art, manifest loader and the Armory card
- `game.js`: player, arrows, arrow recovery, waves, HUD and the main loop
- `hunt.js` and `infected-audio.js` handle individual approaches, upper-body poses, 3D voices and footfalls.
- `audio.js`: synthesized sound effects, ambience and music, with reverb, 3D (HRTF) positioning and per-bus volume
- `seg.js`: the 16-segment neon lettering

After editing, run `python3 build.py`. It rebuilds `index.html` and `game.js`. The game imports `three/webgpu` (`vendor/three.webgpu.js`, which loads `vendor/three.core.js`), `three/tsl`, and three's TSL bloom, GTAO and denoise nodes (`vendor/addons/tsl/display/`). `tools/vendor_three.py` refreshes `vendor/` from a three.js release.

Balance numbers you will probably want to tune live near the top of their files: `ZTYPES` in `zombies.js` (health, speed and damage per enemy), `ARMORY` / `UPG` / `ALLOT` in `armory.js` (prices, upgrade effects, special arrows per wave), and `GAME.startWave` / `GAME.spawnOne` in `game.js` (wave sizes and the enemy mix).

## Credits

- Code, the city, the bow, the Blender-sculpted zombie rig (`models/zombie.glb`) and all audio (synthesized at runtime) were made for this project.
- **3D models:** the textured zombies (`models/mz_*.glb`), cars (`car_sedan`, `car_van`), the plain tree (`tree.glb`) and the garden bushes and stone lanterns (`prop_*.glb`) were generated with [Meshy](https://www.meshy.ai) and processed with the scripts in `tools/`.
- **Engine:** [three.js](https://threejs.org) r186 (WebGPURenderer, TSL and the GLTFLoader, BufferGeometryUtils, SkeletonUtils, SimplexNoise, bloom, GTAO, denoise and Gaussian blur addons), © 2010–2026 three.js authors, MIT License (`vendor/LICENSE-three.js.txt`).
- The UI font is a subset of **TeX Gyre Heros Condensed** by GUST e-foundry, renamed "Quiver Cn" for embedding, and used under the GUST Font License.
- The Armory uses Latin subsets of **Chakra Petch** (Cadson Demak) and **IBM Plex Mono** (IBM), both under the SIL Open Font License (`fonts/OFL-*.txt`).
- Ground scans use [Leafy Grass](https://polyhaven.com/a/leafy_grass) by Charlotte Baglioni and [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01) by Rob Tuytel, both CC0 from Poly Haven. The packing script is `tools/pack-ground.cjs`. Stems, leaves, seed heads, petals and placement are generated in `src/undergrowth.js`.
- Ultra surface textures: [Poly Haven](https://polyhaven.com) (CC0): asphalt_02, concrete_wall_008, red_brick_03, rusty_metal_02, corrugated_iron_02, concrete_pavers, plastered_wall_02, concrete_floor_worn_001. Re-fetch with `tools/fetch_textures.py`, pack with `tools/pack_textures.py`.
