// A box to tick, with its text.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../theme';

export function CheckRow({ on, onPress, label }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12 }}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 8,
          borderWidth: 2,
          borderColor: on ? colors.lime : '#3a4560',
          backgroundColor: on ? colors.lime : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 12,
        }}
      >
        {on && <Text style={{ color: '#0b1204', fontWeight: '900', fontSize: 15 }}>✓</Text>}
      </View>
      <Text style={{ flex: 1, color: '#f4f6fb', fontSize: 15, lineHeight: 22 }}>{label}</Text>
    </Pressable>
  );
}
