// The feedback shown under an exercise once all its sets are ticked.
// AI advice (server/api/explain.py) when it has answered; otherwise the plan's own rule
// (plan.ruleAdvice: ACSM 2009, add weight once every set beats the target by 1-2 reps).
import { kgText } from '../utils/format';
import { topWeight } from './coach';
import { restFor, rulesFor, ruleAdvice } from './plan';

// What identifies the logged result: the top weight and the reps of each set. Advice stored for
// another result is out of date (the user changed a weight or a rep count after it came).
export const resultKey = (exercise) =>
  `${topWeight(exercise)}:${exercise.rows.map((r) => (r.done ? (r.reps ?? exercise.reps) : 0)).join(',')}`;

export const adviceIsCurrent = (exercise) =>
  !!exercise.ai &&
  exercise.ai.for === topWeight(exercise) &&
  (exercise.ai.result === undefined || exercise.ai.result === resultKey(exercise));

// 'AI coach (real data)' already says who is talking; other sources get it in front.
const coachLabel = (source) => {
  const text = String(source || 'model').toUpperCase();
  return text.startsWith('AI COACH') ? text : `AI COACH · ${text}`;
};

const minutes = (s) => (s % 60 === 0 ? `${s / 60} min` : `${(s / 60).toFixed(1)} min`);

// -> { label, headline, lines: [text], next, tone: 'good' | 'hold' | 'drop' | 'wait' }
export function exerciseFeedback(exercise, profile, status) {
  const level = profile.level || 'Beginner';
  const rules = rulesFor(level);
  const kg = topWeight(exercise);
  const target = exercise.reps;
  const tips = [
    `Rest about ${minutes(restFor(exercise.name, level))} between sets of this exercise.`,
    `End each set with about ${rules.reps_in_reserve} reps left in the tank. Log the reps you really did, extra reps are what earn more weight.`,
  ];

  if (adviceIsCurrent(exercise)) {
    const a = exercise.ai;
    const f = a.feedback;
    const tone = a.action === 'increase' ? 'good' : a.action === 'decrease' ? 'drop' : 'hold';
    if (f) {
      return {
        label: coachLabel(a.source),
        headline: f.headline,
        lines: [f.what_happened, ...(f.why || []), f.safety, f.confidence].filter(Boolean),
        next: f.next_time,
        tone,
      };
    }
    const headline =
      a.action === 'increase'
        ? `Add weight: ${kgText(a.suggested_weight)} kg next time`
        : a.action === 'decrease'
          ? `Drop to ${kgText(a.suggested_weight)} kg next time`
          : `Keep ${kgText(kg)} kg next time`;
    return {
      label: coachLabel(a.source),
      headline,
      lines: [a.reason].filter(Boolean),
      next: tips[1],
      tone,
    };
  }

  if (status === 'waiting') {
    return {
      label: 'AI COACH',
      headline: 'Checking your sets with the AI…',
      lines: [],
      next: tips[0],
      tone: 'wait',
    };
  }

  // The plan's rule, used offline or before the AI answers.
  const r = ruleAdvice(exercise, level);
  const reps = r.reps.join(', ');
  const short = r.reps.map((n, i) => ({ n, set: i + 1 })).filter((x) => x.n < target);
  const lines = [`You did ${reps} reps at ${kgText(kg)} kg. The target is ${target} reps a set.`];
  let headline;
  let tone;
  if (r.action === 'increase') {
    headline = `Add weight: ${kgText(r.weight)} kg next time`;
    tone = 'good';
    lines.push(
      `Every set beat the target by ${r.over} rep or more, so the weight goes up one step. Research advises adding 2-10 % once you can do 1-2 reps more than the target (ACSM 2009).`,
      `Expect 1-2 fewer reps at the new weight at first. That is normal.`,
    );
  } else {
    headline = `Keep ${kgText(kg)} kg next time`;
    tone = 'hold';
    if (short.length) {
      lines.push(
        `${short.map((x) => `Set ${x.set}`).join(' and ')} fell short of ${target}. Stay at this weight until every set reaches ${target}.`,
      );
    } else {
      lines.push(
        `You hit the target. The weight goes up once every set reaches ${target + r.over} reps (ACSM 2009: add weight when you can do 1-2 reps more than the target).`,
      );
    }
  }
  lines.push(tips[0]);
  return {
    label: status === 'failed' ? 'PLAN RULE · AI OFFLINE' : 'PLAN RULE',
    headline,
    lines,
    next: tips[1],
    tone,
  };
}
