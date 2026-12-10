import React, { useEffect } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { USE_NATIVE_DRIVER, useAnimatedValue } from '../components/animation';
import { styles } from '../styles';

// Animated title card shown while the saved data loads.

export function Splash({ onDone }) {
  const anim = useAnimatedValue(0);
  const out = useAnimatedValue(1);
  useEffect(() => {
    Animated.sequence([
      Animated.timing(anim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.delay(900),
      Animated.timing(out, { toValue: 0, duration: 450, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- plays once when the app opens
  }, [anim, out]);
  return (
    <Animated.View style={[styles.splash, { opacity: out }]} pointerEvents="none">
      <Animated.View
        style={{
          alignItems: 'center',
          opacity: anim,
          transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
        }}
      >
        <View style={styles.logo}>
          <Text style={styles.logoText}>AI</Text>
        </View>
        <Text style={styles.splashTitle1}>AI Gym</Text>
        <Text style={styles.splashTitle2}>Assistant</Text>
        <Text style={styles.splashSub}>
          Your workouts, progress and meals, with a clear next step.
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
