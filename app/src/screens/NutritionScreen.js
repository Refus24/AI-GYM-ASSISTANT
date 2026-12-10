import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { ND, PressableScale, Reveal } from '../components/animation';
import { MacroBar } from '../components/charts/MacroBar';
import { Ring } from '../components/charts/Ring';
import { Header } from '../components/Header';
import { MEAL_COLOR, MEAL_TYPES } from '../constants';
import { s } from '../styles';
import { C } from '../theme';

function nutritionTip(t, g, any) {
  if (!any) return { label: 'AI SUGGESTS', text: 'Nothing logged today. Tap + Add on a meal.' };
  const over = t.kcal - g.kcal;
  if (over > 0) return { label: 'WATCH OUT', text: `Calories are ${over} above your target. Make the next meal lighter, for example a salad with a lean protein.` };
  const gap = g.protein - t.protein;
  if (gap > 15) return { label: 'AI SUGGESTS', text: `Add about ${gap} g of protein at your next meal to reach your goal.` };
  return { label: 'ON TRACK', text: 'You are within your targets so far. Keep the next meal balanced.' };
}

export function Nutrition({ active, dayName, letter, onAvatar, meals, goal, onOpen, onRemove }) {
  const tip = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return undefined;
    tip.setValue(0);
    const a = Animated.timing(tip, { toValue: 1, duration: 600, delay: 900, useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [active]);
  const sum = (k) => meals.reduce((a, m) => a + m[k], 0);
  const NUT = { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  const t = nutritionTip(NUT, goal, meals.length > 0);
  return (
    <>
      <Header kicker={`Today · ${dayName}`} title="Nutrition" letter={letter} onAvatar={onAvatar} active={active} />
      <Reveal active={active} delay={80} style={[s.card, { flexDirection: 'row', alignItems: 'center' }]}>
        <Ring active={active} value={NUT.kcal} goal={goal.kcal} />
        <View style={{ flex: 1, marginLeft: 18, minWidth: 0 }}>
          <MacroBar label="Protein" value={NUT.protein} goal={goal.protein} color={C.lime} active={active} />
          <MacroBar label="Carbs" value={NUT.carbs} goal={goal.carbs} color={C.cyan} active={active} delay={120} />
          <MacroBar label="Fat" value={NUT.fat} goal={goal.fat} color={C.orange} active={active} delay={240} />
        </View>
      </Reveal>

      <Reveal active={active} delay={180} style={s.card}>
        <Text style={s.cardLab}>{"TODAY'S MEALS"}</Text>
        {MEAL_TYPES.map((type, ti) => {
          const items = meals.filter((m) => m.type === type);
          return (
            <View key={type} style={[{ paddingVertical: 8 }, ti < MEAL_TYPES.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.line }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[s.dot, { backgroundColor: MEAL_COLOR[type] }]} />
                <Text style={[s.mealName, { flex: 1 }]}>{type}</Text>
                <Text style={s.mealDesc}>{items.reduce((a, m) => a + m.kcal, 0)} kcal</Text>
                <PressableScale onPress={() => onOpen(type)} style={[s.stepPlus, { marginLeft: 10, width: 34, height: 34 }]}><Text style={s.stepPlusTxt}>+</Text></PressableScale>
              </View>
              {items.map((m) => (
                <Pressable key={m.id} onLongPress={() => onRemove(m.id)} style={{ flexDirection: 'row', paddingLeft: 20, paddingTop: 6 }}>
                  <Text style={[s.mealDesc, { flex: 1 }]} numberOfLines={1}>{m.name} · {m.grams} g</Text>
                  <Text style={s.mealDesc}>{m.kcal}</Text>
                  <Pressable onPress={() => onRemove(m.id)} hitSlop={10}><Text style={[s.mealDesc, { marginLeft: 12, color: C.red }]}>✕</Text></Pressable>
                </Pressable>
              ))}
            </View>
          );
        })}
      </Reveal>

      <Reveal active={active} delay={260} style={s.tip}>
        <Text style={s.tipLab}>{t.label}</Text>
        <Animated.Text style={[s.tipTxt, { opacity: tip, transform: [{ translateY: tip.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
          {t.text}
        </Animated.Text>
      </Reveal>
      <Text style={s.demo}>targets from your profile · food values approximate</Text>
    </>
  );
}
