// Monday to Sunday: tap a day to open it (the day you are on is highlighted).
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { DAY_SHORT, SPLIT_SHORT } from '../../constants';
import { colors } from '../../theme';

export function DayStrip({ days, todayIdx, onSelect }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16 }}>
      {days.map((d, i) => {
        const on = i === todayIdx;
        return (
          <Pressable
            key={i}
            onPress={() => onSelect(i)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${DAY_SHORT[i]}`}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: 8,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: on ? colors.lime : colors.line,
              backgroundColor: on ? 'rgba(163,230,53,0.14)' : colors.card,
            }}
          >
            <Text
              style={{ color: on ? colors.lime : colors.text, fontWeight: '800', fontSize: 13 }}
            >
              {DAY_SHORT[i]}
            </Text>
            <Text
              numberOfLines={1}
              style={{ color: d.finished ? colors.lime : colors.dim, fontSize: 10, marginTop: 2 }}
            >
              {d.finished ? '✓' : SPLIT_SHORT[d.split]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
