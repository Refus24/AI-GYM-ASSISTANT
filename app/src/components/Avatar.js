// The round picture of the user: their photo, or the first letter of their name.
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../theme';

export function Avatar({ letter, photo, size = 38, ring = false }) {
  const inner = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ width: size, height: size }}
          accessibilityLabel="Profile picture"
        />
      ) : (
        <Letter letter={letter} size={size} />
      )}
    </View>
  );
  if (!ring) return inner;
  return (
    <View
      style={{
        padding: 4,
        borderRadius: (size + 16) / 2,
        borderWidth: 2,
        borderColor: 'rgba(163,230,53,0.55)',
      }}
    >
      {inner}
    </View>
  );
}

function Letter({ letter, size }) {
  return (
    <>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="av" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.lime} />
            <Stop offset="1" stopColor={colors.cyan} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#av)" />
      </Svg>
      <Text style={{ color: '#0b1a14', fontWeight: '800', fontSize: size * 0.4 }}>{letter}</Text>
    </>
  );
}
