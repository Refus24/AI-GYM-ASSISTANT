import React from 'react';
import { Animated, Text, View } from 'react-native';
import { s } from '../../styles';
import { useTween } from '../animation';

export function MacroBar({ label, value, goal, color, active, delay = 0 }) {
  const v = useTween((value / goal) * 100, active, 1000, delay);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={s.macTop}>
        <Text style={s.macName}>{label}</Text>
        <Text style={s.macVal}>{value} / {goal} g</Text>
      </View>
      <View style={s.macTrack}>
        <Animated.View
          style={{
            height: '100%', borderRadius: 6, backgroundColor: color,
            width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
          }}
        />
      </View>
    </View>
  );
}
