"""Model definition shared by training, evaluation and the backend's fallback retrain."""

from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from .config import FOREST_PARAMS
from .features import CATEGORICAL


# ===== TRAINING STEP 5: THE MODEL (what type of AI this is) =====
# Supervised machine learning, classification: a RANDOM FOREST from scikit-learn.
# It is 200 decision trees; each tree gives its opinion and the average is the answer.
# It is NOT a neural network and NOT a chat AI (no ChatGPT or other outside AI is used).
def make_pipeline(estimator=None):
    """One-hot encode the equipment column, pass the numeric features through.

    One-hot = 'barbell' becomes its own 0/1 column, because a model needs numbers, not words.
    The estimator is a random forest (many small decision trees that vote), set in config.py.
    handle_unknown='ignore' means a new equipment word in live use cannot crash the server.
    """
    # part 1: turn the word column (equipment) into numbers
    pre = ColumnTransformer(
        [("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)], remainder="passthrough"
    )
    # part 2: the forest. .fit() on this object is the moment the model LEARNS.
    return Pipeline(
        [
            ("pre", pre),
            (
                "model",
                estimator if estimator is not None else RandomForestClassifier(**FOREST_PARAMS),
            ),
        ]
    )
