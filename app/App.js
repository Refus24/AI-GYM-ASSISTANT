import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, Animated, Easing, Keyboard,
  StatusBar, Platform, StyleSheet, useWindowDimensions,
} from 'react-native';
import Svg, { Path, Circle, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { store, api, localAuth, estimateTargets, setApiBase, getApiBase, DEFAULT_API } from './api';
import { CATALOGUE, DAY_TEMPLATES, FOODS, FOOD_CATEGORIES } from './gymData';

/* =====================================================================
   AI Gym Assistant – React Native (Expo)
   Swipe between: Workout · Progress · Nutrition · Profile
   Tap the avatar (top right) for Profile. Tap the day / workout title on
   the Workout screen to pick your split. Tap a week or a day on Progress
   to see exactly what you did.
   All data is local demo data for now (database comes later).
   ===================================================================== */

// ---------- theme (colors from the video) ----------
const C = {
  bg: '#090d15', card: '#101725', row: '#0c1220', line: '#1b2435',
  text: '#f4f6fb', muted: '#8a93a8', dim: '#566079',
  lime: '#a3e635', cyan: '#38bdf8', orange: '#f59e0b', red: '#f87171',
};
const TOP = Platform.OS === 'ios' ? 58 : (StatusBar.currentHeight || 24) + 18;
const PAGES = ['Workout', 'Progress', 'Nutrition', 'Profile'];
const PROFILE_PAGE = 3;
// In the browser there is no native animation driver, and react-native-svg must not receive
// the 'collapsable' prop that Animated adds (it would end up as an invalid DOM attribute).
const ND = Platform.OS !== 'web';
const noCollapse = (Comp) => React.forwardRef(({ collapsable, ...props }, ref) => <Comp ref={ref} {...props} />);
const AnimatedPath = Animated.createAnimatedComponent(Platform.OS === 'web' ? noCollapse(Path) : Path);
const AnimatedCircle = Animated.createAnimatedComponent(Platform.OS === 'web' ? noCollapse(Circle) : Circle);

// ---------- demo constants ----------
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const START_WEEK = 6;
const START_DAY = 3;                         // Thursday, like the video
const START_STREAK = 9;
const BENCH = 'Barbell Bench Press';
const BENCH_WEEKS = [70, 72.5, 75, 75, 77.5];  // bench kg of weeks 1..5 (week 6 = today's plan)
const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const MEAL_COLOR = { Breakfast: C.orange, Lunch: C.lime, Dinner: '#a78bfa', Snack: C.cyan };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const SEXES = ['Male', 'Female'];
const GOALS = ['Build muscle', 'Lose fat', 'Stay fit'];
const EXPERIENCE = ['< 6 months', '6–12 months', '1–3 years', '3+ years'];
const STEP = 2.5;

const SPLITS = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full', 'Rest'];
const SPLIT_TITLE = {
  Push: 'Push Day', Pull: 'Pull Day', Legs: 'Leg Day', Upper: 'Upper Body', Lower: 'Lower Body', Full: 'Full Body', Rest: 'Rest Day',
};
const SPLIT_DESC = {
  Push: 'Chest, shoulders, triceps', Pull: 'Back and biceps', Legs: 'Quads, hamstrings, calves',
  Upper: 'All upper body', Lower: 'All lower body', Full: 'Whole body in one session', Rest: 'Recovery',
};
// Day plans and exercises come from gymData.js (49 exercises, split templates by level).
// Which template a split uses, per level, and for the 1st / 2nd time it shows up in the week.
const SPLIT_TYPES = {
  Push: { Beginner: ['Push'], Intermediate: ['Push'], Advanced: ['Push A', 'Push B'] },
  Pull: { Beginner: ['Pull'], Intermediate: ['Pull'], Advanced: ['Pull A', 'Pull B'] },
  Legs: { Beginner: ['Legs'], Intermediate: ['Legs'], Advanced: ['Legs A', 'Legs B'] },
  Upper: { Beginner: ['Upper A', 'Upper B'], Intermediate: ['Upper A', 'Upper B'], Advanced: ['Upper (adv)', 'Upper B'] },
  Lower: { Beginner: ['Lower A', 'Lower B'], Intermediate: ['Lower A', 'Lower B'], Advanced: ['Lower A', 'Lower B'] },
  Full: { Beginner: ['Full body A', 'Full body B', 'Full body C'], Intermediate: ['Full body A', 'Full body B', 'Full body C'], Advanced: ['Full body A', 'Full body B', 'Full body C'] },
};
const LEVEL_IDX = { Beginner: 0, Intermediate: 1, Advanced: 2 };
const ageFactor = (age) => Math.max(0.8, 1 - 0.005 * Math.max(0, (parseFloat(age) || 30) - 35));
const nthOf = (splits, i) => splits.slice(0, i).filter((x) => x === splits[i]).length;
// working weight = body weight x strength ratio of the level x sex factor x age factor, rounded to the machine step
const startKg = (name, profile, level) => {
  const c = CATALOGUE[name];
  const lv = level || profile.level;
  const raw = (parseFloat(profile.weight) || 75) * c[3][LEVEL_IDX[lv]] * (profile.sex === 'Female' ? c[4] : 1) * ageFactor(profile.age);
  return Math.max(c[2], Math.round(raw / c[1]) * c[1]);
};
const repsFor = (name, level) => (CATALOGUE[name][6] === 'compound' ? [10, 8, 6][LEVEL_IDX[level]] : [12, 12, 10][LEVEL_IDX[level]]);
// -> [{ name, reps, base (kg), step }]
function templateFor(split, profile, nth) {
  if (split === 'Rest') return [];
  const types = SPLIT_TYPES[split][profile.level];
  const type = types[nth % types.length];
  const t = DAY_TEMPLATES;
  const names = (t[profile.level.toLowerCase()] || {})[type] || t.intermediate[type] || t.beginner[type] || t.advanced[type] || [];
  return names.map((name) => ({ name, reps: repsFor(name, profile.level), base: startKg(name, profile), step: CATALOGUE[name][1] }));
}
const PLAN_BY_DAYS = {
  2: ['Full', 'Rest', 'Rest', 'Full', 'Rest', 'Rest', 'Rest'],
  3: ['Full', 'Rest', 'Full', 'Rest', 'Full', 'Rest', 'Rest'],
  4: ['Upper', 'Lower', 'Rest', 'Upper', 'Lower', 'Rest', 'Rest'],
  5: ['Push', 'Pull', 'Legs', 'Rest', 'Upper', 'Lower', 'Rest'],
  6: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', 'Rest'],
};
const PLAN_NAME = {
  2: 'Full body', 3: 'Full body', 4: 'Upper / Lower', 5: 'Push / Pull / Legs / Upper / Lower', 6: 'Push / Pull / Legs',
};

// ---------- pure helpers ----------
const fmtInt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pad = (n) => (n < 10 ? '0' + n : String(n));
// live clock: 4:05 under an hour, 1:02:09 after (the old h/m format looked frozen for the first minute)
const hm = (s) => (s < 3600 ? `${Math.floor(s / 60)}:${pad(s % 60)}` : `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`);
const digits = (v) => v.replace(/[^0-9]/g, '');
const roundKg = (x) => Math.round(x * 2) / 2;
const kgText = (k) => String(Math.round(k * 10) / 10);

const benchKg = (profile, level) => startKg(BENCH, profile, level);
const setsFor = (experience) => (EXPERIENCE.indexOf(experience) >= 2 ? 4 : 3);
const titleOf = (split) => SPLIT_TITLE[split] || 'Workout';
const dayCalories = (w, d) => 2100 + (((w * 7 + d) * 61) % 420);

const rowsVolume = (rows, reps) => rows.reduce((a, r) => (r.done ? a + r.kg * reps : a), 0);
const dayVolume = (day) => (day.ex || []).reduce((a, e) => a + rowsVolume(e.rows, e.reps), 0);
const daySets = (day) => (day.ex || []).reduce((a, e) => ({ done: a.done + e.rows.filter((r) => r.done).length, total: a.total + e.rows.length }), { done: 0, total: 0 });
const weekVolume = (week) => week.days.reduce((a, d) => a + dayVolume(d), 0);
const weekFinished = (week) => week.days.filter((d) => d.finished && d.split !== 'Rest').length;
const weekPlanned = (week) => week.days.filter((d) => d.split !== 'Rest').length;
const benchBest = (week) => {
  let best = null;
  week.days.forEach((d) => (d.ex || []).forEach((e) => {
    if (e.name === BENCH) e.rows.forEach((r) => { if (best === null || r.kg > best) best = r.kg; });
  }));
  return best;
};
// bench value per week; weeks with no bench carry the previous value
const benchSeries = (weeks) => {
  let last = null;
  return weeks.map((w) => {
    const b = benchBest(w);
    if (b !== null) last = b;
    return last;
  });
};
const countPRs = (series) => series.reduce((a, v, i) => (i > 0 && v !== null && series[i - 1] !== null && v > Math.max(...series.slice(0, i).filter((x) => x !== null)) ? a + 1 : a), 0);

// The user's own history for one exercise, oldest first, sent to the AI coach.
// One entry per finished day: top weight, the reps of the sets done at that weight, sets that day.
// day = week*7 + weekday, so the server can see the gaps between sessions.
function exHistory(weeks, name, beforeDay) {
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

// Builds a session. Weights follow the rule: every set done last time -> +2.5 kg, otherwise keep.
function makeSession(split, weeks, profile, nth = 0) {
  const n = setsFor(profile.experience);
  return templateFor(split, profile, nth).map(({ name, reps, base, step }) => {
    let prev = null; let prevAll = false; let prevAi = null;
    for (let wi = weeks.length - 1; wi >= 0 && prev === null; wi -= 1) {
      for (let di = 6; di >= 0 && prev === null; di -= 1) {
        const d = weeks[wi].days[di];
        if (d.finished && d.ex) {
          const e = d.ex.find((x) => x.name === name);
          if (e) { prev = Math.max(...e.rows.map((r) => r.kg)); prevAll = e.rows.every((r) => r.done); prevAi = e.ai && e.ai.for === prev ? e.ai : null; }
        }
      }
    }
    const sug = prev === null ? base : (prevAi ? prevAi.suggested_weight : prev + (prevAll ? step : 0));
    return { name, reps, step, sug, prev, rows: Array.from({ length: n }, () => ({ kg: sug, done: false })) };
  });
}

function seedWeeks(profile) {
  const splits = PLAN_BY_DAYS[profile.days];
  const n = setsFor(profile.experience);
  const weeks = [];
  const tpls = splits.map((sp, d) => templateFor(sp, profile, nthOf(splits, d)));
  // how many times each exercise appears in a week (a lift done twice goes up 2.5 kg between sessions)
  const occ = {};
  tpls.forEach((t) => t.forEach(({ name }) => { occ[name] = (occ[name] || 0) + 1; }));
  for (let w = 1; w <= START_WEEK; w += 1) {
    const f = w < START_WEEK ? BENCH_WEEKS[w - 1] / 80 : 1;
    const seen = {};
    const days = splits.map((split, d) => {
      const secs = 3300 + (((w * 7 + d) * 113) % 1800);
      const isPast = w < START_WEEK || d < START_DAY;
      if (!isPast) return { split, ex: null, finished: false, secs: 0 };
      const ex = tpls[d].map(({ name, reps, base, step }) => {
        seen[name] = (seen[name] || 0) + 1;
        const left = occ[name] - seen[name];
        const kg = Math.max(CATALOGUE[name][2], Math.round((base * f) / step) * step - step * left);
        return { name, reps, step, sug: kg, prev: null, rows: Array.from({ length: n }, () => ({ kg, done: true })) };
      });
      return { split, ex, finished: true, secs };
    });
    weeks.push({ n: w, days });
  }
  const cur = weeks[weeks.length - 1];
  const today = cur.days[START_DAY];
  today.ex = today.split === 'Rest' ? [] : makeSession(today.split, weeks, profile, nthOf(splits, START_DAY));
  return weeks;
}

/* ---------- animation helpers ---------- */

function useTween(target, active, duration = 900, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  const was = useRef(false);
  useEffect(() => {
    if (!active) { was.current = false; return undefined; }
    if (!was.current) v.setValue(0);
    was.current = true;
    const a = Animated.timing(v, {
      toValue: target, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [target, active]);
  return v;
}

function CountUp({ value, active, style, prefix = '', suffix = '', format = fmtInt }) {
  const v = useTween(value, active, 1000);
  const [txt, setTxt] = useState(format(0));
  useEffect(() => {
    const id = v.addListener(({ value: n }) => setTxt(format(n)));
    return () => v.removeListener(id);
  }, []);
  return <Text style={style}>{prefix}{txt}{suffix}</Text>;
}

function Reveal({ active, delay = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return undefined;
    v.setValue(0);
    const a = Animated.timing(v, {
      toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: ND,
    });
    a.start();
    return () => a.stop();
  }, [active]);
  return (
    <Animated.View
      style={[style, {
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}

function usePop(trigger, from = 0.94) {
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    pop.setValue(from);
    Animated.spring(pop, { toValue: 1, bounciness: 14, speed: 12, useNativeDriver: ND }).start();
  }, [trigger]);
  return pop;
}

function PressableScale({ onPress, onLongPress, style, wrapStyle, children, to = 0.94, hitSlop, disabled }) {
  const sc = useRef(new Animated.Value(1)).current;
  const pin = () => Animated.spring(sc, { toValue: to, speed: 40, bounciness: 0, useNativeDriver: ND }).start();
  const pout = () => Animated.spring(sc, { toValue: 1, speed: 18, bounciness: 12, useNativeDriver: ND }).start();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} onPressIn={pin} onPressOut={pout} style={wrapStyle} hitSlop={hitSlop} disabled={disabled}>
      <Animated.View style={[style, { transform: [{ scale: sc }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ---------- shared UI ---------- */

function Avatar({ letter, size = 38, ring = false }) {
  const inner = (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="av" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={C.lime} />
            <Stop offset="1" stopColor={C.cyan} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#av)" />
      </Svg>
      <Text style={{ color: '#0b1a14', fontWeight: '800', fontSize: size * 0.4 }}>{letter}</Text>
    </View>
  );
  if (!ring) return inner;
  return (
    <View style={{ padding: 4, borderRadius: (size + 16) / 2, borderWidth: 2, borderColor: 'rgba(163,230,53,0.55)' }}>
      {inner}
    </View>
  );
}

function Header({ kicker, title, letter, onAvatar, onTitle, active }) {
  const left = (
    <View>
      <Text style={s.kicker}>{kicker}{onTitle ? '  ▾' : ''}</Text>
      <Text style={s.title}>{title}{onTitle ? ' ▾' : ''}</Text>
    </View>
  );
  return (
    <Reveal active={active} style={s.head}>
      {onTitle ? <PressableScale onPress={onTitle} to={0.97}>{left}</PressableScale> : left}
      {!!onAvatar && (
        <PressableScale onPress={onAvatar} hitSlop={10}>
          <Avatar letter={letter} />
        </PressableScale>
      )}
    </Reveal>
  );
}

function CheckBox({ on, onPress, size = 44 }) {
  const col = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(col, { toValue: on ? 1 : 0, duration: 220, useNativeDriver: false }).start();
  }, [on]);
  return (
    <PressableScale onPress={onPress} to={0.86}>
      <Animated.View
        style={{
          width: size, height: size, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
          backgroundColor: col.interpolate({ inputRange: [0, 1], outputRange: [C.bg, C.lime] }),
          borderColor: col.interpolate({ inputRange: [0, 1], outputRange: ['#2a3550', C.lime] }),
        }}
      >
        <Text style={s.checkTxt}>{on ? '✓' : ''}</Text>
      </Animated.View>
    </PressableScale>
  );
}

function Segmented({ options, value, onChange }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.indexOf(value));
  const x = useRef(new Animated.Value(0)).current;
  const segW = w / options.length;
  useEffect(() => {
    Animated.spring(x, { toValue: idx * segW, bounciness: 8, speed: 14, useNativeDriver: ND }).start();
  }, [idx, segW]);
  return (
    <View style={s.seg} onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}>
      {w > 0 && <Animated.View style={[s.segPill, { width: segW, transform: [{ translateX: x }] }]} />}
      {options.map((o) => (
        <Pressable key={o} style={s.segBtn} onPress={() => onChange(o)}>
          <Text style={[s.segTxt, o === value && { color: '#0b1204' }]} numberOfLines={1}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Pill({ label, on, onPress, flex = true }) {
  const col = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(col, { toValue: on ? 1 : 0, duration: 220, useNativeDriver: false }).start();
  }, [on]);
  return (
    <PressableScale onPress={onPress} wrapStyle={flex ? { flex: 1 } : undefined} to={0.93}>
      <Animated.View
        style={[s.pill, {
          backgroundColor: col.interpolate({ inputRange: [0, 1], outputRange: [C.bg, C.lime] }),
          borderColor: col.interpolate({ inputRange: [0, 1], outputRange: [C.line, C.lime] }),
        }]}
      >
        <Text style={[s.pillTxt, on && { color: '#0b1204' }]} numberOfLines={1}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}

function AiBanner({ label, title, sub }) {
  const pop = usePop(label + title + sub);
  return (
    <Animated.View style={[s.ai, { transform: [{ scale: pop }] }]}>
      <Text style={s.aiLab}>{label}</Text>
      <Text style={s.aiTitle}>{title}</Text>
      {!!sub && <Text style={s.aiSub}>{sub}</Text>}
    </Animated.View>
  );
}

function Sheet({ visible, onClose, children }) {
  const { height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(t, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 200, useNativeDriver: ND }).start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible]);
  if (!mounted) return null;
  return (
    <View style={s.sheetRoot}>
      <Animated.View style={[s.backdrop, { opacity: t }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View style={[s.sheet, { transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }]}>
        <View style={s.grab} />
        {children}
      </Animated.View>
    </View>
  );
}

function Toast({ toast }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    t.setValue(0);
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 220, useNativeDriver: ND }),
      Animated.delay(2000),
      Animated.timing(t, { toValue: 0, duration: 260, useNativeDriver: ND }),
    ]).start();
  }, [toast && toast.key]);
  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[s.toast, { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }]}
    >
      <Text style={s.toastTxt}>{toast.msg}</Text>
    </Animated.View>
  );
}

/* ---------- 0 · Workout ---------- */

function StatChip({ label, children, onPress, hot }) {
  const inner = (
    <View style={[s.chip, hot && { borderColor: C.lime }]}>
      <Text style={s.chipK}>{label}</Text>
      {children}
    </View>
  );
  return onPress
    ? <PressableScale onPress={onPress} wrapStyle={{ flex: 1 }} to={0.96}>{inner}</PressableScale>
    : <View style={{ flex: 1 }}>{inner}</View>;
}

function SetRow({ index, row, reps, step = STEP, onChange, onReps }) {
  const v = useRef(new Animated.Value(row.done ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: row.done ? 1 : 0, duration: 240, useNativeDriver: false }).start();
  }, [row.done]);
  const bump = (d) => onChange({ ...row, kg: Math.max(0, Math.round((row.kg + d) * 10) / 10) });
  return (
    <Animated.View
      style={[s.setRow, {
        borderColor: v.interpolate({ inputRange: [0, 1], outputRange: ['#141c2c', 'rgba(163,230,53,0.75)'] }),
        backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [C.row, 'rgba(163,230,53,0.09)'] }),
      }]}
    >
      <Text style={s.setIdx}>{index + 1}</Text>
      <View style={s.stepper}>
        <PressableScale onPress={() => bump(-step)} to={0.82} style={s.stepMinus}>
          <Text style={s.stepMinusTxt}>−</Text>
        </PressableScale>
        <View style={s.kgBox}>
          <Text style={s.kgNum}>{kgText(row.kg)}</Text>
          <Text style={s.kgUnit}> kg</Text>
        </View>
        <PressableScale onPress={() => bump(step)} to={0.82} style={s.stepPlus}>
          <Text style={s.stepPlusTxt}>+</Text>
        </PressableScale>
      </View>
      <PressableScale onPress={() => onReps(1)} onLongPress={() => onReps(-1)} wrapStyle={{ width: 64 }} to={0.9}>
        <View style={s.repsBox}>
          <Text style={s.repsNum}>{reps}</Text>
          <Text style={s.repsUnit}> reps</Text>
        </View>
      </PressableScale>
      <CheckBox on={row.done} onPress={() => onChange({ ...row, done: !row.done })} size={40} />
    </Animated.View>
  );
}

