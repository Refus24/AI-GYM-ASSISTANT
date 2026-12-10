import React from 'react';
import { Text, View } from 'react-native';
import { s } from '../../styles';
import { C } from '../../theme';
import { kgText } from '../../utils/format';
import { PressableScale } from '../animation';
import { SetRow } from './SetRow';

export function ExerciseOpen({ ex, index, onChange }) {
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

export function ExerciseClosed({ ex, index, onPress }) {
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
