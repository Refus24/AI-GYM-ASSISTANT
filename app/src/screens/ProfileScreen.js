import React from 'react';
import { Animated, Text, View } from 'react-native';
import { CountUp, PressableScale, Reveal, usePop } from '../components/animation';
import { Header } from '../components/Header';
import { Pill } from '../components/Pill';
import { AccountCard } from '../components/profile/AccountCard';
import { BodyField } from '../components/profile/BodyField';
import { DataCard } from '../components/profile/DataCard';
import { DeleteAccount } from '../components/profile/DeleteAccount';
import { OwnerCard } from '../components/profile/OwnerCard';
import { ProfileCard } from '../components/profile/ProfileCard';
import { Segmented } from '../components/Segmented';
import {
  DAY_SHORT,
  EXPERIENCE,
  GOALS,
  LEVELS,
  LOADS,
  MIN_AGE,
  SEXES,
  SPLIT_SHORT,
} from '../constants';
import { PLAN_BY_DAYS, PLAN_NAME, benchKg, repsFor, rulesFor, setsForLevel } from '../domain/plan';
import { daySets, dayVolume, weekFinished, weekVolume } from '../domain/stats';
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
  onDownload,
  onWithdraw,
  photo,
  onPhoto,
  owner,
  nut,
  goal,
  account,
  sync,
  serverUp,
  apiUrl,
  onApiUrl,
}) {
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
  const nSets = setsForLevel(profile.level, profile.goal);
  const rules = rulesFor(profile.level);
  const benchReps = repsFor('Barbell Bench Press', profile.level);
  const daysAdvice =
    profile.days < rules.days_per_week_min || profile.days > rules.days_per_week_max
      ? ` Research suggests ${rules.days_per_week_min}-${rules.days_per_week_max} days a week at your level.`
      : '';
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
        <ProfileCard profile={profile} photo={photo} onChange={onChange} onPhoto={onPhoto} />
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
        {!!profile.age && parseInt(profile.age, 10) < MIN_AGE && (
          <Text style={[styles.hint, { textAlign: 'left' }]}>
            The app is for people aged {MIN_AGE} or older.
          </Text>
        )}
        {bmi !== null && <Text style={styles.bmi}>BMI {bmi.toFixed(1)}</Text>}
      </Reveal>

      <Reveal active={active} delay={210} style={styles.card}>
        <Text style={styles.cardLabel}>YOUR LEVEL</Text>
        <Segmented
          options={LEVELS}
          value={profile.level}
          onChange={(v) => changePlan('level', v, 'your level')}
        />
        <Text style={[styles.fieldQuestion, { marginTop: 14 }]}>
          How heavy do you want to train?
        </Text>
        <Segmented
          options={LOADS}
          value={profile.load || 'Full'}
          onChange={(v) => changePlan('load', v, 'your weights')}
        />
        <Text style={[styles.hint, { textAlign: 'left' }]}>
          Light is 30% under the normal weight for your level, Medium is 15% under.
        </Text>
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
            Based on your profile: start Bench Press at {kg} kg × {benchReps}.
          </Text>
          <Text style={styles.aiSub}>
            {profile.days} days a week → {PLAN_NAME[profile.days]} split. {profile.level} level →{' '}
            {nSets} sets per exercise, {rules.weekly_sets_min}-{rules.weekly_sets_max} sets per
            muscle each week.{daysAdvice}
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

      {owner && (
        <Reveal active={active} delay={445}>
          <OwnerCard active={active} token={account.token} />
        </Reveal>
      )}

      <Reveal active={active} delay={450}>
        <AccountCard
          account={account}
          sync={sync}
          serverUp={serverUp}
          apiUrl={apiUrl}
          onApiUrl={onApiUrl}
        />
        <DataCard hasAccount={!!account.token} onDownload={onDownload} onWithdraw={onWithdraw} />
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
