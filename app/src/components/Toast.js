import React, { useEffect, useRef } from 'react';
import { Animated, Text } from 'react-native';
import { styles } from '../styles';
import { USE_NATIVE_DRIVER } from './animation';

export function Toast({ toast }) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    slide.setValue(0);
    Animated.sequence([
      Animated.timing(slide, { toValue: 1, duration: 220, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.delay(2000),
      Animated.timing(slide, { toValue: 0, duration: 260, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [toast && toast.key]);
  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        {
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) },
          ],
        },
      ]}
    >
      <Text style={styles.toastText}>{toast.msg}</Text>
    </Animated.View>
  );
}
