# AI Gym Assistant: data guide

What each data file does, where the numbers come from, and how to change them so the app behaves the way you want.

Paths are relative to the repo root. 
Values marked **APP CHOICE** are a choice inside a published range, or a sensible limit that no study sets exactly. Change them freely.

---

## 1. What's solid and what still needs work

**Solid:** the programs per level, the exercise lists, the picker and its warnings, the feedback under each exercise.
All tests pass and the app was checked by hand in the browser.

**Limits:**

- The USDA importer is tested on small sample files only. It has not been run on the real USDA files, so the app has
  the 561 foods of `foods.csv`. Their values are approximate; the Balkan dishes are home-recipe estimates.
- The AI model learned from 7 lifters, which is a small sample.
- There are no bodyweight exercises (pull-ups, push-ups, planks): the app and the model work with a weight in kg.

---

## 2. How the app works (short version)

**When someone finishes an exercise:**

1. The user ticks sets in the Workout tab and can change the reps on each set: tap to raise, hold to lower.
2. Once every set is ticked, the app asks the server (`POST /api/recommend`). The card shows "Checking your sets with the AI…" while it waits.
3. `server/api/inference.py` turns the history into features. The RandomForest model picks **increase, hold or decrease**.
4. Safety guards override it:
   - **G1:** no increase after a missed set.
   - **G2:** no cut when every set was done at the usual reps or reached the target.
   - **G3:** hold when the model is less than 40% sure.
5. `server/api/explain.py` writes the explanation.
6. **New:** the explanation shows in a block right under the exercise, not only in the banner at the top. It has the headline, what happened, why, a safety note, how sure the AI is, and what to do next time.
7. **New:** if the server can't be reached, the same block shows the plan's own rule (section 5), labelled "PLAN RULE · AI OFFLINE". The user always gets real feedback.

**Before this update:** with no server, the banner always said "Next time: add 2.5 kg" after any 3 ticked sets, even if the reps were only just reached.

---

## 3. The programs: `data/catalogue/program_rules.csv` (new)

One row per level. The app reads it through `app/src/data/catalogue.js` (`PROGRAM`).

| | Beginner | Intermediate | Advanced | Source |
|---|---|---|---|---|
| Days a week | 2-3 | 3-4 | 4-6 | ACSM 2009 |
| Sets per exercise | 3 | 3 | 4 | ACSM 2009: 1-3 novice/intermediate, 3-6 advanced. 3 and 4 are APP CHOICE inside those ranges |
| Reps, lifts for several joints | 10 | 8 | 6 | ACSM 2009: 8-12 novice/intermediate; 1-12, mostly 6-12, advanced. APP CHOICE inside |
| Reps, single-joint lifts | 12 | 12 | 10 | same |
| Rest, lifts for several joints | 2 min | 2 min | 3 min | ACSM 2009: 1-2 min; 2-3 min for heavy core lifts in advanced. Garber 2011: 2-3 min |
| Rest, single-joint lifts | 90 s | 90 s | 90 s | ACSM 2009: 1-2 min |
| Reps left in the tank (RIR) | 2-3 | 1-3 | 0-2 | Helms 2016 (RIR scale). Per level: APP CHOICE |
| Weekly sets per muscle | 6-12 | 10-16 | 12-20 | Schoenfeld 2017: 10+ sets. Baz-Valle 2022: 12-20. Beginner 6-12 and intermediate max 16: APP CHOICE |
| Sessions per muscle a week | 2 | 2 | 2 | Schoenfeld 2016: at least twice a week |
| Max exercises a session | 7 | 8 | 8 | APP CHOICE |
| Add weight when every set beats the target by | 1 rep | 1 rep | 1 rep | ACSM 2009: "1-2 reps over the target" |
| Weight increase | 2-10% | 2-10% | 2-10% | ACSM 2009. The app adds one weight step (usually 2.5 kg) |

**What uses it in the app:**

- `app/src/domain/plan.js`:
  - `rulesFor(level)`, `setsForLevel`, `repsFor` and `restFor` read the table.
  - `ruleAdvice` is the "add weight" rule.
  - `exerciseFor` builds one exercise with its start weight.
