"""
generate_data.py  -  AI Gym Assistant (Intro to AI course project)

Creates SYNTHETIC and ESTIMATED data. It is NOT measured from real lifters.

What it builds (folder data/):
  profiles.csv            400 fictional lifters
  exercise_catalogue.csv  ~50 exercises and machines, weight step, strength ratios used
  split_templates.csv     the Monday-Sunday split for each level and number of days
  weekly_plans.csv        a full Monday-Sunday plan for every lifter (sets, reps, start weight)
  session_logs.csv        12 weeks of simulated sessions used to train the model
  foods.csv               ~210 foods, approximate values per 100 g (beans included)

Start weights = body weight x strength ratio for the level x sex factor x age factor x 0.90,
rounded to the real step of the equipment. The ratios are my own rough estimates for a demo.
Food values are approximate (general nutrition-table values). Verify them against USDA FoodData
Central or your national food database before you cite them as facts.

Run:  python generate_data.py
"""
import csv
import math
import os
import random

SEED = 42
random.seed(SEED)
OUT = "data"
os.makedirs(OUT, exist_ok=True)

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
LEVELS = ["beginner", "intermediate", "advanced"]

# name: (equipment, step_kg, min_kg, male ratios [beginner, intermediate, advanced] x body weight,
#        female_factor, role, muscle)
# Weight is per hand for dumbbells and per side for cable fly / cable lateral raise.
E = {
    # chest
    "Barbell Bench Press":      ("barbell", 2.5, 20, (0.50, 0.80, 1.10), 0.55, "compound", "chest"),
    "Incline Barbell Press":    ("barbell", 2.5, 20, (0.40, 0.65, 0.90), 0.55, "compound", "chest"),
    "Incline Dumbbell Press":   ("dumbbell", 2.0, 4, (0.18, 0.30, 0.42), 0.55, "compound", "chest"),
    "Dumbbell Bench Press":     ("dumbbell", 2.0, 4, (0.20, 0.34, 0.48), 0.55, "compound", "chest"),
    "Chest Press Machine":      ("machine", 5.0, 10, (0.40, 0.65, 0.90), 0.60, "compound", "chest"),
    "Smith Machine Bench Press": ("smith", 2.5, 15, (0.40, 0.70, 1.00), 0.55, "compound", "chest"),
    "Cable Fly":                ("cable", 2.5, 2.5, (0.08, 0.14, 0.22), 0.60, "isolation", "chest"),
    "Pec Deck":                 ("machine", 5.0, 5, (0.25, 0.40, 0.55), 0.65, "isolation", "chest"),
    # back
    "Lat Pulldown":             ("cable", 5.0, 10, (0.45, 0.70, 0.95), 0.65, "compound", "back"),
    "Seated Cable Row":         ("cable", 5.0, 10, (0.40, 0.65, 0.90), 0.65, "compound", "back"),
    "Barbell Row":              ("barbell", 2.5, 20, (0.40, 0.65, 0.90), 0.60, "compound", "back"),
    "T-Bar Row":                ("plate_loaded", 5.0, 10, (0.35, 0.60, 0.85), 0.65, "compound", "back"),
    "Chest-Supported Row Machine": ("machine", 5.0, 10, (0.40, 0.65, 0.90), 0.65, "compound", "back"),
    "Single-Arm Dumbbell Row":  ("dumbbell", 2.0, 4, (0.20, 0.35, 0.50), 0.65, "compound", "back"),
    "Straight-Arm Pulldown":    ("cable", 2.5, 5, (0.15, 0.25, 0.35), 0.65, "isolation", "back"),
    "Conventional Deadlift":    ("barbell", 2.5, 20, (0.80, 1.20, 1.70), 0.75, "compound", "back/legs"),
    # shoulders
    "Overhead Press":           ("barbell", 2.5, 20, (0.30, 0.50, 0.70), 0.55, "compound", "shoulders"),
    "Dumbbell Shoulder Press":  ("dumbbell", 2.0, 4, (0.15, 0.26, 0.36), 0.55, "compound", "shoulders"),
    "Shoulder Press Machine":   ("machine", 5.0, 10, (0.30, 0.50, 0.70), 0.60, "compound", "shoulders"),
    "Lateral Raise":            ("dumbbell", 1.0, 2, (0.04, 0.07, 0.10), 0.65, "isolation", "shoulders"),
    "Cable Lateral Raise":      ("cable", 2.5, 2.5, (0.04, 0.07, 0.10), 0.65, "isolation", "shoulders"),
    "Rear Delt Fly Machine":    ("machine", 5.0, 5, (0.20, 0.32, 0.45), 0.65, "isolation", "shoulders"),
    "Face Pull":                ("cable", 2.5, 5, (0.12, 0.20, 0.30), 0.65, "isolation", "shoulders"),
    # arms
    "Dumbbell Curl":            ("dumbbell", 2.0, 4, (0.10, 0.17, 0.25), 0.60, "isolation", "biceps"),
    "Hammer Curl":              ("dumbbell", 2.0, 4, (0.11, 0.19, 0.27), 0.60, "isolation", "biceps"),
    "EZ-Bar Curl":              ("barbell", 2.5, 10, (0.20, 0.32, 0.45), 0.60, "isolation", "biceps"),
    "Preacher Curl Machine":    ("machine", 5.0, 5, (0.20, 0.32, 0.45), 0.65, "isolation", "biceps"),
    "Cable Curl":               ("cable", 2.5, 5, (0.20, 0.32, 0.45), 0.65, "isolation", "biceps"),
    "Triceps Pushdown":         ("cable", 2.5, 5, (0.20, 0.32, 0.45), 0.60, "isolation", "triceps"),
    "Overhead Triceps Extension": ("cable", 2.5, 5, (0.15, 0.25, 0.35), 0.60, "isolation", "triceps"),
    "Skull Crusher":            ("barbell", 2.5, 10, (0.18, 0.30, 0.42), 0.60, "isolation", "triceps"),
    "Triceps Dip Machine":      ("machine", 5.0, 10, (0.30, 0.50, 0.70), 0.60, "compound", "triceps"),
    # legs
    "Back Squat":               ("barbell", 2.5, 20, (0.60, 1.00, 1.40), 0.75, "compound", "quads"),
    "Smith Machine Squat":      ("smith", 2.5, 15, (0.50, 0.90, 1.30), 0.75, "compound", "quads"),
    "Goblet Squat":             ("dumbbell", 2.0, 4, (0.20, 0.30, 0.40), 0.75, "compound", "quads"),
    "Hack Squat":               ("plate_loaded", 5.0, 10, (0.50, 0.90, 1.30), 0.75, "compound", "quads"),
    "Leg Press":                ("plate_loaded", 5.0, 20, (0.90, 1.60, 2.40), 0.80, "compound", "quads"),
    "Bulgarian Split Squat":    ("dumbbell", 2.0, 4, (0.12, 0.22, 0.32), 0.75, "compound", "quads"),
    "Romanian Deadlift":        ("barbell", 2.5, 20, (0.50, 0.85, 1.25), 0.75, "compound", "hamstrings"),
    "Seated Leg Curl":          ("machine", 5.0, 5, (0.25, 0.40, 0.55), 0.75, "isolation", "hamstrings"),
    "Lying Leg Curl":           ("machine", 5.0, 5, (0.25, 0.40, 0.55), 0.75, "isolation", "hamstrings"),
    "Leg Extension":            ("machine", 5.0, 5, (0.30, 0.50, 0.70), 0.75, "isolation", "quads"),
    "Hip Thrust":               ("barbell", 2.5, 20, (0.50, 1.00, 1.60), 0.90, "compound", "glutes"),
    "Hip Abduction Machine":    ("machine", 5.0, 10, (0.35, 0.60, 0.85), 0.90, "isolation", "glutes"),
    "Glute Kickback Machine":   ("machine", 5.0, 5, (0.15, 0.30, 0.45), 0.90, "isolation", "glutes"),
    "Standing Calf Raise Machine": ("machine", 5.0, 10, (0.50, 0.90, 1.30), 0.80, "isolation", "calves"),
    "Seated Calf Raise Machine": ("machine", 5.0, 5, (0.25, 0.45, 0.65), 0.80, "isolation", "calves"),
    # core
    "Cable Crunch":             ("cable", 5.0, 5, (0.30, 0.50, 0.70), 0.70, "isolation", "core"),
    "Ab Crunch Machine":        ("machine", 5.0, 5, (0.25, 0.40, 0.55), 0.75, "isolation", "core"),
}

