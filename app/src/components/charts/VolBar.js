import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { useTween } from '../animation';

export function VolBar({ pct, label, top, sel, active, delay, onPress }) {
  const progress = useTween(pct, active, 900, delay);
  return (
    <Pressable onPress={onPress} style={styles.volumeBarColumn}>
      <Text style={[styles.volumeBarTop, sel && { color: colors.lime }]}>{top}</Text>
      <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end' }}>
        <Animated.View
          style={{
            borderRadius: 7,
            backgroundColor: sel ? colors.lime : 'rgba(163,230,53,0.28)',
            height: progress.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%'],
              extrapolate: 'clamp',
            }),
          }}
        />
      </View>
      <Text style={[styles.volumeBarLabel, sel && { color: colors.lime, fontWeight: '800' }]}>
        {label}
      </Text>
    </Pressable>
  );
}
