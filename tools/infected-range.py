"""Package a local interactive turntable. Run from a built checkout.
python tools/infected-range.py /tmp/Neon-Quiver-Infected-Range.html
"""
import base64
import json
import posixpath
import re
import sys
from pathlib import Path

def encoded(data):
    return base64.b64encode(data).decode('ascii')

def module_name(path):
    if path.startswith('addons/'):
        return 'three/'+path
    return {'three.webgpu.js':'three/webgpu','three.core.js':'nq-core',
            'three.tsl.js':'three/tsl'}[path]

# Each relative import in the vendor graph must resolve from a data URL.
imports={}
vendor=Path('vendor')
pending=['three.webgpu.js','three.core.js','three.tsl.js']
js=Path('game.js').read_text(encoding='utf8')
js=js[:js.rindex("if (new URLSearchParams(location.search).get('animlab')")]
pending.extend(re.findall(r"from 'three/(addons/[^']+)'",js))
while pending:
    path=pending.pop()
    if module_name(path) in imports:
        continue
    def resolve(match):
        dest=posixpath.normpath(posixpath.join(posixpath.dirname(path),match[2]))
        pending.append(dest)
        return match[1]+module_name(dest)+match[3]
    code=(vendor/path).read_text(encoding='utf8')
    code=re.sub(r"""(from\s*['"])(\.[^'"]+)(['"])""",resolve,code)
    imports[module_name(path)]='data:text/javascript;base64,'+encoded(code.encode())
imports['three']=imports['three/webgpu']
assets={}
for pattern in ('models/zombie.glb','models/mz_*.glb','models/mz_*.lod','textures/mz_*.webp','textures/film_*'):
    for p in Path('.').glob(pattern):
        assets[p.as_posix()]=encoded(p.read_bytes())

html=Path('index.html').read_text(encoding='utf8').split('<script>\n\'use strict\';')[0]
html=html.replace('<title>Neon Quiver</title>','<title>Neon Quiver · Infected range</title>')
html=re.sub('<link [^>]*>','',html)
html=re.sub('<script type="importmap">.*?</script>',
            '<script type="importmap">'+json.dumps({'imports':imports})+'</script>',html)
html+="""
<style>
#range-bar{position:fixed;z-index:100000;left:50%;bottom:3%;transform:translateX(-50%);width:min(94vw,860px);
background:#0a111aee;color:#f1f3ff;padding:14px 18px;border:1px solid #5e727f;border-radius:10px;
display:flex;gap:9px;align-items:center;justify-content:center;flex-wrap:wrap;font:13px sans-serif;pointer-events:auto}
#range-bar header{width:100%;display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap}
#range-bar strong{letter-spacing:2px;color:#83f5db;font-size:12px}
#range-bar button,#range-bar select{background:#1e303e;border:1px solid #52616a;border-radius:4px;color:white;padding:8px;font:14px sans-serif;cursor:pointer;text-transform:none}
#range-bar button:hover{background:#33556b}
#range-bar #range-hit{background:#b74045}
#range-bar input{accent-color:#83f5db;width:116px}
#range-readout{font:12px monospace;color:#bfceda}
@media(max-width:630px){#range-bar{padding:9px;gap:5px;bottom:1%}#range-bar button,#range-bar select{padding:6px;font-size:12px}}
</style>
<section id="range-bar">
<header><strong>NEON QUIVER &nbsp; / &nbsp; INFECTED RANGE</strong><span id="range-readout">Starting renderer…</span></header>
<select id="range-type" aria-label="Infected type"></select><select id="range-light" aria-label="Light">
<option>Daylight</option><option>Flashlight</option><option>Neon</option><option>Rain</option><option>Dark</option></select>
<label>Distance <input id="range-zoom" type="range" min=".44" max="6" value=".74" step=".01"></label>
<button id="range-bite">Attack</button><button id="range-hit">Shoot</button>
<button id="range-freeze">Pause</button><button id="range-reset">New variant</button>
<span>Drag to rotate · Scroll to zoom</span></section>
<script>
window.NQ_BOOT={forceWebGL:new URLSearchParams(location.search).get('gpu')==='webgl'};
window.rangeAssets={};
for(const [name,bytes] of Object.entries("""+json.dumps(assets)+""")){
 const data=Uint8Array.from(atob(bytes),x=>x.charCodeAt(0));
 window.rangeAssets[name]=URL.createObjectURL(new Blob([data],{type:name.endsWith('.webp')?'image/webp':name.endsWith('.jpg')?'image/jpeg':'application/octet-stream'}));
}
</script>
<script type="module">
"""
html+=(js+Path('tools/infected-range.js').read_text(encoding='utf8')).replace('</script','<\\/script')
html+='\n</script></body></html>'
Path(sys.argv[1]).write_text(html,encoding='utf8')
