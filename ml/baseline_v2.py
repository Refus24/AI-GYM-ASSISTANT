"""Evaluates the app's own fallback rule (server.py rule_action: increase / hold / decrease)
on the same unseen test lifters, next to the 2-class rule used in train_model.py.
Run: python baseline_v2.py  -> experiment_output/baseline_v2.json"""
import json, numpy as np, pandas as pd
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import accuracy_score, f1_score
LABELS = ["decrease", "hold", "increase"]
df = pd.read_csv("data/session_logs.csv")
_, te = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42).split(df, groups=df.profile_id))
t = df.iloc[te]
v2 = np.where(t.min_reps >= t.rep_max, "increase", np.where(t.min_reps < t.rep_min, "decrease", "hold"))
r = {"rule_v2_accuracy": round(accuracy_score(t.next_action, v2), 4),
     "rule_v2_macro_f1": round(f1_score(t.next_action, v2, average="macro", labels=LABELS, zero_division=0), 4),
     "note": "rule_v2 = the app's fallback rule in server.py (a set below the range -> decrease)"}
json.dump(r, open("experiment_output/baseline_v2.json", "w"), indent=2); print(r)
