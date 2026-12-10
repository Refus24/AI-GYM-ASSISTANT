import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { s } from '../../styles';
import { C } from '../../theme';
import { useTween } from '../animation';

export function VolBar({ pct, label, top, sel, active, delay, onPress }) {
  const v = useTween(pct, active, 900, delay);
  return (
    <Pressable onPress={onPress} style={s.vbCol}>
      <Text style={[s.vbTop, sel && { color: C.lime }]}>{top}</Text>
      <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end' }}>
        <Animated.View
          style={{
            borderRadius: 7, backgroundColor: sel ? C.lime : 'rgba(163,230,53,0.28)',
            height: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
          }}
        />
      </View>
      <Text style={[s.vbLbl, sel && { color: C.lime, fontWeight: '800' }]}>{label}</Text>
    </Pressable>
  );
}
