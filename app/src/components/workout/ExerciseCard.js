import React from 'react';
import { Text, View } from 'react-native';
import { styles } from '../../styles';
import { exerciseFeedback } from '../../domain/feedback';
import { colors } from '../../theme';
import { kgText } from '../../utils/format';
import { PressableScale } from '../animation';
import { SetRow } from './SetRow';

const TONE = { good: colors.lime, hold: colors.text, drop: colors.red, wait: colors.text };

// Feedback under the sets once all are ticked: the AI coach's explanation, or the plan's rule.
function ExerciseFeedback({ ex, profile, status }) {
  const fb = exerciseFeedback(ex, profile, status);
  return (
    <View style={[styles.card, { marginTop: 12, marginBottom: 0, padding: 12 }]}>
      <Text style={styles.aiLabel}>{fb.label}</Text>
      <Text style={[styles.exerciseName, { color: TONE[fb.tone] || colors.text, marginTop: 4 }]}>
        {fb.headline}
      </Text>
      {fb.lines.map((line) => (
        <Text key={line} style={[styles.mealDesc, { marginTop: 6 }]}>
          • {line}
        </Text>
      ))}
      {!!fb.next && <Text style={[styles.hint, { textAlign: 'left' }]}>{fb.next}</Text>}
    </View>
  );
}

export function ExerciseOpen({ ex, index, onChange, profile, coachStatus, onRemove, onReplace }) {
  const doneN = ex.rows.filter((r) => r.done).length;
  const all = doneN === ex.rows.length;
  const setRow = (i, nr) => onChange({ ...ex, rows: ex.rows.map((r, k) => (k === i ? nr : r)) });
  // Each set keeps the reps the user really did (row.reps). It starts at the target (ex.reps),
  // so a user who does exactly the plan only ticks the box. The AI reads these numbers.
  const repsOf = (r) => r.reps ?? ex.reps;
  const changeReps = (i, d) =>
    setRow(i, { ...ex.rows[i], reps: Math.min(30, Math.max(0, repsOf(ex.rows[i]) + d)) });
  return (
    <View style={styles.card}>
      <View style={styles.exerciseHeader}>
        <Text style={[styles.exerciseName, { flex: 1 }]} numberOfLines={1}>
          {index + 1}. {ex.name}
        </Text>
        <Text style={[styles.exerciseCount, doneN > 0 && { color: colors.lime }]}>
          {all ? `${doneN}/${ex.rows.length} DONE` : `${doneN}/${ex.rows.length} SETS`}
        </Text>
      </View>
      <View style={styles.columnRow}>
        <Text style={[styles.columnHeader, { width: 26, textAlign: 'left' }]}>SET</Text>
        <Text style={[styles.columnHeader, { flex: 1 }]}>WEIGHT</Text>
        <Text style={[styles.columnHeader, { width: 64 }]}>REPS</Text>
        <Text style={[styles.columnHeader, { width: 40 }]}>DONE</Text>
      </View>
      {ex.rows.map((r, i) => (
        <SetRow
          key={i}
          index={i}
          row={r}
          reps={repsOf(r)}
          step={ex.step}
          onChange={(nr) => setRow(i, nr)}
          onReps={(d) => changeReps(i, d)}
        />
      ))}
      <View style={styles.setButtons}>
        <PressableScale
          wrapStyle={{ flex: 1 }}
          style={[styles.setButton, ex.rows.length <= 1 && { opacity: 0.35 }]}
          to={0.95}
          onPress={() => ex.rows.length > 1 && onChange({ ...ex, rows: ex.rows.slice(0, -1) })}
        >
          <Text style={styles.setButtonText}>− Remove set</Text>
        </PressableScale>
        <PressableScale
          wrapStyle={{ flex: 1 }}
          style={[styles.setButton, styles.setButtonAdd]}
          to={0.95}
          onPress={() =>
            onChange({
              ...ex,
              rows: ex.rows.concat({ kg: ex.rows[ex.rows.length - 1].kg, done: false }),
            })
          }
        >
          <Text style={[styles.setButtonText, { color: '#0b1204' }]}>+ Add set</Text>
        </PressableScale>
      </View>
      <Text style={styles.hint}>
        Target: {ex.reps} reps. Log what you really did: tap to raise, hold to lower.
      </Text>
      {all && profile && <ExerciseFeedback ex={ex} profile={profile} status={coachStatus} />}
      {doneN === 0 && onRemove && onReplace && (
        <View style={styles.setButtons}>
          <PressableScale
            wrapStyle={{ flex: 1 }}
            style={styles.setButton}
            to={0.95}
            onPress={onReplace}
          >
            <Text style={styles.setButtonText}>⇄ Replace</Text>
          </PressableScale>
          <PressableScale
            wrapStyle={{ flex: 1 }}
            style={styles.setButton}
            to={0.95}
            onPress={onRemove}
          >
            <Text style={styles.setButtonText}>Remove today</Text>
          </PressableScale>
        </View>
      )}
    </View>
  );
}

export function ExerciseClosed({ ex, index, onPress }) {
  const doneN = ex.rows.filter((r) => r.done).length;
  return (
    <PressableScale onPress={onPress} to={0.98} style={styles.exerciseClosed}>
      <View style={styles.exerciseNumber}>
        <Text style={styles.exerciseNumberText}>{index + 1}</Text>
      </View>
      <Text style={styles.exerciseClosedName} numberOfLines={1}>
        {ex.name}
      </Text>
      <Text style={styles.exerciseClosedMeta}>
        {ex.rows.length} × {ex.reps} · {kgText(ex.rows[0].kg)} kg
      </Text>
      <Text style={[styles.exerciseClosedCount, doneN > 0 && { color: colors.lime }]}>
        {doneN}/{ex.rows.length}
      </Text>
    </PressableScale>
  );
}
