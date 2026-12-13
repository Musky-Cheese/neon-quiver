"""Build a startup-only control using an extracted production checkout as input."""
import subprocess
import sys
from pathlib import Path
from shutil import copyfile, copytree

base, out = (Path(f).resolve() for f in sys.argv[1:])
source = Path(__file__).resolve().parents[1]
if out.exists() or not (base / "build.py").is_file():
    raise ValueError("Supply an extracted Aurora build and a new output path")
copytree(base, out, ignore=lambda *_: {".git"})
copyfile(source / "src/startup.js", out / "src/startup.js")


def splice(filename, spans):
    old = (base / filename).read_text(encoding="utf8")
    new = (source / filename).read_text(encoding="utf8")
    for start, end in spans:
        def part(s):
            i = s.index(start)
            return s[i:s.index(end, i + len(start))]
        old = old.replace(part(old), part(new), 1)
    (out / filename).write_bytes(old.encode())


build = (base / "build.py").read_text(encoding="utf8")
(out / "build.py").write_bytes(build.replace("'engine.js',", "'engine.js', 'startup.js',").encode())
splice("src/game.js", [("function bootStep(", "/* ---------------- capture / debug API")])
splice("src/r3.js", [("function renderReflection(", "/* ---------------- post: passes"),
                         ("function applyQuality3(", "function warmShadows("),
                         ("function warmShaders()", "function warmMeshyZombies()")])
# The larger viewmodel reservation belongs to the art revision. Keep
# production capacities when comparing the startup-only shader keys.
r3 = out / "src/r3.js"
text = r3.read_text(encoding="utf8")
i = text.index("  // Reserve for the most detailed")
j = text.index("  const showBow", i)
text = text[:i] + text[j:]
for call, phase in [('renderGPU(T, W, H, time);','cube'), ('GPOST.pipe.render();','mirror')]:
    assert text.count(call) == 1
    text = text.replace(call, f"if (R3.prime !== '{phase}') {call}")
r3.write_bytes(text.encode())
subprocess.run([sys.executable, "build.py"], cwd=out, check=True)
