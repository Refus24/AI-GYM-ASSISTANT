"""Shared fixtures: a real backend on a free port with a throw-away database."""

import json
import os
import socket
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest
import uvicorn

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
# must be set before the backend modules are imported
os.environ["GYM_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")
for name in (
    "GROQ_API_KEY",
    "CLERK_PUBLISHABLE_KEY",
    "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY",
    "OWNER_EMAILS",
    "ANDROID_APP_URL",
    "CONTACT_EMAIL",
    "CONTROLLER_NAME",
    "SERVER_LOCATION",
):
    os.environ[name] = ""  # tests must not depend on the keys of this PC

from server.api import app as web_app  # noqa: E402
from server.api.security import limiter  # noqa: E402


class Client:
    def __init__(self, base):
        self.base = base

    def request(self, method, path, body=None, token=None, raw=None):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        req = urllib.request.Request(
            self.base + path, data=data, method=method, headers={"Content-Type": "application/json"}
        )
        if token:
            req.add_header("Authorization", "Bearer " + token)
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")

    def get(self, path, **kw):
        return self.request("GET", path, **kw)

    def post(self, path, body=None, **kw):
        return self.request("POST", path, body, **kw)

    def put(self, path, body=None, **kw):
        return self.request("PUT", path, body, **kw)

    def agree(self, token):
        """Tick both boxes of the consent screen."""
        assert (
            self.post("/api/consent", {"health_data": True, "age_16": True}, token=token)[0] == 200
        )


@pytest.fixture(scope="session")
def client(tmp_path_factory):
    # tests must not depend on whether the app's web build exists on this machine
    web_app.WEB_DIR = tmp_path_factory.mktemp("no-web-build")
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    config = uvicorn.Config(web_app.app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(0.02)
    yield Client(f"http://127.0.0.1:{port}")
    server.should_exit = True
    thread.join(timeout=5)


@pytest.fixture(autouse=True)
def fresh_rate_limits():
    """Every test starts with nobody blocked."""
    limiter.reset()


def session(day, weight, reps, sets_total=None):
    return {"day": day, "weight": weight, "reps": reps, "sets_total": sets_total or len(reps)}


@pytest.fixture
def bench():
    """A finished bench press exercise, as the app sends it."""

    def make(**kw):
        body = {
            "exercise": "Barbell Bench Press",
            "weight_kg": 60,
            "reps": [8, 8, 8],
            "rep_min": 6,
            "rep_max": 8,
            "sets_planned": 3,
        }
        body.update(kw)
        return body

    return make


STUCK = [session(d, 60, [8, 8, 8]) for d in (9, 12, 16, 19, 23, 26)]
CLIMB = [session(23, 57.5, [8, 8, 8]), session(26, 60, [6, 6, 6])]
