// The user's profile, training weeks and streak, plus every action on them.
import { useState } from 'react';
import { DAY_NAMES, START_DAY, START_STREAK } from '../constants';
import { exerciseFor, seedWeeks, titleOf, withSwap } from '../domain/plan';
import { daySets } from '../domain/stats';
import {
  advanceDay,
  changeSplit,
  goToDay as openDay,
  replanWeek,
  swapExercise,
  updateDay,
} from '../domain/week';
import { useTimer } from './useTimer';

// Profile fields that change which exercises and weights are planned.
const PLAN_FIELDS = ['days', 'level', 'experience', 'sex', 'weight', 'age', 'load'];

export function useWorkoutPlan(say) {
  const [profile, setProfile] = useState(null); // null until onboarding is done
  const [weeks, setWeeks] = useState(null);
  const [todayIdx, setTodayIdx] = useState(START_DAY);
  const [streak, setStreak] = useState(START_STREAK);
  const timer = useTimer(say);
  const { seconds, running } = timer;
  const resetTimer = () => timer.set(0);

  const today = weeks ? weeks[weeks.length - 1].days[todayIdx] : null;
  const updateToday = (fn) => setWeeks((all) => updateDay(all, todayIdx, fn));
  const setExercise = (i, exercise) =>
    updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? exercise : e)) }));
  // By name, not by place: the list can change (add, remove, replace) while the coach is thinking.
  const setAdvice = (name, ai) =>
    updateToday((d) => ({
      ...d,
      ex: (d.ex || []).map((e) => (e.name === name ? { ...e, ai } : e)),
    }));

  // An exercise the user picked (ExercisePicker checks it first). at = place in today's list.
  const addExercise = (name, at) => {
    if (!today || today.finished || !today.ex) return;
    if (today.ex.some((e) => e.name === name)) {
      say(`${name} is already in today's workout.`);
      return;
    }
    const exercise = exerciseFor(name, weeks, profile);
    updateToday((d) => {
      const ex = [...d.ex];
      ex.splice(at >= 0 && at <= ex.length ? at : ex.length, 0, exercise);
      return { ...d, ex };
    });
    say(`${name} added`);
  };
  // Only exercises with no set done yet can be removed.
  const removeExercise = (i) => {
    if (!today || today.finished || !today.ex || !today.ex[i]) return;
    if (today.ex[i].rows.some((r) => r.done)) {
      say('This exercise already has a set done.');
      return;
    }
    const { name } = today.ex[i];
    updateToday((d) => ({ ...d, ex: d.ex.filter((_, k) => k !== i) }));
    say(`${name} removed`);
  };

  // Do another exercise instead, today and in every later plan (kept in profile.swaps).
  const replaceExercise = (from, to) => {
    if (!today || today.finished || !today.ex) return;
    const current = today.ex.find((e) => e.name === from);
    if (!current || today.ex.some((e) => e.name === to)) return;
    if (current.rows.some((r) => r.done)) {
      say('This exercise already has a set done.');
      return;
    }
    const newProfile = { ...profile, swaps: withSwap(profile.swaps, from, to) };
    setProfile(newProfile);
    setWeeks((all) => swapExercise(all, { todayIdx, from, to, profile: newProfile }));
    say(`${to} replaces ${from} from now on`);
  };

  // Restore a saved state.
  const load = (state) => {
    setProfile(state.profile);
    setWeeks(state.weeks);
    setTodayIdx(state.todayIdx);
    setStreak(state.streak);
    timer.restore();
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
    resetTimer();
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
    timer.pause();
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
    timer.set(day.finished ? 0 : day.secs || 0);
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
      (picked.finished || picked.ex?.some((e) => e.rows.some((x) => x.done)))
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
    toggleTimer: timer.toggle,
    resetTimer,
    setExercise,
    setAdvice,
    addExercise,
    removeExercise,
    replaceExercise,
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