function ExerciseOpen({ ex, index, onChange }) {
  const doneN = ex.rows.filter((r) => r.done).length;
  const all = doneN === ex.rows.length;
  const setRow = (i, nr) => onChange({ ...ex, rows: ex.rows.map((r, k) => (k === i ? nr : r)) });
  const reps = (d) => onChange({ ...ex, reps: Math.min(20, Math.max(1, ex.reps + d)) });
  return (
    <View style={s.card}>
      <View style={s.exHead}>
        <Text style={[s.exName, { flex: 1 }]} numberOfLines={1}>{index + 1}. {ex.name}</Text>
        <Text style={[s.exCount, doneN > 0 && { color: C.lime }]}>{all ? `${doneN}/${ex.rows.length} DONE` : `${doneN}/${ex.rows.length} SETS`}</Text>
      </View>
      <View style={s.colRow}>
        <Text style={[s.colH, { width: 26, textAlign: 'left' }]}>SET</Text>
        <Text style={[s.colH, { flex: 1 }]}>WEIGHT</Text>
        <Text style={[s.colH, { width: 64 }]}>REPS</Text>
        <Text style={[s.colH, { width: 40 }]}>DONE</Text>
      </View>
      {ex.rows.map((r, i) => (
        <SetRow key={i} index={i} row={r} reps={ex.reps} step={ex.step} onChange={(nr) => setRow(i, nr)} onReps={reps} />
      ))}
      <View style={s.setBtns}>
        <PressableScale
          wrapStyle={{ flex: 1 }} style={[s.setBtn, ex.rows.length <= 1 && { opacity: 0.35 }]} to={0.95}
          onPress={() => ex.rows.length > 1 && onChange({ ...ex, rows: ex.rows.slice(0, -1) })}
        >
          <Text style={s.setBtnTxt}>−  Remove set</Text>
        </PressableScale>
        <PressableScale
          wrapStyle={{ flex: 1 }} style={[s.setBtn, s.setBtnAdd]} to={0.95}
          onPress={() => onChange({ ...ex, rows: ex.rows.concat({ kg: ex.rows[ex.rows.length - 1].kg, done: false }) })}
        >
          <Text style={[s.setBtnTxt, { color: '#0b1204' }]}>+  Add set</Text>
        </PressableScale>
      </View>
      <Text style={s.hint}>Tap the reps to raise them, hold to lower them.</Text>
    </View>
  );
}

function ExerciseClosed({ ex, index, onPress }) {
  const doneN = ex.rows.filter((r) => r.done).length;
  return (
    <PressableScale onPress={onPress} to={0.98} style={s.exClosed}>
      <View style={s.exNum}><Text style={s.exNumTxt}>{index + 1}</Text></View>
      <Text style={s.exClosedName} numberOfLines={1}>{ex.name}</Text>
      <Text style={s.exClosedMeta}>{ex.rows.length} × {ex.reps} · {kgText(ex.rows[0].kg)} kg</Text>
      <Text style={[s.exClosedCount, doneN > 0 && { color: C.lime }]}>{doneN}/{ex.rows.length}</Text>
    </PressableScale>
  );
}

