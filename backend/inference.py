"""Live inference: load the trained coach and turn one finished exercise into advice."""

from typing import Any

import pandas as pd

from backend.validation import RecommendRequest, clean_history
from gymcoach import catalogue, guards
from gymcoach.config import DEFAULT_STEP_KG, MODEL_PATH
from gymcoach.features import CATEGORICAL, NUMERIC, features

SOURCE_MODEL = "AI coach (real data)"
SOURCE_RULE = "rule baseline"


def load_model(path=MODEL_PATH):
    """Return (model or None, description). Falls back to the rule baseline if loading fails."""
    try:
        import joblib
    except ImportError as e:
        return None, f"joblib/scikit-learn missing ({e}); using rule baseline only"
    if not path.exists():
        return None, f"no model at {path}; run: python ml/pipeline.py --dataset real"
    try:
        return joblib.load(path), f"real-data coach (random forest, 7 real lifters) loaded from {path}"
    except Exception as e:  # e.g. saved with another scikit-learn version
        return None, f"could not load {path} ({e}); using rule baseline only"


MODEL, MODEL_INFO = load_model()


def _kg(x):
    return f"{x:g}"


def _avg_reps(session):
    return round(sum(session["reps"]) / len(session["reps"]))


def coach_reason(exercise, sessions, action, confidence, new_weight):
    """The sentence shown in the app. It quotes the user's own numbers."""
    cur, prev = sessions[-1], sessions[:-1]
    r = _avg_reps(cur)
    parts = []
    if not prev:
        parts.append(f"First {exercise} session I can see: {_kg(cur['weight'])} kg x {r}.")
    else:
        last = prev[-1]
        lr = _avg_reps(last)
        k = 1
        for s in reversed(prev):
            if abs(s["weight"] - cur["weight"]) < 0.25:
                k += 1
            else:
                break
        trail = " > ".join(f"{_kg(s['weight'])}x{_avg_reps(s)}" for s in sessions[-4:])
        parts.append(f"Your last {min(4, len(sessions))} sessions: {trail}.")
        if abs(last["weight"] - cur["weight"]) < 0.25:
            if r > lr:
                parts.append(f"Same weight, {r - lr} rep{'s' if r - lr > 1 else ''} more than last time.")
            elif r < lr:
                parts.append(f"Same weight, {lr - r} rep{'s' if lr - r > 1 else ''} fewer than last time.")
            else:
                parts.append(f"Same reps as last time ({k} sessions at {_kg(cur['weight'])} kg).")
        elif cur["weight"] > last["weight"]:
            parts.append(f"You moved up from {_kg(last['weight'])} kg.")
        else:
            parts.append(f"You came down from {_kg(last['weight'])} kg.")
    verb = {
        "increase": f"add weight: {_kg(new_weight)} kg next time",
        "hold": f"stay at {_kg(cur['weight'])} kg and own it",
        "decrease": f"back off to {_kg(new_weight)} kg and rebuild",
    }[action]
    parts.append(f"Coach says {verb}" + (f" ({int(round(confidence * 100))}% sure)." if confidence else "."))
    return " ".join(parts)


def _model_decision(req: RecommendRequest, history, model):
    """Run features -> model -> guards. Returns (coach dict, sessions)."""
    today = req.day if req.day is not None else (history[-1]["day"] + 3 if history else 0)
    sessions = history + [
        {
            "day": float(today),
            "weight": req.weight_kg,
            "reps": req.reps,
            "sets_total": max(req.sets_planned, len(req.reps)),
        }
    ]
    f = features(sessions, req.exercise)
    proba = model.predict_proba(pd.DataFrame([f])[NUMERIC + CATEGORICAL])[0]
    classes = list(model.classes_)
    best = classes[int(proba.argmax())]
    confidence = float(proba.max())
    result = guards.apply_guards(best, confidence, req.reps, req.sets_planned, req.rep_min, f["reps_vs_usual"])
    coach = {
        "action": result.action,
        "confidence": round(confidence, 3),
        "probabilities": {c: round(float(p), 3) for c, p in zip(classes, proba, strict=True)},
        "sessions_read": len(sessions),
        "guard": result.guard,
        "inputs": {k: (round(v, 3) if isinstance(v, float) else v) for k, v in f.items()},
    }
    return coach, sessions


def recommend(req: RecommendRequest, model: Any = None) -> dict[str, Any]:
    """Advice for the next session of one exercise."""
    model = MODEL if model is None else model
    item = catalogue.exercise_by_name().get(req.exercise, {})
    step = float(item.get("weight_step_kg") or req.step or DEFAULT_STEP_KG)
    rule, rule_reason = guards.rule_action(req.reps, req.rep_min, req.rep_max)
    history = clean_history(req.history)

    action, reason = rule, rule_reason
    coach: dict[str, Any] | None = None
    sessions: list[dict[str, Any]] = []
    if model is not None and req.reps and req.weight_kg > 0:
        try:
            coach, sessions = _model_decision(req, history, model)
            action = coach["action"]
        except Exception as e:  # never let a model problem break the app
            coach = {"error": str(e)}
    used_model = coach is not None and "action" in coach

    new_weight = guards.next_weight(req.weight_kg, action, step, float(item.get("min_weight_kg") or 0))
    if used_model and coach is not None:
        guard = coach["guard"]
        reason = coach_reason(req.exercise, sessions, action, None if guard else coach["confidence"], new_weight)
        if guard:
            reason += f" (Safety rule: {guard}.)"
    return {
        "exercise": req.exercise,
        "rule": {"action": rule, "reason": rule_reason},
        "tree": coach if used_model else None,  # old key, kept for older app builds
        "coach": coach,
        "history_used": len(history),
        "action": action,
        "suggested_weight": new_weight,
        "step": step,
        "source": SOURCE_MODEL if used_model else SOURCE_RULE,
        "reason": reason,
    }
