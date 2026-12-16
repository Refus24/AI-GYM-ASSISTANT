import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FOODS, FOOD_CATEGORIES } from '../../data/catalogue';
import { styles } from '../../styles';
import { Pill } from '../Pill';
import { Sheet } from '../Sheet';

export function FoodSheet({ slot, onClose, onPick }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const per100g = (f) => f[6] / 100;
  const hits = FOODS.filter(
    (f) =>
      (cat === 'all' || f[1] === cat) && f[0].toLowerCase().includes(query.trim().toLowerCase()),
  ).slice(0, 40);
  const pick = (f) => {
    onPick(slot, {
      name: f[0],
      grams: Math.round(f[6]),
      kcal: Math.round(f[2] * per100g(f)),
      protein: Math.round(f[3] * per100g(f)),
      carbs: Math.round(f[4] * per100g(f)),
      fat: Math.round(f[5] * per100g(f)),
    });
    setQuery('');
  };
  return (
    <Sheet visible={!!slot} onClose={onClose}>
      <Text style={styles.sheetTitle}>Add to {slot}</Text>
      <TextInput
        style={styles.onboardingInput}
        value={query}
        onChangeText={setQuery}
        placeholder={`Search ${FOODS.length} foods: beans, chicken, banana...`}
        placeholderTextColor="#3a4560"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginVertical: 10, flexGrow: 0 }}
      >
        {['all', ...FOOD_CATEGORIES].map((c) => (
          <View key={c} style={{ marginRight: 8 }}>
            <Pill
              label={c.replace('_', ' ')}
              on={cat === c}
              onPress={() => setCat(c)}
              flex={false}
            />
          </View>
        ))}
      </ScrollView>
      <ScrollView
        style={{ maxHeight: 360 }}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={Platform.OS === 'web'}
      >
        {hits.map((f) => (
          <Pressable
            key={f[0]}
            onPress={() => pick(f)}
            style={[styles.meal, { paddingVertical: 10 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.mealName} numberOfLines={1}>
                {f[0]}
              </Text>
              <Text style={styles.mealDesc}>
                {Math.round(f[6])} g · P {Math.round(f[3] * per100g(f))} · C{' '}
                {Math.round(f[4] * per100g(f))} · F {Math.round(f[5] * per100g(f))}
              </Text>
            </View>
            <Text style={styles.mealKcal}>
              {Math.round(f[2] * per100g(f))}
              <Text style={styles.mealUnit}> kcal</Text>
            </Text>
          </Pressable>
        ))}
        {hits.length === 0 && <Text style={styles.hint}>No food found.</Text>}
      </ScrollView>
    </Sheet>
  );
}