function Workout({
  active, day, dayName, weekNo, profile, seconds, running, toggleTimer, setEx,
  onTitle, onFinish, onNext, letter, onAvatar, streak, onAi, weeks, todayIdx, onResetTimer,
}) {
  const [open, setOpen] = useState(0);
  useEffect(() => { setOpen(0); }, [day.split]);
  const ex = day.ex || [];
  const rest = day.split === 'Rest';
  const sets = daySets(day);
  const vol = dayVolume(day);
  const curIdx = Math.min(open, Math.max(0, ex.length - 1));
  const cur = ex[curIdx];
  const tried = useRef(new Set());
  const curAll = !!cur && !rest && !day.finished && cur.rows.length > 0 && cur.rows.every((r) => r.done);
  const curKg = cur ? Math.max(...cur.rows.map((r) => r.kg)) : 0;
  useEffect(() => {
    if (!curAll || (cur.ai && cur.ai.for === curKg)) return;
    const key = `${day.split}-${cur.name}-${curKg}-${weekNo}`;
    if (tried.current.has(key)) return;
    tried.current.add(key);
    const today = (weekNo - 1) * 7 + (todayIdx || 0);
    api.recommend({
      exercise: cur.name, weight_kg: curKg,
      reps: cur.rows.filter((r) => r.done && r.kg === curKg).map(() => cur.reps),
      sets_planned: cur.rows.length, rep_min: Math.max(1, cur.reps - 2), rep_max: cur.reps,
      day: today, history: exHistory(weeks || [], cur.name, today),
      profile: { sex: profile.sex, age: parseFloat(profile.age) || 25, body_kg: parseFloat(profile.weight) || 75, level: profile.level, goal: profile.goal },
    }).then((r) => {
      if (r.ok && r.data && r.data.suggested_weight !== undefined) {
        onAi(curIdx, { for: curKg, action: r.data.action, suggested_weight: r.data.suggested_weight, source: r.data.source, reason: r.data.llm || r.data.reason });
      }
    });
  }, [curAll, curKg, cur && cur.name]);

  let banner;
  if (rest) {
    banner = { label: 'REST DAY', title: 'Recovery is part of the plan', sub: 'Sleep, protein and a walk. Your streak is safe today.' };
  } else if (day.finished) {
    banner = { label: 'WORKOUT SAVED', title: `Streak: ${streak} days`, sub: `${fmtInt(vol)} kg lifted. Tap Next day when you are ready.` };
  } else if (cur) {
    const maxW = Math.max(...cur.rows.map((r) => r.kg));
    const doneN = cur.rows.filter((r) => r.done).length;
    const allDone = doneN === cur.rows.length;
    if (allDone && cur.ai && cur.ai.for === maxW) {
      const a = cur.ai;
      banner = {
        label: `AI MODEL · ${String(a.source || '').toUpperCase()}`,
        title: a.action === 'increase' ? `Next time: ${kgText(a.suggested_weight)} kg` : a.action === 'decrease' ? `Next time: drop to ${kgText(a.suggested_weight)} kg` : `Next time: keep ${kgText(maxW)} kg`,
        sub: a.reason,
      };
    } else if (allDone) {
      banner = { label: 'ALL SETS CHECKED', title: `Next time: add ${cur.step || STEP} kg`, sub: 'All sets done. An unchecked set would mean: keep the weight.' };
    } else if (maxW > cur.sug) {
      banner = { label: 'KEEP GOING', title: `${kgText(maxW)} kg is above plan`, sub: 'Heavier than suggested. Keep your form, keep going.' };
    } else if (maxW < cur.sug) {
      banner = {
        label: 'LIGHTER THAN PLAN', title: `${kgText(maxW)} kg is below plan`,
        sub: `The plan says ${kgText(cur.sug)} kg. Fine for a deload or a tough day. Add weight once every set feels easy.`,
      };
    } else if (doneN > 0) {
      banner = {
        label: 'ON PLAN', title: `Keep ${kgText(maxW)} kg`,
        sub: `${doneN} of ${cur.rows.length} sets done. Hit ${cur.reps} reps on every set to earn +${cur.step || STEP} kg next time.`,
      };
    } else {
      banner = {
        label: 'AI SUGGESTS', title: `Start at ${kgText(cur.sug)} kg × ${cur.reps}`,
        sub: cur.name === BENCH
          ? `Beginner: ${benchKg(profile, 'Beginner')} kg. Your level: ${benchKg(profile)} kg.`
          : `${cur.name}. ${cur.prev === null ? 'First time on your plan.' : `Last time: ${kgText(cur.prev)} kg.`}`,
      };
    }
  }

  return (
    <>
      <Header kicker={`${dayName} · Week ${weekNo}`} title={titleOf(day.split)} letter={letter} onAvatar={onAvatar} onTitle={onTitle} active={active} />
      {!!banner && <Reveal active={active} delay={80} style={{ marginBottom: 12 }}><AiBanner {...banner} /></Reveal>}

      {!rest && (
        <Reveal active={active} delay={120} style={s.chipRow}>
          <StatChip label="VOLUME"><Text style={s.chipV}>{fmtInt(vol)}<Text style={s.chipU}> kg</Text></Text></StatChip>
          <StatChip label="SETS"><Text style={s.chipV}>{sets.done}<Text style={s.chipU}>/{sets.total}</Text></Text></StatChip>
          <StatChip label="TIME" onPress={toggleTimer} hot={running}>
            <Text style={s.chipV}>{hm(seconds)}</Text>
            <Text style={[s.chipS, running && { color: C.lime }]}>{running ? '❚❚ tap to pause' : '▶ tap to start'}</Text>
          </StatChip>
        </Reveal>
      )}
      {!rest && seconds > 0 && !running && (
        <PressableScale onPress={onResetTimer} style={[s.btnGhost, { marginBottom: 12, paddingVertical: 8 }]}>
          <Text style={s.btnGhostTxt}>Reset timer</Text>
        </PressableScale>
      )}

      {rest && (
        <Reveal active={active} delay={140} style={s.card}>
          <Text style={s.exName}>Nothing to log today</Text>
          <Text style={[s.hint, { textAlign: 'left', marginTop: 6 }]}>Want to train anyway? Pick a workout for today and it will appear here.</Text>
          <PressableScale onPress={onTitle} style={[s.btnGhost, { marginTop: 12 }]}>
            <Text style={s.btnGhostTxt}>Choose a workout</Text>
          </PressableScale>
        </Reveal>
      )}

      {!rest && ex.map((e, i) => (
        <Reveal key={e.name + i} active={active} delay={160 + i * 60}>
          {open === i
            ? <ExerciseOpen ex={e} index={i} onChange={(ne) => setEx(i, ne)} />
            : <ExerciseClosed ex={e} index={i} onPress={() => setOpen(i)} />}
        </Reveal>
      ))}

      <Reveal active={active} delay={240} style={{ marginTop: 6 }}>
        <View style={s.btnRow}>
          {!rest && (
            <PressableScale
              onPress={onFinish} wrapStyle={{ flex: 1.5 }} to={0.96}
              style={[s.btnPrimary, day.finished && s.btnSaved]}
            >
              <Text style={[s.btnPrimaryTxt, day.finished && { color: C.lime }]}>{day.finished ? 'Saved ✓' : 'Finish workout'}</Text>
            </PressableScale>
          )}
          <PressableScale onPress={onNext} wrapStyle={{ flex: 1 }} to={0.96} style={s.btnGhost}>
            <Text style={s.btnGhostTxt}>Next day ›</Text>
          </PressableScale>
        </View>
        <Text style={s.hint}>Demo: "Next day" moves the calendar forward. Skip a training day and the streak resets.</Text>
      </Reveal>
    </>
  );
}

/* ---------- 1 · Progress ---------- */