# ----------------------------------------------------------------------------------------------
# Day templates (what is trained on a day)
T = {
    # beginner: machines and simple lifts, 6 exercises, full body
    "Full body A": ["Leg Press", "Chest Press Machine", "Lat Pulldown", "Shoulder Press Machine",
                    "Seated Leg Curl", "Cable Crunch"],
    "Full body B": ["Goblet Squat", "Incline Dumbbell Press", "Seated Cable Row", "Leg Extension",
                    "Dumbbell Curl", "Triceps Pushdown"],
    "Full body C": ["Smith Machine Squat", "Pec Deck", "Chest-Supported Row Machine",
                    "Rear Delt Fly Machine", "Standing Calf Raise Machine", "Ab Crunch Machine"],
    # intermediate: free weights plus machines, 6-7 exercises
    "Push": ["Barbell Bench Press", "Incline Dumbbell Press", "Dumbbell Shoulder Press", "Cable Fly",
             "Lateral Raise", "Triceps Pushdown", "Overhead Triceps Extension"],
    "Pull": ["Barbell Row", "Lat Pulldown", "Seated Cable Row", "Face Pull", "EZ-Bar Curl", "Hammer Curl"],
    "Legs": ["Back Squat", "Romanian Deadlift", "Leg Press", "Lying Leg Curl", "Leg Extension",
             "Standing Calf Raise Machine"],
    "Upper A": ["Barbell Bench Press", "Lat Pulldown", "Dumbbell Shoulder Press", "Seated Cable Row",
                "Triceps Pushdown", "Dumbbell Curl", "Face Pull"],
    "Lower A": ["Back Squat", "Romanian Deadlift", "Leg Press", "Seated Leg Curl",
                "Standing Calf Raise Machine", "Cable Crunch"],
    "Upper B": ["Incline Dumbbell Press", "T-Bar Row", "Overhead Press", "Cable Fly", "Lateral Raise",
                "Overhead Triceps Extension", "Hammer Curl"],
    "Lower B": ["Hack Squat", "Hip Thrust", "Bulgarian Split Squat", "Lying Leg Curl", "Leg Extension",
                "Seated Calf Raise Machine"],
    # advanced: more volume, 7 exercises
    "Push A": ["Barbell Bench Press", "Incline Dumbbell Press", "Overhead Press", "Cable Fly",
               "Lateral Raise", "Triceps Pushdown", "Overhead Triceps Extension"],
    "Push B": ["Incline Barbell Press", "Dumbbell Bench Press", "Dumbbell Shoulder Press", "Pec Deck",
               "Cable Lateral Raise", "Skull Crusher", "Triceps Dip Machine"],
    "Pull A": ["Conventional Deadlift", "Barbell Row", "Lat Pulldown", "Seated Cable Row", "Face Pull",
               "EZ-Bar Curl", "Hammer Curl"],
    "Pull B": ["T-Bar Row", "Single-Arm Dumbbell Row", "Straight-Arm Pulldown", "Rear Delt Fly Machine",
               "Preacher Curl Machine", "Cable Curl", "Lat Pulldown"],
    "Legs A": ["Back Squat", "Romanian Deadlift", "Leg Press", "Lying Leg Curl", "Leg Extension",
               "Standing Calf Raise Machine", "Cable Crunch"],
    "Legs B": ["Hack Squat", "Hip Thrust", "Bulgarian Split Squat", "Seated Leg Curl",
               "Hip Abduction Machine", "Seated Calf Raise Machine", "Ab Crunch Machine"],
    "Upper (adv)": ["Incline Barbell Press", "T-Bar Row", "Dumbbell Shoulder Press",
                    "Single-Arm Dumbbell Row", "Cable Lateral Raise", "Preacher Curl Machine", "Skull Crusher"],
}

