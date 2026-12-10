"""HTTP layer: maps each route to validation -> service -> JSON response."""

import json
import mimetypes
import sys
import time
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

from backend import db, inference, llm, settings
from backend.console import print_decision
from backend.validation import (
    ValidationError,
    parse_food_query,
    parse_json,
    parse_login,
    parse_recommend,
    parse_register,
)
from gymcoach import catalogue
from gymcoach.config import WEB_DIR

CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
}
QUIET_PATHS = ("/api/health", "/api/state")  # polled by the app; kept out of the log


class HttpError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


# ---------- route handlers: each returns (status, payload) ----------


def health(_req):
    return 200, {
        "ok": True,
        "model": inference.MODEL_INFO,
        "groq": bool(settings.GROQ_API_KEY),
        "foods": len(catalogue.foods()),
        "exercises": len(catalogue.exercises()),
    }


def search_foods(req):
    term, limit = parse_food_query(req.query)
    hits = [
        f for f in catalogue.foods() if term in f["food"].lower() or term in f["category"].lower()
    ]
    return 200, hits[:limit]


def list_exercises(_req):
    return 200, catalogue.exercises()


def _require_user(req):
    user = db.user_for_token(req.token)
    if not user:
        raise HttpError(401, "login required")
    return user


def get_state(req):
    user = _require_user(req)
    state, updated = db.load_state(user["id"])
    return 200, {
        "state": state,
        "updated": updated,
        "user": {"email": user["email"], "name": user["name"]},
    }


def put_state(req):
    user = _require_user(req)
    db.save_state(user["id"], req.json())
    return 200, {"ok": True}


def register(req):
    email, password, name = parse_register(req.json())
    try:
        token = db.register(email, password, name)
    except db.EmailTakenError:
        raise HttpError(409, "This email already has an account. Log in instead.") from None
    return 200, {"token": token, "name": name, "email": email}


def login(req):
    email, password = parse_login(req.json())
    result = db.login(email, password)
    if result is None:
        raise HttpError(401, "Wrong email or password.")
    token, user = result
    return 200, {"token": token, "name": user["name"], "email": email}


def recommend(req):
    rec = parse_recommend(req.json())
    out = inference.recommend(rec)
    out["llm"] = llm.explain(
        rec.exercise, rec.weight_kg, rec.reps, out["action"], out["suggested_weight"], out["reason"]
    )
    print_decision(rec, out)
    return 200, out


ROUTES = {
    ("GET", "/"): health,
    ("GET", "/api/health"): health,
    ("GET", "/api/foods"): search_foods,
    ("GET", "/api/exercises"): list_exercises,
    ("GET", "/api/state"): get_state,
    ("PUT", "/api/state"): put_state,
    ("POST", "/api/register"): register,
    ("POST", "/api/login"): login,
    ("POST", "/api/recommend"): recommend,
}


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
