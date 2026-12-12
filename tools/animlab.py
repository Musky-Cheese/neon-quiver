"""Start the Neon Quiver motion lab on loopback. Close with Ctrl+C."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import webbrowser

ROOT = Path(__file__).resolve().parents[1]


class LabFiles(SimpleHTTPRequestHandler):
    def do_GET(self):
        file = Path(self.translate_path(self.path)).resolve()
        if not file.is_relative_to(ROOT) or file.is_dir():
            return self.send_error(404)
        rel = file.relative_to(ROOT).as_posix()
        if rel not in {"index.html", "game.js", "src/animlab.js", "favicon-64.png",
                       "manifest.webmanifest", "icon-192.png", "icon-512.png"} and not rel.startswith(
                ("vendor/", "models/", "textures/", "fonts/", "ads/", "sounds/")):
            return self.send_error(404)
        super().do_GET()

    def do_HEAD(self):
        self.send_error(405)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--port", type=int, default=0)
    args = parser.parse_args()
    handler = partial(LabFiles, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        url = f"http://127.0.0.1:{server.server_port}/index.html?animlab=1"
        print(url, flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
