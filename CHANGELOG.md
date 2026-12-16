# Changelog

## 2.1.0 (December 2026)

- A workout already logged is never overwritten when you go back to an earlier day.
- Optional Clerk login (sign-up, email code, password reset) that switches on with a key; the server checks Clerk's
  signed tokens (`server/api/clerk.py`). `npm run share` opens a public link to the demo from this PC.
- Folders renamed: `backend/` became `server/api`, `gymcoach/` became `server/coach`, `ml/` became `server/training`,
  `models/` and `results/` moved into `data/`. The 2.0.0 notes below use the old names.
- Tests: 121 pytest and 51 Jest; ruff, mypy, ESLint and Prettier are clean.
- Comments added to the AI, safety, server, training and app code so each step can be explained.
- New layout: `app/`, `server/` (api, coach, training), `data/` (datasets, model, results). The AI model is unchanged.
- Server rebuilt on FastAPI and Uvicorn; same addresses and answers.
- Security: scrypt password hashes, hashed login tokens that expire, log out ends the token, rate limits,
  request and number limits, no error details or file paths in replies, strict CORS and security headers.
- Accounts can be deleted; passwords need 8 characters; phone logins are kept in the system keychain.
- Removed the offline accounts stored on the device (weak password hash). Guest mode still works offline.
- Deployment: Dockerfile, Render blueprint, Docker Compose with HTTPS, database backup tool.
- Fixed: blank screen after logging out and in again.

## 2.0.0 (December 2026)

Restructured after the professor's review.

- **Shared core** `gymcoach/`: features, safety rules, model definition, settings and catalogue, used by both the
  backend and the training pipeline (no training–serving skew).
- **Backend** split into `routes`, `validation`, `inference`, `db`, `llm`; malformed requests return 400 instead of 500.
  It can also serve the app's web build, so one process runs everything.
- **One ML pipeline**: `python ml/pipeline.py --dataset real|synthetic`; real results reproduced exactly.
- **Single source of truth** for exercises, foods and split templates in `data/catalogue/`; the app's copy is generated.
- **App** split from one 2,000-line `App.js` into screens, components, domain logic and services; Expo SDK 58.
- **Tests**: 101 pytest tests and 31 Jest tests; ruff, mypy and ESLint; GitHub Actions CI.
- **Distribution**: `python run.py` replaces 12 `.bat` files; a release tag builds a single-file Windows app.
- **Repository**: generated data, archives, video and duplicate models removed (also from history); pinned requirements.
- Docs: architecture, design decisions, model card, data card.
- **Clean layout**: `data/lifters/` (one CSV per lifter), `models/`, `results/`, `notebooks/` at the top level
  instead of deep download folders inside `ml/`.
- **npm commands** in the project folder (`npm run setup`, `npm start`, `npm test`) and a code guide.
- **Smaller parts**: `App.js` split into hooks, pager and tab bar; calendar, coach request and banner text are
  tested functions; styles by area; `ml/training/` package; web server apart from routes; the unused `tree` key
  left the `/api/recommend` reply.
- **Readable code**: descriptive names instead of one-letter ones, small functions (`features()`,
  `training.evaluate()` split into named steps), Prettier and ruff formatting at 100 columns.
  Every training number and the saved model were checked to be identical after the rewrite.
- **App lint clean**: 0 errors and 0 warnings with the default React rules; a test checks that the app only
  uses React Native features that also exist on the web.

## 1.x (October–November 2026, weeks 1–6)

- Week 2–4: rule baseline and decision tree on synthetic data (96.5 % on generated labels).
- Week 5–6: real data from 7 lifters, random forest with leave-one-lifter-out evaluation, app sends the user's history.
