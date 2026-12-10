"""backend.validation: bad input becomes a clear 400, never a crash."""

import pytest

from backend.validation import (
    ValidationError,
    clean_history,
    parse_food_query,
    parse_json,
    parse_recommend,
    parse_register,
)


@pytest.mark.parametrize("raw", [b"{not json", b"[]", b"null", b"\xff\xfe"])
def test_body_must_be_a_json_object(raw):
    with pytest.raises(ValidationError):
        parse_json(raw)


def test_empty_body_is_an_empty_object():
    assert parse_json(b"") == {}


@pytest.mark.parametrize(
    "body",
    [{"reps": ["a"]}, {"weight_kg": "heavy"}, {"reps": "888"}, {"rep_min": "x"}, {"day": "monday"}],
)
def test_recommend_rejects_wrong_types(body):
    with pytest.raises(ValidationError):
        parse_recommend(body)


def test_recommend_defaults():
    r = parse_recommend({"reps": [8, 8]})
    assert (r.weight_kg, r.rep_min, r.rep_max, r.sets_planned, r.day, r.history) == (
        0.0,
        8,
        12,
        2,
        None,
        [],
    )


def test_broken_history_rows_are_skipped():
    rows = [
        {"day": "x", "weight": "heavy"},
        None,
        {"day": 20, "weight": 60, "reps": ["a"]},
        {"day": 1, "weight": 0, "reps": [8]},
        {"day": 3, "weight": 60, "reps": [8, 0, 99]},
    ]
    assert clean_history(rows) == [{"day": 3.0, "weight": 60.0, "reps": [8], "sets_total": 1}]


def test_history_is_sorted_and_limited():
    rows = [{"day": d, "weight": 50, "reps": [8]} for d in range(60, 0, -1)]
    out = clean_history(rows, limit=40)
    assert len(out) == 40 and [r["day"] for r in out] == sorted(r["day"] for r in out)


@pytest.mark.parametrize(
    "body", [{"email": "bad", "password": "123456"}, {"email": "a@b.co", "password": "123"}]
)
def test_register_rules(body):
    with pytest.raises(ValidationError):
        parse_register(body)


def test_register_normalises_email():
    assert parse_register({"email": "  A@B.Co ", "password": "secret1", "name": "x" * 99})[0:1] == (
        "a@b.co",
    )


def test_food_limit_must_be_a_number():
    with pytest.raises(ValidationError):
        parse_food_query({"q": ["rice"], "limit": ["abc"]})
