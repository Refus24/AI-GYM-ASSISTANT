# Architecture

```mermaid
flowchart LR
    subgraph App["app/ (React Native, Expo)"]
        A[App.js] --> H[hooks/ state and actions]
        A --> S[screens/]
        H --> SV[services/api.js]
        H --> D[domain/ plan, week, coach, banner]
        S --> D
        S --> CMP[components/]
        CAT[data/catalogue.js<br/>generated]
    end
    subgraph Backend["server/api (Python, FastAPI)"]
        W[app.py] --> R[routes.py]
        R --> SEC[security.py]
        R --> V[validation.py]
        R --> I[inference.py]
        R --> DB[(db.py · SQLite)]
        R --> L[llm.py · optional Groq]
        I --> E[explain.py]
    end
    subgraph Core["server/coach/ (shared core)"]
        F[features.py]
        G[guards.py]
        M[model.py]
        K[catalogue.py]
    end
    subgraph ML["server/training"]
        P[pipeline.py --dataset real|synthetic] --> DS[datasets/ real · synthetic · common]
        P --> T[training/]
    end
    CSV[(data/catalogue/*.csv)]
    MODEL[(data/model/coach_model.joblib)]

    SV -- "POST /api/recommend" --> W
    I --> F & G
    T --> F & G & M
    DS --> F
    K --> CSV
    CAT -. "python run.py catalogue" .- CSV
    T -- "trains" --> MODEL
    I -- "loads" --> MODEL
```

## Why it is split this way

| Concern | Where | Notes |
|---|---|---|
| Feature engineering | `server/coach/features.py` | One function used by training **and** live inference, so there is no training–serving skew. |
| Safety rules G1–G3, weight step | `server/coach/guards.py` | The server applies them live; `server/training/evaluation/guard_check.py` scores G3 with the same function. |
| Model definition | `server/coach/model.py`, `server/coach/config.py` | Hyper-parameters live in one place. |
| Catalogue (exercises, foods, split templates) | `data/catalogue/*.csv` | Only copy. The backend reads it; the app's `src/data/catalogue.js` is generated from it and a test fails if it is stale. |
| Web server | `server/api/app.py` | Addresses, request size limit, CORS, security headers, serves the web app. |
| Security | `server/api/security.py` | Password and token hashing, rate limits. |
| Routes | `server/api/routes.py` | One short function per address. No business logic. |
| Input checking | `server/api/validation.py` | Every bad input becomes a 400 with a message, never a 500. |
| Inference | `server/api/inference.py` | Loads the model, builds features from the user's history, applies guards. `server/api/explain.py` writes the sentence. |
| Storage | `server/api/db.py` | SQLite: users (PBKDF2 password hashes), tokens, saved app state. |
| Training | `server/training/pipeline.py`, `server/training/evaluation/`, `server/training/datasets/` | One pipeline; the dataset is a command-line option. |

## Request flow: `POST /api/recommend`

1. The app sends today's sets and the user's history for that exercise (`src/domain/history.js`).
2. `validation.parse_recommend` checks types; `validation.clean_history` drops broken rows.
3. `server.coach.features.features` turns the history into 21 numbers + equipment.
4. The random forest returns probabilities for decrease / hold / increase.
5. `server.coach.guards.apply_guards` applies G1, G2, G3; `next_weight` moves at most one equipment step.
6. `explain.coach_reason` writes a sentence that quotes the user's own sessions.
7. Optionally, Groq rewrites that sentence (it cannot change the action or the weight).

## The app

`App.js` only connects the parts. State and actions are in `src/hooks/`: `useAccount` (sign in, saving),
`useWorkoutPlan` (weeks, streak, timer), `useMeals`, `useServer`, `useCoach`. The rules they apply are
plain functions in `src/domain/`, so they can be tested without a screen.

## Offline mode

The app saves everything on the device (`AsyncStorage`). When the backend is reachable and the user is logged in,
the whole state is uploaded with `PUT /api/state` and read back with `GET /api/state` (latest upload wins).
Without the backend, the app uses the same double-progression rule as `server.coach.guards.rule_action`.
