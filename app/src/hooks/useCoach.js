// Asks the AI coach once, when the last set of an exercise is ticked.
import { useEffect, useRef } from 'react';
import { adviceFrom, allSetsDone, coachRequest, topWeight } from '../domain/coach';
import { api } from '../services/api';

export function useCoach({ day, exercise, index, weekNo, todayIdx, weeks, profile, onAi }) {
  const asked = useRef(new Set());
  const ready = !!exercise && day.split !== 'Rest' && !day.finished && allSetsDone(exercise);
  const kg = exercise ? topWeight(exercise) : 0;

  // Runs when the last set is ticked or the weight changes. `asked` remembers what was already
  // sent, so the coach is asked once per exercise and weight, not on every screen refresh.
  useEffect(() => {
    if (!ready || (exercise.ai && exercise.ai.for === kg)) return;
    const key = `${day.split}-${exercise.name}-${kg}-${weekNo}`;
    if (asked.current.has(key)) return;
    asked.current.add(key);
    api.recommend(coachRequest({ exercise, weeks, weekNo, todayIdx, profile })).then((r) => {
      if (r.ok && r.data && r.data.suggested_weight !== undefined) {
        onAi(index, adviceFrom(r.data, kg));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a finished exercise or a new weight asks again
  }, [ready, kg, exercise && exercise.name]);
}
