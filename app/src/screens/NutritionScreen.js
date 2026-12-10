import React, { useEffect } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import {
  PressableScale,
  Reveal,
  USE_NATIVE_DRIVER,
  useAnimatedValue,
} from '../components/animation';
import { MacroBar } from '../components/charts/MacroBar';
import { Ring } from '../components/charts/Ring';
import { Header } from '../components/Header';
import { MEAL_COLOR, MEAL_TYPES } from '../constants';
import { styles } from '../styles';
import { colors } from '../theme';

function nutritionTip(tipText, g, any) {
  if (!any) return { label: 'AI SUGGESTS', text: 'Nothing logged today. Tap + Add on a meal.' };
  const over = tipText.kcal - g.kcal;
  if (over > 0)
    return {
      label: 'WATCH OUT',
      text: `Calories are ${over} above your target. Make the next meal lighter, for example a salad with a lean protein.`,
    };
  const gap = g.protein - tipText.protein;
  if (gap > 15)
    return {
      label: 'AI SUGGESTS',
      text: `Add about ${gap} g of protein at your next meal to reach your goal.`,
    };
  return {
    label: 'ON TRACK',
    text: 'You are within your targets so far. Keep the next meal balanced.',
  };
}

export function Nutrition({ active, dayName, letter, onAvatar, meals, goal, onOpen, onRemove }) {
  const tip = useAnimatedValue(0);
  useEffect(() => {
    if (!active) return undefined;
    tip.setValue(0);
    const tween = Animated.timing(tip, {
      toValue: 1,
      duration: 600,
      delay: 900,
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    tween.start();
    return () => tween.stop();
  }, [active, tip]);
  const sum = (k) => meals.reduce((tween, m) => tween + m[k], 0);
  const NUT = { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  const tipText = nutritionTip(NUT, goal, meals.length > 0);
  return (
    <>
      <Header
        kicker={`Today · ${dayName}`}
        title="Nutrition"
        letter={letter}
        onAvatar={onAvatar}
        active={active}
      />
      <Reveal
        active={active}
        delay={80}
        style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}
      >
        <Ring active={active} value={NUT.kcal} goal={goal.kcal} />
        <View style={{ flex: 1, marginLeft: 18, minWidth: 0 }}>
          <MacroBar
            label="Protein"
            value={NUT.protein}
            goal={goal.protein}
            color={colors.lime}
            active={active}
          />
          <MacroBar
            label="Carbs"
            value={NUT.carbs}
            goal={goal.carbs}
            color={colors.cyan}
            active={active}
            delay={120}
          />
          <MacroBar
            label="Fat"
            value={NUT.fat}
            goal={goal.fat}
            color={colors.orange}
            active={active}
            delay={240}
          />
        </View>
      </Reveal>

      <Reveal active={active} delay={180} style={styles.card}>
        <Text style={styles.cardLabel}>{"TODAY'S MEALS"}</Text>
        {MEAL_TYPES.map((type, ti) => {
          const items = meals.filter((m) => m.type === type);
          return (
            <View
              key={type}
              style={[
                { paddingVertical: 8 },
                ti < MEAL_TYPES.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.line,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[styles.dot, { backgroundColor: MEAL_COLOR[type] }]} />
                <Text style={[styles.mealName, { flex: 1 }]}>{type}</Text>
                <Text style={styles.mealDesc}>
                  {items.reduce((tween, m) => tween + m.kcal, 0)} kcal
                </Text>
                <PressableScale
                  onPress={() => onOpen(type)}
                  style={[styles.stepPlus, { marginLeft: 10, width: 34, height: 34 }]}
                >
                  <Text style={styles.stepPlusText}>+</Text>
                </PressableScale>
              </View>
              {items.map((m) => (
                <Pressable
                  key={m.id}
                  onLongPress={() => onRemove(m.id)}
                  style={{ flexDirection: 'row', paddingLeft: 20, paddingTop: 6 }}
                >
                  <Text style={[styles.mealDesc, { flex: 1 }]} numberOfLines={1}>
                    {m.name} · {m.grams} g
                  </Text>
                  <Text style={styles.mealDesc}>{m.kcal}</Text>
                  <Pressable onPress={() => onRemove(m.id)} hitSlop={10}>
                    <Text style={[styles.mealDesc, { marginLeft: 12, color: colors.red }]}>✕</Text>
                  </Pressable>
                </Pressable>
              ))}
            </View>
          );
        })}
      </Reveal>

      <Reveal active={active} delay={260} style={styles.tip}>
        <Text style={styles.tipLabel}>{tipText.label}</Text>
        <Animated.Text
          style={[
            styles.tipText,
            {
              opacity: tip,
              transform: [
                { translateY: tip.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
              ],
            },
          ]}
        >
          {tipText.text}
        </Animated.Text>
      </Reveal>
      <Text style={styles.demo}>targets from your profile · food values approximate</Text>
    </>
  );
}
