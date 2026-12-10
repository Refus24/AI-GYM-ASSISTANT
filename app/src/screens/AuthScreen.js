import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/animation';
import { Segmented } from '../components/Segmented';
import { s } from '../styles';
import { C, TOP } from '../theme';

export function AuthScreen({ onAuth, onGuest, serverUp }) {
  const [mode, setMode] = useState('Log in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const signup = mode === 'Sign up';
  const submit = async () => {
    setErr('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr('Enter a valid email.'); return; }
    if (pw.length < 6) { setErr('Password needs at least 6 characters.'); return; }
    if (signup && !name.trim()) { setErr('What should we call you?'); return; }
    setBusy(true);
    const r = await onAuth(signup ? 'signup' : 'login', { email, password: pw, name: name.trim() });
    setBusy(false);
    if (r && r.error) setErr(r.error);
  };
  return (
    <View style={s.onb}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: TOP + 30, paddingHorizontal: 22, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        <View style={s.logoSm}><Text style={s.logoSmTxt}>AI</Text></View>
        <Text style={s.onbTitle}>{signup ? 'Create your\naccount' : 'Welcome\nback'}</Text>
        <Text style={s.onbSub}>{signup ? 'Your plan and progress are saved to your account.' : 'Log in to load your saved workouts and meals.'}</Text>
        <Segmented options={['Log in', 'Sign up']} value={mode} onChange={(m) => { setMode(m); setErr(''); }} />
        {signup && <TextInput style={[s.onbInput, { marginTop: 14 }]} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#3a4560" maxLength={24} autoCapitalize="words" />}
        <TextInput style={[s.onbInput, { marginTop: 14 }]} value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor="#3a4560" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
        <View style={{ marginTop: 14, justifyContent: 'center' }}>
          <TextInput style={[s.onbInput, { paddingRight: 64 }]} value={pw} onChangeText={setPw} placeholder="Password (6+ characters)" placeholderTextColor="#3a4560" secureTextEntry={!show} autoCapitalize="none" onSubmitEditing={submit} />
          <Pressable onPress={() => setShow(!show)} style={{ position: 'absolute', right: 14 }} hitSlop={10}><Text style={{ color: C.lime, fontWeight: '700' }}>{show ? 'Hide' : 'Show'}</Text></Pressable>
        </View>
        {!!err && <Text style={{ color: C.red, fontSize: 13, marginTop: 12 }}>{err}</Text>}
        <PressableScale onPress={submit} style={[s.btnPrimary, { marginTop: 22 }, busy && { opacity: 0.5 }]}>
          <Text style={s.btnPrimaryTxt}>{busy ? 'Please wait...' : signup ? 'Create account' : 'Log in'}</Text>
        </PressableScale>
        <PressableScale onPress={onGuest} style={s.onbLink}><Text style={s.onbLinkTxt}>Continue without an account</Text></PressableScale>
        <Text style={[s.hint, { marginTop: 18 }]}>{serverUp ? 'Server connected: your data is saved to your account.' : 'Server not running: your data is saved on this device only.'}</Text>
      </ScrollView>
    </View>
  );
}
