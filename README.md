# AI Gym Assistant

[![CI](https://github.com/Refus24/AI-GYM-ASSISTANT/actions/workflows/ci.yml/badge.svg)](https://github.com/Refus24/AI-GYM-ASSISTANT/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.12%20%7C%203.13-blue)
![Expo SDK](https://img.shields.io/badge/Expo%20SDK-58-000020)

A workout app that decides whether to **increase, hold or decrease** the weight of an exercise next session.
The decision comes from a random forest trained on **real training logs of 7 lifters** and is checked by explicit
safety rules. It reads the user's own history for that exercise and explains its advice with the user's own numbers.

Refik Saliji  South East European University 

<p>
  <img src="docs/screenshots/workout.png" width="220">
  <img src="docs/screenshots/ai_coach_after_sets.png" width="220">
  <img src="docs/screenshots/progress.png" width="220">
</p>

## Results

Every lifter is tested on a model that never saw them (leave-one-lifter-out). The model's settings are also chosen
without the test lifter (nested selection over 5 decision trees, 2 random forests and gradient boosting).

| Method | Accuracy | Macro-F1 |
|---|---|---|
| **AI coach (random forest, 200 trees)** | **51.2 %** | **0.500** |
| Personal double progression (best rule) | 44.2 % | 0.369 |
| Rule from the proposal (8+ reps → increase) | 39.0 % | 0.285 |
| Always hold | 45.7 % | 0.209 |

- Better than the best rule on 6 of 7 lifters; on the smallest one (L4, 272 examples) both are about equal (0.33 vs 0.34).
  95 % bootstrap CI of the macro-F1 gain: **+0.106 to +0.155**.
- When the model is at least 60 % sure it is right 70 % of the time; under 40 % it is right 37 % of the time,
  so in that case the app keeps the weight (guard G3).
- On the synthetic data of weeks 2–4 the same pipeline reaches 0.75 macro-F1. That is not a better result:
  the simulated lifters follow the rules that generated them, which is why the project moved to real data.

Full log, per-lifter table, confusion matrix and figures: [`data/results/real/`](data/results/real/) ·
step-by-step notebook with outputs: [`server/training/walkthrough.ipynb`](server/training/walkthrough.ipynb)

<img src="data/results/real/results.png" width="640">

## How it works

```
App (React Native / Expo) ──POST /api/recommend──► server (Python) ──► server/coach: features → random forest → guards
   today's sets + history                            routes → validation → inference          G1 G2 G3, one step max
```

1. When the last set of an exercise is ticked, the app sends today's sets and the user's history for that exercise.
2. `server/coach/features.py` turns the history into 21 numbers (reps compared to the user's usual, sessions at this
   weight, last weight change, estimated 1RM compared to recent sessions, …) plus the equipment type.
3. The random forest gives probabilities for decrease / hold / increase.
4. Safety rules in `server/coach/guards.py`: **G1** no increase after a missed set, **G2** no cut after a complete session
   at the usual or target reps, **G3** keep the weight when the model is under 40 % sure; the weight moves one equipment step at most.
5. The app shows the next weight and a sentence that quotes the user's last sessions.
   An optional language model (Groq) can reword that sentence but can never change the action or the weight.

**How the AI works, step by step, with proof:** [`docs/HOW_THE_AI_WORKS.md`](docs/HOW_THE_AI_WORKS.md).

**What changed after the professor's review, how the model was trained, where the data is:** [`docs/REVIEW_RESPONSE.md`](docs/REVIEW_RESPONSE.md).

Without the backend the app still works offline with the double-progression rule. Details: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md),
design decisions and their reasons: [`docs/DESIGN.md`](docs/DESIGN.md), model card: [`docs/MODEL_CARD.md`](docs/MODEL_CARD.md), data card: [`docs/DATA_CARD.md`](docs/DATA_CARD.md).

## Data

Public Strong and Hevy exports of 7 lifters from Kaggle (6) and GitHub (1); links and licenses in
[`data/SOURCES.md`](data/SOURCES.md).

28,690 working sets → 8,592 exercise sessions → **7,032 training examples**. The label of each example is what
that lifter actually did the next time (hold 45.7 %, increase 33.7 %, decrease 20.6 %).

## Run it

Works on Windows, macOS and Linux. Requirements: Python 3.12+ and Node.js 20+.
The AI runs on your own computer. A single-file Windows build is prepared in `tools/desktop/`, but no release has been published yet.

```bash
git clone https://github.com/Refus24/AI-GYM-ASSISTANT.git
cd AI-GYM-ASSISTANT
npm run setup           # .venv + pinned Python packages + npm packages
npm run open            # the app on http://localhost:8000
```

On Windows a double click on **`START.bat`** does all of this. To change the code use `npm start`: the app then reloads
after every save (http://localhost:8081).

`npm run setup`, `start`, `backend`, `app`, `phone`, `build`, `test`, `lint` and `train` do the same as the
`python run.py` commands below. Where to find each part of the code: [`docs/CODE_GUIDE.md`](docs/CODE_GUIDE.md).

| Command | What it does |
|---|---|
| `python run.py backend` | Backend only. Check http://localhost:8000/api/health |
| `python run.py phone` | App for **Expo Go** on a phone on the same Wi-Fi. Add `--tunnel` if the phone cannot reach the PC (university Wi-Fi often blocks it). Install the latest Expo Go (SDK 58). |
| `python run.py test` | 149 Python tests (pytest) and 91 app tests (Jest) |
| `python run.py lint` | ruff + mypy (Python), ESLint (app) |
| `python run.py show` | Show the data, the labels, the model and how it answers |
| `python run.py train` | Rebuild the examples from the raw logs and retrain the model (about 3 minutes) |
| `python run.py build` | Build the web app; `python run.py backend` then serves app + API from one port |
| `python run.py package` | Build the single-file desktop app |
| `python run.py catalogue` | Regenerate the app's catalogue after editing `data/catalogue/*.csv` |

The ML pipeline also runs directly: `python server/training/pipeline.py --dataset real|synthetic [--steps prepare,train,guards]`.

The Groq key is optional. Copy `server/.env.example` to `server/.env` and paste the key; `.env` is never committed.

## Project structure

```
app/                 what the user sees: mobile + web app (React Native, Expo)
  App.js               connects the parts below
  src/screens/         one file per page
  src/components/      buttons, cards, charts
  src/hooks/           state and actions: account, workout plan, meals, server, coach
  src/domain/          workout plans, calendar, statistics, coach request, banner text
  src/services/        server client and storage on the device
  src/clerk/           login with Clerk (used when a key is set)
server/              everything in Python
  api/                 the web server: addresses, security, accounts, the live AI answer
  coach/               the AI's core: features, safety rules, model (used by api and training)
  training/            trains the model; walkthrough notebook
data/                the data and what comes out of it
  lifters/             real workout logs of 7 people (sources in SOURCES.md)
  catalogue/           exercises, foods, split templates (the only copy)
  model/               the trained model the server loads
  results/             logs, tables and figures of each training run
tests/               pytest: features, safety rules, input checks, API, security
docs/                architecture, design, model card, data card, screenshots
deploy/              putting it online (with Dockerfile and render.yaml in the root)
tools/               desktop build, database backup, npm helper
```

Login with Clerk (email, Google, password reset, owner account): [`docs/CLERK_SETUP.md`](docs/CLERK_SETUP.md). Public demo link from your own PC: `npm run share`.

## Security and hosting

Passwords are stored as scrypt hashes and login tokens as hashes that expire after 30 days; repeated
guesses are blocked; input is size- and range-checked; production mode allows no other websites to call
the API. How to put it online, what it costs and what is still open: [`deploy/README.md`](deploy/README.md).

## Limits

- 7 lifters is a small sample, and they are app users who chose to publish their logs.
- The label is what lifters did, not what an expert coach would advise.
- The logs have no body weight, age or effort ratings, so the model does not use them.
- Training advice only, not medical advice. Food values are approximate.

## AI use

I used AI assistants to help write and review parts of the code and the documents.
The project idea, the decisions, the data choice and the evaluation are mine.

## Copyright

© 2026 Refik Saliji. All rights reserved. This code may not be copied, changed or reused without my permission.
The datasets keep their own licenses (see `data/SOURCES.md`).
