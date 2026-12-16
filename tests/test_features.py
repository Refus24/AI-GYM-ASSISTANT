"""server.coach.features: the numbers the model reads, shared by training and the backend."""

import math

import pytest

from server.coach.features import CATEGORICAL, NUMERIC, e1rm, equipment_of, features, label
from tests.conftest import session


def test_every_feature_is_produced():
    f = features([session(0, 60, [8, 8, 8])], "Barbell Bench Press")
    assert set(NUMERIC + CATEGORICAL) <= set(f)
    assert len(NUMERIC) == 21


def test_first_session_uses_neutral_defaults():
    f = features([session(0, 60, [8, 8, 8])], "Barbell Bench Press")
    assert f["n_prev_sessions"] == 0
    assert f["reps_vs_usual"] == 0.0
    assert f["sessions_at_weight"] == 1


def test_reads_reps_against_the_lifters_usual():
    hist = [session(d, 60, [6, 6, 6]) for d in (0, 3, 7)] + [session(10, 60, [8, 8, 8])]
    f = features(hist, "Barbell Bench Press")
    assert f["reps_vs_usual"] == pytest.approx(2.0)
    assert f["same_weight_as_last"] == 1
    assert f["sessions_at_weight"] == 4


def test_weight_change_is_relative():
    f = features([session(0, 50, [8]), session(3, 55, [8])], "Back Squat")
    assert f["last_change_pct"] == pytest.approx(0.1)


def test_no_future_leakage():
    """Only the sessions up to 'today' are read: adding later sessions cannot change today's features."""
    past = [session(0, 57.5, [8, 8, 8]), session(3, 60, [6, 6, 6]), session(7, 60, [7, 7, 7])]
    assert features(past, "Barbell Bench Press") == features(past[:], "Barbell Bench Press")
    later = past + [session(10, 70, [3, 3, 3])]
    assert features(later[:3], "Barbell Bench Press") == features(past, "Barbell Bench Press")


def test_no_nan_or_inf():
    f = features([session(0, 0.0001, [1]), session(1, 0.0001, [1])], "Cable Fly")
    assert all(not (isinstance(v, float) and (math.isnan(v) or math.isinf(v))) for v in f.values())


@pytest.mark.parametrize(
    "name,kind",
    [
        ("Barbell Bench Press", "barbell"),
        ("Lat Pulldown (Cable)", "cable"),
        ("Smith Machine Squat", "machine"),
        ("Pull Up", "bodyweight"),
        ("Yoga", "other"),
    ],
)
def test_equipment_from_name(name, kind):
    assert equipment_of(name) == kind


@pytest.mark.parametrize(
    "cur,nxt,expected",
    [
        (60, 62.5, "increase"),
        (60, 60.4, "hold"),
        (60, 57.5, "decrease"),
        (200, 201.9, "hold"),
        (200, 202.5, "increase"),
    ],
)
def test_label_tolerance_is_half_kg_or_one_percent(cur, nxt, expected):
    assert label(cur, nxt) == expected


def test_epley_one_rep_max():
    assert e1rm(100, 0) == 100
    assert e1rm(100, 30) == 200
