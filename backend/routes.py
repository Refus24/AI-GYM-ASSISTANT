"""What each address does: validate the input, call the service, return (status, payload).

The web server that calls these is in backend/http_server.py.
"""

from backend import db, inference, llm, settings
from backend.console import print_decision
from backend.validation import (
    parse_food_query,
    parse_login,
    parse_recommend,
    parse_register,
)
from gymcoach import catalogue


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
