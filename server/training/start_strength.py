"""Learns how strength changes with age and body weight, from real competition results.

The app uses it for the START weight of an exercise, before the user has logged anything. It is a
second, separate model: the coach that suggests the next weight (coach_model.joblib) is not touched.

Data:  OpenPowerlifting (https://www.openpowerlifting.org), public domain. The first competition of
       each lifter, without support gear. Download openpowerlifting-latest.zip (165 MB) from
       https://openpowerlifting.gitlab.io/opl-csv/bulk-csv.html
Run:   python -m server.training.start_strength path/to/openpowerlifting-latest.zip
Makes: data/results/real/start_strength.txt and app/src/data/strength.js (the table the app reads)
"""

import json
import sys
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, SplineTransformer

ROOT = Path(__file__).resolve().parents[2]
LIFTS = {"squat": "Best3SquatKg", "bench": "Best3BenchKg", "deadlift": "Best3DeadliftKg"}
# The app's strength ratios stay as they are for this person; the model says how others differ.
REFERENCE = {"M": (30, 80), "F": (30, 65)}
AGES = [14, 16, 18, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80]
WEIGHTS = {
    "M": [50, 60, 70, 80, 90, 100, 110, 120, 140, 160],
    "F": [40, 50, 60, 65, 70, 80, 90, 100, 120],
}


def read_first_meets(path):
    """One row per lifter: the first competition without support gear."""
    archive = zipfile.ZipFile(path)
    name = next(n for n in archive.namelist() if n.endswith(".csv"))
    columns = ["Name", "Sex", "Equipment", "Age", "BodyweightKg", "Date", *LIFTS.values()]
    df = pd.read_csv(archive.open(name), usecols=columns, low_memory=False)
    df = df[(df.Equipment == "Raw") & df.Sex.isin(["M", "F"])]
    df = df[df.Age.between(13, 85) & df.BodyweightKg.between(38, 180)]
    return df.sort_values("Date").drop_duplicates("Name")


def smooth_model():
    """A smooth curve over age and body weight that lets both work together."""
    return make_pipeline(
        SplineTransformer(n_knots=7, degree=3, extrapolation="linear"),
        PolynomialFeatures(2, interaction_only=True, include_bias=False),
        RidgeCV(alphas=[0.1, 1, 10]),
    )


def tree_model():
    return HistGradientBoostingRegressor(loss="absolute_error", max_iter=200, random_state=0)


def old_rule(x):
    """The app's rule until now: straight line in body weight, minus 0.5 % a year after 35 (at most 20 %)."""
    return x[:, 1] * np.maximum(0.8, 1 - 0.005 * np.maximum(0, x[:, 0] - 35))


def error(real, predicted):
    """Mean absolute error in percent of the real lift."""
    return float(np.mean(np.abs(predicted - real) / real) * 100)


def main(path):
    df = read_first_meets(path)
    lines = [f"First competitions without gear: {len(df):,} lifters", ""]
    lines.append(
        "Mean error on 25 % of the lifters, never seen in training (percent of the real lift)"
    )
    lines.append(
        f"{'':12}{'lifters':>9}{'old rule':>10}{'trees':>8}{'smooth':>8}{'old, 50+':>10}{'smooth, 50+':>13}{'old, 110 kg+':>14}{'smooth, 110 kg+':>17}"
    )
    table = {}
    for sex, (age0, weight0) in REFERENCE.items():
        for lift, column in LIFTS.items():
            part = df[(df.Sex == sex) & (df[column] > 0)]
            x = part[["Age", "BodyweightKg"]].to_numpy(float)
            y = part[column].to_numpy(float)
            x_train, x_test, y_train, y_test = train_test_split(
                x, y, test_size=0.25, random_state=0
            )
            # the old rule gets its best possible factor, so the comparison is fair
            scale = np.median(y_train / old_rule(x_train))
            old = old_rule(x_test) * scale
            trees = np.exp(tree_model().fit(x_train, np.log(y_train)).predict(x_test))
            smooth = np.exp(smooth_model().fit(x_train, np.log(y_train)).predict(x_test))
            older, heavy = x_test[:, 0] >= 50, x_test[:, 1] >= 110
            lines.append(
                f"{sex} {lift:10}{len(part):9,}{error(y_test, old):10.1f}{error(y_test, trees):8.1f}{error(y_test, smooth):8.1f}"
                f"{error(y_test[older], old[older]):10.1f}{error(y_test[older], smooth[older]):13.1f}"
                f"{error(y_test[heavy], old[heavy]):14.1f}{error(y_test[heavy], smooth[heavy]):17.1f}"
            )
            final = smooth_model().fit(x, np.log(y))  # the app's table uses all lifters
            grid = np.array([[a, w] for a in AGES for w in WEIGHTS[sex]], float)
            factor = np.exp(final.predict(grid) - final.predict([[age0, weight0]])[0])
            table.setdefault(sex, {})[lift] = factor.reshape(len(AGES), -1).round(3).tolist()
    lines += [
        "",
        "Factor for a man of 80 kg by age, and for a man of 30 by body weight (1 = 30 years, 80 kg)",
    ]
    for lift in LIFTS:
        rows = table["M"][lift]
        column, row = WEIGHTS["M"].index(80), AGES.index(30)
        lines.append(
            f"{lift:10} age    "
            + "  ".join(f"{a}:{rows[i][column]:.2f}" for i, a in enumerate(AGES))
        )
        lines.append(
            f"{'':10} weight "
            + "  ".join(f"{w}:{rows[row][j]:.2f}" for j, w in enumerate(WEIGHTS["M"]))
        )
    result = {
        "ages": AGES,
        "weights": WEIGHTS,
        "reference": {s: w for s, (_, w) in REFERENCE.items()},
        "factor": table,
    }
    (ROOT / "data/results/real/start_strength.txt").write_text(
        "\n".join(lines) + "\n", encoding="utf-8"
    )
    script = (
        "// GENERATED by server/training/start_strength.py from OpenPowerlifting results. Do not edit by hand.\n"
        "// factor[sex][lift][age][body weight]: strength compared with a 30-year-old man of 80 kg / woman of 65 kg\n"
        f"export const STRENGTH = {json.dumps(result)};\n"
    )
    (ROOT / "app/src/data/strength.js").write_text(script, encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main(sys.argv[1])
