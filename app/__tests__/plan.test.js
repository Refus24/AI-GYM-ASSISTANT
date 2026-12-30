import { CATALOGUE } from '../src/data/catalogue';
import {
  makeSession,
  nthOf,
  PLAN_BY_DAYS,
  repsFor,
  seedWeeks,
  setsFor,
  setsForLevel,
  startKg,
  templateFor,
} from '../src/domain/plan';

const profile = {
  level: 'Intermediate',
  weight: '80',
  sex: 'Male',
  age: '25',
  days: 4,
  experience: '1–3 years',
};

describe('start weights', () => {
  test('follow body weight x level ratio, rounded to the equipment step', () => {
    const c = CATALOGUE['Barbell Bench Press'];
    const kg = startKg('Barbell Bench Press', { ...profile, age: '30' });
    expect(kg % c[1]).toBe(0);
    expect(kg).toBeCloseTo(Math.round((80 * c[3][1]) / c[1]) * c[1]);
  });
  test('never go below the bar or machine minimum', () => {
    const light = { ...profile, weight: '30', level: 'Beginner' };
    Object.keys(CATALOGUE).forEach((name) =>
      expect(startKg(name, light)).toBeGreaterThanOrEqual(CATALOGUE[name][2]),
    );
  });
  test('are lower for women and after 35', () => {
    expect(startKg('Back Squat', { ...profile, sex: 'Female' })).toBeLessThan(
      startKg('Back Squat', profile),
    );
    const at = (age) => startKg('Back Squat', { ...profile, age });
    expect(at('50')).toBeLessThan(at('30'));
    expect(at('70')).toBeLessThan(at('50'));
    expect(at('15')).toBeLessThan(at('25'));
  });
  test('grow with body weight, but slower than body weight itself', () => {
    const at = (weight) => startKg('Back Squat', { ...profile, weight });
    expect(at('120')).toBeGreaterThan(at('80'));
    expect(at('120') / at('80')).toBeLessThan(120 / 80);
  });
  test('work for every age and weight a user can type', () => {
    ['', '5', '14', '80', '120'].forEach((age) =>
      ['', '20', '50', '160', '400'].forEach((weight) =>
        ['Male', 'Female'].forEach((sex) =>
          expect(startKg('Lat Pulldown', { ...profile, age, weight, sex })).toBeGreaterThan(0),
        ),
      ),
    );
  });
});

test('staying fit takes one set less than building muscle, never under 2', () => {
  expect(setsForLevel('Advanced', 'Build muscle')).toBe(4);
  expect(setsForLevel('Advanced', 'Stay fit')).toBe(3);
  expect(setsForLevel('Beginner', 'Stay fit')).toBe(2);
});

test('compound lifts get fewer reps than isolation lifts', () => {
  expect(repsFor('Barbell Bench Press', 'Intermediate')).toBe(8);
  expect(repsFor('Dumbbell Curl', 'Intermediate')).toBe(12);
});

test('every plan template uses exercises from the catalogue', () => {
  ['Beginner', 'Intermediate', 'Advanced'].forEach((level) => {
    Object.values(PLAN_BY_DAYS).forEach((splits) =>
      splits.forEach((split, i) => {
        templateFor(split, { ...profile, level }, nthOf(splits, i)).forEach((ex) =>
          expect(CATALOGUE[ex.name]).toBeDefined(),
        );
      }),
    );
  });
});

test('3+ years of training means 4 sets instead of 3', () => {
  expect(setsFor('3+ years')).toBe(4);
  expect(setsFor('< 6 months')).toBe(3);
});

describe('next session', () => {
  const weeks = seedWeeks(profile);
  test('the demo history has finished past days and an open current day', () => {
    const last = weeks[weeks.length - 1];
    expect(weeks.length).toBe(6);
    expect(last.days.some((d) => d.finished)).toBe(true);
    expect(last.days.some((d) => !d.finished && d.split !== 'Rest')).toBe(true);
  });
  test('adds one step after a session where every set was done', () => {
    const session = makeSession('Upper', weeks, profile);
    session
      .filter((e) => e.prev !== null)
      .forEach((e) => expect(e.sug).toBeCloseTo(e.prev + e.step));
  });
  test('keeps the weight when the sets only reached the target (no extra reps)', () => {
    const exact = JSON.parse(JSON.stringify(weeks));
    exact.forEach((w) =>
      w.days.forEach((d) =>
        (d.ex || []).forEach((e) => {
          e.rows.forEach((r) => {
            r.reps = e.reps;
          });
        }),
      ),
    );
    makeSession('Upper', exact, profile)
      .filter((e) => e.prev !== null)
      .forEach((e) => expect(e.sug).toBe(e.prev));
  });
  test('keeps the weight after a missed set', () => {
    const missed = JSON.parse(JSON.stringify(weeks));
    missed.forEach((w) =>
      w.days.forEach((d) =>
        (d.ex || []).forEach((e) => {
          e.rows[0].done = false;
        }),
      ),
    );
    makeSession('Upper', missed, profile)
      .filter((e) => e.prev !== null)
      .forEach((e) => expect(e.sug).toBe(e.prev));
  });
  test('uses the AI coach suggestion when one was given for that weight', () => {
    const withAi = JSON.parse(JSON.stringify(weeks));
    let target = null;
    withAi.forEach((w) =>
      w.days.forEach((d) =>
        (d.ex || []).forEach((e) => {
          if (e.name === 'Barbell Bench Press') {
            const top = Math.max(...e.rows.map((r) => r.kg));
            e.ai = { for: top, suggested_weight: top - 2.5 };
            target = top - 2.5;
          }
        }),
      ),
    );
    const bench = makeSession('Upper', withAi, profile).find(
      (e) => e.name === 'Barbell Bench Press',
    );
    if (bench && bench.prev !== null) expect(bench.sug).toBe(target);
  });
});
