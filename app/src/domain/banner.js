// The text of the banner above the workout: { label, title, sub }.
import { BENCH, STEP } from '../constants';
import { fmtInt, kgText } from '../utils/format';
import { topWeight } from './coach';
import { benchKg } from './plan';

const banner = (label, title, sub) => ({ label, title, sub });

function adviceTitle(advice, kg) {
  if (advice.action === 'increase') return `Next time: ${kgText(advice.suggested_weight)} kg`;
  if (advice.action === 'decrease')
    return `Next time: drop to ${kgText(advice.suggested_weight)} kg`;
  return `Next time: keep ${kgText(kg)} kg`;
}

function startBanner(exercise, profile) {
  let sub;
  if (exercise.name === BENCH) {
    sub = `Beginner: ${benchKg(profile, 'Beginner')} kg. Your level: ${benchKg(profile)} kg.`;
  } else {
    const last =
      exercise.prev === null
        ? 'First time on your plan.'
        : `Last time: ${kgText(exercise.prev)} kg.`;
    sub = `${exercise.name}. ${last}`;
  }
  return banner('AI SUGGESTS', `Start at ${kgText(exercise.sug)} kg × ${exercise.reps}`, sub);
}

export function workoutBanner({ day, exercise, profile, streak, volume }) {
  if (day.split === 'Rest') {
    return banner(
      'REST DAY',
      'Recovery is part of the plan',
      'Sleep, protein and a walk. Your streak is safe today.',
    );
  }
  if (day.finished) {
    return banner(
      'WORKOUT SAVED',
      `Streak: ${streak} days`,
      `${fmtInt(volume)} kg lifted. Tap Next day when you are ready.`,
    );
  }
  if (!exercise) return null;

  const kg = topWeight(exercise);
  const done = exercise.rows.filter((r) => r.done).length;
  const step = exercise.step || STEP;

  if (done === exercise.rows.length) {
    const advice = exercise.ai;
    if (advice && advice.for === kg) {
      const source = String(advice.source || '').toUpperCase();
      return banner(`AI MODEL · ${source}`, adviceTitle(advice, kg), advice.reason);
    }
    return banner(
      'ALL SETS CHECKED',
      `Next time: add ${step} kg`,
      'All sets done. An unchecked set would mean: keep the weight.',
    );
  }
  if (kg > exercise.sug) {
    return banner(
      'KEEP GOING',
      `${kgText(kg)} kg is above plan`,
      'Heavier than suggested. Keep your form, keep going.',
    );
  }
  if (kg < exercise.sug) {
    return banner(
      'LIGHTER THAN PLAN',
      `${kgText(kg)} kg is below plan`,
      `The plan says ${kgText(exercise.sug)} kg. Fine for a deload or a tough day. Add weight once every set feels easy.`,
    );
  }
  if (done > 0) {
    return banner(
      'ON PLAN',
      `Keep ${kgText(kg)} kg`,
      `${done} of ${exercise.rows.length} sets done. Hit ${exercise.reps} reps on every set to earn +${step} kg next time.`,
    );
  }
  return startBanner(exercise, profile);
}
