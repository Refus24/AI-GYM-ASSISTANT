import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { STEP } from '../../constants';
import { s } from '../../styles';
import { C } from '../../theme';
import { kgText } from '../../utils/format';
import { PressableScale } from '../animation';
import { CheckBox } from '../CheckBox';

export function SetRow({ index, row, reps, step = STEP, onChange, onReps }) {
  const v = useRef(new Animated.Value(row.done ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: row.done ? 1 : 0, duration: 240, useNativeDriver: false }).start();
  }, [row.done]);
  const bump = (d) => onChange({ ...row, kg: Math.max(0, Math.round((row.kg + d) * 10) / 10) });
  return (
    <Animated.View
      style={[s.setRow, {
        borderColor: v.interpolate({ inputRange: [0, 1], outputRange: ['#141c2c', 'rgba(163,230,53,0.75)'] }),
        backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [C.row, 'rgba(163,230,53,0.09)'] }),
      }]}
    >
      <Text style={s.setIdx}>{index + 1}</Text>
      <View style={s.stepper}>
        <PressableScale onPress={() => bump(-step)} to={0.82} style={s.stepMinus}>
          <Text style={s.stepMinusTxt}>−</Text>
        </PressableScale>
        <View style={s.kgBox}>
          <Text style={s.kgNum}>{kgText(row.kg)}</Text>
          <Text style={s.kgUnit}> kg</Text>
        </View>
        <PressableScale onPress={() => bump(step)} to={0.82} style={s.stepPlus}>
          <Text style={s.stepPlusTxt}>+</Text>
        </PressableScale>
      </View>
      <PressableScale onPress={() => onReps(1)} onLongPress={() => onReps(-1)} wrapStyle={{ width: 64 }} to={0.9}>
        <View style={s.repsBox}>
          <Text style={s.repsNum}>{reps}</Text>
          <Text style={s.repsUnit}> reps</Text>
        </View>
      </PressableScale>
      <CheckBox on={row.done} onPress={() => onChange({ ...row, done: !row.done })} size={40} />
    </Animated.View>
  );
}
