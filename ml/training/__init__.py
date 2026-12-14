"""Model selection, evaluation and reporting, the same for every dataset.

models.py       settings compared, rule baselines, scoring
evaluate.py     the main run: select on unseen lifters, train, save
report.py       tables and statistics
figures.py      charts
guard_check.py  the confidence guard G3
"""

from ml.training.evaluate import evaluate
from ml.training.guard_check import guard_check
from ml.training.log import Log
from ml.training.models import candidates, rule_fixed, rule_personal

__all__ = ["Log", "candidates", "evaluate", "guard_check", "rule_fixed", "rule_personal"]
