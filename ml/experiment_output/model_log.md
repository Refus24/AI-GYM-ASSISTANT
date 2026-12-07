# Model log (Week 5)

- Model: scikit-learn Pipeline = OneHotEncoder(sex, level, goal, role, equipment) + DecisionTreeClassifier
- Parameters: max_depth=8, min_samples_leaf=20, criterion=gini, random_state=42
- Tree size: 151 leaves, depth 8
- Features: numeric ['age', 'body_kg', 'weight_kg', 'weight_to_body_ratio', 'rep_min', 'rep_max', 'min_reps', 'avg_reps', 'rir', 'sessions_at_weight', 'week_in_block']; categorical ['sex', 'level', 'goal', 'role', 'equipment']
- Test set: 23747 rows, 80 lifters never seen in training (split seed 42)
- No prompt log: no generative model was scored this week (the optional Groq LLM only writes explanation text).
