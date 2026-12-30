# How the AI works, step by step, with proof

## 1. What type of AI is it?

| Question | Answer |
|---|---|
| Type | **Supervised machine learning, classification** |
| Algorithm | **Random forest** (scikit-learn): 200 decision trees, each at most 10 questions deep |
| What it answers | Next time on this exercise: **increase**, **hold** or **decrease** the weight |
| What it reads | 21 numbers about this session and the older ones, plus the type of equipment |
| Trained by | Me, on this computer, from the CSV files in `data/lifters/` |
| What it is **not** | Not a neural network, not a chat AI; no outside AI takes any decision |

There is one optional extra in `server/api/llm.py`: with a Groq key it can **reword** the explanation
sentence. It is off (no key is set) and it can never change the decision or the weight.

## 2. The nine steps (search the code for `TRAINING STEP`)

| Step | What happens | File |
|---|---|---|
| 1 | Read the 7 real workout logs, remove warm-ups and bad rows | `server/training/datasets/real.py` |
| 2 | Group the sets of one day into one session | `server/training/datasets/common.py` |
| 3 | Label each session with what the person did next time | `server/coach/features.py` (`label`), `datasets/common.py` |
| 4 | Turn a session and its history into 21 numbers | `server/coach/features.py` (`features`) |
| 5 | Define the model | `server/coach/model.py`, settings in `server/coach/config.py` |
| 6 | Test on a person the model never saw, 7 times | `server/training/evaluation/evaluate.py` |
| 7 | Train the final model on everything and save it | `server/training/evaluation/evaluate.py` |
| 8 | The app's server opens the saved model and asks it | `server/api/inference.py` |
| 9 | Safety rules check the answer | `server/coach/guards.py` |

`server/training/pipeline.py` runs steps 1 to 7 (`npm run train`).

## 3. Proof of how much data was used

| Person | Source | Rows in file | Sets kept | Labelled examples |
|---|---|---|---|---|
| L1 | Kaggle joep89/weightlifting | 9,932 | 9,297 | 1,773 |
| L2 | Kaggle varlopecar/all-time-hevy-workouts | 4,512 | 3,380 | 902 |
| L3 | Kaggle tejaswinimukesh/hevy-app-workout-dataset | 7,882 | 5,577 | 1,829 |
| L4 | Kaggle aridoge13/high-intensity-strength-training | 328 | 320 | 272 |
| L5 | Kaggle jollychappies/weight-training | 3,989 | 3,986 | 1,086 |
| L6 | Kaggle jg7fujhfydhgc/fitness-app-dataset | 5,120 | 4,280 | 929 |
| L7 | GitHub AlexandrosKyriakakis/StrongAppAnalytics | 1,903 | 1,850 | 241 |
| **Total** | | **33,666** | **28,690** | **7,032** |

Links and licences: `data/SOURCES.md`.

## 4. How the data is labelled

Open `data/labelled/real_labelled_examples.csv` in Excel. One row is one example:

| Column | Meaning |
|---|---|
| `person`, `exercise`, `date` | who did what, and when |
| `weight_kg`, `reps_in_each_set` | what they did that day |
| `next_date`, `next_weight_kg` | what they did the next time |
| `LABEL` | INCREASE, HOLD or DECREASE |
| `why_this_label` | the rule applied to this row, in words |

The rule: a change bigger than 0.5 kg or 1 % (whichever is more) is INCREASE or DECREASE; anything
smaller is HOLD. A "next time" more than 28 days later is not used.
Labels: HOLD 3,211 (46 %), INCREASE 2,372 (34 %), DECREASE 1,449 (21 %).

## 5. How it reacts

Run `npm run show`. It loads the saved model and prints, for example workouts, the chance of each
answer, whether a safety rule stepped in, and the final weight.

| Safety rule | It stops |
|---|---|
| G1 | adding weight after a missed set |
| G2 | cutting weight after a session where every set was done at the usual reps or reached the target |
| G3 | changing the weight when the model is less than 40 % sure |

## 6. Is the model good enough?

**It is good enough to give a suggestion. It is not good enough to decide alone.**

| Method, tested on unseen people | Accuracy | Macro-F1 |
|---|---|---|
| **My AI (random forest)** | **51.2 %** | **0.500** |
| Always say "hold" | 45.7 % | 0.209 |
| Personal rule (more reps than usual) | 44.2 % | 0.369 |
| Rule from my proposal (8+ reps) | 39.0 % | 0.285 |

Accuracy is how often it is right. Macro-F1 (0 to 1) also checks that it is good at all three answers,
not only the common one, so it is the fairer number here.

| What the person really did | AI said decrease | AI said hold | AI said increase | Right |
|---|---|---|---|---|
| decrease (1,449) | **708** | 334 | 407 | 49 % |
| hold (3,211) | 889 | **1,496** | 826 | 47 % |
| increase (2,372) | 533 | 445 | **1,394** | 59 % |

When the model is more sure, it is right more often: 37 % when its top chance is under 40 %,
46 % for 40-50 %, 56 % for 50-60 %, **70 % above 60 %**.

## 7. What I compared, and why the random forest

Single decision trees (accuracy 42-48 %), gradient boosting (48.5 %) and random forests (51 %) were
tested the same way. The forest was best. Full log: `data/results/real/training_log.txt`.

## 8. Why it is not better, and what would improve it

- The label is what the person **did**, not what a coach says was right. People are not consistent.
- 983 of the 7,032 examples (14 %) have a weight change of more than 25 % between two sessions. That is
  much bigger than normal progress; the likely causes are another machine, assisted or bodyweight
  exercises, or typing mistakes. **Checking and cleaning these labels is the first thing to do next.**
- The logs have no sleep, body weight, age or planned rep range.
- 7 people is small. More people would help more than a bigger model.

## 9. An earlier version had 96.5 %. Why is this one lower?

That one was trained and tested on data a computer generated from rules, so it only had to learn the
rules back. This one uses real people and is tested on people it never saw.
