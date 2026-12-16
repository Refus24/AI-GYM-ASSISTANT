# Design decisions

Short notes on the choices in this project and why they were made.

## 1. Real data over synthetic data

Weeks 2–4 used 400 simulated lifters. A decision tree reached 96.5 % on them, but the labels came from the same
rules that generated the data, so the model only learned those rules back. From week 5 the model is trained on public
logs of 7 real lifters. The score is lower (macro-F1 0.50) but it measures something real. Both datasets still run
through the same pipeline (`--dataset synthetic|real`), so the comparison is fair and reproducible.

## 2. The label is what the lifter did next

There is no ground truth for the "right" next weight. The label is the lifter's own next decision on that exercise
(more than max(0.5 kg, 1 %) heavier → increase, lighter → decrease, otherwise hold). Pairs more than 28 days apart are
dropped: a long break is not a coaching decision.

## 3. Evaluation on unseen people

A random split would put sessions of the same person in training and test, and the model would learn that person.
Leave-one-lifter-out tests every lifter on a model that never saw them, which is the situation of a new app user.
Model settings are chosen inside each fold on the other 6 lifters only (nested selection), so the reported score is
not tuned on the test lifter. Macro-F1 is the main metric because "always hold" already gets 46 % accuracy.

## 4. One feature module for training and serving

`server/coach/features.py` is imported by the pipeline and by the backend. The app sends the raw history; the backend
computes features with the same function the model was trained with. A test checks that features of a session do not
change when later sessions are added (no future leakage).

## 5. Rules on top of the model

A model can be confidently wrong. Three explicit guards in `server/coach/guards.py` protect the user (no increase after a
missed set, no cut after a complete session, hold when the model is unsure) and the weight moves at most one equipment
step. G3 is scored offline with the same function: it changes 11 % of answers and raises macro-F1 from 0.499 to 0.506.
G1 and G2 need the planned sets and rep range, which public logs do not contain, so they are covered by unit and API tests.

## 6. Small dependencies

The backend uses Python's standard HTTP server and SQLite: no web framework to install or configure, and the whole
app fits in one desktop executable. The trade-off is less built-in tooling, which is why routing, validation and
inference are separate modules with their own tests.

## 7. One source of truth for catalogue data

Exercises, foods and split templates exist once, in `data/catalogue/`. The backend reads the CSV files; the app
cannot read CSV at run time offline, so `src/data/catalogue.js` is generated from them and a test fails if it is stale.

## 8. Offline first

The app saves on the device and works without the backend (rule baseline). With an account and a reachable backend
it uploads the whole state (`PUT /api/state`); the latest upload wins. This keeps the client simple and is tested for
authentication, isolation between users and overwrite order.

## 9. Distribution

The backend can serve the app's web build itself, so one process is enough. PyInstaller packs Python, the model, the
catalogue and the web build into one Windows executable, built and smoke-tested by GitHub Actions on every release tag.
