"""
train_model.py  -  AI Gym Assistant (Intro to AI course project)

Trains a decision tree that predicts the next action for an exercise:
    increase / hold / decrease
from the last session (reps per set, effort, sessions at this weight) and the
lifter's profile. It compares the tree with two simple baselines and writes
proof files (log, model, charts, rules).

IMPORTANT, say this when you present: the labels in session_logs.csv come from a
coach-style reference policy plus 5% random noise (see generate_data.py). The
result shows that the training pipeline works. It does NOT show how the model
performs for real lifters.

Run:  python generate_data.py   (once, creates data/)
      python train_model.py
"""
import json
import os
import platform
import sys
import time
from datetime import datetime

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.metrics import (accuracy_score, classification_report, confusion_matrix, f1_score)
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.tree import DecisionTreeClassifier, export_text

SEED = 42
OUT = "training_output"
os.makedirs(OUT, exist_ok=True)
LOG_PATH = f"{OUT}/training_log.txt"
open(LOG_PATH, "w").close()


def log(msg=""):
    line = f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line)
    with open(LOG_PATH, "a", encoding="utf-8") as f:
        f.write(line + "\n")


NUMERIC = ["age", "body_kg", "weight_kg", "weight_to_body_ratio", "rep_min", "rep_max",
           "min_reps", "avg_reps", "rir", "sessions_at_weight", "week_in_block"]
CATEGORICAL = ["sex", "level", "goal", "role", "equipment"]
LABELS = ["decrease", "hold", "increase"]

t0 = time.time()
log("=== Training run started ===")
log(f"Python {platform.python_version()} | scikit-learn {sklearn.__version__} | pandas {pd.__version__} | seed {SEED}")

df = pd.read_csv("data/session_logs.csv")
log(f"Loaded data/session_logs.csv: {len(df)} rows, {df.profile_id.nunique()} fictional lifters, "
    f"{df.exercise.nunique()} exercises")
log("Label share: " + json.dumps(df.next_action.value_counts(normalize=True).round(3).to_dict()))

# Split by LIFTER, so the test set contains lifters the model has never seen.
splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED)
train_idx, test_idx = next(splitter.split(df, groups=df.profile_id))
train, test = df.iloc[train_idx], df.iloc[test_idx]
log(f"Train: {len(train)} rows ({train.profile_id.nunique()} lifters) | "
    f"Test: {len(test)} rows ({test.profile_id.nunique()} unseen lifters)")

X_train, y_train = train[NUMERIC + CATEGORICAL], train.next_action
X_test, y_test = test[NUMERIC + CATEGORICAL], test.next_action


def make_pipeline(depth):
    pre = ColumnTransformer([("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)],
                            remainder="passthrough")
    return Pipeline([("pre", pre),
                     ("tree", DecisionTreeClassifier(max_depth=depth, min_samples_leaf=20,
                                                     random_state=SEED))])


# 1) Learning-curve style evidence: accuracy for different tree depths.
log("--- Training with different tree depths (evidence that the model is really trained) ---")
curve = []
cv = GroupKFold(n_splits=5)
for depth in range(1, 9):
    m = make_pipeline(depth).fit(X_train, y_train)
    tr = accuracy_score(y_train, m.predict(X_train))
    # the depth is chosen with cross-validation on TRAIN lifters only (no peeking at the test set)
    cvs = cross_val_score(make_pipeline(depth), X_train, y_train, cv=cv, groups=train.profile_id).mean()
    te = accuracy_score(y_test, m.predict(X_test))
    curve.append((depth, tr, te, cvs))
    log(f"depth={depth}  train accuracy={tr:.3f}  cross-validation={cvs:.3f}  test accuracy={te:.3f}")
best_depth = max(curve, key=lambda r: (round(r[3], 3), -r[0]))[0]
log(f"Chosen depth: {best_depth} (best cross-validation accuracy on training lifters; smaller tree if tied)")

model = make_pipeline(best_depth).fit(X_train, y_train)
pred = model.predict(X_test)

# 2) Baselines on the same test rows
majority = pd.Series(["hold"] * len(test), index=test.index)
rule = np.where(test.min_reps >= test.rep_max, "increase", "hold")   # my simple rule baseline


def scores(name, y_pred):
    acc = accuracy_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred, average="macro", labels=LABELS, zero_division=0)
    log(f"{name:34s} accuracy={acc:.3f}  macro-F1={f1:.3f}")
    return dict(model=name, accuracy=round(acc, 4), macro_f1=round(f1, 4))


log("--- Results on unseen lifters ---")
results = [scores("Always 'hold' (majority baseline)", majority),
           scores("Rule: all sets at top reps -> increase", rule),
           scores(f"Decision tree (depth {best_depth})", pred)]

cm = confusion_matrix(y_test, pred, labels=LABELS)
log("Confusion matrix (rows = true, columns = predicted) order: " + ", ".join(LABELS))
for lab, row in zip(LABELS, cm):
    log(f"  {lab:9s} {row.tolist()}")
log("Per-class report:\n" + classification_report(y_test, pred, labels=LABELS, zero_division=0))

# 3) Proof files
joblib.dump(model, f"{OUT}/gym_next_action_model.joblib")
pd.DataFrame(results).to_csv(f"{OUT}/results_table.csv", index=False)
pd.DataFrame(curve, columns=["max_depth", "train_accuracy", "test_accuracy", "cv_accuracy"]).to_csv(
    f"{OUT}/depth_curve.csv", index=False)

names = list(model.named_steps["pre"].get_feature_names_out())
imp = pd.Series(model.named_steps["tree"].feature_importances_, index=names).sort_values(ascending=False)
imp.head(12).to_csv(f"{OUT}/feature_importance.csv", header=["importance"])
log("Top features: " + ", ".join(f"{k}={v:.2f}" for k, v in imp.head(5).items()))
with open(f"{OUT}/tree_rules.txt", "w", encoding="utf-8") as f:
    f.write(export_text(model.named_steps["tree"], feature_names=names, max_depth=6))

plt.figure(figsize=(5.5, 4.5))
plt.imshow(cm, cmap="Greens")
plt.xticks(range(3), LABELS)
plt.yticks(range(3), LABELS)
for i in range(3):
    for j in range(3):
        plt.text(j, i, cm[i, j], ha="center", va="center")
plt.xlabel("Predicted")
plt.ylabel("True")
plt.title("Confusion matrix (unseen lifters, synthetic labels)")
plt.tight_layout()
plt.savefig(f"{OUT}/confusion_matrix.png", dpi=150)
plt.close()

plt.figure(figsize=(6, 4))
plt.plot([r[0] for r in curve], [r[1] for r in curve], marker="o", label="train")
plt.plot([r[0] for r in curve], [r[2] for r in curve], marker="o", label="test (unseen lifters)")
plt.xlabel("Tree depth")
plt.ylabel("Accuracy")
plt.title("Training curve by tree depth")
plt.legend()
plt.grid(alpha=0.3)
plt.tight_layout()
plt.savefig(f"{OUT}/training_curve.png", dpi=150)
plt.close()

json.dump(dict(seed=SEED, best_depth=best_depth, train_rows=len(train), test_rows=len(test),
               results=results, note="Labels are synthetic (reference policy + 5% noise)."),
          open(f"{OUT}/results.json", "w"), indent=2)

log(f"Saved model and proof files in {OUT}/")
log(f"=== Training run finished in {time.time() - t0:.1f} s ===")
log("REMINDER: labels are synthetic, so this proves the pipeline works, not real-world accuracy.")
