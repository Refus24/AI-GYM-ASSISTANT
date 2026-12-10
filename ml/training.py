"""Model selection, evaluation and reporting, the same for every dataset."""

import json
import platform
import time

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_fscore_support,
)
from sklearn.model_selection import GroupKFold, LeaveOneGroupOut
from sklearn.tree import DecisionTreeClassifier, export_text

from gymcoach import guards
from gymcoach.config import FOREST_PARAMS, RANDOM_SEED
from gymcoach.features import CATEGORICAL, LABELS, NUMERIC
from gymcoach.model import make_pipeline

AI_ROW = "AI coach (chosen per fold)"
RULE_ROW = "baseline: personal double progression"


class Log:
    def __init__(self):
        self.lines = []

    def __call__(self, msg):
        line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
        print(line, flush=True)
        self.lines.append(line)


def candidates(names=None):
    c = {}
    for d in (3, 4, 5, 6, 8):
        c[f"tree_d{d}"] = lambda d=d: DecisionTreeClassifier(
            max_depth=d, min_samples_leaf=25, class_weight="balanced", random_state=RANDOM_SEED
        )
    for d in (6, 10):
        c[f"forest_d{d}"] = lambda d=d: RandomForestClassifier(**{**FOREST_PARAMS, "max_depth": d})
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
    p = np.empty(len(y), dtype=object)
    for tr, te in cv.split(X, y, g):
        p[te] = make_pipeline(make()).fit(X.iloc[tr], y[tr]).predict(X.iloc[te])
    return p


def evaluate(df, cfg, out_dir, log, deploy_path=None):
    """Compare candidates and baselines on unseen lifters, save the final model and the report."""
    start = time.time()
    log(
        f"Python {platform.python_version()} | scikit-learn {sklearn.__version__} "
        f"| pandas {pd.__version__} | seed {RANDOM_SEED}"
    )
    X, y, groups = df[NUMERIC + CATEGORICAL], df.next_action.values, df.lifter.values
    log(
        f"Dataset '{cfg['name']}': {len(df)} examples, {df.lifter.nunique()} lifters, "
        f"{df.exercise.nunique()} exercises"
    )
    label_share = df.next_action.value_counts(normalize=True)
    log("Label share: " + json.dumps(label_share.round(3).to_dict()))
    cands = candidates(cfg.get("candidates"))

    ai_pred, chosen = _nested_selection(X, y, groups, cfg, cands, log)
    pred = _all_predictions(df, X, y, groups, cfg, cands, ai_pred)
    rows, table = _results_table(y, pred, out_dir, log)

    final_name = pd.Series([c[1] for c in chosen]).mode()[0]
    final = make_pipeline(cands[final_name]()).fit(X, y)
    _save_final_model(final, final_name, len(df), deploy_path, log)

    per_lifter, wins = _per_lifter(df, y, groups, pred[AI_ROW], pred[RULE_ROW], out_dir, log)
    ci = bootstrap_ci(df, y, pred[AI_ROW], pred[RULE_ROW], cfg["bootstrap"])
    log(
        f"95% CI (bootstrap over lifter-exercise series): tree {ci['tree_macro_f1']}, "
        f"rule {ci['rule_macro_f1']}, difference {ci['tree_minus_rule']}"
    )
    per_class = _per_class(y, pred[AI_ROW])
    cm = confusion_matrix(y, pred[AI_ROW], labels=LABELS)
    log(
        "Confusion matrix of the AI coach (rows = what the lifter did, columns = predicted): "
        + json.dumps(dict(zip(LABELS, cm.tolist(), strict=True)))
    )
    importance = _explain(final, final_name, X, y, out_dir, log)

    results = {
        "dataset": cfg["name"],
        "seed": RANDOM_SEED,
        "examples": len(df),
        "lifters": int(df.lifter.nunique()),
        "test": cfg["cv"],
        "final_model": final_name,
        "chosen_per_fold": chosen,
        "results": rows,
        "per_class_tree": per_class,
        "confusion_tree": cm.tolist(),
        "ci95": ci,
        "lifters_where_tree_beats_rule": wins,
        "label_share": label_share.round(4).to_dict(),
        "runtime_seconds": round(time.time() - start, 1),
    }
    (out_dir / "results.json").write_text(json.dumps(results, indent=2))
    figures(df, table, per_lifter, cm, importance, out_dir, cfg)
    log(f"Done in {time.time() - start:.1f} s")
    return results