# (level, days per week) -> {weekday index: template}. Days not listed are rest days.
SPLITS = {
    ("beginner", 2): {0: "Full body A", 3: "Full body B"},
    ("beginner", 3): {0: "Full body A", 2: "Full body B", 4: "Full body C"},
    ("intermediate", 3): {0: "Push", 2: "Pull", 4: "Legs"},
    ("intermediate", 4): {0: "Upper A", 1: "Lower A", 3: "Upper B", 4: "Lower B"},
    ("intermediate", 5): {0: "Push", 1: "Pull", 2: "Legs", 4: "Upper A", 5: "Lower A"},
    ("advanced", 5): {0: "Push A", 1: "Pull A", 2: "Legs A", 4: "Upper (adv)", 5: "Legs B"},
    ("advanced", 6): {0: "Push A", 1: "Pull A", 2: "Legs A", 3: "Push B", 4: "Pull B", 5: "Legs B"},
}
DAYS_BY_LEVEL = {"beginner": [2, 3, 3], "intermediate": [3, 4, 4, 5], "advanced": [5, 5, 6]}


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
    raw = body_kg * ratio * sex_f * age_factor(age) * 0.90   # week 1 starts at 90% of working weight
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
        rows.append(dict(profile_id=pid, sex=sex, age=age, height_cm=height, weight_kg=weight,
                         years_training=years, level=level, days_per_week=days, goal=goal))
    return rows


def rep_range(role, goal, level):
    if level == "beginner":                    # lighter loads and technique first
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
    return (5 if position == 0 else 4) if role == "compound" else 3   # advanced


