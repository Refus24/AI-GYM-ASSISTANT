import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { CATALOGUE } from '../../data/catalogue';
import { checkChoice, exercisesByMuscle, muscleOf } from '../../domain/exerciseChoice';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { PressableScale } from '../animation';
import { Pill } from '../Pill';
import { Sheet } from '../Sheet';

// Bottom sheet to add an exercise of the user's own choice to today's workout, or to replace one
// (replacing = its name): then it opens on the same muscle and the choice also counts for later plans.
// Before adding, it checks the choice (domain/exerciseChoice.js) and explains a poor fit.

const MUSCLE_LABEL = (m) => m.replace('/', ' & ');

export function ExercisePicker({
  visible,
  onClose,
  weeks,
  todayIdx,
  profile,
  replacing,
  onAdd,
  onReplace,
}) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [chosen, setChosen] = useState(null); // { name, check }
  // each time the sheet opens: start on the muscle of the replaced exercise, or on all
  const key = visible ? replacing || 'add' : null;
  const [shownFor, setShownFor] = useState(null);
  if (key !== shownFor) {
    setShownFor(key);
    if (visible) setMuscle(replacing ? muscleOf(replacing) : 'all');
  }
  const groups = exercisesByMuscle(query);
  const muscles = exercisesByMuscle('').map((g) => g.muscle);
  const shown = muscle === 'all' ? groups : groups.filter((g) => g.muscle === muscle);

  const close = () => {
    setChosen(null);
    setQuery('');
    onClose();
  };
  const add = (name, check) => {
    if (replacing) onReplace(replacing, name);
    else onAdd(name, check.insertAt);
    close();
  };
  const choose = (name) => {
    const check = checkChoice({ name, weeks, todayIdx, profile, replacing });
    // a good fit goes straight in; anything else is explained first
    if (!check.blocked && check.warnings.length === 0) add(name, check);
    else setChosen({ name, check });
  };

  return (
    <Sheet visible={visible} onClose={close}>
      <Text style={styles.sheetTitle}>
        {chosen ? chosen.name : replacing ? `Replace ${replacing}` : 'Add an exercise'}
      </Text>
      {chosen ? (
        <View>
          {chosen.check.warnings.map((w) => (
            <Text key={w} style={[styles.mealDesc, { color: colors.red, marginTop: 8 }]}>
              ⚠ {w}
            </Text>
          ))}
          {chosen.check.note && (
            <Text style={[styles.mealDesc, { marginTop: 8 }]}>{chosen.check.note}</Text>
          )}
          <View style={[styles.setButtons, { marginTop: 14 }]}>
            <PressableScale style={styles.setButton} to={0.95} onPress={() => setChosen(null)}>
              <Text style={styles.setButtonText}>Pick another</Text>
            </PressableScale>
            {!chosen.check.blocked && (
              <PressableScale
                style={[styles.setButton, styles.setButtonAdd]}
                to={0.95}
                onPress={() => add(chosen.name, chosen.check)}
              >
                <Text style={[styles.setButtonText, { color: '#0b1204' }]}>
                  {replacing ? 'Use it anyway' : 'Add anyway'}
                </Text>
              </PressableScale>
            )}
          </View>
        </View>
      ) : (
        <>
          <Text style={styles.sheetSub}>
            {replacing
              ? 'Your choice takes its place today and in every later plan.'
              : 'It goes into today’s workout. If it is a poor fit, the app tells you why first.'}
          </Text>
          <TextInput
            style={styles.onboardingInput}
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${Object.keys(CATALOGUE).length} exercises: row, curl, squat...`}
            placeholderTextColor="#3a4560"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginVertical: 10, flexGrow: 0 }}
          >
            {['all', ...muscles].map((m) => (
              <View key={m} style={{ marginRight: 8 }}>
                <Pill
                  label={MUSCLE_LABEL(m)}
                  on={muscle === m}
                  onPress={() => setMuscle(m)}
                  flex={false}
                />
              </View>
            ))}
          </ScrollView>
          <ScrollView
            style={{ maxHeight: 380 }}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={Platform.OS === 'web'}
          >
            {shown.map((g) => (
              <View key={g.muscle}>
                <Text style={styles.sheetLabel}>{MUSCLE_LABEL(g.muscle).toUpperCase()}</Text>
                {g.names.map((name) => (
                  <Pressable
                    key={name}
                    onPress={() => choose(name)}
                    style={[styles.meal, { paddingVertical: 10 }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.mealName} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.mealDesc}>
                        {CATALOGUE[name][0].replace('_', ' ')} ·{' '}
                        {CATALOGUE[name][6] === 'compound' ? 'several joints' : 'single joint'}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ))}
            {shown.length === 0 && <Text style={styles.hint}>No exercise found.</Text>}
          </ScrollView>
        </>
      )}
    </Sheet>
  );
}
