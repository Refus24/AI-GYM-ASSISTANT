<<<<<<< HEAD
# AI Gym Assistant

A workout app that tells you whether to **increase, hold or decrease** the weight next session, using a model trained on real lifting logs.

Built for *Introduction to Artificial Intelligence* at South East European University (Prof. Azir Aliu).
Refik Saliji, 132024.

<p>
  <img src="docs/screenshots/screen_07_ai_after_sets.png" width="230">
  <img src="docs/screenshots/21_ai_coach_banner.png" width="230">
  <img src="docs/screenshots/screen_08_Progress.png" width="230">
</p>

## How it works

```
App (React Native / Expo)  ──POST /api/recommend──►  Backend (Python)  ──►  Random forest (scikit-learn)
       localhost:8081            your sets + history        localhost:8000          backend/model/coach_model_real.joblib
```

1. You finish all sets of an exercise. The app sends today's sets and your history for that exercise.
2. `backend/coach_features.py` turns the history into 21 numbers (reps vs your usual, sessions at this weight, days since last time, ...).
3. The random forest predicts increase / hold / decrease with a probability.
4. Safety rules check it: no increase after a missed set, hold when the model is unsure (< 40%), max one weight step.
5. The app shows the next weight and a reason that quotes your own numbers.

If the backend is off, the app falls back to a simple rule (double progression).

## Data

Real workout logs from **7 lifters**, exported from the Strong and Hevy apps and published on Kaggle and GitHub.
Sources and licenses: [`ml/real_data/SOURCES.md`](ml/real_data/SOURCES.md).

| Step | Result |
|---|---|
| Raw sets | 28,690 |
| Sessions | 8,592 |
| Training examples (one per exercise, per session) | 7,032 |
| Label | what the lifter actually did next session: hold 45.7%, increase 33.7%, decrease 20.6% |

Cleaning: [`ml/real_data/prepare_real_data.py`](ml/real_data/prepare_real_data.py)

## Training and results

Training: [`ml/real_data/train_real_coach.py`](ml/real_data/train_real_coach.py) · Log: [`ml/real_data/output/training_log.txt`](ml/real_data/output/training_log.txt)

Evaluation is **leave-one-lifter-out**: train on 6 people, test on the 7th, repeat for all 7.
The model settings are chosen only on the 6 training people each time (5 decision trees, 2 random forests and gradient boosting were compared).

| Method | Accuracy | Macro-F1 |
|---|---|---|
| **AI coach (random forest, 200 trees)** | **51.2%** | **0.50** |
| Personal double progression (best rule) | 44.2% | 0.37 |
| Rule from my proposal (8+ reps → increase) | 39.0% | 0.29 |
| Always hold | 45.7% | 0.21 |

The model is better than the best rule on 6 of the 7 lifters (one tie). When it is 60%+ sure, it is right about 70% of the time.

<img src="ml/real_data/output/real_results.png" width="620">

The whole process step by step, with the output of every step: [`ml/AI_Gym_Walkthrough.ipynb`](ml/AI_Gym_Walkthrough.ipynb)

> Weeks 2–4 used generated data and reached 96.5%, but only because the model learned the rules I used to generate it. That is why I moved to real data. The old files are kept in `ml/archive_weeks2-4_synthetic/`.

## Installation

**Prerequisites:** Windows, Python 3.10+, Node.js 18+

**Steps**

```bash
git clone https://github.com/<your-username>/AI-Gym-Assistant.git
cd AI-Gym-Assistant
```

Then double-click `START_DEMO.bat`. It starts the backend and the app and opens the browser. `STOP_ALL.bat` stops both.
The first start installs the Python and Node packages.

Manual start:

```bash
# backend
cd backend
pip install -r requirements.txt
python server.py            # http://localhost:8000/api/health

# app (second terminal)
cd app
npm install
npx expo start --web        # http://localhost:8081
```

**Optional:** the Groq API key (only rewrites the explanation sentence, never the weight) goes in `backend/.env`.
Copy `backend/.env.example` to `backend/.env` and paste the key. `.env` is in `.gitignore`.

**Tests**

```bash
python tests/run_tests.py   # 31 tests
```

## Features

- 🏋️ Workout plans by level and split, set logging, rest timer
- 🤖 Next-weight advice from a model trained on real data, with a reason based on your own history
- 🛡️ Safety rules on top of the model, and an offline fallback rule
- 🍽️ Nutrition tracking with 177 foods and daily targets
- 📈 Progress charts
- 🔐 Accounts with hashed passwords (PBKDF2), data saved in SQLite

## Project structure

```
app/        React Native (Expo) app
backend/    Python server, feature code and the trained model
ml/         real data, training scripts, notebook (old synthetic work in archive_weeks2-4_synthetic/)
  real_data/  real logs, scripts and outputs (log, tables, charts)
tests/      31 backend tests
docs/       screenshots, figures, architecture
scripts/    helper .bat files (phone / QR, firewall, VS Code, notebook)
```

## AI use

I used AI tools (Claude) to help write and check parts of the code and documents. The project idea, decisions and testing are mine.

## License

MIT, see [`LICENSE`](LICENSE). The datasets keep their own licenses (see `ml/real_data/SOURCES.md`).
=======
# AI-GYM-ASSISTANT
AI, gym app to help you with training 
>>>>>>> a068f7ac3efb00dc7035bea0a736912cfb5e5a5b
