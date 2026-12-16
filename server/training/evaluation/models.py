"""The model settings that are compared, the two rule baselines and how predictions are scored."""

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import GroupKFold, LeaveOneGroupOut
from sklearn.tree import DecisionTreeClassifier

from server.coach.config import FOREST_PARAMS, RANDOM_SEED
from server.coach.features import LABELS
from server.coach.model import make_pipeline


# The model settings that compete with each other. The best one is picked by testing, not by me.
def candidates(names=None):
    c = {}
    # single decision trees of different sizes
    for d in (3, 4, 5, 6, 8):
        c[f"tree_d{d}"] = lambda d=d: DecisionTreeClassifier(
            max_depth=d, min_samples_leaf=25, class_weight="balanced", random_state=RANDOM_SEED
        )
    # random forests (the winner)
    for d in (6, 10):
        c[f"forest_d{d}"] = lambda d=d: RandomForestClassifier(**{**FOREST_PARAMS, "max_depth": d})
    # gradient boosting, another common method
    c["boosting"] = lambda: HistGradientBoostingClassifier(
        max_depth=4,
        learning_rate=0.05,
        max_iter=200,
        class_weight="balanced",
        random_state=RANDOM_SEED,
    )
    return {k: v for k, v in c.items() if names is None or k in names}


def rule_fixed(df):
    """Baseline from the week 1 proposal: every set at 8+ reps -> increase, else hold."""
    return np.where(df.reps_min >= 8, "increase", "hold")


def rule_personal(df):
    """Personal double progression: more reps than usual -> increase; 3+ fewer -> decrease."""
    return np.where(
        df.reps_vs_usual >= 1, "increase", np.where(df.reps_vs_usual <= -3, "decrease", "hold")
    )


def score(y, p):
    return {
        "accuracy": round(accuracy_score(y, p), 4),
        "macro_f1": round(f1_score(y, p, average="macro", labels=LABELS, zero_division=0), 4),
    }


def splitter(cfg):
    return (
        LeaveOneGroupOut()
        if cfg["cv"] == "leave-one-lifter-out"
        else GroupKFold(n_splits=cfg["folds"])
    )


def cross_predict(make, X, y, g, cv):
    # tr = the rows used for learning, te = the rows used for testing (a different person)
    p = np.empty(len(y), dtype=object)
    for tr, te in cv.split(X, y, g):
        p[te] = make_pipeline(make()).fit(X.iloc[tr], y[tr]).predict(X.iloc[te])
    return p
