# AI Gym Assistant

A mobile app (React Native / Expo) with a Python backend that tells a lifter, after each exercise, whether to
**increase, hold or decrease** the weight next time, with a reason. The decision comes from a **decision tree**
(scikit-learn) and is compared with non-AI rules. Course: Introduction to AI, SEEU Tetovo. Author: Refik Saliji (132024).

All training data is **synthetic** (`ml/generate_data.py`, seed 42). Food values are approximate.

## Folders
| Path | What it is |
|---|---|
| `app/` | React Native app: login, onboarding, Workout, Progress, Nutrition, Profile |
| `backend/` | Python backend (`server.py`, standard library + SQLite) and the saved model in `backend/model/` |
| `ml/` | Data generator, training, comparison and statistics scripts, notebook, data, outputs |
| `tests/` | `run_tests.py` (27 tests) and the test logs |
| `docs/` | Architecture, data card, data dictionary, figures, screenshots |

## Run it (Windows)
1. `Start_Backend.bat` – the first run creates `backend/.venv` and installs pandas, scikit-learn and joblib (needs internet). Keep the window open.
2. Open http://localhost:8000/api/health – it shows `ok`, the loaded model, 177 foods and 49 exercises.
3. `app/RUN_APP.bat` – the first run installs the app packages (2-5 minutes); then the app opens in the browser.
4. Phone (optional): `Start_Phone_QR.bat`, scan with Expo Go; in the app go to Profile → Server and type `http://<PC IP>:8000`.
5. `Open_Walkthrough.bat` – the Jupyter notebook: data, training, results and a live prediction.
6. Tests: `python tests/run_tests.py` (27/27 pass).

## Results (80 unseen lifters, 23,747 sessions)
| Method | Accuracy (95% CI) | Macro-F1 |
|---|---|---|
| Always hold | 57.9% (56.2–59.8) | 0.244 |
| Rule: lowest set at top of range → increase | 71.0% (69.6–72.6) | 0.498 |
| App rule (also decreases) | 72.1% | 0.560 |
| Decision tree (depth 8) | 96.5% (96.2–96.7) | 0.956 |

830 of the tree's 838 errors fall on the 5% of labels that were changed at random: the tree learned the label policy back.
The result therefore proves the pipeline and shows the tree can learn a multi-factor policy; it is **not** real-world accuracy.
Details: `ml/experiment_output/statistics.md`.

## Groq (optional)
Copy `backend/.env.example` to `backend/.env` and add your own key. The language model only writes the explanation
sentence; it cannot change the action or the weight. Never commit `.env`.
