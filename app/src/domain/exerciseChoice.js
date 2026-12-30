// Checks an exercise the user picks for today and explains, in plain words, when it is a poor fit.
// Limits come from data/catalogue/program_rules.csv and the texts from choice_warnings.csv
// (both generated into src/data/catalogue.js). Sources are listed in docs/DATA_GUIDE.md.
import { CATALOGUE, CHOICE_WARNINGS, EXERCISE_RULES } from '../data/catalogue';
import { LEVELS } from '../constants';
import { nthOf, rulesFor, setsForLevel, templateFor, withSwap } from './plan';

export const muscleOf = (name) => CATALOGUE[name][5];
export const isCompound = (name) => CATALOGUE[name][6] === 'compound';

// "back/legs" (deadlifts) reads better as "back and legs" in a sentence.
const muscleWords = (muscle) => muscle.replace('/', ' and ');

// Fills {words} in a warning text.
export const warningText = (id, values) =>
  (CHOICE_WARNINGS[id] || '').replace(/\{(\w+)\}/g, (_, key) =>
    values[key] === undefined ? '' : String(values[key]),
  );

const levelIdx = (level) => Math.max(0, LEVELS.indexOf(level));

// [{ name, sets }] for each day of the current week: what is logged or planned, and for days
// not opened yet, the plan's template for that day.
export function weekExercises(weeks, profile) {
  const days = weeks[weeks.length - 1].days;
  const splits = days.map((d) => d.split);
  return days.map((d, i) => {
    if (d.ex) return d.ex.map((e) => ({ name: e.name, sets: e.rows.length }));
    return templateFor(d.split, profile, nthOf(splits, i)).map((t) => ({
      name: t.name,
      sets: setsForLevel(profile.level, profile.goal),
    }));
  });
}

// Sets per muscle over a list of days.
export function weeklySets(days) {
  const out = {};
  days.forEach((day) =>
    day.forEach(({ name, sets }) => {
      const m = muscleOf(name);
      out[m] = (out[m] || 0) + sets;
    }),
  );
  return out;
}

// -> { blocked, warnings: [text], note: text | null, insertAt }
// blocked: the exercise is already in today's workout (it is not added twice).
// warnings: reasons it is a poor fit; the user can still add it.
// note: what the app did for them (a lift for several joints is placed before single-joint ones).
// insertAt: where it goes in today's list.
// replacing: the exercise it takes the place of (a swap), so that one no longer counts.
export function checkChoice({ name, weeks, todayIdx, profile, replacing = null }) {
  const level = profile.level || 'Beginner';
  const rules = rulesFor(level);
  const planned = replacing
    ? { ...profile, swaps: withSwap(profile.swaps, replacing, name) }
    : profile;
  const days = weekExercises(weeks, planned).map((day, i) =>
    i === todayIdx ? day.filter((e) => e.name !== replacing) : day,
  );
  const today = days[todayIdx] || [];
  const muscle = muscleOf(name);
  const values = { exercise: name, muscle: muscleWords(muscle), level: level.toLowerCase() };

  if (today.some((e) => e.name === name)) {
    return {
      blocked: true,
      warnings: [warningText('duplicate', values)],
      note: null,
      insertAt: -1,
    };
  }
  const warnings = [];

  const rule = EXERCISE_RULES[name];
  if (rule && levelIdx(level) < LEVELS.findIndex((l) => l.toLowerCase() === rule[0])) {
    warnings.push(
      warningText('level', {
        ...values,
        caution: rule[1],
        alternative: rule[2],
        min_level: rule[0],
      }),
    );
  }

  const sets = (weeklySets(days)[muscle] || 0) + setsForLevel(level, profile.goal);
  if (sets > rules.weekly_sets_max) {
    warnings.push(
      warningText('weekly_volume', {
        ...values,
        sets,
        min: rules.weekly_sets_min,
        max: rules.weekly_sets_max,
      }),
    );
  }

  const trains = (i) => (days[i] || []).some((e) => muscleOf(e.name) === muscle);
  const when = [];
  if (todayIdx > 0 && trains(todayIdx - 1)) when.push('trained yesterday');
  if (todayIdx < 6 && trains(todayIdx + 1)) when.push('planned again tomorrow');
  if (when.length)
    warnings.push(warningText('back_to_back', { ...values, when: when.join(' and ') }));

  if (today.length >= rules.max_exercises_per_session) {
    warnings.push(
      warningText('too_many', {
        ...values,
        count: today.length,
        max: rules.max_exercises_per_session,
      }),
    );
  }

  // ACSM 2009: exercises for several joints before single-joint ones for the same muscle.
  let insertAt = today.length;
  let note = null;
  if (isCompound(name) && !replacing) {
    const first = today.findIndex((e) => muscleOf(e.name) === muscle && !isCompound(e.name));
    if (first >= 0) {
      insertAt = first;
      note = warningText('order', { ...values, isolation: today[first].name });
    }
  }
  // Warnings start with the exercise or muscle name, so capitalise the muscle when it leads.
  return {
    blocked: false,
    warnings: warnings.map((w) => w.charAt(0).toUpperCase() + w.slice(1)),
    note,
    insertAt,
  };
}

// Exercises grouped by muscle for the picker: [{ muscle, names }], big muscles first.
const ORDER = ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes', 'back/legs'];
export function exercisesByMuscle(query = '') {
  const q = query.trim().toLowerCase();
  const groups = {};
  Object.keys(CATALOGUE)
    .filter((n) => !q || n.toLowerCase().includes(q) || muscleOf(n).includes(q))
    .forEach((n) => {
      (groups[muscleOf(n)] = groups[muscleOf(n)] || []).push(n);
    });
  const rank = (m) => (ORDER.includes(m) ? ORDER.indexOf(m) : ORDER.length);
  return Object.keys(groups)
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((muscle) => ({ muscle, names: groups[muscle].sort() }));
}
