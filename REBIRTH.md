# Neon Quiver · Rebirth

## Review guide

Run `python tools/review.py` from the root of the checked-out branch, then open [Full Neon](http://127.0.0.1:59827/?look=neon) or [Rain Noir](http://127.0.0.1:59827/?look=noir). The preview listens only on loopback and serves the built game and its static dependencies. Keep generation journals and .git outside the web surface. A regular checkout already contains the compiled game. To regenerate it, run `python build.py` followed by `node --check game.js`.

| Destination | Route from the plaza |
|---|---|
| Rail Yard and Central | Take the north road, use a green lane, cross the freight tracks and follow yellow boarding guides. Two crossings reach the rear depot. One is a stalled escalator. |
| The Warrens | Turn west. Ascend a lit stair to a flat, climb the second flight and cross the bridge. The southern exit leads to emergency admissions. |
| Night Market and Port Seven | Take the east road. Walk the north counter row for food, pass customs and follow the apron. The two gangways connect to the ship’s near deck and crew passage. |
| Flooded Metro and Freight Line | From the yard go west to the flooded station or east along the tracks to the port. Enter the open east-side train opposite the striped steps. |
| Suburbs and Gardens | Travel south, enter the lit cottage on the west cross street or follow the main avenue through the torii. |
| Refinery | Take the east access road from the suburbs or cross the south gate from the port. |
| Nexus Biomedical Complex | Travel south from the Warrens or west from the suburbs. Walk through admissions, follow either stairwell through surgery and quarantine and climb the rear flight for the helipad. |

### Full Neon sky

Open [Sakura Gardens at night](http://127.0.0.1:59827/?look=neon&visit=aurora) on the local preview and press Play. Watch the line of light above the gate for a few seconds. The two curtains drift independently and fade as storm clouds build. The [aurora check](test/rebirth-aurora.cjs) measures the motion and checks that the other five looks keep their own skies.

### Petrochem 7 and the creek

On the local preview, open [Petrochem 7](http://127.0.0.1:59827/?look=neon&visit=petrochem) or [the creek](http://127.0.0.1:59827/?look=neon&visit=grove) and press Play. The preview links change the starting position on loopback only. A normal game still starts in the plaza.

At the refinery, enter Control 07 from the west beside the terminal or through the north entrance. The level displays, shift readouts and dock schedule use fictional data. The consoles are scenery. Look north of the pipe bridge for T-101 and T-102. Each has a continuous stair from the back of the tank to its roof. The four vessels past the south fence are scenery. The ten smaller day tanks keep their existing gameplay. The [refinery check](test/rebirth-petrochem.cjs) exercises pursuit and the linked visibility of their hulls and labels.

At the east end of the creek, two forest generators previously planted different species in the same area. The bank now continues the cherry grove. The remaining woodland has a leaf-only lighting adjustment for night scenes.

### Maps, evidence and open issues

[Original city](docs/city-before.svg) · [Rebirth city](docs/city-rebirth.svg) · [Central](docs/central-station.svg) · [Warrens](docs/warrens.svg) · [Nexus](docs/nexus.svg)

[Visual review](docs/visual-review.md) · [Gameplay checks](docs/gameplay.md) · [Benchmark results](docs/benchmarks.md) · [Asset production and rights](docs/rebirth-production.md) · [Generation log](docs/rebirth-costs.csv)

The rail footprint grew from 1,391 connected ground cells in the old yard to 4,512 in the combined yard and Central, about 3.24×. This uses the same 1.5 m navigation cell size, with the original yard rectangle x ±32, z −138 to −74 and new extension x ±60, z −215 to −138. It measures coarse ground coverage. Neither the upper crossing nor the extra walking area in narrow cars contributes its full area to this figure.

### Integration record

1. Archived the baseline separately, audited district views, established module boundaries and prepared the plans below. The baseline is the repository revision. No additional user screenshots accompanied this brief.
2. Assigned rail, tenements and commerce geometry to separate authors. The integration lead owned the campus, shared rendering, asset pipeline, collision, audio and production bundle. Work used separate files in a shared integration checkout, so intermediate commits depend on the later registration and build.
3. Added seven static props, compacted the city geometry, introduced a tower kit and varied window lighting. Replaced placeholder businesses and opened cross-platform and ship routes. The old transit routes keep their original relationships to the plaza.
4. Added local 0.5 m navigation fields at the Warrens, Central and Nexus. They support multiple heights in a cell and link reachable neighbors. The global field continues to govern the rest of the city. The minimap draws upper-level overlays. Height checks prevent interaction through stacked floors. Upper decks, bridges and roofs have simplified solid proxies.
5. Added localized synthesized station chimes, pipe resonance, shop sounds, ferry and medical cues on the existing ambience bus. Retained original weather, water drag, destructible refinery hazards, combat, objectives, rigs, advertising inventory and upgrade paths. Reworked the vacant campaign art, light spill, fabric and wet metal.
6. Tested isolated geometry, continuous walking, elevated pursuit, graphics and wave progression. The independent reviewer returned three critiques. The last one led to illuminated rail inserts, ship ramp markings and structural stops on the crane runways. The elevated railway already ends inside the customs block. The Metro return test exposed a missing step at the second door. A live startup test exposed a bin obstructing the spawn lane and a shadow resource issue during rapid preset changes.
7. Rebuilt the shipped files from the source list in build.py. The local gallery, movie files, raw generation archive and independent original checkout are separate from the branch to keep the web download small.

### Scope of review

The district gate remains open. Central, the Warrens, Night Market, Port Seven, Petrochem and Nexus received the largest rebuilds. Other districts received targeted changes. Skyline windows simulate interior depth. Many buildings, ship bridge floors, maintenance ladders and crane cabs are scenery. The hospital's research gallery occupies the third floor because the simulation still uses y = 0 as its base. There is no subterranean research level. Upper floors use some shared equipment and room modules. Only selected cottages and rail cars are enterable. Traffic is stationary. The static boarding ramps bridge the gap between deck and pier. The game does not simulate operating commercial machinery.

The independent critic still found repetitive suburban facades, sparse outer clinical galleries and long freight walls. Unattended tests cannot establish every collision, enemy path, ambient mix, progression balance or subjective visual target. The shots and uninterrupted walks use normal game camera geometry with scripted inputs. They are not recordings of a human playthrough. The gallery separates matched comparisons from new spaces and shows an earlier low-preset Rain Noir pass. The early walks predate the last trim and lighting touches. Use the local preview for final lighting, HUD, audio and interactive behavior.

### Reproduction

Use Node.js with Playwright and Chrome available to the shell. No API key is required. The individual suites write machine-readable traces in the output directories.

```sh
node test/central.cjs
node test/warrens.cjs
node test/commerce.cjs
node test/rebirth.cjs ../stills webgpu capture
node test/rebirth.cjs ../checks-gpu webgpu test test/rebirth-suite.cjs
node test/rebirth.cjs ../checks-gl webgl test test/rebirth-suite.cjs
node test/rebirth-preview.cjs ../live
```

The live test requires the preview server. For GPU profiling set PROFILE to 1 before launching the test process. Set ORIGINAL to an extracted baseline path for the old world. Select cameras by appending their names to capture. For films, set RECORD to an empty output directory and use test/rebirth-routes.cjs or test/rebirth-films.cjs in place of the suite. The walking method follows generated key inputs at 72 simulation steps per second and captures each third frame. Encode the JPEG sequences at 24 fps. No audio or separate HUD is composited into the films.

## Design and integration plan

Preserve production at `1bb4ff1`. Build in `neon-quiver-rebirth`. One metre per world unit, Y up, north along negative Z. Camera height and FOV stay at gameplay defaults. Keep the existing infected, progression and renderer. Design for recognizable silhouettes under Full Neon and Rain Noir. Reserve luminous accents for actual emitters, split saturated reflections with dark negative space, give each street a landmark above the close detail.

| Workstream | Owner and dependencies | Acceptance evidence |
|---|---|---|
| Railway | Rail lead, station geometry, rolling stock, yard, Freight, Metro | Walk from the avenue to a carriage, check both east and west bypasses |
| Tenements | Residential lead, facade shader, skyline, Warrens and southern exit | Reach a flat, cross an elevated bridge and return, test pursuit |
| Commerce | Market and Port lead, canopy shader, local batching, docks and ship | Inspect actual stock without signs, check both gangways |
| Campus and integration | Director, health campus, city links, game bounds, ground support, navigation and audio | Walk both entrances, test multi-level paths and surface heights |
| Art | Director, seven original fal concepts, Blender, compressed static PBR GLBs | Check orientation and scale, validate LODs, no fal runtime |
| Verification | Director and independent reviewer | Compare matched builds, walk and profile both renderers, record reservations and limitations |

## First-person baseline audit

P1 affects the most visible routes or impedes a core traversal goal. P2 is supporting work. Costs refer to authoring effort. Record render costs separately.

| Place | Priority and effort | What to change |
|---|---|---|
| Plaza | P1 high | Preserve orbit fountain and wet reflections. Add depth to upper glazing, diversify silhouette and give street edges human scale. |
| Yard and station | P1 high | Long dark walls and short yard. Add layered threshold, hall, track throat, lit platforms and enterable rolling stock. |
| Warrens | P1 high | Repeated blind walls, monotonous exit line. Add exterior stairs, laundry, residences and an overhead route. |
| Market | P1 high | Empty center, tables and opaque counters. Group cooking and dining, show each trade through tools and silhouettes. |
| Docks | P1 high | Flat container walls. Service the piers with plant, moving routes through open doors and a ship crossing. |
| Metro and Freight | P1 medium | Keep the tiled platform and flooding. Unify rolling stock, refine tunnel entrances and rail fixtures. |
| Suburbs | P2 medium | Flat house shells and sealed western tree line. Open residential access and extend the cross street. |
| Gardens | P2 low | Keep grove, bridge and pond. Improve lighting hardware and avoid washing out silhouettes. |
| Refinery | P2 medium | Preserve working hazards. Strengthen maintenance and pedestrian details. |
| Nexus | P1 high | Reclaim unused southwest woods and close the city loop. |

## Plans before construction

* North, from z −55 to −214. Approach, gates at −80, freight crossing −100, hall to −134. Platforms east to west at −149 and −164 with cross-platform bypasses and a rear service hall. Keep the Metro mouth west and Freight Line east.
* West, x −138 to −74. Split the residential plots along z 0, galleries at 3.3 m, paired courts at 6.6 m, opposed stairs and cross-lane footbridges. Southern opening x −98 to −84 leads to the hospital.
* East, four merchant clusters along a shared cart alley. Carry the central aisle into a customs checkpoint, warehouse yard and crane apron, then two gangways to the ship. Maintain the north freight and south refinery exits.
* Southwest, x −138 to −62. The old freeway ends at an ambulance court. A passage from the Warrens and the extension of the Suburbs at z 116 converge at the hospital. Atrium and triage at 0 m, theatres and inpatient suites at 4.2 m, restricted imaging and containment at 8.4 m. Twin escape stairs, a central void and galleries allow pursuit. Research above ground avoids breaking the engine's continuous ground plane.

## Shared standards

Thin visible parts can share a conservative collision hull. Tag supporting floors and steps with `walkable: true`. Keep horizontal passages comfortably wider than the player capsule, clear the 2.2 m overhead test, use risers below 0.3 m. Batch distant detail into the existing tile renderer, instance repeated goods and share material maps between LODs. Store source prompts and processing settings in `tools/fal_assets`. The paid work includes seven 1024-square concepts and seven static PBR reconstructions. The usage estimate is $5.11, reservation $8.12, ledger ceiling $9.00. Do not resubmit uncertain jobs. Use local geometry for sectional structures and anything that must be entered.
