import {
  benchSeries,
  countPRs,
  dayVolume,
  daySets,
  weekFinished,
  weekPlanned,
} from '../src/domain/stats';

const day = (rows, split = 'Upper', finished = true) => ({
  split,
  finished,
  ex: [{ name: 'Barbell Bench Press', reps: 8, rows }],
});

test('volume counts only finished sets', () => {
  expect(
    dayVolume(
      day([
        { kg: 60, done: true },
        { kg: 60, done: false },
      ]),
    ),
  ).toBe(480);
  expect(
    daySets(
      day([
        { kg: 60, done: true },
        { kg: 60, done: false },
      ]),
    ),
  ).toEqual({ done: 1, total: 2 });
});

test('finished and planned days skip rest days', () => {
  const w = { days: [day([]), { split: 'Rest', finished: false }, day([], 'Lower', false)] };
  expect(weekFinished(w)).toBe(1);
  expect(weekPlanned(w)).toBe(2);
});

test('bench series carries the last value and counts personal records', () => {
  const weeks = [70, null, 72.5, 72.5, 75].map((kg) => ({
    days: kg === null ? [] : [day([{ kg, done: true }])],
  }));
  const series = benchSeries(weeks);
  expect(series).toEqual([70, 70, 72.5, 72.5, 75]);
  expect(countPRs(series)).toBe(2);
});
