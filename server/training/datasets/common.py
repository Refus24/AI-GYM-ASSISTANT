"""Steps shared by every dataset: sets -> sessions -> training examples."""

import pandas as pd

from server.coach.features import features, label

MAX_GAP_DAYS = 28  # a "next session" more than 4 weeks later is not a coaching decision


def build_sessions(sets):
    """One row per lifter + exercise + day: the top working weight and the reps done at it."""
    sets = sets.assign(day=sets["date"].dt.normalize())
    rows = []
    for (lid, ex, day), g in sets.groupby(["lifter", "exercise", "day"], sort=True):
        top = g.weight_kg.max()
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
            f = features(hist[: i + 1], ex)
            f.update(
                lifter=lid,
                exercise=ex,
                date=g.day[i].date().isoformat(),
                next_weight=hist[i + 1]["weight"],
                next_action=label(hist[i]["weight"], hist[i + 1]["weight"]),
            )
            rows.append(f)
    return pd.DataFrame(rows)
