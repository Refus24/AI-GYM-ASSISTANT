import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { s } from '../../styles';
import { C } from '../../theme';

/* ---------- 3 · Profile ---------- */

export function BodyField({ label, value, onChangeText, unit }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[s.bodyBox, focus && { borderColor: C.lime }]}>
      <Text style={s.bodyLab}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <TextInput
          style={s.bodyInput} value={value} onChangeText={onChangeText} keyboardType="number-pad"
          maxLength={3} selectTextOnFocus onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          placeholder="0" placeholderTextColor="#3a4560"
        />
        <Text style={s.bodyUnit}>{unit}</Text>
      </View>
    </View>
  );
}
