// The training clock. It remembers WHEN it was started instead of counting the seconds itself,
// so it stays right when the phone sleeps or the app is closed.
import { useEffect, useRef, useState } from 'react';
import { store } from '../services/api';
import { EVERY, buzz, canVibrate, cancelBuzzes, markText, planBuzzes } from '../utils/buzz';

const KEY = 'gym_timer';
const FORGOTTEN = 4 * 3600; // nobody trains longer: the clock was left running
const STOPPED = { saved: 0, startedAt: null };

// saved: seconds before the last start. startedAt: time of that start, or null when paused.
export const secondsOf = ({ saved, startedAt }, now = Date.now()) =>
  startedAt === null
    ? saved
    : Math.min(FORGOTTEN, saved + Math.max(0, Math.floor((now - startedAt) / 1000)));

export function useTimer(say) {
  const [clock, setClock] = useState(STOPPED);
  const [seconds, setSeconds] = useState(0);
  const last = useRef(0); // what the clock showed at the previous tick
  const running = clock.startedAt !== null;

  const change = (next) => {
    last.current = secondsOf(next);
    setClock(next);
    setSeconds(last.current);
    store.set(KEY, next);
  };
  const stopAt = (saved) => {
    change({ saved, startedAt: null });
    cancelBuzzes();
  };

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const now = secondsOf(clock);
      const mark = Math.floor(now / EVERY) * EVERY; // the last full half hour
      // much later means that the app was asleep: a buzz would be out of place now
      if (last.current < mark && now - mark < 60) {
        buzz();
        say(`${markText(mark)} of training`);
      }
      last.current = now;
      setSeconds(now);
      if (now >= FORGOTTEN) stopAt(now);
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one interval per start
  }, [clock, running]);

  return {
    seconds,
    running,
    toggle: () => {
      const now = secondsOf(clock);
      if (running) return stopAt(now);
      change({ saved: now >= FORGOTTEN ? 0 : now, startedAt: Date.now() });
      say(
        canVibrate()
          ? 'Timer on · vibrates at 30 minutes, 1 hour and so on'
          : 'Timer on · shows a message at 30 minutes, 1 hour and so on',
      );
      return planBuzzes(now, FORGOTTEN);
    },
    pause: () => stopAt(secondsOf(clock)),
    set: stopAt,
    // the app was opened again: go on with the clock as it was
    restore: async () => {
      const saved = await store.get(KEY);
      if (saved) change(saved);
    },
  };
}
