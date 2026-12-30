"""Coaching safety rules applied on top of the model.

The same functions are used live (server/api/inference.py) and offline
(server/training/pipeline.py evaluate), so the guard check in the report matches the server.

G1  never add weight after a missed set or a set below the rep range
G2  never cut weight after a session where every set was done in range and
    the reps were at the lifter's usual or every set reached the target
G3  if the model is unsure (top probability under the threshold), keep the weight
"""

from dataclasses import dataclass

from .config import CONFIDENCE_THRESHOLD, MAX_STEP_KG


@dataclass(frozen=True)
class GuardResult:
    action: str
    guard: str | None = None


def rule_action(reps, rep_min, rep_max):
    """Double-progression baseline (the non-AI rule), also the app's offline fallback.

    Example with a 6-8 rep range: 8/8/8 -> increase, 8/7/6 -> hold, 5/5/4 -> decrease.
    """
    if not reps:
        return "hold", "No sets logged yet."
    if min(reps) >= rep_max:
        return "increase", f"Every set reached {rep_max} reps."
    if min(reps) < rep_min:
        return "decrease", f"A set fell below {rep_min} reps."
    return "hold", f"Keep the weight until every set reaches {rep_max} reps."


def all_sets_done(reps, sets_planned, rep_min):
    # True when every planned set was logged and none fell below the bottom of the rep range.
    return bool(reps) and len(reps) >= sets_planned and min(reps) >= rep_min


def confidence_guard(action, confidence, threshold=CONFIDENCE_THRESHOLD):
    """G3 alone. Needs only the model output, so it can be scored on the public logs."""
    if confidence < threshold and action != "hold":
        return GuardResult(
            "hold",
            f"the model was unsure ({int(round(confidence * 100))}%), so the weight stays (G3)",
        )
    return GuardResult(action)


# ===== TRAINING STEP 9: SAFETY RULES (written by hand, not learned) =====
# The AI is right about half of the time, so it never acts alone.
def apply_guards(
    action,
    confidence,
    reps,
    sets_planned,
    rep_min,
    reps_vs_usual,
    threshold=CONFIDENCE_THRESHOLD,
    rep_max=None,
):
    """Apply G1, G2 and G3 (in that order) to the model's action.

    The model only suggests; these rules can only make the answer SAFER (turn a risky
    increase or cut into 'hold'). They never invent a new increase or decrease.
    """
    done = all_sets_done(reps, sets_planned, rep_min)
    if action == "increase" and not done:
        return GuardResult(
            "hold", "a set was missed or fell below the rep range, so no weight is added (G1)"
        )
    # One rep fewer than usual is normal right after adding weight, so reaching the target is enough.
    on_target = rep_max is not None and done and min(reps) >= rep_max
    if action == "decrease" and done and (reps_vs_usual >= 0 or on_target):
        return GuardResult(
            "hold", "every set reached your target or usual reps, so the weight is not cut (G2)"
        )
    return confidence_guard(action, confidence, threshold)


def next_weight(weight, action, step, min_weight=0.0, max_step=MAX_STEP_KG):
    """One equipment step at most, never more than max_step, never below the minimum."""
    if action == "increase":
        new_w = weight + step
    elif action == "decrease":
        new_w = weight - step
    else:  # hold
        new_w = weight
    # cap: the change can never be bigger than max_step in either direction
    new_w = min(weight + max_step, max(weight - max_step, new_w))
    # floor: never below the bar or machine minimum; round to one decimal (e.g. 62.5)
    return round(max(min_weight, new_w), 1)
