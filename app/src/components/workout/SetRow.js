import React, { useEffect } from 'react';
import { Animated, Text, View, useAnimatedValue } from 'react-native';
import { STEP } from '../../constants';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { kgText } from '../../utils/format';
import { PressableScale } from '../animation';
import { CheckBox } from '../CheckBox';

export function SetRow({ index, row, reps, step = STEP, onChange, onReps }) {
  const doneAnim = useAnimatedValue(row.done ? 1 : 0);
  useEffect(() => {
    Animated.timing(doneAnim, {
      toValue: row.done ? 1 : 0,
      duration: 240,
      useNativeDriver: false,
    }).start();
  }, [row.done, doneAnim]);
  const bump = (d) => onChange({ ...row, kg: Math.max(0, Math.round((row.kg + d) * 10) / 10) });
  return (
    <Animated.View
      style={[
        styles.setRow,
        {
          borderColor: doneAnim.interpolate({
            inputRange: [0, 1],
            outputRange: ['#141c2c', 'rgba(163,230,53,0.75)'],
          }),
          backgroundColor: doneAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [colors.row, 'rgba(163,230,53,0.09)'],
          }),
        },
      ]}
    >
      <Text style={styles.setIndex}>{index + 1}</Text>
      <View style={styles.stepper}>
        <PressableScale onPress={() => bump(-step)} to={0.82} style={styles.stepMinus}>
          <Text style={styles.stepMinusText}>−</Text>
        </PressableScale>
        <View style={styles.kgBox}>
          <Text style={styles.kgNumber}>{kgText(row.kg)}</Text>
          <Text style={styles.kgUnit}> kg</Text>
        </View>
        <PressableScale onPress={() => bump(step)} to={0.82} style={styles.stepPlus}>
          <Text style={styles.stepPlusText}>+</Text>
        </PressableScale>
      </View>
      <PressableScale
        onPress={() => onReps(1)}
        onLongPress={() => onReps(-1)}
        wrapStyle={{ width: 64 }}
        to={0.9}
      >
        <View style={styles.repsBox}>
          <Text style={styles.repsNumber}>{reps}</Text>
          <Text style={styles.repsUnit}> reps</Text>
        </View>
      </PressableScale>
      <CheckBox on={row.done} onPress={() => onChange({ ...row, done: !row.done })} size={40} />
    </Animated.View>
  );
}
