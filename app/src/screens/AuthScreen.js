import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/animation';
import { Segmented } from '../components/Segmented';
import { styles } from '../styles';
import { colors, TOP } from '../theme';

// `clerk` (optional) is the Clerk adapter; with it the screen also has the e-mail code step and
// "Forgot password?". Without it the app's own login is used.
export function AuthScreen({ onAuth, onGuest, serverUp, clerk = null }) {
  const [mode, setMode] = useState('Log in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [view, setView] = useState('form'); // form | verify (e-mail code) | forgot | reset
  const [code, setCode] = useState('');
  const [info, setInfo] = useState('');
  const signup = mode === 'Sign up';
  const run = async (action, next) => {
    setErr('');
    setInfo('');
    setBusy(true);
    const res = await action();
    setBusy(false);
    if (res && res.error) setErr(res.error);
    else if (next) next(res);
  };
  const submitClerk = () => {
    if (view === 'verify') return run(() => clerk.verifySignUp(code.trim()));
    if (view === 'forgot')
      return run(
        () => clerk.sendReset(email.trim().toLowerCase()),
        () => {
          setView('reset');
          setInfo('We sent a code to your email.');
        },
      );
    if (view === 'reset') {
      if (password.length < 8) return setErr('Password needs at least 8 characters.');
      return run(() => clerk.resetPassword(code.trim(), password));
    }
    return run(
      () =>
        signup
          ? clerk.signUp(email.trim().toLowerCase(), password)
          : clerk.signIn(email.trim().toLowerCase(), password),
      (res) => {
        if (res.needsCode) {
          setView('verify');
          setInfo('We sent a code to your email.');
        }
      },
    );
  };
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
    if (signup && !name.trim() && !clerk) {
      setErr('What should we call you?');
      return;
    }
    if (clerk) return submitClerk();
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
          {view === 'verify'
            ? 'Check your\nemail'
            : view === 'forgot' || view === 'reset'
              ? 'Reset your\npassword'
              : signup
                ? 'Create your\naccount'
                : 'Welcome\nback'}
        </Text>
        <Text style={styles.onboardingSub}>
          {view === 'verify'
            ? 'Type the code we sent to confirm your email.'
            : view === 'forgot'
              ? 'Enter your email and we will send you a code.'
              : view === 'reset'
                ? 'Type the code from the email and choose a new password.'
                : signup
                  ? 'Your plan and progress are saved to your account.'
                  : 'Log in to load your saved workouts and meals.'}
        </Text>
        {view === 'form' && (
          <Segmented
            options={['Log in', 'Sign up']}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setErr('');
            }}
          />
        )}
        {signup && view === 'form' && !clerk && (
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
        {(view === 'verify' || view === 'reset') && (
          <TextInput
            style={[styles.onboardingInput, { marginTop: 14 }]}
            value={code}
            onChangeText={setCode}
            placeholder="Code from the email"
            placeholderTextColor="#3a4560"
            autoCapitalize="none"
            keyboardType="number-pad"
          />
        )}
        {view !== 'verify' && view !== 'reset' && (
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
        )}
        {view !== 'forgot' && view !== 'verify' && (
          <View style={{ marginTop: 14, justifyContent: 'center' }}>
            <TextInput
              style={[styles.onboardingInput, { paddingRight: 64 }]}
              value={password}
              onChangeText={setPassword}
              placeholder={
                view === 'reset'
                  ? 'New password (8+ characters)'
                  : signup
                    ? 'Password (8+ characters)'
                    : 'Password'
              }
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
              <Text style={{ color: colors.lime, fontWeight: '700' }}>
                {show ? 'Hide' : 'Show'}
              </Text>
            </Pressable>
          </View>
        )}
        {!!clerk && view === 'form' && !signup && (
          <Pressable
            onPress={() => {
              setView('forgot');
              setErr('');
            }}
            hitSlop={10}
          >
            <Text style={[styles.onboardingLinkText, { marginTop: 14, textAlign: 'left' }]}>
              Forgot password?
            </Text>
          </Pressable>
        )}
        {!!info && <Text style={[styles.hint, { marginTop: 12 }]}>{info}</Text>}
        {!!err && <Text style={{ color: colors.red, fontSize: 13, marginTop: 12 }}>{err}</Text>}
        <PressableScale
          onPress={submit}
          style={[styles.buttonPrimary, { marginTop: 22 }, busy && { opacity: 0.5 }]}
        >
          <Text style={styles.buttonPrimaryText}>
            {busy
              ? 'Please wait...'
              : view === 'verify'
                ? 'Confirm email'
                : view === 'forgot'
                  ? 'Send code'
                  : view === 'reset'
                    ? 'Change password'
                    : signup
                      ? 'Create account'
                      : 'Log in'}
          </Text>
        </PressableScale>
        {view !== 'form' && (
          <PressableScale
            onPress={() => {
              setView('form');
              setErr('');
              setInfo('');
              setCode('');
            }}
            style={styles.onboardingLink}
          >
            <Text style={styles.onboardingLinkText}>Back to log in</Text>
          </PressableScale>
        )}
        <PressableScale onPress={onGuest} style={styles.onboardingLink}>
          <Text style={styles.onboardingLinkText}>Continue without an account</Text>
        </PressableScale>
        <Text style={[styles.hint, { marginTop: 18 }]}>
          {serverUp
            ? 'Online: your data is saved to your account.'
            : 'Offline: you can still continue without an account.'}
        </Text>
        <Text style={[styles.hint, { marginTop: 6 }]}>
          {clerk
            ? ''
            : 'Forgot your password? Sign up with a new e-mail, or continue without an account.'}
        </Text>
      </ScrollView>
    </View>
  );
}
