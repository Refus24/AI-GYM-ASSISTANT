import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, useWindowDimensions } from 'react-native';
import { s } from '../styles';
import { ND } from './animation';

export function Sheet({ visible, onClose, children }) {
  const { height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (visible) {
      Animated.timing(t, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 200, useNativeDriver: ND }).start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible]);
  if (!mounted) return null;
  return (
    <View style={s.sheetRoot}>
      <Animated.View style={[s.backdrop, { opacity: t }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View style={[s.sheet, { transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }]}>
        <View style={s.grab} />
        {children}
      </Animated.View>
    </View>
  );
}
