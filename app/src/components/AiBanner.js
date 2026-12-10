import React from 'react';
import { Animated, Text } from 'react-native';
import { styles } from '../styles';
import { usePop } from './animation';

export function AiBanner({ label, title, sub }) {
  const pop = usePop(label + title + sub);
  return (
    <Animated.View style={[styles.ai, { transform: [{ scale: pop }] }]}>
      <Text style={styles.aiLabel}>{label}</Text>
      <Text style={styles.aiTitle}>{title}</Text>
      {!!sub && <Text style={styles.aiSub}>{sub}</Text>}
    </Animated.View>
  );
}
