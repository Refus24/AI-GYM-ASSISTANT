import React from 'react';
import { Animated, Text } from 'react-native';
import { s } from '../styles';
import { usePop } from './animation';

export function AiBanner({ label, title, sub }) {
  const pop = usePop(label + title + sub);
  return (
    <Animated.View style={[s.ai, { transform: [{ scale: pop }] }]}>
      <Text style={s.aiLab}>{label}</Text>
      <Text style={s.aiTitle}>{title}</Text>
      {!!sub && <Text style={s.aiSub}>{sub}</Text>}
    </Animated.View>
  );
}
