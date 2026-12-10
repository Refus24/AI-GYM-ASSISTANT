"""Paths and settings shared by the backend, the ML pipeline and the tests."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Web build of the app (``npx expo export --platform web`` in app/). When it exists the
# backend also serves the app, so one process is enough (used by the desktop download).
WEB_DIR = ROOT / "app" / "dist"

# Single source of truth for the catalogue data (exercises, foods, split templates).
CATALOGUE_DIR = ROOT / "data" / "catalogue"

# Real workout logs of the 7 lifters (one CSV per lifter, sources in data/SOURCES.md).
LIFTERS_DIR = ROOT / "data" / "lifters"

# Trained model used by the backend; written by ml/pipeline.py.
MODEL_PATH = ROOT / "models" / "coach_model.joblib"

# Reports, tables and figures of each pipeline run (results/real, results/synthetic).
RESULTS_DIR = ROOT / "results"

RANDOM_SEED = 42

# Model chosen by the leave-one-lifter-out search (see results/real/training_log.txt).
FOREST_PARAMS = dict(
    n_estimators=200,
    max_depth=10,
    min_samples_leaf=10,
    class_weight="balanced",
    random_state=RANDOM_SEED,
    n_jobs=-1,
)

# Safety rules (see gymcoach/guards.py).
CONFIDENCE_THRESHOLD = 0.40  # G3: below this the weight is kept
MAX_STEP_KG = 5.0  # the advice never moves the weight more than this
DEFAULT_STEP_KG = 2.5
