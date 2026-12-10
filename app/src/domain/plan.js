import { BENCH, BENCH_WEEKS, EXPERIENCE, SPLIT_TITLE, START_DAY, START_WEEK } from '../constants';
import { CATALOGUE, DAY_TEMPLATES } from '../data/catalogue';

// Day plans and exercises come from src/data/catalogue.js, generated from data/catalogue/ (49 exercises, split templates by level).
// Which template a split uses, per level, and for the 1st / 2nd time it shows up in the week.
const SPLIT_TYPES = {
  Push: { Beginner: ['Push'], Intermediate: ['Push'], Advanced: ['Push A', 'Push B'] },
  Pull: { Beginner: ['Pull'], Intermediate: ['Pull'], Advanced: ['Pull A', 'Pull B'] },
  Legs: { Beginner: ['Legs'], Intermediate: ['Legs'], Advanced: ['Legs A', 'Legs B'] },
  Upper: { Beginner: ['Upper A', 'Upper B'], Intermediate: ['Upper A', 'Upper B'], Advanced: ['Upper (adv)', 'Upper B'] },
  Lower: { Beginner: ['Lower A', 'Lower B'], Intermediate: ['Lower A', 'Lower B'], Advanced: ['Lower A', 'Lower B'] },
  Full: { Beginner: ['Full body A', 'Full body B', 'Full body C'], Intermediate: ['Full body A', 'Full body B', 'Full body C'], Advanced: ['Full body A', 'Full body B', 'Full body C'] },
};

const LEVEL_IDX = { Beginner: 0, Intermediate: 1, Advanced: 2 };

export const ageFactor = (age) => Math.max(0.8, 1 - 0.005 * Math.max(0, (parseFloat(age) || 30) - 35));

export const nthOf = (splits, i) => splits.slice(0, i).filter((x) => x === splits[i]).length;

// working weight = body weight x strength ratio of the level x sex factor x age factor, rounded to the machine step
export const startKg = (name, profile, level) => {
  const c = CATALOGUE[name];
  const lv = level || profile.level;
  const raw = (parseFloat(profile.weight) || 75) * c[3][LEVEL_IDX[lv]] * (profile.sex === 'Female' ? c[4] : 1) * ageFactor(profile.age);
  return Math.max(c[2], Math.round(raw / c[1]) * c[1]);
};

export const repsFor = (name, level) => (CATALOGUE[name][6] === 'compound' ? [10, 8, 6][LEVEL_IDX[level]] : [12, 12, 10][LEVEL_IDX[level]]);

// -> [{ name, reps, base (kg), step }]
export function templateFor(split, profile, nth) {
  if (split === 'Rest') return [];
  const types = SPLIT_TYPES[split][profile.level];
  const type = types[nth % types.length];
  const t = DAY_TEMPLATES;
  const names = (t[profile.level.toLowerCase()] || {})[type] || t.intermediate[type] || t.beginner[type] || t.advanced[type] || [];
  return names.map((name) => ({ name, reps: repsFor(name, profile.level), base: startKg(name, profile), step: CATALOGUE[name][1] }));
}

export const PLAN_BY_DAYS = {
  2: ['Full', 'Rest', 'Rest', 'Full', 'Rest', 'Rest', 'Rest'],
  3: ['Full', 'Rest', 'Full', 'Rest', 'Full', 'Rest', 'Rest'],
  4: ['Upper', 'Lower', 'Rest', 'Upper', 'Lower', 'Rest', 'Rest'],
  5: ['Push', 'Pull', 'Legs', 'Rest', 'Upper', 'Lower', 'Rest'],
  6: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', 'Rest'],
};

export const PLAN_NAME = {
  2: 'Full body', 3: 'Full body', 4: 'Upper / Lower', 5: 'Push / Pull / Legs / Upper / Lower', 6: 'Push / Pull / Legs',
};

export const benchKg = (profile, level) => startKg(BENCH, profile, level);

export const setsFor = (experience) => (EXPERIENCE.indexOf(experience) >= 2 ? 4 : 3);

export const titleOf = (split) => SPLIT_TITLE[split] || 'Workout';

// Builds a session. Weights follow the rule: every set done last time -> +2.5 kg, otherwise keep.
export function makeSession(split, weeks, profile, nth = 0) {
  const n = setsFor(profile.experience);
  return templateFor(split, profile, nth).map(({ name, reps, base, step }) => {
    let prev = null; let prevAll = false; let prevAi = null;
    for (let wi = weeks.length - 1; wi >= 0 && prev === null; wi -= 1) {
      for (let di = 6; di >= 0 && prev === null; di -= 1) {
        const d = weeks[wi].days[di];
        if (d.finished && d.ex) {
          const e = d.ex.find((x) => x.name === name);
          if (e) { prev = Math.max(...e.rows.map((r) => r.kg)); prevAll = e.rows.every((r) => r.done); prevAi = e.ai && e.ai.for === prev ? e.ai : null; }
        }
      }
    }
    const sug = prev === null ? base : (prevAi ? prevAi.suggested_weight : prev + (prevAll ? step : 0));
    return { name, reps, step, sug, prev, rows: Array.from({ length: n }, () => ({ kg: sug, done: false })) };
  });
}

export function seedWeeks(profile) {
  const splits = PLAN_BY_DAYS[profile.days];
  const n = setsFor(profile.experience);
  const weeks = [];
  const tpls = splits.map((sp, d) => templateFor(sp, profile, nthOf(splits, d)));
  // how many times each exercise appears in a week (a lift done twice goes up 2.5 kg between sessions)
  const occ = {};
  tpls.forEach((t) => t.forEach(({ name }) => { occ[name] = (occ[name] || 0) + 1; }));
  for (let w = 1; w <= START_WEEK; w += 1) {
    const f = w < START_WEEK ? BENCH_WEEKS[w - 1] / 80 : 1;
    const seen = {};
    const days = splits.map((split, d) => {
      const secs = 3300 + (((w * 7 + d) * 113) % 1800);
      const isPast = w < START_WEEK || d < START_DAY;
      if (!isPast) return { split, ex: null, finished: false, secs: 0 };
      const ex = tpls[d].map(({ name, reps, base, step }) => {
        seen[name] = (seen[name] || 0) + 1;
        const left = occ[name] - seen[name];
        const kg = Math.max(CATALOGUE[name][2], Math.round((base * f) / step) * step - step * left);
        return { name, reps, step, sug: kg, prev: null, rows: Array.from({ length: n }, () => ({ kg, done: true })) };
      });
      return { split, ex, finished: true, secs };
    });
    weeks.push({ n: w, days });
  }
  const cur = weeks[weeks.length - 1];
  const today = cur.days[START_DAY];
  today.ex = today.split === 'Rest' ? [] : makeSession(today.split, weeks, profile, nthOf(splits, START_DAY));
  return weeks;
}