function LineChart({ active, labels, values, sel, onSelect }) {
  const [w, setW] = useState(0);
  const H = 200, pl = 22, pr = 22, pt = 18, pb = 34;
  const p = useTween(1, active, 1500);
  const n = values.length;
  const lo = Math.min(...values) - 2.5;
  const hi = Math.max(...values) + 2.5;
  const pts = values.map((v, i) => ({
    x: n === 1 ? w / 2 : pl + i * ((w - pl - pr) / (n - 1)),
    y: pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb),
  }));
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ');
  const base = H - pb;
  const area = w > 0 ? `${line} L${pts[n - 1].x.toFixed(1)} ${base} L${pts[0].x.toFixed(1)} ${base} Z` : '';
  const step = n > 1 ? 0.7 / n : 0.2;
  return (
    <View style={s.chart} onLayout={(e) => setW(e.nativeEvent.layout.width - 24)}>
      {w > 0 && (
        <View style={{ width: w, height: H }}>
          <Svg width={w} height={H}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.lime} stopOpacity="0.30" />
                <Stop offset="1" stopColor={C.lime} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {[0, 1, 2, 3].map((g) => (
              <Line key={g} x1={pl} x2={w - pr} y1={pt + g * ((base - pt) / 3)} y2={pt + g * ((base - pt) / 3)} stroke={C.line} strokeWidth="1" />
            ))}
            <AnimatedPath d={area} fill="url(#area)" fillOpacity={p.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' })} />
            <AnimatedPath
              d={line} fill="none" stroke={C.lime} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray={[len + 2, len + 2]}
              strokeDashoffset={p.interpolate({ inputRange: [0, 1], outputRange: [len + 2, 0] })}
            />
            {pts.map((q, i) => {
              const isSel = i === sel;
              const R = isSel ? 9 : 6;
              const a = 0.1 + i * step;
              return (
                <React.Fragment key={i}>
                  {isSel && <Circle cx={q.x} cy={q.y} r={15} fill="none" stroke="rgba(163,230,53,0.35)" strokeWidth={2} />}
                  <AnimatedCircle
                    cx={q.x} cy={q.y}
                    r={p.interpolate({ inputRange: [a, a + 0.12], outputRange: [0, R], extrapolate: 'clamp' })}
                    fill={isSel ? C.lime : C.card} stroke={C.lime} strokeWidth={isSel ? 0 : 3.5}
                  />
                </React.Fragment>
              );
            })}
          </Svg>
          {pts.map((q, i) => (
            <Pressable
              key={i} onPress={() => onSelect(i)} hitSlop={6}
              style={{ position: 'absolute', left: q.x - 24, top: 0, width: 48, height: H }}
            >
              <Text style={{ position: 'absolute', left: 6, width: 36, textAlign: 'center', top: H - 24, color: i === sel ? C.lime : C.muted, fontSize: 12, fontWeight: i === sel ? '800' : '400' }}>
                {labels[i]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function VolBar({ pct, label, top, sel, active, delay, onPress }) {
  const v = useTween(pct, active, 900, delay);
  return (
    <Pressable onPress={onPress} style={s.vbCol}>
      <Text style={[s.vbTop, sel && { color: C.lime }]}>{top}</Text>
      <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end' }}>
        <Animated.View
          style={{
            borderRadius: 7, backgroundColor: sel ? C.lime : 'rgba(163,230,53,0.28)',
            height: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
          }}
        />
      </View>
      <Text style={[s.vbLbl, sel && { color: C.lime, fontWeight: '800' }]}>{label}</Text>
    </Pressable>
  );
}

function dayStatus(week, idx, isCurrent, todayIdx) {
  const d = week.days[idx];
  if (d.split === 'Rest') return 'Rest day';
  if (d.finished) return 'Done';
  if (isCurrent && idx === todayIdx) return 'Today';
  if (isCurrent && idx > todayIdx) return 'Planned';
  return 'Missed';
}

function WeekDays({ active, week, isCurrent, todayIdx, sel, onSelect }) {
  const p = useTween(1, active, 1100, 250);
  return (
    <View style={s.daysRow}>
      {DAY_SHORT.map((d, i) => {
        const st = dayStatus(week, i, isCurrent, todayIdx);
        const a = i * 0.09;
        const sc = p.interpolate({ inputRange: [a, a + 0.3], outputRange: [0, 1], extrapolate: 'clamp' });
        const isSel = sel === i;
        return (
          <Pressable key={i} onPress={() => onSelect(i)} style={{ alignItems: 'center' }} hitSlop={4}>
            <View style={[s.dayCircle, isSel && { borderColor: C.lime, borderWidth: 2 }, st === 'Today' && { borderColor: C.lime }]}>
              {st === 'Done' && (
                <Animated.View style={[s.dayDone, { opacity: sc, transform: [{ scale: sc }] }]}>
                  <Text style={s.dayCheck}>✓</Text>
                </Animated.View>
              )}
              {st === 'Missed' && <Text style={[s.dayCheck, { color: C.red }]}>×</Text>}
              {st === 'Rest day' && <Text style={[s.dayCheck, { color: C.dim }]}>–</Text>}
              {st === 'Today' && <View style={s.todayDot} />}
            </View>
            <Text style={[s.dayLbl, isSel && { color: C.lime, fontWeight: '800' }]}>{d}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function DayDetail({ week, idx, isCurrent, todayIdx }) {
  const d = week.days[idx];
  const st = dayStatus(week, idx, isCurrent, todayIdx);
  const live = isCurrent && idx === todayIdx;
  const sets = daySets(d);
  const stColor = st === 'Done' ? C.lime : st === 'Missed' ? C.red : st === 'Today' ? C.lime : C.muted;
  const kcal = dayCalories(week.n, idx);
  const pop = usePop(`${week.n}-${idx}-${st}`, 0.97);
  return (
    <Animated.View style={[s.card, { marginBottom: 0, transform: [{ scale: pop }] }]}>
      <View style={s.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={s.exName}>{DAY_NAMES[idx]} · {titleOf(d.split)}</Text>
          <Text style={s.dayWeek}>Week {week.n}</Text>
        </View>
        <Text style={[s.statusTag, { color: stColor, borderColor: stColor }]}>{st.toUpperCase()}</Text>
      </View>
      {d.split === 'Rest' && <Text style={s.hint}>Rest day. Recovery is part of the plan.</Text>}
      {d.split !== 'Rest' && !d.ex && <Text style={[s.hint, { textAlign: 'left' }]}>Planned: {SPLIT_DESC[d.split]}. Exercises appear when the day starts.</Text>}
      {d.split !== 'Rest' && st === 'Missed' && !d.ex && null}
      {(d.ex || []).map((e, i) => {
        const kgs = e.rows.map((r) => kgText(r.kg));
        const same = kgs.every((k) => k === kgs[0]);
        const doneN = e.rows.filter((r) => r.done).length;
        return (
          <View key={i} style={[s.dRow, i === 0 && { borderTopWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={s.dName}>{e.name}</Text>
              <Text style={s.dSub}>{same ? `${e.rows.length} × ${e.reps} @ ${kgs[0]} kg` : `${kgs.join(' / ')} kg × ${e.reps}`}</Text>
            </View>
            <Text style={[s.dCount, doneN === e.rows.length && { color: C.lime }]}>{doneN}/{e.rows.length}</Text>
          </View>
        );
      })}
      {d.split !== 'Rest' && (
        <View style={s.dTotals}>
          <View style={s.dTot}><Text style={s.dTotV}>{fmtInt(dayVolume(d))}</Text><Text style={s.dTotK}>KG VOLUME</Text></View>
          <View style={s.dTot}><Text style={s.dTotV}>{sets.done}/{sets.total}</Text><Text style={s.dTotK}>SETS</Text></View>
          <View style={s.dTot}><Text style={s.dTotV}>{hm(d.secs)}</Text><Text style={s.dTotK}>TIME</Text></View>
          <View style={s.dTot}><Text style={s.dTotV}>{fmtInt(kcal)}</Text><Text style={s.dTotK}>KCAL</Text></View>
        </View>
      )}
    </Animated.View>
  );
}

function Progress({ active, weeks, todayIdx, streak, letter, onAvatar }) {
  const curI = weeks.length - 1;
  const [selW, setSelW] = useState(curI);
  const [selD, setSelD] = useState(todayIdx);
  useEffect(() => { setSelW(weeks.length - 1); setSelD(todayIdx); }, [weeks.length, todayIdx]);

  const startI = Math.max(0, weeks.length - 8);
  const shown = weeks.slice(startI);
  const series = benchSeries(weeks);
  const shownSeries = series.slice(startI).map((v) => (v === null ? 0 : v));
  const vols = shown.map(weekVolume);
  const maxVol = Math.max(1, ...vols);
  const week = weeks[selW];
  const first = series.find((v) => v !== null);
  const last = series[series.length - 1];
  const gain = first !== undefined && last !== null ? last - first : 0;
  const prs = countPRs(series);
  const prevB = selW > 0 ? series[selW - 1] : null;
  const thisB = series[selW];
  const delta = prevB !== null && thisB !== null ? thisB - prevB : null;

  const pickWeek = (i) => { const wi = startI + i; setSelW(wi); setSelD(wi === curI ? todayIdx : 0); };

  return (
    <>
      <Header kicker={`${DAY_NAMES[todayIdx]} · Week ${weeks[curI].n}`} title="Progress" letter={letter} onAvatar={onAvatar} active={active} />
      <Reveal active={active} delay={80} style={s.big}>
        <Text style={s.bigLab}>BENCH PRESS · {weeks.length} WEEKS</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
          <CountUp value={gain} active={active} prefix={gain >= 0 ? '+' : ''} suffix=" kg" format={(n) => kgText(n)} style={s.bigNum} />
          <Text style={[s.bigSmall, { marginLeft: 10 }]}>{first !== undefined ? kgText(first) : '–'} → {last !== null ? kgText(last) : '–'} kg</Text>
        </View>
      </Reveal>

      <Reveal active={active} delay={150}>
        <Text style={s.tapHint}>Tap a week to see everything you did. Weeks 1-5 are sample history until you log your own.</Text>
        <LineChart
          active={active} labels={shown.map((w) => `W${w.n}`)} values={shownSeries}
          sel={selW - startI} onSelect={pickWeek}
        />
      </Reveal>

      <Reveal active={active} delay={220} style={s.card}>
        <View style={s.cardTop}>
          <Text style={s.exName}>Weekly volume</Text>
          <Text style={s.limeSmall}>KG LIFTED</Text>
        </View>
        <View style={s.vbRow}>
          {shown.map((w, i) => (
            <VolBar
              key={w.n} pct={(vols[i] / maxVol) * 100} label={`W${w.n}`} top={vols[i] ? `${(vols[i] / 1000).toFixed(1)}k` : '0'}
              sel={startI + i === selW} active={active} delay={i * 90} onPress={() => pickWeek(i)}
            />
          ))}
        </View>
      </Reveal>

      <Reveal active={active} delay={290} style={s.card}>
        <View style={s.cardTop}>
          <Text style={s.exName}>Week {week.n}</Text>
          <Text style={s.limeSmall}>{weekFinished(week)} OF {weekPlanned(week)} DONE</Text>
        </View>
        <View style={s.sumRow}>
          <View style={s.sumBox}><Text style={s.sumV}>{fmtInt(weekVolume(week))}</Text><Text style={s.sumK}>KG VOLUME</Text></View>
          <View style={s.sumBox}><Text style={s.sumV}>{thisB === null ? '–' : kgText(thisB)}</Text><Text style={s.sumK}>BENCH BEST</Text></View>
          <View style={s.sumBox}>
            <Text style={[s.sumV, delta !== null && delta > 0 && { color: C.lime }, delta !== null && delta < 0 && { color: C.red }]}>
              {delta === null ? '–' : `${delta > 0 ? '+' : ''}${kgText(delta)}`}
            </Text>
            <Text style={s.sumK}>VS LAST WEEK</Text>
          </View>
        </View>
        <Text style={s.tapHint}>Tap a day to see what happened</Text>
        <WeekDays active={active} week={week} isCurrent={selW === curI} todayIdx={todayIdx} sel={selD} onSelect={setSelD} />
      </Reveal>

      <Reveal active={active} delay={350} style={{ marginBottom: 14 }}>
        <DayDetail week={week} idx={selD} isCurrent={selW === curI} todayIdx={todayIdx} />
      </Reveal>

      <Reveal active={active} delay={410} style={s.two}>
        <View style={s.mini}>
          <Text style={s.miniK}>PRS</Text>
          <CountUp value={prs} active={active} style={s.miniV} />
        </View>
        <View style={s.mini}>
          <Text style={s.miniK}>STREAK</Text>
          <CountUp value={streak} active={active} suffix=" days" style={s.miniV} />
        </View>
      </Reveal>
    </>
  );
}

/* ---------- 2 · Nutrition ---------- */

function Ring({ active, value, goal, size = 168, stroke = 15 }) {
  const p = useTween(1, active, 1300);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const frac = Math.min(1, value / goal);
  const c = size / 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={c} cy={c} r={r} stroke="#0b111d" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={c} cy={c} r={r} stroke={C.lime} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={[circ, circ]}
          strokeDashoffset={p.interpolate({ inputRange: [0, 1], outputRange: [circ, circ * (1 - frac)] })}
        />
      </Svg>
      <CountUp value={value} active={active} style={s.ringNum} />
      <Text style={s.ringSub}>of {fmtInt(goal)} kcal</Text>
    </View>
  );
}

function MacroBar({ label, value, goal, color, active, delay = 0 }) {
  const v = useTween((value / goal) * 100, active, 1000, delay);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={s.macTop}>
        <Text style={s.macName}>{label}</Text>
        <Text style={s.macVal}>{value} / {goal} g</Text>
      </View>
      <View style={s.macTrack}>
        <Animated.View
          style={{
            height: '100%', borderRadius: 6, backgroundColor: color,
            width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
          }}
        />
      </View>
    </View>
  );
}

function nutritionTip(t, g, any) {
  if (!any) return { label: 'AI SUGGESTS', text: 'Nothing logged today. Tap + Add on a meal.' };
  const over = t.kcal - g.kcal;
  if (over > 0) return { label: 'WATCH OUT', text: `Calories are ${over} above your target. Make the next meal lighter, for example a salad with a lean protein.` };
  const gap = g.protein - t.protein;
  if (gap > 15) return { label: 'AI SUGGESTS', text: `Add about ${gap} g of protein at your next meal to reach your goal.` };
  return { label: 'ON TRACK', text: 'You are within your targets so far. Keep the next meal balanced.' };
}

function Nutrition({ active, dayName, letter, onAvatar, meals, goal, onOpen, onRemove }) {
  const tip = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return undefined;
    tip.setValue(0);
    const a = Animated.timing(tip, { toValue: 1, duration: 600, delay: 900, useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [active]);
  const sum = (k) => meals.reduce((a, m) => a + m[k], 0);
  const NUT = { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  const t = nutritionTip(NUT, goal, meals.length > 0);
  return (
    <>
      <Header kicker={`Today · ${dayName}`} title="Nutrition" letter={letter} onAvatar={onAvatar} active={active} />
      <Reveal active={active} delay={80} style={[s.card, { flexDirection: 'row', alignItems: 'center' }]}>
        <Ring active={active} value={NUT.kcal} goal={goal.kcal} />
        <View style={{ flex: 1, marginLeft: 18, minWidth: 0 }}>
          <MacroBar label="Protein" value={NUT.protein} goal={goal.protein} color={C.lime} active={active} />
          <MacroBar label="Carbs" value={NUT.carbs} goal={goal.carbs} color={C.cyan} active={active} delay={120} />
          <MacroBar label="Fat" value={NUT.fat} goal={goal.fat} color={C.orange} active={active} delay={240} />
        </View>
      </Reveal>

      <Reveal active={active} delay={180} style={s.card}>
        <Text style={s.cardLab}>TODAY'S MEALS</Text>
        {MEAL_TYPES.map((type, ti) => {
          const items = meals.filter((m) => m.type === type);
          return (
            <View key={type} style={[{ paddingVertical: 8 }, ti < MEAL_TYPES.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.line }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[s.dot, { backgroundColor: MEAL_COLOR[type] }]} />
                <Text style={[s.mealName, { flex: 1 }]}>{type}</Text>
                <Text style={s.mealDesc}>{items.reduce((a, m) => a + m.kcal, 0)} kcal</Text>
                <PressableScale onPress={() => onOpen(type)} style={[s.stepPlus, { marginLeft: 10, width: 34, height: 34 }]}><Text style={s.stepPlusTxt}>+</Text></PressableScale>
              </View>
              {items.map((m) => (
                <Pressable key={m.id} onLongPress={() => onRemove(m.id)} style={{ flexDirection: 'row', paddingLeft: 20, paddingTop: 6 }}>
                  <Text style={[s.mealDesc, { flex: 1 }]} numberOfLines={1}>{m.name} · {m.grams} g</Text>
                  <Text style={s.mealDesc}>{m.kcal}</Text>
                  <Pressable onPress={() => onRemove(m.id)} hitSlop={10}><Text style={[s.mealDesc, { marginLeft: 12, color: C.red }]}>✕</Text></Pressable>
                </Pressable>
              ))}
            </View>
          );
        })}
      </Reveal>

      <Reveal active={active} delay={260} style={s.tip}>
        <Text style={s.tipLab}>{t.label}</Text>
        <Animated.Text style={[s.tipTxt, { opacity: tip, transform: [{ translateY: tip.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
          {t.text}
        </Animated.Text>
      </Reveal>
      <Text style={s.demo}>targets from your profile · food values approximate</Text>
    </>
  );
}

function FoodSheet({ slot, onClose, onPick }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const k = (f) => f[6] / 100;
  const hits = FOODS.filter((f) => (cat === 'all' || f[1] === cat) && f[0].toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);
  const pick = (f) => {
    onPick(slot, { name: f[0], grams: Math.round(f[6]), kcal: Math.round(f[2] * k(f)), protein: Math.round(f[3] * k(f)), carbs: Math.round(f[4] * k(f)), fat: Math.round(f[5] * k(f)) });
    setQ('');
  };
  return (
    <Sheet visible={!!slot} onClose={onClose}>
      <Text style={s.sheetTitle}>Add to {slot}</Text>
      <TextInput style={s.onbInput} value={q} onChangeText={setQ} placeholder={`Search ${FOODS.length} foods: beans, chicken, banana...`} placeholderTextColor="#3a4560" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10, flexGrow: 0 }}>
        {['all', ...FOOD_CATEGORIES].map((c) => (
          <View key={c} style={{ marginRight: 8 }}><Pill label={c.replace('_', ' ')} on={cat === c} onPress={() => setCat(c)} flex={false} /></View>
        ))}
      </ScrollView>
      <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {hits.map((f) => (
          <Pressable key={f[0]} onPress={() => pick(f)} style={[s.meal, { paddingVertical: 10 }]}>
            <View style={{ flex: 1 }}>
              <Text style={s.mealName} numberOfLines={1}>{f[0]}</Text>
              <Text style={s.mealDesc}>{Math.round(f[6])} g · P {Math.round(f[3] * k(f))} · C {Math.round(f[4] * k(f))} · F {Math.round(f[5] * k(f))}</Text>
            </View>
            <Text style={s.mealK}>{Math.round(f[2] * k(f))}<Text style={s.mealUnit}> kcal</Text></Text>
          </Pressable>
        ))}
        {hits.length === 0 && <Text style={s.hint}>No food found.</Text>}
      </ScrollView>
    </Sheet>
  );
}

function AuthScreen({ onAuth, onGuest, serverUp }) {
  const [mode, setMode] = useState('Log in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const signup = mode === 'Sign up';
  const submit = async () => {
    setErr('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr('Enter a valid email.'); return; }
    if (pw.length < 6) { setErr('Password needs at least 6 characters.'); return; }
    if (signup && !name.trim()) { setErr('What should we call you?'); return; }
    setBusy(true);
    const r = await onAuth(signup ? 'signup' : 'login', { email, password: pw, name: name.trim() });
    setBusy(false);
    if (r && r.error) setErr(r.error);
  };
  return (
    <View style={s.onb}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: TOP + 30, paddingHorizontal: 22, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        <View style={s.logoSm}><Text style={s.logoSmTxt}>AI</Text></View>
        <Text style={s.onbTitle}>{signup ? 'Create your\naccount' : 'Welcome\nback'}</Text>
        <Text style={s.onbSub}>{signup ? 'Your plan and progress are saved to your account.' : 'Log in to load your saved workouts and meals.'}</Text>
        <Segmented options={['Log in', 'Sign up']} value={mode} onChange={(m) => { setMode(m); setErr(''); }} />
        {signup && <TextInput style={[s.onbInput, { marginTop: 14 }]} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#3a4560" maxLength={24} autoCapitalize="words" />}
        <TextInput style={[s.onbInput, { marginTop: 14 }]} value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor="#3a4560" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
        <View style={{ marginTop: 14, justifyContent: 'center' }}>
          <TextInput style={[s.onbInput, { paddingRight: 64 }]} value={pw} onChangeText={setPw} placeholder="Password (6+ characters)" placeholderTextColor="#3a4560" secureTextEntry={!show} autoCapitalize="none" onSubmitEditing={submit} />
          <Pressable onPress={() => setShow(!show)} style={{ position: 'absolute', right: 14 }} hitSlop={10}><Text style={{ color: C.lime, fontWeight: '700' }}>{show ? 'Hide' : 'Show'}</Text></Pressable>
        </View>
        {!!err && <Text style={{ color: C.red, fontSize: 13, marginTop: 12 }}>{err}</Text>}
        <PressableScale onPress={submit} style={[s.btnPrimary, { marginTop: 22 }, busy && { opacity: 0.5 }]}>
          <Text style={s.btnPrimaryTxt}>{busy ? 'Please wait...' : signup ? 'Create account' : 'Log in'}</Text>
        </PressableScale>
        <PressableScale onPress={onGuest} style={s.onbLink}><Text style={s.onbLinkTxt}>Continue without an account</Text></PressableScale>
        <Text style={[s.hint, { marginTop: 18 }]}>{serverUp ? 'Server connected: your data is saved to your account.' : 'Server not running: your data is saved on this device only.'}</Text>
      </ScrollView>
    </View>
  );
}

/* ---------- 3 · Profile ---------- */

function BodyField({ label, value, onChangeText, unit }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[s.bodyBox, focus && { borderColor: C.lime }]}>
      <Text style={s.bodyLab}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <TextInput
          style={s.bodyInput} value={value} onChangeText={onChangeText} keyboardType="number-pad"
          maxLength={3} selectTextOnFocus onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          placeholder="0" placeholderTextColor="#3a4560"
        />
        <Text style={s.bodyUnit}>{unit}</Text>
      </View>
    </View>
  );
}

const SPLIT_SHORT = { Push: 'Push', Pull: 'Pull', Legs: 'Legs', Upper: 'Upper', Lower: 'Lower', Full: 'Full', Rest: 'Rest' };

function Profile({ active, profile, onChange, weeks, todayIdx, streak, seconds, running, toggleTimer, onLogout, nut, goal, account, sync, serverUp, apiUrl, onApiUrl }) {
  const [url, setUrl] = useState(apiUrl);
  const [adv, setAdv] = useState(false);
  const cur = weeks[weeks.length - 1];
  const totalWorkouts = weeks.reduce((a, w) => a + weekFinished(w), 0);
  const kg = benchKg(profile);
  const nSets = setsFor(profile.experience);
  const splits = PLAN_BY_DAYS[profile.days];
  const planPop = usePop(`${kg}-${profile.days}-${nSets}-${profile.goal}`);
  const w = parseFloat(profile.weight); const h = parseFloat(profile.height);
  const bmi = w > 0 && h > 0 ? w / ((h / 100) * (h / 100)) : null;

  const liveDay = cur.days[todayIdx] || null;
  const doneSets = liveDay ? daySets(liveDay) : { done: 0, total: 0 };
  const vol = liveDay ? dayVolume(liveDay) : 0;

  return (
    <>
      <Header kicker="Your account" title="Profile" active={active} />

      <Reveal active={active} delay={60} style={s.profCard}>
        <Avatar letter={profile.name.charAt(0).toUpperCase() || 'R'} size={62} ring />
        <View style={{ marginLeft: 16, flex: 1 }}>
          <Text style={s.profName} numberOfLines={1}>{profile.name}</Text>
          <Text style={s.profSub}>{profile.level} lifter · {profile.goal}</Text>
          <Text style={s.profSub2}>Training for {profile.experience}</Text>
        </View>
      </Reveal>

      <Reveal active={active} delay={110} style={s.strip}>
        <View style={s.stripBox}><CountUp value={streak} active={active} style={s.stripV} /><Text style={s.stripK}>DAY STREAK</Text></View>
        <View style={s.stripBox}><CountUp value={totalWorkouts} active={active} style={s.stripV} /><Text style={s.stripK}>WORKOUTS</Text></View>
        <View style={s.stripBox}>
          <CountUp value={weekVolume(cur) / 1000} active={active} format={(n) => n.toFixed(1)} suffix="k" style={s.stripV} />
          <Text style={s.stripK}>KG THIS WEEK</Text>
        </View>
      </Reveal>
      <Text style={[s.hint, { marginTop: 6 }]}>Streak and workout count include sample history.</Text>

      <Reveal active={active} delay={160} style={s.card}>
        <Text style={s.cardLab}>YOUR BODY</Text>
        <Segmented options={SEXES} value={profile.sex || 'Male'} onChange={(v) => onChange({ sex: v })} />
        <View style={s.bodyRow}>
          <BodyField label="WEIGHT" value={profile.weight} onChangeText={(v) => onChange({ weight: digits(v) })} unit="kg" />
          <BodyField label="HEIGHT" value={profile.height} onChangeText={(v) => onChange({ height: digits(v) })} unit="cm" />
          <BodyField label="AGE" value={profile.age} onChangeText={(v) => onChange({ age: digits(v) })} unit="yrs" />
        </View>
        {bmi !== null && <Text style={s.bmi}>BMI {bmi.toFixed(1)}</Text>}
      </Reveal>

      <Reveal active={active} delay={210} style={s.card}>
        <Text style={s.cardLab}>YOUR LEVEL</Text>
        <Segmented options={LEVELS} value={profile.level} onChange={(v) => onChange({ level: v })} />
      </Reveal>

      <Reveal active={active} delay={260} style={s.card}>
        <Text style={s.cardLab}>HOW YOU TRAIN</Text>
        <Text style={s.fieldQ}>How long have you been training?</Text>
        <View style={s.grid2}>
          {EXPERIENCE.map((e) => (
            <View key={e} style={s.grid2Item}><Pill label={e} on={profile.experience === e} onPress={() => onChange({ experience: e })} /></View>
          ))}
        </View>
        <Text style={[s.fieldQ, { marginTop: 14 }]}>Training days per week</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[2, 3, 4, 5, 6].map((d) => <Pill key={d} label={String(d)} on={profile.days === d} onPress={() => onChange({ days: d })} />)}
        </View>
      </Reveal>

      <Reveal active={active} delay={310} style={s.card}>
        <Text style={s.cardLab}>YOUR GOAL</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {GOALS.map((g) => <Pill key={g} label={g} on={profile.goal === g} onPress={() => onChange({ goal: g })} />)}
        </View>
      </Reveal>

      <Reveal active={active} delay={360}>
        <Animated.View style={[s.ai, { transform: [{ scale: planPop }] }]}>
          <Text style={s.aiLab}>AI PLAN READY</Text>
          <Text style={s.aiTitle}>Based on your profile: start Bench Press at {kg} kg × 8.</Text>
          <Text style={s.aiSub}>
            {profile.days} days a week → {PLAN_NAME[profile.days]} split. {profile.experience} of training → {nSets} sets per exercise.
          </Text>
          <View style={s.planRow}>
            {splits.map((sp, i) => (
              <View key={i} style={s.planCol}>
                <Text style={s.planDay}>{DAY_SHORT[i]}</Text>
                <View style={[s.planChip, sp === 'Rest' && { opacity: 0.45 }]}><Text style={s.planChipTxt} numberOfLines={1}>{SPLIT_SHORT[sp]}</Text></View>
              </View>
            ))}
          </View>
        </Animated.View>
      </Reveal>

      <Reveal active={active} delay={410} style={{ marginTop: 14 }}>
        <View style={s.card}>
          <Text style={s.cardLab}>TODAY</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <CountUp value={nut.kcal} active={active} style={s.bigNum} />
            <Text style={[s.bigSmall, { marginLeft: 10 }]}>of {fmtInt(goal.kcal)} kcal</Text>
          </View>
          <View style={[s.macTrack, { marginTop: 12, height: 10 }]}>
            <View style={{ width: `${Math.min(100, (nut.kcal / goal.kcal) * 100)}%`, height: '100%', borderRadius: 6, backgroundColor: C.lime }} />
          </View>
        </View>
        <View style={s.two}>
          <View style={s.mini}>
            <Text style={s.miniK}>WORKOUT TODAY</Text>
            <Text style={s.miniV}>{doneSets.done}/{doneSets.total} sets</Text>
            <Text style={s.miniSub}>{fmtInt(vol)} kg lifted</Text>
          </View>
          <PressableScale onPress={toggleTimer} wrapStyle={{ flex: 1 }} to={0.97} style={[s.mini, { marginRight: 0 }, running && { borderColor: C.lime }]}>
            <Text style={s.miniK}>TIME TRAINED</Text>
            <Text style={s.miniV}>{hm(seconds)}</Text>
            <Text style={[s.miniSub, running && { color: C.lime }]}>{running ? '❚❚ Running · tap to pause' : '▶ Tap to start session'}</Text>
          </PressableScale>
        </View>
      </Reveal>

      <Reveal active={active} delay={440} style={s.card}>
        <Text style={s.cardLab}>DAILY TARGETS</Text>
        <Text style={s.fieldQ}>{fmtInt(goal.kcal)} kcal · P {goal.protein} g · C {goal.carbs} g · F {goal.fat} g</Text>
        <Text style={[s.hint, { textAlign: 'left' }]}>How much to eat per day for your goal (Build muscle +250 kcal, Lose fat −400 kcal). The Nutrition tab counts your meals against these numbers. Formula: Mifflin-St Jeor from your sex, weight, height and age.</Text>
      </Reveal>

      <Reveal active={active} delay={450} style={s.card}>
        <Text style={s.cardLab}>ACCOUNT</Text>
        <Text style={s.fieldQ}>{account.name || 'Guest'}{account.email && account.email !== 'guest' ? ` · ${account.email}` : ''}</Text>
        <Text style={[s.hint, { textAlign: 'left', marginTop: 4 }]}>
          {sync === 'synced' ? 'Saved to the server.' : sync === 'offline' ? 'Server not reachable. Saved on this device, will sync next time.' : 'Saved on this device.'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: serverUp ? C.lime : '#f87171', marginRight: 8 }} />
          <Text style={s.fieldQ}>{serverUp ? 'AI backend connected' : 'AI backend not reachable'}</Text>
        </View>
        <Text style={[s.hint, { textAlign: 'left', marginTop: 4 }]}>
          {serverUp
            ? 'Your account is saved on the backend and the AI coach (trained on real lifters) gives the weight advice.'
            : 'Start Start_Backend.bat on the PC. Until then the app saves on this device and uses the simple rule for advice.'}
        </Text>
        <PressableScale onPress={() => setAdv((x) => !x)} style={[s.btnGhost, { marginTop: 10, paddingVertical: 8 }]}>
          <Text style={s.btnGhostTxt}>{adv ? 'Hide connection settings' : 'Connection settings (only if it does not connect)'}</Text>
        </PressableScale>
        {adv && (
          <>
            <Text style={[s.hint, { textAlign: 'left', marginTop: 10 }]}>Backend address. It is found automatically; change it only if a phone cannot connect (use the PC's Wi-Fi IP, e.g. http://192.168.1.20:8000). Leave it empty to go back to automatic.</Text>
            <TextInput style={s.onbInput} value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} placeholder={DEFAULT_API} placeholderTextColor="#3a4560" />
            <PressableScale onPress={() => onApiUrl(url)} style={[s.btnPrimary, { marginTop: 10, paddingVertical: 12 }]}><Text style={s.btnPrimaryTxt}>Test connection</Text></PressableScale>
          </>
        )}
      </Reveal>

      <Reveal active={active} delay={460}>
        <PressableScale onPress={onLogout} style={s.btnLogout}>
          <Text style={s.btnLogoutTxt}>Log out</Text>
        </PressableScale>
      </Reveal>
    </>
  );
}

/* ---------- onboarding (name comes from here, not from Profile) ---------- */

function Onboarding({ onDone, name: initName }) {
  const [step, setStep] = useState(initName ? 1 : 0);
  const [p, setP] = useState({
    name: initName || '', sex: 'Male', weight: '', height: '', age: '', level: 'Intermediate', experience: '6–12 months', days: 6, goal: 'Build muscle',
  });
  const set = (patch) => setP({ ...p, ...patch });
  const ok = [p.name.trim().length > 0, p.weight && p.height && p.age, true][step];
  const next = () => {
    if (!ok) return;
    if (step < 2) setStep(step + 1); else onDone({ ...p, name: p.name.trim() });
  };
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [step]);
  return (
    <View style={s.onb}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: TOP + 10, paddingHorizontal: 22, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        <View style={s.dots}>
          {[0, 1, 2].map((i) => <View key={i} style={[s.dotI, i <= step && { backgroundColor: C.lime, width: i === step ? 26 : 8 }]} />)}
        </View>
        <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
          {step === 0 && (
            <>
              <View style={s.logoSm}><Text style={s.logoSmTxt}>AI</Text></View>
              <Text style={s.onbTitle}>Welcome to{'\n'}AI Gym Assistant</Text>
              <Text style={s.onbSub}>Create your account. What should we call you?</Text>
              <TextInput
                style={s.onbInput} value={p.name} onChangeText={(t) => set({ name: t })} placeholder="Your name"
                placeholderTextColor="#3a4560" maxLength={24} autoCapitalize="words" returnKeyType="next" onSubmitEditing={next}
              />
              <PressableScale onPress={() => onDone({ name: 'Demo', sex: 'Male', weight: '78', height: '180', age: '22', level: 'Intermediate', experience: '6–12 months', days: 6, goal: 'Build muscle' })} style={s.onbLink}>
                <Text style={s.onbLinkTxt}>Use a demo profile instead</Text>
              </PressableScale>
            </>
          )}
          {step === 1 && (
            <>
              <Text style={s.onbTitle}>Hi {p.name.trim()},{'\n'}tell us about you</Text>
              <Text style={s.onbSub}>We use this to pick your starting weights.</Text>
              <Text style={s.fieldQ}>Sex (changes your starting weights)</Text>
              <Segmented options={SEXES} value={p.sex} onChange={(t) => set({ sex: t })} />
              <View style={[s.bodyRow, { marginTop: 14 }]}>
                <BodyField label="WEIGHT" value={p.weight} onChangeText={(t) => set({ weight: digits(t) })} unit="kg" />
                <BodyField label="HEIGHT" value={p.height} onChangeText={(t) => set({ height: digits(t) })} unit="cm" />
                <BodyField label="AGE" value={p.age} onChangeText={(t) => set({ age: digits(t) })} unit="yrs" />
              </View>
            </>
          )}
          {step === 2 && (
            <>
              <Text style={s.onbTitle}>How do you train?</Text>
              <Text style={s.onbSub}>The AI builds your split and your first weights from this.</Text>
              <Text style={s.fieldQ}>Are you a beginner lifter?</Text>
              <Segmented options={LEVELS} value={p.level} onChange={(t) => set({ level: t })} />
              <Text style={[s.fieldQ, { marginTop: 18 }]}>How long have you been training?</Text>
              <View style={s.grid2}>
                {EXPERIENCE.map((e) => <View key={e} style={s.grid2Item}><Pill label={e} on={p.experience === e} onPress={() => set({ experience: e })} /></View>)}
              </View>
              <Text style={[s.fieldQ, { marginTop: 18 }]}>Training days per week</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[2, 3, 4, 5, 6].map((d) => <Pill key={d} label={String(d)} on={p.days === d} onPress={() => set({ days: d })} />)}
              </View>
              <Text style={[s.fieldQ, { marginTop: 18 }]}>Your goal</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {GOALS.map((g) => <Pill key={g} label={g} on={p.goal === g} onPress={() => set({ goal: g })} />)}
              </View>
            </>
          )}
        </Animated.View>
        <PressableScale onPress={next} style={[s.btnPrimary, { marginTop: 28 }, !ok && { opacity: 0.35 }]}>
          <Text style={s.btnPrimaryTxt}>{step < 2 ? 'Continue' : 'Build my plan'}</Text>
        </PressableScale>
        {step > 0 && (
          <PressableScale onPress={() => setStep(step - 1)} style={s.onbLink}><Text style={s.onbLinkTxt}>Back</Text></PressableScale>
        )}
      </ScrollView>
    </View>
  );
}

/* ---------- split planner sheet ---------- */

function SplitSheet({ visible, onClose, weeks, todayIdx, onPick }) {
  const cur = weeks[weeks.length - 1];
  const [selDay, setSelDay] = useState(todayIdx);
  useEffect(() => { if (visible) setSelDay(todayIdx); }, [visible, todayIdx]);
  const day = cur.days[selDay];
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.sheetTitle}>Plan your week</Text>
      <Text style={s.sheetSub}>Pick a day, then choose its workout. Past days are locked.</Text>
      <View style={s.sheetDays}>
        {cur.days.map((d, i) => {
          const locked = i < todayIdx;
          const on = i === selDay;
          return (
            <Pressable key={i} disabled={locked} onPress={() => setSelDay(i)} style={[s.sdChip, on && s.sdChipOn, locked && { opacity: 0.3 }]}>
              <Text style={[s.sdDay, on && { color: '#0b1204' }]}>{DAY_SHORT[i]}</Text>
              <Text style={[s.sdSplit, on && { color: '#0b1204' }]} numberOfLines={1}>{SPLIT_SHORT[d.split]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.sheetLab}>{DAY_NAMES[selDay].toUpperCase()}{selDay === todayIdx ? ' · TODAY' : ''}</Text>
      <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
        {SPLITS.map((sp) => {
          const on = day.split === sp;
          return (
            <PressableScale key={sp} onPress={() => onPick(selDay, sp)} to={0.98} style={[s.splitRow, on && s.splitRowOn]}>
              <View style={{ flex: 1 }}>
                <Text style={s.splitName}>{SPLIT_TITLE[sp]}</Text>
                <Text style={s.splitDesc}>{SPLIT_DESC[sp]}</Text>
              </View>
              <View style={[s.radio, on && s.radioOn]}>{on && <Text style={s.radioTick}>✓</Text>}</View>
            </PressableScale>
          );
        })}
      </ScrollView>
      <PressableScale onPress={onClose} style={[s.btnPrimary, { marginTop: 12 }]}><Text style={s.btnPrimaryTxt}>Done</Text></PressableScale>
    </Sheet>
  );
}

/* ---------- splash (the video's title card) ---------- */

function Splash({ onDone }) {
  const v = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
      Animated.delay(900),
      Animated.timing(out, { toValue: 0, duration: 450, useNativeDriver: ND }),
    ]).start(() => onDone());
  }, []);
  return (
    <Animated.View style={[s.splash, { opacity: out }]} pointerEvents="none">
      <Animated.View style={{ alignItems: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
        <View style={s.logo}><Text style={s.logoTxt}>AI</Text></View>
        <Text style={s.splashT1}>AI Gym</Text>
        <Text style={s.splashT2}>Assistant</Text>
        <Text style={s.splashSub}>Your workouts, progress and meals, with a clear next step.</Text>
      </Animated.View>
    </Animated.View>
  );
}

/* ---------- app shell ---------- */

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const bg = 'radial-gradient(60% 40% at 20% 20%, rgba(132,204,22,0.10), transparent), #05070c';
  document.documentElement.style.background = '#05070c';
  document.body.style.background = bg;
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
}

export default function App() {
  const { width: winW } = useWindowDimensions();
  const width = Platform.OS === 'web' ? Math.min(winW, 460) : winW;   // phone-width column when opened in a browser
  const scrollX = useRef(new Animated.Value(0)).current;
  const pager = useRef(null);
  const pageRef = useRef(0);
  const [page, setPage] = useState(0);
  const [splash, setSplash] = useState(true);
  const [kb, setKb] = useState(false);
  const [H, setH] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(null);

  const [profile, setProfile] = useState(null);       // null until onboarding is done
  const [weeks, setWeeks] = useState(null);
  const [todayIdx, setTodayIdx] = useState(START_DAY);
  const [streak, setStreak] = useState(START_STREAK);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [boot, setBoot] = useState(true);
  const [session, setSession] = useState(null);       // { email, name, token|null }
  const [meals, setMeals] = useState([]);
  const [mealsDate, setMealsDate] = useState(todayKey());
  const [foodSlot, setFoodSlot] = useState(null);
  const [sync, setSync] = useState('local');
  const [serverUp, setServerUp] = useState(false);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API);

  const say = (msg) => setToast({ msg, key: Date.now() });

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKb(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);

  const goTo = useCallback((i) => {
    pageRef.current = i;
    setPage(i);
    if (pager.current) pager.current.scrollTo({ x: i * width, animated: true });
  }, [width]);

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: ND,
      listener: (e) => {
        const p = Math.round(e.nativeEvent.contentOffset.x / width);
        if (p !== pageRef.current && p >= 0 && p < PAGES.length) {
          pageRef.current = p;
          setPage(p);
        }
      },
    },
  );

  // ----- account, saving, server -----
  const applyState = (st) => {
    setProfile(st.profile); setWeeks(st.weeks); setTodayIdx(st.todayIdx); setStreak(st.streak);
    const same = st.mealsDate === todayKey();
    setMeals(same ? (st.meals || []) : []); setMealsDate(todayKey());
    setSeconds(0); setRunning(false);
  };
  const loadState = async (sess) => {
    let st = await store.get(`gym_state_${sess.email}`);
    if (sess.token) {
      const r = await api.getState(sess.token);
      if (r.ok && r.data.state && (!st || (r.data.state.savedAt || 0) > (st.savedAt || 0))) st = r.data.state;
    }
    if (st && st.profile && st.weeks) applyState(st);
  };
  useEffect(() => {
    (async () => {
      const url = await store.get('gym_api');
      if (url) { setApiBase(url); setApiUrl(url); }
      let h = await api.health();
      if (!h.ok && url) { setApiBase(DEFAULT_API); setApiUrl(getApiBase()); h = await api.health(); if (h.ok) await store.del('gym_api'); }
      setServerUp(h.ok);
      const sess = await store.get('gym_session');
      if (sess) { setSession(sess); await loadState(sess); }
      setBoot(false);
    })();
  }, []);
  const handleAuth = async (mode, { email, password, name }) => {
    const em = email.trim().toLowerCase();
    let res = mode === 'signup' ? await api.register({ email: em, password, name }) : await api.login({ email: em, password });
    let sess;
    if (res.offline) {
      setServerUp(false);
      const r = mode === 'signup' ? await localAuth.register(em, password, name) : await localAuth.login(em, password);
      if (r.error) return { error: r.error };
      sess = { email: em, name: r.name || name, token: null };
    } else if (!res.ok) {
      return { error: (res.data && res.data.error) || 'Something went wrong. Try again.' };
    } else {
      setServerUp(true);
      sess = { email: em, name: res.data.name || name, token: res.data.token };
    }
    await store.set('gym_session', sess);
    setSession(sess);
    await loadState(sess);
    return {};
  };
  const guest = async () => {
    const sess = { email: 'guest', name: 'Guest', token: null };
    await store.set('gym_session', sess); setSession(sess); await loadState(sess);
  };
  // re-check the backend every 15 s, so starting it after the app still turns the status green
  useEffect(() => {
    const id = setInterval(async () => { const h = await api.health(); setServerUp(h.ok); }, 15000);
    return () => clearInterval(id);
  }, []);
  const saveApiUrl = async (u) => {
    setApiBase(u); const nu = getApiBase(); setApiUrl(nu);
    if (!u || nu === DEFAULT_API) await store.del('gym_api'); else await store.set('gym_api', nu);
    const h = await api.health(); setServerUp(h.ok);
    say(h.ok ? 'Server connected.' : 'Server not reachable. Is RUN_BACKEND.bat running?');
  };
  useEffect(() => {
    if (!session || !profile || !weeks) return undefined;
    const t = setTimeout(async () => {
      const st = { profile, weeks, todayIdx, streak, meals, mealsDate, savedAt: Date.now() };
      await store.set(`gym_state_${session.email}`, st);
      if (session.token) { const r = await api.putState(session.token, st); setSync(r.ok ? 'synced' : 'offline'); } else setSync('local');
    }, 700);
    return () => clearTimeout(t);
  }, [session, profile, weeks, todayIdx, streak, meals, mealsDate]);

  const goal = estimateTargets(profile || {});
  const addFood = (type, f) => {
    const dk = todayKey();
    setMeals((m) => [...(mealsDate === dk ? m : []), { id: `${Date.now()}${Math.floor(Math.random() * 999)}`, type, ...f }]);
    setMealsDate(dk); setFoodSlot(null); say(`${f.name} added to ${type}`);
  };
  const removeFood = (id) => setMeals((m) => m.filter((x) => x.id !== id));
  const setAi = (i, ai) => updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? { ...e, ai } : e)) }));

  // ----- app logic -----
  const startApp = (p) => {
    setProfile(p);
    setWeeks(seedWeeks(p));
    setTodayIdx(START_DAY);
    setStreak(START_STREAK);
    setSeconds(0);
    setRunning(false);
    setPage(0);
    pageRef.current = 0;
  };
  const logout = async () => { await store.del('gym_session'); setSession(null); setWeeks(null); setProfile(null); setMeals([]); setRunning(false); setSheet(false); };

  const lastIdx = weeks ? weeks.length - 1 : 0;
  const today = weeks ? weeks[lastIdx].days[todayIdx] : null;

  const updateToday = (fn) => setWeeks((ws) => ws.map((w, wi) => (wi === ws.length - 1
    ? { ...w, days: w.days.map((d, di) => (di === todayIdx ? fn(d) : d)) } : w)));
  const setEx = (i, ne) => updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? ne : e)) }));

  const finish = () => {
    if (today.finished) { say('Today is already saved.'); return; }
    if (daySets(today).done === 0) { say('Check at least one set first.'); return; }
    updateToday((d) => ({ ...d, finished: true, secs: seconds }));
    setStreak(streak + 1);
    setRunning(false);
    say(`Workout saved · streak ${streak + 1} days`);
  };

  const nextDay = () => {
    const cur = weeks[lastIdx];
    const day = cur.days[todayIdx];
    let st = streak; let msg = null;
    let closed = { ...day, secs: day.finished ? day.secs : seconds };
    if (day.split === 'Rest') closed = { ...closed, finished: true };
    else if (!day.finished) { st = 0; msg = 'Training day skipped. Streak reset to 0.'; }
    let ws = weeks.map((w, wi) => (wi === lastIdx ? { ...w, days: w.days.map((d, di) => (di === todayIdx ? closed : d)) } : w));
    let ni = todayIdx + 1;
    if (ni > 6) {
      const sp = PLAN_BY_DAYS[profile.days];
      ws = ws.concat({ n: cur.n + 1, days: sp.map((split) => ({ split, ex: null, finished: false, secs: 0 })) });
      ni = 0;
    }
    const li = ws.length - 1;
    const nd = ws[li].days[ni];
    const ex = nd.split === 'Rest' ? [] : makeSession(nd.split, ws, profile, nthOf(ws[li].days.map((d) => d.split), ni));
    ws = ws.map((w, wi) => (wi === li ? { ...w, days: w.days.map((d, di) => (di === ni ? { ...d, ex } : d)) } : w));
    setWeeks(ws); setTodayIdx(ni); setStreak(st); setSeconds(0); setRunning(false);
    say(msg || `${DAY_NAMES[ni]} · ${titleOf(nd.split)}`);
  };

  const chooseSplit = (di, split) => {
    if (di < todayIdx) return;
    if (di === todayIdx && today.finished) { say('Today is already saved.'); return; }
    setWeeks((ws) => ws.map((w, wi) => (wi !== ws.length - 1 ? w : {
      ...w,
      days: w.days.map((d, i) => {
        if (i !== di) return d;
        if (i === todayIdx) return { ...d, split, finished: false, ex: split === 'Rest' ? [] : makeSession(split, ws, profile, nthOf(w.days.map((x, k) => (k === di ? split : x.split)), di)) };
        return { ...d, split, ex: null, finished: false };
      }),
    })));
  };

  const changeProfile = (patch) => {
    const np = { ...profile, ...patch };
    setProfile(np);
    if (patch.days || patch.level || patch.experience || patch.sex || patch.weight || patch.age) {
      const sp = PLAN_BY_DAYS[np.days];
      setWeeks((ws) => ws.map((w, wi) => (wi !== ws.length - 1 ? w : {
        ...w,
        days: w.days.map((d, i) => {
          if (i < todayIdx) return d;
          if (i === todayIdx) {
            if (d.finished || daySets(d).done > 0) return d;
            return { ...d, split: sp[i], ex: sp[i] === 'Rest' ? [] : makeSession(sp[i], ws, np, nthOf(sp, i)) };
          }
          return { split: sp[i], ex: null, finished: false, secs: 0 };
        }),
      })));
    }
  };

  // ----- layout -----
  const barW = width - 24;
  const tabW = (barW - 16) / PAGES.length;
  const indicatorX = scrollX.interpolate({
    inputRange: [0, width * (PAGES.length - 1)], outputRange: [0, tabW * (PAGES.length - 1)], extrapolate: 'clamp',
  });
  const kbAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(kbAnim, { toValue: kb ? 1 : 0, duration: 180, useNativeDriver: ND }).start();
  }, [kb]);

  const ready = !!weeks && !!profile;
  const letter = ready ? (profile.name.charAt(0).toUpperCase() || 'R') : 'R';
  const openProfile = () => goTo(PROFILE_PAGE);
  const active = (i) => !splash && ready && page === i;
  const wk = ready ? weeks[lastIdx] : null;

  const screens = ready ? [
    <Workout
      active={active(0)} day={today} dayName={DAY_NAMES[todayIdx]} weekNo={wk.n} profile={profile}
      seconds={seconds} running={running} toggleTimer={() => setRunning((r) => !r)} setEx={setEx} onResetTimer={() => { setRunning(false); setSeconds(0); }}
      onTitle={() => setSheet(true)} onFinish={finish} onNext={nextDay} letter={letter} onAvatar={openProfile} streak={streak} onAi={setAi}
      weeks={weeks} todayIdx={todayIdx}
    />,
    <Progress active={active(1)} weeks={weeks} todayIdx={todayIdx} streak={streak} letter={letter} onAvatar={openProfile} />,
    <Nutrition active={active(2)} dayName={DAY_NAMES[todayIdx]} letter={letter} onAvatar={openProfile} meals={mealsDate === todayKey() ? meals : []} goal={goal} onOpen={setFoodSlot} onRemove={removeFood} />,
    <Profile
      active={active(3)} profile={profile} onChange={changeProfile} weeks={weeks} todayIdx={todayIdx} streak={streak}
      seconds={seconds} running={running} toggleTimer={() => setRunning((r) => !r)} onLogout={logout}
      nut={{ kcal: meals.reduce((a, m) => a + m.kcal, 0) }} goal={goal} account={session || {}} sync={sync} serverUp={serverUp} apiUrl={apiUrl} onApiUrl={saveApiUrl}
    />,
  ] : [];

  return (
    <View style={[s.root, Platform.OS === 'web' && { width: '100%', maxWidth: 460, alignSelf: 'center', marginLeft: 'auto', marginRight: 'auto', height: '100vh' }]} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {ready && H > 0 && (
        <Animated.ScrollView
          ref={pager} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16} onScroll={onScroll} keyboardShouldPersistTaps="handled" decelerationRate="fast"
        >
          {screens.map((screen, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <Animated.View
                key={PAGES[i]}
                style={{
                  width, height: H,
                  opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' }),
                  transform: [{ scale: scrollX.interpolate({ inputRange: range, outputRange: [0.92, 1, 0.92], extrapolate: 'clamp' }) }],
                }}
              >
                <ScrollView
                  nestedScrollEnabled keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingTop: TOP, paddingHorizontal: 20, paddingBottom: 150 }}
                >
                  {screen}
                </ScrollView>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      )}

      {ready && (
        <Animated.View
          pointerEvents={kb ? 'none' : 'auto'}
          style={[s.tabs, {
            opacity: kbAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [{ translateY: kbAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) }],
          }]}
        >
          <Animated.View style={[s.tabPill, { width: tabW, transform: [{ translateX: indicatorX }] }]} />
          {PAGES.map((label, i) => (
            <Pressable key={label} onPress={() => goTo(i)} style={[s.tab, { width: tabW }]}>
              <Text style={[s.tabTxt, page === i && s.tabTxtOn]}>{label}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}

      {!ready && !splash && !boot && !session && <AuthScreen onAuth={handleAuth} onGuest={guest} serverUp={serverUp} />}
      {!ready && !splash && !boot && !!session && <Onboarding onDone={startApp} name={session.name !== 'Guest' ? session.name : ''} />}
      {ready && <FoodSheet slot={foodSlot} onClose={() => setFoodSlot(null)} onPick={addFood} />}
      {ready && <SplitSheet visible={sheet} onClose={() => setSheet(false)} weeks={weeks} todayIdx={todayIdx} onPick={chooseSplit} />}
      <Toast toast={toast} />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );
}

/* ---------- styles ---------- */
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  kicker: { color: C.muted, fontSize: 13 },
  title: { color: C.text, fontSize: 26, fontWeight: '800', marginTop: 2 },

  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 16, marginBottom: 14 },
  cardLab: { color: C.lime, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  limeSmall: { color: C.lime, fontWeight: '800', fontSize: 12, letterSpacing: 0.5 },
  hint: { color: C.dim, fontSize: 12, textAlign: 'center', marginTop: 10, lineHeight: 17 },
  tapHint: { color: C.dim, fontSize: 12, marginBottom: 8, marginHorizontal: 2 },

  ai: {
    borderWidth: 1, borderColor: 'rgba(163,230,53,0.75)', backgroundColor: 'rgba(163,230,53,0.09)',
    borderRadius: 16, padding: 14,
  },
  aiLab: { color: C.lime, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  aiTitle: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 4, lineHeight: 24 },
  aiSub: { color: '#c9d1b8', fontSize: 15, marginTop: 6, lineHeight: 21 },

  chipRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  chip: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, minHeight: 66 },
  chipK: { color: C.dim, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  chipV: { color: C.text, fontSize: 19, fontWeight: '800', marginTop: 3 },
  chipU: { color: C.muted, fontSize: 12, fontWeight: '600' },
  chipS: { color: C.dim, fontSize: 10.5, marginTop: 1 },

  exHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  exName: { color: C.text, fontSize: 16, fontWeight: '800' },
  exCount: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.5, marginLeft: 8 },
  colRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, paddingHorizontal: 10 },
  colH: { color: C.dim, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6, textAlign: 'center' },
  setRow: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14,
    paddingVertical: 8, paddingHorizontal: 10, marginBottom: 8,
  },
  setIdx: { width: 26, color: C.muted, fontSize: 15, fontWeight: '700' },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  stepMinus: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#2a3550', alignItems: 'center', justifyContent: 'center' },
  stepMinusTxt: { color: C.text, fontSize: 20, fontWeight: '700', marginTop: -2 },
  stepPlus: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  stepPlusTxt: { color: '#0b1204', fontSize: 22, fontWeight: '800', marginTop: -2 },
  kgBox: { minWidth: 78, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' },
  kgNum: { color: C.text, fontSize: 24, fontWeight: '800' },
  kgUnit: { color: C.muted, fontSize: 12 },
  repsBox: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', paddingVertical: 6 },
  repsNum: { color: C.text, fontSize: 17, fontWeight: '800' },
  repsUnit: { color: C.muted, fontSize: 11 },
  checkTxt: { color: '#0b1204', fontSize: 16, fontWeight: '800' },
  setBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  setBtn: { borderWidth: 1.5, borderColor: '#2a3550', borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  setBtnAdd: { backgroundColor: C.lime, borderColor: C.lime },
  setBtnTxt: { color: C.text, fontWeight: '800', fontSize: 13 },

  exClosed: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
    borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10,
  },
  exNum: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#2a3550', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  exNumTxt: { color: C.text, fontSize: 12, fontWeight: '800' },
  exClosedName: { flex: 1, color: C.text, fontSize: 15, fontWeight: '800' },
  exClosedMeta: { color: C.muted, fontSize: 12, marginHorizontal: 10 },
  exClosedCount: { color: C.muted, fontSize: 12, fontWeight: '700' },

  btnRow: { flexDirection: 'row', gap: 10 },
  btnPrimary: { backgroundColor: C.lime, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1.5, borderColor: C.lime },
  btnPrimaryTxt: { color: '#0b1204', fontWeight: '800', fontSize: 16 },
  btnSaved: { backgroundColor: 'transparent' },
  btnGhost: { borderWidth: 1.5, borderColor: '#2a3550', borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  btnGhostTxt: { color: C.text, fontWeight: '800', fontSize: 15 },
  btnLogout: { borderWidth: 1.5, borderColor: 'rgba(248,113,113,0.5)', borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  btnLogoutTxt: { color: C.red, fontWeight: '800', fontSize: 15 },

  big: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 16, marginBottom: 14 },
  bigLab: { color: C.lime, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  bigNum: { color: C.text, fontSize: 44, fontWeight: '800', marginTop: 4 },
  bigSmall: { color: C.muted, fontSize: 15, fontWeight: '500' },
  chart: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 12, marginBottom: 14, minHeight: 100 },

  vbRow: { flexDirection: 'row', height: 150, gap: 6 },
  vbCol: { flex: 1, alignItems: 'center' },
  vbTop: { color: C.dim, fontSize: 10, fontWeight: '700', marginBottom: 4 },
  vbLbl: { color: C.muted, fontSize: 11, marginTop: 6 },

  sumRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  sumBox: { flex: 1, backgroundColor: C.row, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 10 },
  sumV: { color: C.text, fontSize: 17, fontWeight: '800' },
  sumK: { color: C.dim, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.5, marginTop: 3 },

  daysRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#0b111d', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  dayDone: { position: 'absolute', left: -1, top: -1, right: -1, bottom: -1, borderRadius: 17, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  dayCheck: { color: '#0b1204', fontWeight: '800', fontSize: 15 },
  todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.lime },
  dayLbl: { color: C.muted, fontSize: 11, marginTop: 6 },
  dayWeek: { color: C.muted, fontSize: 12, marginTop: 2 },
  statusTag: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden' },
  dRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line },
  dName: { color: C.text, fontSize: 14.5, fontWeight: '800' },
  dSub: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  dCount: { color: C.muted, fontSize: 13, fontWeight: '800' },
  dTotals: { flexDirection: 'row', gap: 8, marginTop: 6, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  dTot: { flex: 1, alignItems: 'center' },
  dTotV: { color: C.text, fontSize: 15, fontWeight: '800' },
  dTotK: { color: C.dim, fontSize: 9, fontWeight: '800', letterSpacing: 0.5, marginTop: 3 },

  two: { flexDirection: 'row', marginBottom: 14, gap: 12 },
  mini: { flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, minWidth: 0 },
  miniK: { color: C.muted, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6 },
  miniV: { color: C.text, fontSize: 24, fontWeight: '800', marginTop: 4 },
  miniSub: { color: C.muted, fontSize: 12, marginTop: 4 },

  ringNum: { color: C.text, fontSize: 30, fontWeight: '800' },
  ringSub: { color: C.muted, fontSize: 12 },
  macTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  macName: { color: C.text, fontSize: 13, fontWeight: '800' },
  macVal: { color: C.muted, fontSize: 11.5 },
  macTrack: { height: 8, borderRadius: 6, backgroundColor: '#0b111d', overflow: 'hidden' },
  meal: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  mealName: { color: C.text, fontSize: 17, fontWeight: '800' },
  mealDesc: { color: C.muted, fontSize: 13, marginTop: 1 },
  mealK: { color: C.text, fontSize: 18, fontWeight: '800' },
  mealUnit: { color: C.muted, fontSize: 12, fontWeight: '700' },
  tip: { borderWidth: 1, borderColor: 'rgba(163,230,53,0.75)', backgroundColor: 'rgba(163,230,53,0.09)', borderRadius: 18, padding: 16, minHeight: 90 },
  tipLab: { color: C.lime, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  tipTxt: { color: C.text, fontSize: 18, fontWeight: '800', lineHeight: 25, marginTop: 6 },
  demo: { color: C.dim, fontSize: 12, textAlign: 'center', marginTop: 10 },

  profCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 22, padding: 16, marginBottom: 12 },
  profName: { color: C.text, fontSize: 28, fontWeight: '800' },
  profSub: { color: C.lime, fontSize: 14, fontWeight: '700', marginTop: 2 },
  profSub2: { color: C.muted, fontSize: 13, marginTop: 2 },
  strip: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  stripBox: { flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  stripV: { color: C.text, fontSize: 24, fontWeight: '800' },
  stripK: { color: C.dim, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6, marginTop: 4 },
  bodyRow: { flexDirection: 'row', gap: 10 },
  bodyBox: { flex: 1, minWidth: 0, backgroundColor: C.row, borderWidth: 1.5, borderColor: '#141c2c', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  bodyLab: { color: C.dim, fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  bodyInput: { flex: 1, minWidth: 0, width: 0, color: C.text, fontSize: 24, fontWeight: '800', padding: 0 },
  bodyUnit: { color: C.muted, fontSize: 12, marginLeft: 4 },
  bmi: { color: C.muted, fontSize: 12.5, marginTop: 10 },
  fieldQ: { color: C.muted, fontSize: 13, marginBottom: 8 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  grid2Item: { width: '50%', padding: 4 },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, gap: 4 },
  planCol: { flex: 1, alignItems: 'center' },
  planDay: { color: C.muted, fontSize: 10.5, fontWeight: '700', marginBottom: 4 },
  planChip: { backgroundColor: 'rgba(163,230,53,0.16)', borderRadius: 8, paddingVertical: 5, paddingHorizontal: 2, width: '100%', alignItems: 'center' },
  planChipTxt: { color: C.lime, fontSize: 9.5, fontWeight: '800' },

  seg: { flexDirection: 'row', backgroundColor: C.row, borderWidth: 1, borderColor: '#141c2c', borderRadius: 16, padding: 4 },
  segPill: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: 12, backgroundColor: C.lime },
  segBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  segTxt: { color: C.muted, fontWeight: '800', fontSize: 13 },
  pill: { borderWidth: 1, borderRadius: 20, paddingVertical: 11, alignItems: 'center' },
  pillTxt: { color: C.text, fontWeight: '800', fontSize: 13 },

  sheetRoot: { ...StyleSheet.absoluteFillObject, zIndex: 50, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(3,6,12,0.7)' },
  sheet: { backgroundColor: '#0d1422', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: C.line, padding: 20, paddingBottom: 34 },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#2a3550', marginBottom: 14 },
  sheetTitle: { color: C.text, fontSize: 22, fontWeight: '800' },
  sheetSub: { color: C.muted, fontSize: 13, marginTop: 4, marginBottom: 14 },
  sheetDays: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  sdChip: { flex: 1, backgroundColor: C.row, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 9, alignItems: 'center' },
  sdChipOn: { backgroundColor: C.lime, borderColor: C.lime },
  sdDay: { color: C.text, fontWeight: '800', fontSize: 14 },
  sdSplit: { color: C.muted, fontSize: 9, fontWeight: '700', marginTop: 2 },
  sheetLab: { color: C.lime, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, marginBottom: 8 },
  splitRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.row, borderWidth: 1.5, borderColor: '#141c2c', borderRadius: 14, padding: 14, marginBottom: 8 },
  splitRowOn: { borderColor: C.lime, backgroundColor: 'rgba(163,230,53,0.09)' },
  splitName: { color: C.text, fontSize: 16, fontWeight: '800' },
  splitDesc: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#2a3550', alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: C.lime, borderColor: C.lime },
  radioTick: { color: '#0b1204', fontSize: 13, fontWeight: '800' },

  toast: {
    position: 'absolute', left: 20, right: 20, top: TOP - 6, zIndex: 80, backgroundColor: '#16210f',
    borderWidth: 1, borderColor: 'rgba(163,230,53,0.7)', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16,
  },
  toastTxt: { color: C.text, fontWeight: '800', fontSize: 14, textAlign: 'center' },

  onb: { ...StyleSheet.absoluteFillObject, backgroundColor: C.bg, zIndex: 20 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 28 },
  dotI: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#1f2a40' },
  logoSm: { width: 56, height: 56, borderRadius: 16, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  logoSmTxt: { color: '#0b1204', fontSize: 22, fontWeight: '900' },
  onbTitle: { color: C.text, fontSize: 32, fontWeight: '800', lineHeight: 38 },
  onbSub: { color: C.muted, fontSize: 15, marginTop: 8, marginBottom: 22, lineHeight: 21 },
  onbInput: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 18, color: C.text, fontSize: 20, fontWeight: '700' },
  onbLink: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  onbLinkTxt: { color: C.muted, fontWeight: '700', fontSize: 14 },

  tabs: {
    position: 'absolute', left: 12, right: 12, bottom: Platform.OS === 'ios' ? 28 : 16,
    flexDirection: 'row', padding: 8, backgroundColor: 'rgba(16,23,37,0.96)',
    borderWidth: 1, borderColor: C.line, borderRadius: 26,
  },
  tabPill: { position: 'absolute', left: 8, top: 8, bottom: 8, borderRadius: 20, backgroundColor: C.lime },
  tab: { paddingVertical: 12, alignItems: 'center' },
  tabTxt: { color: C.muted, fontWeight: '800', fontSize: 13 },
  tabTxtOn: { color: '#0b1204' },

  splash: { ...StyleSheet.absoluteFillObject, zIndex: 100, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  logo: { width: 74, height: 74, borderRadius: 20, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', marginBottom: 26 },
  logoTxt: { color: '#0b1204', fontSize: 30, fontWeight: '900' },
  splashT1: { color: C.text, fontSize: 42, fontWeight: '800' },
  splashT2: { color: C.lime, fontSize: 42, fontWeight: '800', marginTop: -4 },
  splashSub: { color: C.muted, fontSize: 16, textAlign: 'center', marginTop: 18, lineHeight: 23 },
});
