# Rebirth · Independent visual review

**Verdict** — The strongest changes are the view from the ticket hall to the trains, the Warrens stair junction and the market canopy. All three communicate a route and a place before the player reads a sign. The clinical rooms, long industrial corridors and suburban edges need the most scrutiny at walking speed.

I reviewed first-person game captures independently of the environment authors. The comparison uses Chrome 158, WebGPU, High, Full Neon, 1280 × 720 and rain. The original build is `1bb4ff1`. I compared matching positions where available and checked additional viewpoints in new spaces. I looked for recognizable objects without labels, convincing scale and construction, clear routes, material response and evidence of the outbreak. I did not implement these environments.

## First review

| District | What reads well in play | Finding sent for review or follow-up |
|---|---|---|
| Sector 7 Plaza | Warm, subdivided interiors and dark bays give the orbit fountain a stronger backdrop. | The vacant ad above the fountain is a prominent break in the fiction. Keep the placement and give vacant inventory an in-world graphic. |
| Rail Yard | Crossing signals, a locomotive and the trussed roof establish a working junction. | The crossing leads straight from ticket gates across a live-looking line. Stopped operations should be obvious from either side. |
| Central Station | The approach, gate bank, clock, luggage and seating establish the full sequence. Carriage doors frame the next platform. | Both boards repeat the same service list. Seat frames and large, pristine panels still look factory-new. |
| Warrens | Paired stairs, laundry, machines, galleries and bridging give the old alley a strong vertical identity. | The initial flat was overexposed enough to erase the furniture. The bright rectangle also distracted from the stair route outside. |
| Night Market | Ribbed shades, cables and sagging fabric establish depth. The grill, pots and teapots read without labels. | The seafood row looked like identical white rolls from the aisle. Show tails and fish profiles at the normal viewing angle. |
| Flooded Metro | The open doors and different livery tie it to surface rail. The luminous platform edge is easy to follow. | At platform height, water and wet floor are difficult to separate. A waterline stain or floating debris would clarify the drop. |
| Port | The old blank wall has become a pier with visible gangways, corrugated stacks and a forklift shed. | The monorail crosses the maritime equipment. The orange lifeboat looks suspended beside a stack of luminous rectangles. Horizontal banding distracts on the deck. |
| Freight Line | A locomotive, sleepers and service lights now establish the route. | Uninterrupted wall strips exaggerate the tunnel effect. Vary the rhythm with access bays and runs of conduit. |
| Suburbs | In the original, the low roofline and timber fencing establish the change in scale. | Check the west-facing cross street around (−15, 116). The original repeated vans crowded the fences and made driveways difficult to read. |
| Sakura Gardens | The original lantern procession and stepping stones give the pond an effective foreground. | The illuminated exit label competes with the torii. Preserve the open lawn and soften wayfinding. |
| Refinery | The original warning bands and orange lighting distinguish the hazard area. | From (168, 116), some overhead runs appear unsupported. Repeated bare cylinders need access fittings and variations in scale. |
| Nexus Biomedical Complex | The suspended atrium sculpture, medical beds, scanner and paired towers give the hospital a distinct identity. | Rain streaks appeared inside. The operating table, monitor backs and pod gallery look sparse at arm's length. Add adjustable supports, equipment and physical evidence of an interrupted transfer. |

## Follow-up in the game

- **Plaza and rail.** The sign above the fountain now carries a city alert. At Central, a flood warning directs passengers to the footbridge. The neighboring departures board matches the station clock. Freight has a lit inspection bay visible along the track. The distracting horizontal band has disappeared from the steelwork in the same view.
- **Flooded Metro.** The lower view along the platform shows floating litter and a convincing reflection of the carriage in the water. A visible gap separates the platform and open doors. Check whether the intended crossing is obvious when moving.
- **Warrens and Nexus.** The flat's lighting now reveals the bed, shelves and noticeboard. The covered bridge reads clearly at eye height. I could no longer see falling rain in the revised flat or clinical interiors. The ward monitor has a vented casing, the operating table has segmented cushions and a trolley, and one transfer pod breaks the gallery's symmetry. The operating pedestal needs a stronger contact shadow. The outer lab floor still feels sparsely occupied.
- **Market and Port.** The sloped ice display now shows the fish in profile, with fins and forked tails. Their mirrored spacing looks staged. The elevated line clears the ship, the cargo stripes are gone and the reach stacker now has visible treaded wheels and a hydraulic strut. The latest view from the stern did not show enough of the lifeboats to assess their mountings.
- **Suburbs, Gardens and Refinery.** The lit porch, divided windows and sightline through the living room make the house entrance obvious. The bare shelves and blank neighboring facades still need attention. The smaller garden sign leaves the red gate and lanterns in focus. Braced uprights now carry the overhead runs at the refinery, though its repeated vessels still lack visible service fittings.

## Third pass · Entrances and walking routes

I checked the final close-ups, six WebGL2 entrances under Rain Noir on Performance, and eight evenly spaced frames from each of 13 uninterrupted walking recordings. I excluded the Metro carriage recording because it predates a correction to the last step. The final Metro still shows a marked approach and a footboard, but I did not verify the crossing.

- **Close up.** Two davits and retaining straps now explain how the lifeboat hangs. The operating pedestal sits firmly on the tiles. Fish vary in angle, the house has stocked shelves and framed art, and the refinery vessels have service fittings. The ship's flat window rows and identical tank markings still look repetitive.
- **Along the routes.** Central's yellow guides carry the eye from the gates to the train, and the Warrens stair lights lead naturally to the bridge. The market canopy gives way to a narrow customs lane before the pier opens up. Freight's long walls, the repeated dark houses on the way to Sakura Gardens and the bare outer galleries at Nexus still need more distinct landmarks.
- **In Rain Noir.** The fountain, station canopy and lanterns remain recognizable. The Warrens stairs and gangway edges lose contrast at a distance. Extend the amber markings along the top rails and check them from the street. The elevated track appears to end in open sky over the dock approach. A visible end stop would clarify the silhouette.

## Acceptance limits

This visual review leaves full district acceptance open. Sampled frames cannot establish input behavior, hit detection, pathfinding, accessibility, temporal stability or sustained frame rate. The two capture sets change renderer, graphics preset and lighting together, so they cannot isolate the cause of a contrast difference.

## Implementation follow-up

The integration team added amber inserts along both residential stair rails and two boarding ramps. It also added ties and stops at the two crane boom tips. A WebGPU Performance check in Rain Noir showed the handrails at close range, though the ramp still recedes into shadow from the far quay. A revised step aligns with the Metro carriage exit. A continuous recording and walking simulation cross the water, pass through the two doors and finish on the dry island. These changes have not had another independent sign-off.
