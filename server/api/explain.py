"""The feedback shown in the app. It quotes the user's own numbers and says WHY, in plain words.

coach_feedback() builds every part; coach_reason() joins the short version into one paragraph
for the banner (the app shows it under the title). Nothing here changes the decision or the
weight: those come from the model and the safety rules in server/api/inference.py.
"""


def _kg(x):
    return f"{x:g}"


def _avg_reps(session):
    return round(sum(session["reps"]) / len(session["reps"]))


def _plural(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


# How often the model was right at each level of certainty, when it was tested on people it had
# never seen (docs/HOW_THE_AI_WORKS.md, section 6). So "70% sure" is backed by a measured number.
# Update these four numbers after retraining (data/results/real/training_log.txt).
CONFIDENCE_BANDS = [
    (0.60, "confident", 70),
    (0.50, "fairly sure", 56),
    (0.40, "leaning this way", 46),
    (0.00, "unsure", 37),
]

# The safety rules in server/coach/guards.py, told in plain words. Matched by their code.
SAFETY_TEXT = {
    "G1": "A set was missed or fell short of {rep_min} reps, so no weight is added yet.",
    "G2": "Every set reached your target or usual reps, so the weight is not cut.",
    "G3": "The AI was not sure enough ({pct}%), so the safe choice is to keep the weight.",
}


def confidence_text(confidence):
    """For example: 'The AI is fairly sure (56%). When it was this sure in testing, ...'."""
    for floor, words, right in CONFIDENCE_BANDS:
        if confidence >= floor:
            pct = int(round(confidence * 100))
            return (
                f"The AI is {words} ({pct}%). When it was this sure in testing, "
                f"it was right about {right} times out of 100."
            )
    return ""


def _sessions_at_weight(sessions):
    current, previous = sessions[-1], sessions[:-1]
    count = 1
    for s in reversed(previous):
        if abs(s["weight"] - current["weight"]) < 0.25:
            count += 1
        else:
            break
    return count


def _what_happened(exercise, sessions):
    """The facts of this session compared with the last one. Always starts the same way."""
    current, previous = sessions[-1], sessions[:-1]
    reps = _avg_reps(current)
    if not previous:
        return f"First {exercise} session I can see: {_kg(current['weight'])} kg x {reps}."
    last = previous[-1]
    last_reps = _avg_reps(last)
    trail = " > ".join(f"{_kg(s['weight'])}x{_avg_reps(s)}" for s in sessions[-4:])
    text = f"Your last {min(4, len(sessions))} sessions: {trail}."
    if abs(last["weight"] - current["weight"]) < 0.25:
        if reps > last_reps:
            text += f" Same weight, {_plural(reps - last_reps, 'rep')} more than last time."
        elif reps < last_reps:
            text += f" Same weight, {_plural(last_reps - reps, 'rep')} fewer than last time."
        else:
            n = _sessions_at_weight(sessions)
            text += f" Same reps as last time ({n} sessions at {_kg(current['weight'])} kg)."
    elif current["weight"] > last["weight"]:
        text += f" You moved up from {_kg(last['weight'])} kg."
    else:
        text += f" You came down from {_kg(last['weight'])} kg."
    return text


def _reasons(sessions, inputs, sets_planned, rep_min, rep_max):
    """Up to 3 plain reasons, taken from the same numbers the model read (features.py)."""
    current = sessions[-1]
    reps = current["reps"]
    out = []
    if sets_planned and len(reps) < sets_planned:
        out.append(f"You finished {len(reps)} of {sets_planned} planned sets.")
    if rep_min and reps and min(reps) < rep_min:
        out.append(f"Your weakest set was {min(reps)} reps, under the {rep_min}-{rep_max} target.")
    elif rep_max and reps and min(reps) >= rep_max:
        out.append(f"Every set reached {rep_max} reps, the top of your target.")
    if not inputs:
        return out[:3]
    vs_usual = inputs.get("reps_vs_usual", 0) or 0
    if vs_usual >= 1:
        out.append(f"That is about {_plural(round(vs_usual), 'rep')} more than your usual.")
    elif vs_usual <= -1:
        out.append(f"That is about {_plural(round(-vs_usual), 'rep')} fewer than your usual.")
    at_weight = int(inputs.get("sessions_at_weight", 1) or 1)
    if at_weight >= 3:
        out.append(f"You have been at {_kg(current['weight'])} kg for {at_weight} sessions.")
    vs_best = inputs.get("e1rm_vs_best", 1.0) or 1.0
    if inputs.get("n_prev_sessions", 0) and vs_best >= 1.01:
        out.append("Your estimated strength on this exercise is a new best.")
    elif vs_best < 0.9:
        out.append(f"Your estimated strength is {round((1 - vs_best) * 100)}% under your best.")
    gap = inputs.get("days_since_last", 0) or 0
    if gap >= 14:
        out.append(f"It had been {int(gap)} days since you last did it, so a dip is normal.")
    drop = inputs.get("reps_drop", 0) or 0
    if drop >= 3:
        out.append(f"Your reps fell by {int(drop)} from the first set to the last (tiredness).")
    return out[:3]


def _next_time(action, weight, new_weight, rep_max, reps=()):
    target = f"{rep_max} reps on every set" if rep_max else "all your reps"
    if action == "increase":
        return (
            f"Next time: {_kg(new_weight)} kg. Expect 1-2 fewer reps at first; "
            f"that is normal. Build back up to {target}."
        )
    if action == "decrease":
        return (
            f"Next time: {_kg(new_weight)} kg. Get {target} with good form, "
            "then the weight goes back up."
        )
    if rep_max and reps and min(reps) >= rep_max:  # target already reached: ask for one more
        target = f"{rep_max + 1} reps on every set"
    return f"Next time: stay at {_kg(weight)} kg and aim for {target}. Then the weight goes up."


def coach_feedback(
    exercise,
    sessions,
    action,
    confidence,
    new_weight,
    *,
    inputs=None,
    guard=None,
    sets_planned=None,
    rep_min=None,
    rep_max=None,
):
    """Every part of the feedback, for the app's 'Why?' view and for the banner paragraph."""
    current = sessions[-1]
    headline = {
        "increase": f"Add weight: {_kg(new_weight)} kg next time",
        "hold": f"Keep {_kg(current['weight'])} kg next time",
        "decrease": f"Drop to {_kg(new_weight)} kg next time",
    }[action]
    safety = None
    if guard:
        code = next((c for c in SAFETY_TEXT if f"({c})" in guard), None)
        pct = int(round((confidence or 0) * 100))
        safety = SAFETY_TEXT[code].format(rep_min=rep_min, pct=pct) if code else guard
    return {
        "headline": headline,
        "what_happened": _what_happened(exercise, sessions),
        "why": _reasons(sessions, inputs, sets_planned, rep_min, rep_max),
        "next_time": _next_time(action, current["weight"], new_weight, rep_max, current["reps"]),
        "confidence": None if guard or confidence is None else confidence_text(confidence),
        "safety": safety,
    }


def coach_reason(exercise, sessions, action, confidence, new_weight, **details):
    """The short version in one paragraph: what happened, the main reason, what to do next.

    details = inputs, guard, sets_planned, rep_min, rep_max (all optional, see coach_feedback).
    """
    fb = coach_feedback(exercise, sessions, action, confidence, new_weight, **details)
    parts = [fb["what_happened"]]
    if fb["why"]:
        parts.append(fb["why"][0])
    if fb["safety"]:
        parts.append(fb["safety"])
    parts.append(fb["next_time"])
    return " ".join(parts)
