# Code guide: where is what

The app is **React Native (Expo)** in `app/`. The server and the AI are **Python**.

## Run it (in the VS Code terminal, in the project folder)

| Command | What happens |
|---|---|
| `npm run setup` | First time only: installs everything |
| `npm run open` | Opens the app (same as double-clicking `START.bat`). Light: one program |
| `npm start` | For changing code: server + app that reloads after every save. Ctrl+C stops both |
| `npm run phone` | App for Expo Go on your phone (also run `npm run backend` in a second terminal) |
| `npm test` | All tests |

## Follow one action: you tick the last set

| Step | File |
|---|---|
| 1. The workout page is shown | `app/src/screens/WorkoutScreen.js` |
| 2. It notices all sets are done | `app/src/hooks/useCoach.js` |
| 3. It builds what to send | `app/src/domain/coach.js` |
| 4. It sends it to the server | `app/src/services/api.js` |
| 5. The server receives it | `server/api/app.py`, then `server/api/routes.py` |
| 6. The input is checked | `server/api/validation.py` |
| 7. The model is asked | `server/api/inference.py`, using `server/coach/features.py` |
| 8. Safety rules can override it | `server/coach/guards.py` |
| 9. The sentence is written | `server/api/explain.py` |
| 10. The app shows it | `app/src/domain/banner.js` |

## I want to change...

| What | Where |
|---|---|
| Colors, sizes | `app/src/theme.js`, `app/src/styles/` |
| A page | `app/src/screens/` |
| Login screen | `app/src/screens/AuthScreen.js`, `app/src/clerk/` |
| Who is the owner, what the owner sees | `server/api/db.py` (`is_owner`, `totals`), `app/src/components/profile/OwnerCard.js` |
| Training clock and its buzz | `app/src/hooks/useTimer.js`, `app/src/utils/buzz.js` |
| Download, privacy and terms pages | `server/api/pages.py` |
| Passwords, logins, rate limits | `server/api/security.py`, `server/api/db.py` |
| Putting it online | `Dockerfile`, `deploy/README.md` |
| Sign-in and saving | `app/src/hooks/useAccount.js` |
| Next day, streak, split | `app/src/domain/week.js` |
| Exercises and foods | `data/catalogue/*.csv`, then `python run.py catalogue` |
| How the model is trained | `server/training/pipeline.py`, `server/training/evaluation/` |
