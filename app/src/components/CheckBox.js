import React, { useEffect, useRef } from 'react';
import { Animated, Text } from 'react-native';
import { styles } from '../styles';
import { colors } from '../theme';
import { PressableScale } from './animation';

export function CheckBox({ on, onPress, size = 44 }) {
  const col = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(col, { toValue: on ? 1 : 0, duration: 220, useNativeDriver: false }).start();
  }, [on]);
  return (
    <PressableScale onPress={onPress} to={0.86}>
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: 12,
          borderWidth: 1.5,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: col.interpolate({
            inputRange: [0, 1],
            outputRange: [colors.bg, colors.lime],
          }),
          borderColor: col.interpolate({
            inputRange: [0, 1],
            outputRange: ['#2a3550', colors.lime],
          }),
        }}
      >
        <Text style={styles.checkText}>{on ? '✓' : ''}</Text>
      </Animated.View>
    </PressableScale>
  );
}
