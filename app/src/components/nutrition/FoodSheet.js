import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FOODS, FOOD_CATEGORIES } from '../../data/catalogue';
import { s } from '../../styles';
import { Pill } from '../Pill';
import { Sheet } from '../Sheet';

export function FoodSheet({ slot, onClose, onPick }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const k = (f) => f[6] / 100;
  const hits = FOODS.filter((f) => (cat === 'all' || f[1] === cat) && f[0].toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);
  const pick = (f) => {
    onPick(slot, { name: f[0], grams: Math.round(f[6]), kcal: Math.round(f[2] * k(f)), protein: Math.round(f[3] * k(f)), carbs: Math.round(f[4] * k(f)), fat: Math.round(f[5] * k(f)) });
    setQ('');
  };
  return (
    <Sheet visible={!!slot} onClose={onClose}>
      <Text style={s.sheetTitle}>Add to {slot}</Text>
      <TextInput style={s.onbInput} value={q} onChangeText={setQ} placeholder={`Search ${FOODS.length} foods: beans, chicken, banana...`} placeholderTextColor="#3a4560" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10, flexGrow: 0 }}>
        {['all', ...FOOD_CATEGORIES].map((c) => (
          <View key={c} style={{ marginRight: 8 }}><Pill label={c.replace('_', ' ')} on={cat === c} onPress={() => setCat(c)} flex={false} /></View>
        ))}
      </ScrollView>
      <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {hits.map((f) => (
          <Pressable key={f[0]} onPress={() => pick(f)} style={[s.meal, { paddingVertical: 10 }]}>
            <View style={{ flex: 1 }}>
              <Text style={s.mealName} numberOfLines={1}>{f[0]}</Text>
              <Text style={s.mealDesc}>{Math.round(f[6])} g · P {Math.round(f[3] * k(f))} · C {Math.round(f[4] * k(f))} · F {Math.round(f[5] * k(f))}</Text>
            </View>
            <Text style={s.mealK}>{Math.round(f[2] * k(f))}<Text style={s.mealUnit}> kcal</Text></Text>
          </Pressable>
        ))}
        {hits.length === 0 && <Text style={s.hint}>No food found.</Text>}
      </ScrollView>
    </Sheet>
  );
}
