import os, hashlib, json
root = os.path.dirname(os.path.abspath(__file__))
S = lambda f: open(os.path.join(root, 'src', f), encoding='utf-8').read()
fonts = ''
for w, st, f in [(400, 'normal', 'heroscn-regular.woff'), (700, 'normal', 'heroscn-bold.woff'), (700, 'italic', 'heroscn-bolditalic.woff')]:
    fonts += '@font-face{font-family:"Quiver Cn";font-weight:%d;font-style:%s;font-display:block;src:url(fonts/%s) format("woff");}\n' % (w, st, f)
# the Armory screen's faces (Chakra Petch + IBM Plex Mono, SIL OFL, Latin subsets in fonts/). font-display: swap and a
# background document.fonts.load() at boot, so they never block the game and are ready before the first wave is cleared.
for fam, pre, ws in [('Chakra Petch', 'chakrapetch', [(400, 'regular'), (500, 'medium'), (600, 'semibold'), (700, 'bold')]), ('IBM Plex Mono', 'ibmplexmono', [(400, 'regular'), (500, 'medium'), (600, 'semibold')])]:
    for w, n in ws:
        fonts += '@font-face{font-family:"%s";font-weight:%d;font-style:normal;font-display:swap;src:url(fonts/%s-%s.woff) format("woff");}\n' % (fam, w, pre, n)
css = (S('style.css') + '\n' + S('launch.css')).replace('/*__FONTS__*/', fonts)
arrival = 'textures/arrival.webp'
with open(os.path.join(root, arrival),'rb') as image:
    css = css.replace(arrival, arrival + '?v=' + hashlib.sha1(image.read()).hexdigest()[:10])
# the game module: three.js's WebGPURenderer (WebGPU, or its own WebGL2 backend where WebGPU is missing) with TSL shaders
IMPORTS = '''import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
'''
# The two local display addons track scene resolution independently of
# the output canvas. Match their cache keys to the active game module.
for name in ('TRAANode', 'GTAONode'):
    module = f'three/addons/tsl/display/{name}.js'
    with open(os.path.join(root,'vendor',module[6:]),'rb') as f:
        IMPORTS = IMPORTS.replace(module,module+'?v='+hashlib.sha1(f.read()).hexdigest()[:10])
RIG_VER = hashlib.sha1(open(os.path.join(root, 'models', 'zombie.glb'), 'rb').read()).hexdigest()[:10]
TREE_VER = hashlib.sha1(open(os.path.join(root, 'models', 'tree.glb'), 'rb').read()).hexdigest()[:10] if os.path.exists(os.path.join(root, 'models', 'tree.glb')) else '0'
PROP_FILES = sorted(f for f in os.listdir(os.path.join(root, 'models')) if f.startswith('prop_') and f.endswith('.glb'))
MZ_FILES = sorted(f for f in os.listdir(os.path.join(root, 'models')) if f.startswith('mz_') and f.endswith('.glb'))
# one content hash per car, prop and zombie model: changing one model only busts the browser cache for that file
STREET_FILES = sorted(f for f in os.listdir(os.path.join(root, 'models')) if f.startswith('street_') and f.endswith('.glb'))
MODEL_VER = {f[:-4]: hashlib.sha1(open(os.path.join(root, 'models', f), 'rb').read()).hexdigest()[:10] for f in ['car_sedan.glb', 'car_van.glb'] + PROP_FILES + MZ_FILES + STREET_FILES}
TEX_VER = hashlib.sha1(b''.join(open(os.path.join(root, 'textures', f), 'rb').read() for f in ('albedo.jpg', 'normal.jpg', 'orm.jpg', 'garden-albedo.webp', 'garden-normal.webp', 'garden-orm.webp', 'ground-albedo.webp', 'ground-normal.webp', 'ground-orm.webp', 'weathering.webp', 'window-bays.webp', 'plaza.webp'))).hexdigest()[:10]
# recorded sound sets: sounds/<set>_<n>.ogg (+ an .mp3 twin for browsers without Vorbis), written by tools/make_sounds.py
SND_DIR = os.path.join(root, 'sounds')
SND_FILES = sorted(f for f in os.listdir(SND_DIR) if f.endswith('.ogg')) if os.path.isdir(SND_DIR) else []
SND_SETS = {}
for f in SND_FILES:
    k, take = f[:-4].rsplit('_', 1)
    # Four compound recordings contain flight or both ends of a shot.
    # Use their individual components via the reel, never as a fallback hit.
    if k == 'thunk' and int(take) >= 9:
        continue
    # The pain cries are raw material for the voice reels (tools/make_infected.py).
    # Nothing plays one on its own, so the game never fetches them.
    if k == 'zpain':
        continue
    SND_SETS[k] = SND_SETS.get(k, 0) + 1
