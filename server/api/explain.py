"""The sentence shown in the app. It quotes the user's own numbers."""


def _kg(x):
    return f"{x:g}"


def _avg_reps(session):
    return round(sum(session["reps"]) / len(session["reps"]))


def coach_reason(exercise, sessions, action, confidence, new_weight):
    current, previous = sessions[-1], sessions[:-1]
    reps = _avg_reps(current)
    parts = []
    if not previous:
        parts.append(f"First {exercise} session I can see: {_kg(current['weight'])} kg x {reps}.")
    else:
        last = previous[-1]
        last_reps = _avg_reps(last)
        sessions_at_weight = 1
        for s in reversed(previous):
            if abs(s["weight"] - current["weight"]) < 0.25:
                sessions_at_weight += 1
            else:
                break
        trail = " > ".join(f"{_kg(s['weight'])}x{_avg_reps(s)}" for s in sessions[-4:])
        parts.append(f"Your last {min(4, len(sessions))} sessions: {trail}.")
        if abs(last["weight"] - current["weight"]) < 0.25:
            if reps > last_reps:
                parts.append(
                    f"Same weight, {reps - last_reps} rep{'s' if reps - last_reps > 1 else ''} more than last time."
                )
            elif reps < last_reps:
                parts.append(
                    f"Same weight, {last_reps - reps} rep{'s' if last_reps - reps > 1 else ''} fewer than last time."
                )
            else:
                parts.append(
                    f"Same reps as last time ({sessions_at_weight} sessions at {_kg(current['weight'])} kg)."
                )
        elif current["weight"] > last["weight"]:
            parts.append(f"You moved up from {_kg(last['weight'])} kg.")
        else:
            parts.append(f"You came down from {_kg(last['weight'])} kg.")
    verb = {
        "increase": f"add weight: {_kg(new_weight)} kg next time",
        "hold": f"stay at {_kg(current['weight'])} kg and own it",
        "decrease": f"back off to {_kg(new_weight)} kg and rebuild",
    }[action]
    parts.append(
        f"Coach says {verb}" + (f" ({int(round(confidence * 100))}% sure)." if confidence else ".")
    )
    return " ".join(parts)
