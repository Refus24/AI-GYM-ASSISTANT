import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { fmtInt } from '../../utils/format';
import { AnimatedCircle, CountUp, useTween } from '../animation';

export function Ring({ active, value, goal, size = 168, stroke = 15 }) {
  const progress = useTween(1, active, 1300);
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const frac = Math.min(1, value / goal);
  const center = size / 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width={size}
        height={size}
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}
      >
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke="#0b111d"
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.lime}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={[circ, circ]}
          strokeDashoffset={progress.interpolate({
            inputRange: [0, 1],
            outputRange: [circ, circ * (1 - frac)],
          })}
        />
      </Svg>
      <CountUp value={value} active={active} style={styles.ringNumber} />
      <Text style={styles.ringSub}>of {fmtInt(goal)} kcal</Text>
    </View>
  );
}
