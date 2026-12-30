"""Request validation: turns raw JSON / query strings into typed values or a 400 error."""

import json
import math
import re
from dataclasses import dataclass, field

from server.api.settings import MAX_PASSWORD, MIN_PASSWORD

MAX_KG = 1000
MAX_SETS = 30
EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


class ValidationError(ValueError):
    """Bad client input. The HTTP layer answers 400 with the message."""


def parse_json(raw: bytes) -> dict:
    try:
        body = json.loads(raw or b"{}")
    except (ValueError, UnicodeDecodeError, RecursionError) as e:
        raise ValidationError(f"body is not valid JSON ({e})") from e
    if not isinstance(body, dict):
        raise ValidationError("body must be a JSON object")
    return body


def _number(value, name, cast=float):
    # Turn any input into a number or raise a clear 400 error. Rejects NaN and infinity too.
    try:
        number = cast(value)
        if not math.isfinite(number):
            raise ValueError("not finite")
    except (TypeError, ValueError, OverflowError) as e:
        raise ValidationError(f"{name} must be a number, got {value!r:.40}") from e
    return number


@dataclass
class RecommendRequest:
    exercise: str
    weight_kg: float
    reps: list
    rep_min: int
    rep_max: int
    sets_planned: int
    step: float | None = None
    day: float | None = None
    history: list = field(default_factory=list)


def parse_recommend(body: dict) -> RecommendRequest:
    reps_raw = body.get("reps", [])
    if not isinstance(reps_raw, list):
        raise ValidationError("reps must be a list of numbers")
    if len(reps_raw) > MAX_SETS:
        raise ValidationError("too many sets")
    reps = [_number(r, "reps", int) for r in reps_raw]
    # Defaults (8-12 reps) are used when the app leaves a field out; sizes are capped so nobody
    # can send a huge request to slow the server down.
    weight = _number(body.get("weight_kg") or 0, "weight_kg")
    if abs(weight) > MAX_KG:
        raise ValidationError("weight_kg is out of range")
    history = body.get("history")
    return RecommendRequest(
        exercise=str(body.get("exercise", ""))[:80],
        weight_kg=weight,
        reps=reps,
        rep_min=_number(body.get("rep_min") or 8, "rep_min", int),
        rep_max=_number(body.get("rep_max") or 12, "rep_max", int),
        sets_planned=_number(body.get("sets_planned") or len(reps) or 1, "sets_planned", int),
        step=_number(body["step"], "step") if body.get("step") else None,
        day=_number(body["day"], "day") if body.get("day") is not None else None,
        history=history if isinstance(history, list) else [],
    )


def clean_history(raw, limit=40):
    """History rows for one exercise, oldest first. Broken rows are skipped, never fatal.

    The app sends the lifter's past sessions; we trust nothing: every value is re-checked.
    """
    rows = []
    for item in (raw or [])[-limit:]:
        try:
            weight = float(item.get("weight"))
            reps = [int(r) for r in item.get("reps", []) if 0 < int(r) <= 50]
            if weight <= 0 or not reps:
                continue
            rows.append(
                {
                    "day": float(item.get("day", len(rows) * 3)),
                    "weight": weight,
                    "reps": reps,
                    "sets_total": int(item.get("sets_total") or len(reps)),
                }
            )
        except (TypeError, ValueError, AttributeError, OverflowError):
            continue
    rows.sort(key=lambda x: x["day"])
    return rows


def parse_register(body: dict):
    email = str(body.get("email", "")).strip().lower()
    password = str(body.get("password", ""))
    if len(email) > 254 or not EMAIL.fullmatch(email):
        raise ValidationError("Enter a valid email.")
    if len(password) < MIN_PASSWORD:
        raise ValidationError(f"Password needs at least {MIN_PASSWORD} characters.")
    if len(password) > MAX_PASSWORD:
        raise ValidationError(f"Password can have at most {MAX_PASSWORD} characters.")
    return email, password, str(body.get("name", ""))[:40]


def parse_login(body: dict):
    email = str(body.get("email", "")).strip().lower()
    password = str(body.get("password", ""))
    if len(email) > 254 or len(password) > MAX_PASSWORD:
        raise ValidationError("Email or password is too long.")
    return email, password


def parse_consent(body: dict):
    """Both boxes must really be ticked: health data (GDPR article 9) and the age (article 8)."""
    if body.get("health_data") is not True or body.get("age_16") is not True:
        raise ValidationError("Both boxes must be ticked.")


def parse_food_query(q: str, limit: str):
    count = _number(limit, "limit", int)
    return q.lower()[:80], max(0, min(count, 200))
