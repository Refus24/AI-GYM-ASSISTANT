import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/animation';
import { Segmented } from '../components/Segmented';
import { styles } from '../styles';
import { colors, TOP } from '../theme';

export function AuthScreen({ onAuth, onGuest, serverUp }) {
  const [mode, setMode] = useState('Log in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const signup = mode === 'Sign up';
  const submit = async () => {
    setErr('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setErr('Enter a valid email.');
      return;
    }
    if (signup && password.length < 8) {
      setErr('Password needs at least 8 characters.');
      return;
    }
    if (signup && !name.trim()) {
      setErr('What should we call you?');
      return;
    }
    setBusy(true);
    const res = await onAuth(signup ? 'signup' : 'login', {
      email,
      password: password,
      name: name.trim(),
    });
    setBusy(false);
    if (res && res.error) setErr(res.error);
  };
  return (
    <View style={styles.onboarding}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingTop: TOP + 30, paddingHorizontal: 22, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoSmall}>
          <Text style={styles.logoSmallText}>AI</Text>
        </View>
        <Text style={styles.onboardingTitle}>
          {signup ? 'Create your\naccount' : 'Welcome\nback'}
        </Text>
        <Text style={styles.onboardingSub}>
          {signup
            ? 'Your plan and progress are saved to your account.'
            : 'Log in to load your saved workouts and meals.'}
        </Text>
        <Segmented
          options={['Log in', 'Sign up']}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setErr('');
          }}
        />
        {signup && (
          <TextInput
            style={[styles.onboardingInput, { marginTop: 14 }]}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor="#3a4560"
            maxLength={24}
            autoCapitalize="words"
          />
        )}
        <TextInput
          style={[styles.onboardingInput, { marginTop: 14 }]}
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor="#3a4560"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <View style={{ marginTop: 14, justifyContent: 'center' }}>
          <TextInput
            style={[styles.onboardingInput, { paddingRight: 64 }]}
            value={password}
            onChangeText={setPassword}
            placeholder={signup ? 'Password (8+ characters)' : 'Password'}
            placeholderTextColor="#3a4560"
            secureTextEntry={!show}
            autoCapitalize="none"
            onSubmitEditing={submit}
          />
          <Pressable
            onPress={() => setShow(!show)}
            style={{ position: 'absolute', right: 14 }}
            hitSlop={10}
          >
            <Text style={{ color: colors.lime, fontWeight: '700' }}>{show ? 'Hide' : 'Show'}</Text>
          </Pressable>
        </View>
        {!!err && <Text style={{ color: colors.red, fontSize: 13, marginTop: 12 }}>{err}</Text>}
        <PressableScale
          onPress={submit}
          style={[styles.buttonPrimary, { marginTop: 22 }, busy && { opacity: 0.5 }]}
        >
          <Text style={styles.buttonPrimaryText}>
            {busy ? 'Please wait...' : signup ? 'Create account' : 'Log in'}
          </Text>
        </PressableScale>
        <PressableScale onPress={onGuest} style={styles.onboardingLink}>
          <Text style={styles.onboardingLinkText}>Continue without an account</Text>
        </PressableScale>
        <Text style={[styles.hint, { marginTop: 18 }]}>
          {serverUp
            ? 'Server connected: your data is saved to your account.'
            : 'No server connection: you can still continue without an account.'}
        </Text>
      </ScrollView>
    </View>
  );
}
