"""Copy only what a player's browser needs into build/site, ready for a static host such as Cloudflare Pages.

    python3 tools/make_site.py

Uses the committed index.html and game.js, so run build.py first after editing the sources. Standard library only.
"""
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'build', 'site')
FILES = ['index.html', 'game.js', 'manifest.webmanifest', 'favicon-64.png', 'icon-192.png', 'icon-512.png',
         'LICENSE', 'MOTION-CREDITS.md',   # the captured gaits are CC BY: their credit travels with them
         'ads/social-1200x628.jpg', 'ads/sponsors.json']
FOLDERS = ['ads/sponsors', 'assets/last-transit', 'baked', 'fonts', 'models', 'sounds', 'textures', 'vendor']
SKIP = {'assets/last-transit/reference'}   # source pictures, never requested by the game
MAX_BYTES, MAX_FILES = 25 * 1024 * 1024, 20000   # Cloudflare Pages, free plan

# Without a 404 page Cloudflare answers a missing file with index.html and status 200, which the loaders would try to
# decode as a model or a sound.
NOT_FOUND = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not found - Neon Quiver</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#07060f;color:#e9ecff;font:16px/1.5 system-ui,sans-serif}a{color:#74f5ff}</style>
</head><body><h1>Nothing here</h1><p><a href="/">Play Neon Quiver</a></p></body></html>
'''
# index.html is always checked for a new version. The rest keeps the ten minutes GitHub Pages gives it, so a second visit
# does not ask about every file again.
CACHED = ['/game.js'] + ['/%s/*' % f for f in ('assets', 'baked', 'fonts', 'models', 'sounds', 'textures', 'vendor')]
HEADERS = ''.join('%s\n  ! Cache-Control\n  Cache-Control: public, max-age=600\n' % p for p in CACHED)


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    for f in FILES:
        os.makedirs(os.path.dirname(os.path.join(OUT, f)), exist_ok=True)
        shutil.copyfile(os.path.join(ROOT, f), os.path.join(OUT, f))
    for folder in FOLDERS:
        def ignore(where, names):
            rel = os.path.relpath(where, ROOT).replace(os.sep, '/')
            return [n for n in names if rel + '/' + n in SKIP or n in ('.DS_Store', 'zombie_raw.glb')]
        shutil.copytree(os.path.join(ROOT, folder), os.path.join(OUT, folder), ignore=ignore)
    for name, text in (('404.html', NOT_FOUND), ('_headers', HEADERS)):
        with open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)

    sizes = {os.path.join(d, n): os.path.getsize(os.path.join(d, n)) for d, _, names in os.walk(OUT) for n in names}
    big = [p for p, s in sizes.items() if s > MAX_BYTES]
    if big or len(sizes) > MAX_FILES:
        sys.exit('too much for the free plan: %d files, over 25 MiB: %s' % (len(sizes), big))
    with open(os.path.join(OUT, 'index.html'), encoding='utf-8') as f:
        page = f.read()
    # Cloudflare promotes modulepreloads to Link headers before the import map.
    page = re.sub(r'<link rel="modulepreload"[^>]*>\s*', '', page)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(page)
    missing = [u for u in re.findall(r'(?:href|src)="(?!https?:|#|data:)([^"?#]+)', page) if not os.path.exists(os.path.join(OUT, u))]
    if missing:
        sys.exit('index.html asks for files that were not copied: %s' % missing)
    print('build/site: %d files, %.1f MB' % (len(sizes), sum(sizes.values()) / 1e6))


if __name__ == '__main__':
    main()
