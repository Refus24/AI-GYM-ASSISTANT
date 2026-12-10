# Architecture

```
Phone / browser (React Native + Expo)
   App.js  --api.js-->  Python backend (backend/server.py, port 8000)
      |                    |- accounts + saved state  -> gym.db (SQLite, PBKDF2 password hashes)
      |                    |- /api/recommend          -> 3 layers below
      |- no server? -> AsyncStorage on the device + offline accounts
```

## Next-weight advice: three layers
1. **Rule baseline** (double progression): all sets at the top of the rep range -> increase, otherwise hold.
2. **AI coach** (scikit-learn random forest, 200 trees) trained by `ml/real_data/train_real_coach.py` on real logs of 7 lifters. Loaded from `backend/model/coach_model_real.joblib`. Guard rules on top: no increase after a missed set, hold when the model is under 40% sure, max one weight step.
3. **Groq LLM** (optional, key in `backend/.env`): writes only the explanation sentence. The action and the weight change come from code.

Model inputs: 21 numbers built from the user's own history by `backend/coach_features.py` (reps vs usual, sessions at this weight, days since last session, recent weight change, e1RM vs best, ...) plus equipment.

## Start weights
body kg x level ratio x sex factor x age factor (-0.5 percent per year after 35, minimum 0.8), rounded to the equipment step, with a minimum weight.

## Targets
Mifflin-St Jeor with sex, x1.5 activity, goal adjustment, protein 1.8 g/kg, fat 28 percent of calories.

## Safety
Advice only, not medical advice. Step cap on weight increases and a calorie floor. Body data needs consent and deletion once real users exist.
