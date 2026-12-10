"""One pipeline for both datasets.

    python ml/pipeline.py --dataset real                 # prepare + train + guard check (default)
    python ml/pipeline.py --dataset synthetic
    python ml/pipeline.py --dataset real --steps prepare  # only rebuild the examples

Steps: prepare (raw logs -> sets -> sessions -> examples), train (model selection on unseen
lifters, final model, report and figures), guards (score the confidence guard G3).
Outputs go to results/<dataset>/. Only the real-data model is copied to models/.
"""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import pandas as pd  # noqa: E402

from gymcoach.config import MODEL_PATH, RESULTS_DIR  # noqa: E402
from ml import training  # noqa: E402
from ml.datasets import common, real, synthetic  # noqa: E402

DATASETS = {
    "real": {
        "name": "real",
        "title": "Real data",
        "loader": real.load_sets,
        "cv": "leave-one-lifter-out",
        "nested": True,
        "bootstrap": 1000,
        "deploy": True,
    },
    "synthetic": {
        # 400 simulated lifters: 5 group folds and the final setting only, to keep the run short
        "name": "synthetic",
        "title": "Synthetic data",
        "loader": synthetic.load_sets,
        "cv": "group-k-fold",
        "folds": 5,
        "nested": False,
        "default_model": "forest_d10",
        "candidates": ["tree_d3", "tree_d6", "forest_d10"],
        "bootstrap": 200,
        "deploy": False,
    },
}
STEPS = ("prepare", "train", "guards")


def prepare(cfg, out_dir):
    report = []
    sets = cfg["loader"](report)
    sets, sessions = common.build_sessions(sets)
    examples = common.build_examples(sessions)
    sets.to_csv(out_dir / "sets.csv", index=False)
    sessions.to_csv(out_dir / "sessions.csv", index=False)
    examples.to_csv(out_dir / "examples.csv", index=False)
    report += [
        "",
        f"TOTAL: {len(sets)} working sets, {len(sessions)} exercise sessions, {len(examples)} training examples "
        f"from {examples.lifter.nunique()} lifters",
        "Examples per lifter: " + repr(examples.lifter.value_counts().sort_index().to_dict())
        if examples.lifter.nunique() <= 20
        else "",
        "Label share (what lifters did next session): "
        + repr(examples.next_action.value_counts(normalize=True).round(3).to_dict()),
    ]
    (out_dir / "data_report.txt").write_text(
        "\n".join(line for line in report if line is not None) + "\n"
    )
    print("\n".join(report))


def main(argv=None):
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("--dataset", choices=DATASETS, default="real")
    ap.add_argument("--steps", default=",".join(STEPS), help="comma-separated: " + ",".join(STEPS))
    args = ap.parse_args(argv)
    steps = [s.strip() for s in args.steps.split(",") if s.strip()]
    unknown = set(steps) - set(STEPS)
    if unknown:
        ap.error(f"unknown step(s): {', '.join(sorted(unknown))}")

    cfg = DATASETS[args.dataset]
    out_dir = RESULTS_DIR / cfg["name"]
    out_dir.mkdir(parents=True, exist_ok=True)
    if "prepare" in steps or not (out_dir / "examples.csv").exists():
        prepare(cfg, out_dir)
    examples = pd.read_csv(out_dir / "examples.csv")
    if "train" in steps:
        log = training.Log()
        training.evaluate(
            examples, cfg, out_dir, log, deploy_path=MODEL_PATH if cfg["deploy"] else None
        )
        (out_dir / "training_log.txt").write_text("\n".join(log.lines) + "\n")
    if "guards" in steps:
        training.guard_check(examples, cfg, out_dir)


if __name__ == "__main__":
    main()