- The Profile tab shows the level's sets and weekly sets per muscle. If the user picks more or fewer days than the table allows, it says so ("Research suggests 4-6 days a week at your level.").
- The exercise picker uses the weekly-set maximum and the max exercises a session.

**To edit:** change a number, then run `python run.py catalogue`. Keep the levels in order (beginner ≤ intermediate ≤ advanced for days and weekly sets); a test checks this.

---

## 4. Exercises and day plans

### `data/catalogue/exercises.csv`: 136 exercises (was 49, then 93, then 107)

The 14 new ones are mostly machine and cable options, so every muscle has a beginner-friendly choice:

- Dumbbell Fly, Seated Row Machine, Dumbbell Pullover, Landmine Press, Seated Dumbbell Lateral Raise, Spider Curl, Machine Triceps Extension
- Dumbbell Reverse Lunge, V-Squat Machine, Smith Machine Calf Raise, Cable Pallof Press, Smith Machine Shrug, Cable Kickback, Back Extension Machine

| column | what it changes |
|---|---|
| exercise | the name everywhere; must match templates and rules |
| equipment | barbell / dumbbell / machine / cable / bodyweight |
| muscle | used for weekly sets and the back-to-back check |
| role | `compound` (works several joints) or `isolation` (one joint). Picks reps and rest, and the order in a workout |
| weight_step_kg | what + / − moves, and what the start weight rounds to |
| min_weight_kg | lowest weight ever suggested (empty bar = 20) |
| ratio_beginner / _intermediate / _advanced | start weight = strength body weight × ratio (see below) |
| female_factor | multiplies the start weight for women |

**Start weight** = strength body weight × ratio for the level × female_factor (women) × the user's choice of load
(Light 0.7, Medium 0.85, Full 1). The "strength body weight" comes from a second trained model (`server/training/start_strength.py`): it learned from 495,749 real first competitions (OpenPowerlifting, public domain) how squat, bench and deadlift change with age and body weight. A man of 30 years and 80 kg, or a woman of 30 and 65 kg, gets their own body weight; others get more or less. Quads, calves and adductors follow the squat, hamstrings and glutes the deadlift, the rest the bench press (that grouping is APP CHOICE). Limits: these are people who entered a competition, one maximum lift, few very old or very young; height is not in the data. Test results: `data/results/real/start_strength.txt`. The result is rounded to the step and never below the minimum.

The start-weight ratios are **APP CHOICE**. No study gives start weights per exercise, so they are set to be light and safe. The rep rule then moves the weight up quickly.

### `data/catalogue/split_templates.csv`: a plan for every level and every 2-6 days a week

- Columns: `level, days_per_week, weekday, day_type, exercises` (separated by ` | `).
- 105 rows: 3 levels × 5 day counts × 7 weekdays.
- **Each level has its own exercises:**
  - **Beginner:** machines and dumbbells (Leg Press, Chest Press Machine, Lat Pulldown, Goblet Squat, Dumbbell Romanian Deadlift). No back squat, barbell row or deadlift.
  - **Intermediate:** adds Back Squat, Barbell Bench Press, Barbell Row, Romanian Deadlift, Hack Squat, Hip Thrust.
  - **Advanced:** Push/Pull/Legs A and B with Overhead Press, Conventional Deadlift, Front Squat, Incline Barbell Press, and 4 sets per exercise.
- **Split per days:**
  - 2-3 days: full body. ACSM 2009 recommends this for novices.
  - 4 days: upper/lower.
  - 5 days: push, pull, legs, upper, lower.
  - 6 days: push/pull/legs twice. ACSM 2009 gives 4-6 days for advanced.
- **Order inside a day:** big muscles before small, and lifts for several joints before single-joint ones (ACSM 2009).
- **Checked:**
  - Every default week stays at or under the level's weekly-set maximum for every muscle.
  - Every main muscle is trained at least twice a week. The one exception is arms in the 2-day plans: 2 full-body days only fit one arm exercise each.
  - No day has more than the level's max exercises.
  - Tests check all of this: `tests/test_catalogue.py`.

---

