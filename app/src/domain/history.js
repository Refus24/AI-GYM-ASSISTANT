// The user's own history for one exercise, oldest first, sent to the AI coach.
// One entry per finished day: top weight, the reps done on each set at that weight, sets that day.
// day = week*7 + weekday, so the server can see the gaps between sessions.
export function exHistory(weeks, name, beforeDay) {
  const out = [];
  weeks.forEach((w) =>
    w.days.forEach((d, di) => {
      const day = (w.n - 1) * 7 + di;
      if (!d.finished || !d.ex || day >= beforeDay) return;
      const match = d.ex.find((x) => x.name === name);
      if (!match || !match.rows.length) return;
      const top = Math.max(...match.rows.map((r) => r.kg));
      const reps = match.rows
        .filter((r) => r.done && r.kg === top)
        .map((r) => r.reps ?? match.reps); // reps really done; older saves have only the target
      if (top > 0 && reps.length)
        out.push({ day, weight: top, reps, sets_total: match.rows.length });
    }),
  );
  return out.slice(-40);
}
