// The user's own choices: replace an exercise, train lighter, add an exercise, create a food.
import { checkCustomFood, matchesFood } from '../src/components/nutrition/FoodSheet';
import { CATALOGUE, FOODS } from '../src/data/catalogue';
import { workoutBanner } from '../src/domain/banner';
import { checkChoice } from '../src/domain/exerciseChoice';
import { exerciseFor, makeSession, seedWeeks, startKg, withSwap } from '../src/domain/plan';
import { advanceDay, swapExercise } from '../src/domain/week';

const profile = {
  level: 'Advanced',
  weight: '80',
  sex: 'Male',
  age: '25',
  days: 6,
  experience: '3+ years',
};
const names = (list) => list.map((e) => e.name);
const PULLDOWN = 'Lat Pulldown';
const ROW = 'Seated Row Machine';

describe('replacing an exercise', () => {
  test('counts in every later plan', () => {
    const swapped = { ...profile, swaps: withSwap({}, PULLDOWN, ROW) };
    const weeks = seedWeeks(profile);
    expect(names(makeSession('Pull', weeks, profile))).toContain(PULLDOWN);
    const session = names(makeSession('Pull', weeks, swapped));
    expect(session).toContain(ROW);
    expect(session).not.toContain(PULLDOWN);
  });
  test('can be changed again and undone', () => {
    const first = withSwap({}, PULLDOWN, ROW);
    expect(withSwap(first, ROW, 'T-Bar Row')[PULLDOWN]).toBe('T-Bar Row');
    expect(withSwap(first, ROW, PULLDOWN)).toEqual({});
  });
  test('never puts the same exercise in one day twice', () => {
    const swapped = { ...profile, swaps: { [PULLDOWN]: 'Barbell Row' } };
    const session = names(makeSession('Pull', seedWeeks(profile), swapped));
    expect(new Set(session).size).toBe(session.length);
  });
  test('changes today but never an exercise with a ticked set', () => {
    const weeks = seedWeeks(profile);
    const today = weeks[5].days[3];
    const from = today.ex[0].name;
    const args = { todayIdx: 3, from, to: 'Dumbbell Fly', profile };
    expect(swapExercise(weeks, args)[5].days[3].ex[0].name).toBe('Dumbbell Fly');
    today.ex[0].rows[0].done = true;
    expect(swapExercise(weeks, args)[5].days[3].ex[0].name).toBe(from);
  });
  test('an exercise already in the workout is refused', () => {
    const weeks = seedWeeks(profile);
    const [a, b] = names(weeks[5].days[3].ex);
    const check = checkChoice({ name: b, weeks, todayIdx: 3, profile, replacing: a });
    expect(check.blocked).toBe(true);
  });
});

describe('lighter weights', () => {
  const light = { ...profile, load: 'Light' };
  test('an advanced lifter can start 30 % lighter', () => {
    expect(startKg('Back Squat', light)).toBeCloseTo(startKg('Back Squat', profile) * 0.7, -1);
    expect(startKg('Back Squat', light)).toBeLessThan(startKg('Back Squat', profile));
  });
  test('choosing Light later lowers the next session once, then progress goes on', () => {
    const weeks = seedWeeks(profile);
    const normal = exerciseFor('Barbell Bench Press', weeks, profile);
    const lighter = exerciseFor('Barbell Bench Press', weeks, light);
    expect(lighter.sug).toBeLessThan(normal.sug * 0.75);
    lighter.rows.forEach((r) => Object.assign(r, { done: true, reps: lighter.reps + 1 }));
    weeks[5].days[3] = { split: 'Push', finished: true, secs: 0, ex: [lighter] };
    expect(exerciseFor('Barbell Bench Press', weeks, light).sug).toBe(lighter.sug + 2.5);
  });
});

test('three weeks of every level, day count and load never break', () => {
  ['Beginner', 'Intermediate', 'Advanced'].forEach((level) =>
    [2, 3, 4, 5, 6].forEach((days) =>
      [undefined, 'Light', 'Medium', 'Full'].forEach((load) => {
        const p = { ...profile, level, days, load, swaps: { [PULLDOWN]: ROW } };
        let state = { weeks: seedWeeks(p), todayIdx: 3, streak: 1 };
        for (let i = 0; i < 21; i += 1) {
          state = advanceDay({ ...state, seconds: 1, profile: p });
          const day = state.weeks[state.weeks.length - 1].days[state.todayIdx];
          expect(new Set(names(day.ex)).size).toBe(day.ex.length);
          day.ex.forEach((e) => {
            expect(e.sug).toBeGreaterThanOrEqual(CATALOGUE[e.name][2]);
            expect(e.rows.length).toBeGreaterThan(0);
          });
        }
      }),
    ),
  );
});

test('every exercise in the picker can be checked and added', () => {
  const weeks = seedWeeks(profile);
  Object.keys(CATALOGUE).forEach((name) => {
    const check = checkChoice({ name, weeks, todayIdx: 3, profile });
    check.warnings.forEach((w) => expect(w).not.toMatch(/[{}]|undefined/));
    expect(exerciseFor(name, weeks, profile).sug).toBeGreaterThan(0);
  });
});

test('a day with every exercise removed shows no banner instead of crashing', () => {
  const day = { split: 'Push', ex: [], finished: false };
  expect(workoutBanner({ day, exercise: undefined, profile, streak: 1, volume: 0 })).toBeNull();
});

test('foods: search matches every word, wrong labels are refused', () => {
  expect(FOODS.some((f) => matchesFood(f[0], 'burek meat'))).toBe(true);
  const form = { name: 'Pita', kcal: '', protein: '8', carbs: '50', fat: '3', serving: '' };
  expect(checkCustomFood(form).row.slice(2)).toEqual([259, 8, 50, 3, 100]);
  expect(checkCustomFood({ ...form, kcal: '800' }).error).toMatch(/macros/);
  const blank = { ...form, protein: '', carbs: '', fat: '' };
  expect(checkCustomFood(blank).error).toMatch(/Fill in/);
});
