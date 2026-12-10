import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { s } from '../styles';
import { ND } from './animation';

export function Segmented({ options, value, onChange }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.indexOf(value));
  const x = useRef(new Animated.Value(0)).current;
  const segW = w / options.length;
  useEffect(() => {
    Animated.spring(x, { toValue: idx * segW, bounciness: 8, speed: 14, useNativeDriver: ND }).start();
  }, [idx, segW]);
  return (
    <View style={s.seg} onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}>
      {w > 0 && <Animated.View style={[s.segPill, { width: segW, transform: [{ translateX: x }] }]} />}
      {options.map((o) => (
        <Pressable key={o} style={s.segBtn} onPress={() => onChange(o)}>
          <Text style={[s.segTxt, o === value && { color: '#0b1204' }]} numberOfLines={1}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}
