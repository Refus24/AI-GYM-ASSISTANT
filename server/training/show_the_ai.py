"""Shows, in the terminal, what the AI was trained on, what it is and how it answers.

    npm run show

Everything printed is read or calculated now, from the files in data/. Nothing is typed in,
except the four example workouts at the bottom (change them to try other cases).
"""

import json

import pandas as pd

from server.api.inference import MODEL, MODEL_INFO, recommend
from server.api.validation import RecommendRequest
from server.coach.config import LABELLED_DIR, RESULTS_DIR
from server.coach.features import NUMERIC
from server.training.datasets import real


def title(text):
    print(f"\n{'=' * 78}\n{text}\n{'=' * 78}")


def show_data():
    title("1. THE DATA THE AI WAS TRAINED ON (read now from data/lifters/)")
    report: list[str] = []
    sets = real.load_sets(report)
    print("\n".join(report))
    print(f"\nTOTAL: {len(sets)} real sets from {sets.lifter.nunique()} people")


def show_labels():
    title("2. THE LABELLED EXAMPLES (data/labelled/real_labelled_examples.csv)")
    table = pd.read_csv(LABELLED_DIR / "real_labelled_examples.csv")
    print(f"{len(table)} labelled examples. How many of each label:")
    for name, count in table.LABEL.value_counts().items():
        print(f"  {name:<9} {count:>5}  ({count / len(table):.0%})")
    print("\nOne real example of each label:")
    bench = table[table.exercise == "Bench Press (Barbell)"]
    for name in ("INCREASE", "HOLD", "DECREASE"):
        row = bench[bench.LABEL.eq(name)].iloc[0]
        print(
            f"  [{name}] person {row.person}, {row.exercise}, {row.date}: "
            f"{row.weight_kg:g} kg, reps {row.reps_in_each_set}\n      {row.why_this_label}"
        )


def show_model():
    title("3. WHAT TYPE OF AI IT IS (read now from data/model/coach_model.joblib)")
    if MODEL is None:
        print(MODEL_INFO)
        return
    forest = MODEL.named_steps["model"]
    print("Supervised machine learning, classification (3 possible answers).")
    print(
        f"Algorithm: {type(forest).__name__} (scikit-learn). Not a chat AI, not a neural network."
    )
    print(f"Trees: {len(forest.estimators_)}, maximum depth: {forest.max_depth}")
    print(f"Inputs: {len(NUMERIC)} numbers + the type of equipment")
    print(f"Answers: {', '.join(forest.classes_)}")


def session(day, weight, reps):
    return {"day": day, "weight": weight, "reps": reps, "sets_total": len(reps)}


# Example workouts written by hand to try the model: (title, weight today, reps today, earlier sessions)
CASES = [
    (
        "Strong, and the weight has been going up",
        65,
        [10, 10, 10],
        [session(0, 57.5, [10, 10, 9]), session(4, 60, [10, 9, 9]), session(8, 62.5, [10, 10, 9])],
    ),
    (
        "Too heavy, far below the range",
        80,
        [4, 3, 2],
        [session(0, 70, [8, 8, 8]), session(4, 72.5, [8, 8, 8]), session(8, 75, [8, 7, 7])],
    ),
    (
        "A normal day, same as before",
        60,
        [8, 8, 7],
        [session(0, 57.5, [8, 8, 8]), session(4, 60, [8, 7, 7]), session(8, 60, [8, 8, 7])],
    ),
    (
        "A bad day, sets fell below the range",
        70,
        [5, 4, 3],
        [session(0, 65, [8, 8, 8]), session(4, 67.5, [8, 8, 7]), session(8, 70, [7, 6, 6])],
    ),
    ("First time ever, no history", 40, [12, 12, 12], []),
]


def show_reactions():
    title("4. HOW THE AI REACTS (the same code the app's server runs)")
    print("Exercise: Bench Press (Barbell), target 3 sets of 6-10 reps")
    for name, weight, reps, history in CASES:
        answer = recommend(
            RecommendRequest("Bench Press (Barbell)", weight, reps, 6, 10, 3, history=history)
        )
        coach = answer["coach"] or {}
        print(f"\n> {name}: today {weight} kg, reps {reps}, {len(history)} earlier sessions")
        chances = coach.get("probabilities", {})
        if chances:
            print("  AI chances: " + ", ".join(f"{k} {v:.0%}" for k, v in chances.items()))
        if coach.get("guard"):
            print(f"  Safety rule stepped in: {coach['guard']}")
        print(f"  ANSWER: {answer['action'].upper()} -> {answer['suggested_weight']} kg")


def show_quality():
    title("5. IS IT GOOD ENOUGH? (tested on people the model had never seen)")
    results = json.loads((RESULTS_DIR / "real" / "results.json").read_text())
    wanted = ("AI coach", "baseline")
    for row in results["results"]:
        if row["method"].startswith(wanted):
            print(f"  {row['method']:<42} accuracy {row['accuracy']:.1%}")
    print(
        "\nIt is better than the simple rules, but it is right only about half of the time.\n"
        "So it gives a suggestion, the safety rules check it, and the person decides."
    )


def main():
    show_data()
    show_labels()
    show_model()
    show_reactions()
    show_quality()


if __name__ == "__main__":
    main()
