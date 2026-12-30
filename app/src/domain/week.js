// The training calendar: what happens to the weeks when the user acts.
// Pure functions: they take the weeks and return new ones, without changing the input.
import { DAY_NAMES } from '../constants';
import { PLAN_BY_DAYS, exerciseFor, makeSession, nthOf, titleOf } from './plan';
import { daySets } from './stats';

// Replace one day of the current (last) week with fn(day).
export function updateDay(weeks, dayIdx, fn) {
  return weeks.map((week, wi) =>
    wi === weeks.length - 1
      ? { ...week, days: week.days.map((d, di) => (di === dayIdx ? fn(d) : d)) }
      : week,
  );
}

// A day with a saved or ticked set. It is never re-planned, or the logged work would be lost
// (this matters since the user can go back to an earlier day).
const hasWork = (d) => d.finished || (!!d.ex && daySets(d).done > 0);

const emptyWeek = (n, daysPerWeek) => ({
  n,
  days: PLAN_BY_DAYS[daysPerWeek].map((split) => ({ split, ex: null, finished: false, secs: 0 })),
});

const exercisesFor = (split, weeks, profile, splits, dayIdx) =>
  split === 'Rest' ? [] : makeSession(split, weeks, profile, nthOf(splits, dayIdx));

// "Next day": close today, move the calendar on and plan the new day.
// A skipped training day resets the streak.
export function advanceDay({ weeks, todayIdx, streak, seconds, profile }) {
  const current = weeks[weeks.length - 1];
  const day = current.days[todayIdx];
  const skipped = day.split !== 'Rest' && !day.finished;
  const closed = { ...day, secs: day.finished ? day.secs : seconds };
  if (day.split === 'Rest') closed.finished = true;

  let newWeeks = updateDay(weeks, todayIdx, () => closed);
  let newIdx = todayIdx + 1;
  if (newIdx > 6) {
    newWeeks = newWeeks.concat(emptyWeek(current.n + 1, profile.days));
    newIdx = 0;
  }
  const week = newWeeks[newWeeks.length - 1];
  const next = week.days[newIdx];
  const splits = week.days.map((d) => d.split);
  const ex =
    hasWork(next) && next.ex
      ? next.ex
      : exercisesFor(next.split, newWeeks, profile, splits, newIdx);

  return {
    weeks: updateDay(newWeeks, newIdx, (d) => ({ ...d, ex })),
    todayIdx: newIdx,
    streak: skipped ? 0 : streak,
    message: skipped
      ? 'Training day skipped. Streak reset to 0.'
      : `${DAY_NAMES[newIdx]} · ${titleOf(next.split)}`,
  };
}

// Open another day of this week (tapping Monday-Sunday, or "Previous day").
// The day you leave keeps its timer; a day that was never planned gets its exercises now.
export function goToDay({ weeks, todayIdx, target, seconds, profile }) {
  let next = updateDay(weeks, todayIdx, (d) => ({ ...d, secs: d.finished ? d.secs : seconds }));
  const week = next[next.length - 1];
  if (!week.days[target].ex) {
    const splits = week.days.map((d) => d.split);
    next = updateDay(next, target, (d) => ({
      ...d,
      ex: exercisesFor(d.split, next, profile, splits, target),
    }));
  }
  return next;
}

// The user picks another workout for today or a later day of this week.
export function changeSplit(weeks, { dayIdx, todayIdx, split, profile }) {
  const week = weeks[weeks.length - 1];
  const splits = week.days.map((d, i) => (i === dayIdx ? split : d.split));
  if (dayIdx !== todayIdx && hasWork(week.days[dayIdx])) return weeks;
  return updateDay(weeks, dayIdx, (d) => {
    if (dayIdx !== todayIdx) return { ...d, split, ex: null, finished: false };
    const ex = exercisesFor(split, weeks, profile, splits, dayIdx);
    return { ...d, split, finished: false, ex };
  });
}

// Replace an exercise in today's workout and in the later days that are already planned.
// Days not planned yet get it from profile.swaps. Exercises with a ticked set are never touched.
export function swapExercise(weeks, { todayIdx, from, to, profile }) {
  const week = weeks[weeks.length - 1];
  const days = week.days.map((d, i) => {
    if (i < todayIdx || d.finished || !d.ex || d.ex.some((e) => e.name === to)) return d;
    const ex = d.ex.map((e) =>
      e.name === from && !e.rows.some((r) => r.done) ? exerciseFor(to, weeks, profile) : e,
    );
    return { ...d, ex };
  });
  return weeks.slice(0, -1).concat({ ...week, days });
}

// After a profile change: re-plan today (if untouched) and the days still ahead.
export function replanWeek(weeks, todayIdx, profile) {
  const plan = PLAN_BY_DAYS[profile.days];
  const week = weeks[weeks.length - 1];
  const days = week.days.map((d, i) => {
    if (i < todayIdx || hasWork(d)) return d;
    if (i > todayIdx) return { split: plan[i], ex: null, finished: false, secs: 0 };
    return { ...d, split: plan[i], ex: exercisesFor(plan[i], weeks, profile, plan, i) };
  });
  return weeks.slice(0, -1).concat({ ...week, days });
}
