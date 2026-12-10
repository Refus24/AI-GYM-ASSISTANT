import React from 'react';
import { Text, View } from 'react-native';
import { styles } from '../styles';
import { colors } from '../theme';
import { PressableScale } from './animation';

export function StatChip({ label, children, onPress, hot }) {
  const inner = (
    <View style={[styles.chip, hot && { borderColor: colors.lime }]}>
      <Text style={styles.chipLabel}>{label}</Text>
      {children}
    </View>
  );
  return onPress ? (
    <PressableScale onPress={onPress} wrapStyle={{ flex: 1 }} to={0.96}>
      {inner}
    </PressableScale>
  ) : (
    <View style={{ flex: 1 }}>{inner}</View>
  );
}
