import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FOODS, FOOD_CATEGORIES, MEAL_FOODS } from '../../data/catalogue';
import { USDA_FOODS } from '../../data/usdaFoods';
import { MY_FOODS } from '../../hooks/useMeals';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { PressableScale } from '../animation';
import { Pill } from '../Pill';
import { Sheet } from '../Sheet';

// A food row is [name, category, kcal per 100 g, protein g, carbs g, fat g, typical serving g].
// USDA rows (src/data/usdaFoods.js, from USDA FoodData Central) add an 8th field: the FDC id.
const USDA_CATEGORIES = [...new Set(USDA_FOODS.map((f) => f[1]))].filter(
  (c) => !FOOD_CATEGORIES.includes(c),
);
const CATEGORIES = [...FOOD_CATEGORIES, ...USDA_CATEGORIES.sort()];

// The two views besides a single group: everything that fits the meal, or the whole list.
const FITS = 'fits';
const ALL = 'all';
const FOOD_BY_NAME = Object.fromEntries(FOODS.map((f) => [f[0], f]));

// The foods for one meal in groups: [['Eggs', [food, food, ...]], ...]. The user's own foods come first.
export function mealGroups(slot, customFoods = []) {
  const groups = Object.entries(MEAL_FOODS[slot] || {}).map(([group, names]) => [
    group,
    names.map((name) => FOOD_BY_NAME[name]),
  ]);
  return customFoods.length ? [['My foods', customFoods], ...groups] : groups;
}

// Search looks through every food, but the ones that fit the meal come first.
export function searchFoods(all, query, groups) {
  const fits = new Set(groups.flatMap(([, foods]) => foods));
  const hits = all.filter((f) => matchesFood(f[0], query));
  return [...hits.filter((f) => fits.has(f)), ...hits.filter((f) => !fits.has(f))];
}

