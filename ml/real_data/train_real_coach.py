"""
AI Gym Assistant - step 2 of the real-data pipeline: train and test the coach model.

Question: after a lifter finishes an exercise, will they INCREASE, HOLD or DECREASE the weight
next session? The answer is learned from what 7 real lifters actually did (real_examples.csv).

Test design (strict): leave-one-lifter-out. The model is trained on 6 lifters and tested on the
7th, whom it has never seen; this is repeated 7 times. That is how the model will meet a new
user of the app. Model settings are chosen inside the training lifters only (nested), so the
held-out lifter is never used to pick anything.

Run:  python train_real_coach.py      (after prepare_real_data.py)
Writes to output/: coach_model_real.joblib, results.json, results_table.csv, per_lifter.csv,
confusion_matrix.png, feature_importance.csv, tree_rules.txt, training_log.txt, figures.
"""
import json
import os
import platform
import sys
import time

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_recall_fscore_support
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.tree import DecisionTreeClassifier, export_text

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backend"))  # ONE shared feature file: backend/coach_features.py
from coach_features import CATEGORICAL, LABELS, NUMERIC  # noqa: E402

OUT = os.path.join(HERE, "output")
SEED = 42
LOG = []


def log(msg):
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line)
    LOG.append(line)


def pipe(model):
    pre = ColumnTransformer([("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)], remainder="passthrough")
    return Pipeline([("pre", pre), ("model", model)])


def candidates():
    c = {}
    for d in (3, 4, 5, 6, 8):
        c[f"tree_d{d}"] = lambda d=d: DecisionTreeClassifier(max_depth=d, min_samples_leaf=25, class_weight="balanced", random_state=SEED)
    for d in (6, 10):
        c[f"forest_d{d}"] = lambda d=d: RandomForestClassifier(n_estimators=200, max_depth=d, min_samples_leaf=10, class_weight="balanced", random_state=SEED, n_jobs=-1)
    c["boosting"] = lambda: HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=200, class_weight="balanced", random_state=SEED)
    return c


def rule_fixed(df):
    """Baseline 1 (the rule from my Week 1 proposal): every set at 8+ reps -> increase, else hold."""
    return np.where(df.reps_min >= 8, "increase", "hold")


def rule_personal(df):
    """Baseline 2 (personal double progression): more reps than this lifter's usual at this exercise
    -> increase; clearly fewer (3+) -> decrease; otherwise hold."""
    return np.where(df.reps_vs_usual >= 1, "increase", np.where(df.reps_vs_usual <= -3, "decrease", "hold"))


def score(y, p):
    return {"accuracy": round(accuracy_score(y, p), 4),
            "macro_f1": round(f1_score(y, p, average="macro", labels=LABELS, zero_division=0), 4)}


def main():
    t0 = time.time()
    log(f"Python {platform.python_version()} | scikit-learn {sklearn.__version__} | pandas {pd.__version__} | seed {SEED}")
    df = pd.read_csv(os.path.join(OUT, "real_examples.csv"))
    X, y, g = df[NUMERIC + CATEGORICAL], df.next_action.values, df.lifter.values
    log(f"Loaded real_examples.csv: {len(df)} examples, {df.lifter.nunique()} real lifters, {df.exercise.nunique()} exercises")
    log("Label share: " + json.dumps(df.next_action.value_counts(normalize=True).round(3).to_dict()))

    logo = LeaveOneGroupOut()
    cands = candidates()
    # ---- nested model selection: for each held-out lifter, pick the setting by LOLO inside the other 6
    pred = {"AI coach (chosen per fold)": np.empty(len(df), dtype=object)}
    chosen = []
    for tr, te in logo.split(X, y, g):
        inner = {}
        for name, make in cands.items():
            ps = np.empty(len(tr), dtype=object)
            for itr, ite in logo.split(X.iloc[tr], y[tr], g[tr]):
                m = pipe(make()).fit(X.iloc[tr].iloc[itr], y[tr][itr])
                ps[ite] = m.predict(X.iloc[tr].iloc[ite])
            inner[name] = f1_score(y[tr], ps, average="macro", labels=LABELS)
        best = max(inner, key=inner.get)
        chosen.append((g[te][0], best, round(inner[best], 4)))
        m = pipe(cands[best]()).fit(X.iloc[tr], y[tr])
        pred["AI coach (chosen per fold)"][te] = m.predict(X.iloc[te])
    for lid, best, f in chosen:
        log(f"held-out lifter {lid}: setting chosen on the other 6 lifters = {best} (inner macro-F1 {f})")

    # ---- every candidate with plain leave-one-lifter-out, for the comparison table
    for name, make in cands.items():
        p = np.empty(len(df), dtype=object)
        for tr, te in logo.split(X, y, g):
            p[te] = pipe(make()).fit(X.iloc[tr], y[tr]).predict(X.iloc[te])
        pred[name] = p
    pred["baseline: always hold"] = np.array(["hold"] * len(df))
    pred["baseline: rule 8+ reps (proposal)"] = rule_fixed(df)
    pred["baseline: personal double progression"] = rule_personal(df)

    rows = []
    for name, p in pred.items():
        s = score(y, p)
        rows.append({"method": name, **s})
        log(f"{name:40s} accuracy={s['accuracy']:.3f}  macro-F1={s['macro_f1']:.3f}")
    res = pd.DataFrame(rows).sort_values("macro_f1", ascending=False)
    res.to_csv(os.path.join(OUT, "results_table.csv"), index=False)

    # ---- final model: the setting chosen most often, trained on ALL 7 lifters (this is what the app uses)
    final_name = pd.Series([c[1] for c in chosen]).mode()[0]
    final = pipe(cands[final_name]()).fit(X, y)
    joblib.dump(final, os.path.join(OUT, "coach_model_real.joblib"), compress=3)
    # the backend loads its copy from backend/model/
    os.makedirs(os.path.join(HERE, "..", "..", "backend", "model"), exist_ok=True)
    joblib.dump(final, os.path.join(HERE, "..", "..", "backend", "model", "coach_model_real.joblib"), compress=3)
    log(f"Final model: {final_name}, trained on all {len(df)} examples, saved to output/coach_model_real.joblib")

    main_p = pred["AI coach (chosen per fold)"]
    base_p = pred["baseline: personal double progression"]
    # per lifter
    per = []
    for lid in sorted(df.lifter.unique()):
        m = g == lid
        per.append({"lifter": lid, "examples": int(m.sum()), **{f"tree_{k}": v for k, v in score(y[m], main_p[m]).items()},
                    **{f"rule_{k}": v for k, v in score(y[m], base_p[m]).items()},
                    **{f"hold_{k}": v for k, v in score(y[m], np.array(["hold"] * m.sum())).items()}})
    per = pd.DataFrame(per)
    per.to_csv(os.path.join(OUT, "per_lifter.csv"), index=False)
    log("Per held-out lifter (AI coach vs personal rule, macro-F1):\n" + per[["lifter", "examples", "tree_macro_f1", "rule_macro_f1", "tree_accuracy", "rule_accuracy"]].to_string(index=False))
    log(f"AI coach beats the personal rule on {int((per.tree_macro_f1 > per.rule_macro_f1).sum())} of {len(per)} held-out lifters (macro-F1)")

    # cluster bootstrap over (lifter, exercise) series for the gain of tree over the personal rule
    rng = np.random.default_rng(SEED)
    keys = (df.lifter + "|" + df.exercise).values
    uk = np.unique(keys)
    pos = {k: np.where(keys == k)[0] for k in uk}
    diffs, tf, rf = [], [], []
    for _ in range(1000):
        idx = np.concatenate([pos[k] for k in rng.choice(uk, len(uk), replace=True)])
        a = f1_score(y[idx], main_p[idx], average="macro", labels=LABELS, zero_division=0)
        b = f1_score(y[idx], base_p[idx], average="macro", labels=LABELS, zero_division=0)
        tf.append(a); rf.append(b); diffs.append(a - b)
    q = lambda v: [round(float(np.quantile(v, .025)), 4), round(float(np.quantile(v, .975)), 4)]
    ci = {"tree_macro_f1": q(tf), "rule_macro_f1": q(rf), "tree_minus_rule": q(diffs)}
    log(f"95% CI (bootstrap over {len(uk)} lifter-exercise series): tree {ci['tree_macro_f1']}, rule {ci['rule_macro_f1']}, difference {ci['tree_minus_rule']}")

    pr, rc, f1, sup = precision_recall_fscore_support(y, main_p, labels=LABELS, zero_division=0)
    per_class = {l: {"precision": round(float(a), 3), "recall": round(float(b), 3), "f1": round(float(c), 3), "support": int(s)} for l, a, b, c, s in zip(LABELS, pr, rc, f1, sup)}
    cm = confusion_matrix(y, main_p, labels=LABELS)
    log("Confusion matrix of the AI coach (rows = what the lifter did, columns = predicted): " + json.dumps(dict(zip(LABELS, cm.tolist()))))

    # explainability
    names = list(final.named_steps["pre"].get_feature_names_out())
    imp = pd.Series(final.named_steps["model"].feature_importances_, index=[n.replace("remainder__", "").replace("cat__", "") for n in names]).sort_values(ascending=False)
    imp.to_csv(os.path.join(OUT, "feature_importance.csv"), header=["importance"])
    # a small depth-3 tree on the same data, only so a human can READ the main rules (the app uses the final model)
    small = pipe(cands["tree_d3"]()).fit(X, y)
    open(os.path.join(OUT, "tree_rules.txt"), "w").write("Readable depth-3 tree trained on all 7 real lifters (for explanation only; the app uses the final model: " + final_name + ")\n\n" + export_text(small.named_steps["model"], feature_names=[n.replace("remainder__", "").replace("cat__", "") for n in names]))
    log("Top features: " + json.dumps(imp.head(6).round(3).to_dict()))

    results = {"seed": SEED, "examples": len(df), "lifters": int(df.lifter.nunique()), "test": "leave-one-lifter-out (7 folds)",
               "final_model": final_name, "chosen_per_fold": chosen,
               "results": rows, "per_class_tree": per_class, "confusion_tree": cm.tolist(), "ci95": ci,
               "lifters_where_tree_beats_rule": int((per.tree_macro_f1 > per.rule_macro_f1).sum()),
               "label_share": df.next_action.value_counts(normalize=True).round(4).to_dict(),
               "runtime_seconds": round(time.time() - t0, 1)}
    json.dump(results, open(os.path.join(OUT, "results.json"), "w"), indent=2)
    figures(df, res, per, cm, imp)
    log(f"Done in {time.time() - t0:.1f} s")
    open(os.path.join(OUT, "training_log.txt"), "w").write("\n".join(LOG) + "\n")


def figures(df, res, per, cm, imp):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False})
    keep = ["baseline: always hold", "baseline: rule 8+ reps (proposal)", "baseline: personal double progression", "AI coach (chosen per fold)"]
    r = res.set_index("method").loc[keep]
    lab = ["Always hold", "Rule: 8+ reps\n(proposal)", "Personal double\nprogression", "AI coach\n(random forest)"]
    fig, ax = plt.subplots(figsize=(7.4, 3.6)); x = np.arange(4); w = .36
    ax.bar(x - w / 2, r.accuracy, w, color=["#94a3b8"] * 3 + ["#4d7c0f"], label="Accuracy")
    ax.bar(x + w / 2, r.macro_f1, w, color=["#cbd5e1"] * 3 + ["#84cc16"], label="Macro-F1")
    for i in range(4):
        ax.text(x[i] - w / 2, r.accuracy.iloc[i] + .015, f"{r.accuracy.iloc[i]:.1%}", ha="center", fontsize=8.5)
        ax.text(x[i] + w / 2, r.macro_f1.iloc[i] + .015, f"{r.macro_f1.iloc[i]:.2f}", ha="center", fontsize=8.5)
    ax.set_xticks(x); ax.set_xticklabels(lab); ax.set_ylim(0, 1); ax.legend(frameon=False, loc="upper left")
    ax.set_title(f"Real data: {len(df):,} decisions of 7 real lifters, each lifter tested unseen", loc="left", fontsize=11)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "real_results.png"), dpi=200); plt.close(fig)

    fig, ax = plt.subplots(figsize=(7.4, 3.4)); x = np.arange(len(per))
    ax.bar(x - .2, per.rule_macro_f1, .4, color="#94a3b8", label="Personal rule"); ax.bar(x + .2, per.tree_macro_f1, .4, color="#4d7c0f", label="AI coach")
    ax.set_xticks(x); ax.set_xticklabels([f"{a}\n({b})" for a, b in zip(per.lifter, per.examples)]); ax.set_ylabel("macro-F1"); ax.set_ylim(0, 1)
    ax.legend(frameon=False); ax.set_title("Each real lifter tested without being in training", loc="left", fontsize=11)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "real_per_lifter.png"), dpi=200); plt.close(fig)

    fig, ax = plt.subplots(figsize=(4.2, 3.6)); ax.imshow(cm, cmap="Greens")
    for i in range(3):
        for j in range(3):
            ax.text(j, i, cm[i, j], ha="center", va="center", color="black")
    ax.set_xticks(range(3)); ax.set_yticks(range(3)); ax.set_xticklabels(LABELS); ax.set_yticklabels(LABELS)
    ax.set_xlabel("predicted"); ax.set_ylabel("what the lifter did"); ax.set_title("Confusion matrix (real, unseen lifters)", fontsize=10)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "confusion_matrix_real.png"), dpi=200); plt.close(fig)

    fig, ax = plt.subplots(figsize=(6.4, 3.4)); top = imp.head(8)[::-1]
    ax.barh(top.index, top.values, color="#4d7c0f"); ax.set_title("What the AI looks at most (real data)", loc="left", fontsize=11)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "feature_importance_real.png"), dpi=200); plt.close(fig)


if __name__ == "__main__":
    main()
