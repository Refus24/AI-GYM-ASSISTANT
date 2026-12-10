import React from 'react';
import { Animated, Text, View } from 'react-native';
import { DAY_NAMES, SPLIT_DESC } from '../../constants';
import { titleOf } from '../../domain/plan';
import { dayCalories, daySets, dayStatus, dayVolume } from '../../domain/stats';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { fmtInt, hm, kgText } from '../../utils/format';
import { usePop } from '../animation';

export function DayDetail({ week, idx, isCurrent, todayIdx }) {
  const d = week.days[idx];
  const status = dayStatus(week, idx, isCurrent, todayIdx);
  const sets = daySets(d);
  const stColor =
    status === 'Done'
      ? colors.lime
      : status === 'Missed'
        ? colors.red
        : status === 'Today'
          ? colors.lime
          : colors.muted;
  const kcal = dayCalories(week.n, idx);
  const pop = usePop(`${week.n}-${idx}-${status}`, 0.97);
  return (
    <Animated.View style={[styles.card, { marginBottom: 0, transform: [{ scale: pop }] }]}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.exerciseName}>
            {DAY_NAMES[idx]} · {titleOf(d.split)}
          </Text>
          <Text style={styles.dayWeek}>Week {week.n}</Text>
        </View>
        <Text style={[styles.statusTag, { color: stColor, borderColor: stColor }]}>
          {status.toUpperCase()}
        </Text>
      </View>
      {d.split === 'Rest' && (
        <Text style={styles.hint}>Rest day. Recovery is part of the plan.</Text>
      )}
      {d.split !== 'Rest' && !d.ex && (
        <Text style={[styles.hint, { textAlign: 'left' }]}>
          Planned: {SPLIT_DESC[d.split]}. Exercises appear when the day starts.
        </Text>
      )}
      {d.split !== 'Rest' && status === 'Missed' && !d.ex && null}
      {(d.ex || []).map((e, i) => {
        const kgs = e.rows.map((r) => kgText(r.kg));
        const same = kgs.every((k) => k === kgs[0]);
        const doneN = e.rows.filter((r) => r.done).length;
        return (
          <View key={i} style={[styles.detailRow, i === 0 && { borderTopWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailName}>{e.name}</Text>
              <Text style={styles.detailSub}>
                {same
                  ? `${e.rows.length} × ${e.reps} @ ${kgs[0]} kg`
                  : `${kgs.join(' / ')} kg × ${e.reps}`}
              </Text>
            </View>
            <Text style={[styles.detailCount, doneN === e.rows.length && { color: colors.lime }]}>
              {doneN}/{e.rows.length}
            </Text>
          </View>
        );
      })}
      {d.split !== 'Rest' && (
        <View style={styles.detailTotals}>
          <View style={styles.detailTotal}>
            <Text style={styles.detailTotalValue}>{fmtInt(dayVolume(d))}</Text>
            <Text style={styles.detailTotalLabel}>KG VOLUME</Text>
          </View>
          <View style={styles.detailTotal}>
            <Text style={styles.detailTotalValue}>
              {sets.done}/{sets.total}
            </Text>
            <Text style={styles.detailTotalLabel}>SETS</Text>
          </View>
          <View style={styles.detailTotal}>
            <Text style={styles.detailTotalValue}>{hm(d.secs)}</Text>
            <Text style={styles.detailTotalLabel}>TIME</Text>
          </View>
          <View style={styles.detailTotal}>
            <Text style={styles.detailTotalValue}>{fmtInt(kcal)}</Text>
            <Text style={styles.detailTotalLabel}>KCAL</Text>
          </View>
        </View>
      )}
    </Animated.View>
  );
}
