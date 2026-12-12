"""Serve the built game on loopback. Never publish the working directory."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ASSETS = {"models", "vendor", "textures", "ads", "sounds", "fonts"}
FILES = {"game.js", "index.html", "favicon-64.png", "manifest.webmanifest",
         "icon-192.png", "icon-512.png"}
TYPES = {".glb", ".js", ".json", ".jpg", ".jpeg", ".webp", ".png", ".ogg",
         ".mp3", ".woff", ".woff2", ".wasm"}

class Game(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".glb": "model/gltf-binary",
                      ".woff": "font/woff", ".ogg": "audio/ogg"}

    def translate_path(self, path):
        return str(self.target)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def send_head(self):
        port = self.server.server_port
        if self.headers.get("Host") not in {f"localhost:{port}", f"127.0.0.1:{port}"}:
            return self.send_error(403)
        try:
            raw = unquote(urlsplit(self.path).path).lstrip("/") or "index.html"
            parts = raw.split("/")
            if any(p.startswith(".") or not p or any(q in p for q in ("\\", ":", "\0")) for p in parts):
                return self.send_error(404)
            if raw not in FILES and (parts[0] not in ASSETS or Path(raw).suffix.lower() not in TYPES):
                return self.send_error(404)
            target = ROOT.joinpath(*parts).resolve(strict=True)
            if not target.is_file() or not target.is_relative_to(ROOT / parts[0]):
                return self.send_error(404)
        except (OSError, ValueError, RuntimeError):
            return self.send_error(404)
        self.target = target
        return super().send_head()

if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--port", type=int, default=59827)
    port = args.parse_args().port
    with ThreadingHTTPServer(("127.0.0.1", port), Game) as server:
        print(f"http://127.0.0.1:{server.server_port}/?look=neon", flush=True)
        server.serve_forever()
