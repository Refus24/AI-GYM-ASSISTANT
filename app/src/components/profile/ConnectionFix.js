// Development only (never in a released app): type the backend's address when a phone cannot find it.
import React, { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { DEFAULT_API } from '../../services/api';
import { styles } from '../../styles';
import { PressableScale } from '../animation';

export function ConnectionFix({ apiUrl, onApiUrl }) {
  const [url, setUrl] = useState(apiUrl);
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableScale
        onPress={() => setOpen(!open)}
        style={[styles.buttonGhost, { marginTop: 10, paddingVertical: 8 }]}
      >
        <Text style={styles.buttonGhostText}>
          {open ? 'Hide' : 'Fix the connection (developer)'}
        </Text>
      </PressableScale>
      {open && (
        <>
          <Text style={[styles.hint, { textAlign: 'left', marginTop: 10 }]}>
            Backend address. It is found automatically; change it only if a phone cannot connect
            (use the PC&apos;s Wi-Fi IP, e.g. http://192.168.1.20:8000). Leave it empty to go back
            to automatic.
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
  );
}
