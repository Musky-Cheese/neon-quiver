# Sound credits

`foley_1` contains 81 mono takes for the two bows, clothing, armor, helmets, glass, pavement, water and blows to the archer. [tools/make_foley.py](../tools/make_foley.py) cuts separate releases and impacts from the CC0 `thunk` recordings, combines them with `flesh` and synthesizes material resonances, scrapes, droplets and falling fragments. Both codecs share the cue offsets in `foley.json`. Rebuild with NumPy and ffmpeg using `python tools/make_foley.py` before running `python build.py`.

`infected_1` is a mono reel of 30 edited takes built from the CC0 `zgroan`, `zpain`, `flesh` and `step` recordings listed below. The generator in [tools/make_infected.py](../tools/make_infected.py) layers pitch curves, filtered breath, clicks and impact transients. The Ogg and MP3 versions contain the same cues.

`breed_1` is a second mono reel of 19 takes from the same generator and the same recordings: a runner's panting, a spitter's gargle, a climber's chitter, a screamer's keen, and the cry and the last breath of a body dying. Its cue offsets are in `breed.json`. Without ffmpeg, Blender can run the generator and encode both codecs: `blender -b --factory-startup --python tools/make_infected.py -- breed`. Naming a reel writes only that one; `breed_1` was built this way, leaving `infected_1` untouched.

Every recording here is CC0 1.0 (public domain); credit is not required but given anyway. Each source page's license was checked on 2026-10-10. Freesound files are its HQ previews. They were processed (trimmed, levelled, split into takes) by tools/make_sounds.py.

| Sets | Source | Author | Link |
|---|---|---|---|
| step | Impact Sounds (footstep_concrete_000-004) | Kenney | https://kenney.nl/assets/impact-sounds |
| zgroan | Zombie Moans | Darsycho | https://opengameart.org/content/zombie-moans |
| thunk | SHOOTING_ARROW_SINGLE_ARCHERY_FOLEY_01.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534955/ |
| thunk | SHOOTING_ARROW_SINGLE_ARCHERY_FOLEY_03.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534953/ |
| thunk | SHOOTING_ARROW_SINGLE_ARCHERY_FOLEY_02.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534951/ |
| thunk | ARROW_WOOD_IMPACT_SINGLE_ARCHERY_01.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534956/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_09.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534952/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_07.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534950/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_08wav.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534949/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_05.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534948/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_06.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534947/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_01.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534946/ |
| thunk | ARROW_TARGET_IMPACT_SINGLE_ARCHERY_02.wav | JoeDinesSound | https://freesound.org/people/JoeDinesSound/sounds/534945/ |
| thunk | Arrow Impact | Twisted_Euphoria | https://freesound.org/people/Twisted_Euphoria/sounds/205938/ |
| flesh | Headshot.wav | Pablobd | https://freesound.org/people/Pablobd/sounds/511194/ |
| flesh | stabs.wav | nicktermer | https://freesound.org/people/nicktermer/sounds/259542/ |
| flesh | SKULLCRUSH | magnuswaker | https://freesound.org/people/magnuswaker/sounds/697829/ |
| zgroan | Zombie Growl 4.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555413/ |
| zgroan | Zombie Growl 3.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555414/ |
| zgroan | Zombie Growl 2.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555415/ |
| zgroan | Zombie Growl 1.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555416/ |
| zgroan | Zombie Growl 5.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555417/ |
| zpain | Zombie Hit 2.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555419/ |
| zpain | Zombie Hit 1.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555420/ |
| zpain | Zombie Pain 4.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555421/ |
| zpain | Zombie Pain 3.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555422/ |
| zpain | Zombie Pain 2.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555423/ |
| zpain | Zombie Pain 1.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555424/ |
| zpain | Zombie Pain 6.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555425/ |
| zpain | Zombie Pain 5.wav | tonsil5 | https://freesound.org/people/tonsil5/sounds/555426/ |