## 5. The "add weight" rule (works without the server)

From ACSM 2009: increase the load by 2-10% once the lifter can do 1-2 reps more than the target on the current weight.

In the app (`ruleAdvice` in `plan.js`):

- **Every set ticked, and every set at least 1 rep over the target:** add one weight step next time.
- **Otherwise:** keep the weight. The feedback names which sets fell short, or says "the weight goes up once every set reaches 11 reps."

The plan uses this rule when the AI has not answered. The AI's advice always wins when it exists.

**This is a change.** Before, ticking every set was enough to add weight. Now the user must log at least 1 extra rep on every set, which is how ACSM describes it. That is why the hint under the sets says "extra reps are what earn more weight." To go back to the old behaviour, set `increase_when_reps_over_target` to 0.

---

## 6. The exercise picker (new)

**"+ Add exercise"** under today's exercises opens a list of all 136 exercises. Users can search ("row", "curl") and filter by muscle. Before an exercise is added, `app/src/domain/exerciseChoice.js` checks it:

| check | what it does | rule from | source |
|---|---|---|---|
| already in today's workout | **blocks it**: "add a set instead" | | APP CHOICE |
| risky lift for the level | warns, names a safer alternative | `exercise_rules.csv` | APP CHOICE |
| too many weekly sets for that muscle | warns with the number, e.g. "quads to 15 sets, above the 6-12…" | `program_rules.csv` | Schoenfeld 2017, Baz-Valle 2022 |
| same muscle yesterday or planned tomorrow | warns about back-to-back days | | Garber 2011: about 48 h between sessions for a muscle |
| too many exercises today | warns | `program_rules.csv` | APP CHOICE |
| order | places a lift for several joints before single-joint lifts for the same muscle | | ACSM 2009 |

**After a warning,** the user picks "Pick another" or "Add anyway". The app warns but doesn't forbid, except for a duplicate.

**Replace** and **Remove today** show on an exercise with no set done yet. A replacement also counts for every later plan
(`profile.swaps`); adding and removing count for today only.

The weight for an added exercise follows the same rules as planned ones: the AI's last advice, else the rep rule, else the start weight.

### `data/catalogue/exercise_rules.csv` (new)

These lifts are flagged for beginners. All are **APP CHOICE**, based on how technical the lift is:

| exercise | caution shown | safer alternative |
|---|---|---|
| Conventional Deadlift | loads the lower back heavily, needs a solid hip hinge | Dumbbell Romanian Deadlift |
| Sumo Deadlift | same | Dumbbell Romanian Deadlift |
| Romanian Deadlift | needs a solid hip hinge to keep the lower back neutral | Dumbbell Romanian Deadlift |
| Good Morning | bar on the back while bending forward | Dumbbell Romanian Deadlift |
| Rack Pull | very heavy loads with a rounded back if form slips | Chest-Supported Row Machine |
| Back Squat | depth, bracing and bar position | Smith Machine Squat |
| Front Squat | wrist and upper-back mobility | Goblet Squat |
| Barbell Row | the bent-over position loads the lower back | Chest-Supported Row Machine |

**To add one:** add a row with the exact exercise name, `min_level` (intermediate or advanced), the caution in one sentence, and an alternative that exists in `exercises.csv`. A test checks the names.

### `data/catalogue/choice_warnings.csv` (new)

These are the texts the user sees. `{muscle}`, `{sets}`, `{min}`, `{max}`, `{when}` and similar are filled in by the app. Edit the wording freely, but keep the `{…}` words.

---

## 7. Feedback after each exercise

Once every set of an exercise is ticked, a block appears **under that exercise** (`ExerciseCard.js`, built by `app/src/domain/feedback.js`). It shows one of three states:

1. **While asking the AI:** "Checking your sets with the AI…", plus the rest time.
2. **AI answered:**
   - label "AI COACH · MODEL" (or the source)
   - the headline, e.g. "Add weight: 62.5 kg next time"
   - what happened, e.g. "Your last 3 sessions: 60x8 > 60x9 > 60x10"
   - the reasons
   - the safety note if a guard stepped in
   - how sure the AI is and how often it was right at that level in testing
   - what to do next time
