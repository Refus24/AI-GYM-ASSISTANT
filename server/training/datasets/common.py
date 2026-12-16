"""Steps shared by every dataset: sets -> sessions -> training examples."""

import pandas as pd

from server.coach.features import features, label

MAX_GAP_DAYS = 28  # a "next session" more than 4 weeks later is not a coaching decision


# ===== TRAINING STEP 2: SETS -> SESSIONS =====
# 3 sets of bench press on one day become ONE session: the heaviest weight and the reps done with it.
def build_sessions(sets):
    """One row per lifter + exercise + day: the top working weight and the reps done at it."""
    sets = sets.assign(day=sets["date"].dt.normalize())
    rows = []
    for (lid, ex, day), g in sets.groupby(["lifter", "exercise", "day"], sort=True):
        top = g.weight_kg.max()  # the heaviest weight of that day
        at_top = g[(g.weight_kg - top).abs() < 0.25].reps.astype(int).tolist()
        rows.append(
            {
                "lifter": lid,
                "exercise": ex,
                "day": day,
                "weight": round(float(top), 2),
                "reps": at_top,
                "sets_total": len(g),
            }
        )
    return sets, pd.DataFrame(rows).sort_values(["lifter", "exercise", "day"])


# ===== TRAINING STEP 3 (continued): MAKE THE LABELLED EXAMPLES =====
# For every session: inputs = what was known that day, label = what happened the next time.
def build_examples(sessions):
    """Features from today and earlier; label = what the lifter did next session."""
    rows = []
    for (lid, ex), g in sessions.groupby(["lifter", "exercise"], sort=False):
        g = g.reset_index(drop=True)
        hist = [
            {
                "day": (r.day - g.day[0]).days,
                "weight": r.weight,
                "reps": r.reps,
                "sets_total": r.sets_total,
            }
            for r in g.itertuples()
        ]
        for i in range(len(hist) - 1):
            gap = hist[i + 1]["day"] - hist[i]["day"]
            if gap > MAX_GAP_DAYS or gap <= 0:
                continue
            f = features(hist[: i + 1], ex)  # inputs: only today and the past, never the future
            f.update(
                lifter=lid,
                exercise=ex,
                date=g.day[i].date().isoformat(),
                next_weight=hist[i + 1]["weight"],
                next_action=label(hist[i]["weight"], hist[i + 1]["weight"]),  # THE LABEL
                # the next two are only for the readable labelled file, the model never sees them
                reps_each_set=" ".join(str(r) for r in hist[i]["reps"]),
                days_to_next=gap,
            )
            rows.append(f)
    return pd.DataFrame(rows)
