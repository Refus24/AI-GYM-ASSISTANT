import {
  BENCH,
  BENCH_WEEKS,
  EXPERIENCE,
  LOAD_FACTOR,
  SPLIT_TITLE,
  START_DAY,
  START_WEEK,
} from '../constants';
import { CATALOGUE, DAY_TEMPLATES, PROGRAM } from '../data/catalogue';
import { strengthWeight } from './strength';

// Day plans, exercises and the per-level rules come from src/data/catalogue.js, generated from data/catalogue/
// (exercises.csv, split_templates.csv, program_rules.csv). See docs/DATA_GUIDE.md for the research behind them.
// Which template a split uses, per level, and for the 1st / 2nd time it shows up in the week.
const SPLIT_TYPES = {
  Push: { Beginner: ['Push'], Intermediate: ['Push'], Advanced: ['Push A', 'Push B'] },
  Pull: { Beginner: ['Pull'], Intermediate: ['Pull'], Advanced: ['Pull A', 'Pull B'] },
  Legs: { Beginner: ['Legs'], Intermediate: ['Legs'], Advanced: ['Legs A', 'Legs B'] },
  Upper: {
    Beginner: ['Upper A', 'Upper B'],
    Intermediate: ['Upper A', 'Upper B'],
    Advanced: ['Upper (adv)', 'Upper B'],
  },
  Lower: {
    Beginner: ['Lower A', 'Lower B'],
    Intermediate: ['Lower A', 'Lower B'],
    Advanced: ['Lower A', 'Lower B'],
  },
  Full: {
    Beginner: ['Full body A', 'Full body B', 'Full body C'],
    Intermediate: ['Full body A', 'Full body B', 'Full body C'],
    Advanced: ['Full body A', 'Full body B', 'Full body C'],
  },
};

const LEVEL_IDX = { Beginner: 0, Intermediate: 1, Advanced: 2 };

export const nthOf = (splits, i) => splits.slice(0, i).filter((x) => x === splits[i]).length;

// The user's choice of lighter weights (profile.load); older profiles have none, so they stay at 1.
export const loadOf = (profile) => LOAD_FACTOR[profile.load] || 1;

// working weight = strength for this body weight and age (learned from data, see strength.js) x ratio of
// the level x sex factor x chosen load, rounded to the machine step
export const startKg = (name, profile, level) => {
  const item = CATALOGUE[name];
  const lvl = level || profile.level;
  const raw =
    strengthWeight(profile, item[5]) *
    item[3][LEVEL_IDX[lvl]] *
    (profile.sex === 'Female' ? item[4] : 1) *
    loadOf(profile);
  return Math.max(item[2], Math.round(raw / item[1]) * item[1]);
};

// The rules of a level (program_rules.csv): sets, reps, rest, weekly sets per muscle, ...
export const rulesFor = (level) =>
  PROGRAM[String(level || 'Beginner').toLowerCase()] || PROGRAM.beginner;

export const repsFor = (name, level) =>
  CATALOGUE[name][6] === 'compound'
    ? rulesFor(level).reps_compound
    : rulesFor(level).reps_isolation;

// Sets per exercise for the level (ACSM 2009: 1-3 sets for novices, 3-6 for advanced lifters).
// Keeping strength needs less work than building it, if the weight stays the same (Spiering 2021), so
// "Stay fit" does one set less. "Lose fat" keeps weights and sets; only the food targets change.
export const setsForLevel = (level, goal) =>
  Math.max(2, rulesFor(level).sets_per_exercise - (goal === 'Stay fit' ? 1 : 0));

export const restFor = (name, level) =>
  CATALOGUE[name][6] === 'compound'
    ? rulesFor(level).rest_compound_s
    : rulesFor(level).rest_isolation_s;

// The plan's own rule for next time, used when the AI has not answered (ACSM 2009: add 2-10 %
// once every set beats the target by 1-2 reps). Old saved sets have no reps: they count as the target.
export function ruleAdvice(exercise, level) {
  const kg = Math.max(...exercise.rows.map((r) => r.kg));
  const top = exercise.rows.filter((r) => r.kg === kg);
  const reps = top.map((r) => (r.done ? (r.reps ?? exercise.reps) : 0));
  const over = rulesFor(level).increase_when_reps_over_target;
  const allDone = exercise.rows.every((r) => r.done);
  if (allDone && reps.every((n) => n >= exercise.reps + over)) {
    return { action: 'increase', weight: kg + (exercise.step || 2.5), kg, reps, over };
  }
  return { action: 'hold', weight: kg, kg, reps, over, allDone };
}

// profile.swaps = { planned exercise: the one the user does instead }, applied to every plan.
// Swapping back to the planned exercise simply removes the entry.
export function withSwap(swaps, from, to) {
  const undo = (swaps || {})[to] === from;
  const next = {};
  Object.entries(swaps || {}).forEach(([planned, chosen]) => {
    next[planned] = chosen === from ? to : chosen;
  });
  if (!undo) next[from] = to;
  delete next[to];
  return next;
}

// -> [{ name, reps, base (kg), step }]
export function templateFor(split, profile, nth) {
  if (split === 'Rest') return [];
  const types = SPLIT_TYPES[split][profile.level];
  const type = types[nth % types.length];
  const templates = DAY_TEMPLATES;
  const names =
    (templates[profile.level.toLowerCase()] || {})[type] ||
    templates.intermediate[type] ||
    templates.beginner[type] ||
    templates.advanced[type] ||
    [];
  const swaps = profile.swaps || {};
  // a Set, so a swap can never put the same exercise in one day twice
  const chosen = [...new Set(names.map((name) => (CATALOGUE[swaps[name]] ? swaps[name] : name)))];
  return chosen.map((name) => ({
    name,
    reps: repsFor(name, profile.level),
    base: startKg(name, profile),
    step: CATALOGUE[name][1],
  }));
}

