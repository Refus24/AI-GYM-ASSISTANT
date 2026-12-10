"""data/catalogue/ is the only copy of the catalogue; the app's file is generated from it."""

from gymcoach import catalogue
from gymcoach.config import ROOT


def test_app_catalogue_is_up_to_date():
    generated = (ROOT / "app" / "src" / "data" / "catalogue.js").read_text(encoding="utf-8")
    assert generated == catalogue.app_catalogue_js(), "run: python run.py catalogue"


def test_no_other_copies_of_the_catalogue():
    copies = [
        p
        for name in ("exercise_catalogue.csv", "foods.csv", "split_templates.csv")
        for p in ROOT.rglob(name)
        if "node_modules" not in p.parts and ".venv" not in p.parts
    ]
    assert sorted(p.parent.relative_to(ROOT).as_posix() for p in copies) == ["data/catalogue"] * 3


def test_templates_only_use_known_exercises():
    names = set(catalogue.exercise_by_name())
    for row in catalogue.split_templates():
        for ex in filter(None, (x.strip() for x in row["exercises"].split("|"))):
            assert ex in names, ex