SND_VER = hashlib.sha1(b''.join(open(os.path.join(SND_DIR, f), 'rb').read() for f in SND_FILES)).hexdigest()[:10]
SRC = ['models.js', 'engine.js', 'fastdraw.js', 'startup.js', 'surfaces.js', 'gpu.js', 'helmet-light.js', 'gantry.js', 'precipitation.js', 'rig-light.js', 'blackout.js', 'reflections.js', 'atmosphere.js', 'steam.js', 'camera.js', 'contact.js', 'clouds.js', 'cluster.js', 'street-assets.js', 'packaging.js', 'vehicle-trim.js', 'glazing.js', 'props.js', 'garden-stone.js', 'architecture.js', 'high-rise.js', 'dressing.js', 'street-detail.js', 'civic.js', 'platform.js', 'commuters.js', 'windfall.js', 'transit-detail.js', 'hospital.js', 'residential.js', 'forecourt.js', 'undergrowth.js', 'meal.js', 'retail.js', 'room-light.js', 'shop-visibility.js', 'indirect.js', 'stalls.js', 'market-stock.js', 'sakura-house.js', 'sakura-water.js', 'sakura-banks.js', 'sakura-trees.js', 'sakura-lake.js', 'sakura-nav.js', 'interiors.js', 'shopfronts.js', 'shop-art.js', 'lettering.js', 'fascia.js', 'theme.js', 'seg.js', 'audio.js', 'acoustics.js', 'infected-audio.js', 'weather.js', 'fx.js', 'traces.js', 'imprints.js', 'projector.js', 'cascade.js', 'city.js', 'aftermath.js', 'rescue.js', 'alarms.js', 'crossings.js', 'streets.js', 'rebirth-homes.js', 'rebirth-rail.js', 'courts.js', 'rebirth-warrens.js', 'rebirth-market.js', 'harbour.js', 'rebirth-port.js', 'rebirth-nav.js', 'rebirth-nexus.js', 'rebirth-petrochem.js', 'districts.js', 'world.js', 'bow.js', 'bow-hardware.js', 'fingers.js', 'recovery.js', 'supply-cases.js', 'hive.js', 'boots.js', 'archer.js', 'hook.js', 'pursuit.js', 'wall-contact.js', 'zombies.js', 'shaft-contact.js', 'acid.js', 'strikes.js', 'threats.js', 'vault.js', 'stride.js', 'instinct.js', 'hunt.js', 'breakwater.js', 'objectives.js', 'hazards.js', 'tank-dials.js', 'captured.js', 'gait.js', 'footing.js', 'crawl.js', 'collapse.js', 'action-pose.js', 'wardrobe.js', 'breach-shell.js', 'anatomy.js', 'faces.js', 'film-mesh.js', 'infected-lod.js', 'infected-look.js', 'rig.js', 'r3.js', 'surface-pack.js', 'photoreal.js', 'armory.js', 'frames.js', 'screens.js', 'ads.js', 'lab-entry.js', 'field-guide.js', 'launch.js', 'game.js']
CONSTS = 'const RIG_VER = "%s";   // content hash: a new model always busts the browser cache\n' % RIG_VER + 'const TREE_VER = "%s";   // Meshy tree model cache key\n' % TREE_VER + 'const MODEL_VER = %s;   // Meshy cars, props and zombies: cache key per file\n' % json.dumps(MODEL_VER) + 'const PROP_MODELS = %s;\n' % json.dumps([f[5:-4] for f in PROP_FILES]) + 'const MZ_TYPES = %s;\n' % json.dumps([f[3:-4] for f in MZ_FILES]) + 'const TEX_VER = "%s";   // same for the Ultra texture strips\n' % TEX_VER
CONSTS += 'const BODY_VER = ' + json.dumps({f[3:-4]: hashlib.sha1(open(os.path.join(root, 'models', f[:-4]+'.lod'), 'rb').read()).hexdigest()[:10] for f in MZ_FILES}) + ';\n'
CONSTS += 'const DERMIS_VER = ' + json.dumps({f[3:-4]: hashlib.sha1(open(os.path.join(root, 'textures', f[:-4]+'.webp'), 'rb').read()).hexdigest()[:10] for f in MZ_FILES}) + ';\n'
FILM_FILES = {f[3:-4]: [os.path.join(root, 'textures', 'film_' + f[3:-4] + k) for k in ('.webp', '_relief.jpg', '_height.webp')] for f in MZ_FILES}
CONSTS += 'const FILM_VER = ' + json.dumps({t: hashlib.sha1(b''.join(open(p, 'rb').read() for p in fs)).hexdigest()[:10] for t, fs in FILM_FILES.items() if all(map(os.path.exists, fs))}) + ';   // 2K scans and relief (tools/film.cjs)\n'
CONSTS += 'const PACKAGING_VER = "%s";\n' % hashlib.sha1(open(os.path.join(root, 'textures', 'packaging.webp'),'rb').read()).hexdigest()[:10]
CONSTS += 'const SND_SETS = %s;   // takes per recorded sound set\nconst SND_VER = "%s";\n' % (json.dumps(SND_SETS), SND_VER)
CONSTS += '// Adapted from The 100STYLE Dataset by Ian Mason https://www.ianxmason.com/100style/ CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ See MOTION-CREDITS.md\n'
CONSTS += 'const CAPTURE_DATA = ' + open(os.path.join(root, 'models', 'gaits.json'), encoding='utf8').read().strip() + ';\n'
CONSTS += 'const SCENERY_LOD = ' + open(os.path.join(root, 'models', 'scenery-lod.json'), encoding='utf8').read().strip() + ';\n'
garden_dir = os.path.join(root, 'baked', 'garden')
garden_id = hashlib.sha1(b''.join(open(os.path.join(garden_dir, f), 'rb').read() for f in ('manifest.json','lightmap.webp','probes.bin'))).hexdigest()[:10]
CONSTS += 'const PR_VER = "%s";\n' % garden_id
ref_dir = os.path.join(root, 'baked', 'reflections')
ref_id = hashlib.sha1(b''.join(open(os.path.join(ref_dir, f), 'rb').read() for f in sorted(os.listdir(ref_dir)) if f.endswith('.webp'))).hexdigest()[:10] if os.path.isdir(ref_dir) else '0'
with open(os.path.join(ref_dir, 'sites.json'), encoding='utf8') as f:
    ref_sites = json.load(f)
