"""Model selection, evaluation and reporting, the same for every dataset.

models.py       settings compared, rule baselines, scoring
evaluate.py     the main run: select on unseen lifters, train, save
report.py       tables and statistics
figures.py      charts
guard_check.py  the confidence guard G3
"""

from server.training.evaluation.evaluate import evaluate
from server.training.evaluation.guard_check import guard_check
from server.training.evaluation.log import Log
from server.training.evaluation.models import candidates, rule_fixed, rule_personal

__all__ = ["Log", "candidates", "evaluate", "guard_check", "rule_fixed", "rule_personal"]
