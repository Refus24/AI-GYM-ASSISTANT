import { BENCH } from '../constants';

export const dayCalories = (w, d) => 2100 + (((w * 7 + d) * 61) % 420);

const rowsVolume = (rows, reps) => rows.reduce((a, r) => (r.done ? a + r.kg * reps : a), 0);

export const dayVolume = (day) =>
  (day.ex || []).reduce((a, e) => a + rowsVolume(e.rows, e.reps), 0);

export const daySets = (day) =>
  (day.ex || []).reduce(
    (a, e) => ({
      done: a.done + e.rows.filter((r) => r.done).length,
      total: a.total + e.rows.length,
    }),
    { done: 0, total: 0 },
  );

export const weekVolume = (week) => week.days.reduce((a, d) => a + dayVolume(d), 0);

export const weekFinished = (week) =>
  week.days.filter((d) => d.finished && d.split !== 'Rest').length;

export const weekPlanned = (week) => week.days.filter((d) => d.split !== 'Rest').length;

const benchBest = (week) => {
  let best = null;
  week.days.forEach((d) =>
    (d.ex || []).forEach((e) => {
      if (e.name === BENCH)
        e.rows.forEach((r) => {
          if (best === null || r.kg > best) best = r.kg;
        });
    }),
  );
  return best;
};

// bench value per week; weeks with no bench carry the previous value
export const benchSeries = (weeks) => {
  let last = null;
  return weeks.map((w) => {
    const best = benchBest(w);
    if (best !== null) last = best;
    return last;
  });
};

export const countPRs = (series) =>
  series.reduce(
    (a, v, i) =>
      i > 0 &&
      v !== null &&
      series[i - 1] !== null &&
      v > Math.max(...series.slice(0, i).filter((x) => x !== null))
        ? a + 1
        : a,
    0,
  );

export function dayStatus(week, idx, isCurrent, todayIdx) {
  const day = week.days[idx];
  if (day.split === 'Rest') return 'Rest day';
  if (day.finished) return 'Done';
  if (isCurrent && idx === todayIdx) return 'Today';
  if (isCurrent && idx > todayIdx) return 'Planned';
  return 'Missed';
}
