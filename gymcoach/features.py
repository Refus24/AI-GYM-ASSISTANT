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


def equipment_of(name):
    n = (name or "").lower()
    for key, word in (
        ("smith", "machine"),
        ("barbell", "barbell"),
        ("dumbbell", "dumbbell"),
        ("cable", "cable"),
        ("machine", "machine"),
        ("band", "other"),
        ("kettlebell", "dumbbell"),
        ("ez bar", "barbell"),
    ):
        if key in n:
            return word
    if any(k in n for k in ("pull up", "chin up", "dip", "push up", "weighted")):
        return "bodyweight"
    if any(k in n for k in ("squat", "deadlift", "bench press", "overhead press", "snatch", "clean", "jerk")):
        return "barbell"
    return "other"


def is_compound(name):
    return 1 if _COMPOUND.search((name or "").lower()) else 0


def e1rm(weight, reps):
    """Epley estimate of the one-rep max."""
    return weight * (1 + reps / 30.0)


def _median(xs):
    s = sorted(xs)
    n = len(s)
    return (s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2) if n else None


def features(history, exercise_name):
    """history: list of sessions (oldest first); the last one is the session just finished."""
    cur = history[-1]
    prev = history[:-1]
    w = float(cur["weight"])
    reps = [float(r) for r in cur["reps"]] or [0.0]
    r_avg = sum(reps) / len(reps)
    r_min = min(reps)
    f = {
        "weight_kg": w,
        "reps_min": r_min,
        "reps_avg": r_avg,
        "sets_top": len(cur["reps"]),
        "sets_total": float(cur.get("sets_total") or len(cur["reps"])),
        "reps_drop": reps[0] - reps[-1],
        "n_prev_sessions": min(len(prev), 50),
        "compound": is_compound(exercise_name),
        "equipment": equipment_of(exercise_name),
    }
    if prev:
        p = prev[-1]
        p_reps = [float(r) for r in p["reps"]] or [0.0]
        p_avg = sum(p_reps) / len(p_reps)
        usual = _median([sum(s["reps"]) / max(1, len(s["reps"])) for s in prev[-8:]])
        f["reps_vs_usual"] = r_avg - usual
        same = abs(float(p["weight"]) - w) < 0.25
        f["same_weight_as_last"] = 1 if same else 0
        f["reps_vs_last"] = (r_avg - p_avg) if same else 0.0
        f["last_change_pct"] = (w - float(p["weight"])) / max(1.0, float(p["weight"]))
        f["days_since_last"] = min(60.0, max(0.0, float(cur["day"]) - float(p["day"])))
        k = 1
        for s in reversed(prev):
            if abs(float(s["weight"]) - w) < 0.25:
                k += 1
            else:
                break
        f["sessions_at_weight"] = min(k, 10)
        best = max(e1rm(float(s["weight"]), sum(s["reps"]) / max(1, len(s["reps"]))) for s in prev)
        recent = [e1rm(float(s["weight"]), sum(s["reps"]) / max(1, len(s["reps"]))) for s in prev[-3:]]
        now = e1rm(w, r_avg)
        f["e1rm_vs_best"] = now / best if best > 0 else 1.0
        f["e1rm_vs_recent"] = now / (sum(recent) / len(recent)) if recent and sum(recent) > 0 else 1.0
        bw = max(float(s["weight"]) for s in prev)
        f["weight_vs_best"] = w / bw if bw > 0 else 1.0
        # the lifter's own habits on this exercise, read from their history (past changes only)
        ws = [float(s["weight"]) for s in prev] + [w]
        changes = [label(a, b) for a, b in zip(ws[:-1], ws[1:], strict=True)]
        recent = changes[-10:]
        f["hist_increase_rate"] = recent.count("increase") / len(recent)
        f["hist_decrease_rate"] = recent.count("decrease") / len(recent)
        f["prev_change_pct"] = (
            (float(prev[-1]["weight"]) - float(prev[-2]["weight"])) / max(1.0, float(prev[-2]["weight"]))
            if len(prev) >= 2
            else 0.0
        )
        k2 = 0
        for c in reversed(changes):
            if c == "increase":
                break
            k2 += 1
        f["sessions_since_increase"] = min(k2, 10)
    else:
        f.update(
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
    for k, v in list(f.items()):
        if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
            f[k] = 0.0
    return f


def label(cur_weight, next_weight):
    """What the lifter actually did next session (the target the model learns)."""
    d = next_weight - cur_weight
    tol = max(0.5, 0.01 * cur_weight)
    if d > tol:
        return "increase"
    if d < -tol:
        return "decrease"
    return "hold"
