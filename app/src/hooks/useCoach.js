// Asks the AI coach once, when the last set of an exercise is ticked, and again if the user then
// changes a weight or a rep count. Returns 'waiting' while it asks, 'failed' when the server could
// not answer (the card then shows the plan's own rule), or null.
import { useEffect, useRef, useState } from 'react';
import { adviceFrom, allSetsDone, coachRequest, topWeight } from '../domain/coach';
import { adviceIsCurrent, resultKey } from '../domain/feedback';
import { api } from '../services/api';

export function useCoach({ day, exercise, weekNo, todayIdx, weeks, profile, onAi }) {
  const asked = useRef(new Set());
  const [status, setStatus] = useState({});
  const ready = !!exercise && day.split !== 'Rest' && !day.finished && allSetsDone(exercise);
  const result = exercise ? resultKey(exercise) : '';
  const key = exercise ? `${day.split}-${exercise.name}-${result}-${weekNo}-${todayIdx}` : '';

  useEffect(() => {
    if (!ready || adviceIsCurrent(exercise)) return;
    if (asked.current.has(key)) return;
    asked.current.add(key);
    setStatus((s) => ({ ...s, [key]: 'waiting' }));
    const kg = topWeight(exercise);
    api
      .recommend(coachRequest({ exercise, weeks, weekNo, todayIdx, profile }))
      .then((r) => {
        if (r.ok && r.data && r.data.suggested_weight !== undefined) {
          onAi(exercise.name, adviceFrom(r.data, kg, result));
          setStatus((s) => ({ ...s, [key]: null }));
        } else {
          setStatus((s) => ({ ...s, [key]: 'failed' }));
        }
      })
      .catch(() => setStatus((s) => ({ ...s, [key]: 'failed' })));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a finished exercise or a new result asks again
  }, [ready, key]);

  return ready ? status[key] || null : null;
}
