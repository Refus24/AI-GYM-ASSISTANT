"""Synthetic dataset (weeks 2-4): simulated logbooks of 400 fictional lifters.

Generated, not measured. Kept so the old synthetic experiment can be re-run through the same
pipeline as the real data (``python server/training/pipeline.py --dataset synthetic``). Exercises and split
templates are read from data/catalogue/, the same files the backend and the app use.
"""

import csv
import math
import random
from collections import defaultdict

import pandas as pd

from server.coach import catalogue
from server.coach.config import RANDOM_SEED, RESULTS_DIR

DATA_DIR = RESULTS_DIR / "synthetic" / "generated"
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
LEVELS = ["beginner", "intermediate", "advanced"]
DAYS_BY_LEVEL = {"beginner": [2, 3, 3], "intermediate": [3, 4, 4, 5], "advanced": [5, 5, 6]}


def _num(x):
    v = float(x)
    return int(v) if v.is_integer() and "." not in str(x) else v


def _load_catalogue():
    """E[name] = (equipment, step, min, (ratios), female_factor, role, muscle);
    T[(level, day_type)] = exercises (day names repeat across levels); SPLITS."""
    e = {}
    for r in catalogue.exercises():
        e[r["exercise"]] = (
            r["equipment"],
            float(r["weight_step_kg"]),
            _num(r["min_weight_kg"]),
            (
                float(r["ratio_beginner"]),
                float(r["ratio_intermediate"]),
                float(r["ratio_advanced"]),
            ),
            float(r["female_factor"]),
            r["role"],
            r["muscle"],
        )
    t, splits = {}, defaultdict(dict)
    for r in catalogue.split_templates():
        if r["day_type"] != "Rest":
            t[(r["level"], r["day_type"])] = [x.strip() for x in r["exercises"].split("|")]
            splits[(r["level"], int(r["days_per_week"]))][DAYS.index(r["weekday"])] = r["day_type"]
    return e, t, dict(splits)


E, T, SPLITS = _load_catalogue()


def round_step(x, step, minimum):
    """Round to the machine's real weight step (half up); never below the minimum."""
    v = math.floor(x / step + 0.5) * step
    return max(float(minimum), round(v, 1))


def age_factor(age):
    """About 0.5% per year after 35, never below 0.8."""
    return max(0.8, 1.0 - 0.005 * max(0, age - 35))


def start_weight(ex, level, sex, age, body_kg):
    equip, step, minimum, ratios, f_factor = E[ex][:5]
    ratio = ratios[LEVELS.index(level)]
    sex_f = f_factor if sex == "F" else 1.0
    raw = body_kg * ratio * sex_f * age_factor(age) * 0.90  # week 1 starts at 90% of working weight
    return round_step(raw, step, minimum)


def make_profiles(n=400):
    rows = []
    for pid in range(1, n + 1):
        sex = random.choice(["M", "F"])
        age = random.randint(18, 58)
        if sex == "M":
            height = int(random.gauss(177, 7))
            bmi = random.uniform(20, 29)
        else:
            height = int(random.gauss(165, 6))
            bmi = random.uniform(19, 28)
        weight = round(bmi * (height / 100) ** 2, 1)
        years = random.choice([0.2, 0.5, 0.8, 1.2, 1.8, 2.5, 3.5, 5, 7])
        level = "beginner" if years < 1 else ("intermediate" if years < 3 else "advanced")
        days = random.choice(DAYS_BY_LEVEL[level])
        goal = random.choice(["muscle", "strength", "fat_loss"])
        rows.append(
            dict(
                profile_id=pid,
                sex=sex,
                age=age,
                height_cm=height,
                weight_kg=weight,
                years_training=years,
                level=level,
                days_per_week=days,
                goal=goal,
            )
        )
    return rows


def rep_range(role, goal, level):
    if level == "beginner":  # lighter loads and technique first
        return (8, 12) if goal == "strength" else (10, 15)
    if goal == "strength":
        return (4, 6) if role == "compound" else (8, 12)
    if goal == "fat_loss":
        return (10, 15)
    return (8, 12) if role == "compound" else (10, 15)


def set_count(level, role, position):
    """Sets for one exercise. position = 0 for the first (main) lift of the day."""
    if level == "beginner":
        return 3
    if level == "intermediate":
        return 4 if role == "compound" else 3
    return (5 if position == 0 else 4) if role == "compound" else 3  # advanced


def make_plan(p):
    rows = []
    split = SPLITS[(p["level"], p["days_per_week"])]
    for d, name in enumerate(DAYS):
        if d not in split:
            rows.append(
                dict(
                    profile_id=p["profile_id"],
                    day=name,
                    day_type="Rest",
                    exercise="",
                    equipment="",
                    muscle="",
                    sets="",
                    rep_min="",
                    rep_max="",
                    start_weight_kg="",
                    notes="Rest, or an easy 20-30 minute walk",
                )
            )
            continue
        tpl = split[d]
        for pos, ex in enumerate(T[(p["level"], tpl)]):
            equip, step, minimum, ratios, ff, role, muscle = E[ex]
            lo, hi = rep_range(role, p["goal"], p["level"])
            rows.append(
                dict(
                    profile_id=p["profile_id"],
                    day=name,
                    day_type=tpl,
                    exercise=ex,
                    equipment=equip,
                    muscle=muscle,
                    sets=set_count(p["level"], role, pos),
                    rep_min=lo,
                    rep_max=hi,
                    start_weight_kg=start_weight(
                        ex, p["level"], p["sex"], p["age"], p["weight_kg"]
                    ),
                    notes="",
                )
            )
    return rows


