// Logged in, but the saved data could not be loaded: try again instead of starting from zero.
import React from 'react';
import { Text, View } from 'react-native';
import { PressableScale } from '../components/animation';
import { styles } from '../styles';
import { TOP } from '../theme';

export function RetryScreen({ onRetry, onLogout }) {
  return (
    <View style={[styles.onboarding, { paddingTop: TOP + 30, paddingHorizontal: 22 }]}>
      <Text style={styles.onboardingTitle}>Cannot load{'\n'}your data</Text>
      <Text style={styles.onboardingSub}>
        The server did not answer. Your workouts are safe there. Check your internet and try again.
      </Text>
      <PressableScale onPress={onRetry} style={styles.buttonPrimary}>
        <Text style={styles.buttonPrimaryText}>Try again</Text>
      </PressableScale>
      <PressableScale onPress={onLogout} style={styles.onboardingLink}>
        <Text style={styles.onboardingLinkText}>Log out</Text>
      </PressableScale>
    </View>
  );
}
