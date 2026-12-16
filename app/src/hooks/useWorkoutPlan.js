// The user's profile, training weeks, streak and workout timer, plus every action on them.
import { useEffect, useState } from 'react';
import { DAY_NAMES, START_DAY, START_STREAK } from '../constants';
import { seedWeeks, titleOf } from '../domain/plan';
import { daySets } from '../domain/stats';
import { advanceDay, changeSplit, goToDay as openDay, replanWeek, updateDay } from '../domain/week';

// Profile fields that change which exercises and weights are planned.
const PLAN_FIELDS = ['days', 'level', 'experience', 'sex', 'weight', 'age'];

export function useWorkoutPlan(say) {
  const [profile, setProfile] = useState(null); // null until onboarding is done
  const [weeks, setWeeks] = useState(null);
  const [todayIdx, setTodayIdx] = useState(START_DAY);
  const [streak, setStreak] = useState(START_STREAK);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const toggleTimer = () => setRunning((r) => !r);
  const resetTimer = () => {
    setRunning(false);
    setSeconds(0);
  };

  const today = weeks ? weeks[weeks.length - 1].days[todayIdx] : null;
  const updateToday = (fn) => setWeeks((all) => updateDay(all, todayIdx, fn));
  const setExercise = (i, exercise) =>
    updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? exercise : e)) }));
  const setAdvice = (i, ai) =>
    updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? { ...e, ai } : e)) }));

  // Restore a saved state.
  const load = (state) => {
    setProfile(state.profile);
    setWeeks(state.weeks);
    setTodayIdx(state.todayIdx);
    setStreak(state.streak);
    resetTimer();
  };
  // Start fresh after onboarding.
  const start = (newProfile) => {
    setProfile(newProfile);
    setWeeks(seedWeeks(newProfile));
    setTodayIdx(START_DAY);
    setStreak(START_STREAK);
    resetTimer();
  };
  const clear = () => {
    setProfile(null);
    setWeeks(null);
    setRunning(false);
  };

  const finish = () => {
    if (today.finished) {
      say('Today is already saved.');
      return;
    }
    if (daySets(today).done === 0) {
      say('Check at least one set first.');
      return;
    }
    updateToday((d) => ({ ...d, finished: true, secs: seconds }));
    setStreak(streak + 1);
    setRunning(false);
    say(`Workout saved · streak ${streak + 1} days`);
  };

  const nextDay = () => {
    const next = advanceDay({ weeks, todayIdx, streak, seconds, profile });
    setWeeks(next.weeks);
    setTodayIdx(next.todayIdx);
    setStreak(next.streak);
    resetTimer();
    say(next.message);
  };

  // Tap a day (Monday-Sunday) or "Previous day".
  const goToDay = (target) => {
    if (target === todayIdx || target < 0 || target > 6) return;
    const next = openDay({ weeks, todayIdx, target, seconds, profile });
    const day = next[next.length - 1].days[target];
    setWeeks(next);
    setTodayIdx(target);
    setRunning(false);
    setSeconds(day.finished ? 0 : day.secs || 0);
    say(`${DAY_NAMES[target]} · ${titleOf(day.split)}`);
  };

  const chooseSplit = (dayIdx, split) => {
    if (dayIdx < todayIdx) return;
    if (dayIdx === todayIdx && today.finished) {
      say('Today is already saved.');
      return;
    }
    const picked = weeks[weeks.length - 1].days[dayIdx];
    if (
      dayIdx !== todayIdx &&
      (picked.finished || picked.ex?.some((e) => e.sets.some((x) => x.done)))
    ) {
      say('That day already has a logged workout.');
      return;
    }
    setWeeks((all) => changeSplit(all, { dayIdx, todayIdx, split, profile }));
  };

  const changeProfile = (patch) => {
    const newProfile = { ...profile, ...patch };
    setProfile(newProfile);
    if (PLAN_FIELDS.some((field) => patch[field])) {
      setWeeks((all) => replanWeek(all, todayIdx, newProfile));
    }
  };

  return {
    profile,
    weeks,
    todayIdx,
    streak,
    seconds,
    running,
    today,
    toggleTimer,
    resetTimer,
    setExercise,
    setAdvice,
    load,
    start,
    clear,
    finish,
    nextDay,
    goToDay,
    chooseSplit,
    changeProfile,
  };
}
