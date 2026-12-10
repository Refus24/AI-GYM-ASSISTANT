import React, { useEffect, useRef } from 'react';
import { Animated, Text } from 'react-native';
import { s } from '../styles';
import { ND } from './animation';

export function Toast({ toast }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    t.setValue(0);
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 220, useNativeDriver: ND }),
      Animated.delay(2000),
      Animated.timing(t, { toValue: 0, duration: 260, useNativeDriver: ND }),
    ]).start();
  }, [toast && toast.key]);
  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[s.toast, { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }]}
    >
      <Text style={s.toastTxt}>{toast.msg}</Text>
    </Animated.View>
  );
}
