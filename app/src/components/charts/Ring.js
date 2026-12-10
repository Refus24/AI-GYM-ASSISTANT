import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { s } from '../../styles';
import { C } from '../../theme';
import { fmtInt } from '../../utils/format';
import { AnimatedCircle, CountUp, useTween } from '../animation';

/* ---------- 2 · Nutrition ---------- */

export function Ring({ active, value, goal, size = 168, stroke = 15 }) {
  const p = useTween(1, active, 1300);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const frac = Math.min(1, value / goal);
  const c = size / 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={c} cy={c} r={r} stroke="#0b111d" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={c} cy={c} r={r} stroke={C.lime} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={[circ, circ]}
          strokeDashoffset={p.interpolate({ inputRange: [0, 1], outputRange: [circ, circ * (1 - frac)] })}
        />
      </Svg>
      <CountUp value={value} active={active} style={s.ringNum} />
      <Text style={s.ringSub}>of {fmtInt(goal)} kcal</Text>
    </View>
  );
}
