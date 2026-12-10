import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { DAY_NAMES, DAY_SHORT, SPLITS, SPLIT_DESC, SPLIT_SHORT, SPLIT_TITLE } from '../../constants';
import { s } from '../../styles';
import { PressableScale } from '../animation';
import { Sheet } from '../Sheet';

// Bottom sheet to choose the workout of each day of the current week.

export function SplitSheet({ visible, onClose, weeks, todayIdx, onPick }) {
  const cur = weeks[weeks.length - 1];
  const [selDay, setSelDay] = useState(todayIdx);
  // select today again each time the sheet opens
  const [shownFor, setShownFor] = useState(visible ? todayIdx : null);
  const key = visible ? todayIdx : null;
  if (key !== shownFor) { setShownFor(key); if (visible) setSelDay(todayIdx); }
  const day = cur.days[selDay];
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.sheetTitle}>Plan your week</Text>
      <Text style={s.sheetSub}>Pick a day, then choose its workout. Past days are locked.</Text>
      <View style={s.sheetDays}>
        {cur.days.map((d, i) => {
          const locked = i < todayIdx;
          const on = i === selDay;
          return (
            <Pressable key={i} disabled={locked} onPress={() => setSelDay(i)} style={[s.sdChip, on && s.sdChipOn, locked && { opacity: 0.3 }]}>
              <Text style={[s.sdDay, on && { color: '#0b1204' }]}>{DAY_SHORT[i]}</Text>
              <Text style={[s.sdSplit, on && { color: '#0b1204' }]} numberOfLines={1}>{SPLIT_SHORT[d.split]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.sheetLab}>{DAY_NAMES[selDay].toUpperCase()}{selDay === todayIdx ? ' · TODAY' : ''}</Text>
      <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
        {SPLITS.map((sp) => {
          const on = day.split === sp;
          return (
            <PressableScale key={sp} onPress={() => onPick(selDay, sp)} to={0.98} style={[s.splitRow, on && s.splitRowOn]}>
              <View style={{ flex: 1 }}>
                <Text style={s.splitName}>{SPLIT_TITLE[sp]}</Text>
                <Text style={s.splitDesc}>{SPLIT_DESC[sp]}</Text>
              </View>
              <View style={[s.radio, on && s.radioOn]}>{on && <Text style={s.radioTick}>✓</Text>}</View>
            </PressableScale>
          );
        })}
      </ScrollView>
      <PressableScale onPress={onClose} style={[s.btnPrimary, { marginTop: 12 }]}><Text style={s.btnPrimaryTxt}>Done</Text></PressableScale>
    </Sheet>
  );
}
