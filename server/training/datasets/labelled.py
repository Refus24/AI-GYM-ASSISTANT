"""The labelled data in a form a person can read: one row = one example the model learned from.

Written by the pipeline (step "prepare") to data/labelled/real_labelled_examples.csv.
"""

from datetime import date, timedelta

import pandas as pd


def _why(row) -> str:
    """One sentence that shows where the label came from."""
    change = row.next_weight - row.weight_kg
    tolerance = max(0.5, 0.01 * row.weight_kg)  # same rule as features.label()
    text = f"next time: {row.next_weight:g} kg instead of {row.weight_kg:g} kg ({change:+.2f} kg)"
    if row.next_action == "hold":
        return f"{text}; not more than {tolerance:.2f} kg different, so HOLD"
    return f"{text}; more than {tolerance:.2f} kg different, so {row.next_action.upper()}"


def labelled_table(examples: pd.DataFrame) -> pd.DataFrame:
    """The training examples with plain column names and the reason for each label."""
    rows = []
    for number, row in enumerate(examples.itertuples(), start=1):
        next_day = date.fromisoformat(row.date) + timedelta(days=int(row.days_to_next))
        rows.append(
            {
                "example": number,
                "person": row.lifter,
                "exercise": row.exercise,
                "date": row.date,
                "weight_kg": row.weight_kg,
                "reps_in_each_set": row.reps_each_set,
                "next_date": next_day.isoformat(),
                "next_weight_kg": row.next_weight,
                "LABEL": row.next_action.upper(),
                "why_this_label": _why(row),
            }
        )
    return pd.DataFrame(rows)