def make_plan(p):
    rows = []
    split = SPLITS[(p["level"], p["days_per_week"])]
    for d, name in enumerate(DAYS):
        if d not in split:
            rows.append(dict(profile_id=p["profile_id"], day=name, day_type="Rest", exercise="",
                             equipment="", muscle="", sets="", rep_min="", rep_max="", start_weight_kg="",
                             notes="Rest, or an easy 20-30 minute walk"))
            continue
        tpl = split[d]
        for pos, ex in enumerate(T[tpl]):
            equip, step, minimum, ratios, ff, role, muscle = E[ex]
            lo, hi = rep_range(role, p["goal"], p["level"])
            rows.append(dict(
                profile_id=p["profile_id"], day=name, day_type=tpl, exercise=ex, equipment=equip,
                muscle=muscle, sets=set_count(p["level"], role, pos), rep_min=lo, rep_max=hi,
                start_weight_kg=start_weight(ex, p["level"], p["sex"], p["age"], p["weight_kg"]), notes=""))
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
    start -= datetime.timedelta(days=start.weekday())            # a Monday
    adherence = {"beginner": 0.86, "intermediate": 0.91, "advanced": 0.95}[p["level"]]
    deloads = p["level"] != "beginner"
    day_index = {d: i for i, d in enumerate(DAYS)}
    for w in range(1, weeks + 1):
        block = (w - 1) % 5 + 1                                   # week inside a 5-week block
        is_deload = deloads and block == 5
        missed_days = {d for d in sorted({r["day"] for r in ex_rows}, key=day_index.get) if random.random() > adherence}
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
                label = "decrease"                                # planned deload next week
            elif is_deload:
                label = "increase"                                # back to the pre-deload weight
            else:
                label = reference_label(mn, avg, rir, lo, hi)
            if random.random() < 0.05:                            # 5% coach disagreement noise
                label = random.choice(["increase", "hold", "decrease"])
            date = start + datetime.timedelta(days=7 * (w - 1) + day_index[r["day"]])
            out.append(dict(profile_id=p["profile_id"], date=date.isoformat(), week=w, weekday=r["day"],
                            week_in_block=block, deload_week=int(is_deload), sex=p["sex"], age=p["age"],
                            body_kg=p["weight_kg"], level=p["level"], goal=p["goal"], exercise=ex,
                            equipment=equip, role=role, weight_kg=work,
                            weight_to_body_ratio=round(work / p["weight_kg"], 3),
                            rep_min=lo, rep_max=hi, sets_done=len(sets), reps_per_set="-".join(map(str, sets)),
                            min_reps=mn, avg_reps=round(avg, 2), rir=rir,
                            sessions_at_weight=at_weight[ex] + 1, next_action=label))
            if is_deload:
                pass                                              # load stays at the pre-deload weight
            elif label == "increase":
                load[ex] = round_step(load[ex] + step, step, minimum)
                at_weight[ex] = 0
            elif label == "decrease":
                at_weight[ex] = 0                                 # next week is the deload; load itself is kept
            else:
                at_weight[ex] += 1
    return out


