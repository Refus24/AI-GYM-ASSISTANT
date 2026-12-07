# AI Gym Assistant - Week 2: Data model, data dictionary and baseline

All data is SYNTHETIC (made by `generate_data.py`, fixed random seed 42). No real person's data.

## Data model (6 tables = 6 CSV files)
profiles (400 lifters) 1 --- N weekly_plans (11,825 rows) ; profiles 1 --- N session_logs (117,560 rows)
exercise_catalogue (49 exercises) is looked up by name from weekly_plans and session_logs. split_templates (49 rows) = which exercises on which weekday per level. foods (177 foods) is separate (nutrition).

## Data dictionary
### profiles.csv
profile_id (id of the simulated lifter) | sex (M/F) | age (years) | height_cm | weight_kg (body weight) | years_training | level (beginner/intermediate/advanced) | days_per_week (2-6) | goal (muscle / fat_loss / strength)
### exercise_catalogue.csv
exercise (name) | equipment (barbell, machine, plate_loaded ...) | muscle (main muscle) | role (compound or isolation) | weight_step_kg (smallest sensible weight jump) | min_weight_kg (lowest weight, e.g. empty bar 20) | ratio_beginner / ratio_intermediate / ratio_advanced (start weight as a fraction of body weight for that level) | female_factor (multiplier applied for women)
### split_templates.csv
level | days_per_week | weekday | day_type (e.g. Full body A, Rest) | exercises (list separated by " | ")
### weekly_plans.csv
profile_id | day (weekday) | day_type | exercise | equipment | muscle | sets | rep_min | rep_max (target rep range) | start_weight_kg | notes
### session_logs.csv (the training data)
profile_id | date | week | weekday | week_in_block (1-5 position in a 5-week training block) | deload_week (1 = planned light week) | sex | age | body_kg | level | goal | exercise | equipment | role | weight_kg (weight used) | weight_to_body_ratio | rep_min | rep_max | sets_done | reps_per_set (e.g. 14-15-14) | min_reps (lowest set) | avg_reps | rir (reps in reserve, 0-4) | sessions_at_weight (sessions in a row at this weight) | **next_action** (LABEL: decrease / hold / increase)
### foods.csv
food | category | kcal_per_100g | protein_g | carbs_g | fat_g | typical_serving_g | kcal_check_pct (gap between the stated kcal and 4*protein+4*carbs+9*fat; a sanity check) | note (values approximate; verify in USDA FoodData Central)

## Preprocessing
Dates generated per lifter with missed days (about 92% of planned sessions logged). reps_per_set is summarised as min_reps and avg_reps. Weight is also expressed as weight_to_body_ratio. Categorical fields (sex, level, goal, role, equipment) are one-hot encoded inside the model pipeline; numeric fields pass through unchanged.

## Non-AI baseline (the rule)
IF the lowest set reached the top of the rep range (min_reps >= rep_max) THEN increase ELSE hold. The weight moves by one equipment step (weight_step_kg), never below min_weight_kg.
Manual examples (checked by the test script):
- Bench 60 kg, range 6-8, reps 8/8/8 -> min_reps 8 >= 8 -> **increase** (T03)
- Bench 60 kg, range 6-8, reps 8/7/6 -> min_reps 6 < 8 -> **hold** (T04)
- reps empty or 0/0/0 -> never increase (T06, T07)
Result of the rule on 23,747 unseen rows: 71.0% accuracy, macro-F1 0.498 (always-hold: 57.9%, 0.244).
Why it misses: it ignores reps in reserve (rir) and the position in the training block (planned deload weeks).

## Test cases and log
See `work/Week2_Test_Log.xlsx` (normal, missing/zero, duplicate and edge cases; expected vs actual) and `code/run_tests.py`.
