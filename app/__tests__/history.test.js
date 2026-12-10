import { exHistory } from '../src/domain/history';

const ex = (name, kg, done = [true, true, true], reps = 8) => ({
  name,
  reps,
  rows: done.map((d) => ({ kg, done: d })),
});
const week = (n, days) => ({ n, days });
const day = (exs, finished = true) => ({ split: 'Upper', finished, ex: exs });

describe('history sent to the AI coach', () => {
  const weeks = [
    week(1, [
      day([ex('Barbell Bench Press', 60)]),
      day([ex('Back Squat', 80)]),
      day(null, false),
      day([]),
      day([]),
      day([]),
      day([]),
    ]),
    week(2, [
      day([ex('Barbell Bench Press', 62.5, [true, true, false])]),
      day([], false),
      day([]),
      day([]),
      day([]),
      day([]),
      day([]),
    ]),
  ];
  test('one entry per finished day, oldest first, with day numbers that show the gaps', () => {
    const h = exHistory(weeks, 'Barbell Bench Press', 99);
    expect(h).toEqual([
      { day: 0, weight: 60, reps: [8, 8, 8], sets_total: 3 },
      { day: 7, weight: 62.5, reps: [8, 8], sets_total: 3 },
    ]);
  });
  test('never includes today or later days', () => {
    expect(exHistory(weeks, 'Barbell Bench Press', 7)).toHaveLength(1);
  });
  test('ignores other exercises and unfinished days', () => {
    expect(exHistory(weeks, 'Deadlift', 99)).toEqual([]);
  });
  test('keeps at most the last 40 sessions', () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      week(
        i + 1,
        Array.from({ length: 7 }, () => day([ex('Back Squat', 80)])),
      ),
    );
    expect(exHistory(many, 'Back Squat', 1000)).toHaveLength(40);
  });
});
