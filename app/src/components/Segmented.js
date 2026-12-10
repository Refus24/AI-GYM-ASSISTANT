import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { styles } from '../styles';
import { USE_NATIVE_DRIVER } from './animation';

export function Segmented({ options, value, onChange }) {
  const [width, setWidth] = useState(0);
  const idx = Math.max(0, options.indexOf(value));
  const slide = useRef(new Animated.Value(0)).current;
  const segW = width / options.length;
  useEffect(() => {
    Animated.spring(slide, {
      toValue: idx * segW,
      bounciness: 8,
      speed: 14,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [idx, segW]);
  return (
    <View style={styles.segmented} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 8)}>
      {width > 0 && (
        <Animated.View
          style={[styles.segmentedPill, { width: segW, transform: [{ translateX: slide }] }]}
        />
      )}
      {options.map((o) => (
        <Pressable key={o} style={styles.segmentedButton} onPress={() => onChange(o)}>
          <Text
            style={[styles.segmentedText, o === value && { color: '#0b1204' }]}
            numberOfLines={1}
          >
            {o}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