# ----------------------------------------------------------------------------------------------
# Foods: name, category, kcal, protein g, carbs g, fat g per 100 g (approximate), typical serving g
FOODS = [
    # legumes (cooked unless stated)
    ("Kidney beans, cooked", "legumes", 127, 8.7, 22.8, 0.5, 150),
    ("Black beans, cooked", "legumes", 132, 8.9, 23.7, 0.5, 150),
    ("White beans, cooked", "legumes", 140, 8.2, 25.1, 0.6, 150),
    ("Pinto beans, cooked", "legumes", 143, 9.0, 26.2, 0.7, 150),
    ("Baked beans, canned in tomato sauce", "legumes", 92, 4.8, 17.0, 0.5, 200),
    ("Tavce gravce (Macedonian baked beans), approx.", "legumes", 130, 6.0, 16.0, 4.5, 250),
    ("Chickpeas, cooked", "legumes", 164, 8.9, 27.4, 2.6, 150),
    ("Lentils, cooked", "legumes", 116, 9.0, 20.1, 0.4, 150),
    ("Green peas, cooked", "legumes", 81, 5.4, 14.5, 0.4, 100),
    ("Edamame", "legumes", 121, 11.9, 8.9, 5.2, 100),
    ("Tofu, firm", "legumes", 144, 17.3, 2.8, 8.7, 120),
    ("Hummus", "legumes", 166, 7.9, 14.3, 9.6, 50),
    # meat and fish
    ("Chicken breast, cooked", "meat", 165, 31.0, 0.0, 3.6, 150),
    ("Chicken thigh, cooked, skinless", "meat", 209, 26.0, 0.0, 10.9, 150),
    ("Turkey breast, roasted", "meat", 135, 30.0, 0.0, 0.7, 150),
    ("Ground beef 90% lean, cooked", "meat", 217, 26.0, 0.0, 11.8, 150),
    ("Beef sirloin steak, cooked", "meat", 183, 27.0, 0.0, 7.6, 150),
    ("Pork loin, cooked", "meat", 195, 27.0, 0.0, 9.0, 150),
    ("Cevapi, grilled (approx.)", "meat", 230, 17.0, 2.0, 17.0, 150),
    ("Salmon, cooked", "fish", 206, 22.1, 0.0, 12.4, 150),
    ("Tuna, canned in water", "fish", 116, 25.5, 0.0, 0.8, 100),
    ("Cod, cooked", "fish", 105, 22.8, 0.0, 0.9, 150),
    ("Trout, cooked", "fish", 168, 23.8, 0.0, 7.2, 150),
    ("Sardines, canned", "fish", 208, 24.6, 0.0, 11.5, 100),
    ("Shrimp, cooked", "fish", 99, 24.0, 0.2, 0.3, 100),
    # eggs and dairy
    ("Egg, whole, boiled", "dairy_eggs", 155, 12.6, 1.1, 10.6, 100),
    ("Egg white", "dairy_eggs", 52, 10.9, 0.7, 0.2, 100),
    ("Greek yogurt, 0% fat", "dairy_eggs", 59, 10.2, 3.6, 0.4, 170),
    ("Skyr", "dairy_eggs", 63, 11.0, 4.0, 0.2, 150),
    ("Yogurt, plain, whole milk (kiselo mleko type)", "dairy_eggs", 61, 3.5, 4.7, 3.3, 200),
    ("Kefir", "dairy_eggs", 61, 3.4, 4.7, 3.3, 200),
    ("Milk, 2% fat", "dairy_eggs", 50, 3.4, 4.9, 2.0, 250),
    ("Cottage cheese, low fat", "dairy_eggs", 72, 12.4, 2.7, 1.0, 150),
    ("White brined cheese (sirenje / feta)", "dairy_eggs", 264, 14.2, 4.1, 21.3, 50),
    ("Mozzarella", "dairy_eggs", 280, 28.0, 3.1, 17.1, 50),
    ("Cheddar", "dairy_eggs", 403, 25.0, 1.3, 33.0, 30),
    ("Whey protein powder", "supplement", 400, 80.0, 8.0, 6.0, 30),
    ("Protein bar (typical)", "supplement", 368, 30.0, 35.0, 12.0, 60),
    # grains and starches
    ("White rice, cooked", "grains", 130, 2.7, 28.2, 0.3, 180),
    ("Brown rice, cooked", "grains", 123, 2.7, 25.6, 1.0, 180),
    ("Pasta, cooked", "grains", 158, 5.8, 30.9, 0.9, 200),
    ("Oats, dry", "grains", 389, 16.9, 66.3, 6.9, 50),
    ("Whole wheat bread", "grains", 252, 12.5, 42.7, 3.5, 40),
    ("White bread", "grains", 265, 9.0, 49.0, 3.2, 40),
    ("Pita bread", "grains", 275, 9.1, 55.7, 1.2, 60),
    ("Potato, boiled", "grains", 87, 1.9, 20.1, 0.1, 200),
    ("Sweet potato, baked", "grains", 90, 2.0, 20.7, 0.2, 200),
    ("Bulgur, cooked", "grains", 83, 3.1, 18.6, 0.2, 180),
    ("Couscous, cooked", "grains", 112, 3.8, 23.2, 0.2, 180),
    ("Quinoa, cooked", "grains", 120, 4.4, 21.3, 1.9, 180),
    ("Cornflakes", "grains", 357, 7.5, 84.0, 0.4, 40),
    ("Granola", "grains", 471, 10.0, 64.0, 20.0, 50),
    ("Rice cakes", "grains", 387, 8.2, 81.5, 2.8, 20),
    # vegetables
    ("Broccoli", "vegetables", 35, 2.4, 7.2, 0.4, 100),
    ("Carrot", "vegetables", 41, 0.9, 9.6, 0.2, 80),
    ("Tomato", "vegetables", 18, 0.9, 3.9, 0.2, 120),
    ("Cucumber", "vegetables", 15, 0.7, 3.6, 0.1, 100),
    ("Spinach", "vegetables", 23, 2.9, 3.6, 0.4, 50),
    ("Lettuce", "vegetables", 15, 1.4, 2.9, 0.2, 50),
    ("Red bell pepper", "vegetables", 31, 1.0, 6.0, 0.3, 100),
    ("Onion", "vegetables", 40, 1.1, 9.3, 0.1, 80),
    ("Cauliflower", "vegetables", 25, 1.9, 5.0, 0.3, 100),
    ("Zucchini", "vegetables", 17, 1.2, 3.1, 0.3, 100),
    ("Eggplant", "vegetables", 25, 1.0, 5.9, 0.2, 100),
    ("Cabbage", "vegetables", 25, 1.3, 5.8, 0.1, 100),
    ("Green beans, cooked", "vegetables", 35, 1.9, 7.9, 0.3, 100),
    ("Mushrooms", "vegetables", 22, 3.1, 3.3, 0.3, 100),
    ("Sauerkraut", "vegetables", 19, 0.9, 4.3, 0.1, 50),
    ("Ajvar (roasted pepper spread), approx.", "vegetables", 100, 1.5, 9.0, 6.5, 30),
    ("Shopska salad, approx.", "vegetables", 90, 3.0, 5.0, 6.5, 200),
    ("Turli tava (baked vegetables), approx.", "vegetables", 70, 1.5, 7.0, 4.0, 250),
    ("Sarma (cabbage roll with meat and rice), approx.", "vegetables", 122, 7.0, 10.0, 6.0, 200),
    # fruit
    ("Banana", "fruit", 89, 1.1, 22.8, 0.3, 120),
    ("Apple", "fruit", 52, 0.3, 13.8, 0.2, 180),
    ("Orange", "fruit", 47, 0.9, 11.8, 0.1, 150),
    ("Strawberries", "fruit", 32, 0.7, 7.7, 0.3, 150),
    ("Blueberries", "fruit", 57, 0.7, 14.5, 0.3, 100),
    ("Grapes", "fruit", 69, 0.7, 18.1, 0.2, 100),
    ("Watermelon", "fruit", 30, 0.6, 7.6, 0.2, 200),
    ("Pear", "fruit", 57, 0.4, 15.2, 0.1, 180),
    ("Peach", "fruit", 39, 0.9, 9.5, 0.3, 150),
    ("Kiwi", "fruit", 61, 1.1, 14.7, 0.5, 80),
    ("Pineapple", "fruit", 50, 0.5, 13.1, 0.1, 150),
    ("Mango", "fruit", 60, 0.8, 15.0, 0.4, 150),
    ("Cherries", "fruit", 63, 1.1, 16.0, 0.2, 100),
    ("Plum", "fruit", 46, 0.7, 11.4, 0.3, 80),
    ("Avocado", "fruit", 160, 2.0, 8.5, 14.7, 100),
    ("Dates", "fruit", 282, 2.5, 75.0, 0.4, 30),
    ("Raisins", "fruit", 299, 3.1, 79.2, 0.5, 30),
    # nuts, seeds, fats, sweets
    ("Almonds", "nuts_fats", 579, 21.2, 21.6, 49.9, 30),
    ("Walnuts", "nuts_fats", 654, 15.2, 13.7, 65.2, 30),
    ("Peanuts", "nuts_fats", 567, 25.8, 16.1, 49.2, 30),
    ("Cashews", "nuts_fats", 553, 18.2, 30.2, 43.9, 30),
    ("Peanut butter", "nuts_fats", 588, 25.0, 20.0, 50.0, 32),
    ("Chia seeds", "nuts_fats", 486, 16.5, 42.1, 30.7, 15),
    ("Flaxseed", "nuts_fats", 534, 18.3, 28.9, 42.2, 15),
    ("Tahini", "nuts_fats", 595, 17.0, 21.2, 53.8, 15),
    ("Olive oil", "nuts_fats", 884, 0.0, 0.0, 100.0, 14),
    ("Sunflower oil", "nuts_fats", 884, 0.0, 0.0, 100.0, 14),
    ("Butter", "nuts_fats", 717, 0.9, 0.1, 81.0, 10),
    ("Olives", "nuts_fats", 115, 0.8, 6.3, 10.7, 30),
    ("Dark chocolate 70%", "sweets", 598, 7.8, 46.0, 43.0, 25),
    ("Honey", "sweets", 304, 0.3, 82.4, 0.0, 20),
    ("Sugar", "sweets", 387, 0.0, 100.0, 0.0, 10),
    # drinks and fast food
    ("Orange juice", "drinks", 45, 0.7, 10.4, 0.2, 250),
    ("Cola", "drinks", 42, 0.0, 10.6, 0.0, 330),
    ("Soy milk, unsweetened", "drinks", 33, 2.9, 1.7, 1.6, 250),
    ("Burek with cheese, approx.", "fast_food", 284, 9.0, 26.0, 16.0, 200),
    ("Pizza, margherita", "fast_food", 266, 11.0, 33.0, 10.0, 150),
    ("French fries", "fast_food", 312, 3.4, 41.0, 15.0, 120),
    # ---- added Dec 2026: more fruit, snacks, protein foods, dairy, vegetables, drinks, Balkan dishes (approximate) ----
    ("Pineapple", "fruit", 50, 0.5, 13.1, 0.1, 150),
    ("Watermelon", "fruit", 30, 0.6, 7.6, 0.2, 250),
    ("Melon, cantaloupe", "fruit", 34, 0.8, 8.2, 0.2, 200),
    ("Pear", "fruit", 57, 0.4, 15.2, 0.1, 170),
    ("Peach", "fruit", 39, 0.9, 9.5, 0.3, 150),
    ("Apricot", "fruit", 48, 1.4, 11.1, 0.4, 60),
    ("Kiwi", "fruit", 61, 1.1, 14.7, 0.5, 75),
    ("Pomegranate", "fruit", 83, 1.7, 18.7, 1.2, 100),
    ("Raspberries", "fruit", 52, 1.2, 11.9, 0.7, 100),
    ("Blackberries", "fruit", 43, 1.4, 9.6, 0.5, 100),
    ("Figs, fresh", "fruit", 74, 0.8, 19.2, 0.3, 50),
    ("Grapes", "fruit", 69, 0.7, 18.1, 0.2, 120),
    ("Lemon", "fruit", 29, 1.1, 9.3, 0.3, 60),
    ("Grapefruit", "fruit", 42, 0.8, 10.7, 0.1, 200),
    ("Tangerine", "fruit", 53, 0.8, 13.3, 0.3, 90),
    ("Dried apricots", "fruit", 241, 3.4, 62.6, 0.5, 30),
    ("Banana chips", "snacks", 519, 2.3, 58.4, 33.6, 30),
    ("Protein bar", "snacks", 370, 33.0, 35.0, 10.0, 60),
    ("Granola bar", "snacks", 420, 7.0, 65.0, 15.0, 40),
    ("Rice cakes", "snacks", 387, 8.2, 81.5, 2.8, 20),
    ("Popcorn, air-popped", "snacks", 387, 12.9, 77.8, 4.5, 25),
    ("Salted pretzels", "snacks", 380, 9.0, 80.0, 3.0, 30),
    ("Potato chips", "snacks", 536, 7.0, 53.0, 35.0, 30),
    ("Crackers, whole grain", "snacks", 420, 10.0, 66.0, 13.0, 30),
    ("Trail mix", "snacks", 462, 13.8, 44.9, 29.4, 40),
    ("Beef jerky", "snacks", 410, 33.2, 11.0, 25.6, 30),
    ("Hummus", "snacks", 166, 7.9, 14.3, 9.6, 50),
    ("Protein pudding", "snacks", 80, 10.0, 7.0, 1.5, 150),
    ("Cottage cheese with fruit", "snacks", 95, 8.0, 9.0, 3.0, 150),
    ("Oat cookie", "snacks", 430, 6.0, 68.0, 15.0, 30),
    ("Chocolate wafer", "sweets", 520, 5.5, 62.0, 27.0, 35),
    ("Milk chocolate", "sweets", 535, 7.7, 59.4, 29.7, 25),
    ("Ice cream, vanilla", "sweets", 207, 3.5, 23.6, 11.0, 70),
    ("Baklava, approx.", "sweets", 428, 6.0, 45.0, 25.0, 70),
    ("Jam", "sweets", 250, 0.4, 63.0, 0.1, 20),
    ("Nutella-type hazelnut spread", "sweets", 539, 6.3, 57.5, 30.9, 20),
    ("Turkey breast, cooked", "meat_fish", 135, 30.0, 0.0, 1.0, 150),
    ("Beef steak, grilled (approx.)", "meat_fish", 250, 26.0, 0.0, 15.0, 150),
    ("Ground beef 10% fat, cooked", "meat_fish", 217, 26.1, 0.0, 11.7, 150),
    ("Pork loin, cooked", "meat_fish", 242, 27.0, 0.0, 14.0, 150),
    ("Chicken thigh, cooked", "meat_fish", 209, 26.0, 0.0, 10.9, 150),
    ("Chicken sausage", "meat_fish", 170, 14.0, 3.0, 11.0, 100),
    ("Cevapi, grilled (approx.)", "meat_fish", 260, 17.0, 1.0, 20.0, 150),
    ("Ham, sliced", "meat_fish", 145, 21.0, 1.5, 6.0, 40),
    ("Salmon, baked", "meat_fish", 206, 22.1, 0.0, 12.4, 150),
    ("Tuna, canned in water", "meat_fish", 116, 25.5, 0.0, 0.8, 120),
    ("Sardines, canned", "meat_fish", 208, 24.6, 0.0, 11.5, 90),
    ("Shrimp, cooked", "meat_fish", 99, 24.0, 0.2, 0.3, 100),
    ("Trout, baked", "meat_fish", 168, 23.8, 0.0, 7.2, 150),
    ("Egg whites", "dairy_eggs", 52, 10.9, 0.7, 0.2, 100),
    ("Kefir", "dairy_eggs", 55, 3.4, 4.5, 2.5, 250),
    ("Ayran", "dairy_eggs", 40, 2.0, 3.0, 2.0, 250),
    ("Skyr", "dairy_eggs", 63, 11.0, 4.0, 0.2, 170),
    ("Mozzarella", "dairy_eggs", 280, 28.0, 3.1, 17.1, 40),
    ("Feta / white cheese", "dairy_eggs", 264, 14.2, 4.1, 21.3, 40),
    ("Kashkaval", "dairy_eggs", 330, 24.0, 2.0, 25.0, 30),
    ("Whey protein powder", "supplement", 400, 80.0, 8.0, 6.0, 30),
    ("Casein protein powder", "supplement", 370, 78.0, 9.0, 3.0, 30),
    ("Creatine monohydrate", "supplement", 0, 0.0, 0.0, 0.0, 5),
    ("Milk 2.8%", "dairy_eggs", 58, 3.2, 4.8, 2.8, 250),
    ("Whole wheat bread", "grains", 247, 13.0, 41.0, 3.4, 60),
    ("White bread", "grains", 265, 9.0, 49.0, 3.2, 60),
    ("Pasta, whole wheat, cooked", "grains", 124, 5.3, 25.0, 1.1, 200),
    ("Couscous, cooked", "grains", 112, 3.8, 23.2, 0.2, 180),
    ("Quinoa, cooked", "grains", 120, 4.4, 21.3, 1.9, 180),
    ("Bulgur, cooked", "grains", 83, 3.1, 18.6, 0.2, 180),
    ("Corn tortilla", "grains", 218, 5.7, 44.6, 2.9, 40),
    ("Granola", "grains", 471, 10.0, 64.0, 20.0, 40),
    ("Sweet potato, baked", "vegetables", 90, 2.0, 20.7, 0.2, 200),
    ("Potato, boiled", "vegetables", 87, 1.9, 20.1, 0.1, 200),
    ("Corn, boiled", "vegetables", 96, 3.4, 21.0, 1.5, 150),
    ("Green peas", "vegetables", 81, 5.4, 14.5, 0.4, 100),
    ("Cauliflower", "vegetables", 25, 1.9, 5.0, 0.3, 100),
    ("Zucchini", "vegetables", 17, 1.2, 3.1, 0.3, 150),
    ("Eggplant, grilled", "vegetables", 35, 0.8, 8.7, 0.2, 150),
    ("Mushrooms", "vegetables", 22, 3.1, 3.3, 0.3, 100),
    ("Asparagus", "vegetables", 20, 2.2, 3.9, 0.1, 100),
    ("Lettuce", "vegetables", 15, 1.4, 2.9, 0.2, 80),
    ("Onion", "vegetables", 40, 1.1, 9.3, 0.1, 80),
    ("Roasted red peppers / ajvar, approx.", "vegetables", 90, 1.5, 9.0, 5.5, 40),
    ("Lentils, cooked", "legumes", 116, 9.0, 20.1, 0.4, 150),
    ("Chickpeas, cooked", "legumes", 164, 8.9, 27.4, 2.6, 150),
    ("Edamame", "legumes", 121, 11.9, 8.9, 5.2, 100),
    ("Tofu, firm", "legumes", 144, 15.8, 2.8, 8.7, 120),
    ("Sunflower seeds", "nuts_fats", 584, 20.8, 20.0, 51.5, 30),
    ("Pumpkin seeds", "nuts_fats", 559, 30.2, 10.7, 49.1, 30),
    ("Hazelnuts", "nuts_fats", 628, 15.0, 16.7, 60.8, 30),
    ("Pistachios", "nuts_fats", 560, 20.2, 27.2, 45.3, 30),
    ("Coconut oil", "nuts_fats", 862, 0.0, 0.0, 100.0, 14),
    ("Almond butter", "nuts_fats", 614, 21.0, 19.0, 55.5, 32),
    ("Coffee with milk", "drinks", 20, 1.0, 1.7, 1.0, 250),
    ("Energy drink", "drinks", 45, 0.0, 11.0, 0.0, 250),
    ("Sports drink", "drinks", 26, 0.0, 6.4, 0.0, 500),
    ("Apple juice", "drinks", 46, 0.1, 11.4, 0.1, 250),
    ("Chocolate milk", "drinks", 83, 3.4, 10.4, 3.4, 250),
    ("Sandwich, chicken and salad (approx.)", "fast_food", 190, 12.0, 20.0, 6.5, 250),
    ("Hamburger, approx.", "fast_food", 254, 13.0, 25.0, 11.0, 200),
    ("Kebab in flatbread, approx.", "fast_food", 215, 12.0, 20.0, 9.0, 300),
    ("Pita with meat and fries (gyros), approx.", "fast_food", 240, 11.0, 25.0, 10.5, 350),
    ("Pastrmajlija, approx.", "fast_food", 270, 14.0, 24.0, 13.0, 250),
    ("Sarma (cabbage rolls), approx.", "fast_food", 130, 8.0, 9.0, 7.0, 250),
    ("Shopska salad, approx.", "vegetables", 70, 3.0, 4.0, 5.0, 250),
]


