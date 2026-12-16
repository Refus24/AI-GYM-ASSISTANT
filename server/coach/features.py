"""Feature engineering for the next-weight coach.

One function, ``features()``, turns the sessions of one exercise into the 21 numbers the
model reads. It is used by the training pipeline (``server/training/pipeline.py``) and by the live
backend (``server/api/inference.py``), so offline evaluation and live inference compute
exactly the same inputs.

A session is ``{"day": float, "weight": kg, "reps": [reps per set], "sets_total": int}``.
The last session in the list is the one that was just finished; only it and the sessions
before it are read, so nothing from the future leaks into a decision.
"""

import math
import re

# The numbers the model reads. The ORDER must not change: the saved model was trained with it.
# Group 1 = what happened in the session just finished
# Group 2 = that session compared with the lifter's own earlier sessions (the personal part)
NUMERIC = [
    "weight_kg",  # 1: weight used (kg)
    "reps_min",  # 1: fewest reps in any set (the weakest set)
    "reps_avg",  # 1: average reps per set
    "sets_top",  # 1: how many sets were logged
    "sets_total",  # 1: how many sets were planned
    "reps_vs_usual",  # 2: average reps minus the usual average (median of the last 8 sessions)
    "reps_vs_last",  # 2: average reps minus last session, only if the weight is the same
    "same_weight_as_last",  # 2: 1 if the weight did not change since last session
    "last_change_pct",  # 2: how much the weight changed since last session (as a fraction)
    "sessions_at_weight",  # 2: how many sessions in a row at this weight (max 10)
    "days_since_last",  # 2: days since the previous session (max 60)
    "e1rm_vs_best",  # 2: estimated strength now divided by the best ever (1.0 = equal)
    "e1rm_vs_recent",  # 2: estimated strength now divided by the last 3 sessions
    "weight_vs_best",  # 2: weight now divided by the heaviest weight used before
    "reps_drop",  # 1: reps in the first set minus reps in the last set (fatigue)
    "n_prev_sessions",  # 2: how much history there is (max 50)
    "compound",  # 1: 1 for big lifts (squat, bench, row...), 0 for small ones
    "prev_change_pct",  # 2: the weight change before the last one
    "hist_increase_rate",  # 2: share of the last 10 changes that were increases
    "hist_decrease_rate",  # 2: share of the last 10 changes that were decreases
    "sessions_since_increase",  # 2: sessions since the weight last went up (max 10)
]
CATEGORICAL = ["equipment"]  # text column, turned into 0/1 columns by the model pipeline
LABELS = ["decrease", "hold", "increase"]  # the three answers the model can give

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
    """Epley estimate of the one-rep max: the heaviest single rep you could probably lift.

    Example: 60 kg for 8 reps -> 60 * (1 + 8/30) = 76 kg. It lets us compare sessions that used
    different weights and reps on one scale.
    """
    return weight * (1 + reps / 30.0)


def _median(values):
    # The middle value. Used instead of the average so one odd session does not distort it.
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
    # Weights are floats, so 'equal' means 'closer than 0.25 kg' (smaller than any plate step).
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


# ===== TRAINING STEP 4: FEATURES (what the model is allowed to see) =====
# A model cannot read a workout log, only numbers. This turns one session plus the person's
# older sessions into the 21 numbers above + the equipment. Used in training AND in the app.
def features(history, exercise_name):
    """Feature dict for the last session of ``history`` (oldest first).

    Only that session and the ones before it are used, never the future, so the same
    function serves training (server/training/datasets/common.py) and the live app (server/api/inference.py).
    """
    current = history[-1]  # the session that was just finished
    previous = history[:-1]  # everything before it
    weight = float(current["weight"])
    reps = [float(r) for r in current["reps"]] or [0.0]  # [0.0] avoids dividing by zero
    reps_avg = sum(reps) / len(reps)

    # Step 1: facts about the current session only (no history needed)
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
    # Step 2: compare with earlier sessions. A first-ever session has none, so neutral defaults.
    if previous:
        result.update(_history_features(current, previous, weight, reps_avg))
    else:
        result.update(FIRST_SESSION_DEFAULTS)

    # Step 3: safety net. The model must never receive NaN or infinity.
    for key, value in list(result.items()):
        if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
            result[key] = 0.0
    return result


def _history_features(current, previous, weight, reps_avg):
    """Features that compare the current session with the lifter's earlier sessions."""
    last = previous[-1]  # the session right before the current one
    last_weight = float(last["weight"])
    last_reps = [float(r) for r in last["reps"]] or [0.0]
    last_reps_avg = sum(last_reps) / len(last_reps)
    # 'usual' = the typical reps of this lifter, from at most the last 8 sessions
    usual_reps = _median([_avg_reps(s) for s in previous[-8:]])
    same_as_last = _same_weight(last_weight, weight)

    # how many sessions in a row (including this one) were done at this weight: walk backwards
    # through history and stop at the first session with a different weight
    sessions_at_weight = 1
    for session in reversed(previous):
        if not _same_weight(float(session["weight"]), weight):
            break
        sessions_at_weight += 1

    # Strength comparisons use the estimated one-rep max, so 60 kg x 8 and 65 kg x 5 are comparable
    best_e1rm = max(_session_e1rm(s) for s in previous)
    recent_e1rm = [_session_e1rm(s) for s in previous[-3:]]
    recent_avg = sum(recent_e1rm) / len(recent_e1rm)
    now_e1rm = e1rm(weight, reps_avg)
    best_weight = max(float(s["weight"]) for s in previous)

    # The lifter's own habits on this exercise, read from PAST weight changes only.
    # `weights` is the whole weight line; each neighbouring pair gives one past decision.
    weights = [float(s["weight"]) for s in previous] + [weight]
    changes = [label(a, b) for a, b in zip(weights[:-1], weights[1:], strict=True)]
    last_ten = changes[-10:]
    sessions_since_increase = 0  # count backwards until the last increase
    for change in reversed(changes):
        if change == "increase":
            break
        sessions_since_increase += 1

    if len(previous) >= 2:
        before_last = float(previous[-2]["weight"])
        prev_change_pct = (last_weight - before_last) / max(1.0, before_last)
    else:
        prev_change_pct = 0.0

    # Ratios use max(..., 1.0) or an `if > 0` check so a zero never causes a division error.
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


# ===== TRAINING STEP 3: THE LABEL (the right answer the model learns from) =====
# Nobody typed the labels by hand. The log itself shows what the person did next time:
# more weight = increase, same = hold, less = decrease.
def label(cur_weight, next_weight):
    """What the lifter actually did next session (the target the model learns).

    A change smaller than the tolerance (0.5 kg or 1%, whichever is bigger) counts as 'hold',
    so rounding or plate differences are not mistaken for a real decision.
    """
    change = next_weight - cur_weight
    tolerance = max(0.5, 0.01 * cur_weight)
    if change > tolerance:
        return "increase"
    if change < -tolerance:
        return "decrease"
    return "hold"
