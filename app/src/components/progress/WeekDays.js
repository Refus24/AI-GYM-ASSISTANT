import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { DAY_SHORT } from '../../constants';
import { dayStatus } from '../../domain/stats';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { useTween } from '../animation';

export function WeekDays({ active, week, isCurrent, todayIdx, sel, onSelect }) {
  const progress = useTween(1, active, 1100, 250);
  return (
    <View style={styles.daysRow}>
      {DAY_SHORT.map((d, i) => {
        const status = dayStatus(week, i, isCurrent, todayIdx);
        const start = i * 0.09;
        const scale = progress.interpolate({
          inputRange: [start, start + 0.3],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        });
        const isSel = sel === i;
        return (
          <Pressable
            key={i}
            onPress={() => onSelect(i)}
            style={{ alignItems: 'center' }}
            hitSlop={4}
          >
            <View
              style={[
                styles.dayCircle,
                isSel && { borderColor: colors.lime, borderWidth: 2 },
                status === 'Today' && { borderColor: colors.lime },
              ]}
            >
              {status === 'Done' && (
                <Animated.View
                  style={[styles.dayDone, { opacity: scale, transform: [{ scale: scale }] }]}
                >
                  <Text style={styles.dayCheck}>✓</Text>
                </Animated.View>
              )}
              {status === 'Missed' && (
                <Text style={[styles.dayCheck, { color: colors.red }]}>×</Text>
              )}
              {status === 'Rest day' && (
                <Text style={[styles.dayCheck, { color: colors.dim }]}>–</Text>
              )}
              {status === 'Today' && <View style={styles.todayDot} />}
            </View>
            <Text style={[styles.dayLabel, isSel && { color: colors.lime, fontWeight: '800' }]}>
              {d}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
