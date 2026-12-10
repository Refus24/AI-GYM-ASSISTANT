import React, { useEffect, useRef } from 'react';
import { Animated, Text } from 'react-native';
import { s } from '../styles';
import { C } from '../theme';
import { PressableScale } from './animation';

export function Pill({ label, on, onPress, flex = true }) {
  const col = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(col, { toValue: on ? 1 : 0, duration: 220, useNativeDriver: false }).start();
  }, [on]);
  return (
    <PressableScale onPress={onPress} wrapStyle={flex ? { flex: 1 } : undefined} to={0.93}>
      <Animated.View
        style={[s.pill, {
          backgroundColor: col.interpolate({ inputRange: [0, 1], outputRange: [C.bg, C.lime] }),
          borderColor: col.interpolate({ inputRange: [0, 1], outputRange: [C.line, C.lime] }),
        }]}
      >
        <Text style={[s.pillTxt, on && { color: '#0b1204' }]} numberOfLines={1}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}
