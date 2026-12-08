"""
AI Gym Assistant - step 3 (optional): does the 'unsure -> keep the weight' guard (G3) help or hurt?

The server adds three coaching guards on top of the model (see backend/server.py):
  G1 never add weight after a missed set / a set below the rep range
  G2 never cut weight after a session with every set done at your usual reps
  G3 if the model's top probability is under 40%, keep the weight
G1 and G2 need the planned sets and rep range, which the public logs do not record, so they are
safety rules and are NOT scored here. G3 only needs the model's probabilities, so it is tested with
the same leave-one-lifter-out design as train_real_coach.py.
Run:  python evaluate_guards.py     -> output/guard_check.txt
"""
import os
import sys

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backend"))
from coach_features import CATEGORICAL, LABELS, NUMERIC  # noqa: E402

df = pd.read_csv(os.path.join(HERE, "output", "real_examples.csv"))
X, y, g = df[NUMERIC + CATEGORICAL], df.next_action.values, df.lifter.values
proba = np.zeros((len(df), 3))
for tr, te in LeaveOneGroupOut().split(X, y, g):
    m = Pipeline([("pre", ColumnTransformer([("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)], remainder="passthrough")),
                  ("model", RandomForestClassifier(n_estimators=200, max_depth=10, min_samples_leaf=10, class_weight="balanced", random_state=42, n_jobs=-1))])
    m.fit(X.iloc[tr], y[tr])
    proba[te] = m.predict_proba(X.iloc[te])[:, [list(m.classes_).index(c) for c in LABELS]]
pred = np.array(LABELS)[proba.argmax(1)]
lines = ["Leave-one-lifter-out, final model setting (forest, depth 10), 7 real lifters", ""]
lines.append(f"{'threshold':>10} {'changed':>8} {'accuracy':>9} {'macro-F1':>9}")
for t in (0.0, 0.35, 0.40, 0.45, 0.50):
    p = np.where((proba.max(1) < t) & (pred != "hold"), "hold", pred)
    lines.append(f"{t:>10.2f} {int((p != pred).sum()):>8} {accuracy_score(y, p):>9.3f} {f1_score(y, p, average='macro', labels=LABELS):>9.3f}")
# when the model is sure, how often is it right?
lines.append("")
for lo, hi in ((0, .4), (.4, .5), (.5, .6), (.6, 1.01)):
    m_ = (proba.max(1) >= lo) & (proba.max(1) < hi)
    if m_.sum():
        lines.append(f"top probability {lo:.1f}-{min(hi,1):.1f}: {int(m_.sum()):5d} cases, right {accuracy_score(y[m_], pred[m_]):.3f}")
open(os.path.join(HERE, "output", "guard_check.txt"), "w").write("\n".join(lines) + "\n")
print("\n".join(lines))
