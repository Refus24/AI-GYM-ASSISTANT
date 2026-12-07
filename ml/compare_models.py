"""
compare_models.py - AI Gym Assistant, Week 5: objective comparison of the three methods on the SAME unseen lifters.
Needs data/session_logs.csv and training_output/gym_next_action_model.joblib (run generate_data.py and train_model.py first).
Writes to experiment_output/: test_dataset.csv, comparison_table.csv, error_by_group.csv, failure_cases.csv, model_log.md
Run:  python compare_models.py
"""
import os
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, f1_score, precision_recall_fscore_support, confusion_matrix
from sklearn.model_selection import GroupShuffleSplit

SEED = 42
OUT = "experiment_output"
os.makedirs(OUT, exist_ok=True)
LABELS = ["decrease", "hold", "increase"]
NUMERIC = ["age", "body_kg", "weight_kg", "weight_to_body_ratio", "rep_min", "rep_max", "min_reps", "avg_reps", "rir", "sessions_at_weight", "week_in_block"]
CATEGORICAL = ["sex", "level", "goal", "role", "equipment"]

df = pd.read_csv("data/session_logs.csv")
# exactly the same split as train_model.py (by lifter, seed 42)
tr_idx, te_idx = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED).split(df, groups=df.profile_id))
test = df.iloc[te_idx].copy()
model = joblib.load("training_output/gym_next_action_model.joblib")

test["pred_always_hold"] = "hold"
test["pred_rule"] = np.where(test.min_reps >= test.rep_max, "increase", "hold")
test["pred_tree"] = model.predict(test[NUMERIC + CATEGORICAL])
test["pred_repeat_last"] = "hold"   # "repeat last weight" is the same decision as hold
test.to_csv(f"{OUT}/test_dataset.csv", index=False)

rows = []
for name, col in [("Always hold (= repeat last weight)", "pred_always_hold"), ("Rule baseline (non-AI)", "pred_rule"), ("Decision tree (AI)", "pred_tree")]:
    y, p = test.next_action, test[col]
    pr, rc, f1, _ = precision_recall_fscore_support(y, p, labels=LABELS, zero_division=0)
    rows.append(dict(method=name, accuracy=round(accuracy_score(y, p), 4), macro_f1=round(f1_score(y, p, average="macro", labels=LABELS, zero_division=0), 4),
                     **{f"precision_{l}": round(x, 3) for l, x in zip(LABELS, pr)}, **{f"recall_{l}": round(x, 3) for l, x in zip(LABELS, rc)}))
comp = pd.DataFrame(rows); comp.to_csv(f"{OUT}/comparison_table.csv", index=False)
print(comp.to_string(index=False))

# where do the methods fail? error rate by group
grp = []
for col in ["level", "sex", "week_in_block", "role"]:
    for v, g in test.groupby(col):
        grp.append(dict(group=col, value=v, rows=len(g), rule_error=round((g.pred_rule != g.next_action).mean(), 3), tree_error=round((g.pred_tree != g.next_action).mean(), 3)))
pd.DataFrame(grp).to_csv(f"{OUT}/error_by_group.csv", index=False)
print(pd.DataFrame(grp).to_string(index=False))

# AI failure cases: tree wrong; 100 random examples (seeded)
bad = test[test.pred_tree != test.next_action]
cols = ["profile_id", "date", "exercise", "level", "week_in_block", "deload_week", "weight_kg", "rep_min", "rep_max", "reps_per_set", "rir", "sessions_at_weight", "next_action", "pred_tree", "pred_rule"]
bad.sample(100, random_state=SEED)[cols].to_csv(f"{OUT}/failure_cases.csv", index=False)
cm = pd.crosstab(bad.next_action, bad.pred_tree)
print("tree errors", len(bad), "of", len(test), "\n", cm)

with open(f"{OUT}/model_log.md", "w", encoding="utf-8") as f:
    t = model.named_steps["tree"]
    f.write("# Model log (Week 5)\n\n")
    f.write(f"- Model: scikit-learn Pipeline = OneHotEncoder({', '.join(CATEGORICAL)}) + DecisionTreeClassifier\n")
    f.write(f"- Parameters: max_depth={t.max_depth}, min_samples_leaf={t.min_samples_leaf}, criterion={t.criterion}, random_state={t.random_state}\n")
    f.write(f"- Tree size: {t.get_n_leaves()} leaves, depth {t.get_depth()}\n")
    f.write(f"- Features: numeric {NUMERIC}; categorical {CATEGORICAL}\n")
    f.write(f"- Test set: {len(test)} rows, {test.profile_id.nunique()} lifters never seen in training (split seed {SEED})\n")
    f.write("- No prompt log: no generative model was scored this week (the optional Groq LLM only writes explanation text).\n")
print("done")
