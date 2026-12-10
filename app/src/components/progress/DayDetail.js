import React from 'react';
import { Animated, Text, View } from 'react-native';
import { DAY_NAMES, SPLIT_DESC } from '../../constants';
import { titleOf } from '../../domain/plan';
import { dayCalories, daySets, dayStatus, dayVolume } from '../../domain/stats';
import { s } from '../../styles';
import { C } from '../../theme';
import { fmtInt, hm, kgText } from '../../utils/format';
import { usePop } from '../animation';

export function DayDetail({ week, idx, isCurrent, todayIdx }) {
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
