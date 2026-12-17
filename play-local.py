"""Serve this extracted copy of Neon Quiver until the player presses Ctrl+C."""
import functools
import http.server
import pathlib
import webbrowser


class GameHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
        ".webp": "image/webp",
        ".glb": "model/gltf-binary",
    }

    def log_message(self, *args):
        pass

    def list_directory(self, path):
        self.send_error(404)


if __name__ == "__main__":
    root = pathlib.Path(__file__).resolve().parent
    serve = functools.partial(GameHandler, directory=str(root))
    try:
        # A stable origin keeps saved settings and scores between sessions.
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 8000), serve)
    except OSError:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), serve)
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print("Neon Quiver  " + url, flush=True)
        print("Keep this window open while playing. Press Ctrl+C to stop.")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
