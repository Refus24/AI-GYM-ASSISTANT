import React from 'react';
import { Text, View } from 'react-native';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { kgText } from '../../utils/format';
import { PressableScale } from '../animation';
import { SetRow } from './SetRow';

export function ExerciseOpen({ ex, index, onChange }) {
  const doneN = ex.rows.filter((r) => r.done).length;
  const all = doneN === ex.rows.length;
  const setRow = (i, nr) => onChange({ ...ex, rows: ex.rows.map((r, k) => (k === i ? nr : r)) });
  const reps = (d) => onChange({ ...ex, reps: Math.min(20, Math.max(1, ex.reps + d)) });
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
          reps={ex.reps}
          step={ex.step}
          onChange={(nr) => setRow(i, nr)}
          onReps={reps}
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
      <Text style={styles.hint}>Tap the reps to raise them, hold to lower them.</Text>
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
