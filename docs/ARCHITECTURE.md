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
2. **Decision tree** (scikit-learn, depth 8) trained by `AI_Gym_Assistant_Live_Proof/train_model.py` on synthetic sessions. Used when `gym_next_action_model.joblib` is found.
3. **Groq LLM** (optional, guarded): writes only the explanation sentence. The action and the weight change come from code and are step-limited (+2.5 kg cap).

Model inputs: age, body kg, weight kg, weight-to-body ratio, rep min/max, min reps, average reps, RIR, sessions at weight, week in block, sex, level, goal, role, equipment.

## Start weights
body kg x level ratio x sex factor x age factor (-0.5 percent per year after 35, minimum 0.8), rounded to the equipment step, with a minimum weight.

## Targets
Mifflin-St Jeor with sex, x1.5 activity, goal adjustment, protein 1.8 g/kg, fat 28 percent of calories.

## Safety
Advice only, not medical advice. Step cap on weight increases and a calorie floor. Body data needs consent and deletion once real users exist.
