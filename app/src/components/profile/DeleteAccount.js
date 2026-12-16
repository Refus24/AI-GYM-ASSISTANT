// Delete the account and everything saved for it (required by the app stores and by GDPR).
import React, { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { PressableScale } from '../animation';

export function DeleteAccount({ onDelete, noPassword = false }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async () => {
    const res = await onDelete(password);
    if (res && res.error) setError(res.error);
  };
  if (!open)
    return (
      <PressableScale onPress={() => setOpen(true)} style={styles.onboardingLink}>
        <Text style={styles.onboardingLinkText}>Delete my account</Text>
      </PressableScale>
    );
  return (
    <>
      <Text style={[styles.hint, { marginTop: 14 }]}>
        This removes your account and saved workouts from the server. It cannot be undone.
      </Text>
      {!noPassword && (
        <TextInput
          style={styles.onboardingInput}
          value={password}
          onChangeText={setPassword}
          placeholder="Your password"
          placeholderTextColor="#3a4560"
          secureTextEntry
          autoCapitalize="none"
        />
      )}
      {!!error && <Text style={{ color: colors.red, fontSize: 13, marginTop: 8 }}>{error}</Text>}
      <PressableScale onPress={submit} style={styles.buttonLogout}>
        <Text style={styles.buttonLogoutText}>Delete permanently</Text>
      </PressableScale>
    </>
  );
}
