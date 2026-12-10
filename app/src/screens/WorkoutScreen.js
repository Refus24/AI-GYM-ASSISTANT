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
import { styles } from '../styles';
import { colors } from '../theme';
import { fmtInt, hm, kgText } from '../utils/format';

export function Workout({
  active,
  day,
  dayName,
  weekNo,
  profile,
  seconds,
  running,
  toggleTimer,
  setEx,
  onTitle,
  onFinish,
  onNext,
  letter,
  onAvatar,
  streak,
  onAi,
  weeks,
  todayIdx,
  onResetTimer,
}) {
  const [open, setOpen] = useState(0);
  // open the first exercise again when the day's workout changes (adjust state during render, no effect)
  const [openFor, setOpenFor] = useState(day.split);
  if (openFor !== day.split) {
    setOpenFor(day.split);
    setOpen(0);
  }
  const ex = day.ex || [];
  const rest = day.split === 'Rest';
  const sets = daySets(day);
  const volume = dayVolume(day);
  const currentIdx = Math.min(open, Math.max(0, ex.length - 1));
  const current = ex[currentIdx];
  const tried = useRef(new Set());
  const allSetsDone =
    !!current &&
    !rest &&
    !day.finished &&
    current.rows.length > 0 &&
    current.rows.every((r) => r.done);
  const currentKg = current ? Math.max(...current.rows.map((r) => r.kg)) : 0;
  useEffect(() => {
    if (!allSetsDone || (current.ai && current.ai.for === currentKg)) return;
    const key = `${day.split}-${current.name}-${currentKg}-${weekNo}`;
    if (tried.current.has(key)) return;
    tried.current.add(key);
    const today = (weekNo - 1) * 7 + (todayIdx || 0);
    api
      .recommend({
        exercise: current.name,
        weight_kg: currentKg,
        reps: current.rows.filter((r) => r.done && r.kg === currentKg).map(() => current.reps),
        sets_planned: current.rows.length,
        rep_min: Math.max(1, current.reps - 2),
        rep_max: current.reps,
        day: today,
        history: exHistory(weeks || [], current.name, today),
        profile: {
          sex: profile.sex,
          age: parseFloat(profile.age) || 25,
          body_kg: parseFloat(profile.weight) || 75,
          level: profile.level,
          goal: profile.goal,
        },
      })
      .then((r) => {
        if (r.ok && r.data && r.data.suggested_weight !== undefined) {
          onAi(currentIdx, {
            for: currentKg,
            action: r.data.action,
            suggested_weight: r.data.suggested_weight,
            source: r.data.source,
            reason: r.data.llm || r.data.reason,
          });
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ask the coach once when the last set of an exercise is ticked
  }, [allSetsDone, currentKg, current && current.name]);

  let banner;
  if (rest) {
    banner = {
      label: 'REST DAY',
      title: 'Recovery is part of the plan',
      sub: 'Sleep, protein and a walk. Your streak is safe today.',
    };
  } else if (day.finished) {
    banner = {
      label: 'WORKOUT SAVED',
      title: `Streak: ${streak} days`,
      sub: `${fmtInt(volume)} kg lifted. Tap Next day when you are ready.`,
    };
  } else if (current) {
    const maxW = Math.max(...current.rows.map((r) => r.kg));
    const doneN = current.rows.filter((r) => r.done).length;
    const allDone = doneN === current.rows.length;
    if (allDone && current.ai && current.ai.for === maxW) {
      const coach = current.ai;
      banner = {
        label: `AI MODEL · ${String(coach.source || '').toUpperCase()}`,
        title:
          coach.action === 'increase'
            ? `Next time: ${kgText(coach.suggested_weight)} kg`
            : coach.action === 'decrease'
              ? `Next time: drop to ${kgText(coach.suggested_weight)} kg`
              : `Next time: keep ${kgText(maxW)} kg`,
        sub: coach.reason,
      };
    } else if (allDone) {
      banner = {
        label: 'ALL SETS CHECKED',
        title: `Next time: add ${current.step || STEP} kg`,
        sub: 'All sets done. An unchecked set would mean: keep the weight.',
      };
    } else if (maxW > current.sug) {
      banner = {
        label: 'KEEP GOING',
        title: `${kgText(maxW)} kg is above plan`,
        sub: 'Heavier than suggested. Keep your form, keep going.',
      };
    } else if (maxW < current.sug) {
      banner = {
        label: 'LIGHTER THAN PLAN',
        title: `${kgText(maxW)} kg is below plan`,
        sub: `The plan says ${kgText(current.sug)} kg. Fine for a deload or a tough day. Add weight once every set feels easy.`,
      };
    } else if (doneN > 0) {
      banner = {
        label: 'ON PLAN',
        title: `Keep ${kgText(maxW)} kg`,
        sub: `${doneN} of ${current.rows.length} sets done. Hit ${current.reps} reps on every set to earn +${current.step || STEP} kg next time.`,
      };
    } else {
      banner = {
        label: 'AI SUGGESTS',
        title: `Start at ${kgText(current.sug)} kg × ${current.reps}`,
        sub:
          current.name === BENCH
            ? `Beginner: ${benchKg(profile, 'Beginner')} kg. Your level: ${benchKg(profile)} kg.`
            : `${current.name}. ${current.prev === null ? 'First time on your plan.' : `Last time: ${kgText(current.prev)} kg.`}`,
      };
    }
  }

  return (
    <>
      <Header
        kicker={`${dayName} · Week ${weekNo}`}
        title={titleOf(day.split)}
        letter={letter}
        onAvatar={onAvatar}
        onTitle={onTitle}
        active={active}
      />
      {!!banner && (
        <Reveal active={active} delay={80} style={{ marginBottom: 12 }}>
          <AiBanner {...banner} />
        </Reveal>
      )}

      {!rest && (
        <Reveal active={active} delay={120} style={styles.chipRow}>
          <StatChip label="VOLUME">
            <Text style={styles.chipValue}>
              {fmtInt(volume)}
              <Text style={styles.chipUnit}> kg</Text>
            </Text>
          </StatChip>
          <StatChip label="SETS">
            <Text style={styles.chipValue}>
              {sets.done}
              <Text style={styles.chipUnit}>/{sets.total}</Text>
            </Text>
          </StatChip>
          <StatChip label="TIME" onPress={toggleTimer} hot={running}>
            <Text style={styles.chipValue}>{hm(seconds)}</Text>
            <Text style={[styles.chipSub, running && { color: colors.lime }]}>
              {running ? '❚❚ tap to pause' : '▶ tap to start'}
            </Text>
          </StatChip>
        </Reveal>
      )}
      {!rest && seconds > 0 && !running && (
        <PressableScale
          onPress={onResetTimer}
          style={[styles.buttonGhost, { marginBottom: 12, paddingVertical: 8 }]}
        >
          <Text style={styles.buttonGhostText}>Reset timer</Text>
        </PressableScale>
      )}

      {rest && (
        <Reveal active={active} delay={140} style={styles.card}>
          <Text style={styles.exerciseName}>Nothing to log today</Text>
          <Text style={[styles.hint, { textAlign: 'left', marginTop: 6 }]}>
            Want to train anyway? Pick a workout for today and it will appear here.
          </Text>
          <PressableScale onPress={onTitle} style={[styles.buttonGhost, { marginTop: 12 }]}>
            <Text style={styles.buttonGhostText}>Choose a workout</Text>
          </PressableScale>
        </Reveal>
      )}

      {!rest &&
        ex.map((e, i) => (
          <Reveal key={e.name + i} active={active} delay={160 + i * 60}>
            {open === i ? (
              <ExerciseOpen ex={e} index={i} onChange={(ne) => setEx(i, ne)} />
            ) : (
              <ExerciseClosed ex={e} index={i} onPress={() => setOpen(i)} />
            )}
          </Reveal>
        ))}

      <Reveal active={active} delay={240} style={{ marginTop: 6 }}>
        <View style={styles.buttonRow}>
          {!rest && (
            <PressableScale
              onPress={onFinish}
              wrapStyle={{ flex: 1.5 }}
              to={0.96}
              style={[styles.buttonPrimary, day.finished && styles.buttonSaved]}
            >
              <Text style={[styles.buttonPrimaryText, day.finished && { color: colors.lime }]}>
                {day.finished ? 'Saved ✓' : 'Finish workout'}
              </Text>
            </PressableScale>
          )}
          <PressableScale
            onPress={onNext}
            wrapStyle={{ flex: 1 }}
            to={0.96}
            style={styles.buttonGhost}
          >
            <Text style={styles.buttonGhostText}>Next day ›</Text>
          </PressableScale>
        </View>
        <Text style={styles.hint}>
          {
            'Demo: "Next day" moves the calendar forward. Skip a training day and the streak resets.'
          }
        </Text>
      </Reveal>
    </>
  );
}