3. **Server unreachable:** "PLAN RULE · AI OFFLINE". This uses the rule in section 5, for example:
   > **Keep 40 kg next time**
   > • You did 12, 12, 7 reps at 40 kg. The target is 10 reps a set.
   > • Set 3 fell short of 10. Stay at this weight until every set reaches 10.
   > • Rest about 2 min between sets of this exercise.
   > End each set with about 2-3 reps left in the tank. Log the reps you really did, extra reps are what earn more weight.

**Changing reps after the AI answered** asks it again, so the advice always matches what was logged.

The banner at the top uses the same rule, so it never contradicts the card.

The server's wording and confidence texts are at the top of `server/api/explain.py` (`CONFIDENCE_BANDS`, `SAFETY_TEXT`, `_reasons()`).

---

## 8. Food data

### USDA FoodData Central (new): `data/catalogue/usda_foods.csv`

- **Source:** USDA FoodData Central, `https://fdc.nal.usda.gov/`, published by the U.S. Department of Agriculture. The data is public domain, so it's free to use in the app.
- **Two datasets:**
  - **SR Legacy:** about 7,800 common foods, the classic USDA database.
  - **Foundation Foods:** newer lab analyses of basic foods. If a food is in both, Foundation wins.
- **The importer:** `server/training/import_usda_foods.py`, run with `python run.py foods`. It downloads both zips into `data/usda/` (zips are git-ignored), then writes the CSV. It:
  - keeps each food's **FDC id**, so any value can be checked at `https://fdc.nal.usda.gov/food-details/<id>/nutrients`
  - takes kcal, protein, carbs and fat per 100 g. If USDA has no kcal, it uses USDA's Atwater kcal, then macros, and adds a note
  - takes the first USDA portion as the default serving (kept between 5 and 500 g, else 100 g)
  - maps USDA categories to the app's (meat, fish, dairy_eggs, vegetables, fruit, grains, legumes, nuts_fats, snacks, sweets, drinks, fast_food, plus `meals` for soups and dishes and `other` for anything unmapped)
  - drops spices and herbs, baby food, the American Indian/Alaska Native foods group, and foods with missing or impossible macros
  - adds `kcal_check_pct` like `foods.csv`
- **If the download fails:**
  1. Download the CSV zips yourself from `https://fdc.nal.usda.gov/download-datasets` ("SR Legacy" and "Foundation Foods", CSV format).
  2. Run `python run.py foods --sr path\to\sr.zip --foundation path\to\foundation.zip`.
- **Then** run `python run.py catalogue`. It writes `app/src/data/usdaFoods.js`, which the app reads.

### In the app

- The food sheet searches your own foods (★) first, then the 561 foods of the app, then USDA.
- USDA rows show "USDA #id".
- **Search matches every word,** so "chicken breast" finds "Chicken, broiler or fryers, breast, meat only, cooked, roasted".
- **Results are capped at 60.** Users narrow the list by typing more or by picking a category.
- **App size:** expect `usdaFoods.js` to be several hundred KB. That is fine for a phone app. If the web build feels slow to open, load it only when the food sheet opens.

### `data/catalogue/meal_foods.csv` (which food fits which meal)

One row per meal, group and food, for example `Breakfast, Eggs, Cheese omelette`. The food window shows these groups for
the meal that was tapped. Everything else, such as plain cooked beans or oil, is under "All foods" and in the search.
On 24 December 2026 187 more places were added from the owner's `final-data` files (sorted by written rules); nothing was
removed or moved. Plain cooked beans were left out of the meals on purpose.
The grouping is our own choice, not a published source. To change it, edit the CSV and run `python run.py catalogue`.

### `data/catalogue/foods.csv` (561 foods)

- 182 foods were added on 24 December 2026 (57 of them Asian): 126 from USDA FoodData Central and 56 from "Anses. 2025. Ciqual French food composition table" (version of 3 November 2025, Open Licence, doi 10.5281/zenodo.17550133). The code is in the `note` column; portions are our estimate.
- 30 foods were added on 23 December 2026: 7 with values from USDA FoodData Central (the FDC id is in the `note` column) and 23 dishes calculated from other foods in the list (the recipe in grams is in the `note` column).
- It has the Balkan dishes (estimates), fast food and supplements, which USDA doesn't cover well.
- Its values are typical label values, not lab values. Each row's `note` says where it came from.

