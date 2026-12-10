import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { styles } from '../../styles';
import { colors } from '../../theme';

export function BodyField({ label, value, onChangeText, unit }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[styles.bodyBox, focus && { borderColor: colors.lime }]}>
      <Text style={styles.bodyLabel}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <TextInput
          style={styles.bodyInput}
          value={value}
          onChangeText={onChangeText}
          keyboardType="number-pad"
          maxLength={3}
          selectTextOnFocus
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          placeholder="0"
          placeholderTextColor="#3a4560"
        />
        <Text style={styles.bodyUnit}>{unit}</Text>
      </View>
    </View>
  );
}