assert len(ref_sites)==240
CONSTS += 'const REF_SITES = %s;\n' % json.dumps(ref_sites, separators=(',', ':'))
CONSTS += 'const REF_VER = "%s";\n' % ref_id
with open(os.path.join(SND_DIR, 'foley.json'), encoding='utf8') as f:
    CONSTS += 'const FOLEY_TAKES = ' + json.dumps(json.load(f), separators=(',', ':')) + ';\n'
with open(os.path.join(SND_DIR, 'infected.json'), encoding='utf8') as f:
    CONSTS += 'const INFECTED_TAKES = ' + json.dumps(json.load(f)) + ';\n'
with open(os.path.join(SND_DIR, 'breed.json'), encoding='utf8') as f:
    CONSTS += 'const BREED_TAKES = ' + json.dumps(json.load(f)) + ';\n'
CONSTS += 'const STEAM_VER = "' + hashlib.sha1(open(os.path.join(root, 'baked', 'steam.bin'), 'rb').read()).hexdigest()[:10] + '";\n'
CONSTS += 'const CLOUD_VER = "' + hashlib.sha1(b''.join(open(os.path.join(root, 'textures', 'cloud-'+key+'.webp'), 'rb').read() for key in ('field','front','high'))).hexdigest()[:10] + '";\n'
guide_dir = os.path.join(root, 'textures', 'field')
guide = {key: hashlib.sha1(open(os.path.join(guide_dir, key + '.webp'),'rb').read()).hexdigest()[:10]
         for key in ('draw','recurve','siren','window','pressure','helmet','nest','warden')}
