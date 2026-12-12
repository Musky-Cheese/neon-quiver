"""Optional offline asset build input. Download the attributed takes, never at game startup."""
from pathlib import Path
from urllib.request import urlopen
import hashlib
import json
import sys

dest=Path(sys.argv[1])
dest.mkdir(parents=True,exist_ok=True)
for item in json.loads(Path(__file__).with_name("captures.json").read_text()).values():
    target=dest/item["file"]
    if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest()==item["sha256"]:
        continue
    with urlopen(item["source"],timeout=90) as source:
        data=source.read()
    if hashlib.sha256(data).hexdigest()!=item["sha256"]:
        raise ValueError("Unexpected download for "+item["file"])
    target.write_bytes(data)
    print(target)

