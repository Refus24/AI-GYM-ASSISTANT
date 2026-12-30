# Changelog

## Unreleased

- Replace any exercise with another one, today and in every later plan; add or remove an exercise for today.
  The picker warns when a choice is a poor fit (level, weekly sets, back-to-back days).
- "How heavy do you want to start/train?": Light (-30 %), Medium (-15 %) or Full, whatever the level.
- Catalogue: 136 exercises (was 49) and 561 foods (was 177). Portions in grams, and your own foods.
- Reps are logged per set and sent to the AI. Feedback with the reasons appears under each finished exercise.
- Without the AI, weight goes up only when every set beats the target by 1 rep (ACSM 2009).
- Safety rule G2 also blocks a weight cut when every set reached the target reps (one rep fewer after adding weight is normal).
- Fixed: the app crashed when changing the workout of a later day that was already planned.
- Fixed: the AI's answer could land on the wrong exercise if the list changed while it was thinking.
- The AI model and its results are unchanged. Training without the 1,008 noisy examples was tested and not adopted:
  see "Label cleaning" in `docs/DATA_GUIDE.md`.
- Login runs on Clerk: email and password with a code on new devices, Google login, password reset.
- Owner account: a normal user with an extra card with totals. The server decides who it is.
- Profile picture (from Google or your own) and name can be changed. Server details are gone from the Profile page.
- Privacy: logging out removes your data from the device; online, `/api/health` only says "ok".
- The app opens offline with the last user's data, and never starts from zero when the server does not answer.
- The food window offers foods that fit the meal, in groups (eggs, soups, fruit ...); the rest is under "All foods".
- 187 more places in the meal lists, and the sourced next-step rules in `data/catalogue/progression/` (reference only, not used yet).
- 182 foods with a source number each: 126 from USDA (54 of them Asian) and 56 from the French Ciqual 2025 table (3 of them Asian). 29 exercises.
  The meal lists have a fixed order, and baked beans and bean soup are out of them (they are still under "All foods").
- Start weights now follow age and body weight as learned from 495,749 real first competitions (OpenPowerlifting);
  results in `data/results/real/start_strength.txt`. The goal "Stay fit" plans one set less per exercise.
- Privacy (GDPR): before health data goes to the server, the app asks for consent and for an age of 16 or older; the
  server refuses to save without it. Profile > Your data: download everything, or stop saving and delete it.
- The privacy page names who is responsible (`CONTROLLER_NAME`), the reasons, the rights and where the server is.
  Render is set to Frankfurt.
- The training clock keeps the right time when the app is closed; it vibrates every 30 minutes.
- `START.bat`: a double click starts everything as one light program. Pages `/download`, `/privacy` and `/terms`.
- Ready for hosting on Render and for an Android download file; steps in `deploy/README.md`.
- Ready-made plans: 18 exercises added back where a muscle had too few weekly sets or no plan used the exercise
  (leg extension for beginners, hip abduction, straight-arm pulldown, triceps dip ...). No muscle goes over its limit.
- Tests: 149 pytest and 91 Jest.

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
