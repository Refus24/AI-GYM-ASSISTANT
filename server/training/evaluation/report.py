"""Tables, per-lifter scores, confidence intervals and feature importance."""

import json

import numpy as np
import pandas as pd
from sklearn.metrics import f1_score, precision_recall_fscore_support
from sklearn.tree import export_text

from server.coach.config import RANDOM_SEED
from server.coach.features import LABELS
from server.coach.model import make_pipeline
from server.training.evaluation.models import candidates, score


def results_table(y, pred, out_dir, log):
    rows = []
    for name, predicted in pred.items():
        scores = score(y, predicted)
        rows.append({"method": name, **scores})
        log(f"{name:40s} accuracy={scores['accuracy']:.3f}  macro-F1={scores['macro_f1']:.3f}")
    table = pd.DataFrame(rows).sort_values("macro_f1", ascending=False)
    table.to_csv(out_dir / "results_table.csv", index=False)
    return rows, table


def per_lifter_scores(df, y, groups, ai_pred, rule_pred, out_dir, log):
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


def per_class_scores(y, ai_pred):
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


def explain_model(final, final_name, X, y, out_dir, log):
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
