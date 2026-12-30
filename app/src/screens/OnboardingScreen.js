import React, { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, Text, TextInput, View } from 'react-native';
import { PressableScale, USE_NATIVE_DRIVER, useAnimatedValue } from '../components/animation';
import { Pill } from '../components/Pill';
import { BodyField } from '../components/profile/BodyField';
import { Segmented } from '../components/Segmented';
import { EXPERIENCE, GOALS, LEVELS, LOADS, MIN_AGE, SEXES } from '../constants';
import { styles } from '../styles';
import { colors, TOP } from '../theme';
import { digits } from '../utils/format';

// First-run questions (name, body data, how you train); the plan and the starting weights are built from the answers.

export function Onboarding({ onDone, name: initName }) {
  const [step, setStep] = useState(initName ? 1 : 0);
  const [form, setForm] = useState({
    name: initName || '',
    sex: 'Male',
    weight: '',
    height: '',
    age: '',
    level: 'Intermediate',
    experience: '6–12 months',
    days: 6,
    goal: 'Build muscle',
    load: 'Full',
  });
  const set = (patch) => setForm({ ...form, ...patch });
  const tooYoung = !!form.age && parseInt(form.age, 10) < MIN_AGE;
  const bodyDone = form.weight && form.height && form.age && !tooYoung;
  const canContinue = [form.name.trim().length > 0, bodyDone, true][step];
  const next = () => {
    if (!canContinue) return;
    if (step < 2) setStep(step + 1);
    else onDone({ ...form, name: form.name.trim() });
  };
  const anim = useAnimatedValue(0);
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [step, anim]);
  return (
    <View style={styles.onboarding}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingTop: TOP + 10, paddingHorizontal: 22, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.stepDot,
                i <= step && { backgroundColor: colors.lime, width: i === step ? 26 : 8 },
              ]}
            />
          ))}
        </View>
        <Animated.View
          style={{
            opacity: anim,
            transform: [
              { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
            ],
          }}
        >
          {step === 0 && (
            <>
              <View style={styles.logoSmall}>
                <Text style={styles.logoSmallText}>AI</Text>
              </View>
              <Text style={styles.onboardingTitle}>Welcome to{'\n'}AI Gym Assistant</Text>
              <Text style={styles.onboardingSub}>
                Let&rsquo;s set you up. What should we call you?
              </Text>
              <TextInput
                style={styles.onboardingInput}
                value={form.name}
                onChangeText={(t) => set({ name: t })}
                placeholder="Your name"
                placeholderTextColor="#3a4560"
                maxLength={24}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={next}
              />
              <PressableScale
                onPress={() =>
                  onDone({
                    name: 'Demo',
                    sex: 'Male',
                    weight: '78',
                    height: '180',
                    age: '22',
                    level: 'Intermediate',
                    experience: '6–12 months',
                    days: 6,
                    goal: 'Build muscle',
                  })
                }
                style={styles.onboardingLink}
              >
                <Text style={styles.onboardingLinkText}>Use a demo profile instead</Text>
              </PressableScale>
            </>
          )}
          {step === 1 && (
            <>
              <Text style={styles.onboardingTitle}>
                Hi {form.name.trim()},{'\n'}tell us about you
              </Text>
              <Text style={styles.onboardingSub}>We use this to pick your starting weights.</Text>
              <Text style={styles.fieldQuestion}>Sex (changes your starting weights)</Text>
              <Segmented options={SEXES} value={form.sex} onChange={(t) => set({ sex: t })} />
              <View style={[styles.bodyRow, { marginTop: 14 }]}>
                <BodyField
                  label="WEIGHT"
                  value={form.weight}
                  onChangeText={(t) => set({ weight: digits(t) })}
                  unit="kg"
                />
                <BodyField
                  label="HEIGHT"
                  value={form.height}
                  onChangeText={(t) => set({ height: digits(t) })}
                  unit="cm"
                />
                <BodyField
                  label="AGE"
                  value={form.age}
                  onChangeText={(t) => set({ age: digits(t) })}
                  unit="yrs"
                />
              </View>
              {tooYoung && (
                <Text style={[styles.hint, { textAlign: 'left' }]}>
                  The app is for people aged {MIN_AGE} or older.
                </Text>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <Text style={styles.onboardingTitle}>How do you train?</Text>
              <Text style={styles.onboardingSub}>
                The AI builds your split and your first weights from this.
              </Text>
              <Text style={styles.fieldQuestion}>Are you a beginner lifter?</Text>
              <Segmented options={LEVELS} value={form.level} onChange={(t) => set({ level: t })} />
              <Text style={[styles.fieldQuestion, { marginTop: 18 }]}>
                How heavy do you want to start?
              </Text>
              <Segmented options={LOADS} value={form.load} onChange={(t) => set({ load: t })} />
              <Text style={[styles.hint, { textAlign: 'left' }]}>
                Light is 30% under the normal weight for your level, Medium is 15% under.
              </Text>
              <Text style={[styles.fieldQuestion, { marginTop: 18 }]}>
                How long have you been training?
              </Text>
              <View style={styles.grid}>
                {EXPERIENCE.map((e) => (
                  <View key={e} style={styles.gridItem}>
                    <Pill
                      label={e}
                      on={form.experience === e}
                      onPress={() => set({ experience: e })}
                    />
                  </View>
                ))}
              </View>
              <Text style={[styles.fieldQuestion, { marginTop: 18 }]}>Training days per week</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[2, 3, 4, 5, 6].map((d) => (
                  <Pill
                    key={d}
                    label={String(d)}
                    on={form.days === d}
                    onPress={() => set({ days: d })}
                  />
                ))}
              </View>
              <Text style={[styles.fieldQuestion, { marginTop: 18 }]}>Your goal</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {GOALS.map((g) => (
                  <Pill key={g} label={g} on={form.goal === g} onPress={() => set({ goal: g })} />
                ))}
              </View>
            </>
          )}
        </Animated.View>
        <PressableScale
          onPress={next}
          style={[styles.buttonPrimary, { marginTop: 28 }, !canContinue && { opacity: 0.35 }]}
        >
          <Text style={styles.buttonPrimaryText}>{step < 2 ? 'Continue' : 'Build my plan'}</Text>
        </PressableScale>
        {step > 0 && (
          <PressableScale onPress={() => setStep(step - 1)} style={styles.onboardingLink}>
            <Text style={styles.onboardingLinkText}>Back</Text>
          </PressableScale>
        )}
      </ScrollView>
    </View>
  );
}
