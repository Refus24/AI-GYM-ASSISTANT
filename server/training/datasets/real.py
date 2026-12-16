"""Real dataset: public Strong / Hevy exports of 7 lifters (sources in data/SOURCES.md)."""

import pandas as pd

from server.coach.config import LIFTERS_DIR as RAW

LB = 0.45359237


# ===== TRAINING STEP 1: READ THE REAL DATA =====
# The 7 files in data/lifters/ come from two gym apps (Strong and Hevy). Each app names its
# columns differently, so there is one reader per app. Both give back the SAME columns:
# lifter, date, exercise, set_type, weight_kg, reps  (one row = one set somebody really did).
def strong(path, lifter, unit):
    raw = pd.read_csv(path)  # open the CSV file
    # pounds are converted to kilograms so all 7 people are on the same scale
    weight_kg = pd.to_numeric(raw["Weight"], errors="coerce") * (LB if unit == "lb" else 1.0)
    return pd.DataFrame(
        {
            "lifter": lifter,
            "date": pd.to_datetime(raw["Date"], errors="coerce"),
            "exercise": raw["Exercise Name"].astype(str).str.strip(),
            "set_type": "normal",
            "weight_kg": weight_kg,
            "reps": pd.to_numeric(raw["Reps"], errors="coerce"),
        }
    )


def hevy(path, lifter, weight_col, unit, date_fmt=None):
    raw = pd.read_csv(path)
    if "start_time" not in raw.columns and "workout_start_time" in raw.columns:
        raw = raw.rename(columns={"workout_start_time": "start_time"})
    weight_kg = pd.to_numeric(raw[weight_col], errors="coerce") * (LB if unit == "lb" else 1.0)
    date = (
        pd.to_datetime(raw["start_time"], format=date_fmt, errors="coerce")
        if date_fmt
        else pd.to_datetime(raw["start_time"], errors="coerce")
    )
    return pd.DataFrame(
        {
            "lifter": lifter,
            "date": date,
            "exercise": raw["exercise_title"].astype(str).str.strip(),
            "set_type": raw["set_type"].astype(str).str.lower(),
            "weight_kg": weight_kg,
            "reps": pd.to_numeric(raw["reps"], errors="coerce"),
        }
    )


SOURCES = [
    (
        "L1",
        "Kaggle joep89/weightlifting (Strong app, lb)",
        lambda: strong(RAW / "L1_strong_lb.csv", "L1", "lb"),
    ),
    (
        "L2",
        "Kaggle varlopecar/all-time-hevy-workouts-23052025 (Hevy, kg)",
        lambda: hevy(RAW / "L2_hevy_kg.csv", "L2", "weight_kg", "kg", "%d %b %Y, %H:%M"),
    ),
    (
        "L3",
        "Kaggle tejaswinimukesh/hevy-app-workout-dataset-from-dumbbells-to-data (Hevy, lb)",
        lambda: hevy(
            RAW / "L3_hevy_lb.csv",
            "L3",
            "weight_lbs",
            "lb",
            "%d %b %Y, %H:%M",
        ),
    ),
    (
        "L4",
        "Kaggle aridoge13/high-intensity-strength-training-data (Hevy, kg)",
        lambda: hevy(RAW / "L4_hevy_kg.csv", "L4", "weight_kg", "kg", "%b %d, %Y, %I:%M %p"),
    ),
    (
        "L5",
        "Kaggle jollychappies/weight-training (Strong app, kg)",
        lambda: strong(RAW / "L5_strong_kg.csv", "L5", "kg"),
    ),
    (
        "L6",
        "Kaggle jg7fujhfydhgc/fitness-app-dataset (Hevy, kg)",
        lambda: hevy(
            RAW / "L6_hevy_kg.csv",
            "L6",
            "weight_kg",
            "kg",
            "%Y-%m-%d %H:%M:%S",
        ),
    ),
    (
        "L7",
        "GitHub AlexandrosKyriakakis/StrongAppAnalytics (Strong app, kg)",
        lambda: strong(RAW / "L7_strong_kg.csv", "L7", "kg"),
    ),
]


WARMUP = ["warmup", "warm_up", "warm up"]


def load_sets(report):
    # Reads all 7 files, removes bad rows, and writes how many rows were kept (the proof).
    """Working sets of all 7 lifters in the common format, with a line per source in the report."""
    frames = []
    for lifter, source, loader in SOURCES:
        sets = loader()
        rows_in_file = len(sets)
        sets = sets[~sets["set_type"].isin(WARMUP)]  # remove warm-up sets
        sets = sets.dropna(subset=["date", "weight_kg", "reps"])  # remove empty rows
        # remove impossible values: no weight, under 1 or over 50 reps, 500 kg or more
        sets = sets[
            (sets.weight_kg > 0) & (sets.reps >= 1) & (sets.reps <= 50) & (sets.weight_kg < 500)
        ]
        frames.append(sets)
        report.append(
            f"{lifter}  {source}: {rows_in_file} rows -> {len(sets)} working sets kept "
            f"({sets.exercise.nunique()} exercises, {sets.date.dt.date.nunique()} training days, "
            f"{sets.date.min():%Y-%m-%d} to {sets.date.max():%Y-%m-%d})"
        )
    return pd.concat(frames, ignore_index=True)  # one table with all sets of all 7 people
