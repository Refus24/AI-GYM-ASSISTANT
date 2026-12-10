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
    t0 = time.time()
    log(
        f"Python {platform.python_version()} | scikit-learn {sklearn.__version__} | pandas {pd.__version__} | seed {RANDOM_SEED}"
    )
    X, y, g = df[NUMERIC + CATEGORICAL], df.next_action.values, df.lifter.values
    log(
        f"Dataset '{cfg['name']}': {len(df)} examples, {df.lifter.nunique()} lifters, {df.exercise.nunique()} exercises"
    )
    log(
        "Label share: " + json.dumps(df.next_action.value_counts(normalize=True).round(3).to_dict())
    )
    cv = splitter(cfg)
    cands = candidates(cfg.get("candidates"))

    # nested selection: for each held-out group, choose the setting using only the other groups
    pred, chosen = {AI_ROW: np.empty(len(df), dtype=object)}, []
    for tr, te in cv.split(X, y, g):
        if cfg["nested"]:
            inner = {
                n: f1_score(
                    y[tr],
                    cross_predict(m, X.iloc[tr], y[tr], g[tr], splitter(cfg)),
                    average="macro",
                    labels=LABELS,
                )
                for n, m in cands.items()
            }
            best = max(inner, key=inner.get)
            chosen.append(
                (
                    str(g[te][0])
                    if cfg["cv"] == "leave-one-lifter-out"
                    else f"fold of {len(set(g[te]))} lifters",
                    best,
                    round(inner[best], 4),
                )
            )
        else:
            best = cfg["default_model"]
            chosen.append((f"fold of {len(set(g[te]))} lifters", best, None))
        pred[AI_ROW][te] = make_pipeline(cands[best]()).fit(X.iloc[tr], y[tr]).predict(X.iloc[te])
    for held_out, best, f in chosen:
        log(
            f"held-out {held_out}: setting chosen on the other lifters = {best}"
            + (f" (inner macro-F1 {f})" if f is not None else "")
        )

    for name, make in cands.items():
        pred[name] = cross_predict(make, X, y, g, cv)
    pred["baseline: always hold"] = np.array(["hold"] * len(df))
    pred["baseline: rule 8+ reps (proposal)"] = rule_fixed(df)
    pred[RULE_ROW] = rule_personal(df)

    rows = []
    for name, p in pred.items():
        s = score(y, p)
        rows.append({"method": name, **s})
        log(f"{name:40s} accuracy={s['accuracy']:.3f}  macro-F1={s['macro_f1']:.3f}")
    res = pd.DataFrame(rows).sort_values("macro_f1", ascending=False)
    res.to_csv(out_dir / "results_table.csv", index=False)

    final_name = pd.Series([c[1] for c in chosen]).mode()[0]
    final = make_pipeline(cands[final_name]()).fit(X, y)
    if deploy_path is not None:
        deploy_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(final, deploy_path, compress=3)
        log(
            f"Final model: {final_name}, trained on all {len(df)} examples, saved to {deploy_path.relative_to(deploy_path.parents[2])}"
        )
    else:
        log(
            f"Final model: {final_name} (not deployed; only the real-data model is used by the backend)"
        )

    main_p, base_p = pred[AI_ROW], pred[RULE_ROW]
    per = pd.DataFrame(
        [
            {
                "lifter": lid,
                "examples": int((g == lid).sum()),
                **{f"tree_{k}": v for k, v in score(y[g == lid], main_p[g == lid]).items()},
                **{f"rule_{k}": v for k, v in score(y[g == lid], base_p[g == lid]).items()},
            }
            for lid in sorted(df.lifter.unique())
        ]
    )
    per.to_csv(out_dir / "per_lifter.csv", index=False)
    wins = int((per.tree_macro_f1 > per.rule_macro_f1).sum())
    if len(per) <= 20:
        log(
            "Per held-out lifter (AI coach vs personal rule, macro-F1):\n"
            + per[
                [
                    "lifter",
                    "examples",
                    "tree_macro_f1",
                    "rule_macro_f1",
                    "tree_accuracy",
                    "rule_accuracy",
                ]
            ].to_string(index=False)
        )
    log(f"AI coach beats the personal rule on {wins} of {len(per)} held-out lifters (macro-F1)")

    ci = bootstrap_ci(df, y, main_p, base_p, cfg["bootstrap"])
    log(
        f"95% CI (bootstrap over lifter-exercise series): tree {ci['tree_macro_f1']}, rule {ci['rule_macro_f1']}, difference {ci['tree_minus_rule']}"
    )
    pr, rc, f1, sup = precision_recall_fscore_support(y, main_p, labels=LABELS, zero_division=0)
    per_class = {
        lab: {
            "precision": round(float(a), 3),
            "recall": round(float(b), 3),
            "f1": round(float(c), 3),
            "support": int(s),
        }
        for lab, a, b, c, s in zip(LABELS, pr, rc, f1, sup, strict=True)
    }
    cm = confusion_matrix(y, main_p, labels=LABELS)
    log(
        "Confusion matrix of the AI coach (rows = what the lifter did, columns = predicted): "
        + json.dumps(dict(zip(LABELS, cm.tolist(), strict=True)))
    )

    names = [
        n.replace("remainder__", "").replace("cat__", "")
        for n in final.named_steps["pre"].get_feature_names_out()
    ]
    est = final.named_steps["model"]
    imp = pd.Series(
        getattr(est, "feature_importances_", np.zeros(len(names))), index=names
    ).sort_values(ascending=False)
    imp.to_csv(out_dir / "feature_importance.csv", header=["importance"])
    small = make_pipeline(candidates(["tree_d3"])["tree_d3"]()).fit(X, y)
    (out_dir / "tree_rules.txt").write_text(
        f"Readable depth-3 tree (for explanation only; the app uses the final model: {final_name})\n\n"
        + export_text(small.named_steps["model"], feature_names=names)
    )
    log("Top features: " + json.dumps(imp.head(6).round(3).to_dict()))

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
        "label_share": df.next_action.value_counts(normalize=True).round(4).to_dict(),
        "runtime_seconds": round(time.time() - t0, 1),
    }
    (out_dir / "results.json").write_text(json.dumps(results, indent=2))
    figures(df, res, per, cm, imp, out_dir, cfg)
    log(f"Done in {time.time() - t0:.1f} s")
    return results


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
