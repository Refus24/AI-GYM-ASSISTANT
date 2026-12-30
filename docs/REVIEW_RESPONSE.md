# For the professor: what was asked, what changed, how the AI was trained

Student: Refik Saliji (132024). Project: AI Gym Assistant. Everything here is code; the weekly course documents are handed in separately.

## 1. The seven review points and what was done

| # | Professor's point | What it was | What it is now |
|---|---|---|---|
| 1 | Break up the big files | `app/App.js` 103.6 KB, `backend/server.py` 22.3 KB | `app/App.js` is 6.7 KB and only connects the parts: `app/src/screens/` (7 pages), `components/`, `hooks/`, `domain/`, `services/`. The server is split into `server/api/` modules: `routes.py` (addresses), `validation.py` (input checks), `inference.py` (the AI answer), `db.py`, `security.py`, `explain.py`. |
| 2 | One shared feature and safety module (no training-serving skew) | features lived in `backend/`, training in `ml/` | `server/coach/` (`features.py`, `guards.py`, `model.py`, `config.py`) is imported by **both** the training pipeline and the live server, so offline results match live answers. |
| 3 | One ML pipeline | two parallel tracks (synthetic and real) | One pipeline: `python server/training/pipeline.py --dataset real` or `--dataset synthetic` (`npm run train` for real). |
| 4 | One source for catalogue data | CSV copies in two folders plus a JS copy | `data/catalogue/` is the only copy (exercises, foods, split templates). `python run.py catalogue` generates `app/src/data/catalogue.js`; a test fails if they differ. |
| 5 | Real pytest suite | one `run_tests.py` and a CSV log | `tests/`: `test_api`, `test_features`, `test_guards`, `test_catalogue`, `test_pipeline`, `test_validation`, `test_clerk`, `test_usda_import`, plus 15 Jest suites for the app. 149 Python tests and 91 app tests, all passing. Covers bad input, safety-rule edge cases and offline-to-online sync. |
| 6 | Repository bloat (37.5 MB) | big generated CSVs, zips, video, duplicate models | `.gitignore` expanded; one model file (`data/model/coach_model.joblib`); no zips, no video; generated data is rebuilt by the pipeline. |
| 7 | Launchers and requirements | 12 `.bat` files, 27-byte requirements | no `.bat` files: `npm start` / `python run.py ...`; `requirements.txt` pins every package. |

Also added after the review: FastAPI server, stronger passwords and login tokens, rate limits, account deletion, optional Clerk login, Docker/Render files (not yet deployed).

## 2. How the AI was trained (my own model, no outside AI)

1. **Data:** real workout logs of 7 lifters in `data/lifters/` (sources and licences in `data/SOURCES.md`): 28,690 sets.
2. **Examples:** `server/training/datasets/common.py` groups sets into sessions and asks, for each session, "what did this lifter do with the weight next time?" (increase / hold / decrease). That gives 7,032 examples.
3. **Features:** `server/coach/features.py` turns each session and the lifter's own history into 21 numbers.
4. **Model:** a random forest (scikit-learn), compared with smaller trees and with simple rules, in `server/training/evaluation/`.
5. **Honest test:** leave-one-lifter-out. Train on 6 lifters, test on the 7th, repeat 7 times, so every score is on a person the model never saw.
6. **Final model:** trained on all 7 lifters and saved to `data/model/coach_model.joblib`. The server loads it at start-up.
7. **Safety rules** (`server/coach/guards.py`) can only make advice safer: no increase after a missed set (G1), no cut after a good session (G2), keep the weight when the model is unsure (G3), one step at most.

## 3. Does it work?

| Method (unseen lifters) | Accuracy | Macro-F1 |
|---|---|---|
| **AI coach (random forest)** | **51.2 %** | **0.500** |
| Best simple rule (personal double progression) | 44.2 % | 0.369 |
| Always "hold" | 45.7 % | 0.209 |
| Rule "8+ reps" from my proposal | 39.0 % | 0.285 |

The AI beats the best rule for 6 of 7 lifters (gain +0.13 macro-F1, 95 % interval +0.11 to +0.16). It is not highly accurate: people's choices are noisy, so the safety rules matter. Run it yourself: `npm run train` (about 5 minutes) prints the same numbers every time (seed 42).

## 4. Where everything is

```
app/        the mobile and web app (React Native, Expo)
server/
  api/        web server: addresses, input checks, accounts, security, the live AI answer
  coach/      the AI core shared by training and server: features, safety rules, model
  training/   the pipeline that trains and tests the model; walkthrough notebook
data/
  lifters/    raw workout logs of the 7 lifters
  catalogue/  exercises, foods, split templates (the only copy)
  model/      the trained model the server loads
  results/    training logs, tables and figures (results.png, confusion_matrix.png ...)
tests/      Python tests          docs/   architecture, model card, data card, guides
deploy/     hosting files         tools/  helpers
```

Run it: open the folder in VS Code, Terminal > Run Task > "1. Run the app". Prove the training: task "2. Train the AI".