def _nested_selection(X, y, groups, cfg, cands, log):
    """For each held-out group, choose the model setting using only the other groups.

    Returns the AI coach's prediction for every example (each made by a model that never
    saw that lifter) and the setting chosen in each fold.
    """
    ai_pred = np.empty(len(y), dtype=object)
    chosen = []
    for train, test in splitter(cfg).split(X, y, groups):
        if cfg["nested"]:
            inner = {
                name: f1_score(
                    y[train],
                    cross_predict(make, X.iloc[train], y[train], groups[train], splitter(cfg)),
                    average="macro",
                    labels=LABELS,
                )
                for name, make in cands.items()
            }
            best = max(inner, key=inner.get)
            if cfg["cv"] == "leave-one-lifter-out":
                held_out = str(groups[test][0])
            else:
                held_out = f"fold of {len(set(groups[test]))} lifters"
            chosen.append((held_out, best, round(inner[best], 4)))
        else:
            best = cfg["default_model"]
            chosen.append((f"fold of {len(set(groups[test]))} lifters", best, None))
        model = make_pipeline(cands[best]()).fit(X.iloc[train], y[train])
        ai_pred[test] = model.predict(X.iloc[test])
    for held_out, best, inner_f1 in chosen:
        note = f" (inner macro-F1 {inner_f1})" if inner_f1 is not None else ""
        log(f"held-out {held_out}: setting chosen on the other lifters = {best}{note}")
    return ai_pred, chosen


def _all_predictions(df, X, y, groups, cfg, cands, ai_pred):
    """Predictions of the AI coach, every single candidate and the three baselines."""
    pred = {AI_ROW: ai_pred}
    cv = splitter(cfg)
    for name, make in cands.items():
        pred[name] = cross_predict(make, X, y, groups, cv)
    pred["baseline: always hold"] = np.array(["hold"] * len(df))
    pred["baseline: rule 8+ reps (proposal)"] = rule_fixed(df)
    pred[RULE_ROW] = rule_personal(df)
    return pred


def _results_table(y, pred, out_dir, log):
    rows = []
    for name, predicted in pred.items():
        scores = score(y, predicted)
        rows.append({"method": name, **scores})
        log(f"{name:40s} accuracy={scores['accuracy']:.3f}  macro-F1={scores['macro_f1']:.3f}")
    table = pd.DataFrame(rows).sort_values("macro_f1", ascending=False)
    table.to_csv(out_dir / "results_table.csv", index=False)
    return rows, table


def _save_final_model(final, final_name, n_examples, deploy_path, log):
    if deploy_path is None:
        log(
            f"Final model: {final_name} "
            "(not deployed; only the real-data model is used by the backend)"
        )
        return
    deploy_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(final, deploy_path, compress=3)
    shown = deploy_path.relative_to(deploy_path.parents[1])
    log(f"Final model: {final_name}, trained on all {n_examples} examples, saved to {shown}")


def _per_lifter(df, y, groups, ai_pred, rule_pred, out_dir, log):
    """AI coach vs the personal rule on each held-out lifter."""
    rows = []
    for lifter in sorted(df.lifter.unique()):
        mask = groups == lifter
        tree = score(y[mask], ai_pred[mask])
        rule = score(y[mask], rule_pred[mask])
        rows.append(
            {
                "lifter": lifter,
                "examples": int(mask.sum()),
                **{f"tree_{k}": v for k, v in tree.items()},
                **{f"rule_{k}": v for k, v in rule.items()},
            }
        )
    per_lifter = pd.DataFrame(rows)
    per_lifter.to_csv(out_dir / "per_lifter.csv", index=False)
    wins = int((per_lifter.tree_macro_f1 > per_lifter.rule_macro_f1).sum())
    if len(per_lifter) <= 20:
        columns = [
            "lifter",
            "examples",
            "tree_macro_f1",
            "rule_macro_f1",
            "tree_accuracy",
            "rule_accuracy",
        ]
        log(
            "Per held-out lifter (AI coach vs personal rule, macro-F1):\n"
            + per_lifter[columns].to_string(index=False)
        )
    log(
        f"AI coach beats the personal rule on {wins} of {len(per_lifter)} "
        "held-out lifters (macro-F1)"
    )
    return per_lifter, wins


