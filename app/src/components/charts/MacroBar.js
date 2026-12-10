import React from 'react';
import { Animated, Text, View } from 'react-native';
import { styles } from '../../styles';
import { useTween } from '../animation';

export function MacroBar({ label, value, goal, color, active, delay = 0 }) {
  const progress = useTween((value / goal) * 100, active, 1000, delay);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={styles.macroTop}>
        <Text style={styles.macroName}>{label}</Text>
        <Text style={styles.macroValue}>
          {value} / {goal} g
        </Text>
      </View>
      <View style={styles.macroTrack}>
        <Animated.View
          style={{
            height: '100%',
            borderRadius: 6,
            backgroundColor: color,
            width: progress.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%'],
              extrapolate: 'clamp',
            }),
          }}
        />
      </View>
    </View>
  );
}
