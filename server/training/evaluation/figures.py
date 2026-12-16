"""The charts of a pipeline run."""

import numpy as np

from server.coach.features import LABELS
from server.training.evaluation.names import AI_ROW, RULE_ROW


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
