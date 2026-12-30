"""Live inference: load the trained coach and turn one finished exercise into advice."""

import logging
from typing import Any

import pandas as pd

from server.api.explain import coach_feedback, coach_reason
from server.api.validation import RecommendRequest, clean_history
from server.coach import catalogue, guards
from server.coach.config import DEFAULT_STEP_KG, MODEL_PATH
from server.coach.features import CATEGORICAL, NUMERIC, features

log = logging.getLogger("gym")

SOURCE_MODEL = "AI coach (real data)"
SOURCE_RULE = "rule baseline"


# ===== TRAINING STEP 8: THE APP USES THE TRAINED MODEL =====
# The server does not train. It opens the file saved in step 7 and asks it questions.
def load_model(path=MODEL_PATH):
    """Return (model or None, description). Falls back to the rule baseline if loading fails."""
    try:
        import joblib
    except ImportError as e:
        return None, f"joblib/scikit-learn missing ({e}); using rule baseline only"
    if not path.exists():
        return None, "no model file; run: python server/training/pipeline.py --dataset real"
    try:
        model = joblib.load(path)  # open data/model/coach_model.joblib
        return model, "real-data coach (random forest, 7 real lifters)"
    except Exception as e:  # e.g. saved with another scikit-learn version
        return None, f"could not load {path.name} ({type(e).__name__}); using rule baseline only"


# Loaded ONCE when the server starts (not on every request), so answers are fast.
MODEL, MODEL_INFO = load_model()


def _model_decision(req: RecommendRequest, history, model):
    """Run features -> model -> guards. Returns (coach dict, sessions)."""
    # If the app did not send a day number, assume the next session is 3 days after the last one.
    today = req.day if req.day is not None else (history[-1]["day"] + 3 if history else 0)
    # The history plus the session just finished: this is what features() reads.
    sessions = history + [
        {
            "day": float(today),
            "weight": req.weight_kg,
            "reps": req.reps,
            "sets_total": max(req.sets_planned, len(req.reps)),
        }
    ]
    f = features(sessions, req.exercise)  # same function the training used -> no skew
    # The columns must be given in the training order. proba = one probability per answer.
    proba = model.predict_proba(pd.DataFrame([f])[NUMERIC + CATEGORICAL])[0]
    classes = list(model.classes_)  # ['decrease', 'hold', 'increase']
    best = classes[int(proba.argmax())]  # the most likely answer
    confidence = float(proba.max())  # how sure the model is (0 to 1)
    # The safety rules get the last word (G1, G2, G3).
    result = guards.apply_guards(
        best,
        confidence,
        req.reps,
        req.sets_planned,
        req.rep_min,
        f["reps_vs_usual"],
        rep_max=req.rep_max,
    )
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
    """Advice for the next session of one exercise.

    Order of work: rule baseline first (always available) -> AI coach if it can run ->
    weight capped to one step -> a sentence that explains the decision.
    """
    model = MODEL if model is None else model
    item = catalogue.exercise_by_name().get(req.exercise, {})
    step = float(item.get("weight_step_kg") or req.step or DEFAULT_STEP_KG)
    rule, rule_reason = guards.rule_action(req.reps, req.rep_min, req.rep_max)
    history = clean_history(req.history)

    action, reason = rule, rule_reason  # default answer = the non-AI rule
    coach: dict[str, Any] | None = None
    sessions: list[dict[str, Any]] = []
    # Use the AI only when there is a model and real input; otherwise the rule answers.
    if model is not None and req.reps and req.weight_kg > 0:
        try:
            coach, sessions = _model_decision(req, history, model)
            action = coach["action"]
        except Exception:  # never let a model problem break the app
            log.exception("model failed")
            coach = {"error": "model failed"}
    used_model = coach is not None and "action" in coach

    # Turn the action into a number: one equipment step, capped, never below the minimum.
    new_weight = guards.next_weight(
        req.weight_kg, action, step, float(item.get("min_weight_kg") or 0)
    )
    feedback = None
    if used_model and coach is not None:
        # The same numbers the model read, so the reasons match what the AI actually saw.
        details = dict(
            inputs=coach["inputs"],
            guard=coach["guard"],
            sets_planned=req.sets_planned,
            rep_min=req.rep_min,
            rep_max=req.rep_max,
        )
        reason = coach_reason(
            req.exercise, sessions, action, coach["confidence"], new_weight, **details
        )
        feedback = coach_feedback(
            req.exercise, sessions, action, coach["confidence"], new_weight, **details
        )
    return {
        "exercise": req.exercise,
        "rule": {"action": rule, "reason": rule_reason},
        "coach": coach,
        "history_used": len(history),
        "action": action,
        "suggested_weight": new_weight,
        "step": step,
        "source": SOURCE_MODEL if used_model else SOURCE_RULE,
        "reason": reason,
        "feedback": feedback,  # headline, what_happened, why[], next_time, confidence, safety
    }
