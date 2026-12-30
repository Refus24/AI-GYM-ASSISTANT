// The user's rights over their data: get a copy, and take back the consent (GDPR articles 7, 15, 20).
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { confirmAction } from '../../utils/confirm';
import { PressableScale } from '../animation';

export function DataCard({ hasAccount, onDownload, onWithdraw }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (action) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await action();
      if (res?.error) setError(res.error);
    } catch {
      setError('That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const withdraw = () =>
    confirmAction(
      'Stop saving my data?',
      'Your workouts, meals and body data are deleted from the server and from this device, and you are logged out. This cannot be undone. Download your data first if you want to keep it.',
      () => run(onWithdraw),
      'Stop and delete',
      'Cancel',
    );
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>YOUR DATA</Text>
      <PressableScale onPress={() => run(onDownload)} style={styles.buttonGhost}>
        <Text style={styles.buttonGhostText}>{busy ? 'Please wait...' : 'Download my data'}</Text>
      </PressableScale>
      {hasAccount && (
        <PressableScale onPress={withdraw} style={styles.onboardingLink}>
          <Text style={styles.onboardingLinkText}>Stop saving my data</Text>
        </PressableScale>
      )}
      {!!error && <Text style={{ color: colors.red, fontSize: 13, marginTop: 8 }}>{error}</Text>}
    </View>
  );
}
