# AI Gym Assistant

A mobile app (React Native / Expo) with a Python backend that tells a lifter, after each exercise, whether to
**increase, hold or decrease** the weight next time, with a reason that quotes the lifter's own last sessions.
The decision comes from an **AI coach (random forest, scikit-learn) trained on real workout logs of 7 real lifters**
and is compared with non-AI rules. Course: Introduction to AI, SEEU Tetovo. Author: Refik Saliji (132024).

## Data
- **Real (used by the app):** exports of the Strong and Hevy apps published by 7 lifters on Kaggle and GitHub –
  28,690 working sets → 7,032 decisions. Every link, license and row count: `ml/real_data/SOURCES.md`.
- **Synthetic (stage 1, Weeks 2–4):** `ml/generate_data.py`, seed 42. Kept to show how the pipeline was built; not used by the app.
- Food values are approximate.

## Folders
| Path | What it is |
|---|---|
| `app/` | React Native app: login, onboarding, Workout, Progress, Nutrition, Profile |
| `backend/` | `server.py`, `coach_features.py` (features, shared with training), `model/coach_model_real.joblib` |
| `ml/real_data/` | `SOURCES.md`, `raw/` (downloaded files), `prepare_real_data.py`, `train_real_coach.py`, `evaluate_guards.py`, `output/` (log, results, figures) |
| `ml/` | Notebook `AI_Gym_Walkthrough.ipynb` (real data) and the synthetic stage (scripts + `AI_Gym_Walkthrough_synthetic_weeks2-4.ipynb`) |
| `tests/` | `run_tests.py` (31 tests) and the test log |
| `docs/` | Architecture, data card, figures, screenshots |

## How the suggestion on the screen is made
1. When every set of an exercise is ticked, `app/App.js` sends `POST /api/recommend` with today's sets **and the user's history for that exercise** (top weight, reps, sets per past day).
2. `backend/server.py` turns the history into 21 features with `coach_features.py` – the same file used in training.
3. The random forest gives probabilities for decrease / hold / increase.
4. Guards in code: G1 no increase after a missed set, G2 no cut after a session at your usual reps, G3 under 40% sure → keep, max one equipment step.
5. The app shows "Next time: X kg" and e.g. *"Your last 4 sessions: 52.5x8 > 55x8 > 55x8 > 57.5x8. You moved up from 55 kg. Coach says add weight: 60 kg next time (41% sure)."*
   If the server is off, the app uses the simple rule.

## Run it (Windows)
1. `Start_Backend.bat` – keep the window open.
2. http://localhost:8000/api/health → `ok`, `real-data coach (random forest, 7 real lifters) loaded`, 177 foods, 49 exercises.
3. `app/RUN_APP.bat` – the app opens in the browser.
4. `Open_Walkthrough.bat` – notebook: real data, training, test, live call to the backend.
5. Tests: `python tests/run_tests.py` (31/31 pass).
6. Re-train from the raw files: `cd ml/real_data`, then `python prepare_real_data.py`, `python train_real_coach.py` (≈3 min), `python evaluate_guards.py`.

## Results (real data, leave-one-lifter-out: each lifter tested without being in training)
| Method | Accuracy | Macro-F1 |
|---|---|---|
| Always hold | 45.7% | 0.209 |
| Rule 8+ reps (Week 1 proposal) | 39.0% | 0.285 |
| Personal double progression (best rule) | 44.2% | 0.369 |
| Decision tree, depth 3 (readable) | 47.6% | 0.455 |
| **AI coach (random forest, nested selection)** | **51.2%** | **0.500** |
| AI coach + guard G3 (unsure → hold) | 52.8% | 0.506 |

95% bootstrap CI of the gain over the best rule: +0.106 to +0.155 macro-F1. Better than the rule on 6 of 7 lifters.
Real lifting decisions are noisy, so the absolute accuracy is modest; the user always decides.
(Synthetic stage for comparison: tree 96.5% vs rule 71.0%, but on labels from my own rules.)

## Groq (optional)
Copy `backend/.env.example` to `backend/.env` and add your own key. The language model only rewrites the explanation
sentence; it cannot change the action or the weight. Never commit `.env`.
