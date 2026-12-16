"""Model selection on unseen lifters, then the final model and results.json."""

import json
import platform
import time

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.metrics import confusion_matrix, f1_score

from server.coach.config import RANDOM_SEED
from server.coach.features import CATEGORICAL, LABELS, NUMERIC
from server.coach.model import make_pipeline
from server.training.evaluation.figures import figures
from server.training.evaluation.models import (
    candidates,
    cross_predict,
    rule_fixed,
    rule_personal,
    splitter,
)
from server.training.evaluation.names import AI_ROW, RULE_ROW
from server.training.evaluation.report import (
    bootstrap_ci,
    explain_model,
    per_class_scores,
    per_lifter_scores,
    results_table,
)


def evaluate(df, cfg, out_dir, log, deploy_path=None):
    """Compare candidates and baselines on unseen lifters, save the final model and the report."""
    start = time.time()
    log(
        f"Python {platform.python_version()} | scikit-learn {sklearn.__version__} "
        f"| pandas {pd.__version__} | seed {RANDOM_SEED}"
    )
    # X = the inputs (21 numbers + equipment), y = the labels (right answers),
    # groups = which person each row belongs to (needed for a fair test)
    X, y, groups = df[NUMERIC + CATEGORICAL], df.next_action.values, df.lifter.values
    log(
        f"Dataset '{cfg['name']}': {len(df)} examples, {df.lifter.nunique()} lifters, "
        f"{df.exercise.nunique()} exercises"
    )
    label_share = df.next_action.value_counts(normalize=True)
    log("Label share: " + json.dumps(label_share.round(3).to_dict()))
    cands = candidates(cfg.get("candidates"))

    # 1. The AI's honest score: every prediction comes from a model that never saw that lifter.
    ai_pred, chosen = _nested_selection(X, y, groups, cfg, cands, log)
    # 2. The same test for the baselines, so the comparison is fair.
    pred = _all_predictions(df, X, y, groups, cfg, cands, ai_pred)
    rows, table = results_table(y, pred, out_dir, log)

    # 3. The model that goes into the app: the setting chosen most often, trained on ALL data.
    #    (Its own score is not reported, because it has seen every lifter.)
    # ===== TRAINING STEP 7: TRAIN THE FINAL MODEL AND SAVE IT =====
    final_name = pd.Series([c[1] for c in chosen]).mode()[0]
    final = make_pipeline(cands[final_name]()).fit(X, y)  # .fit = learn from all examples
    _save_final_model(final, final_name, len(df), deploy_path, log)

    per_lifter, wins = per_lifter_scores(df, y, groups, pred[AI_ROW], pred[RULE_ROW], out_dir, log)
    # Confidence interval: resample the data 1000 times to see how much the gain could be luck.
    ci = bootstrap_ci(df, y, pred[AI_ROW], pred[RULE_ROW], cfg["bootstrap"])
    log(
        f"95% CI (bootstrap over lifter-exercise series): tree {ci['tree_macro_f1']}, "
        f"rule {ci['rule_macro_f1']}, difference {ci['tree_minus_rule']}"
    )
    per_class = per_class_scores(y, pred[AI_ROW])
    cm = confusion_matrix(y, pred[AI_ROW], labels=LABELS)
    log(
        "Confusion matrix of the AI coach (rows = what the lifter did, columns = predicted): "
        + json.dumps(dict(zip(LABELS, cm.tolist(), strict=True)))
    )
    importance = explain_model(final, final_name, X, y, out_dir, log)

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


# ===== TRAINING STEP 6: TEST ON PEOPLE THE MODEL HAS NEVER SEEN =====
# Hide 1 person, learn from the other 6, predict the hidden one. Repeat for all 7 people.
def _nested_selection(X, y, groups, cfg, cands, log):
    """For each held-out group, choose the model setting using only the other groups.

    Returns the AI coach's prediction for every example (each made by a model that never
    saw that lifter) and the setting chosen in each fold.
    """
    ai_pred = np.empty(len(y), dtype=object)
    chosen = []
    # Outer loop: one held-out lifter (the test). Inner loop: pick the best model setting using
    # only the other lifters, so the test lifter never influences any choice (no cheating).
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
        model = make_pipeline(cands[best]()).fit(X.iloc[train], y[train])  # learn from 6 people
        ai_pred[test] = model.predict(X.iloc[test])  # answer for the 7th, never seen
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
    # Baselines: dumb always-hold, the 8+ reps rule from the proposal, and the best personal rule.
    pred["baseline: always hold"] = np.array(["hold"] * len(df))
    pred["baseline: rule 8+ reps (proposal)"] = rule_fixed(df)
    pred[RULE_ROW] = rule_personal(df)
    return pred


def _save_final_model(final, final_name, n_examples, deploy_path, log):
    if deploy_path is None:
        log(
            f"Final model: {final_name} "
            "(not deployed; only the real-data model is used by the backend)"
        )
        return
    deploy_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(final, deploy_path, compress=3)  # the trained model file the app uses
    shown = deploy_path.relative_to(deploy_path.parents[1])
    log(f"Final model: {final_name}, trained on all {n_examples} examples, saved to {shown}")