def _per_class(y, ai_pred):
    precision, recall, f1, support = precision_recall_fscore_support(
        y, ai_pred, labels=LABELS, zero_division=0
    )
    return {
        label: {
            "precision": round(float(p), 3),
            "recall": round(float(r), 3),
            "f1": round(float(f), 3),
            "support": int(n),
        }
        for label, p, r, f, n in zip(LABELS, precision, recall, f1, support, strict=True)
    }


def _explain(final, final_name, X, y, out_dir, log):
    """Feature importance of the final model and a small readable tree for the report."""
    names = [
        n.replace("remainder__", "").replace("cat__", "")
        for n in final.named_steps["pre"].get_feature_names_out()
    ]
    estimator = final.named_steps["model"]
    values = getattr(estimator, "feature_importances_", np.zeros(len(names)))
    importance = pd.Series(values, index=names).sort_values(ascending=False)
    importance.to_csv(out_dir / "feature_importance.csv", header=["importance"])
    small = make_pipeline(candidates(["tree_d3"])["tree_d3"]()).fit(X, y)
    (out_dir / "tree_rules.txt").write_text(
        "Readable depth-3 tree (for explanation only; the app uses the final model: "
        f"{final_name})\n\n" + export_text(small.named_steps["model"], feature_names=names)
    )
    log("Top features: " + json.dumps(importance.head(6).round(3).to_dict()))
    return importance


def bootstrap_ci(df, y, main_p, base_p, n):
    rng = np.random.default_rng(RANDOM_SEED)
    keys = (df.lifter + "|" + df.exercise).values
    uk = np.unique(keys)
    pos = {k: np.where(keys == k)[0] for k in uk}
    tf, rf, diffs = [], [], []
    for _ in range(n):
        idx = np.concatenate([pos[k] for k in rng.choice(uk, len(uk), replace=True)])
        a = f1_score(y[idx], main_p[idx], average="macro", labels=LABELS, zero_division=0)
        b = f1_score(y[idx], base_p[idx], average="macro", labels=LABELS, zero_division=0)
        tf.append(a)
        rf.append(b)
        diffs.append(a - b)

    def q(values):
        return [
            round(float(np.quantile(values, 0.025)), 4),
            round(float(np.quantile(values, 0.975)), 4),
        ]

    return {"tree_macro_f1": q(tf), "rule_macro_f1": q(rf), "tree_minus_rule": q(diffs)}


def guard_check(df, cfg, out_dir):
    """Score G3 (the confidence guard) with the same split; G1/G2 need plan data the logs lack."""
    X, y, g = df[NUMERIC + CATEGORICAL], df.next_action.values, df.lifter.values
    proba = np.zeros((len(df), 3))
    for tr, te in splitter(cfg).split(X, y, g):
        m = make_pipeline().fit(X.iloc[tr], y[tr])
        proba[te] = m.predict_proba(X.iloc[te])[:, [list(m.classes_).index(c) for c in LABELS]]
    pred = np.array(LABELS)[proba.argmax(1)]
    conf = proba.max(1)
    lines = [
        f"{cfg['cv']}, final model setting (forest, depth {FOREST_PARAMS['max_depth']}), dataset '{cfg['name']}'",
        "",
        f"{'threshold':>10} {'changed':>8} {'accuracy':>9} {'macro-F1':>9}",
    ]
    for t in (0.0, 0.35, 0.40, 0.45, 0.50):
        p = np.array(
            [guards.confidence_guard(a, c, t).action for a, c in zip(pred, conf, strict=True)]
        )
        lines.append(
            f"{t:>10.2f} {int((p != pred).sum()):>8} {accuracy_score(y, p):>9.3f} {f1_score(y, p, average='macro', labels=LABELS):>9.3f}"
        )
    lines.append("")
    for lo, hi in ((0, 0.4), (0.4, 0.5), (0.5, 0.6), (0.6, 1.01)):
        m_ = (conf >= lo) & (conf < hi)
        if m_.sum():
            lines.append(
                f"top probability {lo:.1f}-{min(hi, 1):.1f}: {int(m_.sum()):5d} cases, right {accuracy_score(y[m_], pred[m_]):.3f}"
            )
    (out_dir / "guard_check.txt").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


