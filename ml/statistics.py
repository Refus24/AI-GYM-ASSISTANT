"""Extra statistics for the report (theory section): cross-validation mean and spread,
generalization gap, cluster-bootstrap 95% confidence intervals, relative improvement over
the baseline, Gini impurity of the root node. Same data, same split (seed 42) as train_model.py.
Run: python statistics.py   ->  experiment_output/statistics.json and statistics.md"""
import json, warnings
import numpy as np, pandas as pd, joblib
from sklearn.metrics import accuracy_score, f1_score, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import GroupShuffleSplit, GroupKFold, cross_val_score
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier
warnings.filterwarnings("ignore")
SEED = 42
NUMERIC = ["age","body_kg","weight_kg","weight_to_body_ratio","rep_min","rep_max",
           "min_reps","avg_reps","rir","sessions_at_weight","week_in_block"]
CATEGORICAL = ["sex","level","goal","role","equipment"]
LABELS = ["decrease","hold","increase"]
df = pd.read_csv("data/session_logs.csv")
tr_idx, te_idx = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED).split(df, groups=df.profile_id))
train, test = df.iloc[tr_idx], df.iloc[te_idx]
Xtr, ytr, Xte, yte = train[NUMERIC+CATEGORICAL], train.next_action, test[NUMERIC+CATEGORICAL], test.next_action
model = joblib.load("training_output/gym_next_action_model.joblib")
def pipe(d):
    pre = ColumnTransformer([("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)], remainder="passthrough")
    return Pipeline([("pre", pre), ("tree", DecisionTreeClassifier(max_depth=d, min_samples_leaf=20, random_state=SEED))])
out = {"seed": SEED, "train_rows": len(train), "test_rows": len(test),
       "train_lifters": int(train.profile_id.nunique()), "test_lifters": int(test.profile_id.nunique())}
# 1) cross-validation mean +- std per depth (grouped by lifter, training lifters only)
cv = []
for d in range(1, 13):
    s = cross_val_score(pipe(d), Xtr, ytr, cv=GroupKFold(5), groups=train.profile_id)
    cv.append({"depth": d, "cv_mean": round(float(s.mean()), 4), "cv_std": round(float(s.std()), 4)})
out["cv_by_depth"] = cv
# 2) predictions
p_tree = model.predict(Xte)
p_rule = np.where(test.min_reps >= test.rep_max, "increase", "hold")
p_hold = np.array(["hold"] * len(test))
acc = lambda y, p: accuracy_score(y, p)
mf1 = lambda y, p: f1_score(y, p, average="macro", labels=LABELS, zero_division=0)
out["generalization_gap"] = {"train_accuracy": round(acc(ytr, model.predict(Xtr)), 4),
                             "test_accuracy": round(acc(yte, p_tree), 4)}
out["generalization_gap"]["gap"] = round(out["generalization_gap"]["train_accuracy"] - out["generalization_gap"]["test_accuracy"], 4)
# 3) cluster bootstrap over the 80 test lifters (1000 resamples)
rng = np.random.default_rng(SEED)
groups = test.profile_id.values; ug = np.unique(groups)
pos = {g: np.where(groups == g)[0] for g in ug}
y = yte.values; boots = {k: [] for k in ["tree_acc","rule_acc","hold_acc","tree_f1","rule_f1","diff_acc","diff_f1"]}
for _ in range(1000):
    idx = np.concatenate([pos[g] for g in rng.choice(ug, len(ug), replace=True)])
    ta, ra = acc(y[idx], p_tree[idx]), acc(y[idx], p_rule[idx])
    tf, rf = mf1(y[idx], p_tree[idx]), mf1(y[idx], p_rule[idx])
    boots["tree_acc"].append(ta); boots["rule_acc"].append(ra); boots["hold_acc"].append(acc(y[idx], p_hold[idx]))
    boots["tree_f1"].append(tf); boots["rule_f1"].append(rf); boots["diff_acc"].append(ta - ra); boots["diff_f1"].append(tf - rf)
ci = lambda v: [round(float(np.quantile(v, .025)), 4), round(float(np.quantile(v, .975)), 4)]
point = {"tree_acc": acc(y, p_tree), "rule_acc": acc(y, p_rule), "hold_acc": acc(y, p_hold),
         "tree_f1": mf1(y, p_tree), "rule_f1": mf1(y, p_rule)}
point["diff_acc"] = point["tree_acc"] - point["rule_acc"]; point["diff_f1"] = point["tree_f1"] - point["rule_f1"]
out["bootstrap_95ci"] = {k: {"point": round(float(point[k]), 4), "ci": ci(v)} for k, v in boots.items()}
out["relative_improvement_over_rule"] = {"accuracy": round((point["tree_acc"] - point["rule_acc"]) / point["rule_acc"], 4),
                                         "macro_f1": round((point["tree_f1"] - point["rule_f1"]) / point["rule_f1"], 4)}
# 4) per-class precision/recall and confusion matrices with counts
for name, p in [("tree", p_tree), ("rule", p_rule)]:
    pr, rc, f, n = precision_recall_fscore_support(y, p, labels=LABELS, zero_division=0)
    out[f"per_class_{name}"] = {l: {"precision": round(float(a), 3), "recall": round(float(b), 3), "f1": round(float(c), 3), "support": int(s)}
                                for l, a, b, c, s in zip(LABELS, pr, rc, f, n)}
    out[f"confusion_{name}"] = confusion_matrix(y, p, labels=LABELS).tolist()
out["test_label_share"] = {k: round(float(v), 4) for k, v in yte.value_counts(normalize=True).items()}
# 5) Gini impurity at the root and the first split
t = model.named_steps["tree"].tree_; names = list(model.named_steps["pre"].get_feature_names_out())
out["root"] = {"gini": round(float(t.impurity[0]), 4), "split_feature": names[t.feature[0]], "threshold": round(float(t.threshold[0]), 3),
               "n_leaves": int(model.named_steps["tree"].get_n_leaves()), "depth": int(model.named_steps["tree"].get_depth())}
json.dump(out, open("experiment_output/statistics.json", "w"), indent=2)
b = out["bootstrap_95ci"]
md = ["# Statistics for the report (seed 42, test = 80 unseen lifters)", "",
      "| Method | Accuracy | 95% CI | Macro-F1 | 95% CI |", "|---|---|---|---|---|",
      f"| Always hold | {b['hold_acc']['point']:.3f} | {b['hold_acc']['ci']} | 0.244 | - |",
      f"| Rule baseline | {b['rule_acc']['point']:.3f} | {b['rule_acc']['ci']} | {b['rule_f1']['point']:.3f} | {b['rule_f1']['ci']} |",
      f"| Decision tree | {b['tree_acc']['point']:.3f} | {b['tree_acc']['ci']} | {b['tree_f1']['point']:.3f} | {b['tree_f1']['ci']} |",
      f"| Tree minus rule | {b['diff_acc']['point']:.3f} | {b['diff_acc']['ci']} | {b['diff_f1']['point']:.3f} | {b['diff_f1']['ci']} |", "",
      f"Generalization gap (train - test accuracy): {out['generalization_gap']}", "",
      "Cross-validation by depth (mean +- std over 5 grouped folds):", ""] + \
     [f"- depth {c['depth']}: {c['cv_mean']:.4f} +- {c['cv_std']:.4f}" for c in cv] + ["", f"Root node: {out['root']}"]
open("experiment_output/statistics.md", "w").write("\n".join(md) + "\n")
print("\n".join(md))

# 6) How many tree errors fall on rows whose label disagrees with the generator's own policy (the 5% noise)?
def policy(r):
    deloads = r.level != "beginner"
    if r.week_in_block == 4 and deloads: return "decrease"
    if r.week_in_block == 5 and deloads: return "increase"
    if r.min_reps >= r.rep_max and r.rir >= 1: return "increase"
    if r.avg_reps < r.rep_min - 1 or (r.rir == 0 and r.min_reps < r.rep_min): return "decrease"
    return "hold"
pol = test.apply(policy, axis=1).values
noisy = pol != y
err = p_tree != y
out["noise_analysis"] = {"test_rows_with_noisy_label": int(noisy.sum()), "share_noisy": round(float(noisy.mean()), 4),
                         "tree_errors": int(err.sum()), "tree_errors_on_noisy_rows": int((err & noisy).sum()),
                         "tree_accuracy_vs_policy": round(float((p_tree == pol).mean()), 4),
                         "rule_accuracy_vs_policy": round(float((p_rule == pol).mean()), 4)}
json.dump(out, open("experiment_output/statistics.json", "w"), indent=2)
open("experiment_output/statistics.md", "a").write(f"\nNoise analysis: {out['noise_analysis']}\n")
print(out["noise_analysis"])
