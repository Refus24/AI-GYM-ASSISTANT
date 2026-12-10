import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { AiBanner } from '../components/AiBanner';
import { PressableScale, Reveal } from '../components/animation';
import { Header } from '../components/Header';
import { StatChip } from '../components/StatChip';
import { ExerciseClosed, ExerciseOpen } from '../components/workout/ExerciseCard';
import { BENCH, STEP } from '../constants';
import { exHistory } from '../domain/history';
import { benchKg, titleOf } from '../domain/plan';
import { daySets, dayVolume } from '../domain/stats';
import { api } from '../services/api';
import { s } from '../styles';
import { C } from '../theme';
import { fmtInt, hm, kgText } from '../utils/format';

export function Workout({
  active, day, dayName, weekNo, profile, seconds, running, toggleTimer, setEx,
  onTitle, onFinish, onNext, letter, onAvatar, streak, onAi, weeks, todayIdx, onResetTimer,
}) {
  const [open, setOpen] = useState(0);
  // open the first exercise again when the day's workout changes (adjust state during render, no effect)
  const [openFor, setOpenFor] = useState(day.split);
  if (openFor !== day.split) { setOpenFor(day.split); setOpen(0); }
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
        <Text style={s.hint}>{'Demo: "Next day" moves the calendar forward. Skip a training day and the streak resets.'}</Text>
      </Reveal>
    </>
  );
}