def figures(df, res, per, cm, imp, out_dir, cfg):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False})

    keep = ["baseline: always hold", "baseline: rule 8+ reps (proposal)", RULE_ROW, AI_ROW]
    r = res.set_index("method").loc[keep]
    lab = [
        "Always hold",
        "Rule: 8+ reps\n(proposal)",
        "Personal double\nprogression",
        "AI coach\n(random forest)",
    ]
    fig, ax = plt.subplots(figsize=(7.4, 3.6))
    x, w = np.arange(4), 0.36
    ax.bar(x - w / 2, r.accuracy, w, color=["#94a3b8"] * 3 + ["#4d7c0f"], label="Accuracy")
    ax.bar(x + w / 2, r.macro_f1, w, color=["#cbd5e1"] * 3 + ["#84cc16"], label="Macro-F1")
    for i in range(4):
        ax.text(
            x[i] - w / 2,
            r.accuracy.iloc[i] + 0.015,
            f"{r.accuracy.iloc[i]:.1%}",
            ha="center",
            fontsize=8.5,
        )
        ax.text(
            x[i] + w / 2,
            r.macro_f1.iloc[i] + 0.015,
            f"{r.macro_f1.iloc[i]:.2f}",
            ha="center",
            fontsize=8.5,
        )
    ax.set_xticks(x)
    ax.set_xticklabels(lab)
    ax.set_ylim(0, 1)
    ax.legend(frameon=False, loc="upper left")
    ax.set_title(
        f"{cfg['title']}: {len(df):,} decisions of {df.lifter.nunique()} lifters, each tested unseen",
        loc="left",
        fontsize=11,
    )
    fig.tight_layout()
    fig.savefig(out_dir / "results.png", dpi=200)
    plt.close(fig)

    if len(per) <= 20:
        fig, ax = plt.subplots(figsize=(7.4, 3.4))
        x = np.arange(len(per))
        ax.bar(x - 0.2, per.rule_macro_f1, 0.4, color="#94a3b8", label="Personal rule")
        ax.bar(x + 0.2, per.tree_macro_f1, 0.4, color="#4d7c0f", label="AI coach")
        ax.set_xticks(x)
        ax.set_xticklabels([f"{a}\n({b})" for a, b in zip(per.lifter, per.examples, strict=True)])
        ax.set_ylabel("macro-F1")
        ax.set_ylim(0, 1)
        ax.legend(frameon=False)
        ax.set_title("Each lifter tested without being in training", loc="left", fontsize=11)
        fig.tight_layout()
        fig.savefig(out_dir / "per_lifter.png", dpi=200)
        plt.close(fig)

    fig, ax = plt.subplots(figsize=(4.2, 3.6))
    ax.imshow(cm, cmap="Greens")
    for i in range(3):
        for j in range(3):
            ax.text(j, i, cm[i, j], ha="center", va="center", color="black")
    ax.set_xticks(range(3))
    ax.set_yticks(range(3))
    ax.set_xticklabels(LABELS)
    ax.set_yticklabels(LABELS)
    ax.set_xlabel("predicted")
    ax.set_ylabel("what the lifter did")
    ax.set_title(f"Confusion matrix ({cfg['name']}, unseen lifters)", fontsize=10)
    fig.tight_layout()
    fig.savefig(out_dir / "confusion_matrix.png", dpi=200)
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(6.4, 3.4))
    top = imp.head(8)[::-1]
    ax.barh(top.index, top.values, color="#4d7c0f")
    ax.set_title(f"What the AI looks at most ({cfg['name']} data)", loc="left", fontsize=11)
    fig.tight_layout()
    fig.savefig(out_dir / "feature_importance.png", dpi=200)
    plt.close(fig)
