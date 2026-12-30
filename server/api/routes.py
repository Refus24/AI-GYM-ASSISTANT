"""What each address does: check the limits and the input, call the service, return the reply.

The web application that calls these is in app.py.
"""

from server.api import clerk, db, inference, llm, settings
from server.api.console import print_decision
from server.api.security import limiter
from server.api.validation import (
    parse_consent,
    parse_food_query,
    parse_login,
    parse_recommend,
    parse_register,
)
from server.coach import catalogue

TOO_MANY = "Too many tries. Wait a few minutes and try again."


class HttpError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def _limit(key, limit, window):
    if not limiter.allow(key, limit, window):
        raise HttpError(429, TOO_MANY)


def _require_user(token):
    user = db.user_for_token(token)
    if not user:
        raise HttpError(401, "login required")
    return user


def system_info():
    return {
        "model": inference.MODEL_INFO,
        "groq": bool(settings.GROQ_API_KEY),
        "foods": len(catalogue.foods()),
        "exercises": len(catalogue.exercises()),
    }


def health():
    """Is the server up? The details are for development; online, strangers only see "ok"."""
    return {"ok": True} if settings.PRODUCTION else {"ok": True, **system_info()}


def owner_summary(token):
    _require_user(token)
    if not db.is_owner(token):
        raise HttpError(403, "This page is for the owner.")
    return {**db.totals(), **system_info()}


def search_foods(q, limit):
    term, count = parse_food_query(q, limit)
    hits = [
        f for f in catalogue.foods() if term in f["food"].lower() or term in f["category"].lower()
    ]
    return hits[:count]


def list_exercises():
    return catalogue.exercises()


def get_state(token):
    user = _require_user(token)
    state, updated = db.load_state(user["id"])
    return {
        "state": state,
        "updated": updated,
        "owner": db.is_owner(token),
        "consent": db.consent_of(user["id"]),
    }


def put_state(token, data):
    user = _require_user(token)
    if not db.save_state(user["id"], data):
        raise HttpError(403, "Please agree to saving your health data first.")
    return {"ok": True}


def give_consent(token, data):
    user = _require_user(token)
    parse_consent(data)
    db.give_consent(user["id"])
    return {"ok": True}


def withdraw_consent(token):
    user = _require_user(token)
    db.withdraw_consent(user["id"])
    return {"ok": True}


def export(token):
    """Everything the server keeps about this user (GDPR articles 15 and 20)."""
    user = _require_user(token)
    state, updated = db.load_state(user["id"])
    return {
        "account": {"login": user["email"], "name": user["name"], "created": user["created"]},
        "agreed_to_saving_health_data": db.consent_of(user["id"]),
        "last_saved": updated,
        "data": state,
    }


def _own_login_only():
    """With Clerk on, Clerk is the only way in: the project's own login would be a second door."""
    if clerk.ENABLED:
        raise HttpError(403, "Please update the app and log in there.")


def register(data, ip):
    _own_login_only()
    # Rate limits: at most 10 sign-ups per address per hour, and 300 in total per hour.
    _limit(("register", ip), 10, 3600)
    _limit("register-total", 300, 3600)  # holds even if addresses are faked
    email, password, name = parse_register(data)
    try:
        token = db.register(email, password, name)
    except db.EmailTakenError:
        raise HttpError(409, "This email already has an account. Log in instead.") from None
    return {"token": token, "name": name, "email": email}


def login(data, ip):
    _own_login_only()
    email, password = parse_login(data)
    # Three limits stop password guessing: per address, per address+email, and per email.
    _limit(("login-ip", ip), 30, 300)
    _limit(("login", ip, email), 10, 300)
    _limit(("login-email", email), 30, 3600)
    result = db.login(email, password)
    if result is None:
        raise HttpError(401, "Wrong email or password.")
    token, user = result
    return {"token": token, "name": user["name"], "email": email}


def logout(token):
    _require_user(token)
    db.logout(token)
    return {"ok": True}


def delete_account(token, data, ip):
    user = _require_user(token)
    _limit(("delete", ip), 5, 300)
    _, password = parse_login(data)
    if not db.delete_user(user, password):
        raise HttpError(403, "Wrong password.")
    return {"ok": True}


def recommend(data, token, ip):
    _limit(("recommend", ip), 120, 60)
    rec = parse_recommend(data)  # checks sizes and types, raises a 400 error if bad
    out = inference.recommend(rec)  # the rule + the AI coach + the safety rules
    # the optional outside service costs money per call: signed-in users and known exercises only
    use_llm = (
        settings.GROQ_API_KEY
        and rec.exercise in catalogue.exercise_by_name()
        and db.user_for_token(token)
    )
    # The outside service only REWORDS the sentence. It cannot change the decision or the weight.
    out["llm"] = None
    if use_llm:
        out["llm"] = llm.explain(
            rec.exercise,
            rec.weight_kg,
            rec.reps,
            out["action"],
            out["suggested_weight"],
            out["reason"],
        )
    if not settings.PRODUCTION:  # training data does not belong in production logs
        print_decision(rec, out)
    return out
