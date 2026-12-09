"""
AI Gym Assistant - step 1 of the real-data pipeline.

Reads REAL workout exports that people published (Kaggle + GitHub, see SOURCES.md), puts them
in one format, keeps only working sets, and builds one training example per
(lifter, exercise, session):  what the lifter did today  ->  what they did next session.

Run from this folder:   python prepare_real_data.py
Writes:
  output/real_sets.csv       every kept set, one format (lifter, date, exercise, weight_kg, reps)
  output/real_sessions.csv   one row per lifter + exercise + day (top weight and its reps)
  output/real_examples.csv   features + label (decrease / hold / increase) used for training
  output/data_report.txt     what was kept and dropped, per source
"""
import os
import sys
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backend"))  # ONE shared feature file: backend/coach_features.py
from coach_features import features, label  # noqa: E402

RAW = os.path.join(HERE, "raw")
OUT = os.path.join(HERE, "output")
os.makedirs(OUT, exist_ok=True)
LB = 0.45359237
MAX_GAP_DAYS = 28          # a "next session" more than 4 weeks later is not a coaching decision


def strong(path, lifter, unit):
    d = pd.read_csv(path)
    w = pd.to_numeric(d["Weight"], errors="coerce") * (LB if unit == "lb" else 1.0)
    return pd.DataFrame({"lifter": lifter, "date": pd.to_datetime(d["Date"], errors="coerce"),
                         "exercise": d["Exercise Name"].astype(str).str.strip(),
                         "set_type": "normal", "weight_kg": w,
                         "reps": pd.to_numeric(d["Reps"], errors="coerce")})


def hevy(path, lifter, weight_col, unit, date_fmt=None):
    d = pd.read_csv(path)
    if "start_time" not in d.columns and "workout_start_time" in d.columns:
        d = d.rename(columns={"workout_start_time": "start_time"})
    w = pd.to_numeric(d[weight_col], errors="coerce") * (LB if unit == "lb" else 1.0)
    date = pd.to_datetime(d["start_time"], format=date_fmt, errors="coerce") if date_fmt else pd.to_datetime(d["start_time"], errors="coerce")
    return pd.DataFrame({"lifter": lifter, "date": date, "exercise": d["exercise_title"].astype(str).str.strip(),
                         "set_type": d["set_type"].astype(str).str.lower(), "weight_kg": w,
                         "reps": pd.to_numeric(d["reps"], errors="coerce")})


SOURCES = [
    ("L1", "Kaggle joep89/weightlifting (Strong app, lb)", lambda: strong(f"{RAW}/kaggle_joep89_weightlifting/weightlifting_721_workouts.csv", "L1", "lb")),
    ("L2", "Kaggle varlopecar/all-time-hevy-workouts-23052025 (Hevy, kg)", lambda: hevy(f"{RAW}/kaggle_varlopecar_hevy/Hevy Workouts.csv", "L2", "weight_kg", "kg", "%d %b %Y, %H:%M")),
    ("L3", "Kaggle tejaswinimukesh/hevy-app-workout-dataset-from-dumbbells-to-data (Hevy, lb)", lambda: hevy(f"{RAW}/kaggle_tejaswinimukesh_hevy/Hevy_workouts_log_100_weeks.csv", "L3", "weight_lbs", "lb", "%d %b %Y, %H:%M")),
    ("L4", "Kaggle aridoge13/high-intensity-strength-training-data (Hevy, kg)", lambda: hevy(f"{RAW}/kaggle_aridoge13_hit/cleaned_workouts.csv", "L4", "weight_kg", "kg", "%b %d, %Y, %I:%M %p")),
    ("L5", "Kaggle jollychappies/weight-training (Strong app, kg)", lambda: strong(f"{RAW}/kaggle_jollychappies_weight_training/strong.csv", "L5", "kg")),
    ("L6", "Kaggle jg7fujhfydhgc/fitness-app-dataset (Hevy, kg)", lambda: hevy(f"{RAW}/kaggle_jg7fujhfydhgc_fitness_app/kaggle_flattened_sets.csv", "L6", "weight_kg", "kg", "%Y-%m-%d %H:%M:%S")),
    ("L7", "GitHub AlexandrosKyriakakis/StrongAppAnalytics (Strong app, kg)", lambda: strong(f"{RAW}/github_alexandros_strong.csv", "L7", "kg")),
]


def main():
    report = []
    frames = []
    for lid, desc, loader in SOURCES:
        d = loader()
        n0 = len(d)
        d = d[~d["set_type"].isin(["warmup", "warm_up", "warm up"])]
        d = d.dropna(subset=["date", "weight_kg", "reps"])
        d = d[(d.weight_kg > 0) & (d.reps >= 1) & (d.reps <= 50) & (d.weight_kg < 500)]
        frames.append(d)
        report.append(f"{lid}  {desc}: {n0} rows -> {len(d)} working sets kept "
                      f"({d.exercise.nunique()} exercises, {d.date.dt.date.nunique()} training days, "
                      f"{d.date.min():%Y-%m-%d} to {d.date.max():%Y-%m-%d})")
    sets = pd.concat(frames, ignore_index=True)
    sets["day"] = sets["date"].dt.normalize()
    sets.to_csv(f"{OUT}/real_sets.csv", index=False)

    # one row per lifter + exercise + day: the top working weight and the reps done at it
    rows = []
    for (lid, ex, day), g in sets.groupby(["lifter", "exercise", "day"], sort=True):
        top = g.weight_kg.max()
        at_top = g[(g.weight_kg - top).abs() < 0.25].reps.astype(int).tolist()
        rows.append({"lifter": lid, "exercise": ex, "day": day, "weight": round(float(top), 2),
                     "reps": at_top, "sets_total": len(g)})
    sess = pd.DataFrame(rows).sort_values(["lifter", "exercise", "day"])
    sess.to_csv(f"{OUT}/real_sessions.csv", index=False)

    # training examples: features from today and earlier, label from the next session
    ex_rows = []
    for (lid, ex), g in sess.groupby(["lifter", "exercise"], sort=False):
        g = g.reset_index(drop=True)
        hist = [{"day": (r.day - g.day[0]).days, "weight": r.weight, "reps": r.reps, "sets_total": r.sets_total} for r in g.itertuples()]
        for i in range(len(hist) - 1):
            gap = hist[i + 1]["day"] - hist[i]["day"]
            if gap > MAX_GAP_DAYS or gap <= 0:
                continue
            f = features(hist[: i + 1], ex)
            f.update(lifter=lid, exercise=ex, date=g.day[i].date().isoformat(), next_weight=hist[i + 1]["weight"],
                     next_action=label(hist[i]["weight"], hist[i + 1]["weight"]))
            ex_rows.append(f)
    exm = pd.DataFrame(ex_rows)
    exm.to_csv(f"{OUT}/real_examples.csv", index=False)

    report.append("")
    report.append(f"TOTAL: {len(sets)} working sets, {len(sess)} exercise sessions, {len(exm)} training examples "
                  f"from {exm.lifter.nunique()} real lifters")
    report.append("Examples per lifter: " + exm.lifter.value_counts().sort_index().to_dict().__repr__())
    report.append("Label share (what lifters did next session): " + exm.next_action.value_counts(normalize=True).round(3).to_dict().__repr__())
    open(f"{OUT}/data_report.txt", "w").write("\n".join(report) + "\n")
    print("\n".join(report))


if __name__ == "__main__":
    main()
