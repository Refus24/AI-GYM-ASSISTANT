import { workoutBanner } from '../src/domain/banner';
import { coachRequest } from '../src/domain/coach';

const exercise = (patch = {}, done = [false, false], kg = 40) => ({
  name: 'Barbell Row',
  reps: 10,
  sug: 40,
  prev: null,
  step: 2.5,
  rows: done.map((d) => ({ kg, done: d })),
  ...patch,
});
const banner = (ex, day = { split: 'Pull', finished: false }) =>
  workoutBanner({ day, exercise: ex, profile: {}, streak: 3, volume: 800 });

test('the banner follows what the user has done', () => {
  expect(banner(exercise(), { split: 'Rest' }).label).toBe('REST DAY');
  expect(banner(exercise(), { split: 'Pull', finished: true }).label).toBe('WORKOUT SAVED');
  expect(banner(exercise()).label).toBe('AI SUGGESTS');
  expect(banner(exercise({}, [true, false])).label).toBe('ON PLAN');
  expect(banner(exercise({}, [false, false], 45)).label).toBe('KEEP GOING');
  expect(banner(exercise({}, [false, false], 35)).label).toBe('LIGHTER THAN PLAN');
  expect(banner(exercise({}, [true, true])).label).toBe('ALL SETS CHECKED');
});

test('the AI advice is shown only for the weight it was asked for', () => {
  const ai = { for: 40, action: 'increase', suggested_weight: 42.5, source: 'x', reason: 'why' };
  expect(banner(exercise({ ai }, [true, true]))).toEqual({
    label: 'AI MODEL · X',
    title: 'Next time: 42.5 kg',
    sub: 'why',
  });
  expect(banner(exercise({ ai }, [true, true], 45)).label).toBe('ALL SETS CHECKED');
});

test('without AI advice the banner follows the plan rule: more weight only after extra reps', () => {
  expect(banner(exercise({}, [true, true])).title).toBe('Next time: keep 40 kg');
  const beat = exercise({
    rows: [
      { kg: 40, done: true, reps: 11 },
      { kg: 40, done: true, reps: 12 },
    ],
  });
  expect(banner(beat).title).toBe('Next time: 42.5 kg');
});

test('the request to the coach describes the finished exercise', () => {
  const body = coachRequest({
    exercise: exercise({}, [true, true]),
    weeks: [],
    weekNo: 2,
    todayIdx: 1,
    profile: { sex: 'Male', age: '', weight: '80' },
  });
  expect(body).toMatchObject({
    weight_kg: 40,
    reps: [10, 10],
    sets_planned: 2,
    rep_min: 8,
    rep_max: 10,
    day: 8,
    history: [],
    profile: { age: 25, body_kg: 80 },
  });
});
