// Asked once after logging in, before health data goes to the server (GDPR articles 8 and 9).
// Both boxes start empty: the law wants an active choice.
import React, { useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { PressableScale } from '../components/animation';
import { CheckRow } from '../components/CheckRow';
import { DeleteAccount } from '../components/profile/DeleteAccount';
import { getApiBase } from '../services/api';
import { styles } from '../styles';
import { colors, TOP } from '../theme';

export function ConsentScreen({ onAgree, onGuest, onLogout, onDeleteAccount, noPassword }) {
  const [health, setHealth] = useState(false);
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = health && age && !busy;
  const agree = async () => {
    if (!ready) return;
    setBusy(true);
    setError('');
    const res = await onAgree();
    setBusy(false);
    if (res?.error) setError(res.error);
  };
  return (
    <View style={styles.onboarding}>
      <ScrollView
        contentContainerStyle={{ paddingTop: TOP + 30, paddingHorizontal: 22, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.onboardingTitle}>Your data,{'\n'}your choice</Text>
        <Text style={styles.onboardingSub}>
          To plan your training and keep it in your account, the app saves your sex, age, height,
          weight, workouts and meals on its server. This counts as health data, so we ask first.
        </Text>
        <CheckRow
          on={health}
          onPress={() => setHealth(!health)}
          label="I agree that my health and training data is saved in my account to plan my training."
        />
        <CheckRow on={age} onPress={() => setAge(!age)} label="I am 16 or older." />
        <Text style={[styles.hint, { textAlign: 'left' }]}>
          You can change your mind at any time: Profile, Your data, Stop saving my data.{' '}
          <Text
            style={styles.onboardingLinkText}
            onPress={() => Linking.openURL(`${getApiBase()}/privacy`)}
          >
            Read the privacy page
          </Text>
        </Text>
        {!!error && <Text style={{ color: colors.red, fontSize: 13, marginTop: 10 }}>{error}</Text>}
        <PressableScale
          onPress={agree}
          style={[styles.buttonPrimary, { marginTop: 24 }, !ready && { opacity: 0.35 }]}
        >
          <Text style={styles.buttonPrimaryText}>{busy ? 'Please wait...' : 'Continue'}</Text>
        </PressableScale>
        <PressableScale onPress={onGuest} style={styles.onboardingLink}>
          <Text style={styles.onboardingLinkText}>No, use the app without an account</Text>
        </PressableScale>
        <PressableScale onPress={onLogout} style={styles.onboardingLink}>
          <Text style={styles.onboardingLinkText}>Log out</Text>
        </PressableScale>
        <DeleteAccount onDelete={onDeleteAccount} noPassword={noPassword} />
      </ScrollView>
    </View>
  );
}
