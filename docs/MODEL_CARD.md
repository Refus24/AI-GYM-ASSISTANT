# Model card: AI coach (next-weight advice)

| | |
|---|---|
| Task | Given one finished exercise and the lifter's history for it, predict the next session's action: **decrease, hold or increase** the weight |
| Model | scikit-learn `RandomForestClassifier`: 200 trees, max depth 10, min 10 samples per leaf, balanced class weights, seed 42 (`server/coach/config.py`) |
| Inputs | 21 numbers from `server/coach/features.py` plus the equipment type (one-hot) |
| File | `data/model/coach_model.joblib` (scikit-learn 1.9.1), trained by `python server/training/pipeline.py --dataset real` |
| Training data | 7,032 decisions of 7 real lifters (see [DATA_CARD.md](DATA_CARD.md)) |
| Owner | Refik Saliji, SEEU, Introduction to Artificial Intelligence |

## Intended use

Training advice inside the AI Gym Assistant app, for healthy adults doing standard gym exercises.
It is a suggestion shown with a reason and a confidence, not a prescription, and not medical advice.
It is not meant for rehabilitation, for people with injuries, or for competition programming.

## Inputs (what the model reads)

Today: weight, lowest and average reps, sets at the top weight, total sets.
Compared to the lifter's own past: reps vs usual at this weight, reps vs last session, same weight as last time,
last weight change (%), sessions at this weight, days since last session, estimated 1RM vs best and vs recent,
weight vs best, rep drop within the session, number of previous sessions, previous change (%),
how often the lifter increased / decreased before, sessions since the last increase. Plus: compound or isolation, equipment.

Only sessions up to today are read (a test checks that later sessions cannot change today's features).

## Evaluation

Leave-one-lifter-out: each lifter is predicted by a model trained on the other six. Settings are chosen inside each fold
on the training lifters only (5 trees, 2 forests, gradient boosting compared). A random forest won in every fold (depth 10 in five folds, depth 6 in two).

| Method | Accuracy | Macro-F1 |
|---|---|---|
| **AI coach (random forest)** | **0.512** | **0.500** |
| Decision tree, depth 3 (readable) | 0.476 | 0.455 |
| Personal double progression (best rule) | 0.442 | 0.369 |
| Rule from the proposal (8+ reps) | 0.390 | 0.285 |
| Always hold | 0.457 | 0.209 |

- 95 % bootstrap CI (resampling lifter-exercise series): model 0.481–0.517, rule 0.351–0.386, gain **+0.106 to +0.155**.
- Per class (precision / recall / F1): decrease 0.33 / 0.49 / 0.40, hold 0.66 / 0.47 / 0.55, increase 0.53 / 0.59 / 0.56.
- Per lifter (macro-F1, model vs rule): L1 0.45 vs 0.32, L2 0.38 vs 0.31, L3 0.50 vs 0.40, **L4 0.33 vs 0.34**, L5 0.44 vs 0.42, L6 0.44 vs 0.33, L7 0.51 vs 0.37.
  Better on 6 of 7; on L4, the smallest lifter (272 examples), the two are about equal.
- Calibration: top probability under 0.4 → right 37 %; 0.4–0.5 → 46 %; 0.5–0.6 → 56 %; 0.6+ → 70 %.

Full outputs: `data/results/real/` (training log, results table, per-lifter table, confusion matrix, feature importance, guard check).

## Safety rules on top of the model (`server/coach/guards.py`)

| Rule | What it does | Evidence |
|---|---|---|
| G1 | No increase after a missed set or a set below the rep range | unit and API tests |
| G2 | No decrease after a complete session at the usual reps, or when every set reached the target | unit and API tests |
| G3 | Hold when the top probability is under 0.40 | changes 11 % of answers; macro-F1 0.499 → 0.506, accuracy 0.511 → 0.528 |
| Step | At most one equipment step, never more than 5 kg, never below the bar / machine minimum | unit tests |

G1 and G2 need the planned sets and rep range, which the public logs do not record, so they cannot be scored offline.

## Limitations

- Seven lifters, all app users who chose to publish their logs: not a representative sample of gym-goers.
- The label is what the lifter did, which can be a mistake; the model learns typical behaviour, not optimal coaching.
- No body weight, age, sleep, effort (RPE/RIR) or injury information in the logs.
- A three-way choice on noisy human decisions: about half of the answers are still wrong, which is why the app shows
  the confidence, keeps the weight when unsure and explains every suggestion.

## The synthetic experiment (weeks 2–4)

The same pipeline on 400 simulated lifters (`--dataset synthetic`, 5 group folds) gives macro-F1 0.75 against 0.39 for the
rule. The gap is larger only because the simulated lifters follow the rules that generated them; it is kept as a contrast,
not as evidence.
