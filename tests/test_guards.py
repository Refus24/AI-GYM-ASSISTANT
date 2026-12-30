"""server.coach.guards: safety rules applied on top of the model (live and offline)."""

import pytest

from server.coach import guards
from server.coach.config import CONFIDENCE_THRESHOLD, MAX_STEP_KG


def test_g1_never_increase_after_a_missed_set():
    r = guards.apply_guards(
        "increase", 0.9, reps=[8, 8], sets_planned=3, rep_min=6, reps_vs_usual=1
    )
    assert r.action == "hold" and "G1" in r.guard


def test_g1_never_increase_after_a_set_below_range():
    r = guards.apply_guards(
        "increase", 0.9, reps=[8, 8, 5], sets_planned=3, rep_min=6, reps_vs_usual=0
    )
    assert r.action == "hold" and "G1" in r.guard


def test_g2_never_cut_after_a_complete_session_at_usual_reps():
    r = guards.apply_guards(
        "decrease", 0.9, reps=[8, 8, 8], sets_planned=3, rep_min=6, reps_vs_usual=0
    )
    assert r.action == "hold" and "G2" in r.guard


def test_g2_never_cuts_when_every_set_reached_the_target():
    """More weight and one rep fewer than usual, but still on target: keep the weight."""
    session = dict(reps=[8, 8, 8], sets_planned=3, rep_min=6, reps_vs_usual=-1)
    r = guards.apply_guards("decrease", 0.9, **session, rep_max=8)
    assert r.action == "hold" and "G2" in r.guard
    assert guards.apply_guards("decrease", 0.9, **session, rep_max=9).action == "decrease"


def test_g2_allows_a_cut_when_reps_fell():
    r = guards.apply_guards(
        "decrease", 0.9, reps=[8, 7, 7], sets_planned=3, rep_min=6, reps_vs_usual=-1
    )
    assert r.action == "decrease" and r.guard is None


@pytest.mark.parametrize(
    "conf,expected", [(CONFIDENCE_THRESHOLD - 0.01, "hold"), (CONFIDENCE_THRESHOLD, "increase")]
)
def test_g3_unsure_keeps_the_weight(conf, expected):
    r = guards.apply_guards(
        "increase", conf, reps=[8, 8, 8], sets_planned=3, rep_min=6, reps_vs_usual=1
    )
    assert r.action == expected


def test_g3_never_changes_hold():
    assert guards.confidence_guard("hold", 0.1).action == "hold"


def test_confident_model_passes_through():
    r = guards.apply_guards(
        "increase", 0.8, reps=[8, 8, 8], sets_planned=3, rep_min=6, reps_vs_usual=1
    )
    assert r == guards.GuardResult("increase")


def test_empty_session_counts_as_not_done():
    assert not guards.all_sets_done([], 3, 6)


@pytest.mark.parametrize(
    "weight,action,step,minimum,expected",
    [
        (60, "increase", 2.5, 0, 62.5),
        (60, "decrease", 2.5, 0, 57.5),
        (60, "hold", 2.5, 0, 60),
        (60, "increase", 20, 0, 60 + MAX_STEP_KG),  # never more than one capped step
        (0, "hold", 2.5, 20, 20),  # never below the bar / machine minimum
        (-20, "decrease", 2.5, 0, 0),  # never negative
    ],
)
def test_next_weight_is_bounded(weight, action, step, minimum, expected):
    assert guards.next_weight(weight, action, step, minimum) == expected


@pytest.mark.parametrize(
    "reps,expected",
    [([12, 12, 12], "increase"), ([12, 10, 9], "hold"), ([9, 7, 7], "decrease"), ([], "hold")],
)
def test_rule_baseline(reps, expected):
    assert guards.rule_action(reps, 8, 12)[0] == expected


def test_hold_after_reaching_the_target_asks_for_one_more_rep():
    from server.api.explain import coach_feedback

    def advice(reps):
        session = {"day": 1, "weight": 60, "reps": reps, "sets_total": 3}
        return coach_feedback("Bench", [session], "hold", 0.5, 60, rep_max=8)["next_time"]

    assert "aim for 9 reps" in advice([8, 8, 8])
    assert "aim for 8 reps" in advice([8, 7, 6])
