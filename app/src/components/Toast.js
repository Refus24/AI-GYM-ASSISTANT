import React, { useEffect } from 'react';
import { Animated, Text, useAnimatedValue } from 'react-native';
import { styles } from '../styles';
import { USE_NATIVE_DRIVER } from './animation';

export function Toast({ toast }) {
  const slide = useAnimatedValue(0);
  const toastKey = toast ? toast.key : null; // a new key means a new message to show
  useEffect(() => {
    if (toastKey === null) return;
    slide.setValue(0);
    Animated.sequence([
      Animated.timing(slide, { toValue: 1, duration: 220, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.delay(2000),
      Animated.timing(slide, { toValue: 0, duration: 260, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [toastKey, slide]);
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
