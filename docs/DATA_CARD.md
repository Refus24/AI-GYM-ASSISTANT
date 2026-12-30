# Data card

## Real data (used for the model)

| | |
|---|---|
| What | Workout logs exported from the Strong and Hevy apps by 7 people who published them |
| Where | 6 Kaggle datasets and 1 GitHub repository; links and licenses in [`data/SOURCES.md`](SOURCES.md) |
| Files kept | Only the CSV files the pipeline reads, in `data/lifters/` |
| Personal data | None used: only date, exercise, weight, reps (and set type to remove warm-ups). No names, emails, body data |
| Period | Oct 2015 to Nov 2026, different for each lifter |

| Lifter | App | Working sets | Training days | Examples |
|---|---|---|---|---|
| L1 | Strong (lb → kg) | 9,297 | 568 | 1,773 |
| L2 | Hevy | 3,380 | 271 | 902 |
| L3 | Hevy (lb → kg) | 5,577 | 340 | 1,829 |
| L4 | Hevy | 320 | 79 | 272 |
| L5 | Strong | 3,986 | 248 | 1,086 |
| L6 | Hevy | 4,280 | 247 | 929 |
| L7 | Strong | 1,850 | 85 | 241 |
| **Total** | | **28,690** | | **7,032** |

### Processing (`python server/training/pipeline.py --dataset real --steps prepare`)

1. Read each export in its own format, convert pounds to kg.
2. Drop warm-up sets, empty rows, reps outside 1–50 and weights over 500 kg (typos).
3. One session = one lifter, one exercise, one day: the top working weight and the reps done at it.
4. One example = one session followed by the next session of the same exercise within 28 days.
5. Label: next weight more than max(0.5 kg, 1 %) higher → increase, lower → decrease, otherwise hold
   (hold 45.7 %, increase 33.7 %, decrease 20.6 %).

Generated files (`sets.csv`, `sessions.csv`, `examples.csv`) are rebuilt in seconds and are not committed.
The report of each run is `data/results/real/data_report.txt`.

### Known issues

Lifters contribute very different amounts (241 to 1,829 examples); evaluation per lifter and macro-F1 keep the small
ones visible. Exercise names differ between apps; equipment is read from the name.

## Synthetic data (weeks 2–4, comparison only)

400 fictional lifters (beginner / intermediate / advanced) simulated for 12 weeks by `server/training/datasets/synthetic.py`
with a fixed seed. Exercises and split templates come from `data/catalogue/`. 117,560 sessions → 107,187 examples.
Not used by the app. These counts are from the December run; the day plans have changed since, so a new run gives
slightly different numbers.

## Catalogue data (`data/catalogue/`)

`exercises.csv` (136 exercises: equipment, weight step, minimum weight, strength ratios per level, female factor,
muscle, role), `foods.csv` (561 foods per 100 g with a typical serving; approximate values), `meal_foods.csv` (which foods fit which meal),
`split_templates.csv` (weekly plans per level and days per week). Written for this project; the only copy.
