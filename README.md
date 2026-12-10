# AI Gym Assistant

![Python](https://img.shields.io/badge/Python-3-blue) ![scikit-learn](https://img.shields.io/badge/scikit--learn-random%20forest-orange) ![React Native](https://img.shields.io/badge/React%20Native-Expo-61dafb) ![Data](https://img.shields.io/badge/data-7%20real%20lifters-green)

My project for Introduction to Artificial Intelligence (SEEU, Prof. Azir Aliu).
Refik Saliji, 132024.

<p>
  <img src="docs/screenshots/21_ai_coach_banner.png" width="260">
  <img src="ml/real_data/output/real_results.png" width="520">
</p>

| Method (tested on people the model never saw) | Accuracy | Macro-F1 |
|---|---|---|
| **AI coach (random forest)** | **51.2%** | **0.50** |
| Best simple rule (double progression) | 44.2% | 0.37 |
| Rule from my proposal (8+ reps) | 39.0% | 0.29 |
| Always keep the same weight | 45.7% | 0.21 |

## What it does

When you train alone you log your sets, but you still have to guess when to put more weight on the bar.
This app decides it for you. After you finish all sets of an exercise, it tells you to **increase, hold or decrease**
the weight next time, and why.

The decision comes from a model I trained on **real workout logs of 7 people** (Strong and Hevy app exports
from Kaggle and GitHub). Before deciding, the app sends your own history for that exercise, so the advice is based on you.

## How it works

1. The app (React Native with Expo) sends today's sets and your history to the backend: `POST /api/recommend`.
2. The backend (Python) turns the history into 21 numbers with `backend/coach_features.py`.
3. A random forest (scikit-learn) gives increase / hold / decrease with a probability.
4. Some simple safety rules check it: no increase after a missed set, keep the weight if the model is unsure, max one step.
5. The app shows the next weight and the reason.

If the backend is off, the app still works with a simple rule.

## The data and the model

- Sources and licenses: `ml/real_data/SOURCES.md`
- Cleaning: `ml/real_data/prepare_real_data.py` (28,690 sets → 7,032 decisions)
- Training and testing: `ml/real_data/train_real_coach.py`
- Results: `ml/real_data/output/` (log, tables, charts)
- Step by step with charts: `ml/AI_Gym_Walkthrough.ipynb`

I tested it by training on 6 people and testing on the 7th, for every person.
The model gets macro-F1 0.50 (about 51% accuracy). The best simple rule gets 0.37 (44%).
It is better on 6 of the 7 people. It is not perfect, because real people don't always follow a pattern.

At first (weeks 2-4) I used generated data. That got 96.5%, but only because the model learned my own rules,
so I switched to real data.

## How to run it (Windows)

Easiest: double-click `START_DEMO.bat` (starts the backend and the app, opens Chrome). `STOP_ALL.bat` stops both.

Or step by step:

1. `Start_Backend.bat` (keep the window open, it shows every AI decision)
2. Check http://localhost:8000/api/health
3. `app/RUN_APP.bat` opens the app in the browser
4. Phone: `Start_Phone_QR.bat` and scan with Expo Go (same Wi-Fi or hotspot)
5. Tests: `python tests/run_tests.py` (31 tests)

Needs Python 3 and Node.js. The first start installs the packages.

## Folders

- `app/` the mobile app
- `backend/` the Python server and the trained model
- `ml/` data, training scripts, notebook
- `tests/` tests
- `docs/` screenshots and figures

## Note

I used Claude (AI assistant) to help with parts of the code and documents. The model inside the app is
the random forest described above. Groq is optional and only rewrites the explanation sentence.
This is advice only, not medical advice.

## Screenshots

<p>
  <img src="docs/screenshots/screen_06_workout.png" width="230">
  <img src="docs/screenshots/screen_07_ai_after_sets.png" width="230">
  <img src="docs/screenshots/screen_08_Progress.png" width="230">
</p>

What the model looks at most:

<img src="ml/real_data/output/feature_importance_real.png" width="560">

## API key

The Groq key (optional, only rewrites the explanation sentence) goes in `backend/.env`.
Copy `backend/.env.example` to `.env` and paste the key. `.env` is in `.gitignore`, so it never goes to GitHub.