def reference_label(min_reps, avg_reps, rir, rep_min, rep_max):
    """Coach-style reference policy that creates the labels (synthetic ground truth)."""
    if min_reps >= rep_max and rir >= 1:
        return "increase"
    if avg_reps < rep_min - 1 or (rir == 0 and min_reps < rep_min):
        return "decrease"
    return "hold"


def simulate_sessions(p, plan_rows, weeks=12):
    """Simulate a lifter's logbook: real dates, missed days, a deload every 5th week for
    intermediate and advanced lifters, per-set reps. One row per exercise per session."""
    import datetime

    out = []
    ex_rows = [r for r in plan_rows if r["exercise"]]
    cap, load, at_weight = {}, {}, {}
    for r in ex_rows:
        cap[r["exercise"]] = r["start_weight_kg"] / 0.90 * random.uniform(0.88, 1.12)
        load[r["exercise"]] = float(r["start_weight_kg"])
        at_weight[r["exercise"]] = 0
    growth = {"beginner": 0.018, "intermediate": 0.008, "advanced": 0.003}[p["level"]]
    start = datetime.date(2025, 9, 1) + datetime.timedelta(days=7 * random.randint(0, 30))
    start -= datetime.timedelta(days=start.weekday())  # a Monday
    adherence = {"beginner": 0.86, "intermediate": 0.91, "advanced": 0.95}[p["level"]]
    deloads = p["level"] != "beginner"
    day_index = {d: i for i, d in enumerate(DAYS)}
    for w in range(1, weeks + 1):
        block = (w - 1) % 5 + 1  # week inside a 5-week block
        is_deload = deloads and block == 5
        missed_days = {
            d
            for d in sorted({r["day"] for r in ex_rows}, key=day_index.get)
            if random.random() > adherence
        }
        for r in ex_rows:
            if r["day"] in missed_days:
                continue
            ex = r["exercise"]
            equip, step, minimum, ratios, ff, role, muscle = E[ex]
            lo, hi = r["rep_min"], r["rep_max"]
            cap[ex] *= 1 + growth * random.uniform(0.3, 1.7)
            work = load[ex]
            if is_deload:
                work = round_step(load[ex] * 0.9, step, minimum)
            rel = work / cap[ex]
            base = hi + 2 - 9 * (rel - 0.8)
            sets = [max(1, int(round(random.gauss(base - i * 0.6, 1.0)))) for i in range(r["sets"])]
            sets = [min(s_, hi + 3) for s_ in sets]
            rir = max(0, min(4, int(round(random.gauss((1.2 - 3 * (rel - 0.85)), 0.8)))))
            mn, avg = min(sets), sum(sets) / len(sets)
            if block == 4 and deloads:
                label = "decrease"  # planned deload next week
            elif is_deload:
                label = "increase"  # back to the pre-deload weight
            else:
                label = reference_label(mn, avg, rir, lo, hi)
            if random.random() < 0.05:  # 5% coach disagreement noise
                label = random.choice(["increase", "hold", "decrease"])
            date = start + datetime.timedelta(days=7 * (w - 1) + day_index[r["day"]])
            out.append(
                dict(
                    profile_id=p["profile_id"],
                    date=date.isoformat(),
                    week=w,
                    weekday=r["day"],
                    week_in_block=block,
                    deload_week=int(is_deload),
                    sex=p["sex"],
                    age=p["age"],
                    body_kg=p["weight_kg"],
                    level=p["level"],
                    goal=p["goal"],
                    exercise=ex,
                    equipment=equip,
                    role=role,
                    weight_kg=work,
                    weight_to_body_ratio=round(work / p["weight_kg"], 3),
                    rep_min=lo,
                    rep_max=hi,
                    sets_done=len(sets),
                    reps_per_set="-".join(map(str, sets)),
                    min_reps=mn,
                    avg_reps=round(avg, 2),
                    rir=rir,
                    sessions_at_weight=at_weight[ex] + 1,
                    next_action=label,
                )
            )
            if is_deload:
                pass  # load stays at the pre-deload weight
            elif label == "increase":
                load[ex] = round_step(load[ex] + step, step, minimum)
                at_weight[ex] = 0
            elif label == "decrease":
                at_weight[ex] = 0  # next week is the deload; load itself is kept
            else:
                at_weight[ex] += 1
    return out


def generate(n_lifters=400, seed=RANDOM_SEED):
    """Write profiles.csv, weekly_plans.csv and session_logs.csv to data/results/synthetic/generated/."""
    random.seed(seed)
    profiles = make_profiles(n_lifters)
    plans, sessions = [], []
    for p in profiles:
        pr = make_plan(p)
        plans += pr
        sessions += simulate_sessions(p, pr)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    for name, rows in (("profiles", profiles), ("weekly_plans", plans), ("session_logs", sessions)):
        with open(DATA_DIR / f"{name}.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)
    return len(profiles), len(sessions)


def load_sets(report):
    """All simulated working sets in the common format (lifter, date, exercise, set_type, weight_kg, reps)."""
    path = DATA_DIR / "session_logs.csv"
    if not path.exists():
        n, s = generate()
        report.append(
            f"generated synthetic data: {n} lifters, {s} session rows (seed {RANDOM_SEED})"
        )
    logs = pd.read_csv(path)
    reps = logs.reps_per_set.astype(str).str.split("-")
    sets = logs.assign(reps=reps).explode("reps")
    out = pd.DataFrame(
        {
            "lifter": "S" + sets.profile_id.astype(str),
            "date": pd.to_datetime(sets.date),
            "exercise": sets.exercise,
            "set_type": "normal",
            "weight_kg": sets.weight_kg.astype(float),
            "reps": pd.to_numeric(sets.reps, errors="coerce"),
        }
    ).reset_index(drop=True)
    report.append(
        f"synthetic: {len(logs)} session rows -> {len(out)} sets from {out.lifter.nunique()} simulated lifters"
    )
    return out
