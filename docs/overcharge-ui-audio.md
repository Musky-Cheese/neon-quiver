# Overcharge interface and sound

## Armory

The terminal keeps the three original categories, fixed prices, upgrades, auto-equip rules, three slots and between-wave clock. In the live screen, select a special and click **Inspect** to separate its illustrated components. Press the arrow keys or Home and End to move within the item grid or category list. Tab reaches the action row, loadout, sponsor link when active and wave control. Enter and Space activate focused buttons. Escape returns to the street while the timer continues.

The six illustrations and the nine upgrade circuit symbols are original inline SVG. The details and gallery share one generator with distinct gradient IDs. The illuminated bands show acquired levels. The outer grid changes shape on narrow screens. Compact windows can scroll vertically. Reduced motion settings disable the CSS transitions. The game continues to skip the 3D pass while the Armory is open. These are interactive side elevations, without a second renderer or free rotation.

The comparison rows use the existing effects table. Draw Power now shows percentages because the base body hit is 52 and the power upgrade multiplies full draw damage. The old description of Shock implied a wet-street bonus that the chain logic does not apply. The updated description describes the existing 6.5 m jump range. The wave refill amount comes from the current allotment table.

## HUD and menu

Shared SVG glyphs identify specials in the terminal and quiver. Empty slots take one short line. Vitals and scrap have distinct shapes. The map shows health as a cross and special pickups in their arrow colors. The navigation transform, terminal coordinates, upper-floor projection and aim sway remain unchanged. During the opening countdown the HUD shows the upcoming first wave, resets the prior run's counters, and omits the unavailable Armory prompt. During later breaks the prompt points to the nearest terminal. The timer carries the early-start hint once. The wave banner fades in, directional damage arcs have a pointer and pickup notices use a small local background. Settings, loading and results use the existing local typefaces with revised contrast.

## Sound

The existing buses, master limiter, weather, district cues and player sliders remain in place. A brief tension accent fades during a held draw. Release adds a transient and two falling harmonics. Metal and glass ring at different frequencies. Asphalt and concrete combine a low thud with small delayed impacts. Water adds rising droplets and ice has lower pitched fractures. Wood retains the existing target sounds. The hit routine accepts an armor flag and adds a short metallic accent. Special hits now have separate passthrough, fragmentation, electrical, frost and marking sounds. Blast adds a delayed reflection and three debris taps.

Purchases, healing, caches, standard and special ammo use separate confirmations on the dry Effects bus. The nearest burning barrel or other registered fire, steam source and terminal can sound on the Ambience bus. The game samples nearby sources at most once per 120 ms of audio time during play. Short sounds use one positional destination per event. The rain loop now uses seconds for its seam point, fades to silence in dry weather and follows the existing weather input. No new sound files download during play.

## Local checks

Run from the repository root after building with Python. The two commands need Playwright with Chrome. The second command also needs the production commit in local Git history.

```sh
node test/rebirth.cjs ../ui-check webgpu test test/overcharge-interface.cjs
node test/overcharge-sound.cjs ../sound-check 15549f3
```

The interface test optionally writes full viewport PNGs when UI_STILLS points to a directory. The sound test writes two stereo WAVs and a cue list. It uses 15 seconds of scheduled cues, the original game mixer in each build, one fixed take each from the flesh and thunk sets, and no continuous music or ambient beds. The surface sequence is wood, metal, glass, asphalt, concrete, water and ice. These are offline comparisons, separate from gameplay recordings.

| Check | Observed on the local development build |
| --- | --- |
| Browser | Headless Chrome 158.0.8127.108, WebGPU, AMD RDNA 3 adapter, High, Full Neon, 1280 × 720 initial viewport |
| Layout | All 15 upgrades checked at 1920 × 1080, 1440 × 688, 1366 × 768, 1280 × 720, 1024 × 640, 960 × 540, 800 × 600 and 375 × 750. No measured horizontal overflow or clipped controls. Sponsor art retained its 2 to 1 aspect. Vertical scrolling permitted below 960 px width. |
| Interaction | Keyboard selection, preview, mouse purchase, maximum-level lock, insufficient scrap, removal and re-equip, full quiver, Escape, starting the next wave and resetting counters passed. The seeded loadout reached all limits with 40 further purchases. |
| Offline Web Audio | 28 sounds produced finite nonzero output. The three tested mute cases produced zero output. These isolated graph checks use generated noise and a half-second window. |
| Listening comparison | 48 kHz, 16-bit stereo. Observed peak magnitudes of 0.906 for production and 0.874 for Overcharge. This sequence does not measure loudness in a horde or establish preference. |

During review, the 960 × 540 preview initially pushed controls below the fold and a wide 1440 × 688 viewport retained excess vertical padding. Short-window rules and a scale-based panel transition resolved both issues. The first HUD pass repeated the early-start hint and pointed at the inactive terminal. A second capture verified the corrected countdown and separate wave-clear guidance.

The layout tests inspect selected element bounds and controls. They do not test every font fallback, physical sound system, ad creative or simultaneous source combination. The narrow viewport check only verifies the interface layout. The game still requires a desktop keyboard and mouse.

## Provenance

All new terminal artwork, glyph combinations, sound layers and cue synthesis are local project code. Existing Chakra Petch and IBM Plex Mono files retain their bundled SIL OFL notices. Existing samples and credits are in [sound credits](../sounds/CREDITS.md). The sponsor manifest, linked artwork and ad loading logic are unchanged. No paid generation, third-party designs, additional fonts or runtime network services were used for these changes.
