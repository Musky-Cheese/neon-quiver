"""Serve the local VFX lab. Pass --compare PATH for a second built checkout."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit

from review import ASSETS, FILES, ROOT, TYPES, Game


class Lab(Game):
    """Only expose the lab page, built game and its static assets."""

    def send_head(self):
        port = self.server.server_port
        if self.headers.get("Host") not in {f"localhost:{port}", f"127.0.0.1:{port}"}:
            return self.send_error(403)
        try:
            raw = unquote(urlsplit(self.path).path)
            if raw == "/":
                page = Path(__file__).with_suffix(".html").read_bytes()
                page = page.replace(b"__COMPARE__", b"true" if "reference" in self.server.roots else b"false")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(page)))
                self.end_headers()
                return BytesIO(page)
            source, rel = raw[1:].split("/", 1)
            root = self.server.roots[source]
            parts = rel.split("/")
            if any(p.startswith(".") or not p or any(c in p for c in ("\\", ":", "\0")) for p in parts):
                return self.send_error(404)
            if rel not in FILES and (parts[0] not in ASSETS or Path(rel).suffix.lower() not in TYPES):
                return self.send_error(404)
            target = root.joinpath(*parts).resolve(strict=True)
            if not target.is_file() or not target.is_relative_to(root / parts[0]):
                return self.send_error(404)
        except (OSError, KeyError, ValueError, RuntimeError):
            return self.send_error(404)
        self.target = target
        # Game.translate_path uses the resolved target above.
        return SimpleHTTPRequestHandler.send_head(self)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--compare", type=Path, help="Built production checkout including its game assets")
    args = parser.parse_args()
    roots = {"current": ROOT}
    if args.compare:
        roots["reference"] = args.compare.resolve()
    for base in roots.values():
        if not all((base / name).is_file() for name in ("index.html", "game.js")):
            parser.error(f"Build the game in {base} before opening the lab")
    with ThreadingHTTPServer(("127.0.0.1", args.port), Lab) as server:
        server.roots = roots
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
