// Who is logged in and whether the data is saved. Nothing about the server or keys belongs here.
import React from 'react';
import { Linking, Text, View } from 'react-native';
import { getApiBase } from '../../services/api';
import { styles } from '../../styles';
import { ConnectionFix } from './ConnectionFix';

const SAVED = {
  synced: 'Your data is saved to your account.',
  offline: 'You are offline. Your data is saved on this device and syncs later.',
  local: 'Your data is saved on this device only.',
};

export function AccountCard({ account, sync, serverUp, apiUrl, onApiUrl }) {
  const page = (name) => () => Linking.openURL(`${getApiBase()}/${name}`);
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>ACCOUNT</Text>
      <Text style={styles.fieldQuestion}>{account.token ? account.email : 'Guest'}</Text>
      <Text style={[styles.hint, { textAlign: 'left', marginTop: 0 }]}>{SAVED[sync]}</Text>
      <Text style={[styles.hint, { textAlign: 'left', marginTop: 10 }]}>
        The coach&apos;s advice is a suggestion, not medical advice.{' '}
        <Text style={styles.onboardingLinkText} onPress={page('privacy')}>
          Privacy
        </Text>
        {' · '}
        <Text style={styles.onboardingLinkText} onPress={page('terms')}>
          Terms
        </Text>
      </Text>
      {__DEV__ && !serverUp && <ConnectionFix apiUrl={apiUrl} onApiUrl={onApiUrl} />}
    </View>
  );
}
