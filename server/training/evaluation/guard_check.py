"""Scores the confidence guard G3 on unseen lifters."""

import numpy as np
from sklearn.metrics import accuracy_score, f1_score

from server.coach import guards
from server.coach.config import FOREST_PARAMS
from server.coach.features import CATEGORICAL, LABELS, NUMERIC
from server.coach.model import make_pipeline
from server.training.evaluation.models import splitter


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
