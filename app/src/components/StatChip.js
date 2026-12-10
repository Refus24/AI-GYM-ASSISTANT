import React from 'react';
import { Text, View } from 'react-native';
import { s } from '../styles';
import { C } from '../theme';
import { PressableScale } from './animation';

/* ---------- 0 · Workout ---------- */

export function StatChip({ label, children, onPress, hot }) {
  const inner = (
    <View style={[s.chip, hot && { borderColor: C.lime }]}>
      <Text style={s.chipK}>{label}</Text>
      {children}
    </View>
  );
  return onPress
    ? <PressableScale onPress={onPress} wrapStyle={{ flex: 1 }} to={0.96}>{inner}</PressableScale>
    : <View style={{ flex: 1 }}>{inner}</View>;
}
