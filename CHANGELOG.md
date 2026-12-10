# Changelog

## 2.0.0 (December 2026)

Restructured after the professor's review.

- **Shared core** `gymcoach/`: features, safety rules, model definition, settings and catalogue, used by both the
  backend and the training pipeline (no training–serving skew).
- **Backend** split into `routes`, `validation`, `inference`, `db`, `llm`; malformed requests return 400 instead of 500.
  It can also serve the app's web build, so one process runs everything.
- **One ML pipeline**: `python ml/pipeline.py --dataset real|synthetic`; real results reproduced exactly.
- **Single source of truth** for exercises, foods and split templates in `data/catalogue/`; the app's copy is generated.
- **App** split from one 2,000-line `App.js` into screens, components, domain logic and services; Expo SDK 58.
- **Tests**: 101 pytest tests and 30 Jest tests; ruff, mypy and ESLint; GitHub Actions CI.
- **Distribution**: `python run.py` replaces 12 `.bat` files; a release tag builds a single-file Windows app.
- **Repository**: generated data, archives, video and duplicate models removed (also from history); pinned requirements.
- Docs: architecture, design decisions, model card, data card.

## 1.x (October–November 2026, weeks 1–6)

- Week 2–4: rule baseline and decision tree on synthetic data (96.5 % on generated labels).
- Week 5–6: real data from 7 lifters, random forest with leave-one-lifter-out evaluation, app sends the user's history.