export const PLAN_BY_DAYS = {
  2: ['Full', 'Rest', 'Rest', 'Full', 'Rest', 'Rest', 'Rest'],
  3: ['Full', 'Rest', 'Full', 'Rest', 'Full', 'Rest', 'Rest'],
  4: ['Upper', 'Lower', 'Rest', 'Upper', 'Lower', 'Rest', 'Rest'],
  5: ['Push', 'Pull', 'Legs', 'Rest', 'Upper', 'Lower', 'Rest'],
  6: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', 'Rest'],
};

export const PLAN_NAME = {
  2: 'Full body',
  3: 'Full body',
  4: 'Upper / Lower',
  5: 'Push / Pull / Legs / Upper / Lower',
  6: 'Push / Pull / Legs',
};

export const benchKg = (profile, level) => startKg(BENCH, profile, level);

// Older rule by training experience, kept for saved profiles and tests. Plans now use setsForLevel.
export const setsFor = (experience) => (EXPERIENCE.indexOf(experience) >= 2 ? 4 : 3);

export const titleOf = (split) => SPLIT_TITLE[split] || 'Workout';

// The last finished session of an exercise: { prev (top kg), ai (advice for that weight), row }.
function lastSession(weeks, name) {
  for (let weekIdx = weeks.length - 1; weekIdx >= 0; weekIdx -= 1) {
    for (let dayIdx = 6; dayIdx >= 0; dayIdx -= 1) {
      const day = weeks[weekIdx].days[dayIdx];
      if (day.finished && day.ex) {
        const match = day.ex.find((x) => x.name === name);
        if (match) {
          const prev = Math.max(...match.rows.map((r) => r.kg));
          return { prev, ai: match.ai && match.ai.for === prev ? match.ai : null, match };
        }
      }
    }
  }
  return null;
}

// One exercise for today, with its start weight. Used by the plan and by the exercise picker.
// Weight rule: the AI's advice for the last weight if there is one, otherwise the plan's rule
// (ruleAdvice: +1 step once every set beat the target), otherwise the start weight.
export function exerciseFor(name, weeks, profile) {
  const reps = repsFor(name, profile.level);
  const step = CATALOGUE[name][1];
  const last = lastSession(weeks, name);
  let sug = startKg(name, profile);
  if (last) {
    sug = last.ai ? last.ai.suggested_weight : ruleAdvice(last.match, profile.level).weight;
    // the user chose lighter (or full) weights since that session: move the weight along once
    const before = last.match.load || 1;
    if (before !== loadOf(profile)) {
      const kg = Math.round((sug * loadOf(profile)) / before / step) * step;
      sug = Math.max(CATALOGUE[name][2], kg);
    }
  }
  return {
    name,
    reps,
    step,
    sug,
    load: loadOf(profile),
    prev: last ? last.prev : null,
    rows: Array.from({ length: setsForLevel(profile.level, profile.goal) }, () => ({
      kg: sug,
      done: false,
    })),
  };
}

// Builds a session from the day's template.
export function makeSession(split, weeks, profile, nth = 0) {
  return templateFor(split, profile, nth).map(({ name }) => exerciseFor(name, weeks, profile));
}

export function seedWeeks(profile) {
  const splits = PLAN_BY_DAYS[profile.days];
  const setCount = setsForLevel(profile.level, profile.goal);
  const weeks = [];
  const templates = splits.map((sp, d) => templateFor(sp, profile, nthOf(splits, d)));
  // how many times each exercise appears in a week (a lift done twice goes up 2.5 kg between sessions)
  const occ = {};
  templates.forEach((t) =>
    t.forEach(({ name }) => {
      occ[name] = (occ[name] || 0) + 1;
    }),
  );
  for (let w = 1; w <= START_WEEK; w += 1) {
    const factor = w < START_WEEK ? BENCH_WEEKS[w - 1] / 80 : 1;
    const seen = {};
    const days = splits.map((split, d) => {
      const secs = 3300 + (((w * 7 + d) * 113) % 1800);
      const isPast = w < START_WEEK || d < START_DAY;
      if (!isPast) return { split, ex: null, finished: false, secs: 0 };
      const ex = templates[d].map(({ name, reps, base, step }) => {
        seen[name] = (seen[name] || 0) + 1;
        const left = occ[name] - seen[name];
        const kg = Math.max(
          CATALOGUE[name][2],
          Math.round((base * factor) / step) * step - step * left,
        );
        return {
          name,
          reps,
          step,
          sug: kg,
          load: loadOf(profile),
          prev: null,
          // demo history: every set beat the target by one rep, so the plan's rule adds weight next time
          rows: Array.from({ length: setCount }, () => ({ kg, done: true, reps: reps + 1 })),
        };
      });
      return { split, ex, finished: true, secs };
    });
    weeks.push({ n: w, days });
  }
  const cur = weeks[weeks.length - 1];
  const today = cur.days[START_DAY];
  today.ex =
    today.split === 'Rest'
      ? []
      : makeSession(today.split, weeks, profile, nthOf(splits, START_DAY));
  return weeks;
}
