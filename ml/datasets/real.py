"""Real dataset: public Strong / Hevy exports of 7 lifters (sources in data/SOURCES.md)."""

import pandas as pd

from gymcoach.config import LIFTERS_DIR as RAW

LB = 0.45359237


def strong(path, lifter, unit):
    d = pd.read_csv(path)
    w = pd.to_numeric(d["Weight"], errors="coerce") * (LB if unit == "lb" else 1.0)
    return pd.DataFrame(
        {
            "lifter": lifter,
            "date": pd.to_datetime(d["Date"], errors="coerce"),
            "exercise": d["Exercise Name"].astype(str).str.strip(),
            "set_type": "normal",
            "weight_kg": w,
            "reps": pd.to_numeric(d["Reps"], errors="coerce"),
        }
    )


def hevy(path, lifter, weight_col, unit, date_fmt=None):
    d = pd.read_csv(path)
    if "start_time" not in d.columns and "workout_start_time" in d.columns:
        d = d.rename(columns={"workout_start_time": "start_time"})
    w = pd.to_numeric(d[weight_col], errors="coerce") * (LB if unit == "lb" else 1.0)
    date = (
        pd.to_datetime(d["start_time"], format=date_fmt, errors="coerce")
        if date_fmt
        else pd.to_datetime(d["start_time"], errors="coerce")
    )
    return pd.DataFrame(
        {
            "lifter": lifter,
            "date": date,
            "exercise": d["exercise_title"].astype(str).str.strip(),
            "set_type": d["set_type"].astype(str).str.lower(),
            "weight_kg": w,
            "reps": pd.to_numeric(d["reps"], errors="coerce"),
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
    """Working sets of all 7 lifters in the common format, with a line per source in the report."""
    frames = []
    for lid, desc, loader in SOURCES:
        d = loader()
        n0 = len(d)
        d = d[~d["set_type"].isin(WARMUP)]
        d = d.dropna(subset=["date", "weight_kg", "reps"])
        d = d[(d.weight_kg > 0) & (d.reps >= 1) & (d.reps <= 50) & (d.weight_kg < 500)]
        frames.append(d)
        report.append(
            f"{lid}  {desc}: {n0} rows -> {len(d)} working sets kept "
            f"({d.exercise.nunique()} exercises, {d.date.dt.date.nunique()} training days, "
            f"{d.date.min():%Y-%m-%d} to {d.date.max():%Y-%m-%d})"
        )
    return pd.concat(frames, ignore_index=True)
