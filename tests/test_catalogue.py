"""data/catalogue/ is the only copy of the catalogue; the app's file is generated from it."""

import json

from server.coach import catalogue
from server.coach.config import ROOT


def test_app_catalogue_is_up_to_date():
    generated = (ROOT / "app" / "src" / "data" / "catalogue.js").read_text(encoding="utf-8")
    assert generated == catalogue.app_catalogue_js(), "run: python run.py catalogue"
    usda = (ROOT / "app" / "src" / "data" / "usdaFoods.js").read_text(encoding="utf-8")
    assert usda == catalogue.app_usda_foods_js(), "run: python run.py catalogue"


def test_program_rules_cover_every_level_and_are_in_order():
    rules = {r["level"]: r for r in catalogue.program_rules()}
    assert set(rules) == {"beginner", "intermediate", "advanced"}
    for r in rules.values():
        assert int(r["weekly_sets_min"]) <= int(r["weekly_sets_max"])
        assert int(r["days_per_week_min"]) <= int(r["days_per_week_max"])


def test_default_plans_stay_inside_the_weekly_set_limits():
    """No level's default week gives a muscle more sets than program_rules.csv allows."""
    from collections import Counter

    ex = catalogue.exercise_by_name()
    rules = {r["level"]: r for r in catalogue.program_rules()}
    weeks = {}
    for row in catalogue.split_templates():
        weeks.setdefault((row["level"], row["days_per_week"]), []).append(row)
    for (level, days), rows in weeks.items():
        sets = int(rules[level]["sets_per_exercise"])
        volume = Counter()
        for row in rows:
            for name in filter(None, (x.strip() for x in row["exercises"].split("|"))):
                volume[ex[name]["muscle"]] += sets
        top = int(rules[level]["weekly_sets_max"])
        assert max(volume.values(), default=0) <= top, (level, days, volume)


def test_exercise_rules_name_real_exercises():
    names = set(catalogue.exercise_by_name())
    for r in catalogue.exercise_rules():
        assert r["exercise"] in names and r["alternative"] in names, r


def test_no_other_copies_of_the_catalogue():
    copies = [
        p
        for name in ("exercises.csv", "foods.csv", "split_templates.csv")
        for p in ROOT.rglob(name)
        if "node_modules" not in p.parts and ".venv" not in p.parts
    ]
    assert sorted(p.parent.relative_to(ROOT).as_posix() for p in copies) == ["data/catalogue"] * 3


def test_templates_only_use_known_exercises():
    names = set(catalogue.exercise_by_name())
    for row in catalogue.split_templates():
        for ex in filter(None, (x.strip() for x in row["exercises"].split("|"))):
            assert ex in names, ex


def test_meal_foods_exist_and_fit_the_meal():
    known = {f["food"]: f["category"] for f in catalogue.foods()}
    rows = [(r["meal"], r["food"]) for r in catalogue.meal_foods()]
    assert {m for m, _ in rows} == {"Breakfast", "Lunch", "Dinner", "Snack"}
    assert len(rows) == len(set(rows)), "a food is listed twice for the same meal"
    assert [f for _, f in rows if f not in known] == []
    # no plain beans as a suggestion, no fish fillets or main dishes for a snack
    assert not [f for _, f in rows if known[f] == "legumes" and f.endswith("cooked")]
    snacks = [f for m, f in rows if m == "Snack"]
    dips = {"Hummus", "Carrot", "Cucumber", "Red bell pepper"}  # raw sticks with a dip are fine
    assert not [
        f for f in snacks if known[f] in ("fish", "vegetables", "legumes") and f not in dips
    ]
    assert not [f for f in snacks if known[f] in ("fast_food", "meat")]
    assert snacks[0] == "Banana"
    assert not [f for f in snacks if any(w in f.lower() for w in ("burek", "soup", "beer", "wine"))]
    assert not [
        f for _, f in rows if " oil" in f.lower() and "canned" not in f and "salad" not in f
    ]
    assert "Chicken breast, raw" not in [f for _, f in rows]
    assert not [
        f
        for m, f in rows
        if m == "Breakfast"
        and known[f] in ("fast_food", "legumes")
        and "Toast" not in f
        and "Pita with cheese" not in f
        and "Grilled cheese" not in f
    ]


def test_strength_table_is_complete_and_sensible():
    """The table that start_strength.py makes for the app: one factor per age and body weight."""
    text = (ROOT / "app/src/data/strength.js").read_text(encoding="utf-8")
    table = json.loads(text[text.index("= {") + 2 :].rstrip().rstrip(";"))
    for sex, lifts in table["factor"].items():
        assert set(lifts) == {"squat", "bench", "deadlift"}
        for rows in lifts.values():
            assert len(rows) == len(table["ages"])
            assert all(len(row) == len(table["weights"][sex]) for row in rows)
            assert all(0.2 < factor < 2 for row in rows for factor in row)
