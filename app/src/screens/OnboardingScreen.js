import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, Text, TextInput, View } from 'react-native';
import { ND, PressableScale } from '../components/animation';
import { Pill } from '../components/Pill';
import { BodyField } from '../components/profile/BodyField';
import { Segmented } from '../components/Segmented';
import { EXPERIENCE, GOALS, LEVELS, SEXES } from '../constants';
import { s } from '../styles';
import { C, TOP } from '../theme';
import { digits } from '../utils/format';

// First-run questions (name, body data, how you train); the plan and the starting weights are built from the answers.

export function Onboarding({ onDone, name: initName }) {
  const [step, setStep] = useState(initName ? 1 : 0);
  const [p, setP] = useState({
    name: initName || '', sex: 'Male', weight: '', height: '', age: '', level: 'Intermediate', experience: '6–12 months', days: 6, goal: 'Build muscle',
  });
  const set = (patch) => setP({ ...p, ...patch });
  const ok = [p.name.trim().length > 0, p.weight && p.height && p.age, true][step];
  const next = () => {
    if (!ok) return;
    if (step < 2) setStep(step + 1); else onDone({ ...p, name: p.name.trim() });
  };
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [step]);
  return (
    <View style={s.onb}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: TOP + 10, paddingHorizontal: 22, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        <View style={s.dots}>
          {[0, 1, 2].map((i) => <View key={i} style={[s.dotI, i <= step && { backgroundColor: C.lime, width: i === step ? 26 : 8 }]} />)}
        </View>
        <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
          {step === 0 && (
            <>
              <View style={s.logoSm}><Text style={s.logoSmTxt}>AI</Text></View>
              <Text style={s.onbTitle}>Welcome to{'\n'}AI Gym Assistant</Text>
              <Text style={s.onbSub}>Create your account. What should we call you?</Text>
              <TextInput
                style={s.onbInput} value={p.name} onChangeText={(t) => set({ name: t })} placeholder="Your name"
                placeholderTextColor="#3a4560" maxLength={24} autoCapitalize="words" returnKeyType="next" onSubmitEditing={next}
              />
              <PressableScale onPress={() => onDone({ name: 'Demo', sex: 'Male', weight: '78', height: '180', age: '22', level: 'Intermediate', experience: '6–12 months', days: 6, goal: 'Build muscle' })} style={s.onbLink}>
                <Text style={s.onbLinkTxt}>Use a demo profile instead</Text>
              </PressableScale>
            </>
          )}
          {step === 1 && (
            <>
              <Text style={s.onbTitle}>Hi {p.name.trim()},{'\n'}tell us about you</Text>
              <Text style={s.onbSub}>We use this to pick your starting weights.</Text>
              <Text style={s.fieldQ}>Sex (changes your starting weights)</Text>
              <Segmented options={SEXES} value={p.sex} onChange={(t) => set({ sex: t })} />
              <View style={[s.bodyRow, { marginTop: 14 }]}>
                <BodyField label="WEIGHT" value={p.weight} onChangeText={(t) => set({ weight: digits(t) })} unit="kg" />
                <BodyField label="HEIGHT" value={p.height} onChangeText={(t) => set({ height: digits(t) })} unit="cm" />
                <BodyField label="AGE" value={p.age} onChangeText={(t) => set({ age: digits(t) })} unit="yrs" />
              </View>
            </>
          )}
          {step === 2 && (
            <>
              <Text style={s.onbTitle}>How do you train?</Text>
              <Text style={s.onbSub}>The AI builds your split and your first weights from this.</Text>
              <Text style={s.fieldQ}>Are you a beginner lifter?</Text>
              <Segmented options={LEVELS} value={p.level} onChange={(t) => set({ level: t })} />
              <Text style={[s.fieldQ, { marginTop: 18 }]}>How long have you been training?</Text>
              <View style={s.grid2}>
                {EXPERIENCE.map((e) => <View key={e} style={s.grid2Item}><Pill label={e} on={p.experience === e} onPress={() => set({ experience: e })} /></View>)}
              </View>
              <Text style={[s.fieldQ, { marginTop: 18 }]}>Training days per week</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[2, 3, 4, 5, 6].map((d) => <Pill key={d} label={String(d)} on={p.days === d} onPress={() => set({ days: d })} />)}
              </View>
              <Text style={[s.fieldQ, { marginTop: 18 }]}>Your goal</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {GOALS.map((g) => <Pill key={g} label={g} on={p.goal === g} onPress={() => set({ goal: g })} />)}
              </View>
            </>
          )}
        </Animated.View>
        <PressableScale onPress={next} style={[s.btnPrimary, { marginTop: 28 }, !ok && { opacity: 0.35 }]}>
          <Text style={s.btnPrimaryTxt}>{step < 2 ? 'Continue' : 'Build my plan'}</Text>
        </PressableScale>
        {step > 0 && (
          <PressableScale onPress={() => setStep(step - 1)} style={s.onbLink}><Text style={s.onbLinkTxt}>Back</Text></PressableScale>
        )}
      </ScrollView>
    </View>
  );
}
