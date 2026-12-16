"""server/training/datasets/common.py: sets -> sessions -> examples, the same for every dataset."""

import pandas as pd

from server.coach.config import LABELLED_DIR
from server.coach.features import NUMERIC, label
from server.training.datasets.common import MAX_GAP_DAYS, build_examples, build_sessions


def _sets(rows):
    return pd.DataFrame(
        [
            {
                "lifter": "L1",
                "date": pd.Timestamp(d),
                "exercise": "Barbell Bench Press",
                "set_type": "normal",
                "weight_kg": w,
                "reps": r,
            }
            for d, w, r in rows
        ]
    )


def test_session_keeps_top_weight_and_its_reps():
    _, sessions = build_sessions(
        _sets([("2026-01-01", 40, 10), ("2026-01-01", 60, 8), ("2026-01-01", 60, 7)])
    )
    row = sessions.iloc[0]
    assert (row.weight, row.reps, row.sets_total) == (60, [8, 7], 3)


def test_label_is_what_happened_next():
    _, sessions = build_sessions(
        _sets(
            [
                ("2026-01-01", 60, 8),
                ("2026-01-04", 62.5, 8),
                ("2026-01-08", 62.5, 6),
                ("2026-01-11", 60, 8),
            ]
        )
    )
    ex = build_examples(sessions)
    assert ex.next_action.tolist() == ["increase", "hold", "decrease"]
    assert set(NUMERIC) <= set(ex.columns)


def test_long_breaks_are_not_coaching_decisions():
    _, sessions = build_sessions(
        _sets(
            [
                ("2026-01-01", 60, 8),
                (pd.Timestamp("2026-01-01") + pd.Timedelta(days=MAX_GAP_DAYS + 1), 62.5, 8),
            ]
        )
    )
    assert build_examples(sessions).empty


def test_labelled_file_matches_the_labelling_rule():
    """Every row of the readable labelled data must agree with features.label()."""
    table = pd.read_csv(LABELLED_DIR / "real_labelled_examples.csv")
    assert len(table) == 7032
    assert table.person.nunique() == 7
    wrong = [
        row.example
        for row in table.itertuples()
        if label(row.weight_kg, row.next_weight_kg).upper() != row.LABEL
    ]
    assert wrong == []
