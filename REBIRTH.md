# Neon Quiver · Rebirth

## Design and integration plan

Preserve production at `1bb4ff1`. Build in `neon-quiver-rebirth`. One metre per world unit, Y up, north along negative Z. Camera height and FOV stay at gameplay defaults. Keep the existing infected, progression and renderer. Design for recognizable silhouettes under Full Neon and Rain Noir. Reserve luminous accents for actual emitters, split saturated reflections with dark negative space, give each street a landmark above the close detail.

| Workstream | Owner and dependencies | Acceptance evidence |
|---|---|---|
| Railway | Rail lead, station geometry, rolling stock, yard, Freight, Metro | Walk from the avenue to a carriage, check both east and west bypasses |
| Tenements | Residential lead, facade shader, skyline, Warrens and southern exit | Reach a flat, cross an elevated bridge and return, test pursuit |
| Commerce | Market and Port lead, canopy shader, local batching, docks and ship | Inspect actual stock without signs, check both gangways |
| Campus and integration | Director, health campus, city links, game bounds, ground support, navigation and audio | Walk both entrances, test multi-level paths and surface heights |
| Art | Director, six original fal concepts, Blender, compressed static PBR GLBs | Check orientation and scale, validate LODs, no fal runtime |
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

Thin visible parts can share a conservative collision hull. Tag supporting floors and steps with `walkable: true`. Keep horizontal passages comfortably wider than the player capsule, clear the 2.2 m overhead test, use risers below 0.3 m. Batch distant detail into the existing tile renderer, instance repeated goods and share material maps between LODs. Store source prompts and processing settings in `tools/fal_assets`. The only paid work is six 1024-square concepts and six static PBR reconstructions. At the live unit prices the estimate is $4.38, reservation $6.96, ledger ceiling $9.00. Do not resubmit uncertain jobs. Use local geometry for sectional structures and anything that must be entered.