def food_rows():
    rows = []
    seen = set()   # the FOODS list repeated some names; keep the first entry of each
    for name, cat, kcal, p, c, f, serving in FOODS:
        if name in seen:
            continue
        seen.add(name)
        est = 4 * p + 4 * c + 9 * f
        gap = abs(est - kcal) / kcal if kcal else 0
        rows.append(dict(food=name, category=cat, kcal_per_100g=kcal, protein_g=p, carbs_g=c, fat_g=f,
                         typical_serving_g=serving, kcal_check_pct=round(gap * 100, 1),
                         note="approximate; verify in USDA FoodData Central"))
    return rows


def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


if __name__ == "__main__":
    profiles = make_profiles(400)
    plans, sessions = [], []
    for p in profiles:
        pr = make_plan(p)
        plans += pr
        sessions += simulate_sessions(p, pr)
    cat = [dict(exercise=k, equipment=v[0], muscle=v[6], role=v[5], weight_step_kg=v[1], min_weight_kg=v[2],
                ratio_beginner=v[3][0], ratio_intermediate=v[3][1], ratio_advanced=v[3][2], female_factor=v[4])
           for k, v in E.items()]
    tpl_rows = []
    for (level, days), split in SPLITS.items():
        for d, name in enumerate(DAYS):
            tpl = split.get(d)
            tpl_rows.append(dict(level=level, days_per_week=days, weekday=name, day_type=tpl or "Rest",
                                 exercises=" | ".join(T[tpl]) if tpl else ""))
    foods = food_rows()
    write_csv(f"{OUT}/profiles.csv", profiles)
    write_csv(f"{OUT}/exercise_catalogue.csv", cat)
    write_csv(f"{OUT}/split_templates.csv", tpl_rows)
    write_csv(f"{OUT}/weekly_plans.csv", plans)
    write_csv(f"{OUT}/session_logs.csv", sessions)
    write_csv(f"{OUT}/foods.csv", foods)
    print(f"profiles: {len(profiles)} | exercises: {len(cat)} | split rows: {len(tpl_rows)} | "
          f"plan rows: {len(plans)} | session rows: {len(sessions)} | foods: {len(foods)} | seed: {SEED}")
    print("NOTE: synthetic and estimated data, not measured from real lifters; food values approximate.")
