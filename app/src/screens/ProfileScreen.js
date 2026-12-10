import React, { useState } from 'react';
import { Animated, Text, TextInput, View } from 'react-native';
import { CountUp, PressableScale, Reveal, usePop } from '../components/animation';
import { Avatar } from '../components/Avatar';
import { Header } from '../components/Header';
import { Pill } from '../components/Pill';
import { BodyField } from '../components/profile/BodyField';
import { Segmented } from '../components/Segmented';
import { DAY_SHORT, EXPERIENCE, GOALS, LEVELS, SEXES, SPLIT_SHORT } from '../constants';
import { PLAN_BY_DAYS, PLAN_NAME, benchKg, setsFor } from '../domain/plan';
import { daySets, dayVolume, weekFinished, weekVolume } from '../domain/stats';
import { DEFAULT_API } from '../services/api';
import { s } from '../styles';
import { C } from '../theme';
import { digits, fmtInt, hm } from '../utils/format';

export function Profile({ active, profile, onChange, weeks, todayIdx, streak, seconds, running, toggleTimer, onLogout, nut, goal, account, sync, serverUp, apiUrl, onApiUrl }) {
  const [url, setUrl] = useState(apiUrl);
  const [adv, setAdv] = useState(false);
  const cur = weeks[weeks.length - 1];
  const totalWorkouts = weeks.reduce((a, w) => a + weekFinished(w), 0);
  const kg = benchKg(profile);
  const nSets = setsFor(profile.experience);
  const splits = PLAN_BY_DAYS[profile.days];
  const planPop = usePop(`${kg}-${profile.days}-${nSets}-${profile.goal}`);
  const w = parseFloat(profile.weight); const h = parseFloat(profile.height);
  const bmi = w > 0 && h > 0 ? w / ((h / 100) * (h / 100)) : null;

  const liveDay = cur.days[todayIdx] || null;
  const doneSets = liveDay ? daySets(liveDay) : { done: 0, total: 0 };
  const vol = liveDay ? dayVolume(liveDay) : 0;

  return (
    <>
      <Header kicker="Your account" title="Profile" active={active} />

      <Reveal active={active} delay={60} style={s.profCard}>
        <Avatar letter={profile.name.charAt(0).toUpperCase() || 'R'} size={62} ring />
        <View style={{ marginLeft: 16, flex: 1 }}>
          <Text style={s.profName} numberOfLines={1}>{profile.name}</Text>
          <Text style={s.profSub}>{profile.level} lifter · {profile.goal}</Text>
          <Text style={s.profSub2}>Training for {profile.experience}</Text>
        </View>
      </Reveal>

      <Reveal active={active} delay={110} style={s.strip}>
        <View style={s.stripBox}><CountUp value={streak} active={active} style={s.stripV} /><Text style={s.stripK}>DAY STREAK</Text></View>
        <View style={s.stripBox}><CountUp value={totalWorkouts} active={active} style={s.stripV} /><Text style={s.stripK}>WORKOUTS</Text></View>
        <View style={s.stripBox}>
          <CountUp value={weekVolume(cur) / 1000} active={active} format={(n) => n.toFixed(1)} suffix="k" style={s.stripV} />
          <Text style={s.stripK}>KG THIS WEEK</Text>
        </View>
      </Reveal>
      <Text style={[s.hint, { marginTop: 6 }]}>Streak and workout count include sample history.</Text>

      <Reveal active={active} delay={160} style={s.card}>
        <Text style={s.cardLab}>YOUR BODY</Text>
        <Segmented options={SEXES} value={profile.sex || 'Male'} onChange={(v) => onChange({ sex: v })} />
        <View style={s.bodyRow}>
          <BodyField label="WEIGHT" value={profile.weight} onChangeText={(v) => onChange({ weight: digits(v) })} unit="kg" />
          <BodyField label="HEIGHT" value={profile.height} onChangeText={(v) => onChange({ height: digits(v) })} unit="cm" />
          <BodyField label="AGE" value={profile.age} onChangeText={(v) => onChange({ age: digits(v) })} unit="yrs" />
        </View>
        {bmi !== null && <Text style={s.bmi}>BMI {bmi.toFixed(1)}</Text>}
      </Reveal>

      <Reveal active={active} delay={210} style={s.card}>
        <Text style={s.cardLab}>YOUR LEVEL</Text>
        <Segmented options={LEVELS} value={profile.level} onChange={(v) => onChange({ level: v })} />
      </Reveal>

      <Reveal active={active} delay={260} style={s.card}>
        <Text style={s.cardLab}>HOW YOU TRAIN</Text>
        <Text style={s.fieldQ}>How long have you been training?</Text>
        <View style={s.grid2}>
          {EXPERIENCE.map((e) => (
            <View key={e} style={s.grid2Item}><Pill label={e} on={profile.experience === e} onPress={() => onChange({ experience: e })} /></View>
          ))}
        </View>
        <Text style={[s.fieldQ, { marginTop: 14 }]}>Training days per week</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[2, 3, 4, 5, 6].map((d) => <Pill key={d} label={String(d)} on={profile.days === d} onPress={() => onChange({ days: d })} />)}
        </View>
      </Reveal>

      <Reveal active={active} delay={310} style={s.card}>
        <Text style={s.cardLab}>YOUR GOAL</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {GOALS.map((g) => <Pill key={g} label={g} on={profile.goal === g} onPress={() => onChange({ goal: g })} />)}
        </View>
      </Reveal>

      <Reveal active={active} delay={360}>
        <Animated.View style={[s.ai, { transform: [{ scale: planPop }] }]}>
          <Text style={s.aiLab}>AI PLAN READY</Text>
          <Text style={s.aiTitle}>Based on your profile: start Bench Press at {kg} kg × 8.</Text>
          <Text style={s.aiSub}>
            {profile.days} days a week → {PLAN_NAME[profile.days]} split. {profile.experience} of training → {nSets} sets per exercise.
          </Text>
          <View style={s.planRow}>
            {splits.map((sp, i) => (
              <View key={i} style={s.planCol}>
                <Text style={s.planDay}>{DAY_SHORT[i]}</Text>
                <View style={[s.planChip, sp === 'Rest' && { opacity: 0.45 }]}><Text style={s.planChipTxt} numberOfLines={1}>{SPLIT_SHORT[sp]}</Text></View>
              </View>
            ))}
          </View>
        </Animated.View>
      </Reveal>

      <Reveal active={active} delay={410} style={{ marginTop: 14 }}>
        <View style={s.card}>
          <Text style={s.cardLab}>TODAY</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <CountUp value={nut.kcal} active={active} style={s.bigNum} />
            <Text style={[s.bigSmall, { marginLeft: 10 }]}>of {fmtInt(goal.kcal)} kcal</Text>
          </View>
          <View style={[s.macTrack, { marginTop: 12, height: 10 }]}>
            <View style={{ width: `${Math.min(100, (nut.kcal / goal.kcal) * 100)}%`, height: '100%', borderRadius: 6, backgroundColor: C.lime }} />
          </View>
        </View>
        <View style={s.two}>
          <View style={s.mini}>
            <Text style={s.miniK}>WORKOUT TODAY</Text>
            <Text style={s.miniV}>{doneSets.done}/{doneSets.total} sets</Text>
            <Text style={s.miniSub}>{fmtInt(vol)} kg lifted</Text>
          </View>
          <PressableScale onPress={toggleTimer} wrapStyle={{ flex: 1 }} to={0.97} style={[s.mini, { marginRight: 0 }, running && { borderColor: C.lime }]}>
            <Text style={s.miniK}>TIME TRAINED</Text>
            <Text style={s.miniV}>{hm(seconds)}</Text>
            <Text style={[s.miniSub, running && { color: C.lime }]}>{running ? '❚❚ Running · tap to pause' : '▶ Tap to start session'}</Text>
          </PressableScale>
        </View>
      </Reveal>

      <Reveal active={active} delay={440} style={s.card}>
        <Text style={s.cardLab}>DAILY TARGETS</Text>
        <Text style={s.fieldQ}>{fmtInt(goal.kcal)} kcal · P {goal.protein} g · C {goal.carbs} g · F {goal.fat} g</Text>
        <Text style={[s.hint, { textAlign: 'left' }]}>How much to eat per day for your goal (Build muscle +250 kcal, Lose fat −400 kcal). The Nutrition tab counts your meals against these numbers. Formula: Mifflin-St Jeor from your sex, weight, height and age.</Text>
      </Reveal>

      <Reveal active={active} delay={450} style={s.card}>
        <Text style={s.cardLab}>ACCOUNT</Text>
        <Text style={s.fieldQ}>{account.name || 'Guest'}{account.email && account.email !== 'guest' ? ` · ${account.email}` : ''}</Text>
        <Text style={[s.hint, { textAlign: 'left', marginTop: 4 }]}>
          {sync === 'synced' ? 'Saved to the server.' : sync === 'offline' ? 'Server not reachable. Saved on this device, will sync next time.' : 'Saved on this device.'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: serverUp ? C.lime : '#f87171', marginRight: 8 }} />
          <Text style={s.fieldQ}>{serverUp ? 'AI backend connected' : 'AI backend not reachable'}</Text>
        </View>
        <Text style={[s.hint, { textAlign: 'left', marginTop: 4 }]}>
          {serverUp
            ? 'Your account is saved on the backend and the AI coach (trained on real lifters) gives the weight advice.'
            : 'Start the backend on the PC (python run.py backend). Until then the app saves on this device and uses the simple rule for advice.'}
        </Text>
        <PressableScale onPress={() => setAdv((x) => !x)} style={[s.btnGhost, { marginTop: 10, paddingVertical: 8 }]}>
          <Text style={s.btnGhostTxt}>{adv ? 'Hide connection settings' : 'Connection settings (only if it does not connect)'}</Text>
        </PressableScale>
        {adv && (
          <>
            <Text style={[s.hint, { textAlign: 'left', marginTop: 10 }]}>{"Backend address. It is found automatically; change it only if a phone cannot connect (use the PC's Wi-Fi IP, e.g. http://192.168.1.20:8000). Leave it empty to go back to automatic."}</Text>
            <TextInput style={s.onbInput} value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} placeholder={DEFAULT_API} placeholderTextColor="#3a4560" />
            <PressableScale onPress={() => onApiUrl(url)} style={[s.btnPrimary, { marginTop: 10, paddingVertical: 12 }]}><Text style={s.btnPrimaryTxt}>Test connection</Text></PressableScale>
          </>
        )}
      </Reveal>

      <Reveal active={active} delay={460}>
        <PressableScale onPress={onLogout} style={s.btnLogout}>
          <Text style={s.btnLogoutTxt}>Log out</Text>
        </PressableScale>
      </Reveal>
    </>
  );
}