### Users adding their own food

Unchanged. "+ Create your own food" in the food sheet:

- Values per 100 g, with checks: macros ≤ 100 g, kcal ≤ 900, and kcal within 25% of the macros.
- Saved with the account.
- Long-press deletes a food.

---

## 9. Sources

Checked against the paper or an official summary:

- **ACSM 2009.** American College of Sports Medicine. Progression models in resistance training for healthy adults. *Med Sci Sports Exerc* 41(3):687-708. doi:10.1249/MSS.0b013e3181915670.
  - Used for reps, sets, rest, days a week, the 2-10% increase rule and exercise order.
- **Garber et al. 2011.** ACSM position stand: quantity and quality of exercise. *Med Sci Sports Exerc* 43(7):1334-1359.
  - Used for 2-3 days a week per muscle group and about 48 h between sessions for a muscle.
- **Schoenfeld, Ogborn & Krieger 2017.** Dose-response relationship between weekly resistance training volume and increases in muscle mass. *J Sports Sci* 35(11):1073-1082.
  - Used for at least 10 weekly sets per muscle.
- **Baz-Valle et al. 2022.** A systematic review of the effects of different resistance training volumes on muscle hypertrophy. *J Hum Kinet* 81:199-210. doi:10.2478/hukin-2022-0017.
  - Used for 12-20 weekly sets per muscle.
- **USDA FoodData Central** (SR Legacy 2018; Foundation Foods). Public domain.

Cited from memory (well-known papers, but I didn't open them this time; check the details before quoting them):

- **Schoenfeld, Ogborn & Krieger 2016.** Effects of resistance training frequency on measures of muscle hypertrophy. *Sports Med* 46(11):1689-1697.
  - Used for training each muscle at least twice a week.
- **Helms et al. 2016.** Application of the repetitions in reserve-based rating of perceived exertion scale for resistance training. *Strength Cond J* 38(4):42-49.
  - Used for reps in reserve.

The app is general fitness guidance for healthy adults, not medical advice. ACSM's guidelines are written for healthy adults too.

### Next-step rules (reference data, not used by the app yet)

`data/catalogue/progression/` holds a more detailed set of rules for the next weight: when to add weight (two good sessions
in a row), when to go lighter, and what to do after a break. `next_step_rules.csv` lists them in plain words,
`progression_rules.csv` has the numbers per level, `sources.csv` the papers. Numbers marked APP CHOICE have no study behind
them. The rep targets, sets and rest are the same as in `program_rules.csv`. The app still uses its simpler rule, and the AI
model and its results are unchanged. One point is open: the text says "3 sessions" without progress, the reference code
that came with the files waits for 4.

---

## 10. Earlier changes (first update, still included)

- **Real reps:** the app sends the reps the user really did, not the target.
- **Label cleaning (tested, not adopted):** 1,008 of the 7,032 examples look noisy: a weight jump over 25 % in one
  session, or an assisted lift. The forest (depth 10) was trained with and without them and tested on unseen lifters:

  | macro-F1 (accuracy) | current model | trained without noisy examples | always hold |
  |---|---|---|---|
  | all 7,032 examples | 0.499 (51.1 %) | 0.493 (51.0 %) | 0.209 (45.7 %) |
  | only the 6,024 clean ones | 0.473 (49.0 %) | 0.489 (51.3 %) | 0.231 (52.9 %) |

  Cleaning helps a little on clean examples and changes nothing measurable on all of them, so the model stays.
- **Server feedback:** `explain.py` returns a `feedback` object.
- **Nutrition:** the nutrition tips (`nutritionFeedback.js`) and create-your-own food.
- **Synthetic data:** `server/training/datasets/synthetic.py` now looks up day plans by level, because the new plans reuse day names like "Full body A" across levels. Its session counts in `docs/DATA_CARD.md` change after the next run.
