"""Paths and settings shared by the backend, the ML pipeline and the tests."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent

# Web build of the app (``npx expo export --platform web`` in app/). When it exists the
# backend also serves the app, so one process is enough (used by the desktop download).
WEB_DIR = ROOT / "app" / "dist"

# Single source of truth for the catalogue data (exercises, foods, split templates).
CATALOGUE_DIR = ROOT / "data" / "catalogue"

# Real workout logs of the 7 lifters (one CSV per lifter, sources in data/SOURCES.md).
LIFTERS_DIR = ROOT / "data" / "lifters"

# Readable copy of the labelled training examples; written by server/training/pipeline.py.
LABELLED_DIR = ROOT / "data" / "labelled"

# Trained model used by the backend; written by server/training/pipeline.py.
MODEL_PATH = ROOT / "data" / "model" / "coach_model.joblib"

# Reports, tables and figures of each pipeline run (data/results/real, data/results/synthetic).
RESULTS_DIR = ROOT / "data" / "results"

RANDOM_SEED = 42

# Model chosen by the leave-one-lifter-out search (see data/results/real/training_log.txt).
FOREST_PARAMS = dict(
    n_estimators=200,  # number of trees in the forest
    max_depth=10,  # most questions one tree may ask in a row
    min_samples_leaf=10,  # an answer must be based on at least 10 examples
    class_weight="balanced",  # 'decrease' is rare, so its examples count for more
    random_state=RANDOM_SEED,  # same result every time it is trained
    n_jobs=-1,  # use all processor cores
)

# Safety rules (see server/coach/guards.py).
CONFIDENCE_THRESHOLD = 0.40  # G3: below this the weight is kept
MAX_STEP_KG = 5.0  # the advice never moves the weight more than this
DEFAULT_STEP_KG = 2.5