// Every word of the search must appear: "chicken breast" finds "Chicken, broiler, breast, ...".
export function matchesFood(name, query) {
  const n = name.toLowerCase();
  return query
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
    .every((w) => n.includes(w));
}
const num = (text) => {
  const n = parseFloat(String(text).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

// Checks the "create food" form. Returns { row } or { error } in plain words.
export function checkCustomFood(form) {
  const name = form.name.trim();
  const p = num(form.protein || 0);
  const c = num(form.carbs || 0);
  const f = num(form.fat || 0);
  const serving = num(form.serving || 100);
  // kcal is optional: if left empty it is worked out from the macros (4 / 4 / 9 kcal per gram)
  const fromMacros = Math.round(p * 4 + c * 4 + f * 9);
  const kcal = form.kcal === '' ? fromMacros : num(form.kcal);
  if (name.length < 2) return { error: 'Give the food a name.' };
  if (name.length > 60) return { error: 'The name can have at most 60 characters.' };
  if ([p, c, f, kcal, serving].some((x) => Number.isNaN(x) || x < 0))
    return { error: 'Use numbers only, 0 or more.' };
  if ([form.kcal, form.protein, form.carbs, form.fat].every((x) => x === ''))
    return { error: 'Fill in the kcal or the macros from the label.' };
  if (p + c + f > 100)
    return { error: 'Protein + carbs + fat cannot be more than 100 g per 100 g.' };
  if (kcal > 900) return { error: 'No food has more than 900 kcal per 100 g. Check the label.' };
  if (serving < 1 || serving > 2000) return { error: 'The usual portion must be 1 to 2000 g.' };
  // Labels round, and fibre or alcohol add a little, so only a big gap is flagged.
  if (kcal > 40 && Math.abs(kcal - fromMacros) / kcal > 0.25)
    return {
      error: `The macros give about ${fromMacros} kcal, not ${kcal}. Check the label (values per 100 g).`,
    };
  return { row: [name, MY_FOODS, kcal, p, c, f, serving] };
}

const EMPTY = { name: '', kcal: '', protein: '', carbs: '', fat: '', serving: '' };

function Field({ label, value, onChange, numeric = true, placeholder }) {
  return (
    <View style={{ flex: 1, marginRight: 8 }}>
      <Text style={styles.mealDesc}>{label}</Text>
      <TextInput
        style={styles.onboardingInput}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        placeholder={placeholder}
        placeholderTextColor="#3a4560"
      />
    </View>
  );
}

function CreateFood({ onSave, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (v) => setForm((old) => ({ ...old, [k]: v }));
  const save = () => {
    const res = checkCustomFood(form);
    if (res.error) {
      setError(res.error);
      return;
    }
    onSave(res.row);
    setForm(EMPTY);
    setError('');
  };
  return (
    <View>
      <Text style={styles.mealDesc}>Values per 100 g, from the package label.</Text>
      <Field
        label="Name"
        value={form.name}
        onChange={set('name')}
        numeric={false}
        placeholder="e.g. Mom's pita"
      />
      <View style={{ flexDirection: 'row' }}>
        <Field label="Protein g" value={form.protein} onChange={set('protein')} placeholder="0" />
        <Field label="Carbs g" value={form.carbs} onChange={set('carbs')} placeholder="0" />
        <Field label="Fat g" value={form.fat} onChange={set('fat')} placeholder="0" />
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Field
          label="kcal (optional)"
          value={form.kcal}
          onChange={set('kcal')}
          placeholder="auto"
        />
        <Field
          label="Usual portion g"
          value={form.serving}
          onChange={set('serving')}
          placeholder="100"
        />
      </View>
      {!!error && (
        <Text style={[styles.mealDesc, { color: colors.red, marginTop: 6 }]}>{error}</Text>
      )}
      <View style={[styles.setButtons, { marginTop: 10 }]}>
        <PressableScale
          wrapStyle={{ flex: 1 }}
          style={styles.setButton}
          to={0.95}
          onPress={onCancel}
        >
          <Text style={styles.setButtonText}>Cancel</Text>
        </PressableScale>
        <PressableScale
          wrapStyle={{ flex: 1 }}
          style={[styles.setButton, styles.setButtonAdd]}
          to={0.95}
          onPress={save}
        >
          <Text style={[styles.setButtonText, { color: '#0b1204' }]}>Save food</Text>
        </PressableScale>
      </View>
    </View>
  );
}

export function FoodSheet({ slot, onClose, onPick, customFoods = [], onSaveFood, onDeleteFood }) {
  const [query, setQuery] = useState('');
  // the chosen view belongs to one meal: opening another meal starts with its own foods again
  const [view, setView] = useState({ slot: null, name: FITS });
  const chosen = view.slot === slot ? view.name : FITS;
  const show = (name) => setView({ slot, name });
  const [cat, setCat] = useState(ALL); // only used in the "All foods" view
  const [grams, setGrams] = useState('');
  const [creating, setCreating] = useState(false);
  // the user's own foods first, then the app's list, then USDA FoodData Central
  const all = [...customFoods, ...FOODS, ...USDA_FOODS];
  const categories = customFoods.length ? [MY_FOODS, ...CATEGORIES] : CATEGORIES;
  // Portion: what the user typed, or the food's usual portion when the box is empty.
  const portion = (f) => {
    const g = num(grams);
    return g > 0 && g <= 2000 ? g : f[6];
  };
  const per = (f, i) => Math.round((f[i] * portion(f)) / 100);
  const groups = mealGroups(slot, customFoods);
  const searching = query.trim() !== '';
  // what the list shows: [[heading, foods], ...]
  let sections;
  if (chosen === ALL)
    sections = [
      [
        '',
        all.filter((f) => (cat === ALL || f[1] === cat) && matchesFood(f[0], query)).slice(0, 60),
      ],
    ];
  else if (searching) sections = [['', searchFoods(all, query, groups).slice(0, 60)]];
  else sections = groups.filter(([group]) => chosen === FITS || group === chosen);
  const nothing = sections.every(([, foods]) => foods.length === 0);
  const pick = (f) => {
    onPick(slot, {
      name: f[0],
      grams: Math.round(portion(f)),
      kcal: per(f, 2),
      protein: per(f, 3),
      carbs: per(f, 4),
      fat: per(f, 5),
    });
    setQuery('');
    setGrams('');
  };
  const saveFood = (row) => {
    onSaveFood(row);
    setCreating(false);
    show('My foods');
    setQuery('');
  };
  return (
    <Sheet visible={!!slot} onClose={onClose}>
      <Text style={styles.sheetTitle}>{creating ? 'Create your own food' : `Add to ${slot}`}</Text>
      {creating ? (
        <CreateFood onSave={saveFood} onCancel={() => setCreating(false)} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={[styles.onboardingInput, { flex: 1, minWidth: 0 }]}
              value={query}
              onChangeText={setQuery}
              placeholder={`Search ${all.length} foods: eggs, chicken, burek...`}
              placeholderTextColor="#3a4560"
            />
            <TextInput
              style={[styles.onboardingInput, { width: 90, marginLeft: 8 }]}
              value={grams}
              onChangeText={setGrams}
              keyboardType="decimal-pad"
              placeholder="g"
              placeholderTextColor="#3a4560"
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginVertical: 10, flexGrow: 0 }}
          >
            {[FITS, ...groups.map(([group]) => group), ALL].map((name) => (
              <View key={name} style={{ marginRight: 8 }}>
                <Pill
                  label={{ [FITS]: `For ${slot}`, [ALL]: 'All foods' }[name] || name}
                  on={chosen === name}
                  onPress={() => show(name)}
                  flex={false}
                />
              </View>
            ))}
          </ScrollView>
          {chosen === ALL && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10, flexGrow: 0 }}
            >
              {[ALL, ...categories].map((c) => (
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
          )}
          <ScrollView
            style={{ maxHeight: 360 }}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={Platform.OS === 'web'}
          >
            {sections.map(([heading, foods]) => (
              <View key={heading}>
                {!!heading && <Text style={[styles.cardLabel, { marginTop: 12 }]}>{heading}</Text>}
                {foods.map((f) => (
                  <Pressable
                    key={`${f[1]}:${f[0]}:${f[7] || ''}`}
                    onPress={() => pick(f)}
                    onLongPress={() => f[1] === MY_FOODS && onDeleteFood(f[0])}
                    style={[styles.meal, { paddingVertical: 10 }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.mealName} numberOfLines={1}>
                        {f[1] === MY_FOODS ? '★ ' : ''}
                        {f[0]}
                      </Text>
                      <Text style={styles.mealDesc}>
                        {Math.round(portion(f))} g · P {per(f, 3)} · C {per(f, 4)} · F {per(f, 5)}
                        {f[7] ? ` · USDA #${f[7]}` : ''}
                      </Text>
                    </View>
                    <Text style={styles.mealKcal}>
                      {per(f, 2)}
                      <Text style={styles.mealUnit}> kcal</Text>
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}
            {nothing && (
              <Text style={styles.hint}>No food found. Create it with the button below.</Text>
            )}
          </ScrollView>
          <PressableScale
            style={[styles.setButton, { marginTop: 10 }]}
            to={0.95}
            onPress={() => setCreating(true)}
          >
            <Text style={styles.setButtonText}>+ Create your own food</Text>
          </PressableScale>
          {customFoods.length > 0 && (
            <Text style={styles.hint}>★ = your food. Hold it to delete it.</Text>
          )}
        </>
      )}
    </Sheet>
  );
}
