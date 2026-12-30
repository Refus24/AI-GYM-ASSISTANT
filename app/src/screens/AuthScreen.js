// Log in, sign up and "forgot password". With Clerk (`clerk`) there are also Google login and
// codes by email; without it the app's own login (`onAuth`) is used.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/animation';
import { Segmented } from '../components/Segmented';
import { MIN_PASSWORD } from '../services/clerkConfig';
import { styles } from '../styles';
import { colors, TOP } from '../theme';

// What each step of the screen says and asks for.
const STEPS = {
  login: {
    title: 'Welcome\nback',
    text: 'Log in to load your saved workouts and meals.',
    button: 'Log in',
    fields: ['email', 'password'],
  },
  signup: {
    title: 'Create your\naccount',
    text: 'Your plan and progress are saved to your account.',
    button: 'Create account',
    fields: ['email', 'password'],
    newPassword: true,
  },
  confirmEmail: {
    title: 'Check your\nemail',
    text: 'Type the code we sent to confirm your email.',
    button: 'Confirm email',
    fields: ['code'],
  },
  confirmDevice: {
    title: 'Is this\nyou?',
    text: 'You are on a new device, so we sent a code to your email.',
    button: 'Confirm login',
    fields: ['code'],
  },
  forgot: {
    title: 'Reset your\npassword',
    text: 'Enter your email and we will send you a code.',
    button: 'Send code',
    fields: ['email'],
  },
  reset: {
    title: 'Reset your\npassword',
    text: 'Type the code from the email and choose a new password.',
    button: 'Change password',
    fields: ['code', 'password'],
    newPassword: true,
  },
};

const TABS = { 'Log in': 'login', 'Sign up': 'signup' };

export function AuthScreen({ onAuth, onGuest, serverUp, clerk = null }) {
  const [step, setStep] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const screen = STEPS[step];
  const asks = (field) => screen.fields.includes(field);
  const onTabs = step === 'login' || step === 'signup';
  const asksName = step === 'signup' && !clerk;

  const goTo = (next) => {
    setStep(next);
    setError('');
    setCode('');
  };

  // The first thing that is wrong with the form, or ''.
  const problem = () => {
    if (asks('email') && !/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email.';
    if (asks('code') && !code.trim()) return 'Type the code from the email.';
    if (screen.newPassword && password.length < MIN_PASSWORD)
      return `Password needs at least ${MIN_PASSWORD} characters.`;
    if (asksName && !name.trim()) return 'What should we call you?';
    return '';
  };

  const send = () => {
    const address = email.trim().toLowerCase();
    if (!clerk) return onAuth(step, { email: address, password, name: name.trim() });
    const actions = {
      login: () => clerk.signIn(address, password),
      signup: () => clerk.signUp(address, password),
      confirmEmail: () => clerk.verifySignUp(code.trim()),
      confirmDevice: () => clerk.verifySignIn(code.trim()),
      forgot: () => clerk.sendReset(address),
      reset: () => clerk.resetPassword(code.trim(), password),
    };
    return actions[step]();
  };
  // Where to type the code that was just emailed.
  const CODE_STEP = { signup: 'confirmEmail', forgot: 'reset' };

  const run = async (action) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const result = await action();
      if (result?.error) setError(result.error);
      else if (result?.needsCode) {
        if (step === 'forgot') setPassword('');
        goTo(CODE_STEP[step] || 'confirmDevice');
      }
    } catch {
      setError('Cannot reach the login service. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    const wrong = problem();
    if (wrong) setError(wrong);
    else run(send);
  };

  const shownError = error || clerk?.googleError;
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
        <Text style={styles.onboardingTitle}>{screen.title}</Text>
        <Text style={styles.onboardingSub}>{screen.text}</Text>

        {onTabs && (
          <Segmented
            options={Object.keys(TABS)}
            value={step === 'login' ? 'Log in' : 'Sign up'}
            onChange={(tab) => goTo(TABS[tab])}
          />
        )}
        {onTabs && !!clerk && (
          <>
            <PressableScale
              onPress={() => run(clerk.google)}
              style={[styles.buttonGhost, { marginTop: 14 }]}
            >
              <Text style={styles.buttonGhostText}>Continue with Google</Text>
            </PressableScale>
            <Text style={[styles.hint, { marginTop: 12 }]}>or with your email</Text>
          </>
        )}

        {asksName && (
          <Field value={name} onChangeText={setName} placeholder="Your name" maxLength={24} />
        )}
        {asks('code') && (
          <Field
            value={code}
            onChangeText={setCode}
            placeholder="Code from the email"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            onSubmitEditing={submit}
          />
        )}
        {asks('email') && (
          <Field
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
          />
        )}
        {asks('password') && (
          <PasswordField
            value={password}
            onChangeText={setPassword}
            isNew={screen.newPassword}
            onSubmitEditing={submit}
          />
        )}
        {step === 'login' && !!clerk && (
          <Pressable onPress={() => goTo('forgot')} hitSlop={10}>
            <Text style={[styles.onboardingLinkText, { marginTop: 14 }]}>Forgot password?</Text>
          </Pressable>
        )}

        {!!shownError && (
          <Text style={{ color: colors.red, fontSize: 13, marginTop: 12 }}>{shownError}</Text>
        )}
        <PressableScale
          onPress={submit}
          style={[styles.buttonPrimary, { marginTop: 22 }, busy && { opacity: 0.5 }]}
        >
          <Text style={styles.buttonPrimaryText}>{busy ? 'Please wait...' : screen.button}</Text>
        </PressableScale>

        {!onTabs && (
          <PressableScale onPress={() => goTo('login')} style={styles.onboardingLink}>
            <Text style={styles.onboardingLinkText}>Back to log in</Text>
          </PressableScale>
        )}
        <PressableScale onPress={onGuest} style={styles.onboardingLink}>
          <Text style={styles.onboardingLinkText}>Continue without an account</Text>
        </PressableScale>
        {!serverUp && (
          <Text style={[styles.hint, { marginTop: 18 }]}>
            Offline: you can still continue without an account.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

function Field({ style, ...input }) {
  return (
    <TextInput
      style={[styles.onboardingInput, { marginTop: 14 }, style]}
      placeholderTextColor="#3a4560"
      {...input}
    />
  );
}

function PasswordField({ isNew, ...input }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={{ marginTop: 14, justifyContent: 'center' }}>
      <Field
        style={{ marginTop: 0, paddingRight: 64 }}
        placeholder={isNew ? `New password (${MIN_PASSWORD}+ characters)` : 'Password'}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoComplete={isNew ? 'new-password' : 'current-password'}
        {...input}
      />
      <Pressable
        onPress={() => setShown(!shown)}
        style={{ position: 'absolute', right: 14 }}
        hitSlop={10}
      >
        <Text style={{ color: colors.lime, fontWeight: '700' }}>{shown ? 'Hide' : 'Show'}</Text>
      </Pressable>
    </View>
  );
}
