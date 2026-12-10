

// The user's own history for one exercise, oldest first, sent to the AI coach.
// One entry per finished day: top weight, the reps of the sets done at that weight, sets that day.
// day = week*7 + weekday, so the server can see the gaps between sessions.
export function exHistory(weeks, name, beforeDay) {
  const out = [];
  weeks.forEach((w) => w.days.forEach((d, di) => {
    const day = (w.n - 1) * 7 + di;
    if (!d.finished || !d.ex || day >= beforeDay) return;
    const e = d.ex.find((x) => x.name === name);
    if (!e || !e.rows.length) return;
    const top = Math.max(...e.rows.map((r) => r.kg));
    const reps = e.rows.filter((r) => r.done && r.kg === top).map(() => e.reps);
    if (top > 0 && reps.length) out.push({ day, weight: top, reps, sets_total: e.rows.length });
  }));
  return out.slice(-40);
}
