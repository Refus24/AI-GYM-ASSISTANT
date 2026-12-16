import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import {
  DAY_NAMES,
  DAY_SHORT,
  SPLITS,
  SPLIT_DESC,
  SPLIT_SHORT,
  SPLIT_TITLE,
} from '../../constants';
import { styles } from '../../styles';
import { PressableScale } from '../animation';
import { Sheet } from '../Sheet';

// Bottom sheet to choose the workout of each day of the current week.

export function SplitSheet({ visible, onClose, weeks, todayIdx, onPick }) {
  const cur = weeks[weeks.length - 1];
  const [selDay, setSelDay] = useState(todayIdx);
  // select today again each time the sheet opens
  const [shownFor, setShownFor] = useState(visible ? todayIdx : null);
  const key = visible ? todayIdx : null;
  if (key !== shownFor) {
    setShownFor(key);
    if (visible) setSelDay(todayIdx);
  }
  const day = cur.days[selDay];
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.sheetTitle}>Plan your week</Text>
      <Text style={styles.sheetSub}>
        Pick a day, then choose its workout. Past days are locked.
      </Text>
      <View style={styles.sheetDays}>
        {cur.days.map((d, i) => {
          const locked = i < todayIdx;
          const selected = i === selDay;
          return (
            <Pressable
              key={i}
              disabled={locked}
              onPress={() => setSelDay(i)}
              style={[
                styles.sheetDayChip,
                selected && styles.sheetDayChipOn,
                locked && { opacity: 0.3 },
              ]}
            >
              <Text style={[styles.sheetDay, selected && { color: '#0b1204' }]}>
                {DAY_SHORT[i]}
              </Text>
              <Text
                style={[styles.sheetDaySplit, selected && { color: '#0b1204' }]}
                numberOfLines={1}
              >
                {SPLIT_SHORT[d.split]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.sheetLabel}>
        {DAY_NAMES[selDay].toUpperCase()}
        {selDay === todayIdx ? ' · TODAY' : ''}
      </Text>
      <ScrollView
        style={{ maxHeight: 340 }}
        nestedScrollEnabled
        showsVerticalScrollIndicator={Platform.OS === 'web'}
      >
        {SPLITS.map((sp) => {
          const selected = day.split === sp;
          return (
            <PressableScale
              key={sp}
              onPress={() => onPick(selDay, sp)}
              to={0.98}
              style={[styles.splitRow, selected && styles.splitRowOn]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.splitName}>{SPLIT_TITLE[sp]}</Text>
                <Text style={styles.splitDesc}>{SPLIT_DESC[sp]}</Text>
              </View>
              <View style={[styles.radio, selected && styles.radioOn]}>
                {selected && <Text style={styles.radioTick}>✓</Text>}
              </View>
            </PressableScale>
          );
        })}
      </ScrollView>
      <PressableScale onPress={onClose} style={[styles.buttonPrimary, { marginTop: 12 }]}>
        <Text style={styles.buttonPrimaryText}>Done</Text>
      </PressableScale>
    </Sheet>
  );
}
