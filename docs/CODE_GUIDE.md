# Code guide: where is what

The app is **React Native (Expo)** in `app/`. The server and the AI are **Python**.

## Run it (in the VS Code terminal, in the project folder)

| Command | What happens |
|---|---|
| `npm run setup` | First time only: installs everything |
| `npm start` | Starts the server and the app, opens the browser. Ctrl+C stops both |
| `npm run phone` | App for Expo Go on your phone (also run `npm run backend` in a second terminal) |
| `npm test` | All tests |

## Follow one action: you tick the last set

| Step | File |
|---|---|
| 1. The workout page is shown | `app/src/screens/WorkoutScreen.js` |
| 2. It notices all sets are done | `app/src/hooks/useCoach.js` |
| 3. It builds what to send | `app/src/domain/coach.js` |
| 4. It sends it to the server | `app/src/services/api.js` |
| 5. The server receives it | `backend/http_server.py`, then `backend/routes.py` |
| 6. The input is checked | `backend/validation.py` |
| 7. The model is asked | `backend/inference.py`, using `gymcoach/features.py` |
| 8. Safety rules can override it | `gymcoach/guards.py` |
| 9. The sentence is written | `backend/explain.py` |
| 10. The app shows it | `app/src/domain/banner.js` |

## I want to change...

| What | Where |
|---|---|
| Colors, sizes | `app/src/theme.js`, `app/src/styles/` |
| A page | `app/src/screens/` |
| Sign-in and saving | `app/src/hooks/useAccount.js` |
| Next day, streak, split | `app/src/domain/week.js` |
| Exercises and foods | `data/catalogue/*.csv`, then `python run.py catalogue` |
| How the model is trained | `ml/pipeline.py`, `ml/training/` |
