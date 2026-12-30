# How to run it and how to show that I trained the AI myself

## Open the project in VS Code (once)

1. Start VS Code. Menu **File > Open Folder...** and choose `AI-GYM-ASSISTANT` (the folder that contains `package.json`).
2. If VS Code asks "Do you trust the authors", click **Yes**.
3. Python and Node.js must be installed (they already are on this laptop). First time on a new computer only:
   menu **Terminal > Run Task... > 4. First-time setup (once)**.

## Run it: no typing needed

**Easiest:** double-click `START.bat` in the project folder. The app opens at http://localhost:8000. The first start after
a change takes about a minute longer. Close the black window to stop it.

Or in VS Code:

Menu **Terminal > Run Task...** then pick:

| Task | What it does |
|---|---|
| 1. Run the app (backend + app) | Starts the server (port 8000) and the app (port 8081). Open http://localhost:8081 in the browser. |
| 2. Train the AI (shows the proof) | Trains the random forest from the raw data again (about 5 minutes). |
| 2b. Show the data and how the AI answers | Prints the data per person, the labels, the model type and example answers (a few seconds). |
| 3. Run all tests | 149 Python tests and 91 app tests. |

Typing instead: open the terminal (**Terminal > New Terminal**) and type `npm start`, `npm run train` or `npm test`.

## Proof that I trained the model (show these, in this order)

1. **The raw data:** `data/lifters/` has 7 real lifters' workout logs (sources in `data/SOURCES.md`).
2. **The training code:** `server/coach/features.py` (the 21 numbers) and `server/training/pipeline.py` (train + test).
3. **Run the training live:** task "2. Train the AI". The terminal prints each model, its accuracy, and the final line
   "Final model: forest_d10, trained on all 7032 examples". Same numbers every time (seed 42).
4. **The saved result:** `data/results/real/training_log.txt` (full log), `results_table.csv` and the pictures
   `results.png`, `confusion_matrix.png`, `feature_importance.png` in the same folder.
5. **The model file the app loads:** `data/model/coach_model.joblib`. The server prints
   "real-data coach (random forest, 7 real lifters)" at http://localhost:8000/api/health.
6. **Step by step with outputs:** `server/training/walkthrough.ipynb`.

## The numbers to say (tested on lifters the model never saw)

- 7 lifters, 28,690 sets, 7,032 decisions.
- AI coach: 51.2 % accuracy, macro-F1 0.50. Best simple rule: 44.2 %, macro-F1 0.37.
- The AI beats the rule for 6 of 7 lifters. Gain in macro-F1: +0.13 (95 % interval +0.11 to +0.16).
- It is not very accurate (about 51 %). Say that honestly: people's choices are noisy; the safety rules keep the advice safe.
