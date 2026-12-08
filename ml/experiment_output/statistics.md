# Statistics for the report (seed 42, test = 80 unseen lifters, 23,747 rows)

Produced by statistics.py. 95% confidence intervals: cluster bootstrap over the 80 test lifters, 1000 resamples.

| Method | Accuracy | 95% CI | Macro-F1 | 95% CI |
|---|---|---|---|---|
| Always hold | 0.579 | [0.5619, 0.5983] | 0.244 | - |
| Rule baseline | 0.710 | [0.6955, 0.7257] | 0.498 | [0.489, 0.5062] |
| Decision tree | 0.965 | [0.9622, 0.9672] | 0.956 | [0.9521, 0.9592] |
| Tree minus rule | 0.255 | [0.2388, 0.2693] | 0.458 | [0.4477, 0.4685] |

Relative improvement over the rule: accuracy 35.9%, macro-F1 92.0%.

Generalization gap: train 0.9664, test 0.9647, gap 0.0017.

Cross-validation accuracy by depth (mean +- std over 5 folds grouped by lifter, training lifters only):

- depth 1: 0.6746 +- 0.0036
- depth 2: 0.8401 +- 0.0105
- depth 3: 0.9049 +- 0.0113
- depth 4: 0.9319 +- 0.0098
- depth 5: 0.9449 +- 0.0075
- depth 6: 0.9517 +- 0.0055
- depth 7: 0.9564 +- 0.0043
- depth 8: 0.9656 +- 0.0018
- depth 9: 0.9663 +- 0.0009
- depth 10: 0.9663 +- 0.0009
- depth 11: 0.9663 +- 0.0009
- depth 12: 0.9663 +- 0.0009

Root node: Gini 0.5646, first split on week_in_block <= 3.5; tree has 151 leaves, depth 8.

Noise analysis: 830 test rows (3.5%) carry a label that differs from the generator's own policy (the planted 5% noise). The tree makes 838 errors; 830 of them are on those noisy rows. Against the policy itself the tree agrees 99.97%, the rule 73.18%.
