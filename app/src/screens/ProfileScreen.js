import React, { useState } from 'react';
import { Animated, Text, TextInput, View } from 'react-native';
import { CountUp, PressableScale, Reveal, usePop } from '../components/animation';
import { Avatar } from '../components/Avatar';
import { Header } from '../components/Header';
import { Pill } from '../components/Pill';
import { BodyField } from '../components/profile/BodyField';
import { DeleteAccount } from '../components/profile/DeleteAccount';
import { Segmented } from '../components/Segmented';
import { DAY_SHORT, EXPERIENCE, GOALS, LEVELS, SEXES, SPLIT_SHORT } from '../constants';
import { PLAN_BY_DAYS, PLAN_NAME, benchKg, setsFor } from '../domain/plan';
import { daySets, dayVolume, weekFinished, weekVolume } from '../domain/stats';
import { DEFAULT_API } from '../services/api';
import { styles } from '../styles';
import { colors } from '../theme';
import { confirmAction } from '../utils/confirm';
import { digits, fmtInt, hm } from '../utils/format';

export function Profile({
  active,
  profile,
  onChange,
  weeks,
  todayIdx,
  streak,
  seconds,
  running,
  toggleTimer,
  onLogout,
  onDeleteAccount,
  nut,
  goal,
  account,
  sync,
  serverUp,
  apiUrl,
  onApiUrl,
}) {
  const [url, setUrl] = useState(apiUrl);
  const [adv, setAdv] = useState(false);
  // Level, experience and training days rebuild the workout plan: ask first.
  const changePlan = (field, value, label) => {
    if (profile[field] === value) return;
    confirmAction(
      `Change ${label}?`,
      'This rebuilds your workout plan for the days still ahead (weights, sets and exercises). Days you already trained stay as they are.',
      () => onChange({ [field]: value }),
    );
  };
  const cur = weeks[weeks.length - 1];
  const totalWorkouts = weeks.reduce((a, weightKg) => a + weekFinished(weightKg), 0);
  const kg = benchKg(profile);
  const nSets = setsFor(profile.experience);
  const splits = PLAN_BY_DAYS[profile.days];
  const planPop = usePop(`${kg}-${profile.days}-${nSets}-${profile.goal}`);
  const weightKg = parseFloat(profile.weight);
  const heightCm = parseFloat(profile.height);
  const bmi =
    weightKg > 0 && heightCm > 0 ? weightKg / ((heightCm / 100) * (heightCm / 100)) : null;

  const liveDay = cur.days[todayIdx] || null;
  const doneSets = liveDay ? daySets(liveDay) : { done: 0, total: 0 };
  const vol = liveDay ? dayVolume(liveDay) : 0;

  return (
    <>
      <Header kicker="Your account" title="Profile" active={active} />

      <Reveal active={active} delay={60} style={styles.profileCard}>
        <Avatar letter={profile.name.charAt(0).toUpperCase() || 'R'} size={62} ring />
        <View style={{ marginLeft: 16, flex: 1 }}>
          <Text style={styles.profileName} numberOfLines={1}>
            {profile.name}
          </Text>
          <Text style={styles.profileSub}>
            {profile.level} lifter · {profile.goal}
          </Text>
          <Text style={styles.profileSub2}>Training for {profile.experience}</Text>
        </View>
      </Reveal>

      <Reveal active={active} delay={110} style={styles.strip}>
        <View style={styles.stripBox}>
          <CountUp value={streak} active={active} style={styles.stripValue} />
          <Text style={styles.stripLabel}>DAY STREAK</Text>
        </View>
        <View style={styles.stripBox}>
          <CountUp value={totalWorkouts} active={active} style={styles.stripValue} />
          <Text style={styles.stripLabel}>WORKOUTS</Text>
        </View>
        <View style={styles.stripBox}>
          <CountUp
            value={weekVolume(cur)}
            active={active}
            format={fmtInt}
            style={[styles.stripValue, { fontSize: 20 }]}
          />
          <Text style={styles.stripLabel}>KG LIFTED{'\n'}THIS WEEK</Text>
        </View>
      </Reveal>
      <Text style={[styles.hint, { marginTop: 6, marginBottom: 16 }]}>
        &ldquo;Kg lifted&rdquo; is the weight of every rep you logged this week added together
        (weight × reps). It is not your body weight. Streak and workouts include sample history.
      </Text>

      <Reveal active={active} delay={160} style={styles.card}>
        <Text style={styles.cardLabel}>YOUR BODY</Text>
        <Segmented
          options={SEXES}
          value={profile.sex || 'Male'}
          onChange={(v) => onChange({ sex: v })}
        />
        <View style={styles.bodyRow}>
          <BodyField
            label="WEIGHT"
            value={profile.weight}
            onChangeText={(v) => onChange({ weight: digits(v) })}
            unit="kg"
          />
          <BodyField
            label="HEIGHT"
            value={profile.height}
            onChangeText={(v) => onChange({ height: digits(v) })}
            unit="cm"
          />
          <BodyField
            label="AGE"
            value={profile.age}
            onChangeText={(v) => onChange({ age: digits(v) })}
            unit="yrs"
          />
        </View>
        {bmi !== null && <Text style={styles.bmi}>BMI {bmi.toFixed(1)}</Text>}
      </Reveal>

      <Reveal active={active} delay={210} style={styles.card}>
        <Text style={styles.cardLabel}>YOUR LEVEL</Text>
        <Segmented
          options={LEVELS}
          value={profile.level}
          onChange={(v) => changePlan('level', v, 'your level')}
        />
      </Reveal>

      <Reveal active={active} delay={260} style={styles.card}>
        <Text style={styles.cardLabel}>HOW YOU TRAIN</Text>
        <Text style={styles.fieldQuestion}>How long have you been training?</Text>
        <View style={styles.grid}>
          {EXPERIENCE.map((e) => (
            <View key={e} style={styles.gridItem}>
              <Pill
                label={e}
                on={profile.experience === e}
                onPress={() => changePlan('experience', e, 'your training time')}
              />
            </View>
          ))}
        </View>
        <Text style={[styles.fieldQuestion, { marginTop: 14 }]}>Training days per week</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[2, 3, 4, 5, 6].map((d) => (
            <Pill
              key={d}
              label={String(d)}
              on={profile.days === d}
              onPress={() => changePlan('days', d, 'training days')}
            />
          ))}
        </View>
      </Reveal>

      <Reveal active={active} delay={310} style={styles.card}>
        <Text style={styles.cardLabel}>YOUR GOAL</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {GOALS.map((g) => (
            <Pill key={g} label={g} on={profile.goal === g} onPress={() => onChange({ goal: g })} />
          ))}
        </View>
      </Reveal>

      <Reveal active={active} delay={360}>
        <Animated.View style={[styles.ai, { transform: [{ scale: planPop }] }]}>
          <Text style={styles.aiLabel}>AI PLAN READY</Text>
          <Text style={styles.aiTitle}>
            Based on your profile: start Bench Press at {kg} kg × 8.
          </Text>
          <Text style={styles.aiSub}>
            {profile.days} days a week → {PLAN_NAME[profile.days]} split. {profile.experience} of
            training → {nSets} sets per exercise.
          </Text>
          <View style={styles.planRow}>
            {splits.map((sp, i) => (
              <View key={i} style={styles.planCol}>
                <Text style={styles.planDay}>{DAY_SHORT[i]}</Text>
                <View style={[styles.planChip, sp === 'Rest' && { opacity: 0.45 }]}>
                  <Text style={styles.planChipText} numberOfLines={1}>
                    {SPLIT_SHORT[sp]}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Animated.View>
      </Reveal>

      <Reveal active={active} delay={410} style={{ marginTop: 14 }}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>TODAY</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <CountUp value={nut.kcal} active={active} style={styles.bigNumber} />
            <Text style={[styles.bigSmall, { marginLeft: 10 }]}>of {fmtInt(goal.kcal)} kcal</Text>
          </View>
          <View style={[styles.macroTrack, { marginTop: 12, height: 10 }]}>
            <View
              style={{
                width: `${Math.min(100, (nut.kcal / goal.kcal) * 100)}%`,
                height: '100%',
                borderRadius: 6,
                backgroundColor: colors.lime,
              }}
            />
          </View>
        </View>
        <View style={styles.twoColumns}>
          <View style={styles.mini}>
            <Text style={styles.miniLabel}>WORKOUT TODAY</Text>
            <Text style={styles.miniValue}>
              {doneSets.done}/{doneSets.total} sets
            </Text>
            <Text style={styles.miniSub}>{fmtInt(vol)} kg lifted</Text>
          </View>
          <PressableScale
            onPress={toggleTimer}
            wrapStyle={{ flex: 1 }}
            to={0.97}
            style={[styles.mini, { marginRight: 0 }, running && { borderColor: colors.lime }]}
          >
            <Text style={styles.miniLabel}>TIME TRAINED</Text>
            <Text style={styles.miniValue}>{hm(seconds)}</Text>
            <Text style={[styles.miniSub, running && { color: colors.lime }]}>
              {running ? '❚❚ Running · tap to pause' : '▶ Tap to start session'}
            </Text>
          </PressableScale>
        </View>
      </Reveal>

      <Reveal active={active} delay={440} style={styles.card}>
        <Text style={styles.cardLabel}>DAILY TARGETS</Text>
        <Text style={styles.fieldQuestion}>
          {fmtInt(goal.kcal)} kcal · P {goal.protein} g · C {goal.carbs} g · F {goal.fat} g
        </Text>
        <Text style={[styles.hint, { textAlign: 'left' }]}>
          How much to eat per day for your goal (Build muscle +250 kcal, Lose fat −400 kcal). The
          Nutrition tab counts your meals against these numbers. Formula: Mifflin-St Jeor from your
          sex, weight, height and age.
        </Text>
      </Reveal>

      <Reveal active={active} delay={450} style={styles.card}>
        <Text style={styles.cardLabel}>ACCOUNT</Text>
        <Text style={styles.fieldQuestion}>
          {account.name || 'Guest'}
          {account.email && account.email !== 'guest' ? ` · ${account.email}` : ''}
        </Text>
        <Text style={[styles.hint, { textAlign: 'left', marginTop: 4 }]}>
          {sync === 'synced'
            ? 'Saved to the server.'
            : sync === 'offline'
              ? 'Server not reachable. Saved on this device, will sync next time.'
              : 'Saved on this device.'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: serverUp ? colors.lime : '#f87171',
              marginRight: 8,
            }}
          />
          <Text style={styles.fieldQuestion}>
            {serverUp ? 'Online · AI coach active' : 'Offline mode'}
          </Text>
        </View>
        <Text style={[styles.hint, { textAlign: 'left', marginTop: 4 }]}>
          {serverUp
            ? 'Your data is saved to your account and the AI coach (trained on real lifters) gives the weight advice.'
            : 'No internet or server connection. Your workouts are saved on this device and the simple rule gives the advice. It reconnects by itself.'}
        </Text>
        {/* a released app talks to one fixed server: the address cannot be changed there */}
        {__DEV__ && !serverUp && (
          <>
            <PressableScale
              onPress={() => setAdv((x) => !x)}
              style={[styles.buttonGhost, { marginTop: 10, paddingVertical: 8 }]}
            >
              <Text style={styles.buttonGhostText}>
                {adv ? 'Hide' : 'Fix the connection (developer)'}
              </Text>
            </PressableScale>
            {adv && (
              <>
                <Text style={[styles.hint, { textAlign: 'left', marginTop: 10 }]}>
                  {
                    "Backend address. It is found automatically; change it only if a phone cannot connect (use the PC's Wi-Fi IP, e.g. http://192.168.1.20:8000). Leave it empty to go back to automatic."
                  }
                </Text>
                <TextInput
                  style={styles.onboardingInput}
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={DEFAULT_API}
                  placeholderTextColor="#3a4560"
                />
                <PressableScale
                  onPress={() => onApiUrl(url)}
                  style={[styles.buttonPrimary, { marginTop: 10, paddingVertical: 12 }]}
                >
                  <Text style={styles.buttonPrimaryText}>Test connection</Text>
                </PressableScale>
              </>
            )}
          </>
        )}
      </Reveal>

      <Reveal active={active} delay={460}>
        <PressableScale onPress={onLogout} style={styles.buttonLogout}>
          <Text style={styles.buttonLogoutText}>Log out</Text>
        </PressableScale>
        {!!account.token && (
          <DeleteAccount onDelete={onDeleteAccount} noPassword={account.token === 'clerk'} />
        )}
      </Reveal>
    </>
  );
}