CONSTS += 'const GUIDE_VER = ' + json.dumps(guide) + ';\n'
js = IMPORTS + CONSTS + '\n'.join(S(f) for f in SRC)
open(os.path.join(root, 'game.js'), 'w', encoding='utf-8', newline='\n').write(js)   # LF + UTF-8 on every OS, so a Windows build and a cloud build are byte-identical
game_url = 'game.js?v=' + hashlib.sha1(js.encode()).hexdigest()[:10]
boot = S('boot.js').replace('/*__GAME__*/""', json.dumps(game_url))
body = S('body.html')
title = '<title>Neon Quiver</title>'
meta = '<meta name="description" content="Neon Quiver: a first-person archery survival game. Roam a quarantined cyberpunk city and hold off endless zombie waves, right in your browser.">'
# link previews (Open Graph, X): crawlers only follow absolute URLs. The image is the 177 KB JPEG, not the 1.1 MB PNG.
SITE = 'https://musky-cheese.github.io/neon-quiver/'
OG_DESC = 'Draw. Release. Survive the horde. A first-person archer vs. zombies game in a rain-soaked cyberpunk city.'
OG_IMG, OG_ALT = SITE + 'ads/social-1200x628.jpg', 'First-person view down a drawn bow at zombies crossing a rainy neon plaza, with the Neon Quiver logo'
social = '\n'.join([
    f'<link rel="canonical" href="{SITE}">',
    '<meta property="og:type" content="website">', '<meta property="og:site_name" content="Neon Quiver">',
    '<meta property="og:title" content="Neon Quiver">', f'<meta property="og:description" content="{OG_DESC}">', f'<meta property="og:url" content="{SITE}">',
    f'<meta property="og:image" content="{OG_IMG}">', '<meta property="og:image:type" content="image/jpeg">',
    '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="628">', f'<meta property="og:image:alt" content="{OG_ALT}">',
    '<meta name="twitter:card" content="summary_large_image">', '<meta name="twitter:title" content="Neon Quiver">',
    f'<meta name="twitter:description" content="{OG_DESC}">', f'<meta name="twitter:image" content="{OG_IMG}">', f'<meta name="twitter:image:alt" content="{OG_ALT}">'])
with open(os.path.join(root, 'vendor', 'three.webgpu.js'), 'rb') as f:
    three_url = 'vendor/three.webgpu.js?v=' + hashlib.sha1(f.read()).hexdigest()[:10]
importmap = '<script type="importmap">{"imports":{"three":"./vendor/three.webgpu.js","three/webgpu":"./vendor/three.webgpu.js","three/tsl":"./vendor/three.tsl.js","three/addons/":"./vendor/addons/"}}</script>'.replace('vendor/three.webgpu.js', three_url)
head = f'<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n{title}\n{meta}\n{importmap}\n<link rel="modulepreload" href="{game_url}">\n<link rel="modulepreload" href="{three_url}">\n<link rel="modulepreload" href="vendor/three.core.js">\n{social}\n<meta name="theme-color" content="#07060f">\n<link rel="icon" type="image/png" sizes="64x64" href="favicon-64.png">\n<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="manifest" href="manifest.webmanifest">\n<style>\n{css}\n</style>'
full = f'<!doctype html>\n<html lang="en">\n<head>\n{head}\n</head>\n<body>\n{body}\n<script>\n{boot}\n</script>\n</body>\n</html>\n'
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8', newline='\n').write(full)
print('built index.html %d KB, game.js %d KB  (serve the repository root)' % (len(full) // 1024, len(js) // 1024))
