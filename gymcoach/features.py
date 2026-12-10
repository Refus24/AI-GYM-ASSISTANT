"""Feature engineering for the next-weight coach.

One function, ``features()``, turns the sessions of one exercise into the 21 numbers the
model reads. It is used by the training pipeline (``ml/pipeline.py``) and by the live
backend (``backend/inference.py``), so offline evaluation and live inference compute
exactly the same inputs.

A session is ``{"day": float, "weight": kg, "reps": [reps per set], "sets_total": int}``.
The last session in the list is the one that was just finished; only it and the sessions
before it are read, so nothing from the future leaks into a decision.
"""

import math
import re

NUMERIC = [
    "weight_kg",
    "reps_min",
    "reps_avg",
    "sets_top",
    "sets_total",
    "reps_vs_usual",
    "reps_vs_last",
    "same_weight_as_last",
    "last_change_pct",
    "sessions_at_weight",
    "days_since_last",
    "e1rm_vs_best",
    "e1rm_vs_recent",
    "weight_vs_best",
    "reps_drop",
    "n_prev_sessions",
    "compound",
    "prev_change_pct",
    "hist_increase_rate",
    "hist_decrease_rate",
    "sessions_since_increase",
]
CATEGORICAL = ["equipment"]
LABELS = ["decrease", "hold", "increase"]

_COMPOUND = re.compile(
    r"squat|deadlift|bench|press|row|pull ?up|chin|dip|lunge|clean|snatch|jerk|thrust|pulldown|leg press|rdl|good morning"
)


BODYWEIGHT_WORDS = ("pull up", "chin up", "dip", "push up", "weighted")
BARBELL_LIFTS = ("squat", "deadlift", "bench press", "overhead press", "snatch", "clean", "jerk")


def equipment_of(name):
    """Guess the equipment from the exercise name (barbell, dumbbell, machine, ...)."""
    lower = (name or "").lower()
    for keyword, equipment in (
        ("smith", "machine"),
        ("barbell", "barbell"),
        ("dumbbell", "dumbbell"),
        ("cable", "cable"),
        ("machine", "machine"),
        ("band", "other"),
        ("kettlebell", "dumbbell"),
        ("ez bar", "barbell"),
    ):
        if keyword in lower:
            return equipment
    if any(word in lower for word in BODYWEIGHT_WORDS):
        return "bodyweight"
    if any(word in lower for word in BARBELL_LIFTS):
        return "barbell"
    return "other"


def is_compound(name):
    return 1 if _COMPOUND.search((name or "").lower()) else 0


def e1rm(weight, reps):
    """Epley estimate of the one-rep max."""
    return weight * (1 + reps / 30.0)


def _median(values):
    ordered = sorted(values)
    count = len(ordered)
    if not count:
        return None
    middle = count // 2
    if count % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2


def _avg_reps(session):
    return sum(session["reps"]) / max(1, len(session["reps"]))


def _session_e1rm(session):
    return e1rm(float(session["weight"]), _avg_reps(session))


def _same_weight(a, b):
    return abs(a - b) < 0.25


# Values used when there is no earlier session of the exercise.
FIRST_SESSION_DEFAULTS = dict(
    reps_vs_usual=0.0,
    same_weight_as_last=0,
    reps_vs_last=0.0,
    last_change_pct=0.0,
    days_since_last=7.0,
    sessions_at_weight=1,
    e1rm_vs_best=1.0,
    e1rm_vs_recent=1.0,
    weight_vs_best=1.0,
    prev_change_pct=0.0,
    hist_increase_rate=0.34,
    hist_decrease_rate=0.21,
    sessions_since_increase=0,
)


def features(history, exercise_name):
    """Feature dict for the last session of ``history`` (oldest first).

    Only that session and the ones before it are used, never the future, so the same
    function serves training (ml/datasets/common.py) and the live app (backend/inference.py).
    """
    current = history[-1]
    previous = history[:-1]
    weight = float(current["weight"])
    reps = [float(r) for r in current["reps"]] or [0.0]
    reps_avg = sum(reps) / len(reps)

    result = {
        "weight_kg": weight,
        "reps_min": min(reps),
        "reps_avg": reps_avg,
        "sets_top": len(current["reps"]),
        "sets_total": float(current.get("sets_total") or len(current["reps"])),
        "reps_drop": reps[0] - reps[-1],
        "n_prev_sessions": min(len(previous), 50),
        "compound": is_compound(exercise_name),
        "equipment": equipment_of(exercise_name),
    }
    if previous:
        result.update(_history_features(current, previous, weight, reps_avg))
    else:
        result.update(FIRST_SESSION_DEFAULTS)

    for key, value in list(result.items()):
        if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
            result[key] = 0.0
    return result


def _history_features(current, previous, weight, reps_avg):
    """Features that compare the current session with the lifter's earlier sessions."""
    last = previous[-1]
    last_weight = float(last["weight"])
    last_reps = [float(r) for r in last["reps"]] or [0.0]
    last_reps_avg = sum(last_reps) / len(last_reps)
    usual_reps = _median([_avg_reps(s) for s in previous[-8:]])
    same_as_last = _same_weight(last_weight, weight)

    # how many sessions in a row (including this one) were done at this weight
    sessions_at_weight = 1
    for session in reversed(previous):
        if not _same_weight(float(session["weight"]), weight):
            break
        sessions_at_weight += 1

    best_e1rm = max(_session_e1rm(s) for s in previous)
    recent_e1rm = [_session_e1rm(s) for s in previous[-3:]]
    recent_avg = sum(recent_e1rm) / len(recent_e1rm)
    now_e1rm = e1rm(weight, reps_avg)
    best_weight = max(float(s["weight"]) for s in previous)

    # the lifter's own habits on this exercise, read from past weight changes only
    weights = [float(s["weight"]) for s in previous] + [weight]
    changes = [label(a, b) for a, b in zip(weights[:-1], weights[1:], strict=True)]
    last_ten = changes[-10:]
    sessions_since_increase = 0
    for change in reversed(changes):
        if change == "increase":
            break
        sessions_since_increase += 1

    if len(previous) >= 2:
        before_last = float(previous[-2]["weight"])
        prev_change_pct = (last_weight - before_last) / max(1.0, before_last)
    else:
        prev_change_pct = 0.0

    return {
        "reps_vs_usual": reps_avg - usual_reps,
        "same_weight_as_last": 1 if same_as_last else 0,
        "reps_vs_last": (reps_avg - last_reps_avg) if same_as_last else 0.0,
        "last_change_pct": (weight - last_weight) / max(1.0, last_weight),
        "days_since_last": min(60.0, max(0.0, float(current["day"]) - float(last["day"]))),
        "sessions_at_weight": min(sessions_at_weight, 10),
        "e1rm_vs_best": now_e1rm / best_e1rm if best_e1rm > 0 else 1.0,
        "e1rm_vs_recent": now_e1rm / recent_avg if recent_e1rm and sum(recent_e1rm) > 0 else 1.0,
        "weight_vs_best": weight / best_weight if best_weight > 0 else 1.0,
        "hist_increase_rate": last_ten.count("increase") / len(last_ten),
        "hist_decrease_rate": last_ten.count("decrease") / len(last_ten),
        "prev_change_pct": prev_change_pct,
        "sessions_since_increase": min(sessions_since_increase, 10),
    }


def label(cur_weight, next_weight):
    """What the lifter actually did next session (the target the model learns)."""
    change = next_weight - cur_weight
    tolerance = max(0.5, 0.01 * cur_weight)
    if change > tolerance:
        return "increase"
    if change < -tolerance:
        return "decrease"
    return "hold"
