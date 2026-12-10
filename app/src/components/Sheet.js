import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { styles } from '../styles';
import { USE_NATIVE_DRIVER } from './animation';

export function Sheet({ visible, onClose, children }) {
  const { height } = useWindowDimensions();
  const slide = useAnimatedValue(0);
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (visible) {
      Animated.timing(slide, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    } else {
      Animated.timing(slide, {
        toValue: 0,
        duration: 200,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, slide]);
  if (!mounted) return null;
  return (
    <View style={styles.sheetRoot}>
      <Animated.View style={[styles.backdrop, { opacity: slide }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            transform: [
              { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) },
            ],
          },
        ]}
      >
        <View style={styles.grab} />
        {children}
      </Animated.View>
    </View>
  );
}
