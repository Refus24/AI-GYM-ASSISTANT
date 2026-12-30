import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { AiBanner } from '../components/AiBanner';
import { PressableScale, Reveal } from '../components/animation';
import { Header } from '../components/Header';
import { StatChip } from '../components/StatChip';
import { DayStrip } from '../components/workout/DayStrip';
import { ExerciseClosed, ExerciseOpen } from '../components/workout/ExerciseCard';
import { workoutBanner } from '../domain/banner';
import { titleOf } from '../domain/plan';
import { daySets, dayVolume } from '../domain/stats';
import { useCoach } from '../hooks/useCoach';
import { styles } from '../styles';
import { colors } from '../theme';
import { fmtInt, hm } from '../utils/format';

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
  onGoDay,
  letter,
  photo,
  onAvatar,
  streak,
  onAi,
  weeks,
  todayIdx,
  onResetTimer,
  onAddExercise,
  onRemoveExercise,
  onReplaceExercise,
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
  const coachStatus = useCoach({
    day,
    exercise: current,
    weekNo,
    todayIdx,
    weeks,
    profile,
    onAi,
  });
  const banner = workoutBanner({ day, exercise: current, profile, streak, volume });

  return (
    <>
      <Header
        kicker={`${dayName} · Week ${weekNo}`}
        title={titleOf(day.split)}
        letter={letter}
        photo={photo}
        onAvatar={onAvatar}
        onTitle={onTitle}
        active={active}
      />
      <DayStrip days={weeks[weeks.length - 1].days} todayIdx={todayIdx} onSelect={onGoDay} />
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
              <ExerciseOpen
                ex={e}
                index={i}
                onChange={(ne) => setEx(i, ne)}
                profile={profile}
                coachStatus={i === currentIdx ? coachStatus : null}
                onRemove={day.finished ? null : () => onRemoveExercise(i)}
                onReplace={day.finished ? null : () => onReplaceExercise(e.name)}
              />
            ) : (
              <ExerciseClosed ex={e} index={i} onPress={() => setOpen(i)} />
            )}
          </Reveal>
        ))}

      {!rest && !day.finished && (
        <Reveal active={active} delay={200}>
          <PressableScale
            onPress={onAddExercise}
            style={[styles.buttonGhost, { marginBottom: 10 }]}
          >
            <Text style={styles.buttonGhostText}>+ Add exercise</Text>
          </PressableScale>
        </Reveal>
      )}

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
        </View>
        <View style={[styles.buttonRow, { marginTop: 10 }]}>
          <PressableScale
            onPress={() => onGoDay(todayIdx - 1)}
            wrapStyle={{ flex: 1, opacity: todayIdx === 0 ? 0.4 : 1 }}
            to={0.96}
            style={styles.buttonGhost}
          >
            <Text style={styles.buttonGhostText}>‹ Previous day</Text>
          </PressableScale>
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
          Tap Mon-Sun at the top to jump to a day. &ldquo;Next day&rdquo; is a demo button: it moves
          the calendar forward, and skipping a training day resets the streak.
        </Text>
      </Reveal>
    </>
  );
}
