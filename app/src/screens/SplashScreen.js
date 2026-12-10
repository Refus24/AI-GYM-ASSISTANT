import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { ND } from '../components/animation';
import { s } from '../styles';

/* ---------- splash (the video's title card) ---------- */

export function Splash({ onDone }) {
  const v = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
      Animated.delay(900),
      Animated.timing(out, { toValue: 0, duration: 450, useNativeDriver: ND }),
    ]).start(() => onDone());
  }, []);
  return (
    <Animated.View style={[s.splash, { opacity: out }]} pointerEvents="none">
      <Animated.View style={{ alignItems: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
        <View style={s.logo}><Text style={s.logoTxt}>AI</Text></View>
        <Text style={s.splashT1}>AI Gym</Text>
        <Text style={s.splashT2}>Assistant</Text>
        <Text style={s.splashSub}>Your workouts, progress and meals, with a clear next step.</Text>
      </Animated.View>
    </Animated.View>
  );
}
