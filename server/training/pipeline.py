"""One pipeline for both datasets.

    python server/training/pipeline.py --dataset real                 # prepare + train + guard check (default)
    python server/training/pipeline.py --dataset synthetic
    python server/training/pipeline.py --dataset real --steps prepare  # only rebuild the examples

Steps: prepare (raw logs -> sets -> sessions -> examples), train (model selection on unseen
lifters, final model, report and figures), guards (score the confidence guard G3).
Outputs go to data/results/<dataset>/. Only the real-data model is copied to data/model/.
"""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import pandas as pd  # noqa: E402

from server.coach.config import LABELLED_DIR, MODEL_PATH, RESULTS_DIR  # noqa: E402
from server.training import evaluation as training  # noqa: E402
from server.training.datasets import common, real, synthetic  # noqa: E402
from server.training.datasets.labelled import labelled_table  # noqa: E402

# Each dataset is just a settings dictionary; the rest of the code is shared.
# This is how one pipeline replaces the two separate synthetic and real scripts.
DATASETS = {
    "real": {
        "name": "real",
        "title": "Real data",
        "loader": real.load_sets,
        # cv = how the test is done. Leave-one-lifter-out: train on 6 lifters, test on the 7th,
        # repeat for each. So every score is on a person the model has NEVER seen.
        "cv": "leave-one-lifter-out",
        "nested": True,  # also pick the model setting inside each fold, using only the training lifters
        "bootstrap": 1000,  # resamples used for the 95% confidence interval
        "deploy": True,  # only the real-data model is copied into data/model/ for the app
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
    """Raw logs -> sets -> sessions -> training examples (one row = one decision)."""
    report = []
    sets = cfg["loader"](report)  # read the raw data of this dataset
    sets, sessions = common.build_sessions(sets)  # group sets into one row per exercise per day
    examples = common.build_examples(sessions)  # features() for each session + what came next
    sets.to_csv(out_dir / "sets.csv", index=False)
    sessions.to_csv(out_dir / "sessions.csv", index=False)
    examples.to_csv(out_dir / "examples.csv", index=False)
    if cfg["deploy"]:  # real data: also save the labelled examples in a readable form
        LABELLED_DIR.mkdir(parents=True, exist_ok=True)
        labelled_table(examples).to_csv(
            LABELLED_DIR / "real_labelled_examples.csv", index=False, lineterminator="\n"
        )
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
