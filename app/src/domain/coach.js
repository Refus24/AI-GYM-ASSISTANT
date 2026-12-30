// What the app sends to the AI coach after the last set of an exercise, and what it keeps.
import { exHistory } from './history';

export const topWeight = (exercise) => Math.max(...exercise.rows.map((r) => r.kg));

export const allSetsDone = (exercise) =>
  exercise.rows.length > 0 && exercise.rows.every((r) => r.done);

// The body of POST /api/recommend.
export function coachRequest({ exercise, weeks, weekNo, todayIdx, profile }) {
  const kg = topWeight(exercise);
  // The server wants "day" as one running number (week 3, day 2 -> 16), to count days between sessions.
  const today = (weekNo - 1) * 7 + (todayIdx || 0);
  return {
    exercise: exercise.name,
    weight_kg: kg,
    // One entry per finished set at the top weight: the reps the user really did on that set
    // (row.reps). Older saved sets have no row.reps, so they count as the target reps.
    reps: exercise.rows.filter((r) => r.done && r.kg === kg).map((r) => r.reps ?? exercise.reps),
    sets_planned: exercise.rows.length,
    rep_min: Math.max(1, exercise.reps - 2),
    rep_max: exercise.reps,
    day: today,
    history: exHistory(weeks || [], exercise.name, today),
    profile: {
      sex: profile.sex,
      age: parseFloat(profile.age) || 25,
      body_kg: parseFloat(profile.weight) || 75,
      level: profile.level,
      goal: profile.goal,
    },
  };
}

// The part of the reply that is stored on the exercise. `for` is the weight it was asked for.
// `result` is the logged result it answers (feedback.resultKey), so a changed rep count asks again.
export const adviceFrom = (reply, kg, result) => ({
  for: kg,
  result,
  action: reply.action,
  suggested_weight: reply.suggested_weight,
  source: reply.source,
  reason: reply.llm || reply.reason,
  // The parts of the explanation for the "Why?" view (null when the rule answered, not the AI).
  feedback: reply.feedback || null,
});
