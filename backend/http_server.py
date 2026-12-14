"""The web server: reads the HTTP request, picks the route, writes the reply."""

import json
import mimetypes
import sys
import time
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

from backend import settings
from backend.routes import ROUTES, HttpError
from backend.validation import ValidationError, parse_json
from gymcoach.config import WEB_DIR

CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
}
QUIET_PATHS = ("/api/health", "/api/state")  # polled by the app; kept out of the log


class Request:
    """What a route handler needs from the raw HTTP request."""

    def __init__(self, handler):
        url = urlparse(handler.path)
        self.path = url.path
        self.query = parse_qs(url.query)
        auth = handler.headers.get("Authorization", "")
        self.token = auth[7:] if auth.startswith("Bearer ") else None
        self._handler = handler

    def json(self):
        size = int(self._handler.headers.get("Content-Length") or 0)
        if size > settings.MAX_BODY_BYTES:
            raise ValidationError("body too large")
        return parse_json(self._handler.rfile.read(size))


class Handler(BaseHTTPRequestHandler):
    server_version = "GymAI/2.0"

    def log_message(self, fmt, *args):
        line = fmt % args
        if not any(p in line for p in QUIET_PATHS):
            sys.stderr.write(f"{time.strftime('%H:%M:%S')}  {line}\n")

    def _send(self, status, payload):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        for k, v in CORS.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _static(self, path):
        """Serve the app's web build (single-page app: unknown paths get index.html)."""
        root = WEB_DIR.resolve()
        file = (root / path.lstrip("/")).resolve()
        if root not in file.parents or not file.is_file():
            file = root / "index.html"
        data = file.read_bytes()
        self.send_response(200)
        self.send_header(
            "Content-Type", mimetypes.guess_type(file.name)[0] or "application/octet-stream"
        )
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _dispatch(self, method):
        req = Request(self)
        if (
            method == "GET"
            and not req.path.startswith("/api/")
            and (WEB_DIR / "index.html").exists()
        ):
            return self._static(req.path)
        route = ROUTES.get((method, req.path))
        if route is None:
            return self._send(404, {"error": "not found"})
        try:
            return self._send(*route(req))
        except HttpError as e:
            return self._send(e.status, {"error": str(e)})
        except ValidationError as e:
            return self._send(400, {"error": "Invalid input: " + str(e)})
        except Exception as e:  # unexpected: report it instead of dropping the connection
            return self._send(500, {"error": str(e)})

    def do_GET(self):
        self._dispatch("GET")

    def do_POST(self):
        self._dispatch("POST")

    def do_PUT(self):
        self._dispatch("PUT")

    def do_OPTIONS(self):
        self.send_response(204)
        for k, v in CORS.items():
            self.send_header(k, v)
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()
