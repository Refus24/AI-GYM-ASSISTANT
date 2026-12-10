"""Request validation: turns raw JSON / query strings into typed values or a 400 error."""

import json
from dataclasses import dataclass, field


class ValidationError(ValueError):
    """Bad client input. The HTTP layer answers 400 with the message."""


def parse_json(raw: bytes) -> dict:
    try:
        body = json.loads(raw or b"{}")
    except (ValueError, UnicodeDecodeError) as e:
        raise ValidationError(f"body is not valid JSON ({e})") from e
    if not isinstance(body, dict):
        raise ValidationError("body must be a JSON object")
    return body


def _number(value, name, cast=float):
    try:
        return cast(value)
    except (TypeError, ValueError) as e:
        raise ValidationError(f"{name} must be a number, got {value!r}") from e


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
    reps = [_number(r, "reps", int) for r in reps_raw]
    history = body.get("history")
    return RecommendRequest(
        exercise=str(body.get("exercise", "")),
        weight_kg=_number(body.get("weight_kg") or 0, "weight_kg"),
        reps=reps,
        rep_min=_number(body.get("rep_min") or 8, "rep_min", int),
        rep_max=_number(body.get("rep_max") or 12, "rep_max", int),
        sets_planned=_number(body.get("sets_planned") or len(reps) or 1, "sets_planned", int),
        step=_number(body["step"], "step") if body.get("step") else None,
        day=_number(body["day"], "day") if body.get("day") is not None else None,
        history=history if isinstance(history, list) else [],
    )


def clean_history(raw, limit=40):
    """History rows for one exercise, oldest first. Broken rows are skipped, never fatal."""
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
        except (TypeError, ValueError, AttributeError):
            continue
    rows.sort(key=lambda x: x["day"])
    return rows


def parse_register(body: dict):
    email = str(body.get("email", "")).strip().lower()
    password = str(body.get("password", ""))
    if "@" not in email or len(email) < 5:
        raise ValidationError("Enter a valid email.")
    if len(password) < 6:
        raise ValidationError("Password needs at least 6 characters.")
    return email, password, str(body.get("name", ""))[:40]


def parse_login(body: dict):
    return str(body.get("email", "")).strip().lower(), str(body.get("password", ""))


def parse_food_query(query: dict):
    term = (query.get("q", [""])[0]).lower()
    limit = _number(query.get("limit", ["40"])[0], "limit", int)
    return term, limit
