// Going back to an earlier day must never wipe workouts already logged on later days.
import { advanceDay, changeSplit, replanWeek } from '../src/domain/week';

const profile = {
  sex: 'Male',
  age: '25',
  weight: '75',
  height: '180',
  level: 'Beginner',
  experience: '1-3 years',
  goal: 'Build muscle',
  days: 3,
};
const logged = [{ name: 'Bench', sets: [{ w: 60, r: 8, done: true }] }];
const week = () => {
  const splits = ['Full', 'Full', 'Full', 'Rest', 'Full', 'Rest', 'Rest'];
  return [
    {
      n: 1,
      days: splits.map((split, i) => ({
        split,
        ex: i === 1 ? logged : null,
        finished: i === 1,
        secs: 0,
      })),
    },
  ];
};

test('"Next day" keeps a workout already logged on that day', () => {
  const result = advanceDay({ weeks: week(), todayIdx: 0, streak: 1, seconds: 0, profile });
  expect(result.weeks[0].days[1].ex).toEqual(logged);
});
test('changing the profile keeps logged later days', () => {
  expect(replanWeek(week(), 0, { ...profile, days: 5 })[0].days[1].ex).toEqual(logged);
});
test('picking another split keeps a logged later day', () => {
  const result = changeSplit(week(), { dayIdx: 1, todayIdx: 0, split: 'Rest', profile });
  expect(result[0].days[1].ex).toEqual(logged);
});
