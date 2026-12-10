import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { DAY_SHORT } from '../../constants';
import { dayStatus } from '../../domain/stats';
import { s } from '../../styles';
import { C } from '../../theme';
import { useTween } from '../animation';

export function WeekDays({ active, week, isCurrent, todayIdx, sel, onSelect }) {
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
