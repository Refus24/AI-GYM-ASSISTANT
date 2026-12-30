import React, { useEffect } from 'react';
import { Animated, Text } from 'react-native';
import { styles } from '../styles';
import { colors } from '../theme';
import { PressableScale, useAnimatedValue } from './animation';

export function Pill({ label, on, onPress, flex = true }) {
  const col = useAnimatedValue(on ? 1 : 0);
  useEffect(() => {
    Animated.timing(col, { toValue: on ? 1 : 0, duration: 220, useNativeDriver: false }).start();
  }, [on, col]);
  return (
    <PressableScale onPress={onPress} wrapStyle={flex ? { flex: 1 } : undefined} to={0.93}>
      <Animated.View
        style={[
          styles.pill,
          !flex && { paddingHorizontal: 14 },
          {
            backgroundColor: col.interpolate({
              inputRange: [0, 1],
              outputRange: [colors.bg, colors.lime],
            }),
            borderColor: col.interpolate({
              inputRange: [0, 1],
              outputRange: [colors.line, colors.lime],
            }),
          },
        ]}
      >
        <Text style={[styles.pillText, on && { color: '#0b1204' }]} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
    </PressableScale>
  );
}
