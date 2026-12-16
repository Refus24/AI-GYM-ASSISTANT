import { makeSession, seedWeeks } from '../src/domain/plan';
import { advanceDay, changeSplit, goToDay, replanWeek, updateDay } from '../src/domain/week';

const profile = {
  name: 'Test',
  sex: 'Male',
  age: '25',
  weight: '75',
  height: '180',
  level: 'Beginner',
  experience: '1-3 years',
  goal: 'Build muscle',
  days: 3,
};

// One week, 3 training days: Full, Rest, Full, Rest, Full, Rest, Rest.
const newWeek = () => {
  const splits = ['Full', 'Rest', 'Full', 'Rest', 'Full', 'Rest', 'Rest'];
  const weeks = [
    { n: 1, days: splits.map((split) => ({ split, ex: null, finished: false, secs: 0 })) },
  ];
  return updateDay(weeks, 0, (d) => ({ ...d, ex: makeSession('Full', weeks, profile, 0) }));
};
const next = (weeks, todayIdx) => advanceDay({ weeks, todayIdx, streak: 5, seconds: 90, profile });

describe('advanceDay', () => {
  test('a skipped training day resets the streak', () => {
    const result = next(newWeek(), 0);
    expect(result.streak).toBe(0);
    expect(result.todayIdx).toBe(1);
    expect(result.weeks[0].days[0].secs).toBe(90);
  });

  test('a rest day counts as finished and keeps the streak', () => {
    const result = next(newWeek(), 1);
    expect(result.streak).toBe(5);
    expect(result.weeks[0].days[1].finished).toBe(true);
    expect(result.weeks[0].days[2].ex.length).toBeGreaterThan(0);
  });

  test('after Sunday a new week starts', () => {
    const result = next(newWeek(), 6);
    expect(result.weeks.map((w) => w.n)).toEqual([1, 2]);
    expect(result.todayIdx).toBe(0);
    expect(result.weeks[1].days[0].ex.length).toBeGreaterThan(0);
  });

  test('does not change the input', () => {
    const weeks = newWeek();
    const copy = JSON.stringify(weeks);
    next(weeks, 0);
    expect(JSON.stringify(weeks)).toBe(copy);
  });
});

describe('changing the plan', () => {
  test('a new split for today gets its exercises at once, a later day does not', () => {
    const today = changeSplit(newWeek(), { dayIdx: 0, todayIdx: 0, split: 'Rest', profile });
    expect(today[0].days[0]).toMatchObject({ split: 'Rest', ex: [] });
    const later = changeSplit(newWeek(), { dayIdx: 3, todayIdx: 0, split: 'Full', profile });
    expect(later[0].days[3]).toMatchObject({ split: 'Full', ex: null });
  });

  test('a profile change keeps past days and a workout already started', () => {
    const seeded = seedWeeks(profile);
    const started = updateDay(seeded, 3, (d) => ({
      ...d,
      finished: true,
    }));
    const result = replanWeek(started, 3, { ...profile, days: 6 });
    const before = started[started.length - 1].days;
    const after = result[result.length - 1].days;
    expect(after.slice(0, 4)).toEqual(before.slice(0, 4));
    expect(after.slice(4).map((d) => d.split)).toEqual(['Pull', 'Legs', 'Rest']);
  });
});

describe('goToDay (tap Monday-Sunday, Previous day)', () => {
  const open = (weeks, todayIdx, target, seconds = 40) =>
    goToDay({ weeks, todayIdx, target, seconds, profile });

  test('plans a day that was never opened', () => {
    const result = open(newWeek(), 0, 2);
    expect(result[0].days[2].ex.length).toBeGreaterThan(0);
  });
  test('keeps the timer of the day you leave and does not touch the streak', () => {
    const result = open(newWeek(), 0, 2, 75);
    expect(result[0].days[0].secs).toBe(75);
  });
  test('going back to a finished day keeps it finished', () => {
    const weeks = updateDay(newWeek(), 2, (d) => ({ ...d, finished: true, secs: 1200 }));
    const result = open(weeks, 4, 2);
    expect(result[0].days[2].finished).toBe(true);
    expect(result[0].days[2].secs).toBe(1200);
  });
  test('a rest day gets an empty list', () => {
    expect(open(newWeek(), 0, 1)[0].days[1].ex).toEqual([]);
  });
});
